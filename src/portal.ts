// Portal to smash.integ.life from silicon's symbol (a lazy chunk; spec /tmp/agent-tasks/portals/design.md, link 12).
// elements' own small copy of the toys' portals.ts + Portal.tsx (it is outside their shared-file sync), same rules:
// - the symbol keeps its own behaviour; on its 2nd tap (taps >= 300 ms apart) a lab label shows under it for 3.6 s
// - never a modal: no backdrop, never takes focus; inert for its first 350 ms; any gesture outside it, the page
//   hidden, Back (bfcache) or Esc sends it away; hover or focus pauses its clock; Tab reaches it (inside the card)
// - caps: 20 s after the first touch; once per session (at most 2 per session, 90 s apart); ignored twice: 30 days
//   on this device; storage blocked: 1 per page load. ?portal=1 (as first loaded) skips the warm-up and the rest.
// - a plain same-tab <a href> with ?from=elements-si-1; smash strips `from` and shows its arrival tag
// GA (elements' own property): portal_show / portal_go {to, obj, hop}, enums and one digit only.
import { track } from './analytics'
import { firstTouch } from './portalHook'
import type { Lang } from './locales'

const TO = 'smash'
const OBJ = 'si'
const KEY = 'elements-si'
const HOST = 'smash.integ.life'
const HREF = `https://${HOST}/?from=${KEY}-1`
const EV = { to: TO, obj: OBJ, hop: 1 }

/** [joke (set-up \n punch), verb, accessible name]; the label writes the last line itself: `verb · host →` */
const COPY: Record<Lang, readonly [string, string, string]> = {
  zh: ['玻璃的前身。\n实验室不让砸，隔壁让。', '去砸', `打开砸玻璃（${HOST}）`],
  en: ['Glass is made of this.\nNo smashing in the lab.', 'Smash', `Open Glass Smash (${HOST})`],
  ja: ['ガラスの材料。\n実験室では割れません。', '割りに行く', `ガラス割りを開く（${HOST}）`],
  es: ['De esto se hace el vidrio.\nAquí no se rompe nada.', 'Romper', `Abrir Romper cristal (${HOST})`],
  id: ['Bahan pembuat kaca.\nDi lab tidak boleh dipecah.', 'Pecahkan', `Buka Pecahkan kaca (${HOST})`],
}

// ---------- the caps ----------

const now = () => performance.now()
const DAY = 864e5
const DEBUG = (() => {
  try {
    return /[?&]portal=1(&|$)/.test(new URL((performance.getEntriesByType('navigation')[0] as PerformanceEntry | undefined)?.name || location.href).search)
  } catch {
    return false
  }
})()
const mem: Record<string, string> = {}
let blocked = false
function get<T>(s: 'session' | 'local', k: string, d: T): T {
  try {
    const v = (s === 'local' ? localStorage : sessionStorage).getItem(k)
    return v ? (JSON.parse(v) as T) : d
  } catch {
    blocked = true
    return mem[s + k] ? (JSON.parse(mem[s + k]) as T) : d
  }
}
function set(s: 'session' | 'local', k: string, v: unknown) {
  const j = JSON.stringify(v)
  try {
    ;(s === 'local' ? localStorage : sessionStorage).setItem(k, j)
  } catch {
    blocked = true
    mem[s + k] = j
  }
}
/** this page session: objects shown, labels shown, Date.now() of the last */
interface Sess { o: string[]; n: number; at: number }
/** this device, per object: [ignored in a row, resting until (Date.now())] */
type Dev = Record<string, [number, number]>
let shownThisLoad = 0

function gates(soft: boolean): boolean {
  if (!DEBUG && (!firstTouch || now() - firstTouch < 20e3)) return false
  const s = get<Sess>('session', 'portal.s', { o: [], n: 0, at: 0 })
  if (s.o.includes(KEY) || s.n >= 2 || Date.now() - s.at < 90e3) return false
  if (blocked && shownThisLoad >= 1) return false
  const d = get<Dev>('local', 'portal', {})[KEY]
  if (!DEBUG && d && d[1] > Date.now()) return false
  if (!soft) return true
  // a quiet second first: no finger down, none in the last 1 s; no text box or menu in use
  const busy = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || !!document.querySelector('dialog.il-dialog[open]')
  return !down && now() - lastUp >= 300 && now() - lastDown >= 1000 && !busy
}
function shown() {
  const s = get<Sess>('session', 'portal.s', { o: [], n: 0, at: 0 })
  s.o.push(KEY)
  s.n++
  s.at = Date.now()
  set('session', 'portal.s', s)
  shownThisLoad++
  track('portal_show', EV)
}
/** tapped: a tap link stays open (the player knows the door is there); ignored twice: 30 days */
function after(went: boolean) {
  const all = get<Dev>('local', 'portal', {})
  const d = all[KEY] || [0, 0]
  all[KEY] = went ? [0, 0] : d[0] + 1 >= 2 ? [0, Date.now() + 30 * DAY] : [d[0] + 1, d[1]]
  set('local', 'portal', all)
}

