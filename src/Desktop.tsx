import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, Reorder, useDragControls, useReducedMotion } from 'motion/react'
import { ArrowLeft, Calendar, ChevronDown, Eye, EyeOff, FileText, GripVertical, Home, Inbox, Plus, Presentation, Receipt, Send, Settings, Star, Tag, Trash2, Users, Wrench } from 'lucide-react'
import { cash, categoriesOf, changes, diffLabel, isArea, isCustom, isHourly, isMeasured, laborOf, lacksLabor, lacksMeasure, LIMITS, lineMargin, perUnit, totals, unitOf, unsolvedLines, type Line, type Option } from './estimate'
import { AddBar } from './AddItem'
import { Preview } from './Preview'
import { BeforeSend, Breakdown, Details, NewBadge, OptionDiff, OptionEditor } from './Summary'
import { Extras } from './Extras'
import { Button, CategoryInput, cx, Delta, EASE, MissingMeasure, Money, MODES, NameInput, NumberField, Quantity, Segmented, SizeFields, Stages, Tick, UnitSelect } from './ui'
import type { Store } from './store'

const GRID = 'grid items-stretch'
const columns = (n: number) => ({ gridTemplateColumns: `24px minmax(132px,1fr) 80px 64px 96px repeat(${n}, minmax(72px,104px)) 32px` })

