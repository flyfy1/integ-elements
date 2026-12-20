// prerender + SEO (after `vite build`, free, no network). Writes into dist/:
//  /, /zh/, /ja/, /es/, /id/, /element/<slug>/ ×118 ×5, /tricky/ /quiz/ /practice/ /about/ (×5),
//  US-spelling redirects, 404.html, sitemap.xml (with images), robots.txt, manifest.webmanifest, llms.txt, sw.js.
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
const img: Any = existsSync(join(ROOT, 'data/image-manifest.json')) ? JSON.parse(readFileSync(join(ROOT, 'data/image-manifest.json'), 'utf8')) : { assets: {} }
const today = new Date().toISOString().slice(0, 10)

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

function page(o: { subPath: string; lang: Lang; title: string; desc: string; og: string; ogAlt: string; jsonld: unknown[]; body: string; keywords?: string }) {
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
}

const STATIC_CSS = `<style>.js #static,.js #static-foot{display:none}#static-foot{max-width:760px;margin:0 auto;padding:0 20px 40px;font:14px/1.6 system-ui,sans-serif;color:#93A0BD}#static-foot a{color:#7CF5D4;margin-right:14px}#static{max-width:760px;margin:0 auto;padding:24px 20px 60px;font:16px/1.6 system-ui,sans-serif;color:#EAF0FF}#static a{color:#7CF5D4}#static img{max-width:100%;height:auto;border-radius:12px}#static .ipa{font-family:'Noto Sans','Lucida Grande',sans-serif}#static ul.els{columns:3;padding-left:18px}</style>`

const sisterFooter = (lang: Lang) => `<footer id="static-foot"><p>${SISTER_TITLE[lang]}${lang === 'zh' || lang === 'ja' ? '：' : ':'} ${SISTERS.map(x => `<a href="${x.url}">${esc(sisterName(x, lang))}</a>`).join(' ')}</p></footer>`
const SAME_AS = SISTERS.filter(x => x.id === 'games' || x.id === 'visual').map(x => x.url)
const ORG = { '@type': 'Organization', name: 'Integ Life', url: 'https://integ.life/', sameAs: SAME_AS }

