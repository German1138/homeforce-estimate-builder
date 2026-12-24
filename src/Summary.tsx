import { useEffect, useState } from 'react'
import { AlertCircle, ArrowLeft, ArrowLeftRight, ArrowRight, Check, Copy, Landmark, Minus, Plus, Sparkles, Star, Trash2, X } from 'lucide-react'
import { blurbFromItems, comparison, issues, LIMITS, money, shortName, totals, type Line } from './estimate'
import { cx, Money, NumberField } from './ui'
import type { Store } from './store'

const link = 'min-h-9 shrink-0 rounded-md px-2 font-medium text-brand-text hover:bg-sunken max-md:min-h-11'

export function Breakdown({ store, costs, big }: { store: Store; costs: boolean; big?: boolean }) {
  const { estimate: e, option } = store
  const t = totals(e, option.id)
  const row = 'flex items-center justify-between gap-3'
  return (
    <dl className={cx('space-y-2 tabular-nums', big && 'text-base')}>
      <div className={row}><dt className="text-muted">Subtotal</dt><dd><Money value={t.subtotal} cents={t.subtotal % 1 !== 0} /></dd></div>
      <div className={row}>
        <dt className="text-muted">{e.options.length > 1 ? 'Discount, each option' : 'Discount'}</dt>
        <dd><NumberField label="Discount" prefix="−$" max={LIMITS.discount} value={e.discount} onChange={(discount) => store.patch({ discount })} className={big ? 'h-11 w-28' : 'h-9 w-24'} /></dd>
      </div>
      {e.extraDiscounts.map((d) => (
        <div key={d.id} className="flex items-center gap-1.5">
          <dt className="min-w-0 flex-1"><input aria-label="Discount name" autoFocus={!big} value={d.name} maxLength={40} placeholder="Discount name" onChange={(ev) => store.updateDiscount(d.id, { name: ev.target.value })}
            className={cx('w-full rounded-lg border border-line bg-surface px-2 placeholder:text-muted hover:border-line-strong', big ? 'h-11' : 'h-9')} /></dt>
          <dd className="flex shrink-0 items-center">
            <button type="button" aria-label={`Remove ${d.name || 'discount'}`} onClick={() => store.removeDiscount(d.id)} className={cx('grid place-items-center rounded-lg text-muted hover:bg-error-bg hover:text-error', big ? 'size-11' : 'h-9 w-7')}><X size={15} aria-hidden /></button>
            <NumberField label={`Amount of ${d.name || 'discount'}`} prefix="−$" max={LIMITS.discount} value={d.amount} onChange={(amount) => store.updateDiscount(d.id, { amount })} className={big ? 'h-11 w-28' : 'h-9 w-24'} />
          </dd>
        </div>
      ))}
      <div><dt className="sr-only">More discounts</dt><dd><button type="button" onClick={store.addDiscount} className={cx(link, '-ml-2 flex items-center gap-1')}><Plus size={15} aria-hidden />Add discount</button></dd></div>
      <div className={row}><dt className="text-muted">Tax, 7.25% of {money(t.taxable)}</dt><dd><Money value={t.tax} cents /></dd></div>
      <div className={cx(row, 'border-t border-line pt-3 font-semibold', big ? 'text-xl' : 'text-lg')}>
        <dt className="truncate">{option.name} total</dt><dd><Money value={t.total} cents /></dd>
      </div>
      <div className={row}><dt className="text-muted">Financing from</dt><dd><Money value={t.monthly} cents />/mo</dd></div>
      <div><dt className="sr-only">Financing</dt><dd><button type="button" onClick={() => store.outOfScope('Pay over time')} className={cx(link, '-ml-2 flex items-center gap-1.5')}><Landmark size={15} aria-hidden />Pay over time</button></dd></div>
      {costs && <>
        <div className={row}><dt className="text-muted">Profit</dt><dd><Money value={t.profit} /> · {t.margin.toFixed(1)}%</dd></div>
        <div className={row}><dt className="text-muted">Labor</dt><dd>{t.hours} h</dd></div>
      </>}
    </dl>
  )
}

