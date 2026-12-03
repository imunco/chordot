import { useMemo, useState } from 'react'
import { UNIT_CATEGORIES, convertTemperature, formatNumber } from './data'

/**
 * 单位换算。
 *
 * 每个量纲只维护一份“到基准单位”的倍率；温度单独用仿射换算。
 * 表格会把当前值换算到该量纲的所有单位，课堂上可以直接对照。
 */

export function UnitConverter() {
  const [catId, setCatId] = useState(UNIT_CATEGORIES[0].id)
  const cat = UNIT_CATEGORIES.find((c) => c.id === catId) ?? UNIT_CATEGORIES[0]
  const [from, setFrom] = useState(cat.units[0].id)
  const [to, setTo] = useState(cat.units[1]?.id ?? cat.units[0].id)
  const [raw, setRaw] = useState('1')
  const [sig, setSig] = useState(6)
  const [copied, setCopied] = useState(false)
  const [spin, setSpin] = useState(false)
  const [query, setQuery] = useState('')

  const input = Number(raw)
  const valid = Number.isFinite(input)

  const result = useMemo(() => {
    if (!valid) return null
    try {
      if (cat.temperature) return convertTemperature(input, from, to)
      const a = cat.units.find((u) => u.id === from)
      const b = cat.units.find((u) => u.id === to)
      if (!a || !b) return null
      return (input * a.factor) / b.factor
    } catch {
      return null
    }
  }, [cat, from, to, input, valid])

  const table = useMemo(() => {
    if (!valid) return []
    const needle = query.trim().toLowerCase()
    const units = needle
      ? cat.units.filter((u) => (u.label + ' ' + u.symbol).toLowerCase().includes(needle))
      : cat.units
    try {
      return units.map((u) => {
        const value = cat.temperature ? convertTemperature(input, from, u.id) : (input * (cat.units.find((x) => x.id === from)?.factor ?? 1)) / u.factor
        return { ...u, value }
      })
    } catch {
      return []
    }
  }, [cat, from, input, valid, query])

  const changeCat = (id: string, keepQuery = false) => {
    const next = UNIT_CATEGORIES.find((c) => c.id === id) ?? UNIT_CATEGORIES[0]
    setCatId(next.id)
    setFrom(next.units[0].id)
    setTo(next.units[1]?.id ?? next.units[0].id)
    if (!keepQuery) setQuery('')
  }

  const search = (value: string) => {
    setQuery(value)
    const needle = value.trim().toLowerCase()
    if (!needle) return
    const inCurrent = cat.units.some((u) => (u.label + ' ' + u.symbol).toLowerCase().includes(needle))
    if (inCurrent) return
    const found = UNIT_CATEGORIES.find(
      (c) =>
        c.label.toLowerCase().includes(needle) ||
        c.units.some((u) => (u.label + ' ' + u.symbol).toLowerCase().includes(needle)),
    )
    if (found) changeCat(found.id, true)
  }

  const swap = () => {
    setFrom(to)
    setTo(from)
    if (result !== null) setRaw(String(Number(result.toPrecision(sig))))
    setSpin(true)
    window.setTimeout(() => setSpin(false), 360)
  }

  const common = [
    { label: '1 m = 100 cm', catId: 'length', from: 'm', to: 'cm', value: '1' },
    { label: '1 kg = 2 斤', catId: 'mass', from: 'kg', to: 'jin', value: '1' },
    { label: '1 kgf ≈ 9.81 N', catId: 'force', from: 'kgf', to: 'n', value: '1' },
    { label: '1 atm ≈ 101.3 kPa', catId: 'pressure', from: 'atm', to: 'kpa', value: '1' },
    { label: '1 kWh = 3.6×10⁶ J', catId: 'energy', from: 'kwh', to: 'j', value: '1' },
    { label: '100 °C = 212 °F', catId: 'temperature', from: 'c', to: 'f', value: '100' },
  ]

  const applyCommon = (item: (typeof common)[number]) => {
    const next = UNIT_CATEGORIES.find((c) => c.id === item.catId)
    if (!next) return
    setCatId(next.id)
    setFrom(item.from)
    setTo(item.to)
    setRaw(item.value)
    setQuery('')
  }

  const copy = async () => {
    if (result === null) return
    try {
      await navigator.clipboard.writeText(formatNumber(result, sig))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* 忽略 */
    }
  }

  const fromUnit = cat.units.find((u) => u.id === from)
  const toUnit = cat.units.find((u) => u.id === to)
  const badTemperature = cat.temperature && valid && (from === 'c' ? input < -273.15 : from === 'f' ? input < -459.67 : input < 0)

  return (
    <div className="tk-units">
      <div className="tk-units__searchrow">
        <input
          className="tk-input tk-units__search"
          aria-label="搜索单位"
          value={query}
          placeholder="搜索单位（例如：千帕、kWh、节）…"
          onChange={(e) => search(e.target.value)}
        />
        {query && <span className="tk-pill">{table.length} 个匹配</span>}
      </div>

      <div className="tk-units__cats">
        {UNIT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className="tk-chip"
            data-active={c.id === cat.id}
            onClick={() => changeCat(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="tk-units__common" aria-label="常用换算">
        <span className="tk-units__commonlabel">常用</span>
        {common.map((item) => (
          <button
            key={item.label}
            type="button"
            className="tk-units__commonbtn"
            data-active={cat.id === item.catId && from === item.from && to === item.to}
            onClick={() => applyCommon(item)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="tk-units__main">
        <div className="tk-card tk-units__card">
          <div className="tk-units__row">
            <label className="tk-field">
              <span>从</span>
              <input
                className="tk-input tk-units__input"
                value={raw}
                inputMode="decimal"
                onChange={(e) => setRaw(e.target.value)}
                aria-label="输入数值"
              />
              <select className="tk-select" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="原单位">
                {cat.units.map((u) => (
                  <option key={u.id} value={u.id}>{u.label}（{u.symbol}）</option>
                ))}
              </select>
            </label>
            <button type="button" className="tk-swap" data-spin={spin} onClick={swap} title="交换单位">⇄</button>
            <label className="tk-field">
              <span>到</span>
              <div className={'tk-units__result' + (badTemperature ? ' is-bad' : '')}>
                {badTemperature ? '低于绝对零度' : result === null ? '—' : formatNumber(result, sig)}
              </div>
              <select className="tk-select" value={to} onChange={(e) => setTo(e.target.value)} aria-label="目标单位">
                {cat.units.map((u) => (
                  <option key={u.id} value={u.id}>{u.label}（{u.symbol}）</option>
                ))}
              </select>
            </label>
          </div>

          <div className="tk-units__equation">
            <b>{raw || '0'} <i>{fromUnit?.symbol}</i></b>
            <span>=</span>
            <b>{badTemperature ? '—' : result === null ? '—' : formatNumber(result, sig)} <i>{toUnit?.symbol}</i></b>
          </div>

          <div className="tk-units__meta">
            <span>{fromUnit?.symbol} → {toUnit?.symbol}</span>
            <span>
              换算关系：
              {cat.temperature
                ? '温度是仿射量，按 0 °C = 273.15 K 换算'
                : `1 ${fromUnit?.symbol} = ${formatNumber((fromUnit?.factor ?? 1) / (toUnit?.factor ?? 1), 8)} ${toUnit?.symbol}`}
            </span>
          </div>

          <div className="tk-units__actions">
            <label className="tk-field tk-field--inline">
              <span>有效数字</span>
              <select className="tk-select" value={sig} onChange={(e) => setSig(Number(e.target.value))}>
                {[4, 6, 8, 10].map((n) => <option key={n} value={n}>{n} 位</option>)}
              </select>
            </label>
            <button type="button" className="tk-btn" onClick={copy} disabled={result === null}>复制结果</button>
            <button type="button" className="tk-btn" onClick={() => setRaw('1')}>重置数值</button>
            <span className="tk-tip">{cat.note ?? '同一量纲内换算，结果按有效数字显示。'}</span>
            {copied && <span className="tk-ok">已复制</span>}
          </div>
        </div>

        <div className="tk-card tk-units__tablecard">
          <div className="tk-sectionhead">
            <b>当前值的全部单位</b>
            <span>{badTemperature ? '输入超出物理范围' : `${raw || '0'} ${fromUnit?.symbol}`}</span>
          </div>
          <div className="tk-units__table">
            {table.length === 0 && <p className="tk-muted">没有匹配的单位，换个关键词试试。</p>}
            {table.map((u) => (
              <button
                key={u.id}
                type="button"
                className="tk-units__trow"
                data-active={u.id === to}
                onClick={() => setTo(u.id)}
                title={'设为结果单位'}
              >
                <span>{u.label}</span>
                <i>{u.symbol}</i>
                <b>{badTemperature ? '—' : formatNumber(u.value, sig)}</b>
              </button>
            ))}
          </div>
          <p className="tk-tip">
            点击任意一行可把它设为结果单位。1 mL = 1 cm³；1 亩 ≈ 666.7 m²；斤、两按市制。
          </p>
        </div>
      </div>
    </div>
  )
}