const UI = {
  backHome: { en: '← Say the Elements: the periodic table that talks', zh: '← 元素怎么读：会发音的元素周期表', ja: '← 元素の英語発音：音で聴く周期表', es: '← Pronuncia los Elementos: tabla periódica con audio', id: '← Ucapkan Nama Unsur: tabel periodik bersuara' },
  backTable: { en: 'Back to the table', zh: '回到周期表', ja: '周期表に戻る', es: 'Volver a la tabla', id: 'Kembali ke tabel' },
  slow: { en: 'slow', zh: '慢速', ja: 'ゆっくり', es: 'lento', id: 'lambat' },
  unverified: { en: 'not verified', zh: '读音未核实', ja: '発音未確認', es: 'sin verificar', id: 'belum terverifikasi' },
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

// ---------- element pages ----------
const sitemap: { loc: string; img?: string; alt?: string }[] = []
for (const [i, e] of els.entries()) {
  const prev = els[(i + 117) % 118], next = els[(i + 1) % 118]
  const us = v(e, 'us'), uk = v(e, 'uk')
  const hasImg = !!img.assets[e.slug]
  const ipaTxt = ipaPhrase(e)
  const related = els.filter(x => x.slug !== e.slug && (e.group != null ? x.group === e.group : x.category === e.category))

  for (const lang of LANGS) {
    const zh = lang === 'zh'
    const pre = langPrefix(lang)
    const subPath = `/element/${e.slug}/`
    const ln = localName(e, lang)
    const cat = CAT[e.category][lang]

    let title = ''
    let descBase = ''
    let h1 = ''
    let intro = ''
    let keywords = ''
    let faq: { q: string; a: string }[] = []
    let relatedTitle = ''

    if (lang === 'en') {
      title = [`How to pronounce ${both(e)}: pronunciation audio, US & UK IPA`, `How to pronounce ${both(e)}: US & UK pronunciation`].find(t => t.length <= 65) ?? `How to pronounce ${both(e)}`
      const enLead = `${both(e)} pronunciation: ${ipaTxt || 'not yet verified'}${us ? `, said ${e.respell.us}` : ''}.`
      const enTails = [` Hear element ${e.z} (${e.symbol}) in American and British audio, with a slow version and an example sentence.`, ` Hear element ${e.z} (${e.symbol}) in US and UK audio, slow version and example sentence.`, ` US and UK audio for element ${e.z} (${e.symbol}).`]
      descBase = enLead + (enTails.find(t => (enLead + t).length <= 160) ?? enTails[2])
      h1 = `How to pronounce ${both(e)}`
      intro = `Element ${e.z}, symbol ${e.symbol}, ${cat.toLowerCase()}. Chinese: ${e.zh.name} (${e.zh.pinyin}).`
      keywords = `${e.name.iupac} pronunciation, how to say ${e.name.iupac}, ${e.name.iupac} IPA, ${e.symbol} element`
      relatedTitle = e.group != null ? `Pronounce other group ${e.group} elements` : `Pronounce other ${cat.toLowerCase()}s`
      faq = [
        { q: `How do you pronounce ${both(e)}?`, a: ipaTxt ? `${ipaTxt}${us ? `, said ${e.respell.us} (stress on the capital letters)` : ''}.` : 'Its pronunciation is not yet confirmed by two dictionaries.' },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `Is it ${e.tricky.traps[0].wrong}?`, a: `No. ${e.tricky.traps[0].why_en}` }] : []),
        { q: `What is ${both(e)} in Chinese?`, a: `${e.zh.name} (${e.zh.pinyin}). Symbol ${e.symbol}, atomic number ${e.z}.` },
      ]
    } else if (lang === 'zh') {
      title = `${e.zh.name} ${both(e)} 英文怎么读：音标、美音英音发音 | 元素怎么读`
      descBase = `${e.zh.name}（${e.zh.pinyin}，${e.z} 号元素 ${e.symbol}）的英文名 ${both(e)} 怎么读：${ipaTxt || '读音待核实'}${e.respell.us && us ? `，读作 ${e.respell.us}` : ''}。美音、英音、慢速和例句录音。`
      h1 = `${e.zh.name} ${both(e)} 英文怎么读`
      intro = `${e.z} 号元素，符号 ${e.symbol}，${cat}。中文名 ${e.zh.name}（${e.zh.pinyin}）。`
      keywords = `${e.zh.name}英文, ${e.name.iupac} 怎么读, ${e.name.iupac} 发音, ${e.name.iupac} 音标, 元素英文读音`
      relatedTitle = e.group != null ? `同族元素（第 ${e.group} 族）的读音` : `其他${cat}的读音`
      faq = [
        { q: `${both(e)} 怎么读？`, a: ipaTxt ? `${ipaTxt}。${us ? `重音在 ${e.respell.us} 的大写部分。` : ''}` : '这个元素名的读音还没有两部词典共同确认。' },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `${both(e)} 是读成 ${e.tricky.traps[0].wrong} 吗？`, a: `不是。${e.tricky.traps[0].why_zh}` }] : []),
        { q: `${e.zh.name}的英文是什么？`, a: `${e.zh.name}（${e.zh.pinyin}）的英文名是 ${both(e)}，元素符号 ${e.symbol}，原子序数 ${e.z}。` },
      ]
    } else if (lang === 'ja') {
      title = `${ln}（${both(e)}）の英語発音：音声・IPA | 元素の英語発音`
      descBase = `${ln}（原子番号 ${e.z}、記号 ${e.symbol}）の英語名 ${both(e)} の発音：${ipaTxt || '発音未確認'}${us ? `（${e.respell.us}）` : ''}。米音・英音・ゆっくり再生・例文音声を収録。`
      h1 = `${ln}（${both(e)}）の英語発音`
      intro = `原子番号 ${e.z}、元素記号 ${e.symbol}、${cat}。日本語名：${ln}。`
      keywords = `${ln} 英語, ${e.name.iupac} 発音, ${e.name.iupac} 読み方, 元素 英語 発音, ${e.symbol}`
      relatedTitle = e.group != null ? `同じ第 ${e.group} 族の元素の英語発音` : `ほかの${cat}の英語発音`
      faq = [
        { q: `${ln} は英語でどう発音しますか？`, a: ipaTxt ? `${both(e)}：${ipaTxt}${us ? `（${e.respell.us}、大文字がアクセント）` : ''}。` : `この元素名（${both(e)}）の発音記号は 2 つの辞書で未確認です。` },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `${e.tricky.traps[0].wrong} と読むのは正しいですか？`, a: `いいえ。${e.tricky.traps[0].why_en}` }] : []),
        { q: `${ln} の元素記号と原子番号は？`, a: `元素記号は ${e.symbol}、原子番号は ${e.z} です。` },
      ]
    } else if (lang === 'es') {
      title = `Cómo pronunciar ${both(e)} (${ln}) en inglés | Pronuncia los Elementos`
      descBase = `Pronunciación en inglés de ${ln} (${both(e)}, elemento ${e.z}, símbolo ${e.symbol}): ${ipaTxt || 'sin verificar'}${us ? `, ${e.respell.us}` : ''}. Audio en inglés de EE. UU. y R. U., lento y con ejemplo.`
      h1 = `Cómo pronunciar ${both(e)} (${ln}) en inglés`
      intro = `Elemento ${e.z}, símbolo ${e.symbol}, ${cat.toLowerCase()}. En español: ${ln}.`
      keywords = `cómo pronunciar ${e.name.iupac}, ${ln} en inglés, pronunciación ${e.name.iupac}, tabla periódica inglés, ${e.symbol}`
      relatedTitle = e.group != null ? `Otros elementos del grupo ${e.group}` : `Otros ${cat.toLowerCase()}s`
      faq = [
        { q: `¿Cómo se pronuncia ${ln} (${both(e)}) en inglés?`, a: ipaTxt ? `${ipaTxt}${us ? `, como ${e.respell.us} (sílaba tónica en mayúsculas)` : ''}.` : 'Su pronunciación aún no está confirmada por dos diccionarios.' },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `¿Se dice ${e.tricky.traps[0].wrong}?`, a: `No. ${e.tricky.traps[0].why_en}` }] : []),
        { q: `¿Cómo se dice ${ln} en inglés?`, a: `${both(e)} (símbolo ${e.symbol}, número atómico ${e.z}).` },
      ]
    } else {
      title = `Cara mengucapkan ${both(e)} (${ln}) dalam bahasa Inggris`
      descBase = `Pelafalan bahasa Inggris ${ln} (${both(e)}, unsur ${e.z}, lambang ${e.symbol}): ${ipaTxt || 'belum terverifikasi'}${us ? `, ${e.respell.us}` : ''}. Audio aksen AS & UK, lambat, dan contoh kalimat.`
      h1 = `Cara mengucapkan ${both(e)} (${ln}) dalam bahasa Inggris`
      intro = `Unsur ${e.z}, lambang ${e.symbol}, ${cat.toLowerCase()}. Bahasa Indonesia: ${ln}.`
      keywords = `cara baca ${e.name.iupac}, ${ln} bahasa inggris, pelafalan ${e.name.iupac}, tabel periodik bahasa inggris, ${e.symbol}`
      relatedTitle = e.group != null ? `Unsur lain di golongan ${e.group}` : `${cat} lainnya`
      faq = [
        { q: `Bagaimana cara mengucapkan ${ln} (${both(e)}) dalam bahasa Inggris?`, a: ipaTxt ? `${ipaTxt}${us ? `, dibaca ${e.respell.us} (tekanan pada huruf kapital)` : ''}.` : 'Pelafalannya belum dikonfirmasi oleh dua kamus.' },
        ...(e.tricky?.traps?.[0] && (us || uk) ? [{ q: `Apakah dibaca ${e.tricky.traps[0].wrong}?`, a: `Tidak. ${e.tricky.traps[0].why_en}` }] : []),
        { q: `Apa bahasa Inggrisnya ${ln}?`, a: `${both(e)} (lambang ${e.symbol}, nomor atom ${e.z}).` },
      ]
    }

    const fact = e.fact ? (zh ? e.fact.zh : e.fact.en) : ''
    const desc = (lang === 'en' || lang === 'zh') && fact && `${descBase} ${fact}`.length <= 160 ? `${descBase}${zh ? '' : ' '}${fact}` : descBase

    const ld: unknown[] = [
      {
        '@context': 'https://schema.org', '@type': 'DefinedTerm', name: both(e), alternateName: Array.from(new Set([e.symbol, ln, e.zh.name])), termCode: e.symbol,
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

    const sen = e.sentence
    const body = `${STATIC_CSS}
<nav><a href="${pre ? pre + '/' : '/'}">${esc(UI.backHome[lang])}</a></nav>
<article>
<h1>${esc(h1)}</h1>
<p>${esc(intro)}</p>
<ul>
${(['us', 'uk'] as const).map(a => `<li lang="en">${a === 'us' ? 'US' : 'UK'} ${esc(a === 'us' ? e.name.us : e.name.uk)}: ${v(e, a) ? `<span class="ipa">/${esc(v(e, a)!)}/</span> ${esc(e.respell[a])}` : esc(UI.unverified[lang])} <audio controls preload="none" src="/audio/${a}/${e.slug}.mp3"></audio> <a href="/audio/${a}/${e.slug}.slow.mp3">${esc(UI.slow[lang])}</a></li>`).join('\n')}
</ul>
${hasImg ? `<img src="/img/${e.slug}.960.webp" width="480" height="480" alt="${esc(`${ln} (${e.name.iupac})`)}" loading="lazy">` : ''}
${sen ? `<h2>${esc(UI.example[lang])}</h2><p lang="en">${esc(sen.us)}</p>${zh ? `<p>${esc(sen.zh)}</p>` : ''}` : ''}
${e.tricky?.traps?.length ? `<h2>${esc(UI.traps[lang])}</h2>${e.tricky.traps.map((t: Any) => `<p><s lang="en">${esc(t.wrong)}</s> <span${zh ? '' : ' lang="en"'}>${esc(zh ? t.why_zh : t.why_en)}</span></p>`).join('')}` : ''}
${e.fact ? `<h2>${esc(UI.fact[lang])}</h2><p${zh ? '' : ' lang="en"'}>${esc(zh ? e.fact.zh : e.fact.en)}</p>` : ''}
${e.etymology ? `<h2>${esc(UI.ety[lang])}</h2><p${zh ? '' : ' lang="en"'}>${esc(zh ? e.etymology.zh : e.etymology.en)}</p>` : ''}
<h2>${esc(UI.faq[lang])}</h2>${faq.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
${related.length ? `<h2>${esc(relatedTitle)}</h2><p>${related.map(x => `<a href="${pre}/element/${x.slug}/">${esc(lang === 'en' ? `${x.name.iupac} pronunciation` : `${localName(x, lang)} ${x.name.iupac}`)}</a>`).join(' · ')}</p>` : ''}
<p><a href="${pre}/element/${prev.slug}/">← ${esc(lang === 'en' ? prev.name.iupac : localName(prev, lang))}</a> · <a href="${pre}/element/${next.slug}/">${esc(lang === 'en' ? next.name.iupac : localName(next, lang))} →</a> · <a href="${pre ? pre + '/' : '/'}">${esc(UI.backTable[lang])}</a></p>
</article>`

    page({ subPath, lang, title, desc: desc.slice(0, 300), og: `/og/${e.slug}.jpg`, ogAlt: `${both(e)} pronunciation card`, jsonld: ld, body, keywords })
    sitemap.push({ loc: SITE + pre + subPath, img: hasImg ? `${SITE}/img/${e.slug}.960.webp` : undefined, alt: e.name.iupac })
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
    desc: 'A periodic table that talks: tap any of the 118 elements to hear its English name in American and British voices, with IPA, Chinese names and a listening quiz. Free.',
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
    ['about', 'About and sources | Say the Elements', "Where the IPA, Chinese names, pinyin and data come from: Oxford Learner's, Longman, Wiktionary, CMU, PubChem, Unihan.", 'About'],
  ],
  zh: [
    ['tricky', '易错的元素英文名 | 元素怎么读', '中文母语者最容易读错的元素英文名：重音、不发音的字母和容易混淆的名字，附音标和录音。', '易错的元素名'],
    ['quiz', '元素英文听音测验 | 元素怎么读', '听一个元素的英文名，然后在周期表上点出来。10 道题，可选前 20 个、常见 40 个、易错的或全部 118 个。', '听音测验'],
    ['practice', '元素英文跟读练习 | 元素怎么读', '一次一个元素：听美音或英音，看音节重音和音标，录下自己的读音再对比。', '跟读练习'],
    ['about', '关于与数据来源 | 元素怎么读', '音标、中文名、拼音和数据的来源：牛津、朗文、维基词典、CMU、PubChem、Unihan、全国科技名词委。', '关于'],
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
  page({ subPath: '/', lang, title: meta.title, desc: meta.desc, og: '/og.png', ogAlt: 'Say the Elements periodic table', jsonld: ld, body, keywords: meta.keywords })
  sitemap.push({ loc: SITE + (pre ? pre + '/' : '/') })

  for (const [m, title2, desc2, h1] of MODES[lang]) {
    const subPath = `/${m}/`
    page({
      subPath, lang, title: title2, desc: desc2, og: '/og.png', ogAlt: 'Say the Elements',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title2, description: desc2, url: `${SITE}${pre}${subPath}`, inLanguage: LANG_META[lang].htmlLang }],
      body: `${STATIC_CSS}<h1>${esc(h1)}</h1><p>${esc(desc2)}</p>${(m === 'tricky' || m === 'practice') ? `<ul>${els.filter(e => e.tricky?.level >= 2).map(e => `<li><a href="${pre}/element/${e.slug}/">${esc(both(e))}</a>: <span${lang === 'zh' ? '' : ' lang="en"'}>${esc(lang === 'zh' ? e.tricky.traps[0].why_zh : e.tricky.traps[0].why_en)}</span></li>`).join('')}</ul>` : ''}<p><a href="${pre ? pre + '/' : '/'}">${esc(UI.backTable[lang])}</a></p>`,
    })
    sitemap.push({ loc: `${SITE}${pre}${subPath}` })
  }
}
writeFileSync(join(DIST, '404.html'), readFileSync(join(DIST, 'index.html'), 'utf8').replace(/<link rel="canonical"[^>]*>/, '').replace('index, follow', 'noindex'))

