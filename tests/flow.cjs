const { chromium } = require('playwright-core')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const base = process.argv[2]
const errors = []
let browser
const act = (page, name) =>
  page
    .locator('[data-act="' + name + '"]:visible')
    .first()
    .click()
const check = async (page) =>
  assert(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('dialog[open]')].every((d) => d.scrollWidth <= d.clientWidth),
    ),
    page.url() + ' ' + JSON.stringify(page.viewportSize()),
  )
async function audit(p) {
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const issues = await p.evaluate(async () =>
    (await axe.run()).violations.map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
    ]),
  )
  if (issues.length) {
    console.log(JSON.stringify(issues))
    errors.push(...issues)
  }
}
async function test() {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } })
  ctx.setDefaultTimeout(4800)
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  ctx.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const p = await ctx.newPage()
  const click = (a) => act(p, a)
  const wait = (sel) => p.locator(sel).first().waitFor()
  await p.goto(base)
  await wait('#lang')
  await audit(p)

  const nav = async (page, key) => page.click('nav a[href="#' + key + '"]')
  const ready = async (page) => page.waitForSelector('.artist')
  await p.evaluate(() => Promise.all([...document.images].map((im) => im.decode())))
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 810 })
    for (const [idx, lang] of ['zh-Hant', 'en', 'ja'].entries()) {
      await p.selectOption('#lang', String(idx))
      assert.equal(await p.getAttribute('html', 'lang'), lang)
      for (const key of ['visits', 'calendar', 'book']) {
        await nav(p, key)
        await check(p)
      }
      await click('artist:1')
      await click('next')
      await check(p)
      if ((await p.getAttribute('[data-act="service:0"]', 'aria-pressed')) === 'false')
        await click('service:0')
      await click('next')
      await check(p)
      await click('first')
      await p.locator('.slots button').first().click()
      await click('next')
      await check(p)
      await click('step:0')
    }
  }
  await p.reload()
  await ready(p)
  assert.equal(await p.getAttribute('html', 'lang'), 'ja')
  await p.selectOption('#lang', '0')
  console.log('3 languages × 5 viewports, services and calendar')
  const q = await ctx.newPage()
  for (const page of [p, q]) {
    await page.clock.setFixedTime(new Date('2027-01-05T10:00:00+08:00'))
    await page.goto(base + '?demo=1')
    await ready(page)
    await act(page, 'next')
    assert(await page.isDisabled('[data-act="next"]'))
    await act(page, 'service:0')
    await act(page, 'service:3')
    await act(page, 'next')
    assert.match(await page.innerText('.bill'), /2,600/)
    assert.match(await page.innerText('.bill'), /105/)
    assert.equal(await page.locator('.slots button').first().innerText(), '10:30')
    assert.equal(await page.locator('.slots button').last().innerText(), '17:00')
    await act(page, 'time:630')
    await act(page, 'next')
    await page.fill('[name=alias]', '   ')
    await act(page, 'next')
    await page.waitForSelector('aside .err:not(:empty)')
    await page.fill('[name=alias]', 'Rin')
    await page.fill('[name=note]', '<soft> & natural')
  }
  await Promise.all([p, q].map((page) => act(page, 'next')))
  await Promise.all([p, q].map((page) => page.waitForSelector('dialog[open],aside .err:has-text("時段")')))
  const win = (await p.locator('dialog[open]').count()) ? p : q
  const other = win === p ? q : p
  assert.equal(await other.locator('dialog[open]').count(), 0)
  assert.match(await other.innerText('.err'), /時段/)
  assert.equal(await other.inputValue('[name=alias]'), 'Rin')
  const download = win.waitForEvent('download')
  await win.click('dialog [data-act="ics:1"]')
  const f = await download,
    content = fs.readFileSync(await f.path(), 'utf8')
  assert(content.includes('DTSTART:20270105T023000Z') && content.includes('DTEND:20270105T041500Z'))
  await act(win, 'close')
  await win.reload()
  await win.waitForSelector('.receipt')
  assert.match(await win.innerText('.memo'), /<soft>/)
  await nav(other, 'calendar')
  await act(other, 'shift:0')
  await other.selectOption('#working', 'off')
  await act(other, 'save')
  await other.waitForSelector('dialog .err:not(:empty)')
  await act(other, 'close')
  await act(other, 'shift:1')
  await other.selectOption('#working', 'off')
  await act(other, 'save')
  await other.waitForSelector('dialog', { state: 'hidden' })
  await other.reload()
  await other.waitForSelector('.roster')
  assert.match(await other.locator('.roster article').nth(1).innerText(), /休假/)
  await act(win, 'edit:1')
  await act(win, 'next')
  await act(win, 'next')
  await act(win, 'time:780')
  await act(win, 'next')
  await act(win, 'next')
  await win.waitForSelector('dialog[open]')
  assert.match(await win.innerText('dialog'), /13:00/)
  await act(win, 'close')
  await nav(other, 'visits')
  await act(other, 'drop:1')
  await act(win, 'drop:1')
  await act(win, 'cancel')
  await win.waitForSelector('dialog', { state: 'hidden' })
  await act(other, 'cancel')
  await other.waitForSelector('dialog .err:not(:empty)')
  await act(win, 'tab:1')
  assert.equal(await win.locator('.visits article').count(), 1)
  await audit(win)
  await act(other, 'close')
  await act(win, 'new')
  await act(win, 'next')
  await act(win, 'service:4')
  await act(win, 'next')
  await act(win, 'time:630')
  await act(win, 'next')
  await win.fill('[name=alias]', 'Yuki')
  await act(win, 'next')
  await win.waitForSelector('dialog .receipt:has-text("10:30")')
  await act(other, 'edit:2')
  await act(other, 'next')
  await act(other, 'next')
  await act(other, 'time:780')
  await act(other, 'next')
  await act(other, 'next')
  await other.waitForSelector('dialog .receipt:has-text("13:00")')
  await win.waitForSelector('dialog .receipt:has-text("13:00")')
  const changed = win.waitForEvent('download')
  await win.click('dialog [data-act="ics:2"]')
  const latest = fs.readFileSync(await (await changed).path(), 'utf8')
  assert(latest.includes('DTSTART:20270105T050000Z') && latest.includes('SEQUENCE:2'))
  await act(other, 'close')
  await act(other, 'drop:2')
  await act(other, 'cancel')
  await win.waitForSelector('dialog[open]', { state: 'hidden' })
  assert.equal(await win.locator('[data-act="ics:2"]').count(), 0)
  await act(win, 'new')
  await act(win, 'next')
  await act(win, 'service:0')
  await act(win, 'next')
  await act(win, 'time:630')
  await act(win, 'next')
  await win.fill('[name=alias]', 'Yuki')
  await act(win, 'next')
  await win.waitForSelector('dialog [data-act="ics:3"]')
  await win.clock.setFixedTime(new Date('2027-01-05T10:31:00+08:00'))
  await win.waitForSelector('dialog[open]', { state: 'hidden' })
  console.log('live receipt updates, revised calendar file, cancellation and expiry')
  console.log(
    'lead time, duration, simultaneous writes, .ics, shift conflicts, reschedule, stale cancellation',
  )
  const retryPage = await ctx.newPage()
  await retryPage.addInitScript(() => {
    const failures = Number(sessionStorage.getItem('failures') ?? '2')
    if (failures > 0) {
      sessionStorage.setItem('failures', String(failures - 1))
      indexedDB.open = () => {
        throw Error('blocked')
      }
    }
  })
  await retryPage.goto(base)
  for (const remaining of ['1', '0']) {
    await retryPage.waitForSelector('[data-act=retry]')
    assert.equal(await retryPage.evaluate(() => sessionStorage.getItem('failures')), remaining)
    await Promise.all([retryPage.waitForEvent('load'), act(retryPage, 'retry')])
  }
  await retryPage.waitForSelector('#lang')
  console.log('manual recovery after two failed storage initializations')

  assert.deepEqual(errors, [])
  console.log('PASS', base)
}
test()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => browser?.close())
