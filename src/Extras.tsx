import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Bold, ChevronLeft, ChevronRight, FileText, Italic, List, Share2, Sparkles, Trash2, Upload, X } from 'lucide-react'
import type { Photo } from './estimate'
import { Button, cx } from './ui'
import type { Store } from './store'

function Fold({ title, hint, children, open }: { title: string; hint: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight size={16} className="shrink-0 text-muted transition-transform duration-150 group-open:rotate-90" aria-hidden />
        <span className="shrink-0 font-medium">{title}</span>
        <span className="truncate text-muted group-open:invisible">{hint}</span>
      </summary>
      <div className="pb-5 md:pl-6">{children}</div>
    </details>
  )
}

/** Bold, italic and lists. Pasted text arrives plain, so no outside styling gets in. */
function MessageEditor({ store }: { store: Store }) {
  const box = useRef<HTMLDivElement>(null)
  const saved = store.estimate.message
  useEffect(() => { if (box.current && box.current.innerHTML !== saved) box.current.innerHTML = saved }, [saved])
  const run = (cmd: string) => { box.current?.focus(); document.execCommand(cmd) }
  return (
    <div className="max-w-[72ch] rounded-lg border border-line focus-within:border-brand-text">
      <div role="toolbar" aria-label="Text formatting" className="flex items-center border-b border-line p-1">
        {([['bold', 'Bold', Bold], ['italic', 'Italic', Italic], ['insertUnorderedList', 'Bulleted list', List]] as const).map(([cmd, label, Icon]) => (
          <button key={cmd} type="button" aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={() => run(cmd)}
            className="grid size-9 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink max-md:size-11"><Icon size={16} aria-hidden /></button>
        ))}
        <button type="button" onClick={() => store.outOfScope('Rewrite with AI')} className="ml-auto flex h-9 items-center gap-1.5 rounded-md px-2.5 font-medium text-brand-text hover:bg-sunken max-md:h-11"><Sparkles size={15} aria-hidden />Rewrite with AI</button>
      </div>
      <div ref={box} data-rich role="textbox" aria-multiline="true" aria-label="Message to customer" contentEditable suppressContentEditableWarning
        onInput={(e) => store.patch({ message: e.currentTarget.innerHTML })}
        onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }}
        className="min-h-24 px-3 py-2.5 leading-relaxed outline-none max-md:text-base" />
    </div>
  )
}

/** One photo at full size. It fills the screen it was opened from, which may be the phone frame and not the whole window. */
function PhotoViewer({ screen, photos, id, onMove, onClose }: { screen: Element; photos: Photo[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    box.current?.focus({ preventScroll: true })
    return () => back?.focus?.({ preventScroll: true })
  }, [])
  const i = photos.findIndex((p) => p.id === id), photo = photos[i]
  const go = (d: number) => { const next = photos[i + d]; if (next) onMove(next.id) }
  if (!photo?.src) return null
  const side = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white disabled:opacity-30'
  return createPortal(
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/75 p-3" onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
        if (e.key === 'ArrowLeft') go(-1)
        if (e.key === 'ArrowRight') go(1)
        if (e.key !== 'Tab') return
        const f = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], first = f[0], last = f[f.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={photo.name} tabIndex={-1} className="flex max-h-full w-full max-w-[880px] flex-col overflow-hidden rounded-xl bg-raised text-ink outline-none">
        <div className="relative min-h-0 flex-1 bg-black">
          <img src={photo.src} alt={photo.name} className="max-h-[75dvh] w-full object-contain" />
          {photos.length > 1 && <>
            <button type="button" aria-label="Previous photo" disabled={i < 1} onClick={() => go(-1)} className={cx(side, 'left-2')}><ChevronLeft size={22} aria-hidden /></button>
            <button type="button" aria-label="Next photo" disabled={i === photos.length - 1} onClick={() => go(1)} className={cx(side, 'right-2')}><ChevronRight size={22} aria-hidden /></button>
          </>}
        </div>
        <div className="flex items-center gap-3 py-2 pl-4 pr-2">
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{photo.name}</p><p className="text-[13px] text-muted">{photo.by} · {photo.at}</p></div>
          <button type="button" aria-label="Close photo" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><X size={20} aria-hidden /></button>
        </div>
      </div>
    </div>, screen)
}

