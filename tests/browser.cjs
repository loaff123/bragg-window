const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

const here = path.resolve(__dirname, '..')
const root = process.env.STATIC_ROOT || here
const capture = process.env.CAPTURE
const prefix = '/bragg-window/'
const standards = JSON.parse(fs.readFileSync(path.join(here, 'standards.json'), 'utf8'))
const files = new Set([
  'index.html',
  'style.css',
  'app.mjs',
  'engine.mjs',
  'examples.mjs',
  'standards.json',
  '.nojekyll',
  'LICENSE',
  'NOTICE.md',
])
const mime = {
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.html': 'text/html',
}
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  const file = pathname.slice(prefix.length) || 'index.html'
  if (req.method !== 'GET' || !pathname.startsWith(prefix) || !files.has(file))
    return res.writeHead(404).end()
  fs.readFile(path.join(root, file), (err, buf) => {
    if (err) return res.writeHead(404).end()
    res.setHeader('Content-Type', (mime[path.extname(file)] || 'text/plain') + '; charset=utf-8')
    res.end(buf)
  })
})

// Cross-runtime transcendental functions can differ slightly between Node and Chromium.
function compareCli(a, b, field = 'report') {
  if (typeof a === 'number') {
    assert(Number.isFinite(b) && Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a)), field)
  } else if (a && typeof a === 'object') {
    assert.equal(Array.isArray(b), Array.isArray(a), field)
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), field)
    for (const key of Object.keys(a)) compareCli(a[key], b[key], field + '.' + key)
  } else assert.equal(a, b, field)
}

// Numeric and HKL cells may be quoted. HKL lists can contain commas.
function fields(line) {
  const parts = []
  let cell = '',
    quoted = false
  for (let i = 0; i < line.length; ++i) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && char === ',') {
      parts.push(cell)
      cell = ''
    } else cell += char
  }
  assert(!quoted, line)
  return [...parts, cell]
}

function checkCSV(text, report, solution, model, a) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  assert.equal(header, 'status,peak_deg,N,hkl,predicted_deg,residual_deg')
  const details = model.describe(report.input, solution, a)
  const pending = new Map(details.rows.map((r) => [r.n, r]))
  const extras = details.outliers.map((i) => report.input.peaks[i])
  function close(value, expected, line) {
    assert(value.trim() && Math.abs(Number(value) - expected) <= 0.00051, line)
  }
  for (const line of lines) {
    const row = fields(line)
    assert.equal(row.length, 6, line)
    const [status, peak, n, hkl, predicted, residual] = row
    if (status === 'extra') {
      const idx = extras.findIndex((x) => peak.trim() && Math.abs(Number(peak) - x) <= 0.00051)
      assert(idx >= 0, line)
      extras.splice(idx, 1)
      continue
    }
    const expected = pending.get(Number(n))
    assert(expected, line)
    pending.delete(expected.n)
    assert.equal(status, expected.i < 0 ? 'missing' : 'matched', line)
    assert(hkl.trim(), line)
    close(predicted, expected.predicted, line)
    if (expected.i >= 0) {
      close(peak, report.input.peaks[expected.i], line)
      close(residual, expected.residual, line)
    }
  }
  assert.equal(pending.size, 0)
  assert.equal(extras.length, 0)
}

