import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Monitor, Moon, RotateCcw, Smartphone, Sun } from 'lucide-react'
import './index.css'
import { useEstimate, type Store } from './store'
import { Desktop } from './Desktop'
import { Phone } from './Phone'
import { cx } from './ui'

const root = document.documentElement
const startsDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)

function useWidth() {
  const [w, set] = useState(innerWidth)
  useEffect(() => { const f = () => set(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return w
}

/** Scrolls the focused field into its own panel. Moving only that panel keeps the rest of the page in place. */
function revealField() {
  const field = document.activeElement
  if (!(field instanceof HTMLElement) || !field.matches('input, textarea, [contenteditable]')) return
  let box = field.parentElement
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
  if (!box) return
  const f = (field.closest('label') ?? field).getBoundingClientRect(), b = box.getBoundingClientRect(), gap = 16
  if (f.bottom + gap > b.bottom) box.scrollTop += Math.min(f.bottom + gap - b.bottom, f.top - gap - b.top)
  else if (f.top - gap < b.top) box.scrollTop -= b.top + gap - f.top
}

/** Phone keyboards cover the page without resizing it, so the app takes the size of what is still visible. */
function useVisibleArea() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let last = vv.height
    const fit = () => {
      if (vv.scale > 1.01) return // Zoomed in by hand: leave the layout alone.
      root.style.setProperty('--visible-height', `${vv.height}px`)
      root.style.setProperty('--visible-top', `${vv.offsetTop}px`)
      if (vv.height < last) requestAnimationFrame(revealField)
      last = vv.height
    }
    // Moving to another field while the keyboard is already open.
    const focus = () => { if (vv.height < innerHeight - 100) requestAnimationFrame(revealField) }
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    addEventListener('focusin', focus)
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); removeEventListener('focusin', focus) }
  }, [])
}

function App() {  const store = useEstimate()
  const width = useWidth()
  useVisibleArea()
  const [view, setView] = useState<'desktop' | 'phone'>('desktop')
  const [dark, setDark] = useState(startsDark)
  useEffect(() => { root.classList.toggle('dark', dark) }, [dark])

  const realPhone = width < 600
  const fitsDesktop = width >= 1080
  const phone = !fitsDesktop || view === 'phone'
  const seg = (on: boolean) => cx('flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium', on ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-x-0 top-[var(--visible-top,0px)] flex h-[var(--visible-height,100dvh)] flex-col">
        <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-canvas px-3 text-[13px] text-muted">
          <span className="min-w-0 flex-1 truncate">Prototype with sample data. The layout adapts to your screen on its own; Screen size is only for reviewing.</span>
          {fitsDesktop && (
            <div role="group" aria-label="Screen size" className="flex items-center rounded-lg bg-line p-0.5"><span className="px-2">Screen size</span>
              <button type="button" aria-pressed={!phone} onClick={() => setView('desktop')} className={seg(!phone)}><Monitor size={15} aria-hidden />Desktop</button>
              <button type="button" aria-pressed={phone} onClick={() => setView('phone')} className={seg(phone)}><Smartphone size={15} aria-hidden />Phone</button>
            </div>
          )}
          <button type="button" onClick={() => setDark(!dark)} className="flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium hover:text-ink">
            {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}{dark ? 'Light' : 'Dark'}
          </button>
          <button type="button" aria-label="Reset the estimate" title="Reset" onClick={store.reset} className="grid size-9 shrink-0 place-items-center rounded-md hover:text-ink"><RotateCcw size={15} aria-hidden /></button>
        </div>
        <div className="relative min-h-0 flex-1">
          {!phone ? <Desktop store={store} /> : realPhone ? <Phone store={store} /> : (
            <div className="grid h-full place-items-center p-4">
              <div className="h-full max-h-[844px] w-[390px] overflow-hidden rounded-[28px] border border-line-strong bg-surface shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"><Phone store={store} /></div>
            </div>
          )}
          <Toast store={store} phone={phone} />
        </div>
      </div>
    </MotionConfig>
  )
}

function Toast({ store, phone }: { store: Store; phone: boolean }) {
  const n = store.notice
  return (
    <div role="status" className={cx('pointer-events-none absolute z-20 flex', phone ? 'inset-x-0 bottom-28 justify-center px-4' : 'bottom-6 right-6 justify-end')}>
      <AnimatePresence>
        {n && (
          <motion.div key={n.k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="pointer-events-auto absolute bottom-0 flex min-h-11 max-w-[358px] items-center gap-3 rounded-lg bg-ink px-4 py-2 text-sm text-surface shadow-[0_8px_24px_-6px_rgb(0_0_0/0.4)] min-[1080px]:w-max">
            <span>{n.text}</span>
            {n.undo && <button type="button" onClick={store.undo} className="min-h-9 shrink-0 px-1 font-semibold underline underline-offset-4">Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
