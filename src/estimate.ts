import p1 from './photos/p1.jpg'
import p2 from './photos/p2.jpg'
import p3 from './photos/p3.jpg'

/** An option the homeowner can choose. Estimates start with three, but one is fine too. */
export type Option = { id: string; name: string; blurb: string }
export const MAX_OPTIONS = 4

/** Counted units go up one by one. Measured ones take a size, and their price and cost are per unit. */
export const COUNTED = ['each', 'set', 'hour'] as const
export const MEASURED = ['sq ft', 'sq yd', 'lin ft'] as const
export type Unit = (typeof COUNTED)[number] | (typeof MEASURED)[number]
/** In feet. */
export type Size = { length: number; width: number }

export type CatalogItem = {
  id: string
  name: string
  desc: string
  /** What the homeowner pays. */
  price: number
  /** What the company pays. */
  cost: number
  /** Missing means each. */
  unit?: Unit
  /** Hours of labor, for the whole job on measured items. null or 0 means no labor. */
  labor: number | null
  taxable?: boolean
  /** Items of the same category stand in for each other, so a change between options reads as a replacement. */
  category?: string
}
/** A line exists once on the estimate and says which options include it. */
export type Line = CatalogItem & { qty: number; tiers: string[]; noLaborOk?: boolean; size?: Size }
/** On top of the main discount, each with its own name. */
export type Discount = { id: string; name: string; amount: number }
export type Photo = { id: string; name: string; src: string | null; by: string; at: string }
export type Activity = { id: string; what: string; by: string; at: string }

export type Estimate = {
  options: Option[]
  lines: Line[]
  discount: number
  extraDiscounts: Discount[]
  recommended: string | null
  /** HTML from the small message editor. */
  message: string
  /** ISO date. null means the default, 30 days after sending. */
  expires: string | null
  tags: string[]
  photos: Photo[]
  activity: Activity[]
}

export const ME = 'Dale Hendricks'
export const LIMITS = { price: 999999, cost: 999999, labor: 200, qty: 999, measure: 99999, side: 9999, discount: 99999 }
export const STAGES = ['Draft', 'Sent', 'Viewed', 'Approved'] as const
/** Sending isn't connected here, so the estimate stays a draft. */
export const STAGE: (typeof STAGES)[number] = 'Draft'
export const TAX_RATE = 0.0725
const FINANCE_RATE = 220.4 / 16684.4 // ratio taken from the original screen

/** Typed in by hand, so its name, price and cost still have to be filled in. */
export const isCustom = (id: string) => id.startsWith('custom-')
export const unitOf = (l: CatalogItem): Unit => l.unit ?? 'each'
export const isMeasured = (l: CatalogItem) => (MEASURED as readonly string[]).includes(unitOf(l))
export const isArea = (unit: Unit) => unit === 'sq ft' || unit === 'sq yd'
export const areaOf = (s: Size, unit: Unit) => Math.round((s.length * s.width * 100) / (unit === 'sq yd' ? 9 : 1)) / 100
/** Billed by the hour, so its quantity is its labor and there is no second number to disagree with it. */
export const isHourly = (l: CatalogItem) => unitOf(l) === 'hour'
/** Each hour or each sq ft has its own price, unlike a plain item. */
export const perUnit = (l: CatalogItem) => isMeasured(l) || isHourly(l)
export const laborOf = (l: Line) => (isHourly(l) ? l.qty : l.labor)
/** A measured job takes the hours it takes, so only counted items multiply them. */
const lineHours = (l: Line) => (laborOf(l) ?? 0) * (perUnit(l) ? 1 : l.qty)
/** Changes the unit. The quantity starts over, unless both units count the same thing or measure the same area. */
export function withUnit(l: Line, unit: Unit): Partial<Line> {
  const from = unitOf(l)
  if (unit === from) return {}
  if (!isMeasured({ ...l, unit })) return isMeasured(l) ? { unit, size: undefined, qty: 1 } : { unit }
  if (!isArea(from) || !isArea(unit)) return { unit, size: undefined, qty: 0 }
  if (l.size?.length && l.size.width) return { unit, qty: areaOf(l.size, unit) }
  return { unit, qty: Math.round(l.qty * (unit === 'sq ft' ? 9 : 1 / 9) * 100) / 100 }
}
/** Priced by size, with no size yet: it adds nothing to the total. */
export const lacksMeasure = (l: Line) => isMeasured(l) && !l.qty
export const lacksLabor = (l: Line) => !laborOf(l) && !l.noLaborOk