export function Desktop({ store }: { store: Store }) {
  const { estimate: e, option, flagged } = store
  const [costs, setCosts] = useState(true)
  const [openId, setOpenId] = useState<string | null>(null)
  const { prev, added } = changes(e, option.id)
  // A line stays highlighted until its problem is solved.
  const unsolved = unsolvedLines(e, flagged.key)
  const isFlagged = (id: string) => flagged.ids.includes(id) && unsolved.has(id)

  useEffect(() => {
    const id = flagged.ids[0]
    if (!id) return
    setOpenId(id)
    const t = setTimeout(() => {
      document.getElementById('line-' + id)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      const l = e.lines.find((x) => x.id === id)
      const asked = ['price', 'measure', 'cost', 'labor'].find((f) => f === flagged.key)
      const field = asked ?? (!l?.price ? 'price' : lacksMeasure(l) ? 'measure' : !l.cost ? 'cost' : lacksLabor(l) ? 'labor' : null)
      if (field) document.getElementById(field + '-' + id)?.focus({ preventScroll: true })
    }, 260)
    return () => clearTimeout(t)
  }, [flagged.k])

  // Open what was just added. Focus stays in the search to keep adding, except for a line that starts with something empty.
  useEffect(() => {
    const id = store.justAdded
    if (!id) return
    setOpenId(id)
    const added = e.lines.find((l) => l.id === id)
    const empty = added && isMeasured(added) ? 'measure-' : isCustom(id) ? 'price-' : null
    if (!empty) return
    const t = setTimeout(() => document.getElementById(empty + id)?.focus({ preventScroll: true }), 380)
    return () => clearTimeout(t)
  }, [store.justAdded])

  return (
    <div className="flex h-full bg-canvas">
      {/* App navigation is context only: collapsed to icons to give the builder its width back. */}
      <div aria-hidden className="flex w-14 shrink-0 flex-col items-center gap-1 py-3 text-muted">
        {[Home, Inbox, Calendar, Users, FileText, Tag, Wrench, Receipt].map((I, n) => (
          <span key={n} className={cx('grid size-10 place-items-center rounded-lg', I === FileText && 'bg-surface text-ink')}><I size={19} /></span>
        ))}
        <span className="mt-auto grid size-10 place-items-center"><Settings size={19} /></span>
      </div>

      <div className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface">
        <header className="flex items-center gap-3 border-b border-line px-5 py-3">
          <button type="button" aria-label="Back to estimates" onClick={() => store.outOfScope('The estimates list')} className="-ml-2 grid size-10 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><ArrowLeft size={19} aria-hidden /></button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              <h1 className="min-w-0 truncate text-lg font-semibold leading-snug">Heating &amp; Cooling System Replacement</h1>
              <Stages />
            </div>
            <p className="truncate text-muted">Amanda Jorgensen · 522 W 2600 S, Taylorsville · Estimate #3782</p>
          </div>
          <Segmented label="Mode" options={MODES} value={store.mode} onChange={store.setMode} />
          <Button onClick={() => store.setMode('preview')}><Presentation size={17} aria-hidden />Present</Button>
          <Button primary onClick={() => store.send()}><Send size={17} aria-hidden />Send</Button>
        </header>

        {store.mode === 'preview' ? <main className="flex min-h-0 flex-1"><Preview store={store} /></main> : <div className="flex min-h-0 flex-1">
          <main className="flex min-w-0 flex-1 flex-col">
            {/* Outside the scroll, so the search stays in view while items are added. */}
            <div className="relative z-30 px-5 py-4"><AddBar store={store} /></div>
            <div className="min-h-0 flex-1 overflow-y-auto">

            <div style={columns(e.options.length)} className={cx(GRID, 'sticky top-0 z-20 border-y border-line bg-surface pl-5 pr-2')}>
              <span />
              <div className="flex flex-wrap items-end gap-x-2 self-end pb-2.5">
                <button type="button" aria-pressed={costs} onClick={() => setCosts(!costs)} className="-ml-1 flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted hover:bg-sunken hover:text-ink">
                  {costs ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}{costs ? 'Hide costs and labor' : 'Show costs and labor'}
                </button>
                <button type="button" onClick={() => store.addOption()} className="flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] text-muted hover:bg-sunken hover:text-ink"><Plus size={15} aria-hidden />Add option</button>
              </div>
              <span className="self-end pb-4 text-center text-[13px] text-muted">Qty</span>
              <span className="self-end pb-4 pl-2 text-[13px] text-muted">Unit</span>
              <span className="self-end pb-4 pr-3 text-right text-[13px] text-muted">Price</span>
              <Reorder.Group as="div" axis="x" values={e.options} onReorder={store.reorderOptions} style={{ gridColumn: `6 / span ${e.options.length}`, gridTemplateColumns: `repeat(${e.options.length}, minmax(0, 1fr))` }} className="grid">
              {e.options.map((o) => {
                const s = totals(e, o.id), on = option.id === o.id
                return (
                  <OptionHeader key={o.id} option={o} on={on} draggable={e.options.length > 1} onPick={() => store.setCurrent(o.id)} onMove={(d) => store.moveOption(o.id, d)}>
                    <span className="flex max-w-full items-center gap-1 text-[13px] font-medium">
                      {e.options.length > 1 && <GripVertical size={13} aria-hidden className="-ml-1 shrink-0 text-line-strong" />}
                      <span className="truncate">{o.name}</span>{e.recommended === o.id && <Star size={12} fill="currentColor" aria-label="Recommended" className="shrink-0 text-brand-text" />}
                    </span>
                    <span className="text-[17px] font-semibold leading-6"><Money value={s.total} /></span>
                    <span className="grid h-4 max-w-full place-items-center overflow-hidden"><Delta value={s.total} fallback={diffLabel(e, o.id)} /></span>
                    {costs && <span className="text-xs tabular-nums text-muted">{s.margin.toFixed(1)}% · {s.hours} h</span>}
                    {on && <motion.span layoutId="tier-bar" transition={{ duration: 0.2, ease: EASE }} className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-text" />}
                  </OptionHeader>
                )
              })}
              </Reorder.Group>
            </div>

            <OptionDiff store={store} className="border-b border-line px-5 py-3 pl-12" />
            <Reorder.Group axis="y" values={e.lines} onReorder={(lines) => store.patch({ lines })} className="pl-5 pr-2">
              <AnimatePresence initial={false}>
                {e.lines.map((l) => (
                  <Row key={l.id} line={l} store={store} costs={costs} newIn={prev && added.includes(l) ? option.name : undefined} fresh={store.justAdded === l.id} flagged={isFlagged(l.id)}
                    open={openId === l.id} onToggle={() => { store.warnIfUnmeasured(e.lines.find((x) => x.id === openId)); setOpenId(openId === l.id ? null : l.id) }} />
                ))}
              </AnimatePresence>
            </Reorder.Group>
            {!e.lines.length && <p className="px-5 py-10 text-center text-muted">No items yet. Search the price book above to add the first one.</p>}
            <div className="px-5 pb-8 pt-6"><Extras store={store} /></div>
            </div>
          </main>

          <aside aria-label="Option summary" className="w-[264px] shrink-0 space-y-6 overflow-y-auto border-l border-line px-5 py-4 min-[1240px]:w-[300px]">
            {store.triedToSend && <BeforeSend store={store} />}
            <OptionEditor store={store} />
            <Breakdown store={store} costs={costs} />
            {!store.triedToSend && <BeforeSend store={store} />}
            <Details store={store} />
          </aside>
        </div>}
      </div>
    </div>
  )
}

/** A column header: click to edit the option, drag it or use the arrow keys to reorder. */
function OptionHeader({ option, on, draggable, onPick, onMove, children }: { option: Option; on: boolean; draggable: boolean; onPick: () => void; onMove: (d: number) => void; children: ReactNode }) {
  const drag = useDragControls()
  const dragged = useRef(false)
  return (
    <Reorder.Item as="div" value={option} dragListener={false} dragControls={drag} onDrag={(_, i) => { if (Math.abs(i.offset.x) > 6) dragged.current = true }}
      whileDrag={{ zIndex: 10, boxShadow: '0 10px 24px -8px rgb(0 0 0 / 0.35)' }} className="relative min-w-0 bg-surface">
      <button type="button" aria-pressed={on} title={draggable ? 'Drag to reorder' : undefined} aria-description={draggable ? 'Use the left and right arrow keys to move this option' : undefined}
        onPointerDown={(ev) => { dragged.current = false; if (draggable) drag.start(ev) }} onClick={() => { if (!dragged.current) onPick() }}
        onKeyDown={(ev) => { if (ev.key === 'ArrowLeft') { ev.preventDefault(); onMove(-1) } if (ev.key === 'ArrowRight') { ev.preventDefault(); onMove(1) } }}
        className={cx('relative flex h-full w-full min-w-0 touch-pan-y select-none flex-col items-center px-1 pb-2.5 pt-3 text-center transition-colors duration-150', draggable && 'cursor-grab active:cursor-grabbing', on ? 'bg-focus-col' : 'hover:bg-sunken')}>
        {children}
      </button>
    </Reorder.Item>
  )
}

function Row({ line: l, store, costs, newIn, fresh, flagged, open, onToggle }: { line: Line; store: Store; costs: boolean; newIn?: string; fresh: boolean; flagged: boolean; open: boolean; onToggle: () => void }) {
  const { options } = store.estimate
  const drag = useDragControls()
  const reduce = useReducedMotion()
  const el = useRef<HTMLLIElement>(null)
  const [flash, setFlash] = useState(fresh)
  // Runs when the row and its details finish growing, whichever is last: only then is the full height known.
  const reveal = () => { if (fresh && open) el.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }) }
  useEffect(() => {
    if (!fresh) return
    const a = setTimeout(() => el.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }), 60)
    const b = setTimeout(() => setFlash(false), 1800)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  return (
    <Reorder.Item ref={el} id={'line-' + l.id} value={l} dragListener={false} dragControls={drag}
      initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }} transition={{ duration: 0.32, ease: EASE }}
      onAnimationComplete={reveal}
      className={cx('relative scroll-mb-6 overflow-hidden border-b border-line transition-colors duration-200', flagged || (lacksMeasure(l) && !open) ? 'bg-warn-bg' : 'bg-surface')}>
      {flash && <motion.span aria-hidden className="pointer-events-none absolute inset-0 bg-flash" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, delay: 0.35, ease: 'easeOut' }} />}
      <div style={columns(options.length)} className={cx(GRID, 'relative')}>
        <button type="button" aria-label={`Move ${l.name}. Use the up and down arrow keys.`} onPointerDown={(ev) => drag.start(ev)}
          onKeyDown={(ev) => { if (ev.key === 'ArrowUp') { ev.preventDefault(); store.moveLine(l.id, -1) } if (ev.key === 'ArrowDown') { ev.preventDefault(); store.moveLine(l.id, 1) } }}
          className="-ml-1 grid cursor-grab touch-none place-items-center text-line-strong hover:text-ink"><GripVertical size={16} aria-hidden /></button>
        <button type="button" aria-expanded={open} onClick={onToggle} className="group min-w-0 py-2.5 pl-1 pr-4 text-left">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="line-clamp-2">{l.name}</span>
            <ChevronDown size={15} className={cx('shrink-0 text-muted transition-transform duration-150', open && 'rotate-180')} aria-hidden />
          </span>
          <span className="line-clamp-2 text-[13px] tabular-nums text-muted">
            {newIn && <NewBadge>{`New in ${newIn}`}</NewBadge>}
            {!l.tiers.length && <span className="font-medium text-error">Not in any option · </span>}
            {!l.price && <span className="font-medium text-error">No price · </span>}
            {lacksMeasure(l) && <span className="font-medium text-error">No measurement · </span>}
            {l.qty !== 1 && l.qty * l.price > 0 && <span className="text-ink">{cash(l.qty * l.price)} total · </span>}
            {costs ? <>{l.cost ? `${cash(l.cost)} cost · ${lineMargin(l).toFixed(1)}% margin` : <span className="font-medium text-warn">No cost</span>} · {lacksLabor(l) ? <span className="font-medium text-warn">No labor</span> : laborOf(l) ? `${laborOf(l)} h labor` : 'No labor needed'}</>
              : l.desc || 'No description'}
          </span>
        </button>
        <div className="self-center"><Quantity id={'measure-' + l.id} line={l} onChange={(p) => store.updateLine(l.id, p)} /></div>
        <div className="self-center px-1"><UnitSelect line={l} onChange={(p) => store.updateLine(l.id, p)} className="h-9 w-full appearance-none px-1.5 text-[13px]" /></div>
        <div className="self-center pr-2"><NumberField id={'price-' + l.id} label={`Price of ${l.name}`} prefix="$" max={LIMITS.price} invalid={flagged && !l.price} value={l.price} onChange={(price) => store.updateLine(l.id, { price })} className="h-9" /></div>
        {options.length === 1 ? <span className="self-center text-center font-medium tabular-nums">{cash(l.price * l.qty)}</span> : options.map((o, n) => {
          const on = l.tiers.includes(o.id)
          return (
            <button key={o.id} type="button" role="checkbox" aria-checked={on} aria-label={`${l.name} in ${o.name}`}
              onClick={() => store.updateLine(l.id, { tiers: on ? l.tiers.filter((x) => x !== o.id) : [...l.tiers, o.id] })}
              className={cx('grid min-h-14 place-items-center transition-colors duration-150', store.option.id === o.id && !flash && !flagged ? 'bg-focus-col' : 'hover:bg-sunken')}>
              <Tick key={String(on)} on={on} delay={fresh ? 0.18 + n * 0.07 : 0} />
            </button>
          )
        })}
        <button type="button" aria-label={`Remove ${l.name}`} title="Remove" onClick={() => store.removeLine(l)} className="grid size-8 place-items-center self-center rounded-lg text-muted hover:bg-error-bg hover:text-error"><Trash2 size={16} aria-hidden /></button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }} onAnimationComplete={reveal} className="relative overflow-hidden">
            <LineDetails line={l} store={store} flagged={flagged} />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  )
}

