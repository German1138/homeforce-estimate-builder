import { Check, Star } from 'lucide-react'
import { cash, comparison, isMeasured, issues, money, sameCategory, shortName, totals, unitOf, type Estimate, type Line, type Option } from './estimate'
import { PhotoGrid } from './Extras'
import { Button, cx } from './ui'
import type { Store } from './store'

/** What the homeowner gets. No costs, margins, labor or notes: those stay in the builder. */
export function Preview({ store }: { store: Store }) {
  const e = store.estimate
  const expires = e.expires ? new Date(`${e.expires}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : null
  const missing = issues(e).filter((i) => i.blocking)
  const chosen = e.options.length > 1 ? e.options.find((o) => o.id === store.chosen) : undefined
  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto bg-canvas">
      {missing.length > 0 && <p className="flex flex-wrap items-center justify-center gap-x-3 bg-error-bg px-4 py-1 text-[13px] font-medium text-error">Not ready yet: {missing.map((i) => i.text).join(', ')}.
        <button type="button" onClick={() => { store.setMode('edit'); store.review(missing[0].lines, missing[0].key) }} className="min-h-9 underline underline-offset-4">Fix it</button></p>}
      <p className="bg-focus-col px-4 py-2 text-center text-[13px] font-medium text-brand-text">This is what Amanda sees. Your costs, margins and notes stay hidden.{e.options.length > 1 && ' You can try choosing an option.'}</p>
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
        <Compare store={store} />
        {e.photos.length > 0 && <section><h3 className="mb-3 text-lg font-semibold">Photos from our visit</h3><PhotoGrid photos={e.photos} /></section>}
        <footer className="border-t border-line pt-4 leading-relaxed text-muted">
          <p className="max-w-[70ch]">{expires ? `Prices valid until ${expires}.` : 'Prices valid 30 days.'} System installations include permit, haul-away of the old equipment and a workmanship guarantee of 2 years. Financing available with approved credit.</p>
          <p className="mt-2">Your contact: Megan Ostler</p>
        </footer>
      </article>
      <div role="status" className="sticky bottom-0 z-20">
        {chosen && <p className="flex flex-wrap items-baseline justify-center gap-x-2 border-t border-line bg-raised px-4 py-3 text-base"><span>You chose <b className="font-semibold">{chosen.name}</b></span><span className="font-semibold tabular-nums">{money(totals(e, chosen.id).total, true)}</span></p>}
      </div>
    </div>
  )
}

function OptionCard({ store, option: o }: { store: Store; option: Option }) {
  const e = store.estimate
  const t = totals(e, o.id), c = comparison(e, o.id)
  const single = e.options.length === 1, on = store.chosen === o.id
  return (
    <article className={cx('flex flex-col rounded-xl border bg-surface p-4 transition-colors duration-150', on ? 'border-brand-text ring-2 ring-brand-text' : 'border-line')}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-lg font-semibold">{o.name}</h3>
        {!single && e.recommended === o.id && <span className="flex shrink-0 items-center gap-1 rounded-md bg-focus-col px-2 py-1 text-[13px] font-medium text-brand-text"><Star size={13} fill="currentColor" aria-hidden />Recommended</span>}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{money(t.total, true)}</p>
      <p className="tabular-nums text-muted">or {money(t.monthly, true)}/mo with financing</p>
      {c && <p className="mt-1 font-medium tabular-nums">{c.price ? `${money(Math.abs(c.price))} ${c.price > 0 ? 'more' : 'less'} than ${c.prev.name}` : `Same price as ${c.prev.name}`}</p>}
      <p className="mt-3 flex-1 leading-relaxed">{o.blurb}</p>
      {!single && <Button primary={on} aria-pressed={on} onClick={() => store.setChosen(on ? null : o.id)} className="mt-4 h-11 w-full">{on && <Check size={17} strokeWidth={3} aria-hidden />}{on ? `${o.name} selected` : `Choose ${o.name}`}</Button>}
    </article>
  )
}

type CompareRow = { key: string; name: string; desc: string; cells: (string | boolean)[] }
const amount = (l: Line) => (l.qty > 0 && (isMeasured(l) || l.qty > 1) ? ` · ${l.qty.toLocaleString('en-US')}${unitOf(l) === 'each' ? '' : ` ${unitOf(l)}${isMeasured(l) ? '' : 's'}`}` : '')
/** One row per item. Items of one category share a row under its name, so alternatives read as one choice.
    Only when every option has one: a missing or misspelled category must never look like a missing item. */
function compareRows(e: Estimate): CompareRow[] {
  const used = e.lines.filter((l) => l.tiers.length)
  const rows: CompareRow[] = []
  for (const l of used) {
    const kin = used.filter((x) => sameCategory(x, l))
    if (kin.length > 1 && e.options.every((o) => kin.some((x) => x.tiers.includes(o.id)))) {
      if (kin[0] === l) rows.push({ key: l.id, name: l.category!.trim(), desc: '', cells: e.options.map((o) => kin.filter((x) => x.tiers.includes(o.id)).map((x) => shortName(x) + amount(x)).join(' and ')) })
      continue
    }
    rows.push({ key: l.id, name: l.name + amount(l), desc: l.desc, cells: e.options.map((o) => l.tiers.includes(o.id)) })
  }
  return rows
}

/** What sets the options apart comes first. What they share goes last. */
function Compare({ store }: { store: Store }) {
  const e = store.estimate, n = e.options.length
  const rows = compareRows(e), sums = e.options.map((o) => totals(e, o.id))
  const same = (r: CompareRow) => r.cells.every((c) => c && c === r.cells[0])
  const extra = e.extraDiscounts.filter((d) => d.amount && d.name.trim()).map((d) => d.name.trim())
  const groups = n > 1 ? [{ title: 'What’s different', rows: rows.filter((r) => !same(r)) }, { title: 'In every option', rows: rows.filter(same) }] : [{ title: '', rows }]
  const money2 = [
    ...(sums.some((s) => s.discount) ? [{ key: 'discount', name: extra.length ? `Discount, including ${extra.join(', ')}` : 'Discount', cells: sums.map((s) => cash(-s.discount)) }] : []),
    { key: 'tax', name: 'Tax', cells: sums.map((s) => money(s.tax, true)) },
    { key: 'total', name: 'Total', cells: sums.map((s) => money(s.total, true)) },
  ]
  const tint = (i: number) => e.options[i].id === store.chosen && 'bg-focus-col'
  const line = (r: { key: string; name: string; desc?: string; cells: (string | boolean)[] }, strong?: boolean) => {
    const label = <><span className={cx('block leading-snug', strong ? 'font-semibold' : 'font-medium')}>{r.name}</span>{r.desc && <span className="block text-[13px] font-normal leading-snug text-muted">{r.desc}</span>}</>
    return (
      <tbody key={r.key} className="border-b border-line last:border-0">
        {/* Narrow screens get the name on its own line, so every option still fits side by side. */}
        <tr className="@2xl:hidden"><th scope="rowgroup" colSpan={n} className="px-3 pt-3 text-left">{label}</th></tr>
        <tr>
          <th scope="row" className="hidden px-4 py-3 text-left align-middle @2xl:table-cell">{label}</th>
          {r.cells.map((c, i) => (
            <td key={e.options[i].id} className={cx('px-2 py-2.5 text-center text-[13px] leading-snug tabular-nums', strong && 'font-semibold', tint(i))}>
              {c === true ? <><Check size={19} strokeWidth={2.75} className="mx-auto text-good" aria-hidden /><span className="sr-only">Included</span></> : c || <><span aria-hidden className="text-line-strong">–</span><span className="sr-only">Not included</span></>}
            </td>
          ))}
        </tr>
      </tbody>
    )
  }
  return (
    <section>
      <h3 className="mb-3 text-lg font-semibold">{n > 1 ? 'Compare the options' : 'What’s included'}</h3>
      <table className="w-full table-fixed border-separate border-spacing-0 rounded-xl border border-line bg-surface [&_tbody:not(:last-child)>tr:last-child>*]:border-b [&_tbody>tr>*]:border-line">
        {n > 1 && <thead>
          <tr>
            <th className="sticky top-0 z-10 hidden w-[34%] rounded-tl-xl border-b border-line bg-surface @2xl:table-cell"><span className="sr-only">Item</span></th>
            {e.options.map((o, i) => (
              <th key={o.id} scope="col" className={cx('sticky top-0 z-10 border-b border-line px-1 py-2.5 text-center', tint(i) || 'bg-surface')}>
                <span className="flex items-center justify-center gap-1 font-semibold">{o.id === store.chosen && <Check size={14} strokeWidth={3} className="shrink-0 text-brand-text" aria-label="Selected" />}<span className="truncate">{o.name}</span></span>
                <span className="block text-[13px] font-normal tabular-nums text-muted">{money(sums[i].total)}</span>
              </th>
            ))}
          </tr>
        </thead>}
        {groups.filter((g) => g.rows.length).map((g) => [
          g.title && <tbody key={g.title}><tr><th scope="rowgroup" colSpan={n} className="bg-sunken px-3 py-2 text-left text-[13px] font-semibold text-muted @2xl:hidden">{g.title}</th><th scope="rowgroup" colSpan={n + 1} className="hidden bg-sunken px-4 py-2 text-left text-[13px] font-semibold text-muted @2xl:table-cell">{g.title}</th></tr></tbody>,
          ...g.rows.map((r) => line(r)),
        ])}
        {money2.map((r) => line(r, r.key === 'total'))}
      </table>
    </section>
  )
}
