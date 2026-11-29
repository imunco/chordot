import { useEffect, useRef } from 'react'
import { MathfieldElement } from 'mathlive'
import { fromTex } from './MathInput'

let configured = false
function configure() {
  if (configured) return
  configured = true
  MathfieldElement.fontsDirectory = '/mathlive/fonts'
  MathfieldElement.soundsDirectory = null
}

interface Props {
  /** 当前 LaTeX 源码；外部改变时同步到编辑器 */
  value: string
  /** 每次编辑：latex 用于 KaTeX 预览，expr 是 mathjs 可读表达式 */
  onChange?: (latex: string, expr: string) => void
  onEnter?: () => void
  ariaLabel?: string
  className?: string
  fieldClass?: string
}

/**
 * 所见即所得的数学输入框。
 *
 * 和普通 input 不同，这里输入时直接显示分式、根号、上下标；
 * 用户点的就是排版后的式子本身，不再面对 LaTeX 源码文本。
 */
export function MathField({ value, onChange, onEnter, ariaLabel = '数学公式', className, fieldClass }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const field = useRef<MathfieldElement | null>(null)
  const last = useRef(value)
  const editing = useRef(false)
  const changeRef = useRef(onChange)
  const enterRef = useRef(onEnter)
  changeRef.current = onChange
  enterRef.current = onEnter

  useEffect(() => {
    configure()
    const node = host.current
    if (!node) return
    const mf = new MathfieldElement()
    mf.className = fieldClass ? `mathfield ${fieldClass}` : 'mathfield'
    mf.setAttribute('virtual-keyboard-mode', 'manual')
    mf.setAttribute('aria-label', ariaLabel)
    mf.value = value
    node.appendChild(mf)
    field.current = mf

    const onInput = () => {
      const latex = mf.getValue('latex')
      editing.current = true
      last.current = latex
      changeRef.current?.(latex, fromTex(mf))
    }
    const onBlur = () => {
      editing.current = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && enterRef.current) {
        e.preventDefault()
        enterRef.current()
      }
    }
    mf.addEventListener('input', onInput)
    mf.addEventListener('keydown', onKey)
    mf.addEventListener('blur', onBlur)
    return () => {
      mf.removeEventListener('input', onInput)
      mf.removeEventListener('keydown', onKey)
      mf.removeEventListener('blur', onBlur)
      mf.remove()
      field.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const mf = field.current
    if (!mf || editing.current) return
    if (mf.getValue('latex') === value) return
    last.current = value
    mf.value = value
  }, [value])

  return <div ref={host} className={className ?? 'mathfield-host'} />
}