// ---------- input the gates read ----------

let down = false
let lastUp = -1e9
let lastDown = -1e9
let touchAt: [number, number] | null = null
addEventListener('pointerdown', (e) => ((down = true), (lastDown = now()), (touchAt = [e.clientX, e.clientY])), true)
addEventListener('pointerup', (e) => ((down = false), (lastUp = now()), (touchAt = [e.clientX, e.clientY])), true)
addEventListener('pointercancel', () => ((down = false), (lastUp = now())), true)

// ---------- offer ----------

let taps = 0
let tapAt = -1e9
let waiting = 0
let leave: ((ms: number) => void) | null = null

/** The symbol was tapped. On the 2nd tap (and every one after, until it shows) wait up to 3 s for a quiet moment. */
export function offer(badge: HTMLElement, box: HTMLElement, lang: Lang, at = now()) {
  if (leave || waiting) return
  if (at - tapAt >= 300) taps++
  tapAt = at
  if (taps < 2 || !gates(false)) return
  const until = now() + 3000
  const tick = () => {
    waiting = 0
    if (!badge.isConnected || now() > until || !gates(false)) return
    if (!gates(true)) return void (waiting = window.setTimeout(tick, 100))
    label(badge, box, lang)
  }
  waiting = window.setTimeout(tick, 300)
}

/** another element, or the card closing: gone at once (not an ignore), and the count starts over */
export function close() {
  clearTimeout(waiting)
  waiting = 0
  taps = 0
  leave?.(-1)
}

// ---------- the label ----------

const LIFE = 3600
const reduced = () => document.documentElement.classList.contains('reduce') || matchMedia('(prefers-reduced-motion: reduce)').matches

