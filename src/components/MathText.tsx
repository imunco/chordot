import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

/**
 * 公式渲染。
 *
 * 数据里的公式是“教材可读文本”（Unicode 上下标、中文、√、· 等），
 * 这里把它们规范化为 LaTeX，再用 KaTeX 排版；转换失败时回退为原文，
 * 保证任何一条公式都不会把页面弄崩。
 */

const GREEK: Record<string, string> = {
  α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', ζ: '\\zeta',
  η: '\\eta', θ: '\\theta', ι: '\\iota', κ: '\\kappa', λ: '\\lambda', μ: '\\mu', µ: '\\mu',
  ν: '\\nu', ξ: '\\xi', π: '\\pi', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', υ: '\\upsilon',
  φ: '\\varphi', χ: '\\chi', ψ: '\\psi', ω: '\\omega',
  Γ: '\\Gamma', Δ: '\\Delta', Θ: '\\Theta', Λ: '\\Lambda', Ξ: '\\Xi', Π: '\\Pi',
  Σ: '\\Sigma', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega',
  '∂': '\\partial', '∇': '\\nabla',
}

const SYMBOLS: Record<string, string> = {
  '·': '\\cdot ',
  '×': '\\times ',
  '÷': '\\div ',
  '−': '-',
  '–': '-',
  '—': '-',
  '≤': '\\le ',
  '≥': '\\ge ',
  '≠': '\\ne ',
  '≈': '\\approx ',
  '≪': '\\ll ',
  '≫': '\\gg ',
  '∝': '\\propto ',
  '∞': '\\infty ',
  '±': '\\pm ',
  '→': '\\to ',
  '←': '\\leftarrow ',
  '↔': '\\leftrightarrow ',
  '⇌': '\\rightleftharpoons ',
  '∴': '\\therefore ',
  '∵': '\\because ',
  '∠': '\\angle ',
  '∥': '\\parallel ',
  '⊥': '\\perp ',
  '…': '\\ldots ',
  '⋯': '\\cdots ',
  '°': '^{\\circ}',
  '℃': '^{\\circ}\\mathrm{C}',
  '′': "'",
  '″': "''",
}

const SUB: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')', 'ₙ': 'n', 'ₓ': 'x', 'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o',
  'ₕ': 'h', 'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't', 'ᵢ': 'i', 'ⱼ': 'j',
}

const SUP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n',
}

const CJK_PUNCT = /[\u3000-\u303f\uff00-\uffef\u2018\u2019\u201c\u201d]/

function isCjk(ch: string): boolean {
  return /[\u4e00-\u9fff]/.test(ch)
}

function isTextChar(ch: string): boolean {
  return isCjk(ch) || CJK_PUNCT.test(ch)
}

