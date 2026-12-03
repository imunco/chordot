import { useEffect, useMemo, useRef, useState } from 'react'
import { compile } from 'mathjs'
import { MathField } from '../MathField'
import { toTex } from '../MathInput'

/**
 * 函数图像工具。
 *
 * 画布按设备像素比缩放；坐标范围、自动 Y、网格步长、交叉读数都在这里算，
 * 不依赖外部绘图库，离线也能用。
 */

interface Curve {
  id: number
  expr: string
  color: string
  visible: boolean
}

const COLORS = ['#2f6f9f', '#9a5b4a', '#4a6b55', '#7a5f8a']
const DEFAULT_CURVES: Curve[] = [
  { id: 1, expr: 'sin(x)', color: COLORS[0], visible: true },
  { id: 2, expr: 'cos(x)', color: COLORS[1], visible: true },
]

const TAU = Math.PI * 2
const DEFAULT_VIEW = { x0: -TAU, x1: TAU, y0: -2.4, y1: 2.4 }

function normalizeExpr(src: string): string {
  return src
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/\blg\s*\(/g, 'log10(')
    .replace(/\blog\s*\(/g, 'log10(')
    .replace(/\bln\s*\(/g, 'log(')
}

function niceStep(span: number, target = 8): number {
  const raw = Math.abs(span) / Math.max(1, target)
  if (!Number.isFinite(raw) || raw <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  const n = raw / p
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return m * p
}

function tickLabel(v: number, step: number): string {
  if (Math.abs(v) < step * 1e-8) return '0'
  if (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0)) return v.toExponential(1)
  const digits = Math.max(0, -Math.floor(Math.log10(step)) + 1)
  return Number(v.toFixed(Math.min(6, digits))).toString()
}

function compileCurves(curves: Curve[]) {
  return curves.map((c) => {
    if (!c.expr.trim()) return { ...c, fn: null, error: '' }
    try {
      const fn = compile(normalizeExpr(c.expr))
      return { ...c, fn, error: '' }
    } catch (err) {
      return { ...c, fn: null, error: err instanceof Error ? err.message : String(err) }
    }
  })
}

type Compiled = ReturnType<typeof compileCurves>[number]

function autoYRange(items: Compiled[], x0: number, x1: number): [number, number] {
  const values: number[] = []
  for (const item of items) {
    if (!item.visible || !item.fn) continue
    for (let i = 0; i <= 480; i += 1) {
      const x = x0 + ((x1 - x0) * i) / 480
      try {
        const y = item.fn.evaluate({ x }) as unknown
        if (typeof y === 'number' && Number.isFinite(y) && Math.abs(y) < 1e8) values.push(y)
      } catch {
        /* 定义域外跳过 */
      }
    }
  }
  if (values.length < 4) return [-5, 5]
  values.sort((a, b) => a - b)
  const lo = values[Math.floor(values.length * 0.02)]
  const hi = values[Math.floor(values.length * 0.98)]
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [-5, 5]
  let a = Math.min(lo, 0)
  let b = Math.max(hi, 0)
  if (b - a < 1e-3) {
    a -= 1
    b += 1
  }
  const pad = (b - a) * 0.1
  return [a - pad, b + pad]
}


type Crossing = { x: number; y: number; color: string; a: string; b: string }

function findCrossings(items: Compiled[], x0: number, x1: number, y0: number, y1: number): Crossing[] {
  const active = items.filter((c) => c.visible && c.fn && c.expr.trim())
  const out: Crossing[] = []
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i]
      const b = active[j]
      let prevX = x0
      let prevD = NaN
      for (let k = 0; k <= 420; k += 1) {
        const x = x0 + ((x1 - x0) * k) / 420
        let d = NaN
        try {
          const ya = a.fn!.evaluate({ x }) as number
          const yb = b.fn!.evaluate({ x }) as number
          if (Number.isFinite(ya) && Number.isFinite(yb)) d = ya - yb
        } catch {
          d = NaN
        }
        if (Number.isFinite(d) && Number.isFinite(prevD) && Math.sign(d) !== Math.sign(prevD) && Math.abs(d) < 50) {
          let lo = prevX
          let hi = x
          let flo = prevD
          for (let step = 0; step < 34; step += 1) {
            const mid = (lo + hi) / 2
            let fm = NaN
            try {
              const ya = a.fn!.evaluate({ x: mid }) as number
              const yb = b.fn!.evaluate({ x: mid }) as number
              if (Number.isFinite(ya) && Number.isFinite(yb)) fm = ya - yb
            } catch {
              fm = NaN
            }
            if (!Number.isFinite(fm)) break
            if (Math.sign(fm) === Math.sign(flo)) {
              lo = mid
              flo = fm
            } else {
              hi = mid
            }
          }
          const xc = (lo + hi) / 2
          let yc = NaN
          try {
            yc = a.fn!.evaluate({ x: xc }) as number
          } catch {
            yc = NaN
          }
          if (Number.isFinite(yc) && yc >= y0 && yc <= y1 && !out.some((o) => Math.abs(o.x - xc) < 1e-4)) {
            out.push({ x: xc, y: yc, color: a.color, a: a.expr, b: b.expr })
          }
        }
        prevX = x
        prevD = d
      }
    }
  }
  return out.slice(0, 10)
}

