import { SISTERS, SISTER_TITLE, sisterName } from '../sister'
import type { Lang } from '../data'
import { track } from '../analytics'

// "More from Integ Life": plain outbound links (no nofollow) in footers and the phone "more" sheet. New tab keeps this page alive so GA's batched sister_click is sent.
// The old pop-up menu in the desktop controls row is gone: the @integ-life/ui family bar's product switcher covers it.
export function Sister({ lang }: { lang: Lang; variant?: 'row' }) {
  const title = SISTER_TITLE[lang]
  return (
    <nav className="sister-row" aria-label={title}><span className="sister-t">{title}</span>{SISTERS.map(s => (
      <a key={s.id} href={s.url} target="_blank" rel="noopener" title={s.about} onClick={() => track('sister_click', { site: s.id })}>{sisterName(s, lang)}</a>
    ))}</nav>
  )
}
