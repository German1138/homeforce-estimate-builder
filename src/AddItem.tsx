import { useEffect, useRef, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { cash, isMeasured, PRICE_BOOK, unitOf, type CatalogItem } from './estimate'
import { cx, OptionPicker, Segmented } from './ui'
import type { Store } from './store'

type Kind = 'standard' | 'measured'
const KINDS: { id: Kind; name: string }[] = [{ id: 'standard', name: 'Standard' }, { id: 'measured', name: 'Measured' }]

function useResults(q: string, kind: Kind, store: Store) {
  const s = q.trim().toLowerCase()
  const used = new Set(store.estimate.lines.map((l) => l.id))
  const found = PRICE_BOOK.filter((p) => !used.has(p.id) && isMeasured(p) === (kind === 'measured') && (p.name + ' ' + p.desc).toLowerCase().includes(s))
  const custom: CatalogItem[] = s && !found.some((f) => f.name.toLowerCase() === s)
    ? [{ id: 'custom-' + s, name: q.trim(), desc: '', price: 0, cost: 0, labor: null, unit: kind === 'measured' ? 'sq ft' : 'each' }] : []
  return [...found.slice(0, 6), ...custom.filter((c) => !used.has(c.id))]
}

function Result({ item, active, big, onPick, id }: { item: CatalogItem; active?: boolean; big?: boolean; onPick: () => void; id?: string }) {
  const custom = item.id.startsWith('custom-')
  return (
    <button id={id} type="button" role={big ? undefined : 'option'} aria-selected={big ? undefined : active} tabIndex={big ? 0 : -1}
      onMouseDown={(e) => e.preventDefault()} onClick={onPick}
      className={cx('flex w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-sunken', big ? 'min-h-16 py-2 text-base' : 'min-h-12 py-1.5', active && 'bg-sunken')}>
      <Plus size={18} className="shrink-0 text-brand-text" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{custom ? `Add “${item.name}” as a custom ${isMeasured(item) ? 'measured line' : 'line'}` : item.name}</span>
        <span className="block truncate text-[13px] text-muted">{custom ? (isMeasured(item) ? 'Next, set its size, price and cost' : 'Next, set its price and cost') : item.desc}</span>
      </span>
      {!custom && <span className="shrink-0 tabular-nums">{cash(item.price)}{isMeasured(item) && <span className="text-muted"> / {unitOf(item)}</span>}</span>}
    </button>
  )
}

/** Desktop: search, arrow keys and Enter. The target options stay set between adds. */
export function AddBar({ store }: { store: Store }) {
  const [q, setQ] = useState('')
  const [error, setError] = useState(false)
  const { target } = store
  const options = store.estimate.options
  const missing = error && !target.length
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<Kind>('standard')
  const results = useResults(q, kind, store)

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea')) { e.preventDefault(); input.current?.focus() }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])

  const pick = (item?: CatalogItem) => {
    if (!item) return
    if (!target.length) { setError(true); return }
    store.addLine(item, target)
    setError(false)
    setQ(''); setI(0); setOpen(false)
  }
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-4">
        <Segmented label="Kind of item" options={KINDS} value={kind} onChange={(k) => { setKind(k); setI(0); input.current?.focus() }} />
        {options.length > 1 && (
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted">Add to</span>
            <OptionPicker label="Options to add to" options={options} value={target} onChange={store.setAddTo} invalid={missing} />
          </div>
        )}
      </div>
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-3 top-3 text-muted" aria-hidden />
        <input ref={input} value={q} role="combobox" aria-expanded={open} aria-controls="price-book" aria-label="Add an item from the price book"
          aria-activedescendant={open && results[i] ? 'pb-' + i : undefined}
          placeholder={kind === 'measured' ? 'Add an item priced by size' : 'Add an item from the price book'}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
          onChange={(e) => { setQ(e.target.value); setI(0); setOpen(true) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setI((n) => Math.min(n + 1, results.length - 1)) }
            if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(n - 1, 0)) }
            if (e.key === 'Enter' && open) pick(results[i])
            if (e.key === 'Escape') setOpen(false)
          }}
          className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-10 text-[15px] placeholder:text-muted" />
        <kbd className="pointer-events-none absolute right-3 top-2.5 rounded border border-line px-1.5 py-0.5 font-sans text-xs text-muted">/</kbd>
        {open && (
          <div id="price-book" role="listbox" aria-label="Price book" className="absolute inset-x-0 top-12 z-30 rounded-xl border border-line bg-raised p-1.5 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.28)]">
            {results.map((r, n) => <Result key={r.id} id={'pb-' + n} item={r} active={n === i} onPick={() => pick(r)} />)}
            {!results.length && <p className="p-3 text-muted">Everything in this sample price book is already on the estimate. Type a name to add a custom line.</p>}
          </div>
        )}
      </div>
      {missing && <p role="alert" className="mt-2 text-right font-medium text-error">Choose at least one option to add this item.</p>}
    </div>
  )
}

/** Phone: options first, then one tap per item. */
export function AddSheetBody({ store, onDone }: { store: Store; onDone: (id: string) => void }) {
  const [q, setQ] = useState('')
  const [error, setError] = useState(false)
  const { target } = store
  const options = store.estimate.options
  const missing = error && !target.length
  const [kind, setKind] = useState<Kind>('standard')
  const results = useResults(q, kind, store)
  return (
    <>
      {options.length > 1 && <>
        <p className="mb-2 text-sm text-muted">Add to</p>
        <OptionPicker big label="Options to add to" options={options} value={target} onChange={store.setAddTo} invalid={missing} />
        {missing && <p role="alert" className="mt-2 text-[15px] font-medium text-error">Choose at least one option to add this item.</p>}
      </>}
      <div className="mt-4"><Segmented big label="Kind of item" options={KINDS} value={kind} onChange={setKind} /></div>
      <div className="relative mt-3">
        <Search size={20} className="pointer-events-none absolute left-3 top-3.5 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the price book" placeholder="Search the price book"
          className="h-12 w-full rounded-lg border border-line-strong bg-surface pl-11 pr-3 text-base placeholder:text-muted" />
      </div>
      <div className="-mx-3 mt-2">
        {results.map((r) => <Result key={r.id} big item={r} onPick={() => { if (!target.length) { setError(true); return } store.addLine(r, target); onDone(r.id) }} />)}
      </div>
    </>
  )
}
