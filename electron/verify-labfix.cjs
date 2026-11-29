/** 教材实验室物理一致性回归：单位、边界、静态摩擦、能量、爆炸、碰撞、竖直圆周、变压器等 */
const { app, BrowserWindow, ipcMain, net, protocol } = require('electron')
require('./verify-setup.cjs')
app.disableHardwareAcceleration()
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const root = path.join(__dirname, '..')
const DIST = path.join(root, 'dist')
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'chordot-verify-labfix-')))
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
  ipcMain.handle('autosave:clear', () => true)
  ipcMain.handle('library:list', () => ({ items: [] }))
  ipcMain.handle('history:list', () => ({ items: [] }))
  ipcMain.handle('window:fullscreen', () => true)

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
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
  await win.loadURL('app://chordot/index.html?lab=1')
  await wait(1400)
  const js = (code) => win.webContents.executeJavaScript(code, true)
  // 暂停动画，避免 setT 后 rAF 继续走导致读数偏移
  await js('(function(){var b=document.querySelector(".lab__play");if(b&&b.textContent.includes("暂停"))b.click();return true})()')
  await wait(120)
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
  const near = (a, b, eps) => Math.abs(a - b) <= eps
  const pickId = async (id) => {
    await js(
      '(function(){var it=document.querySelector(".lab__item[data-id=\\"' + id + '\\"]");if(!it)return false;it.click();return true})()',
    )
    await wait(180)
    await js('(function(){var b=document.querySelector(".lab__play");if(b&&b.textContent.includes("暂停"))b.click();return true})()')
    await wait(100)
  }

  const pick = async (name) => {
    await js(
      '(function(){var it=[...document.querySelectorAll(".lab__item")].find(x=>x.textContent.includes(' +
        JSON.stringify(name) +
        '));if(!it)return false;it.click();return true})()',
    )
    await wait(220)
  }
  const set = async (key, value) => {
    await js(
      '(function(){window.__lab.setParam(' + JSON.stringify(key) + ',' + JSON.stringify(value) + ');return true})()',
    )
    await wait(120)
  }
  const setT = async (value) => {
    await js('window.__lab.setT(' + Number(value) + ')')
    await wait(80)
  }
  const g = () => js('window.__lab.model().g')

  /* 传送带：L 太短时未达到带速，出口速度应为 1.98 m/s，不是带速 5 */
  await pickId('model-belt')
  await set('v0', 0)
  await set('vb', 5)
  await set('mu', 0.2)
  await set('L', 1)
  await setT(1.2)
  const belt = await g()
  report.belt = { v: belt.v, over: belt.over, tExit: belt.tExit, relative: belt.relative }
  check(belt.over === 1, '传送带短带没有进入“提前离开”分支')
  check(near(belt.v, Math.sqrt(2 * 0.2 * 9.8 * 1), 0.08), '传送带出口速度不是 v=√(2a L)（' + belt.v + '）')
  check(belt.v < 4, '传送带短带仍把速度读成带速')

  /* 连接体：m2g < 最大静摩擦 → 静止，a=0, T=m2g */
  await pickId('model-connected')
  await set('m1', 6)
  await set('m2', 0.2)
  await set('mu', 0.6)
  const conn = await g()
  report.connected = { a: conn.a, T: conn.T, still: conn.still }
  check(conn.still === 1, '连接体没有判定为静止')
  check(near(conn.a, 0, 1e-9), '连接体静止时 a 不为 0')
  check(near(conn.T, 0.2 * 9.8, 0.02), '连接体静止时 T 不等于 m2g')

  /* 机械能守恒模型：E=mgh，且 Ek+Ep=E */
  await pickId('model-energy')
  await set('h', 0.8)
  await set('m', 2)
  await setT(1.0)
  const energy = await g()
  report.energy = { E: energy.E, ke: energy.keNow, pe: energy.peNow }
  check(near(energy.E, 2 * 9.8 * 0.8, 0.01), '机械能 E 不等于 mgh')
  check(near(energy.keNow + energy.peNow, energy.E, 0.01), '当前动能 + 势能 != 机械能')

  /* 爆炸：碰前总动量 0，碰后仍 0，增加动能 2 J */
  await pickId('model-explosion')
  await set('m1', 1)
  await set('m2', 1)
  await set('v1', 2)
  await setT(2)
  const boom = await g()
  report.explosion = { pBefore: boom.pBefore, pAfter: boom.pAfter, gain: boom.gain }
  check(near(boom.pBefore, 0, 1e-9), '爆炸前总动量为 0 但模型不是')
  check(near(boom.pAfter, 0, 1e-9), '爆炸后总动量不守恒（' + boom.pAfter + '）')
  check(near(boom.gain, 4, 0.01), '爆炸增加动能不是 4 J（' + boom.gain + '）')

  /* 竖直圆周：绳模型 vTop < √(gR) 顶部张力为 0；杆模型允许负支持力 */
  await pickId('model-vertical-circle')
  await set('m', 0.2)
  await set('r', 0.5)
  await set('w', 2)
  await set('constraint', 'string')
  const rope = await g()
  await set('constraint', 'rod')
  const rod = await g()
  report.vcircle = { ropeTop: rope.top, ropeVmin: rope.vmin, rodTop: rod.top, rodVmin: rod.vmin }
  check(near(rope.top, 0, 1e-9), '绳模型亚临界时顶部张力不是 0')
  check(near(rope.vmin, Math.sqrt(9.8 * 0.5), 1e-6), '绳模型临界速度不是 √(gR)')
  check(rod.vmin === 0 && rod.top < 0, '杆模型没有允许负支持力')

  /* 斜面：μ ≥ tanθ 时静止，f = mg sinθ */
  await pickId('model-slope')
  await set('theta', 30)
  await set('mu', 0.8)
  await set('m', 1)
  const slope = await g()
  report.slope = { a: slope.a, slide: slope.slide, f: slope.fr }
  check(slope.slide === 0 && near(slope.a, 0, 1e-9), '斜面静止时 a/状态不对')
  check(near(slope.fr, 9.8 * 0.5, 0.02), '斜面静止时 f 不等于 mgsinθ')

  /* 变压器：P 为副线圈送出功率，η=(P−P损)/P */
  await pickId('model-transformer')
  await set('n1', 200)
  await set('n2', 400)
  await set('U1', 12)
  await set('P', 200)
  await set('Rline', 0.2)
  const tr = await g()
  const loss = ((200 / 24) ** 2) * 0.2
  report.transformer = { U2: tr.U2, loss: tr.loss, eff: tr.eff }
  check(near(tr.U2, 24, 0.01), '变压器副线圈电压不对')
  check(near(tr.loss, loss, 0.02), '变压器线路损耗不对')
  check(near(tr.eff, (200 - loss) / 200, 0.001), '变压器效率定义不对')

  /* 能级：n1=n2 不应产生巨大波长 / 放出光子 */
  await pickId('model-levels')
  await set('n1', 1)
  await set('n2', 1)
  const lv = await g()
  report.levels = { same: lv.same, dE: lv.dE, lambda: lv.lambda }
  check(lv.same === 1 && lv.dE === 0 && lv.lambda === 0, 'n1=n2 时仍有跃迁 / 波长')

  /* 回旋加速器：Kmax = 12.5 MeV（q=e, qm=1e8, B=1, R=.5） */
  await pickId('model-cyclotron')
  await set('B', 1)
  await set('R', 0.5)
  await set('qm', 1e8)
  const cyc = await g()
  report.cyclotron = { Kmax: cyc.Kmax, freq: cyc.freq }
  check(near(cyc.Kmax, 12.5, 0.2), '回旋加速器最大动能不是 12.5 MeV（' + cyc.Kmax + '）')

  /* 卫星：g 中必须有 T，且 T 为有限值 */
  await pickId('model-satellite')
  await set('r', 6.8e6)
  const sat = await g()
  report.satellite = { T: sat.T, v: sat.v }
  check(Number.isFinite(sat.T) && sat.T > 0, '卫星周期不是有限正数')

  /* 双星：r1:r2=M2:M1 */
  await pickId('model-double-star')
  await set('M1', 2)
  await set('M2', 1)
  await set('d', 10)
  const star = await g()
  report.doubleStar = { r1: star.r1Rel, r2: star.r2Rel, T: star.T }
  check(near(star.r1Rel / star.r2Rel, 0.5, 0.001), '双星轨道半径比不等于质量反比')
  check(Number.isFinite(star.T) && star.T > 0, '双星周期不是有限正数')

  /* 纸带：读数对应中间时刻，不是当前时刻 */
  await pickId('tape-speed')
  await set('v0', 0.3)
  await set('a', 0.8)
  await set('dotMode', 'count')
  await set('skip', 4)
  await setT(1.0)
  const tape = await g()
  report.tape = { vNow: tape.vNow, v: tape.v, tMid: tape.tMid }
  check(near(tape.v, 0.3 + 0.8 * tape.tMid, 1e-6), '纸带读数不是中间时刻速度')
  check(tape.tMid < 1, '纸带读数仍用了当前时刻')

  /* 电容器：断开保持阶段 u 不为 0，i=0 */
  await pickId('capacitor')
  await set('E', 6)
  await set('R', 30)
  await set('C', 200)
  await setT(6.2)
  const rc = await g()
  report.rc = { phase: rc.phase, u: rc.u, i: rc.i, tau: rc.tau }
  check(rc.phase === 2, '电容器断开阶段相位不对')
  check(rc.u > 0.1 && near(rc.i, 0, 1e-9), '电容器断开保持时 u/i 不对')

  /* 玻意耳：pV 用 J 且为常数 */
  await pickId('boyle')
  await set('Vmax', 40)
  await setT(2)
  const gas = await g()
  report.gas = { pV: gas.pV, V: gas.V, P: gas.P }
  check(near(gas.pV, 1.6e-3 * 8.31 * 300, 0.2), '玻意耳 pV 不是 nRT（J）')

  /* 楞次：磁铁靠近 / 远离时电动势符号应改变 */
  await pickId('lenz')
  await setT(0.3)
  const ind1 = await g()
  await setT(2.3)
  const ind2 = await g()
  report.induction = { emf1: ind1.emf, emf2: ind2.emf }
  check(ind1.emf * ind2.emf < 0, '楞次定律电动势符号没有随运动方向改变')

  /* 公式必须全部用 KaTeX 渲染，不能有回退成纯文本的卡片 */
  await pickId('tape-speed')
  await js('(function(){var b=[...document.querySelectorAll(".lab__tab")].find(x=>x.textContent.includes("实验原理"));if(b)b.click();return true})()')
  await wait(200)
  const formula = await js('(function(){return {katex:document.querySelectorAll(".lab__fcard .katex").length, plain:document.querySelectorAll(".lab__fcard .mathx--plain").length, cards:document.querySelectorAll(".lab__fcard").length, stage:document.querySelectorAll(".lab__stageformula .katex").length}})()')
  report.formula = formula
  check(formula.cards >= 1 && formula.katex >= 1 && formula.plain === 0, '教材公式没有全部渲染为 KaTeX')

  report.errors = errors
  check(errors.length === 0, '控制台有错误：' + errors.slice(0, 3).join(' | '))
  console.log(JSON.stringify({ report, failures, checks }, null, 2))
  clearTimeout(watchdog)
  app.quit()
})