/** What sets this option apart from the one before it, by name. */
export function OptionDiff({ store, className }: { store: Store; className?: string }) {
  const c = comparison(store.estimate, store.option.id)
  if (!c) return null
  const names = (a: Line[]) => a.map(shortName).join(', ')
  const rows = [
    ...c.swaps.map((s) => ({ key: s.to.id, label: 'Replaces', icon: ArrowLeftRight, tone: 'bg-focus-col text-brand-text', text: <>{shortName(s.from)} <span className="text-muted">with</span> {shortName(s.to)}</> })),
    c.adds.length > 0 && { key: 'adds', label: 'Adds', icon: Plus, tone: 'bg-good-bg text-good', text: names(c.adds) },
    c.removes.length > 0 && { key: 'removes', label: 'Removes', icon: Minus, tone: 'bg-error-bg text-error', text: names(c.removes) },
  ].filter((r) => r !== false)
  return (
    <section aria-label={`${store.option.name} compared with ${c.prev.name}`} className={className}>
      <p className="font-semibold tabular-nums">{c.price ? `${money(Math.abs(c.price))} ${c.price > 0 ? 'more' : 'less'} than ${c.prev.name}` : `Same price as ${c.prev.name}`}</p>
      {rows.length ? (
        <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13px] leading-snug">
          {rows.map((r) => <div key={r.key} className="contents"><dt className={cx('flex h-6 items-center gap-1 self-start rounded-md px-1.5 font-semibold', r.tone)}><r.icon size={13} strokeWidth={2.5} aria-hidden />{r.label}</dt><dd className="break-words pt-[3px] text-ink">{r.text}</dd></div>)}
        </dl>
      ) : <p className="mt-1 text-[13px] text-muted">Same items</p>}
    </section>
  )
}

/** Marks an item the option before doesn't have. */
export const NewBadge = ({ children }: { children: string }) => <><span className="mr-0.5 inline-block rounded bg-good-bg px-1.5 font-medium text-good">{children}</span>{' '}</>

/** Name, description and actions for the option being edited. */
export function OptionEditor({ store }: { store: Store }) {
  const { estimate: e, option: o } = store
  const single = e.options.length === 1
  /** The option whose description was just written, for long enough to notice it. */
  const [written, setWritten] = useState<{ id: string; k: number } | null>(null)
  useEffect(() => {
    if (!written) return
    const t = setTimeout(() => setWritten(null), 1800)
    return () => clearTimeout(t)
  }, [written])
  const fresh = written?.id === o.id
  const describe = () => {
    const old = o.blurb, blurb = blurbFromItems(e, o.id)
    if (!blurb) return store.say(`Add items to ${o.name} first`)
    if (blurb === old) return store.say('The description already matches the items')
    store.updateOption(o.id, { blurb })
    setWritten({ id: o.id, k: Date.now() })
    store.say(`New description for ${o.name}, based on its items`, (x) => ({ ...x, options: x.options.map((y) => (y.id === o.id ? { ...y, blurb: old } : y)) }))
  }
  const rec = e.recommended === o.id
  const at = e.options.findIndex((x) => x.id === o.id)
  const act = 'flex min-h-9 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted hover:bg-sunken hover:text-ink max-md:min-h-11 max-md:text-sm'
  return (
    <div>
      <div className="flex items-center gap-2">
        <input aria-label="Option name" value={o.name} maxLength={24} onChange={(ev) => store.updateOption(o.id, { name: ev.target.value })}
          onBlur={() => !o.name.trim() && store.updateOption(o.id, { name: 'Option' })}
          className="-ml-2 h-9 w-full min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-base font-semibold hover:border-line-strong" />
        {!single && (
          <button type="button" aria-pressed={rec} onClick={() => store.patch({ recommended: rec ? null : o.id })}
            className={cx('flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium max-md:h-11', rec ? 'bg-focus-col text-brand-text' : 'text-muted hover:bg-sunken hover:text-ink')}>
            <Star size={15} fill={rec ? 'currentColor' : 'none'} aria-hidden />{rec ? 'Recommended' : 'Recommend'}
          </button>
        )}
      </div>
      <textarea key={fresh ? written.k : 'text'} aria-label={`${o.name} description`} rows={4} value={o.blurb} placeholder="Tell the homeowner what makes this option different"
        onChange={(ev) => store.updateOption(o.id, { blurb: ev.target.value })}
        className={cx('mt-1.5 w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 leading-relaxed placeholder:text-muted hover:border-line-strong max-md:text-base', fresh && 'rewritten')} />
      <div className="-mx-2 flex flex-wrap">
        <button type="button" className={cx(act, fresh && 'text-good hover:text-good')} onClick={describe}>{fresh ? <Check size={14} aria-hidden /> : <Sparkles size={14} aria-hidden />}{fresh ? 'Description updated' : o.blurb ? 'Auto-rewrite description' : 'Auto-write description'}</button>
        {!single && <>
          <button type="button" className={cx(act, 'disabled:opacity-40')} aria-label={`Move ${o.name} left`} title="Move left" disabled={at === 0} onClick={() => store.moveOption(o.id, -1)}><ArrowLeft size={16} aria-hidden /></button>
          <button type="button" className={cx(act, 'disabled:opacity-40')} aria-label={`Move ${o.name} right`} title="Move right" disabled={at === e.options.length - 1} onClick={() => store.moveOption(o.id, 1)}><ArrowRight size={16} aria-hidden /></button>
        </>}
        <button type="button" className={act} onClick={() => store.addOption(o.id)}><Copy size={14} aria-hidden />Duplicate</button>
        {!single && <button type="button" className={act} onClick={store.removeOption}><Trash2 size={14} aria-hidden />Delete</button>}
        {!single && <button type="button" className={act} onClick={store.keepOnly}>Keep only this option</button>}
      </div>
    </div>
  )
}

