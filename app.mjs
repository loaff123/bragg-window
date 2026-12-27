import { solve, nextLine, describe, remedies } from './engine.mjs'
import { sample } from './examples.mjs'
const $ = (id) => document.getElementById(id)
let zh = false,
  standards,
  report,
  index = 0,
  csv,
  problem = ''
const t = (en, cn) => (zh ? cn : en)
const names = {
  P: ['Primitive', '简单立方'],
  I: ['Body-centred', '体心立方'],
  F: ['Face-centred', '面心立方'],
  D: ['Diamond', '金刚石型'],
}
const cases = {
  shift: [
    'Silicon · shifted',
    '硅 · 模拟偏移',
    'Synthetic edits to NBS silicon. Find the missing line and the extra peak after a +0.16° shift.',
    '在 NBS 硅表上模拟 +0.16° 偏移，找出漏峰与杂峰。',
  ],
  fork: [
    'Silicon · five lines',
    '硅 · 前五条',
    'Allow two missing lines. Can you distinguish diamond from face-centred cubic?',
    '允许两条漏峰。能区分金刚石型和面心立方吗？',
  ],
  six: [
    'Tungsten · six lines',
    '钨 · 前六条',
    'Two cells fit six lines. Compare their lattice parameters, then try seven lines.',
    '六条峰支持两种晶胞。比较晶格常数，再试七条峰。',
  ],
  seven: [
    'Tungsten · seven lines',
    '钨 · 前七条',
    'The seventh primitive shell breaks the spacing pattern. Compare the six-line case.',
    '简单立方第七条线不再符合间距规律。可对照六条峰的结果。',
  ],
  fail: [
    'Silicon · displaced line',
    '硅 · 单峰错位',
    'One silicon angle moved by +0.8° in this simulation. Test whether a common shift can explain it.',
    '模拟将硅的一条峰移动 +0.8°。检验共用零点能否解释。',
  ],
  W: ['Tungsten · NBS', '钨 · NBS'],
  Ag: ['Silver · NBS', '银 · NBS'],
  Si: ['Silicon · NBS', '硅 · NBS'],
  custom: [
    'Custom list',
    '自定义峰表',
    'Check the wavelength and experimental bounds for your own peak list.',
    '请根据自己的峰表检查波长和实验误差范围。',
  ],
}
const errors = {
  peaks: ['Use increasing decimal angles from 3 to 170°.', '请按递增顺序输入 3–170° 的十进制角度。'],
  count: ['Enter 4 to 24 peaks.', '请输入 4–24 条峰。'],
  wavelength: ['Wavelength must be 0.4–2.5 Å.', '波长范围为 0.4–2.5 Å。'],
  zero: ['Zero bound must be 0–1°.', '零点上限为 0–1°。'],
  tolerance: ['Tolerance must be 0.001–0.25°.', '容差范围为 0.001–0.25°。'],
  missing: ['Missing must be an integer from 0 to 4.', '漏峰数为 0–4 的整数。'],
  extra: ['Extra must be an integer from 0 to 2.', '杂峰数为 0–2 的整数。'],
}
const fields = ['wavelength', 'tolerance', 'zero', 'missing', 'extra']
const fixed = (x) => x.toFixed(7)
const span = (arr) => arr.map(fixed).join(' – ')
function intro() {
  const [, , en, cn] = cases[$('example').value]
  $('intro').textContent = en
    ? t(en, cn)
    : t(
        'Calculated reference angles at 25 °C, Cu Kα₁ radiation.',
        '25 °C 下的计算参考峰位，Cu Kα₁ 辐射。',
      )
}
function language() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  $('lang').textContent = t('简体中文', 'English')
  for (const el of document.querySelectorAll('[data-zh]')) {
    el.dataset.en ??= el.textContent
    el.textContent = t(el.dataset.en, el.dataset.zh)
  }
  for (const o of $('example').options) o.textContent = t(...cases[o.value])
  $('next').ariaLabel = t('Next assignment', '下一种解释')
  $('prev').ariaLabel = t('Previous assignment', '上一种解释')
  document.querySelector('.scroll').ariaLabel = t('Assignments', '逐峰核对')
  intro()
  render()
}
function preset(id) {
  $('example').value = id
  const d = sample(standards, id)
  $('peaks').value = d.peaks.join(', ')
  for (const k of fields) $(k).value = d[k]
  intro()
  calculate()
}
function calculate() {
  problem = ''
  report = null
  try {
    const parts = $('peaks')
      .value.trim()
      .split(/\s*[,，]\s*|\s+/)
    if (parts.some((x) => !/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x))) throw Error('peaks')
    const input = { peaks: parts.map(Number) }
    for (const k of fields) input[k] = $(k).valueAsNumber
    report = solve(input)
  } catch (e) {
    problem = e.message
  }
  const list = $('jump')
  list.replaceChildren()
  if (report?.solutions.length > 2) {
    const options = document.createDocumentFragment()
    report.solutions.forEach((s, i) =>
      options.append(
        new Option(
          i + 1 + ' · ' + s.family + ' · ' + fixed(s.point[0]) + ' Å · N = ' + s.indices.join(' '),
          i,
        ),
      ),
    )
    list.append(options)
  }
  index = 0
  $('position').value = 500
  render()
}
function render() {
  const n = report?.solutions.length
  $('error').hidden = !problem
  $('error').textContent = problem
    ? t(
        ...(errors[problem] || [
          'Search incomplete. Tighten bounds or reduce the list.',
          '求解未完成，请收紧范围或减少峰数。',
        ]),
      )
    : ''
  $('result').hidden = !n
  $('none').hidden = n !== 0
  $('status').dataset.ready = String(!!report)
  $('json').disabled = !report
  $('csv').disabled = !n
  if (!report) {
    $('status').textContent = problem ? t('Check inputs', '检查输入') : t('Run to update', '请重新求解')
    return
  }
  $('status').innerHTML =
    '<b id="count">' + n + '</b> ' + t(n === 1 ? 'assignment' : 'assignments', '种解释')
  if (!n) {
    $('none').textContent = t('No assignment fits these bounds. ', '这些范围内无解。')
    try {
      const options = remedies(report)
      if (!options.length)
        $('none').append(
          t(
            'Even four missing and two extra lines do not suffice. Check the model, wavelength and tolerances.',
            '即使允许四条漏峰和两条杂峰也无解。请检查模型、波长与容差。',
          ),
        )
      for (const option of options) {
        const b = document.createElement('button')
        b.textContent = t(
          'Try ' + option.missing + ' missing, ' + option.extra + ' extra',
          '尝试漏峰 ' + option.missing + '、杂峰 ' + option.extra,
        )
        b.onclick = () => {
          for (const k of ['missing', 'extra']) $(k).value = option[k]
          dirty()
          calculate()
        }
        $('none').append(b)
      }
    } catch {
      $('none').append(t('Expanded search incomplete.', '扩大范围后求解未完成。'))
    }
    return
  }
  $('prev').disabled = $('next').disabled = n === 1
  $('jump').hidden = n <= 2
  $('jump').ariaLabel = t('Select assignment', '选择解释')
  $('jump').value = String(index)
  $('page').textContent = index + 1 + ' / ' + n
  const s = report.solutions[index]
  const next = nextLine(report.input, s)
  $('predict').hidden = !next
  if (next)
    $('predict').textContent =
      t('Next allowed centre', '下一条允许线中心') +
      ' · N = ' +
      next.n +
      ' · ' +
      next.center.map((x) => x.toFixed(4)).join(' – ') +
      '° ' +
      t('(before measurement error)', '（未加测量误差）')
  $('family').textContent = s.family
  $('name').textContent = t(...names[s.family])
  $('span').innerHTML = s.a.map((x) => '<span>' + fixed(x) + '</span>').join('')
  $('note').textContent =
    t('Full zero range ', '零点总范围 ') +
    span(s.z) +
    '°. ' +
    t(
      'Move a to see which offsets can occur together. The dot uses the midpoint of that slice.',
      '移动 a 查看可以同时成立的零点范围。圆点取当前截面中点。',
    )
  update()
}
function update() {
  if (!report?.solutions.length) return
  const s = report.solutions[index],
    d = report.input
  const along = (f) => (f === 1 ? s.a[1] : s.a[0] + f * (s.a[1] - s.a[0]))
  const p = $('position').valueAsNumber / 1000
  const v = describe(d, s, along(p))
  $('a').textContent = fixed(v.a)
  $('position').ariaValueText = fixed(v.a) + ' Å'
  $('z').textContent = fixed(v.z)
  $('slice').textContent = t('At this a  ', '该 a 下 ') + span(v.offset) + '°'
  const y = (z) => (s.z[1] === s.z[0] ? 25 : 45 - (40 * (z - s.z[0])) / (s.z[1] - s.z[0]))
  const strips = Array.from({ length: 61 }, (_, i) =>
    describe(d, s, along(i / 60)).offset.map((z) => i * 4 + 5 + ',' + y(z)),
  )
  const poly = [...strips.map((x) => x[0]), ...strips.reverse().map((x) => x[1])].join(' ')
  const x = 5 + 240 * p
  $('band').innerHTML =
    '<svg viewBox="0 0 250 50" preserveAspectRatio="none"><polygon fill="#cbceff" stroke="#4f52cc" points="' +
    poly +
    '"/><path stroke="#2d318e" d="M' +
    x +
    ' 0v50"/><circle fill="#262a8f" cx="' +
    x +
    '" cy="' +
    y(v.z) +
    '" r="4"/></svg>'
  const rows = v.rows.map((r) => [
    r.i < 0 ? 'missing' : 'matched',
    d.peaks[r.i],
    r.n,
    r.hkl.map((h) => '(' + h.join(' ') + ')').join(' / '),
    r.predicted,
    r.residual,
  ])
  for (const i of v.outliers) rows.push(['extra', d.peaks[i]])
  rows.sort((l, r) => (l[1] ?? l[4]) - (r[1] ?? r[4]))
  const labels = {
    missing: t('Missing', '漏峰'),
    extra: t('Extra', '杂峰'),
    matched: t('Matched', '匹配'),
  }
  csv = 'status,peak_deg,N,hkl,predicted_deg,residual_deg\n'
  $('rows').innerHTML = rows
    .map((r) => {
      const [kind, peak, n, hkl, pred, res] = r,
        fmt = (v) => v?.toFixed(6) ?? ''
      const cells = [kind, fmt(peak), n, hkl, fmt(pred), fmt(res)]
      csv += cells.join(',') + '\n'
      cells[0] = labels[kind]
      return (
        '<tr class="' + kind + '">' + cells.map((c) => '<td>' + (c || '—') + '</td>').join('') + '</tr>'
      )
    })
    .join('')
  $('legend').innerHTML = ['matched', 'missing', 'extra']
    .map(
      (k) =>
        '<span class="' + k + '">' + labels[k] + ' ' + rows.filter((r) => r[0] === k).length + '</span>',
    )
    .join('')
  plot(rows)
}
function plot(rows) {
  const w = Math.max(240, $('plot').clientWidth)
  const vals = rows.flatMap((r) => [r[1], r[4]]).filter(Number.isFinite)
  const lo = Math.floor(Math.min(...vals) / 10) * 10,
    hi = Math.ceil(Math.max(...vals) / 10) * 10
  const map = (x) => 16 + ((w - 32) * (x - lo)) / (hi - lo)
  let lines = '<path d="M16 75H' + (w - 16) + '" stroke="#9298c5"/>'
  const step = Math.max(10, Math.ceil((48 * (hi - lo)) / (w - 32) / 10) * 10)
  for (let i = lo; i <= hi; i += step) {
    lines +=
      '<path d="M' +
      map(i) +
      ' 5V145" stroke="#464b72"/><text x="' +
      map(i) +
      '" y="163" text-anchor="middle" fill="#e0e4ff" font-size="12">' +
      i +
      '°</text>'
  }
  const lastLabel = { extra: -Infinity, missing: -Infinity }
  for (const [k, p, , , q] of rows) {
    const stick = (v, up, color) =>
      '<path stroke-width="2.5" stroke="' +
      color +
      '" d="M' +
      map(v) +
      (up ? ' 72v-46' : ' 78v46') +
      '"/>'
    if (p != null) lines += stick(p, true, k === 'extra' ? '#ff987f' : '#65ebd2')
    if (q != null) lines += stick(q, false, k === 'missing' ? '#ffd072' : '#65ebd2')
    const x = Math.max(23, Math.min(w - 23, map(p ?? q)))
    if (k === 'matched' || x - lastLabel[k] < 48) continue
    lastLabel[k] = x
    lines +=
      '<text x="' +
      x +
      '" y="' +
      (p != null ? 18 : 141) +
      '" text-anchor="middle" fill="#fff" font-size="12">' +
      (p ?? q).toFixed(2) +
      '</text>'
  }
  $('plot').innerHTML = '<svg viewBox="0 0 ' + w + ' 170">' + lines + '</svg>'
}
function dirty() {
  report = null
  problem = ''
  $('example').value = 'custom'
  intro()
  render()
}
function download(content, type) {
  const link = document.createElement('a')
  link.download = 'bragg-window.' + type
  link.href = URL.createObjectURL(
    new Blob([content], { type: type === 'json' ? 'application/json' : 'text/csv' }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 20000)
}
async function start() {
  const res = await fetch('./standards.json')
  standards = await res.json()
  for (const key of Object.keys(cases)) {
    const o = new Option(cases[key][0], key)
    o.disabled = key === 'custom'
    $('example').add(o)
  }
  $('lang').onclick = () => {
    zh = !zh
    language()
  }
  $('example').onchange = (e) => preset(e.target.value)
  $('form').oninput = dirty
  $('form').onsubmit = (e) => {
    e.preventDefault()
    calculate()
  }
  $('reset').onclick = () => preset('shift')
  $('jump').onchange = (e) => {
    index = Number(e.target.value)
    $('position').value = 500
    render()
  }
  $('position').oninput = update
  window.addEventListener('resize', update)
  for (const [id, dir] of [
    ['prev', -1],
    ['next', 1],
  ])
    $(id).onclick = () => {
      const n = report.solutions.length
      index = (index + dir + n) % n
      $('position').value = 500
      render()
    }
  $('json').onclick = () => download(JSON.stringify(report, null, 2) + '\n', 'json')
  $('csv').onclick = () => download(csv, 'csv')
  language()
  preset('shift')
}
start().catch(() => {
  $('status').textContent =
    'Could not load reference data. Serve over HTTP. / 请通过 HTTP 加载参考数据。'
})
