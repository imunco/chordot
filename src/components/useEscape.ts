import { useEffect, useRef } from 'react'

/**
 * 弹窗统一的 Esc 关闭：捕获阶段监听并阻止冒泡，
 * 免得画布那边的全局快捷键顺手把选区也清了。
 *
 * 多层弹窗叠在一起时只关最上面一层（最后挂载的），
 * 避免一次 Esc 把设置和下面的新建对话框一起关掉。
 */
type Entry = { id: symbol; run: () => void }
const stack: Entry[] = []

export function useEscape(active: boolean, onEscape: () => void) {
  const cbRef = useRef(onEscape)
  cbRef.current = onEscape

  useEffect(() => {
    if (!active) return
    const id = Symbol('esc')
    const entry: Entry = { id, run: () => cbRef.current() }
    stack.push(entry)

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (stack[stack.length - 1]?.id !== id) return
      e.preventDefault()
      e.stopPropagation()
      entry.run()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      const at = stack.findIndex((x) => x.id === id)
      if (at >= 0) stack.splice(at, 1)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [active])
}