export function totals(e: Estimate, option: string) {
  const lines = e.lines.filter((l) => l.tiers.includes(option))
  const sum = (f: (l: Line) => number) => lines.reduce((a, l) => a + f(l) * l.qty, 0)
  const subtotal = sum((l) => l.price)
  const discount = Math.min(e.extraDiscounts.reduce((a, d) => a + d.amount, e.discount), subtotal)
  // The discount is spread over all lines, so it also lowers the taxable amount.
  const taxable = subtotal ? sum((l) => (l.taxable ? l.price : 0)) * (1 - discount / subtotal) : 0
  const tax = Math.round(taxable * TAX_RATE * 100) / 100
  const revenue = subtotal - discount
  const profit = revenue - sum((l) => l.cost)
  const total = revenue + tax
  return {
    count: lines.length, subtotal, discount, taxable, tax, total, profit,
    margin: revenue ? (profit / revenue) * 100 : 0,
    hours: lines.reduce((a, l) => a + lineHours(l), 0),
    monthly: total * FINANCE_RATE,
  }
}

/** What an option gains and loses against the one before it. */
export function changes(e: Estimate, option: string) {
  const i = e.options.findIndex((o) => o.id === option)
  const prev = i > 0 ? e.options[i - 1] : undefined
  const mine = e.lines.filter((l) => l.tiers.includes(option))
  return {
    prev,
    added: prev ? mine.filter((l) => !l.tiers.includes(prev.id)) : mine,
    removed: prev ? e.lines.filter((l) => !l.tiers.includes(option) && l.tiers.includes(prev.id)) : [],
  }
}

const categoryKey = (l: CatalogItem) => l.category?.trim().toLowerCase() ?? ''
export const sameCategory = (a: CatalogItem, b: CatalogItem) => !!categoryKey(a) && categoryKey(a) === categoryKey(b)
/** Every category in use or in the price book, to pick from while typing. */
export const categoriesOf = (e: Estimate) => {
  const all = [...e.lines, ...PRICE_BOOK].filter(categoryKey)
  return all.filter((l, i) => all.findIndex((x) => sameCategory(x, l)) === i).map((l) => l.category!.trim())
}

/** The same changes, with same-category items paired up as replacements. */
export function comparison(e: Estimate, option: string) {
  const { prev, added, removed } = changes(e, option)
  if (!prev) return null
  const adds = [...added], removes: Line[] = [], swaps: { from: Line; to: Line }[] = []
  for (const from of removed) {
    const i = adds.findIndex((l) => sameCategory(l, from))
    if (i < 0) removes.push(from)
    else swaps.push({ from, to: adds.splice(i, 1)[0] })
  }
  return { prev, adds, removes, swaps, price: Math.round(totals(e, option).total) - Math.round(totals(e, prev.id).total) }
}

/** "+3, −1 vs Good": what changes from the option before it. */
export function diffLabel(e: Estimate, option: string) {
  const { prev, added, removed } = changes(e, option)
  if (!prev) return e.options.length > 1 ? 'Base option' : `${added.length} ${added.length === 1 ? 'item' : 'items'}`
  if (!added.length && !removed.length) return `Same as ${prev.name}`
  return [added.length && `+${added.length}`, removed.length && `−${removed.length}`].filter(Boolean).join(', ') + ` vs ${prev.name}`
}

/** Without the size after the dash. */
export const shortName = (l: CatalogItem) => l.name.split(' — ')[0]

