// prerender + SEO (after `vite build`, free, no network). Writes into dist/:
//  /, /zh/, /ja/, /es/, /id/, /element/<slug>/ ×118 ×5, /tricky/ /quiz/ /practice/ /about/ (×5),
//  US-spelling redirects, 404.html, sitemap.xml (with per-page lastmod tracking), robots.txt,
//  manifest.webmanifest, llms.txt, sw.js.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { ROOT } from './lib/manifest.ts'
import { SISTERS, SISTER_TITLE, sisterName } from '../src/sister.ts'
import { LANGS, LANG_META, langPrefix, type Lang } from '../src/locales.ts'

type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const SITE = 'https://elements.integ.life'
const DIST = join(ROOT, 'dist')
const tpl = readFileSync(join(DIST, 'index.html'), 'utf8')
const els: Any[] = JSON.parse(readFileSync(join(ROOT, 'data/elements.json'), 'utf8'))
const localeNames: Record<string, { ja?: string; es?: string; id?: string }> = existsSync(join(ROOT, 'data/locales/names.json'))
  ? (JSON.parse(readFileSync(join(ROOT, 'data/locales/names.json'), 'utf8')).names ?? {})
  : {}
const tier1: Record<string, Any> = existsSync(join(ROOT, 'data/tier1.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'data/tier1.json'), 'utf8'))
  : {}
const img: Any = existsSync(join(ROOT, 'data/image-manifest.json')) ? JSON.parse(readFileSync(join(ROOT, 'data/image-manifest.json'), 'utf8')) : { assets: {} }
const aud: Any = existsSync(join(ROOT, 'data/audio-manifest.json')) ? JSON.parse(readFileSync(join(ROOT, 'data/audio-manifest.json'), 'utf8')) : { assets: {} }
const LASTMOD_PATH = join(ROOT, 'data/lastmod.json')
const prevLastmod: Record<string, { hash: string; date: string }> = existsSync(LASTMOD_PATH) ? JSON.parse(readFileSync(LASTMOD_PATH, 'utf8')) : {}
const nextLastmod: Record<string, { hash: string; date: string }> = {}
const today = new Date().toISOString().slice(0, 10)
const BASE_LASTMOD = '2026-12-10'

const CAT: Record<string, Record<Lang, string>> = {
  alkali: { en: 'Alkali metal', zh: '碱金属', ja: 'アルカリ金属', es: 'Metal alcalino', id: 'Logam alkali' },
  'alkaline-earth': { en: 'Alkaline earth metal', zh: '碱土金属', ja: 'アルカリ土類金属', es: 'Metal alcalinotérreo', id: 'Logam alkali tanah' },
  transition: { en: 'Transition metal', zh: '过渡金属', ja: '遷移金属', es: 'Metal de transición', id: 'Logam transisi' },
  'post-transition': { en: 'Post-transition metal', zh: '后过渡金属', ja: '卑金属', es: 'Metal del bloque p', id: 'Logam pascatransisi' },
  metalloid: { en: 'Metalloid', zh: '类金属', ja: '半金属', es: 'Metaloide', id: 'Metaloid' },
  nonmetal: { en: 'Nonmetal', zh: '非金属', ja: '非金属', es: 'No metal', id: 'Nonlogam' },
  halogen: { en: 'Halogen', zh: '卤素', ja: 'ハロゲン', es: 'Halógeno', id: 'Halogen' },
  'noble-gas': { en: 'Noble gas', zh: '稀有气体', ja: '貴ガス', es: 'Gas noble', id: 'Gas mulia' },
  lanthanide: { en: 'Lanthanide', zh: '镧系元素', ja: 'ランタノイド', es: 'Lantánido', id: 'Lantanida' },
  actinide: { en: 'Actinide', zh: '锕系元素', ja: 'アクチノイド', es: 'Actínido', id: 'Aktinida' },
}

const SITE_NAME: Record<Lang, string> = {
  en: 'Say the Elements',
  zh: '元素怎么读',
  ja: '元素の英語発音',
  es: 'Pronuncia los Elementos',
  id: 'Ucapkan Nama Unsur',
}

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const v = (e: Any, a: 'us' | 'uk') => (e.review.ipa[a] === 'two-source' && e.ipa[a] ? e.ipa[a] as string : null)
const both = (e: Any) => (e.name.us !== e.name.uk ? `${e.name.uk} / ${e.name.us}` : e.name.iupac)
const audioUrl = (e: Any, a: string, k = '') => `${SITE}/audio/${a}/${e.slug}${k}.mp3`
const audioQa = (e: Any, a: 'us' | 'uk') => aud.assets?.[`${a}/${e.slug}.name`]?.qa?.machine ?? 'pass'
const ipaPhrase = (e: Any) => {
  const us = v(e, 'us'), uk = v(e, 'uk')
  if (us && uk && us === uk) return `/${us}/ (US and UK)`
  return [us ? `US /${us}/` : '', uk ? `UK /${uk}/` : ''].filter(Boolean).join(', ')
}
const localName = (e: Any, lang: Lang): string => {
  if (lang === 'zh') return e.zh.name
  if (lang === 'en') return both(e)
  return localeNames[e.slug]?.[lang] || e.name.iupac
}

function trackLastmod(path: string, bodyHash: string): string {
  const prev = prevLastmod[path]
  if (prev && prev.hash === bodyHash) {
    nextLastmod[path] = prev
    return prev.date
  }
  const date = prev ? today : (existsSync(LASTMOD_PATH) ? today : BASE_LASTMOD)
  nextLastmod[path] = { hash: bodyHash, date }
  return date
}

// Keep static footers on element/home pages topically focused (home + knowledge only).
// Unrelated game/toy sister links live on the About page.
const FOOTER_SISTERS = SISTERS.filter(x => x.id === 'home' || x.id === 'visual')
const sisterFooter = (lang: Lang) => `<footer id="static-foot"><p>${SISTER_TITLE[lang]}${lang === 'zh' || lang === 'ja' ? '：' : ':'} ${FOOTER_SISTERS.map(x => `<a href="${x.url}">${esc(sisterName(x, lang))}</a>`).join(' ')}</p></footer>`
const SAME_AS = FOOTER_SISTERS.map(x => x.url)
const ORG = { '@type': 'Organization', name: 'Integ Life', url: 'https://integ.life/', sameAs: SAME_AS }

function page(o: { subPath: string; lang: Lang; title: string; desc: string; og: string; ogAlt: string; jsonld: unknown[]; body: string; keywords?: string }): string {
  const path = `${langPrefix(o.lang)}${o.subPath}`
  const url = SITE + path
  const alternates = LANGS.map(l => `<link rel="alternate" hreflang="${LANG_META[l].hreflang}" href="${SITE}${langPrefix(l)}${o.subPath}" />`).join('\n    ')
  const ogAlternates = LANGS.filter(l => l !== o.lang).map(l => `<meta property="og:locale:alternate" content="${LANG_META[l].ogLocale}" />`).join('\n    ')
  const head = `<title>${esc(o.title)}</title>
    <meta name="description" content="${esc(o.desc)}" />
    ${o.keywords ? `<meta name="keywords" content="${esc(o.keywords)}" />` : ''}
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${url}" />
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${SITE}${o.subPath}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Say the Elements · 元素怎么读" />
    <meta property="og:title" content="${esc(o.title)}" />
    <meta property="og:description" content="${esc(o.desc)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}${o.og}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(o.ogAlt)}" />
    <meta property="og:locale" content="${LANG_META[o.lang].ogLocale}" />
    ${ogAlternates}
    <meta name="twitter:card" content="summary_large_image" />
    <script>document.documentElement.classList.add('js')</script>
    ${o.jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n    ')}`
  const html = tpl
    .replace('<html lang="en">', `<html lang="${LANG_META[o.lang].htmlLang}">`)
    .replace('<!--HEAD-->', head)
    .replace('<!--STATIC-->', `<main id="static">${o.body}</main>\n${sisterFooter(o.lang)}`)
  const dir = join(DIST, path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
  const contentHash = createHash('sha256').update(o.title + '\n' + o.desc + '\n' + o.body).digest('hex').slice(0, 16)
  return trackLastmod(path, contentHash)
}

const STATIC_CSS = `<style>.js #static,.js #static-foot{display:none}#static-foot{max-width:760px;margin:0 auto;padding:0 20px 40px;font:14px/1.6 system-ui,sans-serif;color:#93A0BD}#static-foot a{color:#7CF5D4;margin-right:14px}#static{max-width:760px;margin:0 auto;padding:24px 20px 60px;font:16px/1.6 system-ui,sans-serif;color:#EAF0FF}#static a{color:#7CF5D4}#static img{max-width:100%;height:auto;border-radius:12px}#static .ipa{font-family:'Noto Sans','Lucida Grande',sans-serif}#static ul.els{columns:3;padding-left:18px}#static table{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px}#static th,#static td{border:1px solid #26324d;padding:6px 8px;text-align:left}#static th{background:#0f172a}#static .qa-note{color:#fbbf24;font-size:13px}</style>`

const UI = {
  backHome: { en: '← Say the Elements: the periodic table that talks', zh: '← 元素怎么读：会发音的元素周期表', ja: '← 元素の英語発音：音で聴く周期表', es: '← Pronuncia los Elementos: tabla periódica con audio', id: '← Ucapkan Nama Unsur: tabel periodik bersuara' },
  backTable: { en: 'Back to the table', zh: '回到周期表', ja: '周期表に戻る', es: 'Volver a la tabla', id: 'Kembali ke tabel' },
  slow: { en: 'slow', zh: '慢速', ja: 'ゆっくり', es: 'lento', id: 'lambat' },
  unverified: { en: 'IPA not verified', zh: '读音未核实', ja: '発音未確認', es: 'sin verificar', id: 'belum terverifikasi' },
  example: { en: 'Example', zh: '例句', ja: '例文', es: 'Ejemplo', id: 'Contoh' },
  traps: { en: 'Watch out', zh: '容易读错', ja: '注意点', es: 'Ojo con esto', id: 'Waspada' },
  fact: { en: 'Did you know', zh: '你知道吗', ja: '豆知識', es: '¿Sabías que…?', id: 'Tahukah kamu' },
  ety: { en: 'Where the name comes from', zh: '名字的来历', ja: '名前の由来', es: 'Origen del nombre', id: 'Asal nama' },
  faq: { en: 'FAQ', zh: '常见问题', ja: 'よくある質問', es: 'Preguntas frecuentes', id: 'Pertanyaan umum' },
  all118: { en: 'All 118 elements', zh: '全部 118 个元素', ja: '全 118 元素', es: 'Los 118 elementos', id: 'Semua 118 unsur' },
  tricky: { en: 'Tricky names', zh: '易错元素', ja: '間違えやすい元素', es: 'Nombres difíciles', id: 'Nama sulit' },
  quiz: { en: 'Listening quiz', zh: '听音测验', ja: '聞き取りクイズ', es: 'Cuestionario', id: 'Kuis dengar' },
  practice: { en: 'Listen and repeat', zh: '跟读练习', ja: 'シャドーイング', es: 'Escucha y repite', id: 'Dengar dan ulangi' },
  about: { en: 'About and sources', zh: '关于与来源', ja: 'このサイトについて', es: 'Acerca de', id: 'Tentang dan sumber' },
} satisfies Record<string, Record<Lang, string>>

const audioBlock = (e: Any, a: 'us' | 'uk', lang: Lang) => {
  const ipa = v(e, a)
  const qa = audioQa(e, a)
  const qaWarn = qa !== 'pass'
    ? ` <span class="qa-note">${lang === 'zh' ? '（自动转写提示：建议人工复听）' : '(automated check flagged this clip for review)'}</span>`
    : ''
  const nameA = a === 'us' ? e.name.us : e.name.uk
  const label = a === 'us' ? 'US' : 'UK'
  return `<p lang="en"><strong>${label} (${esc(nameA)})</strong>: ${ipa ? `<span class="ipa">/${esc(ipa)}/</span> · ${esc(e.respell[a])}` : `<em>${esc(UI.unverified[lang])}</em>`} <audio controls preload="none" src="/audio/${a}/${e.slug}.mp3"></audio> <a href="/audio/${a}/${e.slug}.slow.mp3">${esc(UI.slow[lang])}</a>${qaWarn}</p>`
}

const syllableTable = (e: Any, t1: Any | undefined) => {
  const rows: string[] = []
  for (const a of ['us', 'uk'] as const) {
    const ipa = v(e, a)
    const sylls: string[] = e.syllables?.[a] ?? []
    const stressIdx = e.syllables?.stress?.[a]
    if (!ipa && !sylls.length) {
      rows.push(`<tr><td>${a === 'us' ? 'American (US)' : 'British (UK)'}</td><td colspan="4"><em>IPA not yet verified by two dictionaries</em></td></tr>`)
      continue
    }
    const sylStr = sylls.length ? sylls.join(' · ') : '—'
    const stressLabel = sylls.length && typeof stressIdx === 'number'
      ? `${stressIdx + 1}${['st', 'nd', 'rd'][stressIdx] ?? 'th'} of ${sylls.length}`
      : '—'
    rows.push(`<tr><td>${a === 'us' ? 'American (US)' : 'British (UK)'}</td><td class="ipa">${esc(sylStr)}</td><td>${sylls.length || '—'}</td><td>${stressLabel}</td><td class="ipa">${ipa ? `/${esc(ipa)}/` : '—'} (${esc(e.respell[a] || '—')})</td></tr>`)
  }
  const symRow = t1?.symbol_read ? `<p><strong>Element symbol (${esc(e.symbol)}):</strong> ${esc(t1.symbol_read)} · Atomic number ${e.z}.</p>` : `<p><strong>Element symbol:</strong> ${esc(e.symbol)} · Atomic number ${e.z}.</p>`
  return `${symRow}<table><thead><tr><th>Accent</th><th>Syllables</th><th>Count</th><th>Primary stress</th><th>IPA &amp; respelling</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}

// Honest accent commitment for English <title> and meta description (P0-1)
function enTitleFor(e: Any) {
  const us = !!v(e, 'us'), uk = !!v(e, 'uk')
  const name = both(e)
  if (us && uk) return [`How to pronounce ${name}: pronunciation audio, US & UK IPA`, `How to pronounce ${name}: US & UK pronunciation`].find(t => t.length <= 65) ?? `How to pronounce ${name}`
  if (us) return [`How to pronounce ${name}: audio & verified US IPA`, `How to pronounce ${name}: US IPA & audio`].find(t => t.length <= 65) ?? `How to pronounce ${name}`
  if (uk) return [`How to pronounce ${name}: audio & verified UK IPA`, `How to pronounce ${name}: UK IPA & audio`].find(t => t.length <= 65) ?? `How to pronounce ${name}`
  return [`How to pronounce ${name}: US & UK audio (IPA unverified)`, `How to pronounce ${name}: pronunciation audio`].find(t => t.length <= 65) ?? `How to pronounce ${name}`
}

function enDescFor(e: Any) {
  const us = v(e, 'us'), uk = v(e, 'uk')
  const name = both(e)
  if (us && uk) {
    const lead = `${name} pronunciation: ${ipaPhrase(e)}, said ${e.respell.us}.`
    const tails = [` Hear element ${e.z} (${e.symbol}) in American and British audio, with slow speed and examples.`, ` Hear element ${e.z} (${e.symbol}) in US and UK audio.`, ` US & UK audio for element ${e.z}.`]
    return lead + (tails.find(t => (lead + t).length <= 160) ?? tails[2])
  }
  if (us) {
    const lead = `${name} pronunciation (US): /${us}/, said ${e.respell.us}.`
    return `${lead} UK IPA not yet verified; audio clips provided for element ${e.z} (${e.symbol}).`
  }
  if (uk) {
    const lead = `${name} pronunciation (UK): /${uk}/, said ${e.respell.uk}.`
    return `${lead} US IPA not yet verified; audio clips provided for element ${e.z} (${e.symbol}).`
  }
  return `Hear ${name} (element ${e.z}, ${e.symbol}) in US and UK audio. Dictionary IPA is not yet verified by two independent sources.`
}

// ---------- element pages ----------
const sitemap: { loc: string; lastmod: string; img?: string; alt?: string }[] = []
for (const [i, e] of els.entries()) {
  const prev = els[(i + 117) % 118], next = els[(i + 1) % 118]
  const us = v(e, 'us'), uk = v(e, 'uk')
  const hasImg = !!img.assets[e.slug]
  const ipaTxt = ipaPhrase(e)
  const t1 = tier1[e.slug]
  const related = els.filter(x => x.slug !== e.slug && (e.group != null ? x.group === e.group : x.category === e.category))

  for (const lang of LANGS) {
    const zh = lang === 'zh'
    const pre = langPrefix(lang)
    const subPath = `/element/${e.slug}/`
    const ln = localName(e, lang)
    const cat = CAT[e.category][lang]

    let title = ''
    let desc = ''
    let keywords = ''
    let faq: { q: string; a: string }[] = []
    let body = ''

    if (lang === 'en') {
      const name = both(e)
      title = enTitleFor(e)
      desc = enDescFor(e)
      keywords = `${e.name.iupac} pronunciation, how to say ${e.name.iupac}, ${e.name.iupac} syllables, ${e.symbol} element`
      const relatedTitle = e.group != null ? `Pronounce other group ${e.group} elements` : `Pronounce other ${cat.toLowerCase()}s`
      faq = [
        { q: `How do you pronounce ${name}?`, a: us && uk ? `${ipaTxt}${e.respell.us ? `, said ${e.respell.us}` : ''}.` : us ? `Verified US IPA is /${us}/ (${e.respell.us}). UK IPA is not yet confirmed by two dictionaries.` : uk ? `Verified UK IPA is /${uk}/ (${e.respell.uk}). US IPA is not yet confirmed by two dictionaries.` : 'Its IPA is not yet confirmed by two independent dictionaries; audio recordings are provided above.' },
        ...(t1?.mispronunciations?.[0]
          ? [{ q: `Is ${name} pronounced ${t1.mispronunciations[0].wrong}?`, a: `No. ${t1.mispronunciations[0].note}` }]
          : e.tricky?.traps?.[0] && (us || uk)
            ? [{ q: `Is it ${e.tricky.traps[0].wrong}?`, a: `No. ${e.tricky.traps[0].why_en}` }]
            : []),
        ...(t1?.spelling_variants ? [{ q: `What is the difference between ${e.name.uk} and ${e.name.us}?`, a: t1.spelling_variants.summary }] : []),
      ]
      const trapsHtml = t1?.mispronunciations?.length
        ? `<h2>Common mispronunciations of ${esc(name)}</h2><ul>${t1.mispronunciations.map((m: Any) => `<li><s lang="en">${esc(m.wrong)}</s> <span class="ipa">${esc(m.wrong_ipa)}</span> — ${esc(m.note)}</li>`).join('')}</ul>`
        : e.tricky?.traps?.length
          ? `<h2>Common mispronunciations of ${esc(name)}</h2>${e.tricky.traps.map((t: Any) => `<p><s lang="en">${esc(t.wrong)}</s> ${esc(t.why_en)}</p>`).join('')}`
          : ''
      const examplesHtml = t1?.examples?.length
        ? `<h2>Example sentences with ${esc(name)}</h2><ul>${t1.examples.map((ex: Any) => `<li><strong>${esc(ex.context)}:</strong> ${esc(ex.text)}</li>`).join('')}</ul>`
        : e.sentence
          ? `<h2>Example sentence with ${esc(name)}</h2><p lang="en">${esc(e.sentence.us)}</p>`
          : ''
      const spellingHtml = t1?.spelling_variants
        ? `<h2>Spelling variants: ${esc(e.name.uk)} vs ${esc(e.name.us)}</h2><p>${esc(t1.spelling_variants.summary)}</p><ul>${t1.spelling_variants.pairs.map((p: Any) => `<li><strong>${esc(p.label)}:</strong> ${esc(p.spelling)} — <span class="ipa">${esc(p.ipa)}</span> (${p.syllables} syllables)</li>`).join('')}</ul>`
        : ''
      const relatedTermsHtml = t1?.related_terms?.length
        ? `<h2>Related terms and compounds</h2><ul>${t1.related_terms.map((rt: Any) => `<li><strong>${esc(rt.term)}</strong>: ${esc(rt.hint)}</li>`).join('')}</ul>`
        : ''
      const ctxHtml = t1?.periodic_context
        ? `<h2>${esc(name)} in the periodic table</h2><p>${esc(t1.periodic_context)}</p>`
        : ''

      body = `${STATIC_CSS}
<nav><a href="/">${esc(UI.backHome.en)}</a> · <a href="/tricky/">Tricky element names</a> · <a href="/quiz/">Listening quiz</a></nav>
<article>
<h1>How to pronounce ${esc(name)}</h1>
<p>Element ${e.z}, symbol ${esc(e.symbol)}, ${esc(cat.toLowerCase())}. (Chinese name: ${esc(e.zh.name)}, ${esc(e.zh.pinyin)}.)</p>
<h2>${esc(e.name.us)} pronunciation in American English</h2>
${audioBlock(e, 'us', 'en')}
<h2>${esc(e.name.uk)} pronunciation in British English</h2>
${audioBlock(e, 'uk', 'en')}
<h2>Syllables and stress in ${esc(name)}</h2>
${syllableTable(e, t1)}
${spellingHtml}
${hasImg ? `<img src="/img/${e.slug}.960.webp" width="480" height="480" alt="${esc(`Illustration of ${e.name.iupac}`)}" loading="lazy">` : ''}
${trapsHtml}
${examplesHtml}
${e.fact ? `<h2>Facts about ${esc(name)}</h2><p>${esc(e.fact.en)}</p>` : ''}
${(t1?.etymology_extended || e.etymology) ? `<h2>Origin of the name ${esc(name)}</h2><p>${esc(t1?.etymology_extended || e.etymology.en)}</p>` : ''}
${relatedTermsHtml}
${ctxHtml}
<h2>Frequently asked questions about ${esc(name)}</h2>${faq.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
${related.length ? `<h2>${esc(relatedTitle)}</h2><p>${related.map(x => `<a href="/element/${x.slug}/">${esc(`${x.name.iupac} pronunciation`)}</a>`).join(' · ')}</p>` : ''}
<p><a href="/element/${prev.slug}/">← ${esc(prev.name.iupac)}</a> · <a href="/element/${next.slug}/">${esc(next.name.iupac)} →</a> · <a href="/tricky/">All tricky names</a> · <a href="/quiz/">Take the quiz</a> · <a href="/about/">Sources &amp; methodology</a></p>
</article>`
    } else if (lang === 'zh') {
      title = `${e.zh.name} ${both(e)} 英文怎么读：音标、美音英音发音 | 元素怎么读`
      desc = `${e.zh.name}（${e.zh.pinyin}，${e.z} 号元素 ${e.symbol}）的英文名 ${both(e)} 怎么读：${ipaTxt || '读音待核实'}${e.respell.us && us ? `，读作 ${e.respell.us}` : ''}。美音、英音、慢速和例句录音。`
      keywords = `${e.zh.name}英文, ${e.name.iupac} 怎么读, ${e.name.iupac} 发音, ${e.name.iupac} 音标, 元素英文读音`
      const relatedTitle = e.group != null ? `同族元素（第 ${e.group} 族）的读音` : `其他${cat}的读音`
      faq = [
        { q: `${both(e)} 怎么读？`, a: ipaTxt ? `${ipaTxt}。${us ? `重音在 ${e.respell.us} 的大写部分。` : ''}` : '这个元素名的读音还没有两部词典共同确认。' },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `${both(e)} 是读成 ${e.tricky.traps[0].wrong} 吗？`, a: `不是。${e.tricky.traps[0].why_zh}` }] : []),
        { q: `${e.zh.name}的英文是什么？`, a: `${e.zh.name}（${e.zh.pinyin}）的英文名是 ${both(e)}，元素符号 ${e.symbol}，原子序数 ${e.z}。` },
      ]
      body = `${STATIC_CSS}
<nav><a href="/zh/">${esc(UI.backHome.zh)}</a> · <a href="/zh/tricky/">易错元素</a> · <a href="/zh/quiz/">听音测验</a></nav>
<article>
<h1>${esc(`${e.zh.name} ${both(e)} 英文怎么读`)}</h1>
<p>${esc(`${e.z} 号元素，符号 ${e.symbol}，${cat}。中文名 ${e.zh.name}（${e.zh.pinyin}）。`)}</p>
<h2>${esc(e.zh.name)}（${esc(both(e))}）美音与英音发音</h2>
${audioBlock(e, 'us', 'zh')}
${audioBlock(e, 'uk', 'zh')}
${hasImg ? `<img src="/img/${e.slug}.960.webp" width="480" height="480" alt="${esc(`${e.zh.name}（${e.name.iupac}）的示意图片`)}" loading="lazy">` : ''}
${e.sentence ? `<h2>例句</h2><p lang="en">${esc(e.sentence.us)}</p><p>${esc(e.sentence.zh)}</p>` : ''}
${e.tricky?.traps?.length ? `<h2>中文学习者容易读错的地方</h2>${e.tricky.traps.map((t: Any) => `<p><s lang="en">${esc(t.wrong)}</s> ${esc(t.why_zh)}</p>`).join('')}` : ''}
${e.fact ? `<h2>你知道吗</h2><p>${esc(e.fact.zh)}</p>` : ''}
${e.etymology ? `<h2>名字的来历</h2><p>${esc(e.etymology.zh)}</p>` : ''}
<h2>常见问题</h2>${faq.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
${related.length ? `<h2>${esc(relatedTitle)}</h2><p>${related.map(x => `<a href="/zh/element/${x.slug}/">${esc(`${x.zh.name} ${x.name.iupac}`)}</a>`).join(' · ')}</p>` : ''}
<p><a href="/zh/element/${prev.slug}/">← ${esc(prev.zh.name)}</a> · <a href="/zh/element/${next.slug}/">${esc(next.zh.name)} →</a> · <a href="/zh/tricky/">易错列表</a> · <a href="/zh/about/">方法论与来源</a></p>
</article>`
    } else {
      // ja, es, id (honest accent claims)
      const accSummary = us && uk ? ipaTxt : us ? `US /${us}/ (UK IPA not verified)` : uk ? `UK /${uk}/ (US IPA not verified)` : UI.unverified[lang]
      if (lang === 'ja') {
        title = `${ln}（${both(e)}）の英語発音：音声${us || uk ? '・IPA' : ''} | 元素の英語発音`
        desc = `${ln}（原子番号 ${e.z}、記号 ${e.symbol}）の英語名 ${both(e)} の発音：${accSummary}。米音・英音・ゆっくり再生・例文音声を収録。`
        keywords = `${ln} 英語, ${e.name.iupac} 発音, ${e.name.iupac} 読み方, 元素 英語 発音, ${e.symbol}`
        faq = [
          { q: `${ln} は英語でどう発音しますか？`, a: us || uk ? `${both(e)}：${accSummary}。` : `この元素名（${both(e)}）の発音記号は 2 つの辞書で未確認です。` },
          ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `${e.tricky.traps[0].wrong} と読むのは正しいですか？`, a: `いいえ。${e.tricky.traps[0].why_en}` }] : []),
          { q: `${ln} の元素記号と原子番号は？`, a: `元素記号は ${e.symbol}、原子番号は ${e.z} です。` },
        ]
      } else if (lang === 'es') {
        title = `Cómo pronunciar ${both(e)} (${ln}) en inglés | Pronuncia los Elementos`
        desc = `Pronunciación en inglés de ${ln} (${both(e)}, elemento ${e.z}, símbolo ${e.symbol}): ${accSummary}. Audio en inglés de EE. UU. y R. U., lento y con ejemplo.`
        keywords = `cómo pronunciar ${e.name.iupac}, ${ln} en inglés, pronunciación ${e.name.iupac}, tabla periódica inglés, ${e.symbol}`
        faq = [
          { q: `¿Cómo se pronuncia ${ln} (${both(e)}) en inglés?`, a: us || uk ? `${accSummary}.` : 'Su pronunciación aún no está confirmada por dos diccionarios.' },
          ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `¿Se dice ${e.tricky.traps[0].wrong}?`, a: `No. ${e.tricky.traps[0].why_en}` }] : []),
          { q: `¿Cómo se dice ${ln} en inglés?`, a: `${both(e)} (símbolo ${e.symbol}, número atómico ${e.z}).` },
        ]
      } else {
        title = `Cara mengucapkan ${both(e)} (${ln}) dalam bahasa Inggris`
        desc = `Pelafalan bahasa Inggris ${ln} (${both(e)}, unsur ${e.z}, lambang ${e.symbol}): ${accSummary}. Audio aksen AS & UK, lambat, dan contoh kalimat.`
        keywords = `cara baca ${e.name.iupac}, ${ln} bahasa inggris, pelafalan ${e.name.iupac}, tabel periodik bahasa inggris, ${e.symbol}`
        faq = [
          { q: `Bagaimana cara mengucapkan ${ln} (${both(e)}) dalam bahasa Inggris?`, a: us || uk ? `${accSummary}.` : 'Pelafalannya belum dikonfirmasi oleh dua kamus.' },
          ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `Apakah dibaca ${e.tricky.traps[0].wrong}?`, a: `Tidak. ${e.tricky.traps[0].why_en}` }] : []),
          { q: `Apa bahasa Inggrisnya ${ln}?`, a: `${both(e)} (lambang ${e.symbol}, nomor atom ${e.z}).` },
        ]
      }
      const h1 = lang === 'ja' ? `${ln}（${both(e)}）の英語発音` : lang === 'es' ? `Cómo pronunciar ${both(e)} (${ln}) en inglés` : `Cara mengucapkan ${both(e)} (${ln}) dalam bahasa Inggris`
      const intro = lang === 'ja' ? `原子番号 ${e.z}、元素記号 ${e.symbol}、${cat}。日本語名：${ln}。` : lang === 'es' ? `Elemento ${e.z}, símbolo ${e.symbol}, ${cat.toLowerCase()}. En español: ${ln}.` : `Unsur ${e.z}, lambang ${e.symbol}, ${cat.toLowerCase()}. Bahasa Indonesia: ${ln}.`
      body = `${STATIC_CSS}
<nav><a href="${pre}/">${esc(UI.backHome[lang])}</a></nav>
<article>
<h1>${esc(h1)}</h1>
<p>${esc(intro)}</p>
${audioBlock(e, 'us', lang)}
${audioBlock(e, 'uk', lang)}
${hasImg ? `<img src="/img/${e.slug}.960.webp" width="480" height="480" alt="${esc(`${ln} (${e.name.iupac})`)}" loading="lazy">` : ''}
${e.sentence ? `<h2>${esc(UI.example[lang])}</h2><p lang="en">${esc(e.sentence.us)}</p>` : ''}
${e.tricky?.traps?.length ? `<h2>${esc(UI.traps[lang])}</h2>${e.tricky.traps.map((t: Any) => `<p><s lang="en">${esc(t.wrong)}</s> <span lang="en">${esc(t.why_en)}</span></p>`).join('')}` : ''}
${e.fact ? `<h2>${esc(UI.fact[lang])}</h2><p lang="en">${esc(e.fact.en)}</p>` : ''}
${e.etymology ? `<h2>${esc(UI.ety[lang])}</h2><p lang="en">${esc(e.etymology.en)}</p>` : ''}
<h2>${esc(UI.faq[lang])}</h2>${faq.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
${related.length ? `<p>${related.map(x => `<a href="${pre}/element/${x.slug}/">${esc(`${localName(x, lang)} ${x.name.iupac}`)}</a>`).join(' · ')}</p>` : ''}
<p><a href="${pre}/element/${prev.slug}/">← ${esc(localName(prev, lang))}</a> · <a href="${pre}/element/${next.slug}/">${esc(localName(next, lang))} →</a> · <a href="${pre}/">${esc(UI.backTable[lang])}</a></p>
</article>`
    }

    const ld: unknown[] = [
      {
        '@context': 'https://schema.org', '@type': 'DefinedTerm', name: both(e), alternateName: Array.from(new Set([e.symbol, ln, ...(lang === 'en' ? [] : [e.zh.name])])), termCode: e.symbol,
        description: `${lang === 'zh' ? '原子序数' : lang === 'ja' ? '原子番号' : lang === 'es' ? 'Número atómico' : lang === 'id' ? 'Nomor atom' : 'Chemical element, atomic number'} ${e.z}. ${ipaTxt}`.trim(),
        url: SITE + pre + subPath, inLanguage: LANG_META[lang].htmlLang,
        inDefinedTermSet: { '@type': 'DefinedTermSet', name: SITE_NAME[lang], url: SITE + (pre ? pre + '/' : '/') },
        ...(us || uk ? { pronunciation: ipaTxt } : {}),
      },
      ...(['us', 'uk'] as const).map(a => ({ '@context': 'https://schema.org', '@type': 'AudioObject', name: `${a === 'us' ? e.name.us : e.name.uk} (${a === 'us' ? 'American' : 'British'} English)`, contentUrl: audioUrl(e, a), encodingFormat: 'audio/mpeg', inLanguage: a === 'us' ? 'en-US' : 'en-GB', ...(v(e, a) ? { description: `/${v(e, a)}/` } : {}) })),
      ...(hasImg ? [{ '@context': 'https://schema.org', '@type': 'ImageObject', contentUrl: `${SITE}/img/${e.slug}.960.webp`, width: 960, height: 960, caption: `${ln} (${e.name.iupac})`, creditText: 'AI-generated illustration' }] : []),
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SITE_NAME[lang], item: SITE + (pre ? pre + '/' : '/') }, { '@type': 'ListItem', position: 2, name: lang === 'en' ? both(e) : `${ln} (${both(e)})`, item: SITE + pre + subPath }] },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ]

    const lm = page({ subPath, lang, title, desc: desc.slice(0, 300), og: `/og/${e.slug}.jpg`, ogAlt: `${both(e)} pronunciation card`, jsonld: ld, body, keywords })
    sitemap.push({ loc: SITE + pre + subPath, lastmod: lm, img: hasImg ? `${SITE}/img/${e.slug}.960.webp` : undefined, alt: e.name.iupac })
  }
}

// US-spelling redirects across all languages
for (const [from, to] of [['aluminum', 'aluminium'], ['cesium', 'caesium'], ['sulphur', 'sulfur']]) {
  for (const lang of LANGS) {
    const pre = langPrefix(lang)
    const dir = join(DIST, `${pre}/element/${from}`)
    mkdirSync(dir, { recursive: true })
    const target = `${pre}/element/${to}/`
    writeFileSync(join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><title>Redirecting…</title><link rel="canonical" href="${SITE}${target}"><meta http-equiv="refresh" content="0; url=${target}"><meta name="robots" content="noindex"><script>location.replace('${target}'+location.search)</script></head><body><a href="${target}">${target}</a></body></html>`)
  }
}

// ---------- home, modes ----------
const HOME_META: Record<Lang, { title: string; desc: string; keywords: string; faq: [string, string][] }> = {
  en: {
    title: 'Say the Elements: hear every element in US and UK English',
    desc: 'A periodic table that talks: tap any of the 118 elements to hear its English name in American and British voices, with verified IPA and a listening quiz. Free.',
    keywords: 'element pronunciation, periodic table pronunciation, how to pronounce elements, chemical element names audio, IPA, US UK',
    faq: [
      ['How do you pronounce the names of the chemical elements?', 'Tap any element on the table to hear its name in American and British English, at normal and slow speed, with an example sentence. IPA comes from dictionaries and is shown only when two sources agree.'],
      ['Why are there two spellings of aluminium and caesium?', 'Aluminium and caesium are the IUPAC and British spellings; aluminum and cesium are American. The site has both spellings and both accents.'],
      ['Is it free?', 'Yes. No sign-up; your progress stays in your browser.'],
    ],
  },
  zh: {
    title: '元素怎么读：会发音的元素周期表，118 个元素英文读音（美音/英音）',
    desc: '会发音的元素周期表：点任意元素，听它的英文名怎么读。118 个元素的美音和英音、慢速和例句，词典音标，中文名和拼音，易错读音和听音测验。免费，无需注册。',
    keywords: '元素周期表 英文, 元素英文名 读音, 化学元素 英文怎么读, 元素 音标, 美音 英音, 化学英语',
    faq: [
      ['元素的英文名怎么读？', '点周期表上的任意元素，就能听到它的英文读音：美音和英音、正常和慢速，还有例句。音标来自牛津、朗文等词典，两部词典一致才显示。'],
      ['aluminium 和 aluminum 有什么区别？', '同一种元素：英式拼写 aluminium，美式拼写 aluminum，读音也不同。网站分别提供英音和美音录音。'],
      ['需要注册或付费吗？', '不需要。完全免费，进度只保存在你的浏览器里。'],
    ],
  },
  ja: {
    title: '元素の英語発音：118 元素の米音・英音を聴ける周期表',
    desc: '元素をタップするだけで英語の発音（米音・英音・ゆっくり再生・例文音声）が聴ける無料サイト。発音記号は辞書 2 冊で照合済み。聞き取りクイズ付き。',
    keywords: '元素 英語 発音, 周期表 英語 読み方, 化学元素 発音記号, 米音 英音, リスニングクイズ',
    faq: [
      ['元素の英語名はどう発音しますか？', '周期表の任意の元素をタップすると、アメリカ英語・イギリス英語の発音、ゆっくり再生、例文音声が聴けます。発音記号は 2 つの辞書で一致したものだけを表示しています。'],
      ['aluminium と aluminum の違いは？', '同じ元素の綴り違いです。イギリス英語は aluminium、アメリカ英語は aluminum で発音も異なります。両方の音声を収録しています。'],
      ['無料ですか？', 'はい。登録不要で、学習記録はお使いのブラウザにだけ保存されます。'],
    ],
  },
  es: {
    title: 'Pronuncia los Elementos: tabla periódica en inglés (EE. UU. y R. U.)',
    desc: 'Una tabla periódica interactiva con audio para pronunciar los 118 elementos químicos en inglés americano y británico, con IPA, velocidad lenta y cuestionario gratis.',
    keywords: 'pronunciación elementos químicos inglés, tabla periódica en inglés audio, IPA elementos, inglés americano británico',
    faq: [
      ['¿Cómo se pronuncian los elementos químicos en inglés?', 'Toca cualquier elemento de la tabla para escucharlo en inglés de EE. UU. y R. U., a velocidad normal y lenta, con ejemplo. El IPA solo se muestra cuando dos diccionarios coinciden.'],
      ['¿Por qué hay dos formas de escribir aluminium y caesium?', 'Aluminium y caesium son la grafía IUPAC y británica; aluminum y cesium son americanas. Aquí tienes ambas pronunciaciones.'],
      ['¿Es gratis?', 'Sí, sin registro. Tu progreso se guarda solo en tu navegador.'],
    ],
  },
  id: {
    title: 'Ucapkan Nama Unsur: tabel periodik bersuara (AS & UK)',
    desc: 'Tabel periodik interaktif untuk belajar pelafalan bahasa Inggris semua 118 unsur kimia dalam aksen AS dan UK, lengkap dengan IPA, audio lambat, dan kuis gratis.',
    keywords: 'pelafalan unsur kimia bahasa inggris, tabel periodik audio, cara baca unsur kimia, IPA, kuis',
    faq: [
      ['Bagaimana cara mengucapkan nama unsur kimia dalam bahasa Inggris?', 'Ketuk unsur mana saja di tabel untuk mendengar pelafalan aksen AS dan UK, kecepatan normal dan lambat, serta contoh kalimat. IPA hanya ditampilkan jika dua kamus sepakat.'],
      ['Apa bedanya aluminium dan aluminum?', 'Keduanya unsur yang sama: aluminium adalah ejaan IUPAC dan Inggris, sedangkan aluminum adalah ejaan AS dengan pelafalan berbeda. Keduanya tersedia di sini.'],
      ['Apakah gratis?', 'Ya, tanpa daftar akun. Progres tersimpan hanya di browsermu.'],
    ],
  },
}

const MODES: Record<Lang, [string, string, string, string][]> = {
  en: [
    ['tricky', 'Tricky element names to pronounce | Say the Elements', 'The element names learners most often get wrong: stress, silent letters and look-alike names, with IPA and audio.', 'Tricky element names'],
    ['quiz', 'Element pronunciation listening quiz | Say the Elements', 'Hear an element name, then tap it on the periodic table. Ten questions from the first 20, common 40, tricky ones or all 118.', 'Listening quiz'],
    ['practice', 'Listen and repeat: say the element names | Say the Elements', 'One element at a time: hear it in a US or UK voice, see the stressed syllable and IPA, record yourself and compare.', 'Listen and repeat'],
    ['about', 'About & methodology | Say the Elements', "How we verify IPA across two dictionaries, generate synthetic audio transparently, check every clip, and correct mistakes. Built by Integ Life.", 'About & methodology'],
  ],
  zh: [
    ['tricky', '易错的元素英文名 | 元素怎么读', '中文母语者最容易读错的元素英文名：重音、不发音的字母和容易混淆的名字，附音标和录音。', '易错的元素名'],
    ['quiz', '元素英文听音测验 | 元素怎么读', '听一个元素的英文名，然后在周期表上点出来。10 道题，可选前 20 个、常见 40 个、易错的或全部 118 个。', '听音测验'],
    ['practice', '元素英文跟读练习 | 元素怎么读', '一次一个元素：听美音或英音，看音节重音和音标，录下自己的读音再对比。', '跟读练习'],
    ['about', '关于与方法论 | 元素怎么读', '音标双词典核对标准、合成音频透明说明、自动转写检查流程、纠错方式与 Integ Life 作品。', '关于与方法论'],
  ],
  ja: [
    ['tricky', '間違えやすい元素の英語名 | 元素の英語発音', '英語の発音で特に間違えやすい元素名を、アクセントや発音記号・音声付きで一覧表示。', '間違えやすい元素名'],
    ['quiz', '元素の英語発音クイズ | 元素の英語発音', '英語の元素名を聴いて周期表からタップ。最初の 20 個、よくある 40 個、難読、全 118 元素から選べます。', '聞き取りクイズ'],
    ['practice', '元素の英語シャドーイング練習 | 元素の英語発音', '1 つずつ音声を聴き、自分の声を録音して比べられる練習モード。', 'シャドーイング練習'],
    ['about', 'このサイトと出典について | 元素の英語発音', '発音記号・元素名データの出典：Oxford、Longman、Wiktionary、CMU、PubChem、Wikidata。', 'このサイトについて'],
  ],
  es: [
    ['tricky', 'Nombres de elementos difíciles en inglés | Pronuncia los Elementos', 'Los elementos más difíciles de pronunciar en inglés: acentuación, letras mudas y audio IPA.', 'Nombres difíciles'],
    ['quiz', 'Cuestionario de pronunciación de elementos | Pronuncia los Elementos', 'Escucha el nombre de un elemento y tócalo en la tabla periódica. Diez preguntas por ronda.', 'Cuestionario'],
    ['practice', 'Escucha y repite los nombres de los elementos | Pronuncia los Elementos', 'Un elemento a la vez: escucha la voz de EE. UU. o R. U., grábate y compara.', 'Escucha y repite'],
    ['about', 'Acerca de y fuentes | Pronuncia los Elementos', "Fuentes de IPA y datos: Oxford Learner's, Longman, Wiktionary, CMU, PubChem y Wikidata.", 'Acerca de'],
  ],
  id: [
    ['tricky', 'Nama unsur bahasa Inggris yang sulit diucapkan | Ucapkan Nama Unsur', 'Daftar nama unsur kimia yang paling sering salah diucapkan dalam bahasa Inggris, lengkap dengan IPA dan audio.', 'Nama unsur yang sulit'],
    ['quiz', 'Kuis mendengarkan nama unsur | Ucapkan Nama Unsur', 'Dengarkan nama unsur dalam bahasa Inggris lalu ketuk di tabel periodik. Sepuluh soal per sesi.', 'Kuis mendengarkan'],
    ['practice', 'Latihan dengar dan ulangi nama unsur | Ucapkan Nama Unsur', 'Satu unsur setiap kali: dengar aksen AS atau UK, rekam suaramu, lalu bandingkan.', 'Dengar dan ulangi'],
    ['about', 'Tentang dan sumber data | Ucapkan Nama Unsur', "Sumber IPA dan data unsur: Oxford Learner's, Longman, Wiktionary, CMU, PubChem, dan Wikidata.", 'Tentang'],
  ],
}

const listHtml = (lang: Lang) => {
  const pre = langPrefix(lang)
  return `<ul class="els">${els.map(e => `<li><a href="${pre}/element/${e.slug}/">${e.z} ${esc(e.symbol)} ${esc(both(e))}${lang === 'en' ? '' : ' ' + esc(localName(e, lang))}</a></li>`).join('')}</ul>`
}

const aboutBody = (lang: Lang, desc2: string, h1: string) => {
  const pre = langPrefix(lang)
  const otherLinks = `<h2>${esc(SISTER_TITLE[lang])}</h2><ul>${SISTERS.map(s => `<li><a href="${s.url}">${esc(sisterName(s, lang))}</a> — ${esc(s.about)}</li>`).join('')}</ul>`
  if (lang === 'zh') {
    return `${STATIC_CSS}<h1>${esc(h1)}</h1><p>${esc(desc2)}</p>
<h2>音标核实方法</h2><p>每个音标来自牛津高阶（Oxford Learner's Dictionaries）、朗文（Longman）、柯林斯（Collins）、维基词典（Wiktionary，经 kaikki.org）和 CMU 发音词典。只有两部独立词典一致时才标为「已核实」并展示 IPA；其余标为「未核实」，不在标题中虚标。</p>
<h2>音频制作与检查</h2><p>本站全部语音均为 ElevenLabs 合成音频（美音 Jessica、英音 Lily），非真人录音。每段音频都经过自动转写比对，未完全匹配或存疑的片段在页面上标出，待人工复听。</p>
<h2>发现错误如何纠正</h2><p>如果你发现某元素读音、音标或事实有误，可通过 GitHub 仓库 <code>flyfy1/integ-elements</code> 提交 issue。本站由 Integ Life 独立维护。</p>
${otherLinks}<p><a href="${pre}/">${esc(UI.backTable[lang])}</a></p>`
  }
  return `${STATIC_CSS}<h1>${esc(h1)}</h1><p>${esc(desc2)}</p>
<h2>How IPA pronunciations are verified</h2><p>Every IPA transcription is cross-checked against Oxford Learner's Dictionaries, Longman (LDOCE), Collins English Dictionary, Wiktionary (via kaikki.org), and CMUdict. An IPA transcription is shown as verified only when two independent sources agree; otherwise it is marked <em>IPA not verified</em> and excluded from page-title claims.</p>
<h2>How the audio is made and checked</h2><p>All audio clips on this site are synthetic speech generated with ElevenLabs ("Jessica" for American English, "Lily" for British English)—they are not human studio recordings. Every clip is transcribed back and compared against the element name; recordings flagged as weak or uncertain carry a visible review note on the element page.</p>
<h2>How to report an error</h2><p>If you spot an incorrect stress mark, audio glitch, or factual error, open an issue on GitHub (<code>flyfy1/integ-elements</code>) with the element name and source. Say the Elements is built and maintained by <a href="https://integ.life/">Integ Life</a>.</p>
${otherLinks}<p><a href="${pre || ''}/">${esc(UI.backTable[lang])}</a></p>`
}

for (const lang of LANGS) {
  const pre = langPrefix(lang)
  const meta = HOME_META[lang]
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME[lang], alternateName: lang === 'en' ? '元素怎么读' : 'Say the Elements', url: SITE + (pre ? pre + '/' : '/'), inLanguage: LANG_META[lang].htmlLang, isPartOf: { '@type': 'WebSite', name: 'Integ Life', url: 'https://integ.life/' }, publisher: ORG },
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: SITE_NAME[lang], url: SITE + (pre ? pre + '/' : '/'), applicationCategory: 'EducationalApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, inLanguage: LANGS.map(l => LANG_META[l].htmlLang), publisher: ORG },
    { '@context': 'https://schema.org', '@type': 'LearningResource', name: SITE_NAME[lang], learningResourceType: ['audio', 'interactive resource', 'quiz'], educationalLevel: ['secondary school', 'English learners B1'], inLanguage: LANGS.map(l => LANG_META[l].htmlLang), isAccessibleForFree: true, url: SITE + (pre ? pre + '/' : '/') },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: meta.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ]
  const body = `${STATIC_CSS}<h1>${esc(SITE_NAME[lang])}</h1><p>${esc(meta.desc)}</p>${meta.faq.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('')}<h2>${esc(UI.all118[lang])}</h2>${listHtml(lang)}<p><a href="${pre}/tricky/">${esc(UI.tricky[lang])}</a> · <a href="${pre}/quiz/">${esc(UI.quiz[lang])}</a> · <a href="${pre}/practice/">${esc(UI.practice[lang])}</a> · <a href="${pre}/about/">${esc(UI.about[lang])}</a></p>`
  const lm = page({ subPath: '/', lang, title: meta.title, desc: meta.desc, og: '/og.png', ogAlt: 'Say the Elements periodic table', jsonld: ld, body, keywords: meta.keywords })
  sitemap.push({ loc: SITE + (pre ? pre + '/' : '/'), lastmod: lm })

  for (const [m, title2, desc2, h1] of MODES[lang]) {
    const subPath = `/${m}/`
    const body2 = m === 'about'
      ? aboutBody(lang, desc2, h1)
      : `${STATIC_CSS}<h1>${esc(h1)}</h1><p>${esc(desc2)}</p>${(m === 'tricky' || m === 'practice') ? `<ul>${els.filter(e => e.tricky?.level >= 2).map(e => `<li><a href="${pre}/element/${e.slug}/">${esc(lang === 'en' ? `How to pronounce ${both(e)}` : `${localName(e, lang)} ${both(e)}`)}</a>: <span${lang === 'zh' ? '' : ' lang="en"'}>${esc(lang === 'zh' ? e.tricky.traps[0].why_zh : e.tricky.traps[0].why_en)}</span></li>`).join('')}</ul>` : ''}<p><a href="${pre ? pre + '/' : '/'}">${esc(UI.backTable[lang])}</a></p>`
    const lm2 = page({
      subPath, lang, title: title2, desc: desc2, og: '/og.png', ogAlt: 'Say the Elements',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title2, description: desc2, url: `${SITE}${pre}${subPath}`, inLanguage: LANG_META[lang].htmlLang }],
      body: body2,
    })
    sitemap.push({ loc: `${SITE}${pre}${subPath}`, lastmod: lm2 })
  }
}