function label(badge: HTMLElement, box: HTMLElement, lang: Lang) {
  const [text, verb, name] = COPY[lang]
  const rm = reduced()
  // a layer over the card (the card is transformed, so the label is placed inside it, not `fixed`), live region
  const layer = document.createElement('div')
  layer.setAttribute('aria-live', 'polite')
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6'
  const a = document.createElement('a')
  a.href = HREF
  a.setAttribute('aria-label', name)
  a.dataset.portal = ''
  a.style.cssText = [
    'position:absolute;display:block;box-sizing:border-box;max-width:280px;min-height:44px;padding:8px 14px 8px 28px',
    'border-radius:4px;text-decoration:none;font-size:14px;line-height:1.35;pointer-events:none;-webkit-tap-highlight-color:transparent;outline-offset:3px',
    // the card's own colours: its navy surface tinted with the category colour, a category-coloured edge (as the badge)
    'background:linear-gradient(160deg,color-mix(in srgb,var(--c) 22%,var(--surface)),color-mix(in srgb,var(--c) 10%,var(--surface)))',
    'border:1px solid color-mix(in srgb,var(--c) 70%,transparent);color:var(--text);box-shadow:0 6px 18px -6px #000,0 0 18px -8px var(--c)',
    `opacity:0;transform:${rm ? '' : 'translateY(-6px) '}rotate(2deg);transform-origin:12px 50%`,
    rm ? 'transition:opacity 120ms linear' : 'transition:opacity 300ms ease-out,transform 300ms ease-out',
  ].join(';')
  // the lab label: a punched hole and its string to the symbol, the joke, then `verb · host →` in the label's mono
  a.innerHTML =
    '<span aria-hidden="true" data-hole style="position:absolute;left:10px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:8px;border:1px solid var(--c);opacity:.7;box-sizing:border-box"></span>' +
    '<svg aria-hidden="true" width="1" height="1" style="position:absolute;left:14px;top:50%;overflow:visible"><path fill="none" stroke="var(--c)" stroke-opacity=".55" stroke-width="1"/></svg>' +
    '<span style="display:block;font-weight:500;white-space:pre-line"></span>' +
    '<span lang="en" style="display:block;margin-top:2px;font:500 12px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;color:color-mix(in srgb,var(--c) 55%,white);opacity:.85"></span>'
  const [, , t1, t2] = a.children as unknown as HTMLElement[]
  t1.textContent = text
  t2.textContent = `${verb} · ${HOST} →`
  if (lang === 'zh') t1.lang = 'zh-CN'
  else if (lang !== 'en') t1.lang = lang
  box.append(layer)

  // under the symbol, its left edge with the badge's; 56 px clear of the last touch; inside the card
  const br = badge.getBoundingClientRect()
  const cr = box.getBoundingClientRect()
  let y = br.bottom - cr.top + 14
  if (touchAt) y = Math.max(y, touchAt[1] - cr.top + 56)
  const x = Math.max(8, br.left - cr.left)
  a.style.left = x + 'px'
  a.style.top = y + 'px'
  a.style.maxWidth = Math.min(280, cr.width - x - 12) + 'px'
  // the string, from the hole up to the bottom of the badge (at most 60 px of it)
  requestAnimationFrame(() => {
    layer.append(a)
    // narrow phones: never over a button of the card (the play buttons to its right); narrower, it wraps instead
    for (let i = 0; i < 2; i++) {
      const r = a.getBoundingClientRect()
      for (const b of box.querySelectorAll('button')) {
        const q = b.getBoundingClientRect()
        if (q.width && q.left > r.left + 120 && q.left < r.right + 8 && q.right > r.left && q.top < r.bottom + 8 && q.bottom > r.top - 8)
          a.style.maxWidth = Math.min(parseFloat(a.style.maxWidth), q.left - 10 - r.left) + 'px'
      }
    }
    const H = a.offsetHeight
    const dx = br.left + br.width / 2 - cr.left - (x + 14)
    const dy = br.bottom - 4 - cr.top - (y + H / 2)
    const k = Math.min(1, 60 / Math.max(1, Math.hypot(dx, dy)))
    a.querySelector('path')!.setAttribute('d', `M0,0 Q${dx * k * 0.5 - 8},${dy * k * 0.5} ${dx * k},${dy * k}`)
    requestAnimationFrame(() => {
      a.style.opacity = '1'
      a.style.transform = 'rotate(2deg)'
    })
  })
  shown()

  let went = false
  let left = LIFE
  let from = now()
  let tm = 0
  let paused = false
  let armed = false
  let early = false
  const run = () => {
    from = now()
    tm = window.setTimeout(() => go(rm ? 120 : 400), left)
  }
  /** ms < 0: removed at once, no fade (another element, the card closing) */
  const go = (ms: number) => {
    if (leave !== go) return
    leave = null
    clearTimeout(tm)
    clearTimeout(arm)
    removeEventListener('pointerdown', onDown, true)
    document.removeEventListener('visibilitychange', onVis)
    removeEventListener('pageshow', onBack)
    removeEventListener('keydown', onKey, true)
    a.style.pointerEvents = 'none'
    a.style.opacity = '0'
    // never seen fairly (a tap in its inert first 350 ms, or the card went): not an ignore
    if (!went && !early && ms >= 0) after(false)
    if (ms < 0) layer.remove()
    else setTimeout(() => layer.remove(), ms)
    taps = 0
  }
  leave = go
  run()
  const arm = window.setTimeout(() => ((armed = true), (a.style.pointerEvents = 'auto')), 350)
  const onDown = (e: PointerEvent) => {
    if (a.contains(e.target as Node)) return
    if (!armed) early = true
    go(200)
  }
  const onVis = () => document.hidden && go(200)
  const onBack = (e: PageTransitionEvent) => e.persisted && go(0)
  // Esc sends the label away and nothing else (the card stays open)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopImmediatePropagation()
    go(200)
  }
  addEventListener('pointerdown', onDown, true)
  document.addEventListener('visibilitychange', onVis)
  addEventListener('pageshow', onBack)
  addEventListener('keydown', onKey, true)
  const pause = () => {
    if (paused || leave !== go) return
    paused = true
    clearTimeout(tm)
    left -= now() - from
  }
  const resume = () => {
    if (!paused || leave !== go || a.matches(':hover') || a === document.activeElement) return
    paused = false
    left = Math.max(left, 1200)
    run()
  }
  a.addEventListener('focus', pause)
  a.addEventListener('mouseenter', pause)
  a.addEventListener('blur', resume)
  a.addEventListener('mouseleave', resume)
  // same tab; GA's queue goes out with the page (gtag flushes on page hide)
  a.addEventListener('click', () => {
    went = true
    track('portal_go', EV)
    after(true)
  })
}