/** A first draft of the option description, built only from what is on the estimate. */
export function blurbFromItems(e: Estimate, option: string) {
  const { prev, added, removed } = changes(e, option)
  const list = (a: Line[]) => {
    const n = a.map(shortName)
    return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`
  }
  if (!prev) return added.length ? `Includes ${list(added)}.` : ''
  if (!added.length) return `The same items as ${prev.name}.`
  if (removed.length && totals(e, option).total <= totals(e, prev.id).total) return `Includes ${list(e.lines.filter((l) => l.tiers.includes(option)))}.`
  return removed.length ? `Upgrades ${prev.name} with ${list(added)}.` : `Everything in ${prev.name}, plus ${list(added)}.`
}

export function optionsLabel(e: Estimate, ids: string[]) {
  const names = e.options.filter((o) => ids.includes(o.id)).map((o) => o.name)
  if (!names.length) return 'Not in any option'
  return names.length === e.options.length && names.length > 1 ? 'All options' : names.join(', ')
}

export type Issue = { key: string; blocking: boolean; text: string; lines: string[]; option?: string }
/** What stops an estimate from being sent, and what is only worth a second look. */
export function issues(e: Estimate): Issue[] {
  const out: Issue[] = []
  const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? 'item ' + one : 'items ' + many}`
  const add = (key: string, blocking: boolean, ls: Line[], one: string, many: string) =>
    ls.length && out.push({ key, blocking, text: n(ls.length, one, many), lines: ls.map((l) => l.id) })
  for (const o of e.options)
    if (!e.lines.some((l) => l.tiers.includes(o.id))) out.push({ key: 'empty-' + o.id, blocking: true, text: `${o.name} has no items`, lines: [], option: o.id })
  add('option', true, e.lines.filter((l) => !l.tiers.length), 'isn’t in any option', 'aren’t in any option')
  add('price', true, e.lines.filter((l) => !l.price), 'has no price', 'have no price')
  add('measure', true, e.lines.filter(lacksMeasure), 'has no measurement', 'have no measurement')
  add('cost', false, e.lines.filter((l) => !l.cost && l.tiers.length), 'has no cost', 'have no cost')
  add('labor', false, e.lines.filter((l) => lacksLabor(l) && l.tiers.length), 'has no labor', 'have no labor')
  return out
}

/** Lines that still have a problem. With a key, only that kind of problem counts. */
export const unsolvedLines = (e: Estimate, key?: string) => new Set(issues(e).filter((i) => !key || i.key === key).flatMap((i) => i.lines))

export const lineMargin = (l: CatalogItem) => (l.price ? ((l.price - l.cost) / l.price) * 100 : 0)
export const money = (n: number, cents = false) =>
  (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
/** Shows cents only when there are any. */
export const cash = (n: number) => money(n, Math.round(n * 100) % 100 !== 0)
export const stamp = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

const all = ['good', 'better', 'best']

/* The Better lines, prices and totals come from the original screenshot.
   The Good and Best systems and the duct sealing line are sample data chosen to
   match the totals shown there ($12,421.94 and $24,020.26). Photos are crops of that
   screenshot; their names, times and uploaders are sample data. */
export const INITIAL: Estimate = {
  discount: 300,
  extraDiscounts: [],
  recommended: 'better',
  expires: null,
  message: 'Amanda, thanks for having us out. Here are your options — each includes the permit, cleanup and our workmanship guarantee.',
  options: [
    { id: 'good', name: 'Good', blurb: 'Single-stage Carrier Comfort with an 80% furnace: reliable heating and cooling at the lowest price.' },
    { id: 'better', name: 'Better', blurb: 'Two-stage Carrier Performance with a 96% furnace: quieter, more even heat, lower gas bills. Most popular.' },
    { id: 'best', name: 'Best', blurb: 'Variable-speed Carrier Infinity with a 98% furnace: the quietest system, with sealed ducts.' },
  ],
  tags: [],
  photos: [
    { id: 'p1', name: 'Generator and side yard', src: p1, by: 'Megan Ostler', at: 'Dec 7, 10:12 AM' },
    { id: 'p2', name: 'Attic access', src: p2, by: 'Dale Hendricks', at: 'Dec 7, 10:31 AM' },
    { id: 'p3', name: 'Outdoor condenser', src: p3, by: 'Megan Ostler', at: 'Dec 7, 10:40 AM' },
  ],
  activity: [
    { id: 'a1', what: 'Edited the estimate', by: 'Dale Hendricks', at: 'Dec 17, 4:05 PM' },
    { id: 'a2', what: 'Job #17067 created', by: 'Dale Hendricks', at: 'Dec 5, 11:15 PM' },
  ],
  lines: [
    { id: 'sys-good', name: 'Carrier Comfort 14 SEER2 AC + 80% Furnace — 3 Ton', desc: 'Single-stage comfort, 10-year parts and 1-year labor.', price: 10950, cost: 5296.3, labor: 10, taxable: true, category: 'HVAC system', qty: 1, tiers: ['good'] },
    { id: 'sys-better', name: 'Carrier Performance 16 SEER2 AC + 96% Two-Stage Furnace — 3 Ton', desc: 'Two-stage comfort, quieter operation, 10-year parts and 2-year labor.', price: 13950, cost: 6692.6, labor: 12, taxable: true, category: 'HVAC system', qty: 1, tiers: ['better'] },
    { id: 'sys-best', name: 'Carrier Infinity 20 SEER2 AC + 98% Variable Furnace — 3 Ton', desc: 'Variable-speed comfort, 10-year parts and labor.', price: 19640, cost: 10136.6, labor: 14, taxable: true, category: 'HVAC system', qty: 1, tiers: ['best'] },
    { id: 'uv', name: 'UV Air Purifier Installation', desc: 'Germicidal UV lamp in the air handler keeps mold and bacteria off the coil.', price: 649, cost: 188.7, labor: 1, qty: 1, tiers: all },
    { id: 'surge', name: 'Surge Protector (condenser)', desc: '', price: 349, cost: 55, labor: null, qty: 1, tiers: all },
    { id: 'thermo', name: 'Install Smart Thermostat (ecobee Premium)', desc: 'ecobee Premium with room sensor, installed and configured.', price: 549, cost: 302.7, labor: 1, qty: 1, tiers: ['better', 'best'] },
    { id: 'filter', name: '5" Media Filter Cabinet', desc: '', price: 495, cost: 165, labor: null, qty: 1, tiers: ['better', 'best'] },
    { id: 'ducts', name: 'Duct Sealing and Airflow Balance', desc: 'Seal accessible ducts and balance airflow room by room.', price: 1233, cost: 480, labor: 4, qty: 1, tiers: ['best'] },
  ],
}

export const PRICE_BOOK: CatalogItem[] = [
  { id: 'pump', name: 'Condensate Pump', desc: 'Pump, tubing and safety switch.', price: 289, cost: 96, labor: 1 },
  { id: 'humid', name: 'Whole-Home Humidifier', desc: 'Bypass humidifier with automatic control.', price: 895, cost: 372, labor: 2.5 },
  { id: 'co', name: 'Carbon Monoxide Detector', desc: 'Hardwired with battery backup.', price: 129, cost: 42, labor: 0.5 },
  { id: 'pad', name: 'Condenser Pad Replacement', desc: 'Level composite pad, set and secured.', price: 175, cost: 61, labor: 0.5 },
  { id: 'lineset', name: 'Refrigerant Line Set, up to 30 ft', desc: 'New insulated copper line set.', price: 785, cost: 318, labor: 3 },
  { id: 'wire', name: 'Thermostat Wire Run', desc: 'New 8-conductor wire to the air handler.', price: 195, cost: 68, labor: 1 },
  { id: 'attic', name: 'Attic Insulation Top-Up', desc: 'Blown-in insulation to R-49.', price: 1480, cost: 690, labor: 6, category: 'Attic insulation' },
  { id: 'wrap', name: 'Duct Insulation Wrap', desc: 'R-8 foil-faced wrap on exposed ducts.', price: 4.5, cost: 1.6, labor: null, unit: 'sq ft' },
  { id: 'blown', name: 'Blown-In Attic Insulation, R-49', desc: 'Priced by attic floor area.', price: 2.35, cost: 1.05, labor: null, unit: 'sq ft', category: 'Attic insulation' },
  { id: 'flex', name: 'Flexible Duct Run', desc: 'New insulated flex duct, hung and sealed.', price: 18, cost: 7.25, labor: null, unit: 'lin ft' },
  { id: 'cover', name: 'Line Set Cover', desc: 'UV-rated channel over the exposed line set.', price: 14, cost: 4.8, labor: null, unit: 'lin ft' },
  { id: 'drain', name: 'Drain Pan with Float Switch', desc: 'Secondary pan with shutoff.', price: 245, cost: 82, labor: 1 },
]
