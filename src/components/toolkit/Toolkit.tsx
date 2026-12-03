import { useEffect, useState, type ReactNode } from 'react'
import { Calculator } from './Calculator'
import { GraphTool } from './GraphTool'
import { UnitConverter } from './UnitConverter'
import { TimerTool } from './TimerTool'
import { RandomPicker } from './RandomPicker'
import { FormulaBook } from './FormulaBook'
import { LatexTool } from './LatexTool'

/**
 * 教学小工具模式（?tools=1）。
 *
 * 独立窗口，不依赖当前课件；工具之间用左侧导航切换。
 * 所有数据只在本机：名单写 localStorage，计算历史写 localStorage，不上传。
 */

type ToolId = 'calc' | 'graph' | 'units' | 'timer' | 'random' | 'latex' | 'formula'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function IconCalc() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="4" y="2.8" width="16" height="18.4" rx="2.4" {...S} />
      <rect x="7" y="5.6" width="10" height="4.2" rx="1" {...S} />
      <path d="M7 13h.01M10.4 13h.01M13.8 13h.01M17 13h.01M7 16.4h.01M10.4 16.4h.01M13.8 16.4h.01M17 16.4h.01M7 19.8h.01M10.4 19.8h.01M13.8 19.8h.01M17 19.8h.01" {...S} />
    </svg>
  )
}
function IconGraph() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M4 4v16h16" {...S} />
      <path d="M5.5 16.5c2.5-6 4-7 6-3s3.5 4 7-2" {...S} />
      <circle cx="16.6" cy="9.2" r="1.2" {...S} />
    </svg>
  )
}
function IconUnits() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M3.5 15.5 8 11l3.2 3.2 2.8-2.8 6.5 6.5" {...S} />
      <path d="M3.5 8.5h4M5.5 6.5v4M16.5 5.5l4 4M20.5 5.5l-4 4" {...S} />
    </svg>
  )
}
function IconTimer() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="12" cy="13" r="7.6" {...S} />
      <path d="M12 9v4.5l3 1.8M9.5 3.5h5M12 3.5v2" {...S} />
    </svg>
  )
}
function IconRandom() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" {...S} />
      <circle cx="8.4" cy="10" r="1.1" {...S} />
      <circle cx="12" cy="14" r="1.1" {...S} />
      <circle cx="15.6" cy="9.4" r="1.1" {...S} />
      <path d="M6.5 16.2c3.4.8 7.6.6 11-1.2" {...S} opacity="0.55" />
    </svg>
  )
}
function IconFormula() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M5 5.2h9M5 18.8h9M6.5 5.2 14.5 18.8M14.5 5.2l-2.6 4" {...S} />
      <path d="M16 8.5h4M18 6.5v4" {...S} />
    </svg>
  )
}
function IconLatex() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M5 6.5h6M8 6.5c0 6.2-2.8 9.4-2.8 11.5M13 9.5h6M16 6.5v6.2M6 15.5h5" {...S} />
      <path d="M14.5 16.5c2.2-1.2 3.6-1.2 5.5 0" {...S} opacity="0.65" />
    </svg>
  )
}
function IconGrid() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" {...S} />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" {...S} />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" {...S} />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" {...S} />
    </svg>
  )
}
function IconClose() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" {...S} />
    </svg>
  )
}

