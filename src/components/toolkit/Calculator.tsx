import { useEffect, useRef, useState } from 'react'
import { evaluate } from 'mathjs'
import { formatNumber } from './data'
import { MathField } from '../MathField'
import { toTex } from '../MathInput'

/**
 * 科学计算器。
 *
 * 支持角度 / 弧度、常用函数、幂、倒数、记忆、历史、键盘输入。
 * 三角函数按当前模式换算，避免“sin(30) 得 −0.988”这种课堂事故。
 */

interface HistoryItem {
  expr: string
  result: string
}

const HISTORY_KEY = 'chordot.toolkit.calcHistory'

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const arr = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(arr)) return []
    return arr
      .filter((x): x is HistoryItem => !!x && typeof x === 'object' && typeof (x as HistoryItem).expr === 'string')
      .slice(0, 30)
  } catch {
    return []
  }
}

function normalize(src: string): string {
  return src
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/Ans/g, 'ans')
}

function scopeFor(deg: boolean, ans: number) {
  const D = Math.PI / 180
  return {
    ans,
    pi: Math.PI,
    e: Math.E,
    sin: (x: number) => Math.sin(deg ? x * D : x),
    cos: (x: number) => Math.cos(deg ? x * D : x),
    tan: (x: number) => Math.tan(deg ? x * D : x),
    asin: (x: number) => (deg ? Math.asin(x) / D : Math.asin(x)),
    acos: (x: number) => (deg ? Math.acos(x) / D : Math.acos(x)),
    atan: (x: number) => (deg ? Math.atan(x) / D : Math.atan(x)),
    ln: (x: number) => Math.log(x),
    log: (x: number) => Math.log10(x),
    log10: (x: number) => Math.log10(x),
  }
}

interface Key {
  label: string
  token?: string
  kind?: 'num' | 'op' | 'fn' | 'util' | 'eq' | 'mem'
  title?: string
  action?: 'clear' | 'back' | 'eval' | 'deg' | 'sign' | 'mc' | 'mr' | 'mplus' | 'mminus'
}

const KEYS: Key[] = [
  { label: 'MC', kind: 'mem', action: 'mc', title: '清除记忆' },
  { label: 'MR', kind: 'mem', action: 'mr', title: '读取记忆' },
  { label: 'M+', kind: 'mem', action: 'mplus', title: '加入记忆' },
  { label: 'M−', kind: 'mem', action: 'mminus', title: '从记忆减去' },
  { label: 'DEG', kind: 'util', action: 'deg', title: '角度 / 弧度' },
  { label: 'C', kind: 'util', action: 'clear', title: '清空' },
  { label: '←', kind: 'util', action: 'back', title: '退格' },

  { label: 'sin', token: 'sin(', kind: 'fn' },
  { label: 'cos', token: 'cos(', kind: 'fn' },
  { label: 'tan', token: 'tan(', kind: 'fn' },
  { label: '(', token: '(', kind: 'op' },
  { label: ')', token: ')', kind: 'op' },
  { label: '^', token: '^', kind: 'op', title: '乘方' },
  { label: '÷', token: '÷', kind: 'op' },

  { label: 'asin', token: 'asin(', kind: 'fn' },
  { label: 'acos', token: 'acos(', kind: 'fn' },
  { label: 'atan', token: 'atan(', kind: 'fn' },
  { label: '7', token: '7', kind: 'num' },
  { label: '8', token: '8', kind: 'num' },
  { label: '9', token: '9', kind: 'num' },
  { label: '×', token: '×', kind: 'op' },

  { label: 'ln', token: 'ln(', kind: 'fn', title: '自然对数' },
  { label: 'log', token: 'log(', kind: 'fn', title: '常用对数（以 10 为底）' },
  { label: '√', token: '√(', kind: 'fn' },
  { label: '4', token: '4', kind: 'num' },
  { label: '5', token: '5', kind: 'num' },
  { label: '6', token: '6', kind: 'num' },
  { label: '−', token: '−', kind: 'op' },

  { label: 'x²', token: '^2', kind: 'fn', title: '平方' },
  { label: 'xʸ', token: '^', kind: 'fn', title: '乘方' },
  { label: '1/x', token: '^(-1)', kind: 'fn', title: '倒数（等价于 ^(-1)）' },
  { label: '1', token: '1', kind: 'num' },
  { label: '2', token: '2', kind: 'num' },
  { label: '3', token: '3', kind: 'num' },
  { label: '+', token: '+', kind: 'op' },

  { label: 'abs', token: 'abs(', kind: 'fn', title: '绝对值' },
  { label: 'x!', token: '!', kind: 'fn', title: '阶乘' },
  { label: '10ˣ', token: '10^', kind: 'fn', title: '10 的幂' },
  { label: '∛', token: 'cbrt(', kind: 'fn', title: '立方根' },
  { label: 'floor', token: 'floor(', kind: 'fn', title: '向下取整' },
  { label: 'ceil', token: 'ceil(', kind: 'fn', title: '向上取整' },
  { label: 'round', token: 'round(', kind: 'fn', title: '四舍五入' },

  { label: 'π', token: 'π', kind: 'num' },
  { label: 'e', token: 'e', kind: 'num' },
  { label: 'Ans', token: 'Ans', kind: 'num' },
  { label: '0', token: '0', kind: 'num' },
  { label: '.', token: '.', kind: 'num' },
  { label: '±', kind: 'util', action: 'sign', title: '取反' },
  { label: '=', kind: 'eq', action: 'eval', title: '计算 Enter' },
]

