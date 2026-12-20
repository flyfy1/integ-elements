// Fetch and cross-check element names for ja, es, id from Wikidata SPARQL.
// Outputs data/locales/names.json with source metadata, and prints any missing entries.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/manifest.ts'

const els: { z: number; symbol: string; slug: string; name: { iupac: string } }[] = JSON.parse(
  readFileSync(join(ROOT, 'data/elements.json'), 'utf8')
)

const SPARQL = `SELECT ?z ?item ?ja ?es ?id ?en WHERE {
  ?item wdt:P31 wd:Q11344; wdt:P1086 ?z.
  FILTER(?z <= 118)
  OPTIONAL { ?item rdfs:label ?ja FILTER(LANG(?ja)="ja") }
  OPTIONAL { ?item rdfs:label ?es FILTER(LANG(?es)="es") }
  OPTIONAL { ?item rdfs:label ?id FILTER(LANG(?id)="id") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en)="en") }
} ORDER BY ?z`

const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`
const res = await fetch(url, {
  headers: { 'User-Agent': 'integ-elements-i18n/1.0 (https://elements.integ.life)' },
})
if (!res.ok) throw new Error(`Wikidata SPARQL failed: ${res.status} ${res.statusText}`)
const json = await res.json() as {
  results: { bindings: Record<string, { value: string }>[] }
}

const byZ = new Map<number, { item: string; ja?: string; es?: string; id?: string; en?: string }>()
for (const b of json.results.bindings) {
  const z = Number(b.z.value)
  if (!Number.isInteger(z) || z < 1 || z > 118) continue
  byZ.set(z, {
    item: b.item.value,
    ja: b.ja?.value,
    es: b.es?.value,
    id: b.id?.value,
    en: b.en?.value,
  })
}

const today = new Date().toISOString().slice(0, 10)
const out: Record<string, { z: number; symbol: string; qid: string; ja: string; es: string; id: string }> = {}
const missing: string[] = []
for (const e of els) {
  const row = byZ.get(e.z)
  if (!row || !row.ja || !row.es || !row.id) {
    missing.push(`${e.z} ${e.symbol} (${e.slug}): ${JSON.stringify(row)}`)
    continue
  }
  out[e.slug] = {
    z: e.z,
    symbol: e.symbol,
    qid: row.item.split('/').pop()!,
    ja: row.ja,
    es: row.es,
    id: row.id,
  }
}

mkdirSync(join(ROOT, 'data/locales'), { recursive: true })
writeFileSync(
  join(ROOT, 'data/locales/names.json'),
  JSON.stringify({ source: 'Wikidata SPARQL (P31=Q11344, P1086<=118)', retrieved: today, url, names: out }, null, 2) + '\n'
)

console.log(`Saved ${Object.keys(out).length}/118 element names to data/locales/names.json`)
if (missing.length) {
  console.error('Missing entries:\n' + missing.join('\n'))
  process.exit(1)
}