function LineDetails({ line: l, store, flagged }: { line: Line; store: Store; flagged: boolean }) {
  return (
    <div className="flex flex-wrap items-end gap-3 pb-8 pl-7 pr-2 pt-1">
      <MissingMeasure line={l} className="w-full" />
      <label className="min-w-44 flex-1 text-[13px] text-muted">Name
        <NameInput value={l.name} onChange={(name) => store.updateLine(l.id, { name })} className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink hover:border-line-strong" />
      </label>
      <label className="min-w-60 flex-1 text-[13px] text-muted">Description
        <input value={l.desc} maxLength={200} placeholder="What the homeowner reads" onChange={(ev) => store.updateLine(l.id, { desc: ev.target.value })} className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted hover:border-line-strong" />
      </label>
      {isMeasured(l) && isArea(unitOf(l)) && <div className="w-44 text-[13px] text-muted">Or length × width, feet<div className="mt-1"><SizeFields line={l} onChange={(p) => store.updateLine(l.id, p)} className="h-9 text-sm text-ink" /></div></div>}
      <div className="w-24 text-[13px] text-muted">{perUnit(l) ? `Cost per ${unitOf(l)}` : 'Your cost'}<NumberField id={'cost-' + l.id} label="Your cost" prefix="$" max={LIMITS.cost} invalid={flagged && !l.cost} value={l.cost} onChange={(cost) => store.updateLine(l.id, { cost })} className="mt-1 h-9 text-sm text-ink" /></div>
      {!isHourly(l) && <div className="w-24 text-[13px] text-muted">{isMeasured(l) ? 'Total hours' : 'Labor, hours'}<NumberField id={'labor-' + l.id} label="Labor hours" max={LIMITS.labor} invalid={flagged && lacksLabor(l)} value={l.labor || null} onChange={(labor) => store.updateLine(l.id, { labor })} className="mt-1 h-9 text-sm text-ink" /></div>}
      {!laborOf(l) && <NoLabor line={l} store={store} />}
      <label className="w-64 text-[13px] text-muted">Category, to compare alternatives
        <CategoryInput value={l.category} known={categoriesOf(store.estimate)} onChange={(category) => store.updateLine(l.id, { category })} className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted hover:border-line-strong" />
      </label>
      <button type="button" onClick={() => store.removeLine(l)} className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-medium text-error hover:bg-error-bg"><Trash2 size={15} aria-hidden />Remove</button>
    </div>
  )
}

export function NoLabor({ line: l, store }: { line: Line; store: Store }) {
  return (
    <label className="flex h-9 cursor-pointer items-center gap-2 max-md:h-12">
      <input type="checkbox" className="size-4 accent-brand max-md:size-5" checked={!!l.noLaborOk} onChange={(ev) => store.updateLine(l.id, { noLaborOk: ev.target.checked })} />No labor needed
    </label>
  )
}
