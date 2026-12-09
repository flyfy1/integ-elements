// node --test scripts/analytics.test.ts — traffic-source attribution of the GA page views, the family GTM loader
// (same page fields, feature_use) and the internal-device switch.
import test from 'node:test'
import assert from 'node:assert/strict'

const g = globalThis as Record<string, unknown>
const location = { hostname: 'elements.integ.life', pathname: '/', search: '?utm_source=sitecheck&foo=bar&utm_medium=test' }
const document = { referrer: 'https://www.google.com/search?q=x', hidden: false, cookie: '', readyState: 'loading', createElement: () => ({}), head: { append() {} }, addEventListener() {} }
const win: Record<string, unknown> = { location, document, addEventListener() {}, setInterval() {} }
win.top = win.self = win
Object.assign(g, { window: win, location, document, addEventListener() {}, localStorage: { getItem: () => null, setItem() {} } })

const { externalReferrer, feature, pageView, utmQuery } = await import('../src/analytics.ts')
const calls = () => (win.dataLayer as ArrayLike<unknown>[]).map(a => Array.from(a))
const plain = () => (win.dataLayer as Record<string, unknown>[]).filter(v => typeof v.event === 'string')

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
  for (const c of calls().filter(c => c[0] === 'config')) assert.equal((c[2] as { page_referrer: string }).page_referrer, 'https://www.google.com/')
  const views = calls().filter(c => c[0] === 'event' && c[1] === 'page_view').map(c => c[2] as Record<string, unknown>)
  assert.deepEqual(views.map(v => [v.page_location, v.page_referrer]), [
    ['https://elements.integ.life/?utm_source=sitecheck&utm_medium=test', 'https://www.google.com/'],
    ['https://elements.integ.life/quiz/', ''],
  ])
  assert.deepEqual(views[0].send_to, ['G-9YQMKJLGYB', 'G-S3SWEL5RC8'])
  assert.doesNotMatch(JSON.stringify(calls()), /foo/)
})

test('the family GTM loader gets the same page fields as the page_views and never sends page_view', () => {
  const [init, page] = plain() as { event: string; integ: Record<string, unknown> }[]
  assert.equal(init.event, 'integ_init')
  assert.deepEqual({ ...init.integ }, { v: 1, ga_id: 'G-9YQMKJLGYB', kind: 'content', private: 0, page_location: 'https://elements.integ.life/?utm_source=sitecheck&utm_medium=test', page_title: 'Elements · Table', page_referrer: 'https://www.google.com/' })
  assert.equal(page.event, 'integ_page')
  assert.equal(page.integ.page_location, 'https://elements.integ.life/quiz/')
  assert.equal(page.integ.page_referrer, '')
  assert.ok(!plain().some(v => v.event === 'page_view'))
})

test('feature_use: fixed ids, once per page load each', () => {
  feature('audio_play')
  feature('audio_play')
  feature('quiz_start')
  const evs = plain().filter(v => v.event === 'integ_event').map(v => JSON.parse(JSON.stringify(v.integ_ev)))
  assert.deepEqual(evs, [{ name: 'feature_use', item: 'audio_play' }, { name: 'feature_use', item: 'quiz_start' }])
})

test('an internal device (integ_internal=1 cookie) queues nothing and loads no tag', async () => {
  const before = (win.dataLayer as unknown[]).length
  // a fresh copy of the module, as on a new page load
  const fresh = await import('../src/analytics.ts?internal')
  document.cookie = 'integ_internal=1'
  fresh.pageView('Table', '/')
  fresh.feature('element_detail')
  assert.equal((win.dataLayer as unknown[]).length, before)
  document.cookie = ''
})
