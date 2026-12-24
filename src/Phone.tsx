import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, Reorder, useDragControls, useIsPresent, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, ChevronUp, Eye, EyeOff, GripVertical, Plus, Send, Star, Trash2, X } from 'lucide-react'
import { cash, categoriesOf, changes, diffLabel, isArea, isCustom, isHourly, isMeasured, laborOf, lacksLabor, lacksMeasure, LIMITS, lineMargin, optionsLabel, perUnit, totals, unitOf, unsolvedLines, type Line } from './estimate'
import { AddSheetBody } from './AddItem'
import { Preview } from './Preview'
import { NoLabor } from './Desktop'
import { BeforeSend, Breakdown, Details, NewBadge, OptionDiff, OptionEditor } from './Summary'
import { Extras } from './Extras'
import { Button, CategoryInput, cx, Delta, EASE, MissingMeasure, Money, NameInput, NumberField, OptionPicker, Quantity, SizeFields, Stages, UnitSelect } from './ui'
import type { Store } from './store'

type SheetState = { kind: 'add' | 'total' | 'check' } | { kind: 'line'; id: string; added?: boolean; toCost?: boolean } | null

export function Phone({ store }: { store: Store }) {
  const { estimate: e, option, flagged } = store
  const [sheet, setSheet] = useState<SheetState>(null)
  // Off by default: on site, the homeowner is often looking at the same screen.
  const [costs, setCosts] = useState(false)
  const lines = e.lines.filter((l) => l.tiers.includes(option.id))
  const loose = e.lines.filter((l) => !l.tiers.length)
  const t = totals(e, option.id)
  const preview = store.mode === 'preview'
  const { prev, added } = changes(e, option.id)
  const editing = sheet?.kind === 'line' ? e.lines.find((l) => l.id === sheet.id) : undefined
  const unsolved = unsolvedLines(e, flagged.key)
  const isFlagged = (id: string) => flagged.ids.includes(id) && unsolved.has(id)
  // While reviewing costs, a line opens on its cost field.
  const open = (id: string) => setSheet({ kind: 'line', id, toCost: flagged.key === 'cost' && isFlagged(id) })

  useEffect(() => {
    const first = e.lines.find((l) => l.id === flagged.ids[0])
    if (!first) return
    // Show an option where every flagged item is visible, when there is one.
    const has = (o: string) => flagged.ids.filter((id) => e.lines.find((l) => l.id === id)?.tiers.includes(o)).length
    const best = [...e.options].sort((x, y) => has(y.id) - has(x.id))[0]
    if (has(best.id) > has(option.id)) store.setCurrent(best.id)
    if (flagged.key === 'cost') open(first.id)
    const k = setTimeout(() => document.getElementById('m-' + first.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320)
    return () => clearTimeout(k)
  }, [flagged.k])

  const row = (l: Line) => <PhoneRow key={l.id} line={l} label={optionsLabel(e, l.tiers)} isNew={!!prev && added.includes(l)} costs={costs} flagged={isFlagged(l.id) || lacksMeasure(l)} fresh={store.justAdded === l.id} onOpen={() => open(l.id)} onRemove={() => store.removeLine(l)} />
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-surface text-[15px]">
      <header className="flex items-center gap-1 px-2 pt-2">
        <button type="button" aria-label="Back to estimates" onClick={() => store.outOfScope('The estimates list')} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted"><ArrowLeft size={21} aria-hidden /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold leading-tight">Amanda Jorgensen</h1>
          <p className="truncate text-[13px] text-muted">Heating &amp; Cooling · #3782</p>
        </div>
        <button type="button" onClick={() => store.setMode(preview ? 'edit' : 'preview')} className="h-11 shrink-0 rounded-lg px-1.5 text-sm font-medium text-brand-text">{preview ? 'Edit' : 'Preview'}</button>
        <Button className="mr-2 h-11 gap-1.5 px-2.5" onClick={() => { if (!store.send()) setSheet({ kind: 'check' }) }}><Send size={17} aria-hidden />Send</Button>
      </header>
      <Stages className="justify-between px-4 pt-2" />

      {preview ? <main className="mt-3 flex min-h-0 flex-1 border-t border-line"><Preview store={store} /></main> : <>
      <div role="group" aria-label="Option to edit" style={{ gridTemplateColumns: `repeat(${e.options.length}, minmax(0, 1fr))` }} className="mt-3 grid border-b border-line px-2">
        {e.options.map((o) => {
          const on = o.id === option.id
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => store.setCurrent(o.id)} className={cx('relative min-w-0 rounded-t-lg px-1 pb-2.5 pt-2 text-center', on && 'bg-focus-col')}>
              <span className="flex items-center justify-center gap-1 text-sm font-medium"><span className="truncate">{o.name}</span>{e.recommended === o.id && <Star size={12} fill="currentColor" className="shrink-0 text-brand-text" aria-label="Recommended" />}</span>
              <span className="block text-base font-semibold"><Money value={totals(e, o.id).total} /></span>
              <span className="grid h-4 place-items-center overflow-hidden"><Delta value={totals(e, o.id).total} fallback={diffLabel(e, o.id)} /></span>
              {on && <motion.span layoutId="phone-tier" transition={{ duration: 0.2, ease: EASE }} className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-text" />}
            </button>
          )
        })}
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <OptionDiff store={store} className="-mx-4 border-b border-line px-4 py-3" />
        <div className="flex items-center justify-between gap-2 pt-1">
          <h2 className="truncate font-semibold">{lines.length} {lines.length === 1 ? 'item' : 'items'}</h2>
          <button type="button" aria-pressed={costs} onClick={() => setCosts(!costs)} className="-mr-2 flex h-11 shrink-0 items-center gap-1.5 px-2 text-sm text-muted">
            {costs ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}{costs ? 'Hide costs and labor' : 'Show costs and labor'}
          </button>
        </div>
        <Reorder.Group key={option.id} axis="y" values={lines} onReorder={(sorted) => store.reorderWithin(option.id, sorted)}><AnimatePresence initial={false}>{lines.map(row)}</AnimatePresence></Reorder.Group>
        {!lines.length && <p className="py-10 text-center text-muted">Nothing in {option.name} yet. Tap Add item to start.</p>}
        {loose.length > 0 && <><h2 className="pt-5 font-semibold text-error">Not in any option</h2><Reorder.Group axis="y" values={loose} onReorder={() => {}}>{loose.map(row)}</Reorder.Group></>}
        <div className="mt-6 space-y-6">
          <div>
            <OptionEditor store={store} />
            <button type="button" onClick={() => store.addOption()} className="mt-1 flex h-11 items-center gap-1.5 font-medium text-brand-text"><Plus size={18} aria-hidden />Add option</button>
          </div>
          <BeforeSend store={store} />
          <Details store={store} />
          <Extras store={store} />
        </div>
      </main>

      <div className="flex items-center gap-3 border-t border-line bg-surface px-4 py-3">
        <button type="button" onClick={() => setSheet({ kind: 'total' })} className="min-w-0 flex-1 text-left" aria-label={`${option.name} total, show breakdown`}>
          <span className="flex items-center gap-1 text-[13px] text-muted"><span className="truncate">{option.name} total</span> <ChevronUp size={14} className="shrink-0" aria-hidden /></span>
          <span className="flex items-baseline gap-2 text-xl font-semibold leading-7"><Money value={t.total} cents /></span>
        </button>
        <Button primary className="h-13 px-5 text-base" onClick={() => setSheet({ kind: 'add' })}><Plus size={20} aria-hidden />Add item</Button>
      </div>
      </>}

      <AnimatePresence>
        {sheet && (sheet.kind !== 'line' || editing) && (
          <Sheet key={sheet.kind} title={{ add: 'Add item', total: `${option.name} total`, check: 'Not sent yet', line: editing?.name ?? '' }[sheet.kind]} onClose={() => { store.warnIfUnmeasured(editing); setSheet(null) }}
            footer={editing && sheet.kind === 'line' && <div className="flex gap-2">
              <button type="button" aria-label="Remove from estimate" onClick={() => { setSheet(null); store.removeLine(editing) }} className="flex h-13 items-center gap-1.5 rounded-lg px-2 text-base font-medium text-error hover:bg-error-bg"><Trash2 size={18} className="max-[359px]:hidden" aria-hidden />Remove</button>
              {sheet.added && <Button className="h-13 px-3 text-base" onClick={() => { store.warnIfUnmeasured(editing); setSheet({ kind: 'add' }) }}>Add another</Button>}
              <Button primary className="h-13 flex-1 text-base" onClick={() => { store.warnIfUnmeasured(editing); setSheet(null) }}>Done</Button>
            </div>}>
            {sheet.kind === 'add' && <AddSheetBody store={store} onDone={(id) => { setSheet({ kind: 'line', id, added: !isCustom(id) }); if (!store.target.includes(option.id)) store.setCurrent(store.target[0]) }} />}
            {sheet.kind === 'total' && <Breakdown big store={store} costs={costs} />}
            {sheet.kind === 'check' && <BeforeSend store={store} onReview={() => setSheet(null)} onSent={() => setSheet(null)} />}
            {editing && <EditLine line={editing} store={store} costs={costs} toCost={sheet.kind === 'line' && sheet.toCost} setCosts={setCosts} />}
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  )
}

function PhoneRow({ line: l, label, isNew, costs, fresh, flagged, onOpen, onRemove }: { line: Line; label: string; isNew: boolean; costs: boolean; fresh: boolean; flagged: boolean; onOpen: () => void; onRemove: () => void }) {
  const reduce = useReducedMotion()
  const drag = useDragControls()
  const el = useRef<HTMLLIElement>(null)
  const swipe = useDragControls()
  const x = useMotionValue(0)
  const behind = useTransform(x, (v) => (v < 0 ? 1 : 0))
  const swiped = useRef(false)
  const present = useIsPresent()
  // Undo can bring the row back before it finished leaving.
  useEffect(() => { if (present) x.jump(0) }, [present])
  const settle = (to: number) => { if (reduce) x.set(to); else animate(x, to, { duration: 0.25, ease: EASE }) }
  useEffect(() => { if (fresh) setTimeout(() => el.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }), 80) }, [])
  return (
    <Reorder.Item ref={el} id={'m-' + l.id} value={l} dragListener={false} dragControls={drag} initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: 0.32, ease: EASE, delay: fresh ? 0.15 : 0 }} className={cx('relative -mx-4 scroll-mb-4 overflow-hidden border-b border-line', flagged ? 'bg-warn-bg' : 'bg-surface')}>
      <motion.span aria-hidden style={{ opacity: behind }} className="absolute inset-0 flex items-center justify-end gap-2 bg-error px-5 font-medium text-surface"><Trash2 size={18} />Remove</motion.span>
      {/* Swipe left to remove. It starts on the row, never on the handle, and vertical moves are left to the scroll. */}
      <motion.div drag="x" dragListener={false} dragControls={swipe} dragDirectionLock dragMomentum={false} dragConstraints={{ left: -600, right: 0 }} dragElastic={0} style={{ x }}
        onDrag={(_, i) => { if (Math.abs(i.offset.x) > 6) swiped.current = true }}
        onDragEnd={(_, i) => {
          const width = el.current?.offsetWidth ?? 390
          const go = x.get() < -width * 0.4 || (x.get() < -48 && i.velocity.x < -500)
          settle(go ? -width : 0)
          if (go) onRemove()
        }}
        className={cx('relative', flagged ? 'bg-warn-bg' : 'bg-surface')}>
      {fresh && <motion.span aria-hidden className="absolute inset-0 bg-flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, delay: 0.55, ease: 'easeOut' }} />}
      <div className="relative flex">
      {/* Only the handle drags, so swiping anywhere else still scrolls the list. */}
      {l.tiers.length > 0 ? <span aria-hidden onPointerDown={(ev) => drag.start(ev)} className="grid w-11 shrink-0 cursor-grab touch-none select-none place-items-center text-line-strong active:text-ink"><GripVertical size={20} /></span> : <span className="w-4" />}
      <button type="button" onPointerDown={(ev) => { swiped.current = false; swipe.start(ev) }} onClick={() => { if (!swiped.current) onOpen() }} className="flex min-h-16 touch-pan-y select-none min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 text-left active:bg-sunken">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium leading-snug">{l.name}</span>
          <span className="mt-0.5 block text-[13px] tabular-nums text-muted">{isNew && <NewBadge>New</NewBadge>}{l.qty > 0 && (l.qty !== 1 || isMeasured(l)) && `${l.qty.toLocaleString('en-US')} ${isMeasured(l) ? unitOf(l) + ' ' : ''}× ${cash(l.price)} · `}{label}{flagged && !costs && !l.cost && <span className="font-medium text-warn"> · No cost</span>}{flagged && !costs && lacksLabor(l) && <span className="font-medium text-warn"> · No labor</span>}{!l.price && <span className="font-medium text-error"> · No price</span>}{lacksMeasure(l) && <span className="font-medium text-error"> · No measurement</span>}</span>
          {costs && <span className="block text-[13px] tabular-nums text-muted">{l.cost ? `${cash(l.cost)} cost · ${lineMargin(l).toFixed(1)}%` : <span className="font-medium text-warn">No cost</span>} · {lacksLabor(l) ? <span className="font-medium text-warn">No labor</span> : laborOf(l) ? `${laborOf(l)} h` : 'No labor needed'}</span>}
        </span>
        <span className="shrink-0 whitespace-nowrap font-medium tabular-nums">{cash(l.price * l.qty)}</span>
        <ChevronRight size={18} className="-mr-1 shrink-0 text-muted" aria-hidden />
      </button>
      </div>
      </motion.div>
    </Reorder.Item>
  )
}