function Spark({ expr, color }: { expr: string; color: string }) {
  const path = useMemo(() => {
    try {
      const fn = compile(normalizeExpr(expr))
      const pts: string[] = []
      for (let i = 0; i <= 30; i += 1) {
        const x = -Math.PI * 2 + (Math.PI * 4 * i) / 30
        const y = fn.evaluate({ x }) as unknown
        if (typeof y !== 'number' || !Number.isFinite(y) || Math.abs(y) > 20) {
          pts.push('')
          continue
        }
        pts.push((4 + (i / 30) * 40).toFixed(1) + ',' + (9 - Math.max(-8, Math.min(8, y)) * 0.9).toFixed(1))
      }
      return pts
    } catch {
      return []
    }
  }, [expr])
  return (
    <svg className="tk-graph__spark" viewBox="0 0 48 18" aria-hidden="true">
      <line x1="4" y1="9" x2="44" y2="9" stroke="#e8e2d7" strokeWidth="0.7" />
      {path.map((p, i) => {
        if (!p || i === 0) return null
        const prev = path[i - 1]
        if (!prev) return null
        const [x1, y1] = prev.split(',')
        const [x2, y2] = p.split(',')
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      })}
    </svg>
  )
}

export function GraphTool() {
  const [curves, setCurves] = useState<Curve[]>(DEFAULT_CURVES)
  const [view, setView] = useState(DEFAULT_VIEW)
  const [yAuto, setYAuto] = useState(true)
  const [size, setSize] = useState({ w: 720, h: 420 })
  const [trace, setTrace] = useState<{ x: number; y: number } | null>(null)
  const [pinned, setPinned] = useState<{ x: number; y: number } | null>(null)
  const [showCross, setShowCross] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; view: typeof DEFAULT_VIEW; moved: boolean } | null>(null)
  const viewRef = useRef(view)
  viewRef.current = view
  const yAutoRef = useRef(yAuto)
  yAutoRef.current = yAuto

  const compiled = useMemo(() => compileCurves(curves), [curves])
  const autoY = useMemo(() => autoYRange(compiled, view.x0, view.x1), [compiled, view.x0, view.x1])
  const actualY: [number, number] = yAuto ? autoY : [view.y0, view.y1]
  const crossings = useMemo(
    () => (showCross ? findCrossings(compiled, view.x0, view.x1, actualY[0], actualY[1]) : []),
    [compiled, view.x0, view.x1, actualY[0], actualY[1], showCross],
  )

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSize({ w: Math.round(r.width), h: Math.round(r.height) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1))
    canvas.width = Math.max(1, Math.round(size.w * dpr))
    canvas.height = Math.max(1, Math.round(size.h * dpr))
    canvas.style.width = size.w + 'px'
    canvas.style.height = size.h + 'px'
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.w, size.h)
    ctx.fillStyle = '#fbfaf7'
    ctx.fillRect(0, 0, size.w, size.h)

    const pad = { l: 52, r: 18, t: 18, b: 34 }
    const W = Math.max(40, size.w - pad.l - pad.r)
    const H = Math.max(40, size.h - pad.t - pad.b)
    const { x0, x1 } = view
    const [y0, y1] = actualY
    const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0 || 1)) * W
    const sy = (y: number) => pad.t + (1 - (y - y0) / (y1 - y0 || 1)) * H

    const xStep = niceStep(x1 - x0, 9)
    const yStep = niceStep(y1 - y0, 7)
    ctx.strokeStyle = '#e8e5e0'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    for (let x = Math.ceil(x0 / xStep) * xStep; x <= x1 + xStep * 0.001; x += xStep) {
      const px = sx(x)
      ctx.moveTo(px, pad.t)
      ctx.lineTo(px, pad.t + H)
    }
    for (let y = Math.ceil(y0 / yStep) * yStep; y <= y1 + yStep * 0.001; y += yStep) {
      const py = sy(y)
      ctx.moveTo(pad.l, py)
      ctx.lineTo(pad.l + W, py)
    }
    ctx.stroke()

    // 坐标轴
    ctx.strokeStyle = '#b9b4ac'
    ctx.lineWidth = 1
    ctx.beginPath()
    if (y0 <= 0 && y1 >= 0) {
      ctx.moveTo(pad.l, sy(0))
      ctx.lineTo(pad.l + W, sy(0))
    }
    if (x0 <= 0 && x1 >= 0) {
      ctx.moveTo(sx(0), pad.t)
      ctx.lineTo(sx(0), pad.t + H)
    }
    ctx.stroke()

    // 刻度文字
    ctx.fillStyle = '#8e8a84'
    ctx.font = "10px 'IBM Plex Mono', Consolas, monospace"
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (let x = Math.ceil(x0 / xStep) * xStep; x <= x1 + xStep * 0.001; x += xStep) {
      if (Math.abs(x) < xStep * 1e-8) continue
      ctx.fillText(tickLabel(x, xStep), sx(x), pad.t + H + 8)
    }
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (let y = Math.ceil(y0 / yStep) * yStep; y <= y1 + yStep * 0.001; y += yStep) {
      if (Math.abs(y) < yStep * 1e-8) continue
      ctx.fillText(tickLabel(y, yStep), pad.l - 8, sy(y))
    }

    // 曲线
    for (const item of compiled) {
      if (!item.visible || !item.fn) continue
      ctx.strokeStyle = item.color
      ctx.lineWidth = 2
      ctx.beginPath()
      let drawing = false
      let prevY = NaN
      const n = Math.max(160, Math.round(W * 1.6))
      for (let i = 0; i <= n; i += 1) {
        const x = x0 + ((x1 - x0) * i) / n
        let y: number
        try {
          y = item.fn.evaluate({ x }) as number
        } catch {
          drawing = false
          prevY = NaN
          continue
        }
        if (typeof y !== 'number' || !Number.isFinite(y) || Math.abs(y) > 1e8) {
          drawing = false
          prevY = NaN
          continue
        }
        const px = sx(x)
        const py = sy(y)
        if (py < pad.t - H * 2 || py > pad.t + H * 3) {
          drawing = false
          prevY = y
          continue
        }
        // 避免把渐近线两侧的点用一条竖线连起来
        if (drawing && Number.isFinite(prevY) && Math.abs(y - prevY) > (y1 - y0) * 8) {
          drawing = false
        }
        if (!drawing) {
          ctx.moveTo(px, py)
          drawing = true
        } else {
          ctx.lineTo(px, py)
        }
        prevY = y
      }
      ctx.stroke()
    }


    // 交点：两条可见曲线的交点，画成小圆点
    if (showCross) {
      for (const c of crossings) {
        const px = sx(c.x)
        const py = sy(c.y)
        ctx.fillStyle = '#fffdf8'
        ctx.strokeStyle = c.color
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(px, py, 4.2, 0, TAU)
        ctx.fill()
        ctx.stroke()
        if (crossings.length <= 4) {
          ctx.fillStyle = 'rgba(255, 253, 248, 0.92)'
          const label = '(' + tickLabel(c.x, 1e-3) + ', ' + tickLabel(c.y, 1e-3) + ')'
          ctx.font = "9px 'IBM Plex Mono', Consolas, monospace"
          const tw = ctx.measureText(label).width + 8
          const lx = Math.min(pad.l + W - tw - 2, Math.max(pad.l + 2, px + 7))
          const ly = Math.max(pad.t + 2, py - 20)
          ctx.fillRect(lx, ly, tw, 14)
          ctx.fillStyle = '#3d5a66'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText(label, lx + 4, ly + 7)
        }
      }
    }

    // 钉住的描点：竖线 + 每条曲线的值
    if (pinned) {
      const px = sx(pinned.x)
      const py = sy(pinned.y)
      ctx.strokeStyle = 'rgba(61, 90, 102, 0.45)'
      ctx.lineWidth = 0.9
      ctx.setLineDash([2, 4])
      ctx.beginPath()
      ctx.moveTo(px, pad.t)
      ctx.lineTo(px, pad.t + H)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#3d5a66'
      ctx.beginPath()
      ctx.arc(px, py, 3.4, 0, TAU)
      ctx.fill()
      for (const item of compiled) {
        if (!item.visible || !item.fn) continue
        let y: number
        try {
          y = item.fn.evaluate({ x: pinned.x }) as number
        } catch {
          continue
        }
        if (!Number.isFinite(y) || y < y0 || y > y1) continue
        ctx.fillStyle = '#fffdf8'
        ctx.strokeStyle = item.color
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(px, sy(y), 3.2, 0, TAU)
        ctx.fill()
        ctx.stroke()
      }
    }

    // 图例
    let legendY = pad.t + 10
    for (const item of compiled) {
      if (!item.visible || !item.expr.trim()) continue
      ctx.fillStyle = item.fn ? item.color : '#b06a50'
      ctx.fillRect(pad.l + 10, legendY, 14, 3)
      ctx.fillStyle = '#3d5a66'
      ctx.font = "11px 'IBM Plex Sans SC', 'Microsoft YaHei', sans-serif"
      ctx.textAlign = 'left'
      ctx.fillText(item.expr.slice(0, 32), pad.l + 30, legendY - 4)
      legendY += 18
    }

    // 十字读数
    if (trace && trace.x >= x0 && trace.x <= x1) {
      ctx.strokeStyle = 'rgba(61, 90, 102, 0.5)'
      ctx.lineWidth = 0.8
      ctx.setLineDash([3, 4])
      ctx.beginPath()
      ctx.moveTo(sx(trace.x), pad.t)
      ctx.lineTo(sx(trace.x), pad.t + H)
      ctx.stroke()
      ctx.setLineDash([])
      const rows: string[] = []
      for (const item of compiled) {
        if (!item.visible || !item.fn) continue
        let y: number
        try {
          y = item.fn.evaluate({ x: trace.x }) as number
        } catch {
          continue
        }
        if (typeof y !== 'number' || !Number.isFinite(y) || Math.abs(y) > 1e8) continue
        if (y >= y0 && y <= y1) {
          ctx.fillStyle = '#fff'
          ctx.strokeStyle = item.color
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.arc(sx(trace.x), sy(y), 3.6, 0, TAU)
          ctx.fill()
          ctx.stroke()
        }
        rows.push(item.expr + ' = ' + tickLabel(y, 1e-4))
      }
      if (rows.length) {
        const text = 'x = ' + tickLabel(trace.x, 1e-3) + '  ' + rows.join('   ')
        ctx.font = "10.5px 'IBM Plex Mono', Consolas, monospace"
        const tw = Math.min(W - 16, ctx.measureText(text).width + 16)
        ctx.fillStyle = 'rgba(255,255,255,0.94)'
        ctx.strokeStyle = '#d8d4ce'
        ctx.lineWidth = 0.8
        ctx.fillRect(pad.l + 8, pad.t + H - 28, tw, 20)
        ctx.strokeRect(pad.l + 8, pad.t + H - 28, tw, 20)
        ctx.fillStyle = '#3d5a66'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, pad.l + 16, pad.t + H - 18)
      }
    }
  }, [size, view, actualY, compiled, trace, pinned, crossings, showCross])

  // 滚轮缩放：必须用原生监听才能 preventDefault
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = canvas.getBoundingClientRect()
      const px = e.clientX - r.left
      const py = e.clientY - r.top
      const v = viewRef.current
      const pad = { l: 52, r: 18, t: 18, b: 34 }
      const W = Math.max(40, r.width - pad.l - pad.r)
      const H = Math.max(40, r.height - pad.t - pad.b)
      const fx = (px - pad.l) / W
      const fy = 1 - (py - pad.t) / H
      const cx = v.x0 + (v.x1 - v.x0) * Math.max(0, Math.min(1, fx))
      const zoom = e.deltaY < 0 ? 1.15 : 1 / 1.15
      const nx0 = cx - (cx - v.x0) / zoom
      const nx1 = cx + (v.x1 - cx) / zoom
      if (yAutoRef.current) {
        setView({ ...v, x0: nx0, x1: nx1 })
      } else {
        const cy = v.y0 + (v.y1 - v.y0) * Math.max(0, Math.min(1, fy))
        setView({
          x0: nx0,
          x1: nx1,
          y0: cy - (cy - v.y0) / zoom,
          y1: cy + (v.y1 - cy) / zoom,
        })
      }
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  const reset = () => {
    setView(DEFAULT_VIEW)
    setYAuto(true)
    setTrace(null)
    setPinned(null)
  }

  const exportPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const a = document.createElement('a')
    a.download = '函数图像.png'
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  const setCurve = (id: number, patch: Partial<Curve>) => {
    setCurves((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  const addCurve = () => {
    if (curves.length >= 4) return
    setCurves((prev) => [
      ...prev,
      { id: Math.max(0, ...prev.map((c) => c.id)) + 1, expr: '', color: COLORS[prev.length % COLORS.length], visible: true },
    ])
  }

  const removeCurve = (id: number) => {
    setCurves((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== id)))
  }

  const visibleCurves = compiled.filter((c) => c.visible && c.fn && c.expr.trim())
  const tableXs = useMemo(() => {
    const list: number[] = []
    const n = 5
    for (let i = 0; i < n; i += 1) list.push(view.x0 + ((view.x1 - view.x0) * i) / (n - 1))
    if (trace) list.push(trace.x)
    if (pinned) list.push(pinned.x)
    return Array.from(new Set(list.map((x) => Number(x.toPrecision(6))))).sort((a, b) => a - b)
  }, [view.x0, view.x1, trace, pinned])
  const tableRows = tableXs.map((x) => ({
    x,
    vals: visibleCurves.map((c) => {
      try {
        const y = c.fn!.evaluate({ x }) as unknown
        return typeof y === 'number' && Number.isFinite(y) ? y : null
      } catch {
        return null
      }
    }),
  }))
  const fmtCell = (v: number | null) => {
    if (v === null) return '—'
    if (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-4 && v !== 0)) return v.toExponential(2)
    return Number(v.toPrecision(5)).toString()
  }

  const zoomBy = (factor: number) => {
    const cx = (view.x0 + view.x1) / 2
    const nx0 = cx - (cx - view.x0) / factor
    const nx1 = cx + (view.x1 - cx) / factor
    if (yAuto) setView({ ...view, x0: nx0, x1: nx1 })
    else {
      const cy = (view.y0 + view.y1) / 2
      setView({ x0: nx0, x1: nx1, y0: cy - (cy - view.y0) / factor, y1: cy + (view.y1 - cy) / factor })
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    dragRef.current = {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      view: { ...view, y0: actualY[0], y1: actualY[1] },
      moved: false,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const pad = { l: 52, r: 18, t: 18, b: 34 }
    const W = Math.max(40, r.width - pad.l - pad.r)
    const H = Math.max(40, r.height - pad.t - pad.b)
    const inPlot = px >= pad.l && px <= pad.l + W && py >= pad.t && py <= pad.t + H
    const x = view.x0 + ((px - pad.l) / W) * (view.x1 - view.x0)
    const y = actualY[1] - ((py - pad.t) / H) * (actualY[1] - actualY[0])
    if (inPlot) setTrace({ x, y })
    const d = dragRef.current
    if (!d) return
    if (Math.abs(px - d.x) + Math.abs(py - d.y) > 3) d.moved = true
    if (!d.moved) return
    const dx = ((px - d.x) / W) * (d.view.x1 - d.view.x0)
    const dy = ((py - d.y) / H) * (d.view.y1 - d.view.y0)
    setYAuto(false)
    setView({ x0: d.view.x0 - dx, x1: d.view.x1 - dx, y0: d.view.y0 + dy, y1: d.view.y1 + dy })
  }

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    dragRef.current = null
    if (d && !d.moved) {
      const r = e.currentTarget.getBoundingClientRect()
      const px = e.clientX - r.left
      const py = e.clientY - r.top
      const pad = { l: 52, r: 18, t: 18, b: 34 }
      const W = Math.max(40, r.width - pad.l - pad.r)
      const H = Math.max(40, r.height - pad.t - pad.b)
      if (px >= pad.l && px <= pad.l + W && py >= pad.t && py <= pad.t + H) {
        const x = view.x0 + ((px - pad.l) / W) * (view.x1 - view.x0)
        const y = actualY[1] - ((py - pad.t) / H) * (actualY[1] - actualY[0])
        setPinned({ x, y })
      }
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const setXBound = (side: 'x0' | 'x1', raw: string) => {
    const n = Number(raw)
    if (!Number.isFinite(n)) return
    setView((v) => {
      const next = side === 'x0' ? { ...v, x0: n } : { ...v, x1: n }
      if (next.x1 - next.x0 < 0.01) return v
      return next
    })
    setYAuto(true)
  }

  return (
    <div className="tk-graph">
      <div className="tk-graph__bar">
        <div className="tk-graph__views">
          <button type="button" className="tk-btn" onClick={() => zoomBy(1.25)} title="放大">＋</button>
          <button type="button" className="tk-btn" onClick={() => zoomBy(1 / 1.25)} title="缩小">−</button>
          <button type="button" className="tk-btn" onClick={reset}>复位</button>
          <button type="button" className="tk-btn" onClick={exportPng}>导出 PNG</button>
        </div>
        <div className="tk-graph__xrange">
          <label>X 最小<input type="number" step="0.1" value={Number(view.x0.toFixed(3))} onChange={(e) => setXBound('x0', e.target.value)} /></label>
          <label>X 最大<input type="number" step="0.1" value={Number(view.x1.toFixed(3))} onChange={(e) => setXBound('x1', e.target.value)} /></label>
        </div>
        <label className="tk-check">
          <input
            type="checkbox"
            checked={yAuto}
            onChange={(e) => {
              if (!e.target.checked) setView((v) => ({ ...v, y0: autoY[0], y1: autoY[1] }))
              setYAuto(e.target.checked)
            }}
          />
          自动 Y
        </label>
        {!yAuto && (
          <div className="tk-graph__yrange">
            <label>Y 最小<input type="number" value={Number(view.y0.toFixed(3))} onChange={(e) => setView((v) => ({ ...v, y0: Number(e.target.value) }))} /></label>
            <label>Y 最大<input type="number" value={Number(view.y1.toFixed(3))} onChange={(e) => setView((v) => ({ ...v, y1: Number(e.target.value) }))} /></label>
          </div>
        )}
        <label className="tk-check">
          <input type="checkbox" checked={showCross} onChange={(e) => setShowCross(e.target.checked)} />
          交点
        </label>
        {showCross && <span className="tk-graph__crosspill">{crossings.length} 处</span>}
        <span className="tk-tip tk-graph__hint">滚轮缩放 · 拖动平移 · 悬停读数 · 双击复位</span>
      </div>

      <div className="tk-graph__body">
        <div className="tk-graph__canvas" ref={wrapRef}>
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => {
              if (!dragRef.current) setTrace(null)
            }}
            onDoubleClick={reset}
          />
        </div>

        <div className="tk-graph__side">
          <div className="tk-graph__sidehead">
            <b>函数</b>
            <button type="button" className="tk-link" onClick={addCurve} disabled={curves.length >= 4}>＋ 添加</button>
          </div>
          {compiled.map((item) => (
            <div className="tk-graph__row" key={item.id} data-error={!!item.error}>
              <label className="tk-graph__toggle" title="显示 / 隐藏">
                <input type="checkbox" checked={item.visible} onChange={(e) => setCurve(item.id, { visible: e.target.checked })} />
                <i style={{ background: item.color }} />
              </label>
              <MathField
                value={toTex(item.expr)}
                className="tk-graph__exprhost"
                fieldClass="tk-graph__expr"
                ariaLabel={'函数 ' + item.id + ' 表达式'}
                onChange={(_latex, expr) => setCurve(item.id, { expr })}
              />
              <button type="button" className="tk-iconbtn" title="删除" onClick={() => removeCurve(item.id)} disabled={curves.length <= 1}>×</button>
              {item.error && <div className="tk-graph__error">{item.error}</div>}
            </div>
          ))}
          <div className="tk-graph__presets">
            {[
              ['sin(x)', 'sin', '周期'],
              ['cos(x)', 'cos', '相位'],
              ['x^2', 'x²', '抛物线'],
              ['1/x', '1/x', '反比例'],
              ['e^x', 'eˣ', '增长'],
              ['ln(x)', 'ln', '对数'],
              ['sqrt(x)', '√x', '根式'],
            ].map(([expr, label, kind]) => (
              <button
                key={expr}
                type="button"
                className="tk-graph__preset"
                title={'把第一行函数换成 ' + expr}
                onClick={() => setCurve(curves[0].id, { expr })}
              >
                <Spark expr={expr} color={curves[0].color} />
                <b>{label}</b>
                <i>{kind}</i>
              </button>
            ))}
          </div>
          <p className="tk-tip">ln 为自然对数，log 为以 10 为底；三角函数用弧度。pi、e 可直接写。</p>

          <div className="tk-graph__panel">
            <div className="tk-sectionhead">
              <b>交点</b>
              <span>{showCross ? crossings.length + ' 个' : '已关闭'}</span>
            </div>
            {!showCross ? (
              <p className="tk-muted">打开上方的「交点」开关后，会在这里列出可见曲线的交点。</p>
            ) : crossings.length === 0 ? (
              <p className="tk-muted">当前窗口内没有可见交点。换一个 X 范围或打开两条曲线试试。</p>
            ) : (
              <div className="tk-graph__crosslist">
                {crossings.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    className="tk-graph__crossrow"
                    title="把窗口移到这个交点"
                    onClick={() => {
                      const span = Math.max(0.8, Math.min(4, (view.x1 - view.x0) / 4))
                      setView((v) => ({ ...v, x0: c.x - span, x1: c.x + span }))
                      setYAuto(true)
                    }}
                  >
                    <i style={{ background: c.color }} />
                    <span>x = {tickLabel(c.x, 1e-3)}</span>
                    <b>y = {tickLabel(c.y, 1e-3)}</b>
                  </button>
                ))}
              </div>
            )}
          </div>

          {pinned && (
            <div className="tk-graph__panel tk-graph__pin">
              <div className="tk-sectionhead">
                <b>描点</b>
                <button type="button" className="tk-link" onClick={() => setPinned(null)}>清除</button>
              </div>
              <div className="tk-graph__pinx">x = {tickLabel(pinned.x, 1e-4)}</div>
              <div className="tk-graph__pinvals">
                {compiled.filter((item) => item.visible && item.fn && item.expr.trim()).map((item) => {
                  let y: number | null = null
                  try {
                    const v = item.fn!.evaluate({ x: pinned.x }) as unknown
                    if (typeof v === 'number' && Number.isFinite(v)) y = v
                  } catch {
                    y = null
                  }
                  return (
                    <span key={item.id} className="tk-graph__pinval">
                      <i style={{ background: item.color }} />
                      <em>{item.expr}</em>
                      <b>{y === null ? '—' : tickLabel(y, 1e-4)}</b>
                    </span>
                  )
                })}
              </div>
              <p className="tk-tip">点击画布上的任意位置钉住描点；拖动画布不会清掉它。</p>
            </div>
          )}

          <div className="tk-graph__table">
            <div className="tk-graph__tablehead">
              <b>取值表</b>
              <span>{trace ? '含悬停 x' : '当前窗口 5 个点'}</span>
            </div>
            {visibleCurves.length === 0 ? (
              <p className="tk-muted">显示一条有效函数后，这里会列出对应函数值。</p>
            ) : (
              <div className="tk-graph__tablegrid" style={{ gridTemplateColumns: '52px repeat(' + visibleCurves.length + ', minmax(0, 1fr))' }}>
                <span className="tk-graph__th">x</span>
                {visibleCurves.map((c, i) => (
                  <span key={c.id} className="tk-graph__th">
                    <i style={{ background: c.color }} />f{i + 1}
                  </span>
                ))}
                {tableRows.map((row) => (
                  <div key={row.x} className="tk-graph__tr" style={{ display: 'contents' }}>
                    <span className="tk-graph__td">{Number(row.x.toFixed(3)).toString()}</span>
                    {row.vals.map((v, i) => <span key={i} className="tk-graph__td">{fmtCell(v)}</span>)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
