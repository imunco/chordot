import { useMemo, useState } from 'react'
import { CONSTANTS, FORMULA_CATEGORIES, FORMULAS } from './data'
import { MathText } from '../MathText'

/**
 * 公式速查：按章节筛选 + 搜索 + 变量/条件说明 + 常用常量。
 * 内容按高中教材口径整理，不追求大学物理的完整符号体系。
 */

export function FormulaBook() {
  const [cat, setCat] = useState<string>('全部')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(FORMULAS[0].id)
  const [copied, setCopied] = useState(false)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return FORMULAS.filter((f) => {
      if (cat !== '全部' && f.cat !== cat) return false
      if (!needle) return true
      return (f.name + f.expr + f.vars + f.note + f.cat).toLowerCase().includes(needle)
    })
  }, [cat, q])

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

  return (
    <div className="tk-formula">
      <div className="tk-formula__side">
        <input
          className="tk-input tk-formula__search"
          value={q}
          placeholder="搜索公式、符号或章节…"
          onChange={(e) => setQ(e.target.value)}
        />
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
                <i>{f.cat}</i>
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
            <button type="button" className="tk-btn" onClick={() => copy(formula.expr)}>{copied ? '已复制' : '复制公式'}</button>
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

        <details className="tk-formula__constants">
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
