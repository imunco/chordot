import { useMemo, useState } from 'react'
import katex from 'katex'
import { MathField } from '../MathField'

/**
 * LaTeX 公式排版。
 *
 * 面向需要把课本公式、讲义公式或大学公式放进课件的老师：
 * 左边写 LaTeX，右边用 KaTeX 实时排版。示例按“常见但课本里不常排”的
 * 公式挑选，演示分式、积分、求和、上下确界与对齐环境。
 */

const EXAMPLES: { name: string; tex: string }[] = [
  {
    name: '立体角',
    tex: String.raw`\Omega = \frac{A}{r^{2}} = \frac{4\pi r^{2}}{r^{2}} = 4\pi\,(sr)`,
  },
  {
    name: '渲染方程',
    tex: String.raw`L_{o}(p,\omega_{o}) = L_{e}(p,\omega_{o}) + \int_{\Omega} f_{r}(p,\omega_{i},\omega_{o})L_{i}(p,\omega_{i})\,n\cdot\omega_{i}\,d\omega_{i}`,
  },
  {
    name: '经验分布',
    tex: String.raw`D_{n}(B,P) = \sup_{b\in B}\left|\frac{\#\{x_{i}\in b\}}{n} - V(b)\right|`,
  },
  {
    name: '采样梳',
    tex: String.raw`H_{T}(x)f(x) = T\sum_{i=-\infty}^{\infty}\delta(x-iT)f(iT)`,
  },
  {
    name: '傅里叶变换',
    tex: String.raw`F(\omega) = \int_{-\infty}^{\infty} f(x)e^{-i2\pi\omega x}\,dx`,
  },
  {
    name: '二次公式',
    tex: String.raw`x = \frac{-b \pm \sqrt{b^{2}-4ac}}{2a}`,
  },
  {
    name: '对齐环境',
    tex: String.raw`\begin{aligned} a^{2}+b^{2} &= c^{2} \\ \sin^{2}\theta+\cos^{2}\theta &= 1 \end{aligned}`,
  },
]

export function LatexTool() {
  const [tex, setTex] = useState(EXAMPLES[0].tex)
  const [copied, setCopied] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(false)

  const preview = useMemo(() => {
    if (!tex.trim()) return { html: '', error: '' }
    try {
      return {
        html: katex.renderToString(tex, {
          displayMode: true,
          throwOnError: true,
          strict: 'ignore',
          trust: false,
          output: 'html',
        }),
        error: '',
      }
    } catch (err) {
      return { html: '', error: err instanceof Error ? err.message.replace(/^KaTeX parse error:\s*/i, '') : '公式语法有误' }
    }
  }, [tex])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tex)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* 忽略 */
    }
  }

  return (
    <div className="tk-latex">
      <div className="tk-latex__edit">
        <div className="tk-sectionhead">
          <b>公式输入</b>
          <button type="button" className="tk-link" onClick={copy}>{copied ? '已复制' : '复制 LaTeX'}</button>
        </div>
        <div className="tk-latex__fieldhost">
          <MathField value={tex} onChange={(latex) => setTex(latex)} ariaLabel="LaTeX 公式编辑区" fieldClass="tk-latex__field" />
        </div>
        <div className="tk-latex__sourcehead">
          <span>直接点公式里的分子、分母或指数即可修改</span>
          <button type="button" className="tk-link" onClick={() => setSourceOpen((v) => !v)}>{sourceOpen ? '收起源码' : '查看 / 编辑源码'}</button>
        </div>
        {sourceOpen && (
          <textarea
            className="tk-latex__textarea tk-latex__textarea--source"
            value={tex}
            onChange={(e) => setTex(e.target.value)}
            spellCheck={false}
            aria-label="LaTeX 源码"
            placeholder="例如：\\frac{a}{b}、\\sqrt{x}"
          />
        )}
        <div className="tk-sectionhead tk-latex__examplehead">
          <b>示例</b>
          <span>点一下填入</span>
        </div>
        <div className="tk-latex__examples">
          {EXAMPLES.map((ex) => (
            <button key={ex.name} type="button" className="tk-chip" onClick={() => setTex(ex.tex)}>
              {ex.name}
            </button>
          ))}
        </div>
        <p className="tk-tip">{'支持 KaTeX / LaTeX：\\frac、\\sqrt、\\int、\\sum、\\begin{aligned}。中文写进 \\text{}。'}</p>
      </div>

      <div className="tk-latex__previewcard">
        <div className="tk-sectionhead">
          <b>排版预览</b>
          <span>{tex.trim() ? 'KaTeX' : '等待输入'}</span>
        </div>
        {!tex.trim() ? (
          <div className="tk-latex__empty">在左侧写一条 LaTeX 公式，这里会实时排版。</div>
        ) : preview.error ? (
          <div className="tk-latex__error" role="alert">
            <b>公式语法有误</b>
            <span>{preview.error}</span>
          </div>
        ) : (
          <div className="tk-latex__preview" aria-live="polite" dangerouslySetInnerHTML={{ __html: preview.html }} />
        )}
        <p className="tk-latex__hint">预览使用与教材公式相同的 KaTeX 字体，适合直接截图或对照排版。</p>
      </div>
    </div>
  )
}
