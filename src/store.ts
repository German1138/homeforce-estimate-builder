import { useEffect, useState } from 'react'
import { INITIAL, isMeasured, issues, lacksMeasure, MAX_OPTIONS, ME, optionsLabel, stamp, type CatalogItem, type Estimate, type Line, type Option } from './estimate'

type Hot = { data?: { v2?: Estimate }; snapshot?: (f: () => unknown) => void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot
const uid = () => Math.random().toString(36).slice(2, 9)

export type Undo = (e: Estimate) => Estimate
export type Notice = { text: string; undo?: Undo; k: number }

export function useEstimate() {
  const [estimate, set] = useState<Estimate>(hot?.data?.v2 ?? INITIAL)
  const [current, setCurrent] = useState('better')
  const [addTo, setAddTo] = useState<string[]>(INITIAL.options.map((o) => o.id))
  const [notice, setNotice] = useState<Notice | null>(null)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  /** Lines the last review pointed at, and the issue it was about. k restarts the scroll when asked again. */
  const [flagged, setFlagged] = useState<{ ids: string[]; key?: string; k: number }>({ ids: [], k: 0 })
  const [triedToSend, setTried] = useState(false)
  /** The option picked in the preview, as the homeowner would. Only for trying it out. */
  const [chosen, setChosen] = useState<string | null>(null)
  const [mode, setModeRaw] = useState<'edit' | 'preview'>('edit')

  useEffect(() => {
    // Uploaded files live only in this tab, so they are left out of the saved state.
    hot?.snapshot?.(() => ({ v2: { ...estimate, photos: estimate.photos.filter((p) => p.src?.startsWith('data:')) } }))
  }, [estimate])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(t)
  }, [notice])

  const patch = (p: Partial<Estimate>) => set((e) => ({ ...e, ...p }))
  const say = (text: string, undo?: Undo) => setNotice({ text, undo, k: Date.now() })
  const option = estimate.options.find((o) => o.id === current) ?? estimate.options[0]
  const target = estimate.options.length === 1 ? [option.id] : estimate.options.map((o) => o.id).filter((id) => addTo.includes(id))
  // Coming back from the preview should not replay the last add.
  const setMode = (m: 'edit' | 'preview') => { setJustAdded(null); setModeRaw(m) }
  const review = (ids: string[], key?: string) => setFlagged({ ids, key, k: Date.now() })

  /** Drops options, plus the items that were only in them. */
  const dropOptions = (gone: string[], text: string) => {
    const before = estimate
    set((e) => ({
      ...e,
      options: e.options.filter((o) => !gone.includes(o.id)),
      recommended: e.recommended && gone.includes(e.recommended) ? null : e.recommended,
      lines: e.lines.filter((l) => !l.tiers.length || l.tiers.some((t) => !gone.includes(t))).map((l) => ({ ...l, tiers: l.tiers.filter((t) => !gone.includes(t)) })),
    }))
    const lost = before.lines.filter((l) => l.tiers.length && l.tiers.every((t) => gone.includes(t))).length
    say(text + (lost ? ` with ${lost} ${lost === 1 ? 'item' : 'items'} only it used`.replace('only it used', gone.length > 1 ? 'only they used' : 'only it used') : ''),
      (e) => ({ ...e, options: before.options, recommended: before.recommended, lines: before.lines }))
  }

  return {
    estimate, notice, justAdded, option, target, flagged, triedToSend, mode, setMode, chosen, setChosen, patch, say, review, setCurrent, setAddTo,
    outOfScope: (what: string) => say(`${what} isn’t part of this prototype`),

    updateLine: (id: string, p: Partial<Line>) =>
      set((e) => ({ ...e, lines: e.lines.map((l) => (l.id === id ? { ...l, ...p } : l)) })),
    /** With an option, steps over items that aren't in it, so every tap shows. */
    moveLine: (id: string, d: number, within?: string) => set((e) => {
      const a = [...e.lines], i = a.findIndex((x) => x.id === id)
      let j = i + d
      while (within && a[j] && !a[j].tiers.includes(within)) j += d
      if (j < 0 || j >= a.length) return e
      a.splice(j, 0, ...a.splice(i, 1))
      return { ...e, lines: a }
    }),
    /** New order for the lines of one option. The other lines keep their places. */
    reorderWithin: (option: string, sorted: Line[]) => set((e) => {
      const next = sorted.map((l) => l.id)
      const byId = new Map(e.lines.map((l) => [l.id, l]))
      return { ...e, lines: e.lines.map((l) => (l.tiers.includes(option) ? byId.get(next.shift()!) ?? l : l)) }
    }),
    addLine: (item: CatalogItem, tiers: string[]) => {
      set((e) => ({ ...e, lines: [...e.lines, { ...item, qty: isMeasured(item) ? 0 : 1, tiers }] }))
      setJustAdded(item.id)
      say(`${item.name} added${estimate.options.length > 1 ? ' to ' + (tiers.length === estimate.options.length ? 'all options' : optionsLabel(estimate, tiers)) : ''}`,
        (e) => ({ ...e, lines: e.lines.filter((l) => l.id !== item.id) }))
    },
    /** Called when a line's details close, so a missing size doesn't go by unseen. */
    warnIfUnmeasured: (l?: Line) => { if (l && lacksMeasure(l)) say(`${l.name} has no measurement yet, so it adds $0`) },
    removeLine: (l: Line) => {
      const at = estimate.lines.findIndex((x) => x.id === l.id)
      setJustAdded(null)
      set((e) => ({ ...e, lines: e.lines.filter((x) => x.id !== l.id) }))
      say(`${l.name} removed${l.tiers.length > 1 ? ' from ' + (l.tiers.length === estimate.options.length ? 'all options' : optionsLabel(estimate, l.tiers)) : ''}`, (e) => ({ ...e, lines: [...e.lines.slice(0, at), l, ...e.lines.slice(at)] }))
    },

    updateOption: (id: string, p: { name?: string; blurb?: string }) =>
      set((e) => ({ ...e, options: e.options.map((o) => (o.id === id ? { ...o, ...p } : o)) })),
    reorderOptions: (sorted: Option[]) => set((e) => ({ ...e, options: sorted.flatMap((s) => e.options.find((o) => o.id === s.id) ?? []) })),
    moveOption: (id: string, d: number) => set((e) => {
      const a = [...e.options], i = a.findIndex((o) => o.id === id), j = i + d
      if (j < 0 || j >= a.length) return e
      a.splice(j, 0, ...a.splice(i, 1))
      return { ...e, options: a }
    }),
    addOption: (copyOf?: string) => {
      if (estimate.options.length >= MAX_OPTIONS) return say(`An estimate can have up to ${MAX_OPTIONS} options here`)
      const id = uid(), src = estimate.options.find((o) => o.id === copyOf)
      set((e) => ({
        ...e,
        options: [...e.options, src ? { id, name: `${src.name} copy`, blurb: src.blurb } : { id, name: `Option ${e.options.length + 1}`, blurb: '' }],
        lines: src ? e.lines.map((l) => (l.tiers.includes(src.id) ? { ...l, tiers: [...l.tiers, id] } : l)) : e.lines,
      }))
      setAddTo((a) => [...a, id])
      setCurrent(id)
    },
    removeOption: () => dropOptions([option.id], `${option.name} deleted`),
    keepOnly: () => dropOptions(estimate.options.filter((o) => o.id !== option.id).map((o) => o.id), `Kept only ${option.name}. Other options removed`),

    addDiscount: () => set((e) => ({ ...e, extraDiscounts: [...e.extraDiscounts, { id: uid(), name: '', amount: 0 }] })),
    updateDiscount: (id: string, p: { name?: string; amount?: number }) =>
      set((e) => ({ ...e, extraDiscounts: e.extraDiscounts.map((d) => (d.id === id ? { ...d, ...p } : d)) })),
    removeDiscount: (id: string) => {
      const before = estimate.extraDiscounts, gone = before.find((d) => d.id === id)
      set((e) => ({ ...e, extraDiscounts: e.extraDiscounts.filter((d) => d.id !== id) }))
      if (gone?.amount) say(`${gone.name || 'Discount'} removed`, (e) => ({ ...e, extraDiscounts: before }))
    },

    addActivity: (what: string) => set((e) => ({ ...e, activity: [{ id: uid(), what, by: ME, at: stamp() }, ...e.activity] })),
    addPhotos: (files: FileList) => {
      // Read now: the browser empties the list once the input is cleared.
      const added = [...files].map((f) => ({ id: uid(), name: f.name, src: f.type.startsWith('image/') ? URL.createObjectURL(f) : null, by: ME, at: stamp() }))
      set((e) => ({ ...e, photos: [...e.photos, ...added] }))
    },

    /** Marks what is missing. Returns true when there is nothing left to look at. */
    send: (anyway = false) => {
      const found = issues(estimate)
      const stop = found.filter((i) => i.blocking || !anyway)
      if (stop.length) {
        setTried(true)
        setModeRaw('edit') // What is missing can only be fixed there.
        review([...new Set(stop.flatMap((i) => i.lines))])
        return false
      }
      setTried(false)
      say('Ready to go. Sending isn’t connected in this prototype')
      return true
    },
    undo: () => { if (notice?.undo) { setJustAdded(null); set(notice.undo) } setNotice(null) },
    reset: () => {
      set(INITIAL); setNotice(null); setJustAdded(null); setFlagged({ ids: [], k: 0 }); setTried(false); setModeRaw('edit'); setChosen(null)
      setCurrent('better'); setAddTo(INITIAL.options.map((o) => o.id))
    },
  }
}
export type Store = ReturnType<typeof useEstimate>