/** Turns the unexplained orange dots into things the contractor can act on. */
export function BeforeSend({ store, onReview, onSent }: { store: Store; onReview?: () => void; onSent?: () => void }) {
  const found = issues(store.estimate)
  const tried = store.triedToSend && found.length > 0
  const blocked = found.some((i) => i.blocking)
  if (!found.length) return <p className="font-medium text-good">Nothing missing. Ready to send.</p>
  return (
    <div className={cx(tried && 'rounded-lg p-3', tried && (blocked ? 'bg-error-bg' : 'bg-warn-bg'))}>
      <h2 className="font-semibold">{tried ? (blocked ? 'Fix this to send' : 'Check this before sending') : 'Before you send'}</h2>
      <ul className="mt-1">
        {found.map((i) => (
          <li key={i.key} className="flex min-h-10 items-center gap-2">
            <AlertCircle size={16} className={cx('shrink-0', i.blocking ? 'text-error' : 'text-warn')} aria-label={i.blocking ? 'Required' : 'Optional'} />
            <span className="flex-1">{i.text}</span>
            <button type="button" className={link} onClick={() => { if (i.option) store.setCurrent(i.option); store.review(i.lines, i.key); onReview?.() }}>Review</button>
          </li>
        ))}
      </ul>
      {tried && !blocked && <button type="button" onClick={() => store.send(true) && onSent?.()} className={cx(link, '-ml-2')}>Send anyway</button>}
    </div>
  )
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function Details({ store }: { store: Store }) {
  const e = store.estimate
  const [tag, setTag] = useState('')
  const addTag = () => {
    const t = tag.trim()
    if (t && !e.tags.includes(t)) store.patch({ tags: [...e.tags, t] })
    setTag('')
  }
  const field = 'rounded-lg border border-line bg-surface px-2 hover:border-line-strong max-md:text-base'
  return (
    <div>
      <h2 className="font-semibold">Details</h2>
      <div className="mt-2 space-y-3">
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="expires" className="text-muted">Expires</label>
            <input id="expires" type="date" min={iso(new Date())} max="2099-12-31" value={e.expires ?? ''} onChange={(ev) => store.patch({ expires: ev.target.value || null })} className={cx(field, 'h-9 max-md:h-11')} />
          </div>
          {!e.expires && <p className="mt-1 text-right text-[13px] text-muted">Default: 30 days after sending</p>}
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="tag" className="text-muted">Tags</label>
            <span className="flex gap-1">
              <input id="tag" value={tag} maxLength={24} placeholder="Add a tag" onChange={(ev) => setTag(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && addTag()} className={cx(field, 'h-9 w-32 placeholder:text-muted max-md:h-11')} />
              <button type="button" aria-label="Add tag" onClick={addTag} className="grid size-9 place-items-center rounded-lg text-brand-text hover:bg-sunken max-md:size-11"><Plus size={17} aria-hidden /></button>
            </span>
          </div>
          {e.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {e.tags.map((t) => (
                <li key={t} className="flex items-center rounded-md bg-focus-col pl-2 text-[13px] font-medium text-brand-text">{t}
                  <button type="button" aria-label={`Remove tag ${t}`} onClick={() => store.patch({ tags: e.tags.filter((x) => x !== t) })} className="grid size-7 place-items-center max-md:size-10"><X size={13} aria-hidden /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex justify-between gap-3"><span className="text-muted">Sales rep</span><span>Megan Ostler</span></div>
        <div className="flex items-center justify-between gap-3"><span className="text-muted">Plan</span><button type="button" className={cx(link, '-mr-2')} onClick={() => store.outOfScope('Membership plans')}>Offer a plan</button></div>
      </div>
    </div>
  )
}
