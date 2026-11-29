/** 只开独立窗口：主窗口不再内嵌教材 / 模板库 / 工具，工具栏与大厅都走辅助窗口 */
const { app, BrowserWindow, ipcMain, net, protocol } = require('electron')
require('./verify-setup.cjs')
app.disableHardwareAcceleration()
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const root = path.join(__dirname, '..')
const DIST = path.join(root, 'dist')
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'chordot-verify-windows-')))
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const watchdog = setTimeout(() => { console.log('TIMEOUT'); app.quit() }, 90000)
const aux = {}

app.whenReady().then(async () => {
  protocol.handle('app', (req) =>
    net.fetch(pathToFileURL(path.join(DIST, decodeURIComponent(new URL(req.url).pathname))).toString()),
  )
  ipcMain.handle('ui:get-state', () => ({}))
  ipcMain.on('ui:set-state', () => {})
  ipcMain.handle('store:get', () => null)
  ipcMain.handle('store:set', () => true)
  ipcMain.handle('store:dir', () => root)
  ipcMain.handle('store:open', () => false)
  ipcMain.handle('store:dump', () => ({}))
  ipcMain.handle('autosave:read', () => ({ exists: false }))
  ipcMain.handle('autosave:clear', () => true)
  ipcMain.handle('library:list', () => ({ items: [] }))
  ipcMain.handle('history:list', () => ({ items: [] }))
  ipcMain.handle('window:fullscreen', () => true)
  ipcMain.handle('update:check', () => ({ ok: false, current: '0.19.0', error: 'offline' }))
  ipcMain.handle('update:info', () => ({ version: '0.19.0', mirrors: [] }))
  ipcMain.handle('app:about', () => null)

  const openAux = async (kind, query) => {
    if (aux[kind] && !aux[kind].isDestroyed()) return true
    aux[kind] = new BrowserWindow({
      width: 1360,
      height: 880,
      show: true,
      webPreferences: { preload: path.join(root, 'electron', 'preload.cjs'), contextIsolation: true, sandbox: true },
    })
    await aux[kind].loadURL('app://chordot/index.html?' + query)
    return true
  }
  ipcMain.handle('lab:open-window', () => openAux('lab', 'lab=1'))
  ipcMain.handle('gallery:open-window', () => openAux('gallery', 'gallery=1'))
  ipcMain.handle('tools:open-window', () => openAux('tools', 'tools=1'))
  ipcMain.handle('symbol:open-window', () => openAux('symbols', 'symbols=1'))

  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    show: true,
    webPreferences: { preload: path.join(root, 'electron', 'preload.cjs'), contextIsolation: true, sandbox: true },
  })
  const errors = []
  win.webContents.on('console-message', (e) => {
    if (e && e.level === 'error') errors.push(String(e.message || '').slice(0, 200))
  })
  await win.loadURL('app://chordot/index.html?lobby=0&notour=1&windows=1')
  await wait(1200)
  const js = (c) => win.webContents.executeJavaScript(c, true)
  const report = {}
  const failures = []
  const check = (ok, msg) => { if (!ok) { failures.push(msg); console.log('VERIFY FAILED ' + msg) } }

  const openFromMore = async (text) => {
    await js('(function(){var b=[...document.querySelectorAll(".tbtn")].find(x=>(x.title||"").includes("更多"));if(b)b.click();return true})()')
    await wait(180)
    return js('(function(){var b=[...document.querySelectorAll(".menu__item")].find(x=>x.textContent.includes(' + JSON.stringify(text) + '));if(!b)return false;b.click();return true})()')
  }

  report.textbook = await openFromMore('教材实验室')
  await wait(900)
  report.mainHasLab = await js('!!document.querySelector(".lab")')
  report.labWindow = !!(aux.lab && !aux.lab.isDestroyed())
  check(report.textbook === true, '更多菜单没有教材实验室')
  check(!report.mainHasLab, '主窗口仍然内嵌了教材实验室')
  check(report.labWindow, '教材实验室没有打开独立窗口')
  if (report.labWindow) {
    const ljs = (c) => aux.lab.webContents.executeJavaScript(c, true)
    const t0 = Date.now()
    while (Date.now() - t0 < 9000) {
      try {
        if (await ljs('!!document.querySelector(".lab")')) break
      } catch {
        /* window still loading */
      }
      await wait(150)
    }
    report.labRendered = await ljs('!!document.querySelector(".lab")')
    check(report.labRendered, '教材独立窗口没有渲染')
  }

  report.gallery = await openFromMore('模板库')
  await wait(900)
  report.mainHasGallery = await js('!!document.querySelector(".gallery")')
  check(report.gallery === true, '更多菜单没有模板库')
  check(!report.mainHasGallery, '主窗口仍然内嵌了模板库')
  check(!!(aux.gallery && !aux.gallery.isDestroyed()), '模板库没有打开独立窗口')

  report.tools = await openFromMore('教学小工具')
  check(report.tools === true, '更多菜单没有教学小工具')
  check(!!(aux.tools && !aux.tools.isDestroyed()), '教学小工具没有打开独立窗口')
  if (aux.tools && !aux.tools.isDestroyed()) {
    const tjs = (c) => aux.tools.webContents.executeJavaScript(c, true)
    const t0 = Date.now()
    while (Date.now() - t0 < 9000) {
      try {
        if (await tjs('!!document.querySelector(".tk")')) break
      } catch {
        /* window still loading */
      }
      await wait(150)
    }
    report.toolsRendered = await tjs('!!document.querySelector(".tk")')
    check(report.toolsRendered, '教学小工具独立窗口没有渲染')
  }

  // 设置里不应再有“辅助窗口独立 / 内嵌面板”开关
  await js('(function(){var b=[...document.querySelectorAll(".tbtn")].find(x=>(x.title||"").includes("更多"));if(b)b.click();return true})()')
  await wait(120)
  await js('(function(){var b=[...document.querySelectorAll(".menu__item")].find(x=>x.textContent.includes("设置"));if(b)b.click();return true})()')
  await wait(350)
  report.prefWindowRow = await js('[...document.querySelectorAll(".prefs__row")].some(x=>x.textContent.includes("辅助窗口独立"))')
  check(!report.prefWindowRow, '设置里仍有辅助窗口独立开关')

  report.errors = errors
  check(errors.length === 0, '主窗口控制台错误：' + errors.slice(0, 2).join(' | '))
  console.log(JSON.stringify({ report, failures }, null, 2))
  clearTimeout(watchdog)
  app.quit()
})