async function exercise(browser, url, width, model, sample, cli) {
  const mobile = width < 500
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 940 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(20000)
  const get = (id) => page.locator('#' + id)
  const click = (el) => (mobile ? el.tap() : el.click())
  const save = (name, bytes) => {
    if (capture) fs.writeFileSync(path.join(capture, width + '-' + name), bytes)
  }
  const errors = [],
    issues = [],
    requests = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('requestfailed', (r) => errors.push([r.url(), r.failure()?.errorText]))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push([r.status(), r.url()])
  })
  page.on('request', (r) => requests.push([r.method(), r.url()]))
  async function checkView(label) {
    assert.deepEqual(
      await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth <= innerWidth]),
      [width, true],
      label + ' viewport or overflow',
    )
    const violations = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
      })
      return report.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
    })
    if (violations.length) issues.push({ label, violations })
    if (capture) save(label + '.png', await page.screenshot({ fullPage: true, animations: 'disabled' }))
  }
  async function ready(values = {}) {
    await page.waitForFunction(
      (expected) =>
        document.querySelector('#status[data-ready="true"]') &&
        Object.entries(expected).every(
          ([id, v]) => document.getElementById(id)?.textContent.trim() === String(v),
        ),
      values,
    )
  }
  async function download(id) {
    const pending = page.waitForEvent('download')
    await click(get(id))
    const file = await pending
    assert(
      file
        .suggestedFilename()
        .toLowerCase()
        .endsWith('.' + id),
    )
    return fs.readFileSync(await file.path(), 'utf8')
  }
  async function exportsFor(label, input, index = 0) {
    const json = await download('json')
    const report = JSON.parse(json)
    assert.deepEqual(report.input, input)
    assert(model.verify(report))
    if (label === 'demo') compareCli(cli, report)
    const solution = report.solutions[index]
    const position = Number(await get('position').inputValue())
    const a = solution.a[0] + (position / 1000) * (solution.a[1] - solution.a[0])
    await ready({ a: a.toFixed(7), family: solution.family })
    const csv = await download('csv')
    checkCSV(csv, report, solution, model, a)
    if (label === 'demo') {
      const statuses = csv
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((line) => fields(line)[0])
      assert.deepEqual(statuses.sort(), ['extra', ...Array(11).fill('matched'), 'missing'])
    }
    save(label + '.json', json)
    save(label + '.csv', csv)
  }
  const initial = { count: 1, family: 'D' }
  const example = sample(standards, 'shift')
  const demo = model.solve(example).solutions[0]
  try {
    await page.goto(url)
    await ready(initial)
    assert.match(await page.locator('html').getAttribute('lang'), /^en/)
    assert.equal(await get('example').inputValue(), 'shift')
    assert.equal(await get('position').inputValue(), '500')
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    await checkView('demo')
    await exportsFor('demo', example)
    for (const [key, edge] of [
      ['Home', 0],
      ['End', 1],
    ]) {
      await get('position').press(key)
      await ready({ a: demo.a[edge].toFixed(7) })
      assert.equal(await get('position').inputValue(), String(1000 * edge))
    }
    await exportsFor('endpoint', example)
    await get('example').selectOption('fork')
    await ready({ count: 2, family: 'F' })
    await exportsFor('fork', sample(standards, 'fork'))
    if (mobile) await get('next').tap()
    else await get('next').press('Enter')
    await ready({ count: 2, family: 'D' })
    await click(get('lang'))
    await ready({ count: 2, family: 'D' })
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    assert.match(await page.locator('body').innerText(), /[\u4e00-\u9fff]{4}/)
    await checkView('zh')
    await exportsFor('alternative', sample(standards, 'fork'), 1)
    await get('example').selectOption('fail')
    await ready({ count: 0 })
    await checkView('no-fit')
    await click(page.locator('#none button'))
    await ready({ count: 1, family: 'D' })
    await get('example').selectOption('six')
    await ready({ count: 2, family: 'P' })
    assert.match(await get('predict').innerText(), /153\.50/)
    await click(get('next'))
    await ready({ count: 2, family: 'I' })
    assert.match(await get('predict').innerText(), /131\.15/)
    await checkView('forecast')
    await get('example').selectOption('seven')
    await ready({ count: 1, family: 'I' })
    for (const { name, family } of standards) {
      await get('example').selectOption(name)
      await ready({ count: 1, family })
    }
    await click(get('reset'))
    await ready(initial)
    const edited = structuredClone(example)
    edited.peaks[0] = Number((edited.peaks[0] + 0.001).toFixed(3))
    await get('peaks').fill(edited.peaks.join(',\n'))
    assert(await get('json').isDisabled())
    await click(get('solve'))
    await ready(initial)
    await exportsFor('custom', edited)
    await get('peaks').fill('28, 41, 41, 65')
    await click(get('solve'))
    await get('error').waitFor({ state: 'visible' })
    assert.equal(await get('error').getAttribute('role'), 'alert')
    assert((await get('error').innerText()).trim())
    await checkView('invalid')
    await click(get('reset'))
    await ready(initial)
    assert(!(await get('error').isVisible()))
    const peaks = model
      .shells('P')
      .slice(3, 9)
      .map(({ n }) => model.angle(0.2 * Math.sqrt(n), 11.99))
    await get('peaks').fill(peaks.join(','))
    for (const [k, x] of Object.entries({
      zero: 1,
      tolerance: 0.25,
      missing: 4,
      extra: 2,
      wavelength: 0.4,
    }))
      await get(k).fill(String(x))
    await click(get('solve'))
    await ready({ count: 172 })
    await get('jump').selectOption('171')
    await ready({ page: '172 / 172' })
    await checkView('dense')
    await page.reload()
    await ready(initial)
    assert.equal(await get('example').inputValue(), 'shift')
    assert(
      requests.every(([method, u]) => {
        if (method !== 'GET' || !u.startsWith(url)) return false
        const resource = new URL(u).pathname.slice(prefix.length)
        return resource === '' || files.has(resource)
      }),
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(issues, [])
  } finally {
    console.log(JSON.stringify({ width, requests: requests.length, errors, issues }))
    await page.close()
  }
}

async function main() {
  const model = await import('../engine.mjs')
  const { sample } = await import('../examples.mjs')
  const cli = JSON.parse(
    execFileSync(process.execPath, ['cli.mjs', '--json'], { cwd: here, encoding: 'utf8' }),
  )
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    let url = process.argv[2]
    if (!url) {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
      url = 'http://127.0.0.1:' + server.address().port + prefix
    }
    assert.equal(new URL(url).pathname, prefix)
    if (capture) fs.mkdirSync(capture, { recursive: true })
    for (const width of [1280, 390]) await exercise(browser, url, width, model, sample, cli)
  } finally {
    await browser.close()
    if (server.listening) server.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