function EditLine({ line: l, store, costs, toCost, setCosts }: { line: Line; store: Store; costs: boolean; toCost?: boolean; setCosts: (v: boolean) => void }) {
  const { options } = store.estimate
  const here = store.option.id
  const lines = store.estimate.lines.filter((x) => x.tiers.includes(here))
  const i = lines.findIndex((x) => x.id === l.id)
  const set = (p: Partial<Line>) => store.updateLine(l.id, p)
  useEffect(() => {
    // Nothing else takes focus on its own: it would bring up the keyboard.
    if (!toCost) return
    const field = document.getElementById('sheet-cost')
    field?.focus({ preventScroll: true })
    const t = setTimeout(() => field?.scrollIntoView({ block: 'nearest' }), 320)
    return () => clearTimeout(t)
  }, [])
  const move = 'grid size-12 place-items-center rounded-lg border border-line text-muted disabled:opacity-40'
  return (
    <div className="space-y-5 text-base">
      <label className="block text-sm text-muted">Name
        <NameInput value={l.name} onChange={(name) => set({ name })} className="mt-1 h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink" />
      </label>
      <label className="block text-sm text-muted">Description
        <textarea rows={2} maxLength={200} value={l.desc} placeholder="What the homeowner reads" onChange={(ev) => set({ desc: ev.target.value })} className="mt-1 w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted" />
      </label>
      {options.length > 1 && <div>
        <p className="mb-2 text-sm text-muted">Included in</p>
        <OptionPicker big label="Options that include this item" options={options} value={l.tiers} onChange={(tiers) => set({ tiers })} invalid={!l.tiers.length} />
        {!l.tiers.length && <p role="alert" className="mt-2 text-[15px] font-medium text-error">Choose at least one option, or remove the item.</p>}
      </div>}
      <div className="flex items-center justify-between gap-3"><span>Unit</span><UnitSelect line={l} onChange={set} className="h-12 w-36 px-2 text-base" /></div>
      <div className="flex items-center justify-between gap-3"><span>{isMeasured(l) ? <>Measurement<span className="block text-sm text-muted">Total, in {unitOf(l)}</span></> : 'Quantity'}</span><Quantity big line={l} onChange={set} /></div>
      {isArea(unitOf(l)) && <div className="flex items-center justify-between gap-3"><span className="text-muted">Or work it out<span className="block text-sm">In feet</span></span><SizeFields line={l} onChange={set} className="h-12 w-24" /></div>}
      <MissingMeasure line={l} className="-mt-2 text-[15px]" />
      <div className="flex items-center justify-between gap-3"><span>{perUnit(l) ? `Price per ${unitOf(l)}` : 'Price'}<span className="block text-sm text-muted">What the homeowner pays</span></span><NumberField label="Price" prefix="$" max={LIMITS.price} value={l.price} onChange={(price) => set({ price })} className="h-12 w-36" /></div>
      {/* A cost review shows the costs in this sheet only, not in the list behind it. */}
      {costs || toCost ? <>
        <div className="flex items-center justify-between gap-3"><span>{perUnit(l) ? `Cost per ${unitOf(l)}` : 'Cost'}<span className="block text-sm tabular-nums text-muted">What you pay{l.cost > 0 && ` · ${lineMargin(l).toFixed(1)}% margin`}</span></span><NumberField id="sheet-cost" label="Cost" prefix="$" max={LIMITS.cost} invalid={toCost && !l.cost} value={l.cost} onChange={(cost) => set({ cost })} className="h-12 w-36" /></div>
        <div>
          {isHourly(l) ? <p className="text-sm text-muted">Labor: {l.qty} h, the same hours you bill</p> : <div className="flex items-center justify-between gap-3"><span>Labor, hours{isMeasured(l) && <span className="block text-sm text-muted">For the whole job</span>}</span><NumberField label="Labor hours" max={LIMITS.labor} invalid={lacksLabor(l)} value={l.labor || null} onChange={(labor) => set({ labor })} className="h-12 w-36" /></div>}
          {!laborOf(l) && <NoLabor line={l} store={store} />}
        </div>
      </> : <button type="button" onClick={() => setCosts(true)} className="flex min-h-12 w-full items-center gap-2 text-left font-medium text-brand-text"><Eye size={18} aria-hidden />Show cost and labor<span className="ml-auto text-sm text-warn">{[!l.cost && 'No cost', lacksLabor(l) && 'No labor'].filter(Boolean).join(' · ')}</span></button>}
      <label className="block">Category
        <span className="block text-sm text-muted">Items in the same category are compared as alternatives</span>
        <CategoryInput value={l.category} known={categoriesOf(store.estimate)} onChange={(category) => set({ category })} className="mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink placeholder:text-muted" />
      </label>
      <div className="flex items-center justify-between"><span>Order in the list</span>
        <span className="flex gap-2">
          <button type="button" aria-label="Move up" disabled={i < 1} onClick={() => store.moveLine(l.id, -1, here)} className={move}><ArrowUp size={20} aria-hidden /></button>
          <button type="button" aria-label="Move down" disabled={i < 0 || i === lines.length - 1} onClick={() => store.moveLine(l.id, 1, here)} className={move}><ArrowDown size={20} aria-hidden /></button>
        </span>
      </div>
    </div>
  )
}

function Sheet({ title, onClose, footer, children }: { title: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    // The sheet's own field may already have focus.
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true })
    return () => { if (!document.querySelector('[role=dialog]')) back?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" onKeyDown={(e) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab') return
      const f = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea')]
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }}>
      <motion.div aria-hidden onClick={onClose} className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ duration: 0.28, ease: EASE }}
        className="relative flex max-h-[88%] flex-col rounded-t-2xl bg-raised outline-none">
        <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-4">
          <h2 className="min-w-0 pt-2 text-lg font-semibold leading-snug">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted"><X size={22} aria-hidden /></button>
        </div>
        <div className="overflow-y-auto overflow-x-hidden px-4 pb-6">{children}</div>
        {footer && <div className="border-t border-line px-4 py-3">{footer}</div>}
      </motion.div>
    </div>
  )
}
