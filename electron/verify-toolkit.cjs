/** 教学小工具验收：6 个工具都能用、无控制台错误，函数/单位/随机/计时有真实交互 */
const { app, BrowserWindow, ipcMain, net, protocol } = require('electron')
require('./verify-setup.cjs')
app.disableHardwareAcceleration()
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const root = path.join(__dirname, '..')
const DIST = path.join(root, 'dist')
const outDir = path.join(root, '.tmp')
fs.mkdirSync(outDir, { recursive: true })
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'chordot-verify-tools-')))
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const watchdog = setTimeout(() => {
  console.log('TIMEOUT')
  app.quit()
}, 120000)

app.whenReady().then(async () => {
  protocol.handle('app', (req) =>
    net.fetch(pathToFileURL(path.join(DIST, decodeURIComponent(new URL(req.url).pathname))).toString()),
  )
  ipcMain.handle('ui:get-state', () => ({}))
  ipcMain.on('ui:set-state', () => {})
  ipcMain.handle('store:get', () => null)
  ipcMain.handle('store:set', () => true)
  ipcMain.handle('autosave:read', () => ({ exists: false }))
  ipcMain.handle('autosave:write', () => true)
  ipcMain.handle('autosave:clear', () => true)
  ipcMain.handle('library:list', () => ({ items: [] }))
  ipcMain.handle('history:list', () => ({ items: [] }))
  ipcMain.handle('window:fullscreen', () => true)
  ipcMain.handle('file:export', () => ({ canceled: true }))
  ipcMain.handle('app:about', () => null)

  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    show: true,
    webPreferences: {
      preload: path.join(root, 'electron', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
    },
  })
  const errors = []
  win.webContents.on('console-message', (e) => {
    if (e && e.level === 'error') errors.push(String(e.message || '').slice(0, 300))
  })
  await win.loadURL('app://chordot/index.html?tools=1')
  const js = (code) => win.webContents.executeJavaScript(code, true)
  const waitFor = async (expr, ms = 5000) => {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
      try {
        if (await js(expr)) return true
      } catch {
        /* ignore */
      }
      await wait(80)
    }
    return false
  }
  const report = {}
  const failures = []
  let checks = 0
  const check = (ok, msg) => {
    checks += 1
    if (!ok) {
      failures.push(msg)
      console.log('VERIFY FAILED ' + msg)
    }
  }
  const shot = async (name) => {
    try {
      fs.writeFileSync(path.join(outDir, name), (await win.webContents.capturePage()).toPNG())
    } catch {
      /* ignore */
    }
  }

  await wait(1500)
  check(await js('!!document.querySelector(".tk")'), '小工具窗口没有渲染')
  const navCount = await js('document.querySelectorAll(".tk__navitem").length')
  report.navCount = navCount
  check(navCount === 7, '小工具导航数量不是 7（' + navCount + '）')

  const nav = async (i) => {
    await js('(function(){var b=document.querySelectorAll(".tk__navitem");if(b[' + i + '])b[' + i + '].click();return true})()')
    await wait(280)
  }
  const clickText = async (sel, text) => {
    return js('(function(){var b=[...document.querySelectorAll(' + JSON.stringify(sel) + ')].find(x=>x.textContent.trim()===' + JSON.stringify(text) + ');if(!b)return false;b.click();return true})()')
  }

  /* 1. 计算器：DEG 模式下 sin(30) = 0.5 */
  await nav(0)
  await clickText('.tk-calc__key', 'sin')
  await clickText('.tk-calc__key', '3')
  await clickText('.tk-calc__key', '0')
  await clickText('.tk-calc__key', ')')
  await clickText('.tk-calc__key', '=')
  await wait(300)
  const calc = await js('(function(){return {result:document.querySelector(".tk-calc__result")?.textContent||"", history:document.querySelectorAll(".tk-calc__hitem").length, degree:document.querySelector(".tk-calc__mode")?.textContent||""}})()')
  report.calc = calc
  check(calc.result === '0.5', '计算器 sin(30) 结果不是 0.5（' + calc.result + '）')
  check(calc.history >= 1, '计算器没有写入历史')
  check(calc.degree.includes('角度'), '计算器默认不是角度模式')
  const quick = await js('document.querySelectorAll(".tk-calc__quickbtn").length')
  check(quick >= 5, '计算器没有物理常量快捷输入（' + quick + '）')
  const calcField = await js('!!document.querySelector("math-field.tk-calc__expr")')
  check(calcField, '计算器表达式没有使用所见即所得输入框')
  await shot('tools-1-calc.png')

  /* 2. 函数图像：默认曲线 + 修改表达式不报错 */
  await nav(1)
  await wait(400)
  const graph = await js('(function(){var c=document.querySelector(".tk-graph__canvas canvas");return {canvas:!!c,w:c?c.width:0,h:c?c.height:0,rows:document.querySelectorAll(".tk-graph__row").length,errors:document.querySelectorAll(".tk-graph__error").length,table:document.querySelectorAll(".tk-graph__td").length,xrange:document.querySelectorAll(".tk-graph__xrange input").length,fields:document.querySelectorAll("math-field.tk-graph__expr").length}})()')
  report.graph = graph
  check(graph.canvas && graph.w > 100 && graph.h > 100, '函数图像画布没有尺寸')
  check(graph.rows >= 2, '函数图像默认曲线不足 2 条')
  check(graph.errors === 0, '函数图像默认表达式有错误')
  check(graph.table >= 5 && graph.xrange === 2, '函数图像缺少取值表或 X 范围输入')
  check(graph.fields === graph.rows, '函数表达式输入框没有使用所见即所得数学输入')
  await js('(function(){var i=document.querySelector("math-field.tk-graph__expr");if(!i)return false;i.value="1/x";i.dispatchEvent(new Event("input",{bubbles:true}));return true})()')
  await wait(400)
  const graph2 = await js('(function(){var f=document.querySelector("math-field.tk-graph__expr");return {errors:document.querySelectorAll(".tk-graph__error").length,val:f?f.getValue("ascii-math"):""}})()')
  report.graph2 = graph2
  check(String(graph2.val).replace(/\s/g, '') === '1/x' && graph2.errors === 0, '函数图像修改表达式失败')
  await shot('tools-2-graph.png')

  /* 3. 单位换算：1 mm = 0.1 cm */
  await nav(2)
  const units = await js('(function(){return {result:document.querySelector(".tk-units__result")?.textContent||"", rows:document.querySelectorAll(".tk-units__trow").length, cats:document.querySelectorAll(".tk-units__cats .tk-chip").length}})()')
  report.units = units
  check(units.result === '0.1', '单位换算 1 mm → cm 不是 0.1（' + units.result + '）')
  check(units.rows >= 5, '单位换算表格行数不足')
  check(units.cats >= 15, '单位换算量纲不足')
  await js('(function(){var i=document.querySelector(".tk-units__search");var s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;s.call(i,"千帕");i.dispatchEvent(new Event("input",{bubbles:true}));return true})()')
  await wait(250)
  const unitSearch = await js('document.querySelectorAll(".tk-units__trow").length')
  report.unitSearch = unitSearch
  check(unitSearch >= 1 && unitSearch < units.rows, '单位搜索没有过滤表格（' + unitSearch + '）')
  await shot('tools-3-units.png')

  /* 4. 计时器：开始后显示会走 */
  await nav(3)
  const before = await js('document.querySelector(".tk-timer__display")?.textContent||""')
  await clickText('.tk-btn', '开始')
  await wait(700)
  const after = await js('document.querySelector(".tk-timer__display")?.textContent||""')
  report.timer = { before, after }
  check(before !== after, '秒表开始后显示没有变化')
  await clickText('.tk-btn', '暂停')
  // 倒计时：1 分钟预设应开始递减，并且可以暂停
  await clickText('.tk-seg button', '倒计时')
  await wait(200)
  await clickText('.tk-chip', '1 分钟')
  await wait(200)
  await clickText('.tk-btn', '开始')
  await wait(1200)
  const countdown = await js('document.querySelector(".tk-timer__display")?.textContent||""')
  report.countdown = countdown
  check(countdown !== '00:01:00' && /^00:00:5[0-9]$/.test(countdown), '倒计时没有从 1 分钟开始递减（' + countdown + '）')
  await clickText('.tk-btn', '暂停')
  await shot('tools-4-timer.png')

  /* 5. 随机点名：载入名单 → 抽取 → 分组 */
  await nav(4)
  await clickText('.tk-btn', '载入 40 人示例')
  await wait(200)
  const names = await js('document.querySelector(".tk-pill")?.textContent||""')
  await clickText('.tk-btn', '开始抽取')
  await wait(1500)
  const random = await js('(function(){return {result:document.querySelector(".tk-random__result")?.textContent||"", pills:[...document.querySelectorAll(".tk-pill")].map(x=>x.textContent.trim()), history:document.querySelectorAll(".tk-random__chips .tk-chip").length}})()')
  report.random = { names, ...random }
  check(random.result !== '准备' && random.result.length > 0, '随机点名没有抽到名字')
  check(random.history >= 1, '随机点名没有历史记录')
  await clickText('.tk-seg button', '随机分组')
  await wait(200)
  await clickText('.tk-btn', '分组')
  await wait(250)
  const groups = await js('document.querySelectorAll(".tk-random__group").length')
  check(groups >= 2, '随机分组没有生成组（' + groups + '）')
  await shot('tools-5-random.png')

  /* 6. LaTeX 公式排版：默认示例 + 错误提示 */
  await nav(5)
  await wait(250)
  const latex = await js('(function(){return {preview:!!document.querySelector(".tk-latex__preview .katex"), field:!!document.querySelector("math-field.tk-latex__field"), examples:document.querySelectorAll(".tk-latex__examples .tk-chip").length, error:!!document.querySelector(".tk-latex__error")}})()')
  report.latex = latex
  check(latex.preview && latex.field && latex.examples >= 5 && !latex.error, 'LaTeX 公式排版没有渲染默认示例')
  await clickText('.tk-latex__examples .tk-chip', '傅里叶变换')
  await wait(300)
  const latexFourier = await js('(function(){return {katex:!!document.querySelector(".tk-latex__preview .katex"), text:document.querySelector(".tk-latex__preview")?.textContent||""}})()')
  check(latexFourier.katex && latexFourier.text.includes('F'), 'LaTeX 示例没有切换或渲染')
  await clickText('.tk-latex__sourcehead .tk-link', '查看 / 编辑源码')
  await wait(250)
  await js('(function(){var t=document.querySelector(".tk-latex__textarea");var s=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set;s.call(t,"\\\\frac{");t.dispatchEvent(new Event("input",{bubbles:true}));return true})()')
  await wait(300)
  const latexError = await js('!!document.querySelector(".tk-latex__error")')
  check(latexError, 'LaTeX 语法错误没有提示')
  const badExamples = []
  const chipCount = await js('document.querySelectorAll(".tk-latex__examples .tk-chip").length')
  for (let i = 0; i < chipCount; i += 1) {
    await js('(function(){var b=document.querySelectorAll(".tk-latex__examples .tk-chip");if(b[' + i + '])b[' + i + '].click();return true})()')
    await wait(160)
    const bad = await js('!!document.querySelector(".tk-latex__error")')
    if (bad) badExamples.push(i)
  }
  report.latexExamplesBad = badExamples
  check(badExamples.length === 0, 'LaTeX 示例有语法错误：' + badExamples.join(','))
  await clickText('.tk-latex__examples .tk-chip', '立体角')
  await wait(250)
  await clickText('.tk-latex__sourcehead .tk-link', '收起源码')
  await wait(250)
  await shot('tools-6-latex.png')

  /* 7. 公式速查：搜索 + 详情 */
  await nav(6)
  await js('(function(){var i=document.querySelector(".tk-formula__search");var s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;s.call(i,"单摆");i.dispatchEvent(new Event("input",{bubbles:true}));return true})()')
  await wait(250)
  const formula = await js('(function(){return {items:document.querySelectorAll(".tk-formula__item").length, text:document.querySelector(".tk-formula__detail")?.textContent||"", katex:document.querySelectorAll(".tk-formula__expr .katex").length, listMath:document.querySelectorAll(".tk-formula__item-math .katex").length, plain:document.querySelectorAll(".tk-formula .mathx--plain").length}})()')
  report.formula = { items: formula.items, hasExpr: formula.text.includes('2π'), katex: formula.katex, listMath: formula.listMath, plain: formula.plain }
  check(formula.items >= 1, '公式搜索「单摆」没有结果')
  check(formula.text.includes('单摆周期'), '公式详情没有打开单摆周期')
  check(formula.katex >= 1 && formula.listMath >= 1 && formula.plain === 0, '公式没有全部渲染为 KaTeX')
  await shot('tools-7-formula.png')

  report.errors = errors
  check(errors.length === 0, '控制台有错误：' + errors.slice(0, 3).join(' | '))
  console.log(JSON.stringify({ report, failures, checks }, null, 2))
  clearTimeout(watchdog)
  app.quit()
})
