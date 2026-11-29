/**
 * 教学小工具的数据：单位换算、公式速查、物理常量。
 *
 * 这里只放“可查、可算”的静态数据；真正的交互在各工具组件里。
 */

export interface UnitDef {
  id: string
  label: string
  symbol: string
  /** 1 个该单位 = factor 个基准单位 */
  factor: number
}

export interface UnitCategory {
  id: string
  label: string
  base: string
  units: UnitDef[]
  /** 温度需要特殊换算，不能直接用 factor */
  temperature?: boolean
  note?: string
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: '长度',
    base: 'm',
    units: [
      { id: 'mm', label: '毫米', symbol: 'mm', factor: 1e-3 },
      { id: 'cm', label: '厘米', symbol: 'cm', factor: 1e-2 },
      { id: 'dm', label: '分米', symbol: 'dm', factor: 0.1 },
      { id: 'm', label: '米', symbol: 'm', factor: 1 },
      { id: 'km', label: '千米', symbol: 'km', factor: 1000 },
      { id: 'in', label: '英寸', symbol: 'in', factor: 0.0254 },
      { id: 'ft', label: '英尺', symbol: 'ft', factor: 0.3048 },
      { id: 'yd', label: '码', symbol: 'yd', factor: 0.9144 },
      { id: 'mi', label: '英里', symbol: 'mi', factor: 1609.344 },
      { id: 'nmi', label: '海里', symbol: 'n mile', factor: 1852 },
    ],
  },
  {
    id: 'area',
    label: '面积',
    base: 'm²',
    units: [
      { id: 'mm2', label: '平方毫米', symbol: 'mm²', factor: 1e-6 },
      { id: 'cm2', label: '平方厘米', symbol: 'cm²', factor: 1e-4 },
      { id: 'm2', label: '平方米', symbol: 'm²', factor: 1 },
      { id: 'km2', label: '平方千米', symbol: 'km²', factor: 1e6 },
      { id: 'ha', label: '公顷', symbol: 'ha', factor: 1e4 },
      { id: 'mu', label: '亩', symbol: '亩', factor: 2000 / 3 },
      { id: 'ft2', label: '平方英尺', symbol: 'ft²', factor: 0.09290304 },
      { id: 'acre', label: '英亩', symbol: 'acre', factor: 4046.8564224 },
    ],
  },
  {
    id: 'volume',
    label: '体积',
    base: 'm³',
    units: [
      { id: 'ml', label: '毫升', symbol: 'mL', factor: 1e-6 },
      { id: 'cm3', label: '立方厘米', symbol: 'cm³', factor: 1e-6 },
      { id: 'l', label: '升', symbol: 'L', factor: 1e-3 },
      { id: 'm3', label: '立方米', symbol: 'm³', factor: 1 },
      { id: 'ft3', label: '立方英尺', symbol: 'ft³', factor: 0.028316846592 },
      { id: 'gal', label: '美制加仑', symbol: 'gal', factor: 0.003785411784 },
    ],
  },
  {
    id: 'mass',
    label: '质量',
    base: 'kg',
    units: [
      { id: 'mg', label: '毫克', symbol: 'mg', factor: 1e-6 },
      { id: 'g', label: '克', symbol: 'g', factor: 1e-3 },
      { id: 'kg', label: '千克', symbol: 'kg', factor: 1 },
      { id: 't', label: '吨', symbol: 't', factor: 1000 },
      { id: 'jin', label: '斤', symbol: '斤', factor: 0.5 },
      { id: 'liang', label: '两', symbol: '两', factor: 0.05 },
      { id: 'lb', label: '磅', symbol: 'lb', factor: 0.45359237 },
      { id: 'oz', label: '盎司', symbol: 'oz', factor: 0.028349523125 },
    ],
  },
  {
    id: 'time',
    label: '时间',
    base: 's',
    units: [
      { id: 'ms', label: '毫秒', symbol: 'ms', factor: 1e-3 },
      { id: 's', label: '秒', symbol: 's', factor: 1 },
      { id: 'min', label: '分钟', symbol: 'min', factor: 60 },
      { id: 'h', label: '小时', symbol: 'h', factor: 3600 },
      { id: 'd', label: '天', symbol: 'd', factor: 86400 },
      { id: 'wk', label: '周', symbol: 'wk', factor: 604800 },
    ],
  },
  {
    id: 'velocity',
    label: '速度',
    base: 'm/s',
    units: [
      { id: 'mps', label: '米每秒', symbol: 'm/s', factor: 1 },
      { id: 'kmph', label: '千米每小时', symbol: 'km/h', factor: 1 / 3.6 },
      { id: 'cmps', label: '厘米每秒', symbol: 'cm/s', factor: 0.01 },
      { id: 'mph', label: '英里每小时', symbol: 'mph', factor: 0.44704 },
      { id: 'kn', label: '节', symbol: 'kn', factor: 0.5144444444444445 },
    ],
  },
  {
    id: 'acceleration',
    label: '加速度',
    base: 'm/s²',
    units: [
      { id: 'mps2', label: '米每二次方秒', symbol: 'm/s²', factor: 1 },
      { id: 'cmps2', label: '厘米每二次方秒', symbol: 'cm/s²', factor: 0.01 },
      { id: 'g0', label: '标准重力加速度', symbol: 'g₀', factor: 9.80665 },
      { id: 'ftps2', label: '英尺每二次方秒', symbol: 'ft/s²', factor: 0.3048 },
    ],
  },
  {
    id: 'force',
    label: '力',
    base: 'N',
    units: [
      { id: 'n', label: '牛顿', symbol: 'N', factor: 1 },
      { id: 'kn', label: '千牛', symbol: 'kN', factor: 1000 },
      { id: 'dyn', label: '达因', symbol: 'dyn', factor: 1e-5 },
      { id: 'kgf', label: '千克力', symbol: 'kgf', factor: 9.80665 },
      { id: 'lbf', label: '磅力', symbol: 'lbf', factor: 4.4482216152605 },
    ],
  },
  {
    id: 'pressure',
    label: '压强',
    base: 'Pa',
    units: [
      { id: 'pa', label: '帕斯卡', symbol: 'Pa', factor: 1 },
      { id: 'kpa', label: '千帕', symbol: 'kPa', factor: 1000 },
      { id: 'mpa', label: '兆帕', symbol: 'MPa', factor: 1e6 },
      { id: 'bar', label: '巴', symbol: 'bar', factor: 1e5 },
      { id: 'atm', label: '标准大气压', symbol: 'atm', factor: 101325 },
      { id: 'mmhg', label: '毫米汞柱', symbol: 'mmHg', factor: 133.322387415 },
      { id: 'psi', label: '磅每平方英寸', symbol: 'psi', factor: 6894.757293168 },
    ],
  },
  {
    id: 'energy',
    label: '能量 / 功',
    base: 'J',
    units: [
      { id: 'j', label: '焦耳', symbol: 'J', factor: 1 },
      { id: 'kj', label: '千焦', symbol: 'kJ', factor: 1000 },
      { id: 'cal', label: '卡', symbol: 'cal', factor: 4.184 },
      { id: 'kcal', label: '千卡', symbol: 'kcal', factor: 4184 },
      { id: 'wh', label: '瓦时', symbol: 'Wh', factor: 3600 },
      { id: 'kwh', label: '千瓦时', symbol: 'kWh', factor: 3.6e6 },
      { id: 'ev', label: '电子伏', symbol: 'eV', factor: 1.602176634e-19 },
      { id: 'mev', label: '兆电子伏', symbol: 'MeV', factor: 1.602176634e-13 },
    ],
  },
  {
    id: 'power',
    label: '功率',
    base: 'W',
    units: [
      { id: 'w', label: '瓦', symbol: 'W', factor: 1 },
      { id: 'kw', label: '千瓦', symbol: 'kW', factor: 1000 },
      { id: 'mw', label: '兆瓦', symbol: 'MW', factor: 1e6 },
      { id: 'hp', label: '英制马力', symbol: 'hp', factor: 745.6998715822702 },
      { id: 'ps', label: '公制马力', symbol: 'PS', factor: 735.49875 },
    ],
  },
  {
    id: 'charge',
    label: '电荷量',
    base: 'C',
    units: [
      { id: 'c', label: '库仑', symbol: 'C', factor: 1 },
      { id: 'mc', label: '毫库仑', symbol: 'mC', factor: 1e-3 },
      { id: 'uc', label: '微库仑', symbol: 'μC', factor: 1e-6 },
      { id: 'nc', label: '纳库仑', symbol: 'nC', factor: 1e-9 },
      { id: 'ah', label: '安时', symbol: 'Ah', factor: 3600 },
      { id: 'mah', label: '毫安时', symbol: 'mAh', factor: 3.6 },
      { id: 'e', label: '元电荷', symbol: 'e', factor: 1.602176634e-19 },
    ],
  },
  {
    id: 'current',
    label: '电流',
    base: 'A',
    units: [
      { id: 'a', label: '安培', symbol: 'A', factor: 1 },
      { id: 'ma', label: '毫安', symbol: 'mA', factor: 1e-3 },
      { id: 'ua', label: '微安', symbol: 'μA', factor: 1e-6 },
    ],
  },
  {
    id: 'voltage',
    label: '电压',
    base: 'V',
    units: [
      { id: 'v', label: '伏特', symbol: 'V', factor: 1 },
      { id: 'mv', label: '毫伏', symbol: 'mV', factor: 1e-3 },
      { id: 'uv', label: '微伏', symbol: 'μV', factor: 1e-6 },
      { id: 'kv', label: '千伏', symbol: 'kV', factor: 1000 },
    ],
  },
  {
    id: 'resistance',
    label: '电阻',
    base: 'Ω',
    units: [
      { id: 'ohm', label: '欧姆', symbol: 'Ω', factor: 1 },
      { id: 'mohm', label: '毫欧', symbol: 'mΩ', factor: 1e-3 },
      { id: 'kohm', label: '千欧', symbol: 'kΩ', factor: 1000 },
      { id: 'mohm2', label: '兆欧', symbol: 'MΩ', factor: 1e6 },
    ],
  },
  {
    id: 'inductance',
    label: '电感',
    base: 'H',
    units: [
      { id: 'h', label: '亨利', symbol: 'H', factor: 1 },
      { id: 'mh', label: '毫亨', symbol: 'mH', factor: 1e-3 },
      { id: 'uh', label: '微亨', symbol: 'μH', factor: 1e-6 },
      { id: 'nh', label: '纳亨', symbol: 'nH', factor: 1e-9 },
    ],
  },
  {
    id: 'capacitance',
    label: '电容',
    base: 'F',
    units: [
      { id: 'f', label: '法拉', symbol: 'F', factor: 1 },
      { id: 'mf', label: '毫法', symbol: 'mF', factor: 1e-3 },
      { id: 'uf', label: '微法', symbol: 'μF', factor: 1e-6 },
      { id: 'nf', label: '纳法', symbol: 'nF', factor: 1e-9 },
      { id: 'pf', label: '皮法', symbol: 'pF', factor: 1e-12 },
    ],
  },
  {
    id: 'frequency',
    label: '频率',
    base: 'Hz',
    units: [
      { id: 'hz', label: '赫兹', symbol: 'Hz', factor: 1 },
      { id: 'khz', label: '千赫', symbol: 'kHz', factor: 1000 },
      { id: 'mhz', label: '兆赫', symbol: 'MHz', factor: 1e6 },
      { id: 'ghz', label: '吉赫', symbol: 'GHz', factor: 1e9 },
    ],
  },
  {
    id: 'angle',
    label: '角度',
    base: 'rad',
    units: [
      { id: 'rad', label: '弧度', symbol: 'rad', factor: 1 },
      { id: 'deg', label: '度', symbol: '°', factor: Math.PI / 180 },
      { id: 'grad', label: '百分度', symbol: 'gon', factor: Math.PI / 200 },
      { id: 'turn', label: '圈', symbol: 'turn', factor: Math.PI * 2 },
      { id: 'arcmin', label: '角分', symbol: '′', factor: Math.PI / 10800 },
      { id: 'arcsec', label: '角秒', symbol: '″', factor: Math.PI / 648000 },
    ],
  },
  {
    id: 'magnetic',
    label: '磁感应强度',
    base: 'T',
    units: [
      { id: 't', label: '特斯拉', symbol: 'T', factor: 1 },
      { id: 'mt', label: '毫特斯拉', symbol: 'mT', factor: 1e-3 },
      { id: 'gs', label: '高斯', symbol: 'Gs', factor: 1e-4 },
    ],
  },
  {
    id: 'temperature',
    label: '温度',
    base: 'K',
    temperature: true,
    units: [
      { id: 'c', label: '摄氏度', symbol: '°C', factor: 1 },
      { id: 'f', label: '华氏度', symbol: '°F', factor: 1 },
      { id: 'k', label: '开尔文', symbol: 'K', factor: 1 },
    ],
    note: '温度是仿射量：0 °C = 273.15 K，0 °F = 255.372… K；不能只用倍率换算。',
  },
]

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const superscript = (n: number) =>
  String(n)
    .replace('-', '⁻')
    .replace(/\d/g, (ch) => SUP[Number(ch)])