writeFileSync(LASTMOD_PATH, JSON.stringify(nextLastmod, null, 2) + '\n')
writeFileSync(join(DIST, '404.html'), readFileSync(join(DIST, 'index.html'), 'utf8').replace(/<link rel="canonical"[^>]*>/, '').replace('index, follow', 'noindex'))

// ---------- sitemap, robots, manifest, llms.txt ----------
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemap.map(s => `  <url><loc>${s.loc}</loc><lastmod>${s.lastmod}</lastmod>${s.img ? `<image:image><image:loc>${s.img}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`)
const BOTS = ['Googlebot', 'Google-Extended', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'CCBot', 'Applebot-Extended']
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\n${BOTS.map(b => `User-agent: ${b}\nAllow: /\n`).join('\n')}\nSitemap: ${SITE}/sitemap.xml\n`)
writeFileSync(join(DIST, 'manifest.webmanifest'), JSON.stringify({ name: 'Say the Elements · 元素怎么读', short_name: 'Elements', start_url: '/', display: 'standalone', background_color: '#070B14', theme_color: '#070B14', description: 'Hear every element of the periodic table, US and UK', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }] }, null, 1))
writeFileSync(join(DIST, 'llms.txt'), `# Say the Elements (元素怎么读)

> A periodic table that talks: the English names of all 118 chemical elements in American and British voices (normal, slow, example sentence), with dictionary IPA and localized names in English, Chinese, Japanese, Spanish, and Indonesian. ${SITE}

Languages:
${LANGS.map(l => `- ${LANG_META[l].native} (${LANG_META[l].htmlLang}): ${SITE}${langPrefix(l) || ''}/`).join('\n')}

IPA is shown only when two independent dictionaries agree (Oxford Learner's, Longman, Collins, Wiktionary, CMUdict); "unverified" marks the rest. Audio is synthetic (ElevenLabs). Full sourced data: ${SITE}/elements.json

## Elements
${els.map(e => `- ${both(e)} (${e.symbol}, ${e.z}): US ${v(e, 'us') ? '/' + v(e, 'us') + '/' : 'unverified'}; UK ${v(e, 'uk') ? '/' + v(e, 'uk') + '/' : 'unverified'}; 中文 ${e.zh.name} ${e.zh.pinyin}; ${SITE}/element/${e.slug}/`).join('\n')}

## Other sites by Integ Life
${FOOTER_SISTERS.map(x => `- [${x.en}](${x.url}): ${x.about}`).join('\n')}
`)

