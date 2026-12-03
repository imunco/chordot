import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

/**
 * 随机点名 / 分组。
 *
 * 名单只保存在本机 localStorage；抽取用 crypto 随机数，
 * “不重复”模式下抽完会提示重置，避免课堂点到同一个人两次。
 */

type Mode = 'pick' | 'group'

const NAMES_KEY = 'chordot.toolkit.names'
const GROUP_COLORS = ['#3d5a66', '#9a5b4a', '#4a6b55', '#7a5f8a', '#b08a3e', '#2f6f9f']
const SAMPLE = Array.from({ length: 40 }, (_, i) => String(i + 1).padStart(2, '0') + ' 号').join('\n')

function parseNames(text: string): string[] {
  const parts = text
    .split(/[\n,，、;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  return Array.from(new Set(parts))
}

function randomInt(n: number): number {
  if (n <= 0) return 0
  try {
    const buf = new Uint32Array(1)
    const limit = Math.floor(0x100000000 / n) * n
    do {
      crypto.getRandomValues(buf)
    } while (buf[0] >= limit)
    return buf[0] % n
  } catch {
    return Math.floor(Math.random() * n)
  }
}

function shuffle<T>(list: T[]): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function RandomPicker() {
  const [mode, setMode] = useState<Mode>('pick')
  const [text, setText] = useState(() => {
    try {
      return localStorage.getItem(NAMES_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [drawn, setDrawn] = useState<string[]>([])
  const [history, setHistory] = useState<string[]>([])
  const [display, setDisplay] = useState('准备')
  const [picks, setPicks] = useState<string[]>([])
  const [rolling, setRolling] = useState(false)
  const [drawCount, setDrawCount] = useState(1)
  const [noRepeat, setNoRepeat] = useState(true)
  const [groupCount, setGroupCount] = useState(4)
  const [groups, setGroups] = useState<string[][]>([])
  const [copied, setCopied] = useState('')
  const intervalRef = useRef(0)
  const timeoutRef = useRef(0)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const names = useMemo(() => parseNames(text), [text])
  const remaining = useMemo(() => names.filter((n) => !drawn.includes(n)), [names, drawn])

  useEffect(() => {
    try {
      localStorage.setItem(NAMES_KEY, text)
    } catch {
      /* 隐私模式 */
    }
  }, [text])

  useEffect(() => {
    return () => {
      window.clearInterval(intervalRef.current)
      window.clearTimeout(timeoutRef.current)
    }
  }, [])

  const draw = () => {
    if (rolling) return
    if (names.length === 0) {
      setDisplay('先输入名单')
      return
    }
    const pool = noRepeat ? remaining : names
    if (pool.length === 0) {
      setDisplay('已全部抽完')
      return
    }
    const count = Math.max(1, Math.min(drawCount, pool.length))
    setRolling(true)
    setPicks([])
    setDisplay(pool[randomInt(pool.length)])
    intervalRef.current = window.setInterval(() => {
      setDisplay(pool[randomInt(pool.length)])
    }, 55)
    timeoutRef.current = window.setTimeout(() => {
      window.clearInterval(intervalRef.current)
      const chosen = shuffle(pool).slice(0, count)
      setPicks(chosen)
      setDisplay(chosen.join('、'))
      setRolling(false)
      if (noRepeat) setDrawn((prev) => [...prev, ...chosen.filter((n) => !prev.includes(n))])
      setHistory((prev) => [...chosen, ...prev.filter((x) => !chosen.includes(x))].slice(0, 12))
    }, 1050)
  }

  const resetDraw = () => {
    window.clearInterval(intervalRef.current)
    window.clearTimeout(timeoutRef.current)
    setRolling(false)
    setDrawn([])
    setHistory([])
    setPicks([])
    setDisplay('准备')
  }

  const clearNames = () => {
    setText('')
    resetDraw()
    setGroups([])
  }

  const exportNames = () => {
    if (!names.length) return
    const blob = new Blob([names.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '班级名单.txt'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  const importNames = (file: File | undefined) => {
    if (!file) return
    void file.text().then((content) => {
      setText(content)
      resetDraw()
      setGroups([])
    })
  }

  const makeGroups = () => {
    if (names.length === 0) return
    const count = Math.max(2, Math.min(12, Math.round(groupCount) || 2))
    const pool = shuffle(names)
    const result: string[][] = Array.from({ length: count }, () => [])
    pool.forEach((name, i) => result[i % count].push(name))
    setGroups(result)
  }

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      window.setTimeout(() => setCopied(''), 1500)
    } catch {
      setCopied('')
    }
  }

  const groupText = groups.map((g, i) => `第 ${i + 1} 组：${g.join('、')}`).join('\n')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return
      if (e.code === 'Space' && mode === 'pick') {
        e.preventDefault()
        draw()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, names, remaining, noRepeat, rolling])

  return (
    <div className="tk-random">
      <div className="tk-random__top">
        <div className="tk-seg" role="tablist" aria-label="随机工具模式">
          <button type="button" role="tab" aria-selected={mode === 'pick'} data-active={mode === 'pick'} onClick={() => setMode('pick')}>随机点名</button>
          <button type="button" role="tab" aria-selected={mode === 'group'} data-active={mode === 'group'} onClick={() => setMode('group')}>随机分组</button>
        </div>
        <span className="tk-pill">{names.length} 人</span>
        {mode === 'pick' && <span className="tk-pill">剩余 {noRepeat ? remaining.length : names.length} 人</span>}
      </div>

      <div className="tk-random__body">
        <div className="tk-card tk-random__list">
          <div className="tk-sectionhead">
            <b>名单</b>
            <span>每行一个，也支持逗号 / 顿号分隔</span>
          </div>
          <textarea
            className="tk-textarea tk-random__textarea"
            value={text}
            placeholder={'例如：\n张三\n李四\n王五'}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="tk-random__listactions">
            <button type="button" className="tk-btn" onClick={() => setText(SAMPLE)}>载入 40 人示例</button>
            <button type="button" className="tk-btn" onClick={() => fileRef.current?.click()}>导入 TXT / CSV</button>
            <button type="button" className="tk-btn" onClick={exportNames} disabled={!names.length}>导出名单</button>
            <button type="button" className="tk-btn" onClick={clearNames} disabled={!text && !drawn.length}>清空名单</button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,text/plain,text/csv"
              hidden
              onChange={(e) => {
                importNames(e.target.files?.[0])
                e.currentTarget.value = ''
              }}
            />
          </div>
          <p className="tk-tip">名单只保存在本机；同名会自动去重。</p>
        </div>

        {mode === 'pick' ? (
          <div className="tk-card tk-random__stage">
            <div className="tk-random__stagehead">
              <div>
                <b>抽到的同学</b>
                <span>{noRepeat ? '不重复抽取' : '可重复抽取'}</span>
              </div>
              <div className="tk-random__stageopts">
                <div className="tk-random__count" role="group" aria-label="每次抽几位">
                  {[1, 3, 5].map((n) => (
                    <button key={n} type="button" data-active={drawCount === n} onClick={() => setDrawCount(n)}>
                      {n} 人
                    </button>
                  ))}
                </div>
                <label className="tk-check">
                  <input type="checkbox" checked={noRepeat} onChange={(e) => setNoRepeat(e.target.checked)} />
                  不重复
                </label>
              </div>
            </div>
            <div className="tk-random__progressrow">
              <div className="tk-random__progress" aria-hidden="true">
                <i style={{ width: (names.length ? (drawn.length / names.length) * 100 : 0) + '%' }} />
              </div>
              <span>已抽 {drawn.length} / {names.length}</span>
            </div>
            <div className={'tk-random__result' + (rolling ? ' is-rolling' : '')} aria-live="polite">
              {names.length === 0 && !rolling ? (
                <div className="tk-random__wait">
                  <b>名单还空着</b>
                  <p>在左边每行写一个名字，或点「载入 40 人示例」。</p>
                </div>
              ) : picks.length > 0 && !rolling ? (
                <div className="tk-random__names">
                  {picks.map((n) => <span key={n} className="tk-random__name">{n}</span>)}
                </div>
              ) : (
                <span className="tk-random__rolling">{display}</span>
              )}
            </div>
            <div className="tk-random__actions">
              <button
                type="button"
                className="tk-btn tk-btn--primary tk-random__draw"
                onClick={names.length > 0 && remaining.length === 0 && noRepeat ? resetDraw : draw}
                disabled={rolling || names.length === 0}
              >
                {rolling ? '抽取中…' : names.length === 0 ? '先输入名单' : remaining.length === 0 && noRepeat ? '已抽完 · 重置' : '开始抽取'}
              </button>
              <button type="button" className="tk-btn" onClick={resetDraw} disabled={rolling || (!drawn.length && !history.length)}>重置记录</button>
            </div>
            <div className="tk-random__history">
              <div className="tk-sectionhead"><b>最近抽到</b><span>{history.length} 条</span></div>
              {history.length === 0 ? (
                <p className="tk-muted">抽到的名字会出现在这里，方便回看。</p>
              ) : (
                <div className="tk-random__chips">
                  {history.map((h, i) => <span key={h + i} className="tk-chip tk-chip--static">{h}</span>)}
                </div>
              )}
            </div>
            {drawn.length > 0 && (
              <div className="tk-random__drawn">
                <span>已抽 {drawn.length} 人</span>
                <button type="button" className="tk-link" onClick={() => setDrawn([])}>恢复全部</button>
              </div>
            )}
          </div>
        ) : (
          <div className="tk-card tk-random__stage">
            <div className="tk-random__stagehead">
              <div>
                <b>随机分组</b>
                <span>尽量平均，人数除不尽时前面的组多 1 人</span>
              </div>
              <div className="tk-random__groupctl">
                <label className="tk-field tk-field--inline">
                  <span>组数</span>
                  <input
                    className="tk-input tk-input--tiny"
                    type="number"
                    min={2}
                    max={12}
                    value={groupCount}
                    onChange={(e) => setGroupCount(Number(e.target.value))}
                  />
                </label>
                <button type="button" className="tk-btn tk-btn--primary" onClick={makeGroups} disabled={names.length < 2}>分组</button>
              </div>
            </div>
            {groups.length === 0 ? (
              <p className="tk-muted tk-random__empty">设置组数后点「分组」。每次分组都会重新洗牌。</p>
            ) : (
              <>
                <div className="tk-random__groups">
                  {groups.map((g, i) => (
                    <div key={i} className="tk-random__group" style={{ '--gc': GROUP_COLORS[i % GROUP_COLORS.length] } as CSSProperties}>
                      <div className="tk-random__groupname">第 {i + 1} 组 <span>{g.length} 人</span></div>
                      <div className="tk-random__groupnames">
                        {g.map((n) => <span key={n} className="tk-random__member">{n}</span>)}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="tk-random__actions">
                  <button type="button" className="tk-btn" onClick={makeGroups}>重新分组</button>
                  <button type="button" className="tk-btn" onClick={() => copy(groupText, '分组')}>复制分组</button>
                  {copied === '分组' && <span className="tk-ok">已复制</span>}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
