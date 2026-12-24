import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Minus, Plus, Tag, X } from 'lucide-react'
import { areaOf, COUNTED, isArea, isMeasured, lacksMeasure, LIMITS, MEASURED, money, STAGE, STAGES, unitOf, withUnit, type Line, type Option, type Unit } from './estimate'

export const EASE = [0.16, 1, 0.3, 1] as const
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** Counts from the old amount to the new one, so a change is seen where it lands. */
export function Money({ value, cents }: { value: number; cents?: boolean }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => money(v, cents))
  useEffect(() => {
    if (reduce) { mv.set(value); return }
    const c = animate(mv, value, { duration: 0.5, ease: EASE, delay: 0.12 })
    return () => c.stop()
  }, [value, reduce])
  return <motion.span className="tabular-nums">{text}</motion.span>
}

/** Short-lived "+$289" beside a total that just changed. */
export function Delta({ value, fallback }: { value: number; fallback?: string }) {
  const prev = useRef(value)
  const [d, setD] = useState<{ n: number; k: number } | null>(null)
  useEffect(() => {
    const n = value - prev.current
    prev.current = value
    if (Math.abs(n) < 0.5) return
    setD({ n, k: Date.now() })
    const t = setTimeout(() => setD(null), 1900)
    return () => clearTimeout(t)
  }, [value])
  if (!d && fallback) return <span className="whitespace-nowrap text-xs text-muted">{fallback}</span>
  return (
    <AnimatePresence mode="popLayout">
      {d && (
        <motion.span key={d.k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE, delay: 0.12 }}
          className={cx('whitespace-nowrap text-xs font-semibold tabular-nums', d.n > 0 ? 'text-good' : 'text-warn')}>
          {d.n > 0 ? '+' : ''}{money(d.n)}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

export function Tick({ on, delay = 0 }: { on: boolean; delay?: number }) {
  return (
    <span className={cx('grid size-6 place-items-center rounded-md border transition-colors duration-150',
      on ? 'border-brand bg-brand text-brand-ink' : 'border-line-strong bg-surface text-transparent')}>
      <motion.span initial={{ scale: on ? 0.3 : 1 }} animate={{ scale: 1 }} transition={{ duration: 0.3, ease: EASE, delay }}>
        <Check size={16} strokeWidth={3} aria-hidden />
      </motion.span>
    </span>
  )
}

/** Which options an item goes to. The core control of the redesign. */
export function OptionPicker({ options, value, onChange, label, big, invalid }: { options: Option[]; value: string[]; onChange: (t: string[]) => void; label: string; big?: boolean; invalid?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cx('flex gap-1.5', big && 'w-full flex-wrap')}>
      {options.map((o) => {
        const on = value.includes(o.id)
        return (
          <button key={o.id} type="button" aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
            className={cx('flex min-w-0 items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors duration-150',
              big ? 'h-12 min-w-[30%] flex-1 px-2 text-base' : 'h-9 max-w-28 px-2.5 text-sm',
              on ? 'border-brand bg-brand text-brand-ink' : invalid ? 'border-error bg-surface text-error' : 'border-line-strong bg-surface text-ink hover:bg-sunken')}>
            {on && <Check size={15} strokeWidth={3} className="shrink-0" aria-hidden />}<span className="truncate">{o.name}</span>
          </button>
        )
      })}
    </div>
  )
}

/** An item's name. Left empty, it goes back to what it was. */
export function NameInput({ value, onChange, className }: { value: string; onChange: (name: string) => void; className: string }) {
  const before = useRef(value)
  return <input value={value} maxLength={80} onFocus={() => { before.current = value }} onChange={(e) => onChange(e.target.value)} onBlur={() => !value.trim() && onChange(before.current)} className={className} />
}

/** Items that share a category are alternatives: they get one row in the preview and read as a replacement.
    Pick one, type a new one or leave it empty. Nothing is saved until it is picked, confirmed or left. */
export function CategoryInput({ value = '', known, onChange, big }: { value?: string; known: string[]; onChange: (category: string) => void; big?: boolean }) {
  const id = useId()
  const box = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  /** What is being typed. null until something is. */
  const [draft, setDraft] = useState<string | null>(null)
  const [active, setActive] = useState(-1)
  const [place, setPlace] = useState<React.CSSProperties>({})
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const text = draft?.trim() ?? ''
  const found = known.filter((c) => c.toLowerCase().includes(text.toLowerCase()))
  const options = [
    ...found.map((c) => ({ key: c, to: c, label: c, icon: same(c, value) ? Check : Tag })),
    ...(text && !known.some((c) => same(c, text)) ? [{ key: '+', to: text, label: `Create “${text}”`, icon: Plus }] : []),
    ...(value && !text ? [{ key: '-', to: '', label: 'No category', icon: X }] : []),
  ]
  const show = () => { setOpen(true); setActive(-1) }
  const close = () => { setOpen(false); setDraft(null) }
  const save = (to: string) => { const next = known.find((c) => same(c, to)) ?? to.trim(); if (next !== value) onChange(next); close() }

  // Drawn over the page, because rows and sheets clip what they contain. Opens upwards when the keyboard or the edge is close.
  useLayoutEffect(() => {
    if (!open) return
    const fit = () => {
      if (!box.current) return
      const r = box.current.getBoundingClientRect(), vv = window.visualViewport
      const top = vv?.offsetTop ?? 0, bottom = top + (vv?.height ?? innerHeight)
      const below = bottom - r.bottom - 12, above = r.top - top - 12, up = below < 200 && above > below
      setPlace({ left: r.left, width: r.width, maxHeight: Math.min(264, up ? above : below), ...(up ? { bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4 }) })
    }
    fit()
    addEventListener('scroll', fit, true)
    addEventListener('resize', fit)
    window.visualViewport?.addEventListener('resize', fit)
    return () => { removeEventListener('scroll', fit, true); removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit) }
  }, [open])
  useEffect(() => { if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' }) }, [active])

  return (
    <span ref={box} className="relative mt-1 block">
      <input value={draft ?? value} role="combobox" aria-label="Category" aria-expanded={open} aria-controls={id} aria-autocomplete="list" autoComplete="off" maxLength={40} placeholder="No category"
        aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
        onFocus={(e) => { show(); e.target.select() }} onClick={() => !open && show()} onBlur={() => (draft === null ? close() : save(draft))}
        onChange={(e) => { setDraft(e.target.value); setOpen(true); setActive(e.target.value.trim() ? 0 : -1) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (open) setActive((n) => Math.min(n + 1, options.length - 1)); else show() }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((n) => Math.max(n - 1, 0)) }
          if (e.key === 'Enter' && open) { e.preventDefault(); save(options[active]?.to ?? draft ?? value) }
          if (e.key === 'Escape' && open) { e.stopPropagation(); close() }
        }}
        className={cx('w-full rounded-lg border border-line bg-surface pl-3 pr-9 text-ink placeholder:text-muted hover:border-line-strong', big ? 'h-12 text-base' : 'h-9 text-sm')} />
      <ChevronDown size={big ? 18 : 15} aria-hidden className={cx('pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-transform duration-150', open && 'rotate-180')} />
      {open && options.length > 0 && createPortal(
        <div id={id} role="listbox" aria-label="Categories" style={place} onMouseDown={(e) => e.preventDefault()}
          className="fixed z-50 overflow-y-auto rounded-xl border border-line bg-raised p-1.5 text-ink shadow-[0_12px_32px_-8px_rgb(0_0_0/0.28)]">
          {options.map((o, i) => (
            <button key={o.key} id={`${id}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={!!o.to && same(o.to, value)} onClick={() => save(o.to)}
              className={cx('flex w-full items-center gap-2.5 rounded-lg px-2.5 text-left font-medium hover:bg-sunken', big ? 'min-h-12 text-base' : 'min-h-9 text-sm', i === active && 'bg-sunken', !o.to && 'text-muted')}>
              <o.icon size={big ? 18 : 15} aria-hidden className={cx('shrink-0', o.icon === Tag || o.icon === X ? 'text-muted' : 'text-brand-text')} /><span className="min-w-0 break-words">{o.label}</span>
            </button>
          ))}
        </div>, document.body)}
    </span>
  )
}

/** Money and hours. Stops at max and says so, and keeps at most two decimals. */
export function NumberField({ id, value, onChange, label, prefix, max, className, invalid, placeholder = 'None' }: { id?: string; value: number | null; onChange: (n: number) => void; label: string; prefix?: string; max: number; className?: string; invalid?: boolean; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  return (
    <span className="relative block">
      <label className={cx('flex items-center rounded-lg border bg-surface px-2 focus-within:outline-2',
        over || invalid ? 'border-error focus-within:outline-error' : 'border-line hover:border-line-strong focus-within:border-brand-text focus-within:outline-brand-text', className)}>
        {prefix && <span className="shrink-0 whitespace-nowrap text-muted" aria-hidden>{prefix}</span>}
        <input id={id} aria-label={label} inputMode="decimal" className="w-full min-w-0 bg-transparent text-right tabular-nums outline-none placeholder:text-muted"
          value={draft ?? value?.toLocaleString('en-US', { minimumFractionDigits: prefix && value % 1 ? 2 : 0 }) ?? ''} placeholder={placeholder}
          onFocus={(e) => { setDraft(value === null ? '' : String(value)); const el = e.target; requestAnimationFrame(() => el.select()) }}
          onChange={(e) => {
            let s = e.target.value.replace(/[^0-9.]/g, '').replace(/^([^.]*\.[^.]{0,2}).*$/, '$1')
            const tooBig = parseFloat(s) > max
            if (tooBig) s = String(max)
            setOver(tooBig)
            setDraft(s)
            onChange(parseFloat(s) || 0)
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={() => { setDraft(null); setOver(false) }} />
      </label>
      {over && <span role="alert" className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded-md bg-error px-2 py-1 text-xs font-medium text-surface">Max {max.toLocaleString('en-US')}</span>}
    </span>
  )
}

export function Stepper({ value, onChange, label, big }: { value: number; onChange: (n: number) => void; label: string; big?: boolean }) {
  const b = cx('grid place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink disabled:opacity-40', big ? 'size-12' : 'h-9 w-6')
  return (
    <div role="group" aria-label={label} className="flex items-center justify-center">
      <button type="button" className={b} aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={big ? 20 : 14} aria-hidden /></button>
      <span className={cx('whitespace-nowrap text-center tabular-nums', big ? 'min-w-10 text-lg font-semibold' : 'min-w-6')}>{value}</span>
      <button type="button" className={b} aria-label="Increase quantity" disabled={value >= LIMITS.qty} onClick={() => onChange(value + 1)}><Plus size={big ? 20 : 14} aria-hidden /></button>
    </div>
  )
}

/** Where the estimate is on its way to a yes. */
export function Stages({ className }: { className?: string }) {
  const now = STAGES.indexOf(STAGE)
  return (
    <ol aria-label="Estimate status" className={cx('flex shrink-0 items-center text-[13px]', className)}>
      {STAGES.map((s, i) => (
        <li key={s} aria-current={i === now ? 'step' : undefined} className="flex items-center">
          {i > 0 && <span aria-hidden className={cx('mx-1.5 h-px w-3 max-[359px]:hidden', i <= now ? 'bg-brand-text' : 'bg-line-strong')} />}
          <span className={cx('flex h-6 items-center gap-1.5 rounded-full', i === now ? 'bg-brand pl-1 pr-2.5 font-semibold text-brand-ink' : 'text-muted')}>
            <span aria-hidden className={cx('grid size-4 place-items-center rounded-full text-[11px] leading-none tabular-nums', i === now ? 'bg-brand-ink font-semibold text-brand' : 'border border-line-strong')}>{i < now ? <Check size={10} strokeWidth={3} /> : i + 1}</span>{s}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** A choice between a few modes. */
export function Segmented<T extends string>({ options, value, onChange, label, big }: { options: { id: T; name: string }[]; value: T; onChange: (v: T) => void; label: string; big?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cx('flex rounded-lg bg-line p-0.5', big && 'w-full')}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cx('rounded-md px-3 font-medium', big ? 'h-11 flex-1 text-base' : 'h-8 text-[13px]', value === o.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>{o.name}</button>
      ))}
    </div>
  )
}

export const MODES: { id: 'edit' | 'preview'; name: string }[] = [{ id: 'edit', name: 'Edit' }, { id: 'preview', name: 'Preview' }]

export function UnitSelect({ line, onChange, className }: { line: Line; onChange: (p: Partial<Line>) => void; className: string }) {
  const group = (label: string, units: readonly Unit[]) => <optgroup label={label}>{units.map((u) => <option key={u}>{u}</option>)}</optgroup>
  return (
    <select aria-label={`Unit of ${line.name}`} value={unitOf(line)} onChange={(e) => onChange(withUnit(line, e.target.value as Unit))}
      className={cx('rounded-lg border border-line bg-surface text-ink hover:border-line-strong', className)}>
      {group('Counted', COUNTED)}{group('Measured', MEASURED)}
    </select>
  )
}

/** How many, or how much. A size typed by hand replaces the one worked out from length and width. */
export function Quantity({ id, line, onChange, big }: { id?: string; line: Line; onChange: (p: Partial<Line>) => void; big?: boolean }) {
  if (!isMeasured(line)) return <Stepper big={big} label={`Quantity of ${line.name}`} value={line.qty} onChange={(qty) => onChange({ qty })} />
  return <NumberField id={id} label={`Measurement of ${line.name}, ${unitOf(line)}`} placeholder="Total" max={LIMITS.measure} invalid={lacksMeasure(line)} value={line.qty || null} onChange={(qty) => onChange({ qty, size: undefined })} className={big ? 'h-12 w-36' : 'h-9'} />
}

export function MissingMeasure({ line, className }: { line: Line; className?: string }) {
  if (!lacksMeasure(line)) return null
  return <p role="alert" className={cx('font-medium text-error', className)}>Add the total {unitOf(line)}{isArea(unitOf(line)) && ', or its length and width'}. Until then it adds $0.</p>
}

/** Length by width, for areas. */
export function SizeFields({ line, onChange, className }: { line: Line; onChange: (p: Partial<Line>) => void; className: string }) {
  const unit = unitOf(line)
  if (!isArea(unit)) return null
  const size = line.size ?? { length: 0, width: 0 }
  const set = (p: Partial<typeof size>) => {
    const next = { ...size, ...p }
    onChange({ size: next, ...(next.length && next.width ? { qty: areaOf(next, unit) } : {}) })
  }
  const field = (key: 'length' | 'width', label: string) => <NumberField label={label} placeholder={label.split(',')[0]} max={LIMITS.side} value={size[key] || null} onChange={(n) => set({ [key]: n })} className={className} />
  return <div className="flex items-center gap-1.5">{field('length', 'Length, feet')}<span aria-hidden className="text-muted">×</span>{field('width', 'Width, feet')}</div>
}

export function Button({ children, primary, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; children: ReactNode }) {
  return (
    <button type="button" {...p} className={cx('inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 font-medium transition-colors duration-150 active:opacity-80',
      primary ? 'bg-brand text-brand-ink hover:opacity-90' : 'border border-line bg-raised text-ink hover:border-line-strong', className)}>
      {children}
    </button>
  )
}