export function Calculator() {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('0')
  const [error, setError] = useState('')
  const [deg, setDeg] = useState(true)
  const [memory, setMemory] = useState(0)
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory)
  const ansRef = useRef(0)
  const exprRef = useRef(expr)
  exprRef.current = expr

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 30)))
    } catch {
      /* 隐私模式 */
    }
  }, [history])

  const pushHistory = (item: HistoryItem) => {
    setHistory((prev) => [item, ...prev].slice(0, 30))
  }

  const evaluateNow = () => {
    const src = normalize(exprRef.current).trim()
    if (!src) return
    try {
      const value = evaluate(src, scopeFor(deg, ansRef.current)) as unknown
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        setError('结果不是有限实数；请检查除零或函数定义域。')
        return
      }
      const out = formatNumber(value, 12)
      ansRef.current = value
      setResult(out)
      setError('')
      pushHistory({ expr: exprRef.current, result: out })
    } catch (err) {
      setError('表达式有误：' + (err instanceof Error ? err.message : String(err)))
    }
  }

  const press = (key: Key) => {
    setError('')
    if (key.action === 'clear') {
      setExpr('')
      setResult('0')
      return
    }
    if (key.action === 'back') {
      setExpr((v) => v.slice(0, -1))
      return
    }
    if (key.action === 'deg') {
      setDeg((v) => !v)
      return
    }
    if (key.action === 'eval') {
      evaluateNow()
      return
    }
    if (key.action === 'sign') {
      setExpr((v) => (v.startsWith('-') ? v.slice(1) : v ? '-' + v : '-'))
      return
    }
    if (key.action === 'mc') {
      setMemory(0)
      return
    }
    if (key.action === 'mr') {
      setExpr((v) => v + String(memory))
      return
    }
    if (key.action === 'mplus' || key.action === 'mminus') {
      setMemory((m) => m + (key.action === 'mplus' ? ansRef.current : -ansRef.current))
      return
    }
    if (key.token) setExpr((v) => v + key.token)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && ['INPUT', 'TEXTAREA', 'SELECT', 'MATH-FIELD'].includes(el.tagName)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9.+\-*/^()]$/.test(e.key)) {
        e.preventDefault()
        setExpr((v) => v + (e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key))
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault()
        evaluateNow()
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        setExpr((v) => v.slice(0, -1))
      } else if (e.key === 'Escape') {
        setExpr('')
        setResult('0')
        setError('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deg])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result)
    } catch {
      setError('剪贴板不可用，请手动选中结果。')
    }
  }

  return (
    <div className="tk-calc">
      <div className="tk-calc__display">
        <div className="tk-calc__mode">
          <span>{deg ? '角度 DEG' : '弧度 RAD'}</span>
          {memory !== 0 && <span className="tk-calc__mem">M = {formatNumber(memory, 8)}</span>}
          <button className="tk-link" onClick={copy} type="button">复制结果</button>
        </div>
        <div className="tk-calc__exprhost" aria-label="表达式">
          <MathField
            value={toTex(expr)}
            className="tk-calc__exprfield"
            fieldClass="tk-calc__expr"
            ariaLabel="计算器表达式，可直接编辑"
            onChange={(_latex, next) => setExpr(next)}
            onEnter={evaluateNow}
          />
          {!expr && <span className="tk-calc__placeholder">输入表达式…</span>}
        </div>
        <div className="tk-calc__result" aria-live="polite">{result}</div>
        {error && <div className="tk-error">{error}</div>}
      </div>

      <div className="tk-calc__quick" aria-label="常用物理常量">
        <span className="tk-calc__quicklabel">常量</span>
        {[
          ['g', '9.8'],
          ['c', '3e8'],
          ['G', '6.674e-11'],
          ['e⁻', '1.602e-19'],
          ['Nₐ', '6.022e23'],
        ].map(([label, value]) => (
          <button key={label} type="button" className="tk-calc__quickbtn" title={'插入 ' + value} onClick={() => setExpr((v) => v + value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="tk-calc__keys" role="group" aria-label="计算器按键">
        {KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            className={'tk-calc__key' + (key.kind ? ' tk-calc__key--' + key.kind : '')}
            title={key.title ?? key.label}
            onClick={() => press(key)}
            data-active={key.action === 'deg' ? deg : undefined}
          >
            {key.action === 'deg' ? (deg ? 'DEG' : 'RAD') : key.label}
          </button>
        ))}
      </div>

      <div className="tk-calc__history">
        <div className="tk-calc__historyhead">
          <span>历史</span>
          <button className="tk-link" type="button" onClick={() => setHistory([])}>清空</button>
        </div>
        {history.length === 0 ? (
          <p className="tk-muted">算过的式子会留在这里，点一下可以重新代入。</p>
        ) : (
          <div className="tk-calc__hlist">
            {history.map((h, i) => (
              <button
                key={i}
                type="button"
                className="tk-calc__hitem"
                onClick={() => {
                  setExpr(h.expr)
                  setError('')
                }}
              >
                <span>{h.expr}</span>
                <b>= {h.result}</b>
              </button>
            ))}
          </div>
        )}
        <div className="tk-calc__examples">
          <div className="tk-calc__historyhead"><span>试一试</span><span>点一下填入</span></div>
          {['sin(30)', '2^10', 'sqrt(3^2+4^2)', 'log(1000)', '5!', '1.6e-19*2'].map((ex) => (
            <button key={ex} type="button" className="tk-calc__example" onClick={() => { setExpr(ex); setError('') }}>
              {ex}
            </button>
          ))}
        </div>
      </div>
      <p className="tk-tip">键盘：数字 / 运算符直接输入，Enter 计算，Backspace 退格，Esc 清空。三角函数按 DEG / RAD 切换。</p>
    </div>
  )
}
