import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bold, ChevronRight, FileText, Italic, List, Sparkles, Trash2, Upload } from 'lucide-react'
import { Button } from './ui'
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

function Photos({ store }: { store: Store }) {
  const input = useRef<HTMLInputElement>(null)
  const { photos } = store.estimate
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) store.addPhotos(e.dataTransfer.files) }}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-5">
        {photos.map((p) => (
          <li key={p.id} className="min-w-0">
            {p.src ? <img src={p.src} alt={p.name} className="aspect-[7/6] w-full rounded-lg object-cover" />
              : <span className="grid aspect-[7/6] w-full place-items-center rounded-lg bg-sunken text-muted"><FileText size={32} aria-hidden /></span>}
            <div className="mt-1.5 flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={p.name}>{p.name}</p>
                <p className="text-[13px] leading-snug text-muted">{p.by}<br />{p.at}</p>
              </div>
              <button type="button" aria-label={`Remove ${p.name}`} className="-mr-1 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink max-md:size-11"
                onClick={() => { store.patch({ photos: photos.filter((x) => x.id !== p.id) }); store.say(`${p.name} removed`, (e) => ({ ...e, photos })) }}><Trash2 size={15} aria-hidden /></button>
            </div>
          </li>
        ))}
      </ul>
      <input ref={input} type="file" multiple hidden accept="image/*,.pdf" onChange={(e) => { if (e.target.files?.length) store.addPhotos(e.target.files); e.target.value = '' }} />
      <Button className="mt-4 max-md:h-11" onClick={() => input.current?.click()}><Upload size={16} aria-hidden />Add photos or files</Button>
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
