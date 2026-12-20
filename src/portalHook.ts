// Portal hook (main bundle, kept tiny): silicon's symbol on its detail page leads to smash.integ.life (glass is
// silicon dioxide). Same pattern as the integ.life toys' portals, in elements' own small copy: the 2nd tap on
// the symbol shows a label under it for about 4 s; only a tap on the label leaves, in the same tab, with
// ?from=elements-si-1. Everything else (caps, copy, the label, GA) is in the lazy chunk portal.ts.

/** performance.now() of the first touch on this page (the label's 20 s warm-up counts from it) */
export let firstTouch = 0
addEventListener('pointerdown', () => void (firstTouch ||= performance.now()), { capture: true, passive: true })

let mod: Promise<typeof import('./portal')> | null = null
/** the symbol was tapped: the chunk counts the taps, checks the caps and maybe shows the label */
import type { Lang } from './locales'
export const offerPortal = (badge: HTMLElement, box: HTMLElement, lang: Lang) => {
  // the tap's own time: two quick taps before the chunk arrives still count as two
  const t = performance.now()
  void (mod ||= import('./portal')).then((m) => m.offer(badge, box, lang, t), () => (mod = null))
}
/** another element or the card closing: the label goes at once and the tap count starts over */
export const closePortal = () => void mod?.then((m) => m.close(), () => {})