function escapeText(text: string): string {
  return text.replace(/[\\{}$%&#_^~]/g, (m) => '\\' + m)
}

function findBalanced(src: string, start: number, open = '(', close = ')'): number {
  let depth = 0
  for (let i = start; i < src.length; i += 1) {
    if (src[i] === open) depth += 1
    else if (src[i] === close) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function readGroup(src: string, start: number): { content: string; next: number } | null {
  if (src[start] !== '{') return null
  const end = findBalanced(src, start, '{', '}')
  if (end < 0) return null
  return { content: src.slice(start + 1, end), next: end + 1 }
}

/** 斜杠两边能作为一个整体被 \frac 接收的字符 */
function isAtomChar(ch: string): boolean {
  return /[A-Za-z0-9\u0370-\u03ff\u2080-\u209f\u2070-\u209f\u4e00-\u9fff·.′°′″^_]/.test(ch)
}

function findOpenParen(src: string, close: number): number {
  const closeCh = src[close]
  const open = closeCh === ')' ? '(' : closeCh === ']' ? '[' : ''
  if (!open) return -1
  let depth = 0
  for (let i = close; i >= 0; i -= 1) {
    if (src[i] === closeCh) depth += 1
    else if (src[i] === open) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function stripOuterGroup(text: string): string {
  if ((text.startsWith('(') && text.endsWith(')')) || (text.startsWith('[') && text.endsWith(']'))) {
    const close = text.length - 1
    const open = text[0]
    if (findBalanced(text, 0, open, open === '(' ? ')' : ']') === close) return text.slice(1, -1)
  }
  return text
}

/** 常见单位写法：这些斜杠是单位的一部分，不能排成分式 */
const UNIT_RE = /^(?:[kcmµμn]?m|km|cm|mm|dm|nm|kg|mg|g|s|min|h|A|K|mol|mmol|L|mL|dL|N|kN|J|kJ|W|kW|Pa|kPa|MPa|Hz|kHz|MHz|V|mV|kV|Ω|kΩ|C|T|eV|keV|MeV|kW·h|kWh|rad|°)(?:[²³]|·(?:[A-Za-zΩ°]+))*$/

function looksLikeUnitDivision(src: string, leftStart: number, leftEnd: number, rightStart: number, rightEnd: number): boolean {
  const left = src.slice(leftStart, leftEnd).trim()
  const right = stripOuterGroup(src.slice(rightStart, rightEnd).trim())
  if (!UNIT_RE.test(left) && !UNIT_RE.test(right)) return false
  let before = src.slice(0, leftStart).trimEnd()
  const prev = before.slice(-1)
  // 7.9 km/s、0.46 m/s²、8.31 J/(mol·K) 这类：单位前有数字
  if (/[0-9)]/.test(prev)) return true
  // N/m、J/kg 这类没有数字的纯单位组合
  return UNIT_RE.test(left) && UNIT_RE.test(right) && (left.includes('·') || right.includes('·') || left.length > 2 || right.length > 2)
}

/**
 * 把 a/b 改写成 \FRAC{a}{b}，让 KaTeX 排成分式而不是斜杠。
 * 只处理源文本里的斜杠；单位字符串（如 m/s）由调用方关闭该行为。
 */
function rewriteFractions(text: string, depth = 0): string {
  if (depth > 6) return text
  let src = text
  for (let i = src.length - 1; i >= 0; i -= 1) {
    if (src[i] !== '/') continue

    let end = i
    while (end > 0 && /\s/.test(src[end - 1])) end -= 1
    if (end === 0) continue

    let leftStart: number
    if (src[end - 1] === ')' || src[end - 1] === ']') {
      leftStart = findOpenParen(src, end - 1)
      if (leftStart < 0) continue
    } else {
      leftStart = end - 1
      while (leftStart > 0 && (isAtomChar(src[leftStart - 1]) || src[leftStart - 1] === ' ')) leftStart -= 1
      while (leftStart < end && /\s/.test(src[leftStart])) leftStart += 1
      if (leftStart >= end) continue
    }

    let rightStart = i + 1
    while (rightStart < src.length && /\s/.test(src[rightStart])) rightStart += 1
    if (rightStart >= src.length) continue
    let rightEnd: number
    if (src[rightStart] === '(' || src[rightStart] === '[') {
      const close = findBalanced(src, rightStart, src[rightStart], src[rightStart] === '(' ? ')' : ']')
      if (close < 0) continue
      rightEnd = close + 1
    } else if (src[rightStart] === '√') {
      let k = rightStart + 1
      while (k < src.length && /\s/.test(src[k])) k += 1
      if (src[k] === '(') {
        const close = findBalanced(src, k)
        if (close < 0) continue
        rightEnd = close + 1
      } else {
        let end2 = k
        while (end2 < src.length && isAtomChar(src[end2])) end2 += 1
        if (end2 <= k) continue
        rightEnd = end2
      }
    } else {
      rightEnd = rightStart
      while (rightEnd < src.length && (isAtomChar(src[rightEnd]) || src[rightEnd] === ' ')) rightEnd += 1
      while (rightEnd > rightStart && /\s/.test(src[rightEnd - 1])) rightEnd -= 1
      if (rightEnd <= rightStart) continue
      // 分母是 G(M₁+M₂) 这类函数/系数括号时，把括号一起收进来
      let scan = rightEnd
      while (scan < src.length && (src[scan] === '(' || src[scan] === '[')) {
        const close = findBalanced(src, scan, src[scan], src[scan] === '(' ? ')' : ']')
        if (close < 0) break
        rightEnd = close + 1
        scan = rightEnd
      }
    }

    // 单位里的斜杠（km/s、J/(kg·K)）保持原样，不排成分式
    if (looksLikeUnitDivision(src, leftStart, end, rightStart, rightEnd)) continue

    let left = stripOuterGroup(src.slice(leftStart, end))
    let right = stripOuterGroup(src.slice(rightStart, rightEnd))
    left = rewriteFractions(left, depth + 1)
    right = rewriteFractions(right, depth + 1)
    src = src.slice(0, leftStart) + '\\FRAC{' + left + '}{' + right + '}' + src.slice(rightEnd)
    i = leftStart
  }
  return src
}

/** 把教材公式文本转成 KaTeX 可接受的 LaTeX。 */
export function formulaToLatex(input: string, fractions = true): string {
  const pre = input.replace(/v̄/g, '\\bar{v}')
  const src = fractions ? rewriteFractions(pre) : pre

  const convert = (text: string): string => {
    let out = ''
    let i = 0
    while (i < text.length) {
      const ch = text[i]

      // 预留的 LaTeX 命令（目前只用于 \bar{v}）
      if (ch === '\\') {
        const m = text.slice(i).match(/^\\[A-Za-z]+/)
        if (m) {
          if (m[0] === '\\FRAC') {
            const first = readGroup(text, i + m[0].length)
            const second = first ? readGroup(text, first.next) : null
            if (first && second) {
              out += '\\frac{' + convert(first.content) + '}{' + convert(second.content) + '}'
              i = second.next
              continue
            }
          }
          out += m[0]
          i += m[0].length
          if (text[i] === '{') {
            const end = findBalanced(text, i, '{', '}')
            if (end > i) {
              out += text.slice(i, end + 1)
              i = end + 1
            }
          }
          continue
        }
        out += '\\'
        i += 1
        continue
      }

      // 中文 / 中文标点：整段文字；紧跟字母的短标签做成下标
      if (isTextChar(ch)) {
        let j = i + 1
        while (j < text.length && isTextChar(text[j])) j += 1
        const run = text.slice(i, j)
        const prev = out.replace(/\s+$/, '').slice(-1)
        const before = i > 0 ? text[i - 1] : ''
        const isLabel = /^[\u4e00-\u9fff]{1,4}$/.test(run) && /[A-Za-z0-9]/.test(prev) && before !== '' && !/\s/.test(before)
        out += isLabel ? '_{\\text{' + escapeText(run) + '}}' : '\\text{' + escapeText(run) + '}'
        i = j
        continue
      }

      // √(...)，支持括号嵌套
      if (ch === '√') {
        let j = i + 1
        while (j < text.length && /\s/.test(text[j])) j += 1
        if (text[j] === '(') {
          const end = findBalanced(text, j)
          if (end > j) {
            out += '\\sqrt{' + convert(text.slice(j + 1, end)) + '}'
            i = end + 1
            continue
          }
        }
        let k = j
        while (k < text.length && /[A-Za-z0-9]/.test(text[k])) k += 1
        if (k > j) {
          out += '\\sqrt{' + convert(text.slice(j, k)) + '}'
          i = k
          continue
        }
        out += '\\surd '
        i += 1
        continue
      }

      // 上标：x^(...) / x^{...}
      if (ch === '^') {
        let j = i + 1
        while (j < text.length && /\s/.test(text[j])) j += 1
        if (text[j] === '(') {
          const end = findBalanced(text, j)
          if (end > j) {
            out += '^{' + convert(text.slice(j + 1, end)) + '}'
            i = end + 1
            continue
          }
        }
        if (text[j] === '{') {
          const end = findBalanced(text, j, '{', '}')
          if (end > j) {
            out += text.slice(j, end + 1)
            i = end + 1
            continue
          }
        }
        let k = j
        while (k < text.length && /[A-Za-z0-9′'+-]/.test(text[k])) k += 1
        if (k > j) {
          out += '^{' + convert(text.slice(j, k)) + '}'
          i = k
          continue
        }
        out += '^'
        i += 1
        continue
      }

      // 下标：F_AB / R_{25}
      if (ch === '_') {
        let j = i + 1
        while (j < text.length && /\s/.test(text[j])) j += 1
        if (text[j] === '{') {
          const end = findBalanced(text, j, '{', '}')
          if (end > j) {
            out += text.slice(j, end + 1)
            i = end + 1
            continue
          }
        }
        let k = j
        while (k < text.length && /[A-Za-z0-9]/.test(text[k])) k += 1
        if (k > j) {
          out += '_{' + convert(text.slice(j, k)) + '}'
          i = k
          continue
        }
        out += '_'
        i += 1
        continue
      }

      // Unicode 下标 / 上标连续段
      if (SUB[ch]) {
        let run = ''
        let j = i
        while (j < text.length && SUB[text[j]]) {
          run += SUB[text[j]]
          j += 1
        }
        out += '_{' + run + '}'
        i = j
        continue
      }
      if (SUP[ch]) {
        let run = ''
        let j = i
        while (j < text.length && SUP[text[j]]) {
          run += SUP[text[j]]
          j += 1
        }
        out += '^{' + run + '}'
        i = j
        continue
      }

      // 常用分数字符
      if (ch === '½') {
        out += '\\frac{1}{2}'
        i += 1
        continue
      }
      if (ch === '¼') {
        out += '\\frac{1}{4}'
        i += 1
        continue
      }
      if (ch === '¾') {
        out += '\\frac{3}{4}'
        i += 1
        continue
      }

      // 希腊字母与数学符号
      if (GREEK[ch]) {
        out += GREEK[ch] + ' '
        i += 1
        continue
      }
      if (SYMBOLS[ch]) {
        out += SYMBOLS[ch]
        i += 1
        continue
      }

      // 函数名
      if (/[A-Za-z]/.test(ch)) {
        const rest = text.slice(i)
        const fn = rest.match(/^(arcsin|arccos|arctan|sin|cos|tan|ln|log|exp)(?![A-Za-z])/i)
        if (fn) {
          const name = fn[1].toLowerCase()
          out += '\\' + name + ' '
          i += fn[1].length
          continue
        }
      }

      // 普通字符：转义 LaTeX 中会出问题的字符
      if ('{}%#$&~'.includes(ch)) {
        out += '\\' + ch
      } else {
        out += ch
      }
      i += 1
    }
    return out
  }

  return convert(src).replace(/\s{2,}/g, ' ').trim()
}

interface Props {
  /** 教材公式原文（Unicode 数学文本）或已经是 LaTeX（含反斜杠） */
  tex: string
  display?: boolean
  /** 是否把斜杠排成分式；代入值里的 m/s 等单位应关闭 */
  fractions?: boolean
  className?: string
}

export function MathText({ tex, display = false, fractions = true, className = '' }: Props) {
  const html = useMemo(() => {
    if (!tex.trim()) return { ok: false as const, html: '' }
    const latex = /\\[A-Za-z]+/.test(tex) && !/[\u4e00-\u9fff]/.test(tex) ? tex : formulaToLatex(tex, fractions)
    try {
      return {
        ok: true as const,
        html: katex.renderToString(latex, {
          displayMode: display,
          throwOnError: true,
          strict: 'ignore',
          trust: false,
          output: 'html',
        }),
      }
    } catch {
      return { ok: false as const, html: '' }
    }
  }, [tex, display, fractions])

  if (!html.ok) {
    return <span className={'mathx mathx--plain ' + className}>{tex}</span>
  }
  return (
    <span
      className={'mathx' + (display ? ' mathx--block' : '') + (className ? ' ' + className : '')}
      role="math"
      aria-label={tex}
      title={tex}
      dangerouslySetInnerHTML={{ __html: html.html }}
    />
  )
}
