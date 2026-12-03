import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * 课堂计时器：秒表 + 倒计时。
 *
 * 秒表用 performance.now 累计，暂停不丢时间；倒计时支持快捷分钟数、
 * 自定义时分秒、进度环、结束提示音和键盘操作。
 */

type Mode = 'stopwatch' | 'countdown'

interface Lap {
  n: number
  split: number
  total: number
}

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0')

function formatStopwatch(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 10))
  const cs = total % 100
  const s = Math.floor(total / 100) % 60
  const m = Math.floor(total / 6000) % 60
  const h = Math.floor(total / 360000)
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(cs)}`
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const s = total % 60
  const m = Math.floor(total / 60) % 60
  const h = Math.floor(total / 3600)
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

function makeBeep(ctx: AudioContext, frequency: number, at: number, duration = 0.16) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.2, at + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(at)
  osc.stop(at + duration + 0.03)
}

export function TimerTool() {
  const [mode, setMode] = useState<Mode>('stopwatch')
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(5 * 60 * 1000)
  const [remaining, setRemaining] = useState(5 * 60 * 1000)
  const [laps, setLaps] = useState<Lap[]>([])
  const [sound, setSound] = useState(true)
  const [finished, setFinished] = useState(false)
  const [projection, setProjection] = useState(false)
  const [hms, setHms] = useState({ h: '0', m: '5', s: '0' })
  const startRef = useRef(0)
  const baseRef = useRef(0)
  const audioRef = useRef<AudioContext | null>(null)

  const beep = () => {
    if (!sound) return
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const ctx = audioRef.current ?? new Ctx()
      audioRef.current = ctx
      if (ctx.state === 'suspended') void ctx.resume()
      const t = ctx.currentTime + 0.02
      makeBeep(ctx, 880, t)
      makeBeep(ctx, 880, t + 0.24)
      makeBeep(ctx, 1180, t + 0.48, 0.24)
    } catch {
      /* 静音环境 */
    }
  }

  useEffect(() => {
    if (!running) return
    let raf = 0
    startRef.current = performance.now()
    const tick = () => {
      const now = performance.now()
      const used = baseRef.current + (now - startRef.current)
      if (mode === 'stopwatch') {
        setElapsed(used)
      } else {
        const left = Math.max(0, duration - used)
        setRemaining(left)
        if (left <= 0) {
          baseRef.current = duration
          setRunning(false)
          setFinished(true)
          beep()
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode, duration])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName)) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'r' || e.key === 'R') {
        reset()
      } else if (e.key === 'l' || e.key === 'L') {
        lap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode])

  const pause = () => {
    if (!running) return
    baseRef.current += performance.now() - startRef.current
    setRunning(false)
  }

  const toggle = () => {
    if (running) {
      pause()
      return
    }
    if (mode === 'countdown' && remaining <= 0) {
      baseRef.current = 0
      setRemaining(duration)
      setFinished(false)
    }
    setFinished(false)
    setRunning(true)
  }

  const reset = () => {
    setRunning(false)
    baseRef.current = 0
    setElapsed(0)
    setRemaining(duration)
    setFinished(false)
    setLaps([])
  }

  const lap = () => {
    if (mode !== 'stopwatch') return
    const total = running ? baseRef.current + performance.now() - startRef.current : elapsed
    if (total <= 0) return
    setLaps((prev) => {
      const last = prev[prev.length - 1]?.total ?? 0
      return [...prev, { n: prev.length + 1, split: total - last, total }].slice(-99)
    })
  }

  const applyHms = () => {
    const h = Math.max(0, Math.min(23, Math.floor(Number(hms.h) || 0)))
    const m = Math.max(0, Math.min(59, Math.floor(Number(hms.m) || 0)))
    const s = Math.max(0, Math.min(59, Math.floor(Number(hms.s) || 0)))
    const ms = (h * 3600 + m * 60 + s) * 1000
    if (ms <= 0) return
    setMode('countdown')
    setRunning(false)
    baseRef.current = 0
    setDuration(ms)
    setRemaining(ms)
    setFinished(false)
    setHms({ h: String(h), m: String(m), s: String(s) })
  }

  const preset = (minutes: number) => {
    const ms = minutes * 60 * 1000
    setMode('countdown')
    setRunning(false)
    baseRef.current = 0
    setDuration(ms)
    setRemaining(ms)
    setFinished(false)
    setHms({ h: '0', m: String(minutes), s: '0' })
  }

  const switchMode = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    setRunning(false)
    baseRef.current = 0
    setElapsed(0)
    setRemaining(duration)
    setFinished(false)
    setLaps([])
  }

  const progress = mode === 'stopwatch'
    ? (elapsed % 60000) / 60000
    : duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0
  const circumference = 2 * Math.PI * 51
  const display = mode === 'stopwatch' ? formatStopwatch(elapsed) : formatCountdown(remaining)

  useEffect(() => {
    if (projection) document.documentElement.dataset.timerProjection = '1'
    else delete document.documentElement.dataset.timerProjection
    return () => {
      delete document.documentElement.dataset.timerProjection
    }
  }, [projection])

  useEffect(() => {
    const api = window.chordot
    if (!api?.setFullscreen) return
    void api.setFullscreen(projection)
    return () => {
      if (projection) void api.setFullscreen(false)
    }
  }, [projection])

  useEffect(() => {
    if (!projection) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setProjection(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [projection])

  const endLabel = useMemo(() => {
    if (mode !== 'countdown') return '—'
    const at = new Date(Date.now() + Math.max(0, remaining))
    return String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0')
  }, [mode, remaining])

  const lapStats = useMemo(() => {
    if (laps.length < 2) return { best: -1, worst: -1 }
    let best = 0
    let worst = 0
    for (let i = 1; i < laps.length; i += 1) {
      if (laps[i].split < laps[best].split) best = i
      if (laps[i].split > laps[worst].split) worst = i
    }
    return { best, worst }
  }, [laps])

  const hasStarted = mode === 'stopwatch' ? elapsed > 0 : remaining < duration || finished
  const stateLabel = finished ? '时间到' : running ? (mode === 'stopwatch' ? '计时中' : '倒计时中') : hasStarted ? '已暂停' : '准备开始'
  const best = lapStats.best >= 0 ? formatStopwatch(laps[lapStats.best].split) : '—'
  const worst = lapStats.worst >= 0 ? formatStopwatch(laps[lapStats.worst].split) : '—'

  return (
    <div className="tk-timer" data-projection={projection}>
      {projection && (
        <button type="button" className="tk-timer__exit" onClick={() => setProjection(false)}>
          退出投影 · Esc
        </button>
      )}
      <div className="tk-timer__top">
        <div className="tk-timer__modes">
          <div className="tk-seg" role="tablist" aria-label="计时模式">
            <button type="button" role="tab" aria-selected={mode === 'stopwatch'} data-active={mode === 'stopwatch'} onClick={() => switchMode('stopwatch')}>秒表</button>
            <button type="button" role="tab" aria-selected={mode === 'countdown'} data-active={mode === 'countdown'} onClick={() => switchMode('countdown')}>倒计时</button>
          </div>
          <span className="tk-timer__modenote">{mode === 'stopwatch' ? '分段计时' : '课堂环节控制'}</span>
        </div>
        <label className="tk-check">
          <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
          结束提示音
        </label>
      </div>

      <div className="tk-timer__scenesbar">
        <span className="tk-eyebrow">课堂环节</span>
        <div className="tk-timer__scenes">
          {[
            { m: 3, label: '讨论', hint: '3 分钟' },
            { m: 5, label: '练习', hint: '5 分钟' },
            { m: 10, label: '小测', hint: '10 分钟' },
            { m: 45, label: '考试', hint: '45 分钟' },
          ].map((s) => (
            <button
              key={s.m}
              type="button"
              className="tk-timer__scene"
              data-active={mode === 'countdown' && duration === s.m * 60000}
              onClick={() => preset(s.m)}
            >
              <b>{s.label}</b>
              <span>{s.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="tk-timer__stage">
        <div className="tk-timer__dial" data-done={finished} data-running={running} data-warning={mode === 'countdown' && !finished && remaining <= 10000 && remaining > 0}>
          <svg viewBox="0 0 128 128" className="tk-timer__ring" aria-hidden="true">
            <g className="tk-timer__ticks">
              {Array.from({ length: 60 }, (_, i) => {
                const angle = (i / 60) * Math.PI * 2 - Math.PI / 2
                const outer = i % 5 === 0 ? 60.5 : 58.5
                const inner = i % 5 === 0 ? 56.5 : 57.5
                return (
                  <line
                    key={i}
                    x1={64 + Math.cos(angle) * inner}
                    y1={64 + Math.sin(angle) * inner}
                    x2={64 + Math.cos(angle) * outer}
                    y2={64 + Math.sin(angle) * outer}
                    stroke="currentColor"
                    strokeWidth={i % 5 === 0 ? 0.9 : 0.55}
                  />
                )
              })}
            </g>
            <circle cx="64" cy="64" r="51" fill="none" stroke="#e8e5e0" strokeWidth="6" />
            <circle
              cx="64"
              cy="64"
              r="51"
              fill="none"
              stroke={finished ? '#9a5b4a' : '#3d5a66'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transform="rotate(-90 64 64)"
            />
          </svg>
          <div className="tk-timer__face">
            <span className="tk-timer__badge" data-state={finished ? 'done' : running ? 'run' : 'idle'}>{stateLabel}</span>
            <div className="tk-timer__display" aria-live="polite">{display}</div>
            <div className="tk-timer__caption">{mode === 'stopwatch' ? '秒表 · 百分秒' : '倒计时 · 时:分:秒'}</div>
          </div>
        </div>

        <div className="tk-timer__panel">
          <div className="tk-timer__head">
            <div>
              <span className="tk-eyebrow">{mode === 'stopwatch' ? 'STOPWATCH' : 'COUNTDOWN'}</span>
              <h3>{stateLabel}</h3>
            </div>
            <div className="tk-timer__actions">
              <button type="button" className="tk-btn tk-btn--primary" onClick={toggle}>
                {running ? '暂停' : finished ? '再来一次' : '开始'}
              </button>
              <button type="button" className="tk-btn" onClick={reset}>归零</button>
              {mode === 'stopwatch' && <button type="button" className="tk-btn" onClick={lap} disabled={!running && elapsed === 0}>计次</button>}
              <button type="button" className="tk-btn tk-timer__project" onClick={() => setProjection((v) => !v)}>
                {projection ? '退出投影' : '投影'}
              </button>
            </div>
          </div>

          {mode === 'stopwatch' ? (
            <>
              <div className="tk-timer__stats">
                <div><span>计次</span><b>{laps.length}</b></div>
                <div><span>最快</span><b>{best}</b></div>
                <div><span>最慢</span><b>{worst}</b></div>
              </div>
              <div className="tk-timer__laps">
                <div className="tk-sectionhead"><b>计次记录</b><span>{laps.length ? laps.length + ' 次' : '开始后按「计次」或 L'}</span></div>
                {laps.length === 0 ? (
                  <p className="tk-timer__empty">还没有计次。每次按下计次，会同时记录分段用时和累计用时。</p>
                ) : (
                  <div className="tk-timer__laptable">
                    <div className="tk-timer__laphead"><span>#</span><span>分段</span><span>累计</span></div>
                    {laps.map((l, i) => (
                      <div key={l.n} className="tk-timer__lap" data-best={i === lapStats.best} data-worst={i === lapStats.worst}>
                        <span>{l.n}</span>
                        <b>{formatStopwatch(l.split)}</b>
                        <span>{formatStopwatch(l.total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="tk-timer__setup">
              <div className="tk-sectionhead"><b>设定时长</b><span>选择预设或自定义</span></div>
              <div className="tk-timer__presets">
                {[1, 3, 5, 10, 15, 20, 30].map((m) => (
                  <button key={m} type="button" className="tk-chip" data-active={duration === m * 60000} onClick={() => preset(m)}>
                    {m} 分钟
                  </button>
                ))}
              </div>
              <div className="tk-timer__hms">
                <label className="tk-field tk-field--inline"><span>时</span><input className="tk-input tk-input--tiny" value={hms.h} onChange={(e) => setHms((v) => ({ ...v, h: e.target.value }))} inputMode="numeric" /></label>
                <label className="tk-field tk-field--inline"><span>分</span><input className="tk-input tk-input--tiny" value={hms.m} onChange={(e) => setHms((v) => ({ ...v, m: e.target.value }))} inputMode="numeric" /></label>
                <label className="tk-field tk-field--inline"><span>秒</span><input className="tk-input tk-input--tiny" value={hms.s} onChange={(e) => setHms((v) => ({ ...v, s: e.target.value }))} inputMode="numeric" /></label>
                <button type="button" className="tk-btn" onClick={applyHms}>设为倒计时</button>
              </div>
              <div className="tk-timer__endrow">
                <div><span>预计结束</span><b>{endLabel}</b></div>
                <div><span>设定时长</span><b>{formatCountdown(duration)}</b></div>
              </div>
            </div>
          )}

          <p className="tk-timer__hint">空格 开始 / 暂停 · R 归零{mode === 'stopwatch' ? ' · L 计次' : ' · 归零不改变设定时长'}</p>
        </div>
      </div>
    </div>
  )
}
