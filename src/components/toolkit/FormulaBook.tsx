import { useMemo, useState } from 'react'
import { CONSTANTS, FORMULA_CATEGORIES, FORMULAS } from './data'
import { MathText } from '../MathText'

/**
 * 公式速查：按章节筛选 + 搜索 + 变量/条件说明 + 常用常量。
 * 内容按高中教材口径整理，不追求大学物理的完整符号体系。
 */

const FAV_KEY = 'chordot.toolkit.formulaFav'
const CAT_COLORS = ['#3d5a66', '#9a5b4a', '#4a6b55', '#7a5f8a', '#b08a3e', '#2f6f9f']
const catColor = (cat: string) => CAT_COLORS[Math.max(0, (FORMULA_CATEGORIES as readonly string[]).indexOf(cat)) % CAT_COLORS.length]

function loadFav(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    const arr = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function FormulaBook() {
  const [cat, setCat] = useState<string>('全部')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(FORMULAS[0].id)
  const [copied, setCopied] = useState(false)
  const [fav, setFav] = useState<string[]>(loadFav)
  const [favOnly, setFavOnly] = useState(false)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return FORMULAS.filter((f) => {
      if (favOnly && !fav.includes(f.id)) return false
      if (cat !== '全部' && f.cat !== cat) return false
      if (!needle) return true
      return (f.name + f.expr + f.vars + f.note + f.cat).toLowerCase().includes(needle)
    })
  }, [cat, q, favOnly, fav])

  // 搜索 / 分类变化后，如果原选中项不在结果里，详情自动跟随第一条结果。
  const formula = list.find((f) => f.id === sel) ?? list[0] ?? FORMULAS.find((f) => f.id === sel) ?? FORMULAS[0]

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* 忽略 */
    }
  }

  const toggleFav = (id: string) => {
    setFav((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next))
      } catch {
        /* 隐私模式 */
      }
      return next
    })
  }

  const step = (dir: 1 | -1) => {
    const pool = list.length > 0 ? list : FORMULAS
    const at = pool.findIndex((f) => f.id === formula.id)
    const next = pool[(at + dir + pool.length) % pool.length]
    if (next) setSel(next.id)
  }

  const random = () => {
    const pool = list.length > 1 ? list : FORMULAS
    const next = pool[Math.floor(Math.random() * pool.length)]
    if (next) setSel(next.id)
  }

  const common = FORMULAS.slice(0, 6)

  return (
    <div className="tk-formula">
      <div className="tk-formula__side">
        <input
          className="tk-input tk-formula__search"
          value={q}
          placeholder="搜索公式、符号或章节…"
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="tk-formula__sidehead">
          <span>公式 <b>{FORMULAS.length}</b></span>
          <button type="button" className="tk-formula__favfilter" data-active={favOnly} onClick={() => setFavOnly((v) => !v)}>
            ★ 收藏 {fav.length > 0 ? fav.length : ''}
          </button>
        </div>
        <div className="tk-formula__common">
          {common.map((f) => (
            <button key={f.id} type="button" onClick={() => setSel(f.id)}>{f.name}</button>
          ))}
        </div>
        <div className="tk-formula__cats">
          <button type="button" className="tk-chip" data-active={cat === '全部'} onClick={() => setCat('全部')}>
            全部 <i>{FORMULAS.length}</i>
          </button>
          {FORMULA_CATEGORIES.map((c) => {
            const n = FORMULAS.filter((f) => f.cat === c).length
            return (
              <button key={c} type="button" className="tk-chip" data-active={cat === c} onClick={() => setCat(c)}>
                {c} <i>{n}</i>
              </button>
            )
          })}
        </div>
        <div className="tk-formula__list">
          {list.length === 0 ? (
            <p className="tk-muted">没有匹配的公式。</p>
          ) : (
            list.map((f) => (
              <button
                key={f.id}
                type="button"
                className="tk-formula__item"
                data-active={f.id === formula.id}
                onClick={() => setSel(f.id)}
              >
                <span>{f.name}</span>
                <span className="tk-formula__item-math">
                  <MathText tex={f.expr} className="mathx--compact" />
                </span>
                <i className="tk-formula__itemcat" style={{ color: catColor(f.cat) }}>
                  <span style={{ background: catColor(f.cat) }} />
                  {f.cat}
                </i>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="tk-formula__main">
        <div className="tk-formula__detail">
          <div className="tk-formula__detailhead">
            <div>
              <span className="tk-pill">{formula.cat}</span>
              <h3>{formula.name}</h3>
            </div>
            <div className="tk-formula__detailtools">
              <button
                type="button"
                className="tk-formula__star"
                data-active={fav.includes(formula.id)}
                title={fav.includes(formula.id) ? '取消收藏' : '收藏这条公式'}
                onClick={() => toggleFav(formula.id)}
              >
                ★
              </button>
              <div className="tk-formula__nav">
                <button type="button" title="上一条" onClick={() => step(-1)}>‹</button>
                <button type="button" title="随机一条" onClick={random}>随机</button>
                <button type="button" title="下一条" onClick={() => step(1)}>›</button>
              </div>
              <button type="button" className="tk-btn" onClick={() => copy(formula.expr)}>{copied ? '已复制' : '复制公式'}</button>
            </div>
          </div>
          <div className="tk-formula__expr">
            <MathText tex={formula.expr} display />
          </div>
          <div className="tk-formula__meta">
            <div>
              <b>变量与单位</b>
              <p>{formula.vars}</p>
            </div>
            <div>
              <b>适用条件 / 易错点</b>
              <p>{formula.note}</p>
            </div>
          </div>
        </div>

        <details className="tk-formula__constants" open>
          <summary>
            <b>常用物理常量</b>
            <span>{CONSTANTS.length} 个</span>
          </summary>
          <div className="tk-formula__constgrid">
            {CONSTANTS.map((c) => (
              <div key={c.symbol} className="tk-formula__const">
                <span className="tk-formula__sym">{c.symbol}</span>
                <div>
                  <b>{c.name}</b>
                  <code>{c.value} {c.unit}</code>
                  <i>{c.note}</i>
                </div>
              </div>
            ))}
          </div>
        </details>

        <p className="tk-tip">
          公式中的 sin / cos 角度按数学惯例使用弧度；若题目给的是角度，请先换算。G 与 g 不是同一个量。
        </p>
      </div>
    </div>
  )
}
