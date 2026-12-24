import { Star } from 'lucide-react'
import { cash, comparison, isMeasured, money, totals, unitOf, type Option } from './estimate'
import { PhotoGrid } from './Extras'
import { NewBadge } from './Summary'
import { cx } from './ui'
import type { Store } from './store'

/** What the homeowner gets. No costs, margins, labor or notes: those stay in the builder. */
export function Preview({ store }: { store: Store }) {
  const e = store.estimate
  const expires = e.expires ? new Date(`${e.expires}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : null
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-canvas">
      <p className="bg-focus-col px-4 py-2 text-center text-[13px] font-medium text-brand-text">This is what Amanda sees. Your costs, margins and notes stay hidden.</p>
      <article className="@container mx-auto max-w-[1080px] space-y-8 px-4 py-6">
        <header>
          <h2 className="text-2xl font-semibold leading-tight">Heating &amp; Cooling System Replacement</h2>
          <p className="mt-1 text-muted">For Amanda Jorgensen · 522 W 2600 S, Taylorsville</p>
          {/* Written in our own editor, which only takes plain text and basic formatting. */}
          <div data-rich className="mt-4 max-w-[68ch] text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: e.message }} />
        </header>
        <section aria-label="Your options" className={cx('grid gap-4', e.options.length > 1 && '@2xl:grid-cols-2', e.options.length === 3 && '@4xl:grid-cols-3', e.options.length === 4 && '@5xl:grid-cols-4')}>
          {e.options.map((o) => <OptionCard key={o.id} store={store} option={o} />)}
        </section>
        {e.photos.length > 0 && <section><h3 className="mb-3 text-lg font-semibold">Photos from our visit</h3><PhotoGrid photos={e.photos} /></section>}
        <footer className="border-t border-line pt-4 leading-relaxed text-muted">
          <p className="max-w-[70ch]">{expires ? `Prices valid until ${expires}.` : 'Prices valid 30 days.'} System installations include permit, haul-away of the old equipment and a workmanship guarantee of 2 years. Financing available with approved credit.</p>
          <p className="mt-2">Your contact: Megan Ostler</p>
        </footer>
      </article>
    </div>
  )
}

function OptionCard({ store, option: o }: { store: Store; option: Option }) {
  const e = store.estimate
  const t = totals(e, o.id), c = comparison(e, o.id)
  const rec = e.options.length > 1 && e.recommended === o.id
  const fresh = new Set(c ? [...c.adds, ...c.swaps.map((s) => s.to)].map((l) => l.id) : [])
  const extra = e.extraDiscounts.filter((d) => d.amount && d.name.trim()).map((d) => d.name.trim())
  const row = 'flex justify-between gap-3'
  return (
    <article className={cx('flex flex-col rounded-xl border bg-surface p-4', rec ? 'border-brand-text ring-1 ring-brand-text' : 'border-line')}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-lg font-semibold">{o.name}</h3>
        {rec && <span className="flex shrink-0 items-center gap-1 rounded-md bg-focus-col px-2 py-1 text-[13px] font-medium text-brand-text"><Star size={13} fill="currentColor" aria-hidden />Recommended</span>}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{money(t.total, true)}</p>
      <p className="tabular-nums text-muted">or {money(t.monthly, true)}/mo with financing</p>
      {c && <p className="mt-1 font-medium tabular-nums">{c.price ? `${money(Math.abs(c.price))} ${c.price > 0 ? 'more' : 'less'} than ${c.prev.name}` : `Same price as ${c.prev.name}`}</p>}
      {o.blurb && <p className="mt-3 leading-relaxed">{o.blurb}</p>}
      <h4 className="mt-4 font-semibold">What’s included</h4>
      <ul className="mt-1 flex-1 divide-y divide-line">
        {e.lines.filter((l) => l.tiers.includes(o.id)).map((l) => (
          <li key={l.id} className="py-2">
            <p className="font-medium leading-snug">{l.name}{(isMeasured(l) ? l.qty > 0 : l.qty > 1) && <span className="font-normal text-muted"> · {l.qty.toLocaleString('en-US')} {isMeasured(l) || unitOf(l) !== 'each' ? unitOf(l) : ''}</span>}</p>
            {c && fresh.has(l.id) && <p className="mt-0.5 text-[13px]"><NewBadge>{`Not in ${c.prev.name}`}</NewBadge></p>}
            {l.desc && <p className="mt-0.5 text-[13px] leading-snug text-muted">{l.desc}</p>}
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-line pt-3 text-[13px] tabular-nums">
        <div className={row}><dt className="text-muted">Subtotal</dt><dd>{cash(t.subtotal)}</dd></div>
        {t.discount > 0 && <div className={row}><dt className="text-muted">Discount{extra.length > 0 && `, including ${extra.join(', ')}`}</dt><dd className="shrink-0">{cash(-t.discount)}</dd></div>}
        <div className={row}><dt className="text-muted">Tax</dt><dd>{money(t.tax, true)}</dd></div>
        <div className={cx(row, 'font-semibold')}><dt>Total</dt><dd>{money(t.total, true)}</dd></div>
      </dl>
    </article>
  )
}