// ---------- sitemap, robots, manifest, llms.txt ----------
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemap.map(s => `  <url><loc>${s.loc}</loc><lastmod>${today}</lastmod>${s.img ? `<image:image><image:loc>${s.img}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`)
const BOTS = ['Googlebot', 'Google-Extended', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'CCBot', 'Applebot-Extended']
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\n${BOTS.map(b => `User-agent: ${b}\nAllow: /\n`).join('\n')}\nSitemap: ${SITE}/sitemap.xml\n`)
writeFileSync(join(DIST, 'manifest.webmanifest'), JSON.stringify({ name: 'Say the Elements · 元素怎么读', short_name: 'Elements', start_url: '/', display: 'standalone', background_color: '#070B14', theme_color: '#070B14', description: 'Hear every element of the periodic table, US and UK', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }] }, null, 1))
writeFileSync(join(DIST, 'llms.txt'), `# Say the Elements (元素怎么读)

> A periodic table that talks: the English names of all 118 chemical elements in American and British voices (normal, slow, example sentence), with dictionary IPA and localized names in English, Chinese, Japanese, Spanish, and Indonesian. ${SITE}

Languages:
${LANGS.map(l => `- ${LANG_META[l].native} (${LANG_META[l].htmlLang}): ${SITE}${langPrefix(l) || ''}/`).join('\n')}

IPA is shown only when two independent dictionaries agree (Oxford Learner's, Longman, Wiktionary, CMUdict); "unverified" marks the rest. Full sourced data: ${SITE}/elements.json

## Elements
${els.map(e => `- ${both(e)} (${e.symbol}, ${e.z}): US ${v(e, 'us') ? '/' + v(e, 'us') + '/' : 'unverified'}; UK ${v(e, 'uk') ? '/' + v(e, 'uk') + '/' : 'unverified'}; 中文 ${e.zh.name} ${e.zh.pinyin}; ${SITE}/element/${e.slug}/`).join('\n')}

## Other sites by Integ Life
${SISTERS.map(x => `- [${x.en}](${x.url}): ${x.about}`).join('\n')}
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
