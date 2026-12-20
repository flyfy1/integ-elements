// Single source of truth for enabled site languages. Shared by the app and scripts/prerender.ts.
export type Lang = 'en' | 'zh' | 'ja' | 'es' | 'id'
export const LANGS: readonly Lang[] = ['en', 'zh', 'ja', 'es', 'id'] as const

export type LangMeta = {
  htmlLang: string
  hreflang: string
  ogLocale: string
  prefix: string
  short: string
  native: string
}

export const LANG_META: Record<Lang, LangMeta> = {
  en: { htmlLang: 'en', hreflang: 'en', ogLocale: 'en_US', prefix: '', short: 'EN', native: 'English' },
  zh: { htmlLang: 'zh-Hans', hreflang: 'zh-Hans', ogLocale: 'zh_CN', prefix: '/zh', short: '中文', native: '中文' },
  ja: { htmlLang: 'ja', hreflang: 'ja', ogLocale: 'ja_JP', prefix: '/ja', short: '日本語', native: '日本語' },
  es: { htmlLang: 'es', hreflang: 'es', ogLocale: 'es_ES', prefix: '/es', short: 'ES', native: 'Español' },
  id: { htmlLang: 'id', hreflang: 'id', ogLocale: 'id_ID', prefix: '/id', short: 'ID', native: 'Bahasa Indonesia' },
}

export const isLang = (s: string): s is Lang => (LANGS as readonly string[]).includes(s)
export const langPrefix = (l: Lang) => LANG_META[l].prefix
export const pick = <T,>(rec: Record<Lang, T>, l: Lang): T => rec[l]
