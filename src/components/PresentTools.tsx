import { useEffect, useRef, useState } from 'react'

export type PresentTool = 'spot' | 'lens' | null

interface Props {
  tool: PresentTool
  onClose: () => void
  /**
   * canvas：主编辑器画布（序列化 .canvas__svg）
   * lab：教材实验室（克隆 .lab__panel，可放大读数、列表和说明，不只舞台）
   */
  surface?: 'auto' | 'canvas' | 'lab'
}

/**
 * 全局演示工具：聚光灯 / 放大镜。
 *
 * - 聚光灯：整页压暗，只留跟随指针的光圈（不改画布、不拦截鼠标）
 * - 放大镜：主编辑器用画布 SVG 序列化；教材实验室克隆整个面板，
 *   这样读数、参数、说明和舞台都能被放大，而不是只能看演示台。
 */
export function PresentTools({ tool, onClose, surface = 'auto' }: Props) {
  const [pos, setPos] = useState({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
  const posRef = useRef(pos)
  posRef.current = pos
  const [radius, setRadius] = useState(220)
  const [zoom, setZoom] = useState(2.2)
  const [inside, setInside] = useState(true)
  const lensRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const rectRef = useRef<DOMRect | null>(null)
  const size = 232

  useEffect(() => {
    if (!tool) return
    document.documentElement.dataset.presentTool = tool
    const onMove = (e: PointerEvent) => setPos({ x: e.clientX, y: e.clientY })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('keydown', onKey, true)
    return () => {
      delete document.documentElement.dataset.presentTool
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [tool, onClose])

  /** 镜片内容跟随指针：内容本身按 180/260ms 刷新，位移每帧即时更新 */
  const placeContent = () => {
    const el = contentRef.current
    const r = rectRef.current
    if (!el || !r) return
    const p = posRef.current
    el.style.transform =
      'translate(' +
      (size / 2 - (p.x - r.left) * zoom) +
      'px,' +
      (size / 2 - (p.y - r.top) * zoom) +
      'px) scale(' +
      zoom +
      ')'
  }

  useEffect(() => {
    if (!tool) return
    const id = window.requestAnimationFrame(placeContent)
    return () => window.cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, zoom, size, tool])

  // 内容刷新
  useEffect(() => {
    if (tool !== 'lens') return
    let stopped = false
    let timer = 0
    let currentUrl = ''
    const host = () => {
      if (surface === 'lab' || surface === 'auto') {
        const panel = document.querySelector<HTMLElement>('.lab__panel')
        if (panel) return panel
      }
      return document.querySelector<HTMLElement>('.canvas')
    }
    const build = () => {
      const target = host()
      if (!target || !contentRef.current) return
      const r = target.getBoundingClientRect()
      rectRef.current = r
      const p = posRef.current
      setInside(p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom)
      if (target.classList.contains('lab__panel') || surface === 'lab') {
        const clone = target.cloneNode(true) as HTMLElement
        clone.querySelectorAll('.presenttools-lens, .presenttools-bar, .presenttools-spot').forEach((el) => el.remove())
        clone.style.width = r.width + 'px'
        clone.style.height = r.height + 'px'
        clone.style.position = 'relative'
        clone.style.margin = '0'
        clone.style.transform = 'none'
        clone.style.transformOrigin = '0 0'
        clone.style.pointerEvents = 'none'
        clone.style.overflow = 'hidden'
        contentRef.current.replaceChildren(clone)
        placeContent()
        return
      }
      const svg = document.querySelector<SVGSVGElement>('.canvas__svg')
      if (!svg) return
      const clone = svg.cloneNode(true) as SVGSVGElement
      clone.querySelectorAll('[data-ui]').forEach((el) => el.remove())
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
        type: 'image/svg+xml;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        if (stopped || !contentRef.current) {
          URL.revokeObjectURL(url)
          return
        }
        img.style.position = 'absolute'
        img.style.left = '0'
        img.style.top = '0'
        img.style.width = r.width + 'px'
        img.style.height = r.height + 'px'
        img.style.transformOrigin = '0 0'
        img.style.imageRendering = 'auto'
        contentRef.current.replaceChildren(img)
        placeContent()
        if (currentUrl) URL.revokeObjectURL(currentUrl)
        currentUrl = url
      }
      img.onerror = () => URL.revokeObjectURL(url)
      img.src = url
    }
    build()
    timer = window.setInterval(build, surface === 'lab' ? 260 : 180)
    return () => {
      stopped = true
      window.clearInterval(timer)
      if (currentUrl) URL.revokeObjectURL(currentUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, zoom, surface])

  // 聚光灯不拦截指针；镜片也随之更新位置
  useEffect(() => {
    if (tool === 'lens') placeContent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos])

  if (!tool) return null

  const lensLeft = Math.min(window.innerWidth - size - 12, Math.max(12, pos.x + 26))
  const lensTop = Math.min(window.innerHeight - size - 12, Math.max(12, pos.y + 26))

  return (
    <>
      {tool === 'spot' && (
        <div
          className="presenttools-spot"
          style={
            {
              '--px': pos.x + 'px',
              '--py': pos.y + 'px',
              '--pr': radius + 'px',
            } as React.CSSProperties
          }
        />
      )}

      {tool === 'lens' && inside && (
        <div
          className="presenttools-lens"
          style={{ left: lensLeft, top: lensTop, width: size, height: size }}
          aria-label="放大镜"
        >
          <div className="presenttools-lens__inner">
            <div
              ref={lensRef}
              className="presenttools-lens__content"
              style={{ width: size, height: size }}
            >
              <div
                ref={contentRef}
                className="presenttools-lens__stage"
                style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0' }}
              />
            </div>
          </div>
          <span className="presenttools-lens__badge">{zoom.toFixed(1)}×</span>
        </div>
      )}

      <div className="presenttools-bar" onPointerDown={(e) => e.stopPropagation()}>
        <span className="presenttools-bar__name">{tool === 'spot' ? '聚光灯' : '放大镜'} · 全局</span>
        {tool === 'spot' ? (
          <label className="presenttools-bar__range">
            光圈
            <input
              type="range"
              min={100}
              max={360}
              step={10}
              value={radius}
              onChange={(e) => setRadius(Number(e.currentTarget.value))}
              aria-label="聚光灯大小"
            />
          </label>
        ) : (
          <label className="presenttools-bar__range">
            倍率
            <input
              type="range"
              min={1.5}
              max={5}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(Number(e.currentTarget.value))}
              aria-label="放大镜倍率"
            />
          </label>
        )}
        <span className="presenttools-bar__hint">Esc</span>
        <button className="presenttools-bar__close" onClick={onClose} title="关闭（Esc）">
          关闭
        </button>
      </div>
    </>
  )
}