/** The photos of the job. Shared by the builder, which can remove them, and the preview. */
export function PhotoGrid({ photos, onRemove }: { photos: Photo[]; onRemove?: (p: Photo) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const screen = open && (list.current?.closest('[data-screen]') ?? document.body)
  return (
    <>
      <ul ref={list} className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-5">
        {photos.map((p) => (
          <li key={p.id} className="min-w-0">
            {p.src ? <button type="button" aria-label={`Enlarge ${p.name}`} onClick={() => setOpen(p.id)} className="block w-full cursor-zoom-in overflow-hidden rounded-lg"><img src={p.src} alt="" className="aspect-[7/6] w-full object-cover" /></button>
              : <span className="grid aspect-[7/6] w-full place-items-center rounded-lg bg-sunken text-muted"><FileText size={32} aria-hidden /></span>}
            <div className="mt-1.5 flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={p.name}>{p.name}</p>
                {onRemove && <p className="text-[13px] leading-snug text-muted">{p.by}<br />{p.at}</p>}
              </div>
              {onRemove && <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onRemove(p)} className="-mr-1 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink max-md:size-11"><Trash2 size={15} aria-hidden /></button>}
            </div>
          </li>
        ))}
      </ul>
      {open && screen && <PhotoViewer screen={screen} photos={photos.filter((p) => p.src)} id={open} onMove={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}

function Photos({ store }: { store: Store }) {
  const input = useRef<HTMLInputElement>(null)
  const { photos } = store.estimate
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) store.addPhotos(e.dataTransfer.files) }}>
      <PhotoGrid photos={photos} onRemove={(p) => { store.patch({ photos: photos.filter((x) => x.id !== p.id) }); store.say(`${p.name} removed`, (e) => ({ ...e, photos })) }} />
      <input ref={input} type="file" multiple hidden accept="image/*,.pdf" onChange={(e) => { if (e.target.files?.length) store.addPhotos(e.target.files); e.target.value = '' }} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="max-md:h-11" onClick={() => input.current?.click()}><Upload size={16} aria-hidden />Add photos or files</Button>
        {photos.length > 0 && <Button className="max-md:h-11" onClick={() => store.outOfScope('Sharing photos')}><Share2 size={16} aria-hidden />Share</Button>}
      </div>
    </div>
  )
}

function ActivityLog({ store }: { store: Store }) {
  const [note, setNote] = useState('')
  const add = () => { if (note.trim()) store.addActivity(`Note: ${note.trim()}`); setNote('') }
  return (
    <div className="max-w-[72ch]">
      <div className="flex gap-2">
        <input aria-label="Add a note" value={note} maxLength={280} placeholder="Add a note for the team" onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()}
          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 placeholder:text-muted hover:border-line-strong max-md:h-11 max-md:text-base" />
        <Button onClick={add} className="max-md:h-11">Add note</Button>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {store.estimate.activity.map((a) => (
          <li key={a.id} className="flex flex-wrap justify-between gap-x-4 py-2"><span className="min-w-0 break-words">{a.what}</span><span className="text-[13px] text-muted">{a.by} · {a.at}</span></li>
        ))}
      </ul>
    </div>
  )
}

/** Set once per estimate, so it sits below the work. */
export function Extras({ store }: { store: Store }) {
  const e = store.estimate
  return (
    <div className="border-b border-line">
      <Fold open title="Message to customer" hint={e.message.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')}><MessageEditor store={store} /></Fold>
      <Fold open title="Photos and files" hint={`${e.photos.length} files`}><Photos store={store} /></Fold>
      <Fold open title="Activity" hint={`${e.activity.length} entries`}><ActivityLog store={store} /></Fold>
      <Fold title="Terms" hint="Prices valid 30 days">
        <p className="max-w-[70ch] leading-relaxed">Prices valid 30 days. System installations include permit, haul-away of the old equipment and a workmanship guarantee of 2 years. Financing available with approved credit.</p>
        <button type="button" className="min-h-10 font-medium text-brand-text underline-offset-4 hover:underline" onClick={() => store.outOfScope('Editing terms')}>Edit in Settings</button>
      </Fold>
      <Fold title="Customer" hint="(801) 555-1964">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5">
          {[['Phone', '(801) 555-1964'], ['Email', 'jorgensen.amanda@example.com'], ['Address', '522 W 2600 S, Taylorsville, UT 84118'], ['Job', '#17067']].map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words">{v}</dd></div>
          ))}
        </dl>
      </Fold>
    </div>
  )
}
