import type { LabExperiment, LabModel, LabParams, Reading } from './types'

const DEG = Math.PI / 180
const G = 9.8
const num = (p: LabParams, k: string, d: number): number => {
  const v = p[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : d
}
const str = (p: LabParams, k: string, d: string): string => {
  const v = p[k]
  return typeof v === 'string' ? v : d
}
const f = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—')
const R = (label: string, value: string, unit?: string, hint?: string, tone?: Reading['tone']): Reading => ({
  label,
  value,
  unit,
  hint,
  tone,
})
const lin = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

export function modelModel(exp: LabExperiment, p: LabParams, t: number): LabModel {
  const type = exp.modelType ?? 'boat'
  switch (type) {
    case 'boat': {
      const mp = num(p, 'mp', 60)
      const mb = num(p, 'mb', 120)
      const L = num(p, 'L', 3)
      const w = 0.9
      const period = (2 * Math.PI) / w
      const phase = (t * w) % (Math.PI * 2)
      const walk = L * 0.5 * (1 - Math.cos(phase))
      const sb = (-mp / (mp + mb)) * walk
      const sp = walk + sb
      // 曲线、游标、动画必须用同一个周期；原来 x 轴 0–4 s、动画周期 6.98 s，
      // 4 s 之后游标和曲线对不上。
      const ts = lin(0, period, 48)
      const walkCurve = ts.map((q): [number, number] => [q, L * 0.5 * (1 - Math.cos(q * w))])
      const boatCurve = ts.map((q): [number, number] => [q, (-mp / (mp + mb)) * L * 0.5 * (1 - Math.cos(q * w))])
      return {
        readings: [
          R('人相对船位移', f(walk, 2), 'm', '从船头走到船尾', 'accent'),
          R('船对地位移', f(sb, 2), 'm', '方向与人相反'),
          R('人对地位移', f(sp, 2), 'm', '= 相对位移 + 船位移'),
          R('质量比 m人/m船', f(mp / mb, 2), '', '位移比等于质量反比'),
          R('系统总动量', '0', 'kg·m/s', '水平方向不受外力', 'accent'),
        ],
        chart: {
          title: '人、船位移随时间变化',
          xLabel: 't / s',
          yLabel: 's / m',
          xRange: [0, period],
          yRange: [-Math.max(0.2, L) * 1.1, Math.max(1, L) * 1.1],
          series: [
            { pts: walkCurve, label: '人对船' },
            { pts: boatCurve, color: '#9a5b4a', dashed: true, label: '船对地' },
          ],
          cursor: [t % period, walk],
        },
        note: '人船模型的关键是水平方向总动量守恒：人向右走，船向左退，二者对地位移之比等于质量的反比；系统质心保持不动。',
        formula: {
          expr: 'm人·s人 = m船·s船（大小），s人 + s船 = L相对',
          sub: f(mp, 0) + ' × ' + f(sp, 2) + ' ≈ ' + f(mb, 0) + ' × ' + f(Math.abs(sb), 2) + '，相对位移 ' + f(walk, 2) + ' m',
        },
        g: { walk, sb, sp, L, mp, mb, phase, period },
      }
    }

    case 'board': {
      const m = num(p, 'm', 1)
      const M = num(p, 'M', 3)
      const mu = num(p, 'mu', 0.3)
      const v0 = num(p, 'v0', 4)
      const L = num(p, 'L', 2)
      const aRel = mu * G * (1 + m / M)
      const tStop = v0 / aRel
      const sRel = (v0 * v0) / (2 * aRel)
      const off = sRel > L
      const tOff = off ? (v0 - Math.sqrt(Math.max(0, v0 * v0 - 2 * aRel * L))) / aRel : tStop
      const phase = t % (tOff + 1.6)
      const tt = Math.min(phase, tOff)
      const aB = (mu * m * G) / M
      const aA = -mu * G
      const xB0 = 0.5 * aB * tt * tt
      const xA0 = v0 * tt + 0.5 * aA * tt * tt
      const vA0 = v0 + aA * tt
      const vB0 = aB * tt
      // 离开 / 共速之后不能把位置冻结：未滑出时一起匀速，滑出后各自匀速。
      // 原模型用 tt=min(phase,tOff) 把位置停在“离开瞬间”，与文字说明矛盾。
      const after = Math.max(0, phase - tOff)
      const commonV = (m * v0) / (m + M)
      const xA = off
        ? xA0 + vA0 * after
        : xA0 + commonV * after
      const xB = off
        ? xB0 + vB0 * after
        : xB0 + commonV * after
      const vA = off ? vA0 : commonV
      const vB = off ? vB0 : commonV
      const heat = mu * m * G * Math.min(sRel, L)
      return {
        readings: [
          R('滑块速度 v', f(vA, 2), 'm/s', '受滑动摩擦力减速', 'accent'),
          R('木板速度 V', f(vB, 2), 'm/s', '摩擦力带动加速'),
          R('相对位移 Δs', f(Math.min(sRel, L), 2), 'm', off ? '已滑出木板' : '最终相对静止'),
          R('共同速度 v共', f((m * v0) / (m + M), 2), 'm/s', off ? '未达到（滑出）' : '动量守恒'),
          R('摩擦生热 Q', f(heat, 2), 'J', 'Q = μmg·Δs', 'accent'),
          R('滑到共速时间', f(tStop, 2), 's', off ? '理论值；实际在 ' + f(tOff, 2) + ' s 滑出' : '之后一起匀速'),
        ],
        note: off
          ? '木板太短，滑块还没和木板共速就滑出去了；此后滑块与木板各自运动。'
          : '滑块与木板之间的滑动摩擦力使滑块减速、木板加速，直到二者速度相同；之后若无外力就一起匀速。',
        formula: {
          expr: 'm v₀ = (m + M) v共，Q = μmg·Δs',
          sub: 'v共 = ' + f((m * v0) / (m + M), 2) + ' m/s，Δs = ' + f(Math.min(sRel, L), 2) + ' m',
        },
        g: { xA, xB, vA, vB, sRel, L, off: off ? 1 : 0, tOff, heat, aRel, tStop },
      }
    }

    case 'belt': {
      const v0 = num(p, 'v0', 0)
      const vb = num(p, 'vb', 2)
      const mu = num(p, 'mu', 0.3)
      const L = num(p, 'L', 4)
      const a = mu * G
      const dv = vb - v0
      const dir = Math.abs(dv) < 1e-9 ? 0 : Math.sign(dv)
      // 达到带速所需时间 / 位移（带足够长时）
      const tAcc = dir === 0 ? 0 : Math.abs(dv) / a
      const sAcc = dir === 0 ? 0 : (vb * vb - v0 * v0) / (2 * dir * a)
      const over = sAcc > L + 1e-9
      // 物块在达到带速前就离开：由 s(t)=L 解出离开时间
      const tExit = over && dir !== 0
        ? Math.max(0, (-v0 + Math.sqrt(Math.max(0, v0 * v0 + 2 * dir * a * L))) / (dir * a))
        : tAcc
      const tReach = over ? tExit : tAcc
      const sReach = over ? L : sAcc
      const vReach = v0 + dir * a * tReach
      const relative = over ? Math.abs(L - vb * tExit) : Math.abs(sAcc - vb * tAcc)
      const hold = 1.2
      const cycle = Math.max(0.4, tReach + hold)
      const phase = t % cycle
      let s = 0
      let v = v0
      let state = '与带同速'
      if (phase < tReach) {
        s = v0 * phase + 0.5 * dir * a * phase * phase
        v = v0 + dir * a * phase
        state = dir > 0 ? '加速' : dir < 0 ? '减速' : '与带同速'
      } else {
        s = over ? L : Math.min(L, sReach + vb * (phase - tReach))
        v = over ? vReach : vb
        state = over ? '已离开传送带' : '随带匀速'
      }
      return {
        readings: [
          R('物块速度 v', f(v, 2), 'm/s', state, 'accent'),
          R('传送带速度 v带', f(vb, 2), 'm/s', '带面匀速'),
          R('加速度 a', f(a, 2), 'm/s²', 'a = μg'),
          R('达到同速时间', over ? '未达到' : f(tAcc, 2), over ? '' : 's', over ? `在 ${f(tExit, 2)} s 离开` : ''),
          R('相对滑动距离', f(relative, 2), 'm', '用于算摩擦生热'),
          R('物块位移 s', f(Math.min(s, L), 2), 'm', over ? '已离开传送带' : ''),
        ],
        note: over
          ? '传送带太短，物块还没达到带速就离开了；此后不再受传送带摩擦力，读数停在离开瞬间。'
          : '物块先受滑动摩擦力加速（或减速），达到带速后摩擦力消失，随带一起匀速。',
        formula: {
          expr: 'a = μg，v = v₀ + at，Q = μmg·Δs相对',
          sub: over
            ? `a = ${f(a, 2)} m/s²，t离开 = ${f(tExit, 2)} s`
            : `a = ${f(a, 2)} m/s²，t = ${f(tAcc, 2)} s`,
        },
        g: { s, v, vb, L, tAcc, tReach, sAcc, sReach, a, over: over ? 1 : 0, relative, tExit },
      }
    }

    case 'pursuit': {
      const vA = num(p, 'vA', 10)
      const aB = num(p, 'aB', 2)
      const gap = num(p, 'gap', 20)
      const disc = vA * vA + 2 * aB * gap
      const tCatch = aB > 0 ? (vA + Math.sqrt(Math.max(0, disc))) / aB : Infinity
      const phase = t % (Math.min(tCatch, 12) + 2)
      // 追上后画面停在接触瞬间，避免两车在图上互相穿过。
      const tt = Math.min(phase, tCatch)
      const xA = vA * tt
      const xB = -gap + 0.5 * aB * tt * tt
      const vB = aB * tt
      const sep = xA - xB
      return {
        readings: [
          R('前车速度 vA', f(vA, 2), 'm/s', '匀速', 'accent'),
          R('后车速度 vB', f(vB, 2), 'm/s', '从静止加速'),
          R('两车间距', f(sep, 2), 'm', sep <= 0.2 ? '已追上' : ''),
          R('追上所需时间', Number.isFinite(tCatch) ? f(tCatch, 2) : '—', 's', aB <= 0 ? '后车不加速，追不上' : ''),
          R('追上时前车位移', Number.isFinite(tCatch) ? f(vA * tCatch, 2) : '—', 'm'),
          R('追上时后车速度', Number.isFinite(tCatch) ? f(aB * tCatch, 2) : '—', 'm/s'),
        ],
        note: aB <= 0
          ? '后车不加速，两车速度差恒定，间距只会越来越大。'
          : '后车持续加速时，速度相等只是“间距开始减小”的转折点，之后仍会追上；如果后车在速度相等后停止加速，才可能永远追不上。',
        formula: {
          expr: '½a t² = vA t + gap',
          sub: Number.isFinite(tCatch)
            ? 't = (vA + √(vA² + 2a·gap)) / a = ' + f(tCatch, 2) + ' s'
            : 'a = 0 时无解',
        },
        g: { xA, xB, vA, vB, gap, sep, tCatch: Number.isFinite(tCatch) ? tCatch : 0 },
      }
    }

    case 'connected': {
      const m1 = num(p, 'm1', 2)
      const m2 = num(p, 'm2', 1)
      const mu = num(p, 'mu', 0.2)
      const drive = m2 * G
      const frictionMax = mu * m1 * G
      // m₂g ≤ 最大静摩擦时系统保持静止：不能继续套用滑动摩擦公式，
      // 否则会算出负加速度和负张力。此时 T = m₂g，静摩擦与 T 平衡。
      const still = drive <= frictionMax + 1e-9
      const a = still ? 0 : (drive - frictionMax) / (m1 + m2)
      const T = still ? drive : m1 * (a + mu * G)
      const friction = still ? drive : frictionMax
      const phase = t % 4
      const s = still ? 0 : 0.5 * a * phase * phase
      const v = still ? 0 : a * phase
      return {
        readings: [
          R('加速度 a', f(a, 2), 'm/s²', still ? '静止，a = 0' : '整体法求加速度', 'accent'),
          R('绳张力 T', f(T, 2), 'N', still ? '与静摩擦平衡' : '隔离 m₁'),
          R('m₁ 位移', f(s, 2), 'm', still ? '保持静止' : '与 m₂ 相同'),
          R('m₂ 速度', f(v, 2), 'm/s', still ? '保持静止' : ''),
          R('总质量', f(m1 + m2, 2), 'kg'),
          R(still ? '静摩擦力' : '滑动摩擦力', f(friction, 2), 'N', still ? '未超过最大静摩擦' : 'μN'),
        ],
        note: still
          ? '悬挂质量太小（m₂g ≤ μm₁g），桌面物体不会被拉动；此时静摩擦力与绳张力平衡，系统加速度为零。'
          : '连接体先用整体法求加速度，再隔离其中一个物体求绳张力；绳不可伸长，两物体加速度大小相同。',
        formula: {
          expr: still ? 'm₂g ≤ μm₁g：a = 0，T = m₂g' : 'a = (m₂g − μm₁g)/(m₁ + m₂)，T = m₁(a + μg)',
          sub: 'a = ' + f(a, 2) + ' m/s²，T = ' + f(T, 2) + ' N',
        },
        g: { a, T, s, v, m1, m2, mu, still: still ? 1 : 0, friction },
      }
    }

    case 'orbit': {
      const mode = str(p, 'mode', 'double')
      const GRAV = 6.674e-11
      if (mode === 'satellite') {
        const M = num(p, 'M', 5.97e24)
        const r = num(p, 'r', 6.8e6)
        const v = Math.sqrt((GRAV * M) / r)
        const T = (2 * Math.PI * r) / v
        // 动画角速度按 T∝r^{3/2} 缩放：高轨卫星在画面上也转得更慢。
        const visualOmega = 0.7 * Math.pow(6.8e6 / r, 1.5)
        const th = (t * visualOmega) % (Math.PI * 2)
        return {
          readings: [
            R('轨道半径 r', f(r / 1000, 0), 'km', '地球半径约 6.4×10³ km', 'accent'),
            R('线速度 v', f(v / 1000, 2), 'km/s', 'v = √(GM/r)'),
            R('周期 T', f(T / 60, 1), 'min', 'T = 2π√(r³/GM)'),
            R('向心加速度', f((v * v) / r, 2), 'm/s²', '= GM/r²'),
            R('地球质量 M', '5.97×10²⁴', 'kg'),
          ],
          note: '卫星的轨道半径越大，线速度越小、周期越长；近地卫星的线速度约 7.9 km/s（第一宇宙速度）。',
          formula: { expr: 'v = √(GM/r)，T = 2π√(r³/GM)', sub: 'v = ' + f(v / 1000, 2) + ' km/s，T = ' + f(T / 60, 1) + ' min' },
          g: { mode: 1, r, th, ratio: 0, T, v, M },
        }
      }
      // 用真实引力常量 G=6.674×10⁻¹¹。质量以 10³⁰ kg、距离以 10⁹ m 为单位显示，
      // 这样周期才是物理上有意义的数值，而不是把 G 当成 9.8 的“相对演示”。
      const M1 = num(p, 'M1', 2) * 1e30
      const M2 = num(p, 'M2', 1) * 1e30
      const d = num(p, 'd', 10) * 1e9
      const omega = Math.sqrt((GRAV * (M1 + M2)) / (d * d * d))
      const r1 = (M2 / (M1 + M2)) * d
      const r2 = (M1 / (M1 + M2)) * d
      const T = (2 * Math.PI) / omega
      // 真实双星周期通常是天量级；画面用固定视觉角速度循环演示。
      const visualOmega = 0.32
      const th = (t * visualOmega) % (Math.PI * 2)
      return {
        readings: [
          R('双星间距 d', f(d / 1e9, 2), '×10⁹ m', '两星连线', 'accent'),
          R('星 1 质量 M₁', f(M1 / 1e30, 2), '×10³⁰ kg'),
          R('星 2 质量 M₂', f(M2 / 1e30, 2), '×10³⁰ kg'),
          R('星 1 轨道半径', f(r1 / 1e9, 2), '×10⁹ m', 'r₁ = M₂d/(M₁+M₂)'),
          R('星 2 轨道半径', f(r2 / 1e9, 2), '×10⁹ m', 'r₂ = M₁d/(M₁+M₂)'),
          R('共同周期 T', f(T / 86400, 2), 'd', 'T = 2π√(d³/G(M₁+M₂))'),
          R('质量比 M₁/M₂', f(M1 / M2, 2), '', '半径比等于质量反比'),
        ],
        note: '双星靠彼此万有引力提供向心力，绕共同质心转动：轨道半径与质量成反比，周期和角速度相同。d 以 10⁹ m、质量以 10³⁰ kg 显示。',
        formula: {
          expr: 'G M₁M₂/d² = M₁ω²r₁ = M₂ω²r₂',
          sub: 'r₁:r₂ = M₂:M₁ = ' + f(r1 / 1e9, 2) + ':' + f(r2 / 1e9, 2) + '（×10⁹ m）',
        },
        g: { mode: 0, r1, r2, d, th, omega, T, ratio: r1 / Math.max(r2, 1e-6), r1Rel: r1 / d, r2Rel: r2 / d },
      }
    }

    case 'charge': {
      const v = num(p, 'v', 1e7)
      const B = num(p, 'B', 0.5)
      const qm = num(p, 'qm', 1e8)
      const r = v / (qm * B)
      const omega = qm * B
      const T = (2 * Math.PI) / omega
      // 真实回旋周期约 100 ns 量级，按真实时间播放会看不清；画面按 10⁻⁸ 倍时间缩放。
      const th = (omega * t * 1e-8) % (Math.PI * 2)
      return {
        readings: [
          R('速度 v', f(v / 1e7, 2), '×10⁷ m/s', '垂直进入磁场', 'accent'),
          R('磁感应强度 B', f(B, 2), 'T'),
          R('比荷 q/m', f(qm / 1e8, 2), '×10⁸ C/kg'),
          R('轨道半径 r', f(r * 100, 2), 'cm', 'r = mv/(qB)'),
          R('回旋周期 T', f(T * 1e9, 2), 'ns', '与速度无关'),
          R('向心加速度', f((qm * v * B) / 1e14, 2), '×10¹⁴ m/s²', 'a = (q/m)vB'),
        ],
        note: '带电粒子垂直进入匀强磁场，洛伦兹力提供向心力，做匀速圆周运动；半径与速度成正比，周期与速度无关。真实回旋周期在 ns 量级，动画按 10⁻⁸ 倍时间缩放，读数仍用真实值。',
        formula: { expr: 'qvB = mv²/r，r = mv/(qB)，T = 2πm/(qB)', sub: 'r = ' + f(r * 100, 2) + ' cm，T = ' + f(T * 1e9, 2) + ' ns' },
        g: { r, th, v, B, qm, T, ac: qm * v * B, timeScale: 1e-8 },
      }
    }

    case 'twinRod': {
      const m1 = num(p, 'm1', 0.2)
      const m2 = num(p, 'm2', 0.1)
      const v0 = num(p, 'v0', 2)
      const B = num(p, 'B', 0.5)
      const L = num(p, 'L', 0.4)
      const Rl = num(p, 'R', 0.2)
      const vf = (m1 * v0) / (m1 + m2)
      const I0 = (B * L * v0) / Rl
      const heat = 0.5 * m1 * v0 * v0 - 0.5 * (m1 + m2) * vf * vf
      // 相对速度按指数衰减：τ = R·m₁m₂ / [B²L²(m₁+m₂)]。
      // 原来把 τ 固定成 1.2 s，导致改变 B、L、R、质量时刻画与读数不联动。
      const tau = Math.max(1e-6, (Rl * m1 * m2) / (B * B * L * L * (m1 + m2)))
      const cycle = Math.min(6, 4 * tau) + 1.2
      const phase = t % cycle
      const decay = Math.exp(-phase / tau)
      const v1 = vf + (v0 - vf) * decay
      const v2 = vf * (1 - decay)
      const travel = (1 - decay) * tau
      const x1 = 0.18 + vf * phase + (v0 - vf) * travel
      const x2 = 0.55 + vf * phase - vf * travel
      return {
        readings: [
          R('杆 1 初速度', f(v0, 2), 'm/s', '受安培力减速', 'accent'),
          R('最终共同速度', f(vf, 2), 'm/s', '动量守恒'),
          R('初始感应电流', f(I0, 2), 'A', 'I = BLv/R'),
          R('总焦耳热', f(heat, 2), 'J', '机械能减少量'),
          R('杆 1 速度', f(v1, 2), 'm/s', `τ = ${f(tau, 3)} s`, 'accent'),
          R('杆 2 速度', f(v2, 2), 'm/s', '从静止被安培力带动'),
        ],
        note: '两根杆在导轨上运动时，回路面积变化产生感应电流；安培力使两杆速度趋于相同，最终一起匀速，动量守恒、机械能转化为焦耳热。速度差按指数规律衰减。',
        formula: {
          expr: 'm₁v₀ = (m₁+m₂)v共，Q = ½m₁v₀² − ½(m₁+m₂)v共²',
          sub: 'v共 = ' + f(vf, 2) + ' m/s，Q = ' + f(heat, 2) + ' J，τ = ' + f(tau, 3) + ' s',
        },
        g: { x1, x2, v1, v2, vf, B, L, I0, heat, tau, phase },
      }
    }

    case 'slope': {
      const th = num(p, 'theta', 30)
      const mu = num(p, 'mu', 0.2)
      const m = num(p, 'm', 1)
      const N = m * G * Math.cos(th * DEG)
      const gravityAlong = m * G * Math.sin(th * DEG)
      const slide = gravityAlong > mu * N + 1e-9
      // μ ≥ tanθ 时物块静止：此时摩擦力是静摩擦，大小等于重力沿斜面分力，
      // 不能继续显示滑动摩擦力 μN，也不能给出负加速度。
      const fr = slide ? mu * N : gravityAlong
      const a = slide ? G * (Math.sin(th * DEG) - mu * Math.cos(th * DEG)) : 0
      const phase = t % 3
      const s = slide ? 0.5 * a * phase * phase : 0
      const v = slide ? a * phase : 0
      return {
        readings: [
          R('倾角 θ', f(th, 0), '°', '', 'accent'),
          R('沿斜面加速度 a', f(a, 2), 'm/s²', slide ? 'a = g(sinθ − μcosθ)' : '静止，a = 0'),
          R('支持力 N', f(N, 2), 'N', 'N = mgcosθ'),
          R(slide ? '滑动摩擦力 f' : '静摩擦力 f', f(fr, 2), 'N', slide ? 'f = μN' : 'f = mgsinθ'),
          R('下滑距离 s', f(s, 2), 'm', slide ? '' : '静止（μ ≥ tanθ）'),
          R('速度 v', f(v, 2), 'm/s', slide ? '' : '保持静止'),
        ],
        note: slide
          ? '物块沿斜面下滑，重力沿斜面的分力大于最大静摩擦，加速度由重力分量与滑动摩擦共同决定。'
          : '摩擦力足够大（μ ≥ tanθ），物块在斜面上保持静止；此时摩擦力是静摩擦，大小等于 mg sinθ。',
        formula: {
          expr: slide ? 'a = g(sinθ − μcosθ)，N = mgcosθ，f = μN' : 'μ ≥ tanθ：a = 0，f = mgsinθ，N = mgcosθ',
          sub: 'a = ' + f(a, 2) + ' m/s²，N = ' + f(N, 2) + ' N，f = ' + f(fr, 2) + ' N',
        },
        g: { th, mu, m, a, N, fr, s, v, slide: slide ? 1 : 0 },
      }
    }

    case 'wave': {
      const Um = num(p, 'Um', 311)
      const freq = num(p, 'f', 50)
      const U = Um / Math.SQRT2
      const T = 1 / freq
      // 图窗取 3 个周期，游标、曲线、瞬时值都用同一个折叠时间，避免频率不是 50 Hz 时错位。
      const span = 3 * T
      const tLocal = t % span
      const th = (2 * Math.PI * freq * tLocal) % (Math.PI * 2)
      const u = Um * Math.sin(th)
      const ts = lin(0, span, 80)
      const curve = ts.map((q): [number, number] => [q, Um * Math.sin(2 * Math.PI * freq * q)])
      const rms = ts.map((q): [number, number] => [q, U])
      return {
        readings: [
          R('峰值 Um', f(Um, 1), 'V', '最大值', 'accent'),
          R('有效值 U', f(U, 1), 'V', 'U = Um/√2'),
          R('频率 f', f(freq, 0), 'Hz', '我国市电 50 Hz'),
          R('周期 T', f(T * 1000, 1), 'ms'),
          R('瞬时值 u', f(u, 1), 'V', '', 'accent'),
          R('角频率 ω', f(2 * Math.PI * freq, 1), 'rad/s'),
        ],
        chart: {
          title: '正弦交流电的波形与有效值',
          xLabel: 't / s',
          yLabel: 'u / V',
          xRange: [0, span],
          yRange: [-Um * 1.15, Um * 1.15],
          series: [
            { pts: curve, label: 'u(t)' },
            { pts: rms, dashed: true, color: '#9a5b4a', label: 'U有效' },
          ],
          cursor: [tLocal, u],
          hline: 0,
        },
        note: '有效值是从发热效果定义的：让交流电和直流电分别通过同一电阻，在相同时间内产生相同热量，这个直流电的值就是交流电的有效值。正弦交流电 U = Um/√2。',
        formula: { expr: 'U = Um/√2，T = 1/f，u = Um sin(ωt)', sub: 'U = ' + f(Um, 1) + '/√2 = ' + f(U, 1) + ' V' },
        g: { Um, U, freq, T, u, th },
      }
    }

    case 'levels': {
      const mode = str(p, 'mode', 'transition')
      if (mode === 'photoelectric') {
        const W = num(p, 'W', 2.2)
        const Eph = num(p, 'Eph', 3.0)
        const Kmax = Math.max(0, Eph - W)
        const hc = 1240
        const lambda = Eph > 0 ? hc / Eph : 0
        return {
          readings: [
            R('入射光子能量', f(Eph, 2), 'eV', 'E = hν', 'accent'),
            R('逸出功 W', f(W, 2), 'eV', '金属的固有属性'),
            R('最大初动能', f(Kmax, 2), 'eV', 'Ek = hν − W', Kmax > 0 ? 'accent' : 'warn'),
            R('截止电压', f(Kmax, 2), 'V', 'eUc = Ek'),
            R('入射光波长', f(lambda, 0), 'nm', 'λ = hc/E'),
            R('能否发生光电效应', Eph >= W ? '能' : '不能', '', Eph >= W ? '' : '低于截止频率'),
          ],
          note: '光电效应的条件是入射光频率大于截止频率（光子能量大于逸出功）；最大初动能随频率增大而增大，与光强无关。',
          formula: { expr: 'Ek = hν − W，eUc = Ek', sub: 'Ek = ' + f(Eph, 2) + ' − ' + f(W, 2) + ' = ' + f(Kmax, 2) + ' eV' },
          g: { mode: 1, Kmax, W, Eph },
        }
      }
      const n1 = Math.max(1, Math.round(num(p, 'n1', 1)))
      const n2 = Math.max(1, Math.round(num(p, 'n2', 3)))
      const E1 = -13.6 / (n1 * n1)
      const E2 = -13.6 / (n2 * n2)
      const dE = Math.abs(E2 - E1)
      const same = n1 === n2
      const lambda = same ? 0 : 1240 / Math.max(dE, 1e-9)
      const up = E2 > E1
      return {
        readings: [
          R('初态能级 n₁', String(n1), '', 'E = −13.6/n² eV'),
          R('末态能级 n₂', String(n2), ''),
          R('能级差 ΔE', same ? '0' : f(dE, 2), 'eV', same ? '初末能级相同' : 'hν = ΔE', same ? 'warn' : 'accent'),
          R('光子波长 λ', same ? '—' : f(lambda, 0), same ? '' : 'nm', same ? '没有光子吸收 / 放出' : 'λ = hc/ΔE'),
          R('跃迁方向', same ? '无跃迁' : up ? '吸收光子' : '放出光子', '', same ? 'n₁ = n₂' : up ? '向高能级跃迁' : '向低能级跃迁'),
          R('基态能量', '-13.6', 'eV', '氢原子'),
        ],
        note: same
          ? '初态和末态是同一个能级，没有能级差，也不会吸收或放出光子。请把 n₁、n₂ 调成不同值。'
          : '氢原子能级 Eₙ = −13.6/n² eV；电子在两能级间跃迁时吸收或放出能量等于能级差的光子，hν = ΔE。',
        formula: { expr: 'hν = |E₂ − E₁|，Eₙ = −13.6/n² eV', sub: same ? 'n₁ = n₂，ΔE = 0' : 'ΔE = ' + f(dE, 2) + ' eV，λ = ' + f(lambda, 0) + ' nm' },
        g: { mode: 0, n1, n2, dE, lambda, E1, E2, same: same ? 1 : 0 },
      }
    }


    case 'collision': {
      const m1 = num(p, 'm1', 0.2)
      const m2 = num(p, 'm2', 0.3)
      const v1 = num(p, 'v1', 1.2)
      const kind = str(p, 'type', 'inelastic')
      const isExplosion = exp.id.includes('explosion')
      const isBullet = exp.id.includes('bullet')
      const common = (m1 * v1) / (m1 + m2)
      const v1e = ((m1 - m2) * v1) / (m1 + m2)
      const v2e = (2 * m1 * v1) / (m1 + m2)
      const elastic = !isExplosion && kind === 'elastic'
      // 爆炸前两碎片静止（总动量为 0），爆炸后按 0 = m₁v₁′ + m₂v₂′ 分配速度。
      // 原来的模型把“碰前总动量”写成 m₁v₁，和爆炸的物理过程矛盾。
      const v1i = isExplosion ? 0 : v1
      const v2i = 0
      const v1f = isExplosion ? v1 : elastic ? v1e : common
      const v2f = isExplosion ? -(m1 * v1) / m2 : elastic ? v2e : common
      const pBefore = m1 * v1i + m2 * v2i
      const pAfter = m1 * v1f + m2 * v2f
      const e0 = 0.5 * m1 * v1i * v1i + 0.5 * m2 * v2i * v2i
      const e1 = 0.5 * m1 * v1f * v1f + 0.5 * m2 * v2f * v2f
      const loss = Math.max(0, e0 - e1)
      const gain = Math.max(0, e1 - e0)
      const phase = t % 3.4
      const hit = 1.1
      const before = phase < hit
      // 画面几何：普通碰撞时 m₁ 从 120 px 运动到 500 px 与 m₂ 接触；
      // 爆炸时两碎片从同一点分开。
      // m₁ 宽约 44 px、m₂ 宽约 48 px，中心相距 46 px 时刚好接触。
      const contactX = 560 - 46
      const scale = (contactX - 120) / Math.max(1e-6, v1 * hit)
      const x1 = isExplosion
        ? 380 + (before ? 0 : v1f * (phase - hit) * 45)
        : before
          ? 120 + v1 * phase * scale
          : contactX + v1f * (phase - hit) * scale
      const x2 = isExplosion
        ? 380 + (before ? 0 : v2f * (phase - hit) * 45)
        : before
          ? 560
          : 560 + v2f * (phase - hit) * scale
      return {
        readings: [
          R(isExplosion ? '爆炸前总动量' : '碰前总动量', f(pBefore, 2), 'kg·m/s', '水平方向守恒', 'accent'),
          R(isExplosion ? '爆炸后总动量' : '碰后总动量', f(pAfter, 2), 'kg·m/s', '动量守恒', 'accent'),
          R(isExplosion ? '碎片 1 速度' : '物体 1 碰后速度', f(v1f, 2), 'm/s', isExplosion ? '沿正方向' : elastic ? '弹性正碰' : '与物体 2 共速'),
          R(isExplosion ? '碎片 2 速度' : '物体 2 碰后速度', f(v2f, 2), 'm/s', v2f < 0 ? '方向反向' : ''),
          R(isExplosion ? '增加的动能' : '损失的动能', f(isExplosion ? gain : loss, 2), 'J', isExplosion ? '化学能转为动能' : '转为内能', isExplosion ? 'accent' : 'warn'),
          R('质量比 m₁/m₂', f(m1 / m2, 2), '', '动量分配与质量有关'),
          R('恢复系数', isExplosion ? '—' : elastic ? '1.00' : '0.00', '', elastic ? '动能守恒' : '完全非弹性'),
        ],
        chart: {
          title: isExplosion ? '爆炸前后的速度' : '碰撞前后速度',
          xLabel: 't / s',
          yLabel: 'v / (m/s)',
          xRange: [0, 3.4],
          yRange: [Math.min(-Math.abs(v2f), 0) * 1.2, Math.max(Math.abs(v1), Math.abs(v1f), 1) * 1.2],
          series: [
            { pts: [[0, v1i], [hit, v1i], [hit, v1f], [3.4, v1f]], label: isExplosion ? '碎片 1' : '物体 1' },
            { pts: [[0, v2i], [hit, v2i], [hit, v2f], [3.4, v2f]], color: '#9a5b4a', dashed: true, label: isExplosion ? '碎片 2' : '物体 2' },
          ],
          cursor: [phase, before ? v1i : v1f],
          hline: 0,
        },
        note: isExplosion
          ? '爆炸时间极短，内力远大于外力，系统动量守恒；化学能转化为碎片动能，所以总动能增加，碎片动量等大反向。'
          : elastic
            ? '弹性碰撞同时满足动量守恒和动能守恒；等质量时两物体交换速度。'
            : '完全非弹性碰撞碰后共速，动量守恒，动能损失最大。',
        formula: {
          expr: isExplosion ? '0 = m₁v₁′ + m₂v₂′' : elastic ? 'm₁v₁ = m₁v₁′ + m₂v₂′，动能守恒' : 'm₁v₁ = (m₁+m₂)v',
          sub: isExplosion
            ? 'v₁′ = ' + f(v1f, 2) + ' m/s，v₂′ = ' + f(v2f, 2) + ' m/s，ΔEk = ' + f(gain, 2) + ' J'
            : 'v共 = ' + f(common, 2) + ' m/s，ΔEk = ' + f(loss, 2) + ' J',
        },
        g: {
          mode: isExplosion ? 2 : isBullet ? 1 : 0,
          kind: elastic ? 1 : 0,
          x1, x2, v1: before ? v1i : v1f, v2: before ? v2i : v2f,
          v1i, v2i, v1f, v2f, pBefore, pAfter,
          eBefore: e0, eAfter: e1, loss, gain,
          phase, m1, m2, hit, elastic: elastic ? 1 : 0,
        },
      }
    }

    case 'pendulum': {
      const L = num(p, 'L', 1)
      const th0 = num(p, 'th0', 5)
      const T = 2 * Math.PI * Math.sqrt(L / G)
      const omega = (2 * Math.PI) / T
      const th = th0 * Math.cos(omega * t)
      const v = L * omega * (th0 * DEG) * Math.sin(omega * t)
      const tension = 0.2 * G + (0.2 * v * v) / L
      const ts = lin(0, T * 2, 80)
      return {
        readings: [
          R('摆长 L', f(L, 2), 'm', '悬点到球心', 'accent'),
          R('周期 T', f(T, 2), 's', 'T = 2π√(L/g)', 'accent'),
          R('摆角 θ', f(th, 1), '°', '小角度简谐运动'),
          R('摆球速度 v', f(Math.abs(v), 2), 'm/s', '最低点最大'),
          R('摆球质量 m', '0.20', 'kg', '周期与质量无关'),
          R('重力加速度 g', f(G, 1), 'm/s²', '可反求 g = 4π²L/T²'),
        ],
        chart: {
          title: '单摆摆角随时间变化',
          xLabel: 't / s',
          yLabel: 'θ / (°)',
          xRange: [0, T * 2],
          yRange: [-th0 * 1.2, th0 * 1.2],
          series: [{ pts: ts.map((q): [number, number] => [q, th0 * Math.cos(omega * q)]), label: 'θ(t)' }],
          cursor: [t % (T * 2), th],
          hline: 0,
        },
        note: '摆角小于 5° 时，单摆的回复力与位移成正比，做简谐运动；周期只与摆长和重力加速度有关。',
        formula: { expr: 'T = 2π√(L/g)，θ = θ₀cos(ωt)', sub: 'T = ' + f(T, 2) + ' s，ω = ' + f(omega, 2) + ' rad/s' },
        g: { L, th0, T, omega, th, v, tension, phase: t },
      }
    }

    case 'springOsc': {
      const A = num(p, 'A', 6) / 100
      const k = num(p, 'k', 20)
      const m = num(p, 'm', 0.2)
      const phi = num(p, 'phi', 0) * DEG
      const omega = Math.sqrt(k / m)
      const T = (2 * Math.PI) / omega
      const x = A * Math.cos(omega * t + phi)
      const v = -A * omega * Math.sin(omega * t + phi)
      const a = -omega * omega * x
      const E = 0.5 * k * A * A
      // 速度曲线用同一坐标框时按峰值缩放，否则 v 曲线会冲出 ±A 的纵轴范围。
      const vScale = Math.min(1, (A * 120 * 0.85) / Math.max(1e-6, A * omega * 100))
      const ts = lin(0, T * 2, 80)
      return {
        readings: [
          R('振幅 A', f(A * 100, 1), 'cm', '', 'accent'),
          R('劲度系数 k', f(k, 0), 'N/m'),
          R('振子质量 m', f(m, 2), 'kg'),
          R('周期 T', f(T, 2), 's', 'T = 2π√(m/k)', 'accent'),
          R('当前位移 x', f(x * 100, 1), 'cm', '相对平衡位置'),
          R('机械能 E', f(E, 2), 'J', '动能与弹性势能之和'),
        ],
        chart: {
          title: '弹簧振子的位移与速度',
          xLabel: 't / s',
          yLabel: 'x / cm',
          xRange: [0, T * 2],
          yRange: [-A * 120, A * 120],
          series: [
            { pts: ts.map((q): [number, number] => [q, A * 100 * Math.cos(omega * q + phi)]), label: 'x(t)' },
            { pts: ts.map((q): [number, number] => [q, (-A * omega * Math.sin(omega * q + phi) * 100) * vScale]), color: '#9a5b4a', dashed: true, label: 'v(t)（缩放，单位 cm/s）' },
          ],
          cursor: [t % (T * 2), x * 100],
          hline: 0,
        },
        note: '弹簧振子受回复力 F = −kx，加速度与位移成正比且反向，所以做简谐运动；周期只由 m 和 k 决定，与振幅无关。',
        formula: { expr: 'F = −kx，T = 2π√(m/k)', sub: 'T = ' + f(T, 2) + ' s，ω = ' + f(omega, 2) + ' rad/s' },
        g: { A, k, m, omega, T, x, v, a, E, phase: t, phi },
      }
    }

    case 'projectile': {
      const v0 = num(p, 'v0', 4)
      const h = num(p, 'h', 1.25)
      const tFall = Math.sqrt((2 * h) / G)
      const cycle = t % (tFall + 1.2)
      const tt = Math.min(cycle, tFall)
      const x = v0 * tt
      const drop = 0.5 * G * tt * tt
      const vy = G * tt
      const vt = Math.hypot(v0, vy)
      const ang = (Math.atan2(vy, v0) * 180) / Math.PI
      const ts = lin(0, tFall, 60)
      return {
        readings: [
          R('初速度 v₀', f(v0, 1), 'm/s', '水平方向', 'accent'),
          R('抛出高度 h', f(h, 2), 'm'),
          R('飞行时间 t', f(tFall, 2), 's', '只由高度决定', 'accent'),
          R('水平射程 x', f(v0 * tFall, 2), 'm', 'x = v₀t'),
          R('落地速度 v', f(Math.hypot(v0, G * tFall), 2), 'm/s'),
          R('速度偏角 θ', f((Math.atan2(G * tFall, v0) * 180) / Math.PI, 0), '°', 'tanθ = gt/v₀'),
        ],
        chart: {
          title: '平抛轨迹',
          xLabel: 'x / m',
          yLabel: 'y / m（向下）',
          xRange: [0, Math.max(1, v0 * tFall) * 1.05],
          // 0 在顶部、h 在底部，与教材“竖直向下为 y 轴”一致。
          yRange: [h, 0],
          series: [{ pts: ts.map((q): [number, number] => [v0 * q, 0.5 * G * q * q]), label: '轨迹' }],
          cursor: [x, drop],
        },
        note: '平抛运动水平方向匀速、竖直方向自由落体；飞行时间由高度决定，与初速度无关。',
        formula: { expr: 'x = v₀t，y = ½gt²，t = √(2h/g)', sub: 't = ' + f(tFall, 2) + ' s，x = ' + f(v0 * tFall, 2) + ' m' },
        g: { v0, h, tFall, tt, x, drop, vy, vt, ang, phase: cycle },
      }
    }

    case 'vCircle': {
      const m = num(p, 'm', 0.2)
      const r = num(p, 'r', 0.5)
      const w = num(p, 'w', 6)
      const constraint = str(p, 'constraint', 'string')
      const isRod = constraint === 'rod'
      // 把滑杆 ω 解释为“最高点角速度”，vTop = ωr。竖直圆周中速度随高度变化，
      // 不能整圈都用同一个 v；用机械能守恒求任意位置角 φ（从最高点量起）的速度。
      const vTop = w * r
      const vmin = isRod ? 0 : Math.sqrt(G * r)
      const complete = isRod || vTop >= vmin - 1e-9
      const speed2At = (phi: number) => vTop * vTop + 2 * G * r * (1 - Math.cos(phi))
      const speedAt = (phi: number) => Math.sqrt(Math.max(0, speed2At(phi)))
      // 绳松弛条件 T=0：cosφ = vTop²/(3gr) + 2/3。
      const slackCos = Math.min(1, Math.max(-1, (vTop * vTop) / (3 * G * r) + 2 / 3))
      const slackPhi = Math.acos(slackCos)
      const period = (2 * Math.PI * r) / Math.max(0.1, vTop)
      // φ 从最低点 π 开始向上升；绳松弛时停在松弛角。
      const rawPhi = Math.PI - w * t
      let phi = ((rawPhi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      if (!complete && rawPhi <= slackPhi) phi = slackPhi
      else if (!complete && rawPhi > Math.PI) phi = Math.PI
      const v = speedAt(phi)
      const ac = (v * v) / r
      const tensionAt = (q: number) => (m * speed2At(q)) / r - m * G * Math.cos(q)
      const topRaw = tensionAt(0)
      const bottomRaw = tensionAt(Math.PI)
      const top = isRod ? topRaw : Math.max(0, topRaw)
      const bottom = bottomRaw
      const T = isRod ? tensionAt(phi) : Math.max(0, tensionAt(phi))
      const ang = phi - Math.PI / 2
      const ts = lin(0, Math.PI * 2, 96)
      return {
        readings: [
          R('约束类型', isRod ? '杆（可支持）' : '绳（只拉）', '', isRod ? '最高点 v 可为零' : '最高点需 v ≥ √(gR)', 'accent'),
          R('圆周半径 r', f(r, 2), 'm'),
          R('最高点速度 v顶', f(vTop, 2), 'm/s', '由 ωr 设定'),
          R('当前位置速度 v', f(v, 2), 'm/s', '机械能守恒'),
          R('最高点作用力', f(top, 2), 'N', isRod ? '正为拉力 / 负为支持' : complete ? '绳绷紧' : '绳会松弛', complete ? 'accent' : 'warn'),
          R('最低点作用力', f(bottom, 2), 'N', 'T − mg = mv²/r'),
          R('临界速度 √(gR)', f(vmin, 2), 'm/s', isRod ? '杆模型无此临界' : '绳模型最高点', 'accent'),
        ],
        chart: {
          title: isRod ? '杆的作用力随位置角变化' : '绳张力随位置角变化',
          xLabel: '位置角 φ / rad（0 = 最高点）',
          yLabel: 'T / N',
          xRange: [0, Math.PI * 2],
          yRange: isRod ? [-Math.max(Math.abs(topRaw), 1) * 1.15, Math.max(bottomRaw, 1) * 1.15] : [0, Math.max(bottom, 1) * 1.15],
          series: [{ pts: ts.map((q): [number, number] => [q, isRod ? tensionAt(q) : Math.max(0, tensionAt(q))]), label: isRod ? '杆作用力' : '绳张力' }],
          cursor: [phi, T],
          hline: 0,
        },
        note: complete
          ? (isRod
            ? '杆既能拉也能推：最高点速度可以为零，杆可以提供支持力，小球仍能做完整圆周运动。速度大小随高度按机械能守恒变化。'
            : '最高点速度不小于 √(gR)，绳在最高点仍能提供拉力，小球可以完成完整圆周运动。速度大小随高度按机械能守恒变化。')
          : `最高点速度小于 √(gR)，绳在距最高点约 ${f((slackPhi * 180) / Math.PI, 0)}° 处张力降为零并开始松弛；小球不能继续做完整圆周运动，画面停在松弛点。`,
        formula: {
          expr: 'v²(φ) = v顶² + 2gR(1 − cosφ)，T = mv²/R − mg cosφ',
          sub: isRod ? 'v顶 = ' + f(vTop, 2) + ' m/s，杆模型 vmin = 0' : 'v顶 = ' + f(vTop, 2) + ' m/s，vmin = ' + f(vmin, 2) + ' m/s',
        },
        g: { m, r, w, v, vTop, ac, top, bottom, vmin, complete: complete ? 1 : 0, ang, phase: t, isRod: isRod ? 1 : 0, speed: v, phi, slackPhi, period, slack: !isRod && !complete && Math.abs(phi - slackPhi) < 1e-6 ? 1 : 0 },
      }
    }

    case 'singleRod': {
      const B = num(p, 'B', 0.8)
      const L = num(p, 'L', 0.5)
      const Rl = num(p, 'R', 0.5)
      const v = num(p, 'v', 2)
      const E = B * L * v
      const I = E / Rl
      const F = B * I * L
      const P = I * I * Rl
      const pole = str(p, 'pole', 'N')
      return {
        readings: [
          R('感应电动势 E', f(E, 2), 'V', 'E = BLv', 'accent'),
          R('感应电流 I', f(I, 2), 'A', 'I = E/R'),
          R('安培力 F', f(F, 2), 'N', '阻碍杆的运动', 'warn'),
          R('电功率 P', f(P, 2), 'W', 'I²R'),
          R('磁场方向', pole === 'out' ? '垂直纸面向外' : '垂直纸面向里', '', '用右手定则 / 楞次定律判断'),
          R('速度 v', f(v, 1), 'm/s', '可拖动参数'),
        ],
        chart: {
          title: '感应电流随速度变化',
          xLabel: 'v / (m/s)',
          yLabel: 'I / A',
          xRange: [0, 6],
          yRange: [0, Math.max(1, (B * L * 6) / Rl)],
          series: [{ pts: lin(0, 6, 50).map((q): [number, number] => [q, (B * L * q) / Rl]), label: 'I(v)' }],
          cursor: [v, I],
        },
        note: '杆切割磁感线产生动生电动势，闭合回路中的感应电流受安培力；安培力总是阻碍杆的相对运动。',
        formula: { expr: 'E = BLv，I = BLv/R，F = B²L²v/R', sub: 'E = ' + f(E, 2) + ' V，F = ' + f(F, 2) + ' N' },
        g: { B, L, R: Rl, v, E, I, F, P, pole: pole === 'out' ? 1 : 0, forceSign: pole === 'out' ? -1 : 1 },
      }
    }

    case 'transformer': {
      const n1 = num(p, 'n1', 400)
      const n2 = num(p, 'n2', 200)
      const U1 = num(p, 'U1', 12)
      const P = num(p, 'P', 400)
      const Rline = num(p, 'Rline', 8)
      const U2 = (U1 * n2) / Math.max(1, n1)
      // 这里把 P 定义为“副线圈送出的功率”（输电功率），线路损耗再加在它上面：
      // I₂ = P/U₂，P损 = I₂²R线，用户得到 P − P损，输电效率 = (P−P损)/P。
      // 原模型写成 P/(P+P损)，等于把 P 当成了用户端功率，和 I₂ = P/U₂ 不自洽。
      const I2 = P / Math.max(U2, 1e-6)
      const I1 = P / Math.max(U1, 1e-6)
      const loss = I2 * I2 * Rline
      const userPower = P - loss
      const overload = loss >= P
      const eff = P > 0 ? Math.max(0, Math.min(1, userPower / P)) : 0
      return {
        readings: [
          R('副线圈电压 U₂', f(U2, 2), 'V', 'U₁/U₂ = n₁/n₂', 'accent'),
          R('原线圈电流 I₁', f(I1, 2), 'A', 'P = U₁I₁'),
          R('副线圈电流 I₂', f(I2, 2), 'A', 'P = U₂I₂'),
          R('线路损耗 P损', f(loss, 2), 'W', 'P损 = I₂²R线', loss > P * 0.15 ? 'warn' : undefined),
          R('用户获得功率', f(Math.max(0, userPower), 2), 'W', overload ? 'P损已超过输送功率，参数不合理' : 'P − P损', overload ? 'warn' : undefined),
          R('输电效率', f(eff * 100, 1), '%', '(P−P损)/P', 'accent'),
          R('匝数比 n₁:n₂', f(n1, 0) + ':' + f(n2, 0), '', '升压 / 降压'),
        ],
        chart: {
          title: '输电电压与线路损耗',
          xLabel: 'U₂ / V',
          yLabel: 'P损 / W',
          xRange: [0, 120],
          yRange: [0, Math.max(10, (P * P * Rline) / 144)],
          series: [{ pts: lin(1, 120, 60).map((q): [number, number] => [q, (P * P * Rline) / (q * q)]), label: 'P损(U)' }],
          cursor: [U2, loss],
        },
        note: overload
          ? '当前线路损耗已经不小于输送功率，用户端得不到有效功率；实际输电必须提高电压或减小线路电阻。'
          : '理想变压器电压比等于匝数比、功率守恒；输送功率 P 一定时，提高输电电压可减小电流 I₂ = P/U₂，从而显著减小线路损耗。',
        formula: { expr: 'U₁/U₂ = n₁/n₂，P损 = (P/U₂)²R线，η = (P−P损)/P', sub: 'U₂ = ' + f(U2, 2) + ' V，P损 = ' + f(loss, 2) + ' W' },
        g: { n1, n2, U1, U2, P, Rline, I1, I2, loss, eff, userPower, overload: overload ? 1 : 0 },
      }
    }

    case 'circuit': {
      const E = num(p, 'E', 3)
      const r = num(p, 'r', 0.5)
      const Rl = num(p, 'R', 5)
      const I = E / (Rl + r)
      const U = I * Rl
      const Pr = I * I * r
      const P = I * I * Rl
      const eff = U / E
      return {
        readings: [
          R('总电流 I', f(I, 3), 'A', 'I = E/(R+r)', 'accent'),
          R('路端电压 U', f(U, 2), 'V', 'U = E − Ir'),
          R('外电阻 R', f(Rl, 0), 'Ω', '滑动变阻器'),
          R('内阻损耗 Pr', f(Pr, 2), 'W', 'I²r'),
          R('外电路功率 P', f(P, 2), 'W', 'I²R'),
          R('电源效率 η', f(eff * 100, 1), '%', 'U/E'),
        ],
        chart: {
          title: '路端电压随外电阻变化',
          xLabel: 'R / Ω',
          yLabel: 'U / V',
          xRange: [0, 20],
          yRange: [0, E * 1.1],
          series: [{ pts: lin(0, 20, 60).map((q): [number, number] => [q, (E * q) / (q + r)]), label: 'U(R)' }],
          cursor: [Rl, U],
        },
        note: '闭合电路中，外电阻增大时总电流减小，内阻分压 Ir 减小，所以路端电压 U = E − Ir 增大；动态分析按局部—整体—局部。',
        formula: { expr: 'I = E/(R+r)，U = E − Ir', sub: 'I = ' + f(I, 3) + ' A，U = ' + f(U, 2) + ' V' },
        g: { E, r, R: Rl, I, U, Pr, P, eff },
      }
    }

    case 'energy': {
      const h = num(p, 'h', 0.8)
      const m = num(p, 'm', 2)
      const tFall = Math.sqrt((2 * h) / G)
      const phase = t % (tFall + 1.2)
      const tt = Math.min(phase, tFall)
      const drop = Math.min(h, 0.5 * G * tt * tt)
      const vNow = G * tt
      const vLanding = Math.sqrt(2 * G * h)
      const keNow = 0.5 * m * vNow * vNow
      const peNow = m * G * (h - drop)
      // 以地面为零势能面：总机械能就是初始的重力势能 mgh。
      // 动能 Ek=mg·下落距离，势能 Ep=mg·剩余高度，两者之和恒为 mgh。
      const E = m * G * h
      return {
        readings: [
          R('下落总高度 h', f(h, 2), 'm', '', 'accent'),
          R('落地速度 v', f(vLanding, 2), 'm/s', 'v = √(2gh)', 'accent'),
          R('当前下落高度', f(drop, 2), 'm', '动画时刻'),
          R('当前速度', f(vNow, 2), 'm/s', 'v = gt'),
          R('当前动能 Ek', f(keNow, 2), 'J', '½mv²'),
          R('当前重力势能 Ep', f(peNow, 2), 'J', 'mg(h−下落高度)'),
          R('机械能 E', f(E, 2), 'J', 'Ek + Ep，守恒'),
        ],
        chart: {
          title: '动能与势能随高度变化',
          xLabel: '高度 h / m',
          yLabel: 'E / J',
          xRange: [0, Math.max(1, h) * 1.05],
          yRange: [0, E * 1.15],
          series: [
            { pts: lin(0, h, 50).map((q): [number, number] => [q, m * G * q]), label: 'Ep(h)' },
            { pts: lin(0, h, 50).map((q): [number, number] => [q, m * G * (h - q)]), color: '#9a5b4a', dashed: true, label: 'Ek(h)' },
          ],
          cursor: [h - drop, peNow],
        },
        note: '只有重力做功时，动能和重力势能相互转化，机械能总量保持不变；有摩擦等外力做功时，机械能的变化等于其他力做的功。',
        formula: { expr: '½mv² + mgh = 常量，v = √(2gh)', sub: 'E = mgh = ' + f(E, 2) + ' J；落地 v = ' + f(vLanding, 2) + ' m/s' },
        g: { h, m, v: vNow, vLanding, KE: keNow, PE: peNow, E, drop, phase, tFall, keNow, peNow },
      }
    }

    case 'cyclotron': {
      const B = num(p, 'B', 1)
      const Rr = num(p, 'R', 0.5)
      const qm = num(p, 'qm', 1e8)
      // q/m 是比荷。只给比荷无法单独求“力”或“能量”，必须假定电荷量。
      // 这里以 q = e 的粒子为例；对质子 q/m ≈ 9.58×10⁷ C/kg，滑块默认 1×10⁸ 是近似值。
      const Q = 1.602176634e-19
      const freq = (qm * B) / (2 * Math.PI)
      const KmaxJ = 0.5 * Q * qm * (B * Rr) * (B * Rr)
      const Kmax = KmaxJ / 1.602176634e-13
      const vmax = qm * B * Rr
      const phase = (t * 1.4) % (Math.PI * 2)
      return {
        readings: [
          R('磁感应强度 B', f(B, 2), 'T', '', 'accent'),
          R('D 形盒半径 R', f(Rr * 100, 0), 'cm'),
          R('比荷 q/m', f(qm / 1e8, 2), '×10⁸ C/kg', '以 q = e 为例'),
          R('回旋频率 f', f(freq / 1e6, 2), 'MHz', 'f = qB/(2πm)，与速度无关'),
          R('最大速度', f(vmax / 1e7, 2), '×10⁷ m/s', 'v = qBR/m'),
          R('最大动能', f(Kmax, 1), 'MeV', 'Ek = q²B²R²/(2m)', 'accent'),
        ],
        note: '回旋加速器用电场加速、磁场偏转；回旋周期与速度无关，所以交流电频率固定。粒子最终能量只由磁场和 D 形盒半径决定。读数以 q = e（质子量级）为例；相对论效应在高速时不可忽略。',
        formula: { expr: 'f = qB/(2πm)，Ek = q²B²R²/(2m)', sub: 'f = ' + f(freq / 1e6, 2) + ' MHz，Ek = ' + f(Kmax, 1) + ' MeV（q = e）' },
        g: { B, R: Rr, freq, Kmax, phase, qm, Q },
      }
    }

    default:
      return {
        readings: [R('模型', '待补充')],
        note: '这个模型还没有演示。',
        g: {},
      }
  }
}