writeFileSync(join(DIST, 'indexnow-key.txt'), '2e54bfce938efe206b762b76dd049cd8')
// ---------- service worker with a build-id cache ----------
function hashDir(d: string, h = createHash('sha256')) {
  for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) hashDir(p, h); else if (/\.(js|css)$/.test(f)) h.update(readFileSync(p)) }
  return h
}
const h = hashDir(join(DIST, 'assets'))
for (const m of ['data/audio-manifest.json', 'data/image-manifest.json']) if (existsSync(join(ROOT, m))) h.update(readFileSync(join(ROOT, m)))
const build = h.digest('hex').slice(0, 12)
const assets = readdirSync(join(DIST, 'assets')).map(f => `/assets/${f}`)
writeFileSync(join(DIST, 'sw.js'), `// Say the Elements service worker. Cache name carries the build id; a new deploy drops the old cache.
const CACHE = 'elements-${build}'
const SHELL = ['/', '/zh/', '/ja/', '/es/', '/id/', '/data/detail.json', '/fonts/inter.woff2', '/fonts/ipa.woff2', ${assets.map(a => `'${a}'`).join(', ')}]
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET') return
  const u = new URL(r.url)
  if (u.origin !== location.origin) return
  if (r.mode === 'navigate') {
    e.respondWith(Promise.race([
      fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(r, c)); return res }),
      new Promise((_, rej) => setTimeout(rej, 3000)),
    ]).catch(() => caches.match(r).then(m => m || caches.match((/^\\/(zh|ja|es|id)(\\/|$)/.exec(u.pathname)?.[1] ? '/' + /^\\/(zh|ja|es|id)(\\/|$)/.exec(u.pathname)[1] + '/' : '/')))))
    return
  }
  if (/^\\/(audio|img|og|fonts|assets|data)\\//.test(u.pathname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(r, c)) } return res })))
  }
})
`)
console.log(`prerendered ${sitemap.length} pages across ${LANGS.length} languages; build ${build}`)