/** 去掉浮点尾巴，保留最多 sig 位有效数字。 */
export function formatNumber(value: number, sig = 6): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1e7 || abs < 1e-5) {
    const s = value.toExponential(Math.max(0, sig - 1))
    const [mantissa, exp] = s.split('e')
    return trimMantissa(mantissa) + '×10' + superscript(Number(exp))
  }
  return trimMantissa(value.toPrecision(sig))
}

function trimMantissa(text: string): string {
  if (!text.includes('.')) return text
  return text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

export function convertTemperature(value: number, from: string, to: string): number {
  let kelvin: number
  if (from === 'c') kelvin = value + 273.15
  else if (from === 'f') kelvin = ((value - 32) * 5) / 9 + 273.15
  else kelvin = value
  if (kelvin < 0) throw new Error('温度低于绝对零度（0 K）')
  if (to === 'c') return kelvin - 273.15
  if (to === 'f') return (kelvin * 9) / 5 - 459.67
  return kelvin
}

export interface FormulaItem {
  id: string
  cat: string
  name: string
  expr: string
  vars: string
  note: string
}

export const FORMULA_CATEGORIES = [
  '运动学',
  '力与运动',
  '功与能',
  '动量',
  '振动与波',
  '光学',
  '电学',
  '磁场与电磁感应',
  '热学',
  '近代物理',
] as const

export const FORMULAS: FormulaItem[] = [
  { id: 'v-t', cat: '运动学', name: '匀变速直线运动速度', expr: 'v = v₀ + at', vars: 'v：末速度（m/s）；v₀：初速度；a：加速度（m/s²）；t：时间（s）', note: '加速度恒定；取初速度方向为正时，减速运动 a 取负。' },
  { id: 'x-t', cat: '运动学', name: '匀变速直线运动位移', expr: 'x = v₀t + ½at²', vars: 'x：位移（m）', note: '位移是矢量；求路程要分段判断是否折返。' },
  { id: 'v2', cat: '运动学', name: '速度与位移关系', expr: 'v² − v₀² = 2ax', vars: 'x：位移', note: '不含时间 t，适合已知位移求速度。' },
  { id: 'freefall', cat: '运动学', name: '自由落体', expr: 'v = gt，h = ½gt²，v² = 2gh', vars: 'g 取 9.8 m/s²（粗略计算可取 10）；h：下落高度', note: '初速度为零、只受重力。' },
  { id: 'projectile-x', cat: '运动学', name: '平抛：水平方向', expr: 'x = v₀t', vars: 'v₀：水平初速度；t：飞行时间', note: '水平方向匀速直线运动。' },
  { id: 'projectile-y', cat: '运动学', name: '平抛：竖直方向', expr: 'y = ½gt²，t = √(2h/g)', vars: 'y：下落距离（m）；h：抛出高度', note: '以抛出点为原点、竖直向下为 y 轴；飞行时间只由高度决定。' },
  { id: 'circular', cat: '运动学', name: '圆周运动', expr: 'v = ωr，a = v²/r = ω²r，T = 2π/ω', vars: 'r：半径；ω：角速度；T：周期', note: '向心加速度指向圆心，只改变速度方向。' },
  { id: 'newton2', cat: '力与运动', name: '牛顿第二定律', expr: 'F合 = ma', vars: 'F合：合外力（N）；m：质量（kg）', note: '加速度方向与合外力方向相同。' },
  { id: 'friction', cat: '力与运动', name: '滑动摩擦力', expr: 'f = μN', vars: 'μ：动摩擦因数；N：正压力', note: '只适用于滑动摩擦；静摩擦要用平衡条件求，不能直接用 μN。' },
  { id: 'hooke', cat: '力与运动', name: '胡克定律', expr: 'F = kx', vars: 'k：劲度系数（N/m）；x：形变量，不是弹簧长度', note: '在弹性限度内成立。' },
  { id: 'gravity', cat: '力与运动', name: '万有引力', expr: 'F = G·m₁m₂/r²', vars: 'G = 6.674×10⁻¹¹ N·m²/kg²；r：两质点间距', note: 'r 是球心距，不是离地高度。' },
  { id: 'incline', cat: '力与运动', name: '斜面下滑', expr: 'a = g(sinθ − μcosθ)，N = mgcosθ', vars: 'θ：斜面倾角', note: '仅当 tanθ > μ 时下滑；否则静摩擦平衡，a = 0。' },
  { id: 'centripetal', cat: '力与运动', name: '向心力', expr: 'F = mv²/r = mω²r', vars: 'F：指向圆心的合力', note: '向心力不是新的性质力，而是沿半径方向的合力。' },
  { id: 'vertical-circle', cat: '力与运动', name: '竖直圆周临界', expr: '绳模型最高点：mg = mv²/R，vmin = √(gR)', vars: 'R：半径', note: '杆模型最高点速度可为零；绳模型最高点速度不能小于 √(gR)。' },
  { id: 'work', cat: '功与能', name: '功', expr: 'W = Fs cosθ', vars: 'θ：力与位移的夹角', note: 'θ > 90° 时力做负功。' },
  { id: 'power', cat: '功与能', name: '功率', expr: 'P = W/t = Fv cosθ', vars: 'P：功率（W）', note: 'P = Fv 中 v 是沿力方向的瞬时速度。' },
  { id: 'kinetic-energy', cat: '功与能', name: '动能', expr: 'Ek = ½mv²', vars: 'Ek：动能（J）', note: '动能是标量，恒为正。' },
  { id: 'potential-energy', cat: '功与能', name: '重力势能', expr: 'Ep = mgh', vars: 'h：相对零势能面的高度', note: '零势能面可任选；势能变化与零势能面无关。' },
  { id: 'kinetic-theorem', cat: '功与能', name: '动能定理', expr: 'W合 = ΔEk', vars: 'W合：所有力做功的代数和', note: '对任何运动过程都成立。' },
  { id: 'mechanical-energy', cat: '功与能', name: '机械能守恒', expr: 'Ek₁ + Ep₁ = Ek₂ + Ep₂', vars: '只有重力或弹力做功时适用', note: '有摩擦力等非保守力做功时，机械能不守恒。' },
  { id: 'heat', cat: '功与能', name: '摩擦生热', expr: 'Q = f·s相对', vars: 's相对：接触面间的相对路程', note: '不是其中一个物体的对地位移。' },
  { id: 'momentum', cat: '动量', name: '动量', expr: 'p = mv', vars: 'p：动量（kg·m/s）', note: '动量是矢量，方向与速度相同。' },
  { id: 'impulse', cat: '动量', name: '动量定理', expr: 'I = FΔt = Δp', vars: 'I：冲量（N·s）', note: '合外力的冲量等于动量变化。' },
  { id: 'momentum-conservation', cat: '动量', name: '动量守恒', expr: 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′', vars: '系统不受外力或合外力为零', note: '速度要带符号代入。' },
  { id: 'elastic', cat: '动量', name: '弹性碰撞', expr: "v₁′ = (m₁−m₂)v₁/(m₁+m₂)，v₂′ = 2m₁v₁/(m₁+m₂)", vars: '碰前 m₂ 静止', note: '动量、动能都守恒；等质量时交换速度。' },
  { id: 'inelastic', cat: '动量', name: '完全非弹性碰撞', expr: 'v = (m₁v₁ + m₂v₂)/(m₁+m₂)', vars: '碰后共速', note: '动量守恒，动能损失最大。' },
  { id: 'shm', cat: '振动与波', name: '简谐运动', expr: 'x = A cos(ωt + φ)，a = −ω²x', vars: 'A：振幅；ω：角频率；φ：初相', note: '回复力与位移大小成正比、方向相反。' },
  { id: 'spring-period', cat: '振动与波', name: '弹簧振子周期', expr: 'T = 2π√(m/k)', vars: 'm：振子质量；k：劲度系数', note: '周期与振幅无关。' },
  { id: 'pendulum-period', cat: '振动与波', name: '单摆周期', expr: 'T = 2π√(L/g)', vars: 'L：摆长（悬点到球心）；小角度', note: '摆角小于 5° 时近似成立。' },
  { id: 'wave-speed', cat: '振动与波', name: '波速', expr: 'v = λf = λ/T', vars: 'λ：波长；f：频率；T：周期', note: '波速由介质决定，频率由波源决定。' },
  { id: 'refraction', cat: '光学', name: '折射定律', expr: 'n = sinθ₁ / sinθ₂', vars: 'θ₁、θ₂ 都是与法线的夹角', note: '光从空气进入介质时 n > 1；光速 v = c/n。' },
  { id: 'double-slit', cat: '光学', name: '双缝干涉条纹间距', expr: 'Δx = Lλ/d', vars: 'L：缝到屏距离；d：双缝间距', note: '相邻亮纹（或暗纹）间距相等。' },
  { id: 'thin-lens', cat: '光学', name: '薄透镜成像', expr: '1/f = 1/u + 1/v', vars: 'f：焦距；u：物距；v：像距', note: '实像 v > 0，虚像 v < 0（按符号约定）。' },
  { id: 'ohm', cat: '电学', name: '欧姆定律', expr: 'I = U/R', vars: 'I：电流；U：电压；R：电阻', note: '适用于纯电阻电路。' },
  { id: 'resistance-law', cat: '电学', name: '电阻定律', expr: 'R = ρL/S', vars: 'ρ：电阻率；L：长度；S：横截面积', note: 'S = πd²/4。' },
  { id: 'series', cat: '电学', name: '串联电路', expr: 'R = R₁ + R₂ + …，I 相同，U 分配', vars: '—', note: '串联分压。' },
  { id: 'parallel', cat: '电学', name: '并联电路', expr: '1/R = 1/R₁ + 1/R₂ + …，U 相同，I 分配', vars: '—', note: '并联分流。' },
  { id: 'electric-power', cat: '电学', name: '电功率', expr: 'P = UI = I²R = U²/R', vars: 'P：功率（W）', note: '后两式只适用于纯电阻。' },
  { id: 'capacitor', cat: '电学', name: '电容', expr: 'C = Q/U，E = ½CU²', vars: 'C：电容（F）；Q：电荷量（C）', note: '平行板电容器 C = εS/(4πkd)。' },
  { id: 'rc', cat: '电学', name: 'RC 时间常数', expr: 'τ = RC', vars: 'R 用 Ω、C 用 F；τ 的单位是 s', note: '经过 3τ~5τ 充放电基本结束。' },
  { id: 'emf', cat: '电学', name: '闭合电路欧姆定律', expr: 'I = E/(R+r)，U = E − Ir', vars: 'E：电动势；r：内阻；U：路端电压', note: 'U-I 图纵截距为 E，斜率绝对值为 r。' },
  { id: 'field', cat: '电学', name: '电场强度', expr: 'E = F/q，U = Ed（匀强电场）', vars: 'F：电场力；q：试探电荷；d：沿场强方向距离', note: 'E 是矢量，方向为正电荷受力方向。' },
  { id: 'magnetic-force', cat: '磁场与电磁感应', name: '安培力', expr: 'F = BIL sinθ', vars: 'θ：电流方向与磁场方向夹角', note: 'B∥I 时 F = 0。' },
  { id: 'lorentz', cat: '磁场与电磁感应', name: '洛伦兹力', expr: 'F = qvB sinθ', vars: 'θ：速度与磁场夹角', note: 'v∥B 时 F = 0；洛伦兹力不做功。' },
  { id: 'charge-radius', cat: '磁场与电磁感应', name: '带电粒子圆周半径', expr: 'r = mv/(qB)，T = 2πm/(qB)', vars: 'v⊥B', note: '周期与速度大小无关，这是回旋加速器的原理。' },
  { id: 'flux', cat: '磁场与电磁感应', name: '磁通量', expr: 'Φ = BS cosθ', vars: 'θ：B 与面积法线的夹角', note: '单位：韦伯（Wb）。' },
  { id: 'faraday', cat: '磁场与电磁感应', name: '法拉第电磁感应定律', expr: 'E = n·ΔΦ/Δt', vars: 'n：线圈匝数', note: 'E 的大小由磁通变化率决定。' },
  { id: 'motional-emf', cat: '磁场与电磁感应', name: '动生电动势', expr: 'E = BLv', vars: 'B、L、v 三者互相垂直', note: '安培力阻碍相对运动。' },
  { id: 'transformer', cat: '磁场与电磁感应', name: '理想变压器', expr: 'U₁/U₂ = n₁/n₂，I₁/I₂ = n₂/n₁', vars: 'n：匝数', note: '只改变交流电压，不改变频率；P₁ = P₂。' },
  { id: 'line-loss', cat: '磁场与电磁感应', name: '输电线路损耗', expr: 'P损 = I²R线 = (P/U)²R线', vars: 'P：输送功率；U：输电电压', note: '输送功率一定时，提高电压可减小电流和损耗。' },
  { id: 'gas-law', cat: '热学', name: '理想气体状态方程', expr: 'pV = nRT', vars: 'p：Pa；V：m³；T：K；R = 8.314 J/(mol·K)', note: '温度必须用热力学温度。' },
  { id: 'gas-combined', cat: '热学', name: '气体实验定律', expr: 'p₁V₁/T₁ = p₂V₂/T₂', vars: '一定质量理想气体', note: '等温时 pV = 常量；等容时 p/T = 常量。' },
  { id: 'heat-capacity', cat: '热学', name: '吸热公式', expr: 'Q = cmΔT', vars: 'c：比热容；m：质量；ΔT：温度变化', note: 'ΔT 取绝对值时 Q 表示热量大小。' },
  { id: 'latent-heat', cat: '热学', name: '相变潜热', expr: 'Q = mL', vars: 'L：汽化热或熔化热', note: '相变过程中温度不变。' },
  { id: 'efficiency', cat: '热学', name: '热机效率', expr: 'η = W有用 / Q总', vars: 'W有用：有用功；Q总：总吸热', note: '效率总小于 1。' },
  { id: 'photon', cat: '近代物理', name: '光子能量', expr: 'E = hν = hc/λ', vars: 'h = 6.626×10⁻³⁴ J·s；c = 3.00×10⁸ m/s', note: 'λ 用 m；常用 hc = 1240 eV·nm。' },
  { id: 'photoelectric', cat: '近代物理', name: '光电效应方程', expr: 'Ek = hν − W，eUc = Ek', vars: 'W：逸出功；Uc：截止电压', note: '能否发生看频率，最大初动能与光强无关。' },
  { id: 'levels', cat: '近代物理', name: '氢原子能级', expr: 'Eₙ = −13.6/n² eV，hν = |E₂ − E₁|', vars: 'n = 1,2,3,…', note: '能级是分立的；跃迁光子能量必须等于能级差。' },
  { id: 'de-broglie', cat: '近代物理', name: '德布罗意波长', expr: 'λ = h/p', vars: 'p：动量（kg·m/s）', note: '宏观物体波长极短，波动性不明显。' },
  { id: 'mass-energy', cat: '近代物理', name: '质能方程', expr: 'E = mc²', vars: 'c = 3.00×10⁸ m/s', note: '质量亏损释放的能量 ΔE = Δmc²。' },
  { id: 'half-life', cat: '近代物理', name: '半衰期', expr: 'N = N₀(1/2)^(t/T)', vars: 'T：半衰期', note: '半衰期是大量原子核的统计规律，不能预测单个核。' },
]

export interface ConstantItem {
  symbol: string
  name: string
  value: string
  unit: string
  note: string
}

export const CONSTANTS: ConstantItem[] = [
  { symbol: 'g', name: '标准重力加速度', value: '9.80665', unit: 'm/s²', note: '课本计算常取 9.8 或 10' },
  { symbol: 'G', name: '万有引力常量', value: '6.67430×10⁻¹¹', unit: 'N·m²/kg²', note: '与 g 不是同一个量' },
  { symbol: 'c', name: '真空光速', value: '2.99792458×10⁸', unit: 'm/s', note: '计算常取 3.00×10⁸' },
  { symbol: 'e', name: '元电荷', value: '1.602176634×10⁻¹⁹', unit: 'C', note: '电子电荷量为 −e' },
  { symbol: 'h', name: '普朗克常量', value: '6.62607015×10⁻³⁴', unit: 'J·s', note: 'hc ≈ 1240 eV·nm' },
  { symbol: 'ħ', name: '约化普朗克常量', value: '1.054571817×10⁻³⁴', unit: 'J·s', note: 'ħ = h/(2π)' },
  { symbol: 'k_B', name: '玻尔兹曼常量', value: '1.380649×10⁻²³', unit: 'J/K', note: '—' },
  { symbol: 'N_A', name: '阿伏加德罗常量', value: '6.02214076×10²³', unit: 'mol⁻¹', note: '—' },
  { symbol: 'R', name: '摩尔气体常量', value: '8.314462618', unit: 'J/(mol·K)', note: '—' },
  { symbol: 'ε₀', name: '真空介电常数', value: '8.8541878128×10⁻¹²', unit: 'F/m', note: '—' },
  { symbol: 'μ₀', name: '真空磁导率', value: '1.25663706212×10⁻⁶', unit: 'N/A²', note: '—' },
  { symbol: 'm_e', name: '电子质量', value: '9.1093837015×10⁻³¹', unit: 'kg', note: '约 0.511 MeV/c²' },
  { symbol: 'm_p', name: '质子质量', value: '1.67262192369×10⁻²⁷', unit: 'kg', note: '约 938.3 MeV/c²' },
]
