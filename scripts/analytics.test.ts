// node --test scripts/analytics.test.ts — traffic-source attribution of the GA page views.
import test from 'node:test'
import assert from 'node:assert/strict'

const g = globalThis as Record<string, unknown>
const location = { hostname: 'elements.integ.life', pathname: '/', search: '?utm_source=sitecheck&foo=bar&utm_medium=test' }
const document = { referrer: 'https://www.google.com/search?q=x', hidden: false, createElement: () => ({}), head: { append() {} }, addEventListener() {} }
const win: Record<string, unknown> = { location }
win.top = win.self = win
Object.assign(g, { window: win, location, document, addEventListener() {}, localStorage: { getItem: () => null, setItem() {} } })

const { externalReferrer, pageView, utmQuery } = await import('../src/analytics.ts')

test('only utm params are kept, in a fixed order', () => {
  assert.equal(utmQuery('?foo=bar&utm_medium=test&utm_source=sitecheck'), '?utm_source=sitecheck&utm_medium=test')
  assert.equal(utmQuery('?foo=bar'), '')
})

test('an external referrer is sent as its origin; same-host and empty referrers are not', () => {
  assert.equal(externalReferrer('https://www.google.com/search?q=x', 'elements.integ.life'), 'https://www.google.com/')
  assert.equal(externalReferrer('https://elements.integ.life/zh/', 'elements.integ.life'), '')
  assert.equal(externalReferrer('', 'elements.integ.life'), '')
})

test('the first page_view carries the referrer and utm params, later ones no referrer', () => {
  pageView('Table', '/')
  location.search = ''
  pageView('Quiz', '/quiz/')
  const calls = (win.dataLayer as ArrayLike<unknown>[]).map(a => Array.from(a))
  for (const c of calls.filter(c => c[0] === 'config')) assert.equal((c[2] as { page_referrer: string }).page_referrer, 'https://www.google.com/')
  const views = calls.filter(c => c[0] === 'event' && c[1] === 'page_view').map(c => c[2] as Record<string, unknown>)
  assert.deepEqual(views.map(v => [v.page_location, v.page_referrer]), [
    ['https://elements.integ.life/?utm_source=sitecheck&utm_medium=test', 'https://www.google.com/'],
    ['https://elements.integ.life/quiz/', ''],
  ])
  assert.deepEqual(views[0].send_to, ['G-9YQMKJLGYB', 'G-S3SWEL5RC8'])
  assert.doesNotMatch(JSON.stringify(calls), /foo/)
})