const TOOLS: {
  id: ToolId
  name: string
  desc: string
  icon: ReactNode
  title: string
  kicker: string
  usage: string
}[] = [
  { id: 'calc', name: '科学计算器', desc: '角度 / 弧度 · 函数 · 历史', icon: <IconCalc />, title: '科学计算器', kicker: 'CALCULATOR', usage: '投影前先切好 DEG / RAD，再让学生报数。' },
  { id: 'graph', name: '函数图像', desc: '多曲线 · 平移缩放 · 读数', icon: <IconGraph />, title: '函数图像', kicker: 'GRAPH', usage: '悬停读数，点一下钉住描点，适合讲交点。' },
  { id: 'units', name: '单位换算', desc: '长度 / 力 / 电学 / 温度', icon: <IconUnits />, title: '单位换算', kicker: 'UNITS', usage: '先选量纲，再点右侧任意一行设结果单位。' },
  { id: 'timer', name: '课堂计时', desc: '秒表 · 倒计时 · 计次', icon: <IconTimer />, title: '课堂计时', kicker: 'TIMER', usage: '讨论、练习、小测都能直接投影到大屏。' },
  { id: 'random', name: '随机点名 / 分组', desc: '不重复抽取 · 随机分组', icon: <IconRandom />, title: '随机点名 / 分组', kicker: 'RANDOM', usage: '空格抽一位；不重复模式抽完会自动提示。' },
  { id: 'latex', name: '公式排版', desc: 'LaTeX · 实时预览', icon: <IconLatex />, title: 'LaTeX 公式排版', kicker: 'FORMULA', usage: '左边改公式，右边所见即所得，直接投屏。' },
  { id: 'formula', name: '公式速查', desc: '高中公式 · 常量 · 搜索', icon: <IconFormula />, title: '公式速查', kicker: 'REFERENCE', usage: '搜「单摆」这类关键词，比翻书快。' },
]

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function Toolkit() {
  const [tool, setTool] = useState<ToolId>('calc')
  const [launcher, setLauncher] = useState(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    document.title = '教学小工具 · 弦点'
    document.documentElement.dataset.toolkit = '1'
    const timer = window.setInterval(() => setNow(new Date()), 15000)
    return () => {
      delete document.documentElement.dataset.toolkit
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!launcher) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLauncher(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [launcher])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const n = Number(e.key)
      if (Number.isInteger(n) && n >= 1 && n <= TOOLS.length) {
        e.preventDefault()
        setTool(TOOLS[n - 1].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const current = TOOLS.find((t) => t.id === tool) ?? TOOLS[0]
  const index = TOOLS.findIndex((t) => t.id === tool)

  const close = () => {
    // 辅助窗口只关自己。app:close 会退出整个程序，并跳过主窗口的未保存确认。
    window.close()
  }

  const clock = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
  const date = (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 · ' + WEEK[now.getDay()]

  return (
    <div className="tk" data-tool={tool}>
      <header className="tk__head">
        <div className="tk__brand">
          <span className="tk__mark">工具</span>
          <div className="tk__brandtext">
            <h1>教学小工具</h1>
            <p>课堂里随手要用的小工具 · 独立窗口</p>
          </div>
          <div className="tk__clock" aria-hidden="true">
            <b>{clock}</b>
            <span>{date}</span>
          </div>
        </div>
        <div className="tk__headmeta">
          <button type="button" className="tk__allbtn" onClick={() => setLauncher(true)}>
            <IconGrid />
            <span>全部工具</span>
          </button>
          <span className="tk__privacy">数据只保存在本机</span>
          <button className="tk-iconbtn tk__close" type="button" title="关闭窗口" aria-label="关闭窗口" onClick={close}>
            <IconClose />
          </button>
        </div>
      </header>

      <div className="tk__body">
        <nav className="tk__nav" aria-label="选择小工具">
          <div className="tk__navhead">
            <span>TOOLBOX</span>
            <b>{String(index + 1).padStart(2, '0')} / 07</b>
          </div>
          {TOOLS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className="tk__navitem"
              data-active={t.id === tool}
              onClick={() => setTool(t.id)}
            >
              <span className="tk__navno">{String(i + 1).padStart(2, '0')}</span>
              <span className="tk__navicon">{t.icon}</span>
              <span className="tk__navtext" title={t.desc}>
                <b>{t.name}</b>
                <i>{t.desc}</i>
              </span>
            </button>
          ))}
          <div className="tk__navfoot">
            <div className="tk__navquick">
              <b>课堂快捷</b>
              <button type="button" onClick={() => setTool('timer')}>计时 3 分钟</button>
              <button type="button" onClick={() => setTool('random')}>随机点一位</button>
            </div>
            <p>每个工具都可以独立使用；切换不会丢掉正在编辑的名单、函数或计时。</p>
          </div>
        </nav>

        <main className="tk__main" aria-label={current.title} data-tool={tool}>
          <div className="tk__mainhead">
            <span className="tk__toolno">{String(index + 1).padStart(2, '0')}</span>
            <div className="tk__tooltitle">
              <span className="tk__kicker">{current.kicker}</span>
              <h2>{current.name}</h2>
              <p>{current.desc}</p>
            </div>
            <div className="tk__usage">
              <span>课堂用法</span>
              <b>{current.usage}</b>
            </div>
          </div>
          <div className="tk__tool" key={tool}>
            {tool === 'calc' && <Calculator />}
            {tool === 'graph' && <GraphTool />}
            {tool === 'units' && <UnitConverter />}
            {tool === 'timer' && <TimerTool />}
            {tool === 'random' && <RandomPicker />}
            {tool === 'latex' && <LatexTool />}
            {tool === 'formula' && <FormulaBook />}
          </div>
        </main>
      </div>

      <footer className="tk__foot">
        <span>弦点 / Chordot · 教学小工具</span>
        <span>Alt + 1–7 切换工具 · 本地数据 · 教材实验室与画布在另一个窗口继续工作</span>
      </footer>

      {launcher && (
        <div className="tk-launcher" role="dialog" aria-modal="true" aria-label="全部工具" onClick={() => setLauncher(false)}>
          <div className="tk-launcher__panel" onClick={(e) => e.stopPropagation()}>
            <header className="tk-launcher__head">
              <div>
                <span className="tk__kicker">TOOLBOX</span>
                <h2>全部工具</h2>
                <p>按课堂场景挑一个，切换不会丢失正在编辑的内容。</p>
              </div>
              <button type="button" className="tk-iconbtn" onClick={() => setLauncher(false)} aria-label="关闭">
                <IconClose />
              </button>
            </header>
            <div className="tk-launcher__grid">
              {TOOLS.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  className="tk-launcher__card"
                  data-active={t.id === tool}
                  onClick={() => {
                    setTool(t.id)
                    setLauncher(false)
                  }}
                >
                  <span className="tk-launcher__no">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tk-launcher__icon">{t.icon}</span>
                  <b>{t.name}</b>
                  <i>{t.desc}</i>
                  <em>{t.usage}</em>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
