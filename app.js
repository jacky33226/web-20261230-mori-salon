import { $, icon as i, btn, esc, language, toast, database, popup, dialog, dismiss, money } from './core.js'
import { messages } from './lang.js'
import {
  day,
  stamp,
  fmt,
  names,
  services,
  minutes,
  fee,
  end,
  shift,
  times,
  visits,
  reserve,
  update,
  cancel,
  key,
} from './model.js'
const { t, pick, selector, set } = language('mori.locale', messages)
const pages = ['book', 'visits', 'calendar'],
  steps = ['stylist', 'services', 'when', 'confirm']
const blank = () => ({ stylist: 0, services: [], date: day(), start: null, alias: '', note: '' })
let data,
  commit,
  view,
  draft = blank(),
  step = 0,
  week = 0,
  historyTab = 0,
  planDate = day(),
  editing,
  locked = false,
  warning = '',
  epoch = 0
const icon = (k, n = 18) => i(k, n)
const off = (flag) => (flag ? 'disabled' : '')
const press = (flag) => 'aria-pressed="' + flag + '"'
const face = (n, cls = '') => `<img src="assets/${n}.webp" alt="" class="${cls}">`
const picture = (n) => face(n, 'avatar')
const ref = (b) => 'M' + String(b.id).padStart(4, '0')
const description = (b) => b.services.map((n) => t(services[n][0])).join(' + ')
const duration = (b) => minutes(b) + ' ' + t('minutes')
const range = (b) => fmt(b.start) + ' – ' + fmt(end(b))
const dateText = (d, opts = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }) =>
  new Date(stamp(d)).toLocaleDateString(document.documentElement.lang, { ...opts, timeZone: 'Asia/Taipei' })
const status = (b) =>
  b.cancelled
    ? 'void'
    : stamp(b.date, end(b)) <= Date.now()
      ? 'elapsed'
      : stamp(b.date, b.start) <= Date.now()
        ? 'ongoing'
        : 'active'
const alerts = () => '<p role="alert" class="err">' + esc(warning) + '</p>'
const demo = () => '<p class="demo">' + t('demo') + '</p>'
const field = (label, value) =>
  `<div class="spec"><small>${t(label)}</small><strong>${value}</strong></div>`
const modal = (title, html) => popup(title, html + '<p class="err" role="alert"></p>', t('close'))
function header() {
  return `<a class="skip" href="#main">${t('skip')}</a><header><div class="line wrap"><a class="brand row" href="#book"><img src="assets/logo.svg" width="42" alt=""><span>MORI<small>HAIR ATELIER</small></span></a><nav>${pages.map((x, j) => `<a href="#${x}" ${x === view ? 'aria-current="page"' : ''}>${i(['calendar-days', 'calendar-check', 'calendar-range'][j], 17)}${t(x)}</a>`).join('')}</nav>${selector()}</div></header>`
}
function hero() {
  return `<div class="hero"><div class="wrap"><div class="eyebrow">MORI &nbsp; / &nbsp; HAIR ATELIER</div><h1>${t('hero')}</h1><div class="row location">${i('map-pin', 16)}${t('intro')}<span></span>${i('clock', 16)}10:00 – 20:00</div></div></div>`
}
function path() {
  return `<ol class="path">${steps.map((x, j) => `<li class="${step >= j ? 'on' : ''}" ${step === j ? 'aria-current="step"' : ''}>${btn('step:' + j, '<b>' + (j < step ? i('check', 15) : j + 1) + '</b>' + t(x), '', '', off(j >= step))}</li>`).join('')}</ol>`
}
function team() {
  return `<div class="team">${names.map((x, j) => btn('artist:' + j, face(j) + `<span class="bio"><span class="line"><strong>${x}</strong><span class="tick">${i('check', 14)}</span></span><small>${t('m' + j)}</small></span>`, 'artist', '', press(j === draft.stylist))).join('')}</div>`
}
function menu() {
  return `<div class="services">${services.map(([k, m, c, s], j) => btn('service:' + j, `<span class="round">${i(s, 22)}</span><span class="grow"><strong>${t(k)}</strong><small>${t(k + 'Info')}</small></span><span class="price">${money(c)}<small>${m} ${t('minutes')}</small></span><span class="tick">${i('check', 14)}</span>`, 'service', '', press(draft.services.includes(j)))).join('')}</div>`
}
function schedule() {
  const dates = Array.from({ length: 7 }, (_, j) => day(week * 7 + j)),
    list = times(data, draft, draft.date)
  return `<div class="line dateTitle">${btn('week:-1', i('chevron-left'), 'ico', t('weekPrev'), off(!week))}<strong>${dates[0].replaceAll('-', '/')} – ${dates[6].slice(5).replace('-', '/')}</strong>${btn('week:1', i('chevron-right'), 'ico', t('weekNext'), off(week === 5))}</div>
 <div class="dates">${dates
   .map((d) => {
     const state = !shift(data, draft.stylist, d) ? 'off' : times(data, draft, d).length ? 'open' : 'full'
     return btn(
       'date:' + d,
       `<span>${dateText(d, { weekday: 'short' })}</span><b>${Number(d.slice(-2))}</b><span>${t(state)}</span>`,
       '',
       '',
       press(draft.date === d),
     )
   })
   .join('')}</div>
 <div class="line subhead"><strong>${dateText(draft.date)}</strong>${btn('first', t('first'), 'link')}</div>
 ${list.length ? `<div class="slots">${list.map((start) => btn('time:' + start, fmt(start), 'outline', '', press(start === draft.start))).join('')}</div>` : `<p class="empty">${t('blocked')}</p>`}`
}
function review() {
  const b = draft
  return `<div class="review"><div class="row">${picture(b.stylist)}<div class="grow"><h3>${names[b.stylist]} · ${description(b)}</h3><p>${dateText(b.date)} · ${range(b)}</p></div></div></div>
 <label class="field">${t('alias')} *<input name="alias" value="${esc(b.alias)}" autocomplete="off" placeholder="${t('hint')}"></label>
 <label class="field">${t('ideas')}<textarea name="note">${esc(b.note)}</textarea></label>${demo()}`
}
function aside() {
  const b = draft,
    unset = '<span class="muted">' + t('unpicked') + '</span>'
  return `<aside><h2 class="row">${i('calendar-check', 21)}${t('summary')}</h2>
 <div class="who row">${picture(b.stylist)}<div><small>${t('stylist')}</small><h3>${names[b.stylist]}</h3></div></div>
 ${field('services', description(b) || unset)}${field('when', b.start === null ? unset : dateText(b.date) + '<br>' + range(b))}
 <div class="bill">${field('duration', duration(b))}${field('fee', money(fee(b)))}</div>
 ${alerts()}<div class="nextbar"><span>${duration(b)}<strong>${money(fee(b))}</strong></span>${btn('next', t(step === 3 ? (b.id ? 'rebook' : 'commit') : 'next') + i('arrow-right', 17), 'block primary', '', off((step === 1 && !b.services.length) || (step >= 2 && b.start === null)))}</div>
 ${step ? btn('back', i('arrow-left', 16) + t('prev'), 'block link') : ''}
 </aside>`
}
function booking() {
  return `${!step && !draft.id ? hero() : ''}<div class="wrap">
 ${draft.id ? `<div class="line banner">${t('changing')} · ${ref(draft)}${btn('abort', t('abort'), 'link')}</div>` : ''}
 ${path()}<div class="layout"><section><h2 tabindex="-1" id="heading" ${step || draft.id ? 'role="heading" aria-level="1"' : ''}>${t('s' + (step + 1))}</h2><p class="intro">${t('help' + (step + 1))}</p>${[team, menu, schedule, review][step]()}</section>${aside()}</div></div>`
}
function receipt(b) {
  return `<div class="row receipt">${picture(b.stylist)}<div class="grow"><strong>${names[b.stylist]} · ${description(b)}</strong><p>${dateText(b.date)} · ${range(b)}</p><p class="muted">${esc(b.alias)} · ${duration(b)} · ${money(fee(b))}</p></div></div>${b.note ? '<p class="memo">' + esc(b.note) + '</p>' : ''}`
}
function list() {
  const rows = data.visits
    .filter((b) => ['active', 'ongoing'].includes(status(b)) === !historyTab)
    .sort((a, b) => (stamp(a.date, a.start) - stamp(b.date, b.start)) * (historyTab ? -1 : 1))
  return `<div class="wrap visits"><div class="line head"><h1>${t('visits')}</h1>${btn('new', i('plus', 16) + t('new'), 'primary')}</div>
 <div class="tabs row">${['upcoming', 'history'].map((x, j) => btn('tab:' + j, t(x), '', '', press(historyTab === j))).join('')}</div>
 ${
   rows
     .map(
       (
         b,
       ) => `<article><div class="line"><b>${ref(b)}</b><span class="badge">${t(status(b))}</span></div>${receipt(b)}
 ${status(b) === 'active' ? `<div class="tools">${btn('ics:' + b.id, i('download', 16) + t('export'), 'link')}${btn('drop:' + b.id, t('drop'), 'outline')}${btn('edit:' + b.id, t('modify'), 'primary')}</div>` : ''}</article>`,
     )
     .join('') || '<p class="empty">' + t('empty') + '</p>'
 }${demo()}</div>`
}
const hours = (h) => (h ? h.map(fmt).join(' – ') : t('off'))
function calendar() {
  return `<div class="wrap calendar"><div class="line head"><div><h1>${t('calendar')}</h1><p class="intro">${t('plan')}</p></div>
 <div class="row dayControl">${btn('plan:-1', i('chevron-left'), 'ico', dateText(addDay(-1)), off(planDate === day()))}<input type="date" id="plan" class="text" value="${planDate}" min="${day()}" max="${day(41)}" aria-label="${t('date')}">${btn('plan:1', i('chevron-right'), 'ico', dateText(addDay(1)), off(planDate === day(41)))}</div></div>
 <div class="roster">${names
   .map((n, j) => {
     const h = shift(data, j, planDate),
       slots = visits(data, j, planDate).sort((a, b) => a.start - b.start)
     return `<article><div class="row">${picture(j)}<h3>${n}</h3></div><div class="line hours"><strong>${hours(h)}</strong>${btn('shift:' + j, i('pencil', 15) + t('shift'), 'link')}</div>
 ${slots.map((b) => `<div class="blockslot"><b>${range(b)}</b><p>${description(b)}</p><small>${ref(b)} · ${esc(b.alias)}</small></div>`).join('') || '<p class="empty">' + t(h ? 'empty' : 'off') + '</p>'}</article>`
   })
   .join('')}</div>${demo()}</div>`
}
function addDay(n) {
  return new Date(Date.parse(planDate) + n * 86400000).toISOString().slice(0, 10)
}
function shiftEditor(j) {
  const h = shift(data, j, planDate)
  editing = { j, date: planDate, rev: data.shifts[key(j, planDate)]?.rev || 0 }
  const times = (id, v) =>
    `<label class="field">${t(id)}<select id="${id}">${Array.from({ length: 21 }, (_, n) => 600 + n * 30)
      .map((m) => `<option value="${m}" ${m === v ? 'selected' : ''}>${fmt(m)}</option>`)
      .join('')}</select></label>`
  modal(
    t('shift'),
    `<div class="row">${picture(j)}<h3>${names[j]} · ${planDate}</h3></div><label class="field">${t('shift')}<select id="working"><option value="on">${t('work')}</option><option value="off" ${h ? '' : 'selected'}>${t('off')}</option></select></label><div id="hours" ${h ? '' : 'hidden'}>${times('start', h?.[0] || 600)}${times('end', h?.[1] || 1200)}</div>${btn('reset', t('reset'), 'outline block')}${btn('save', t('save'), 'primary block')}`,
  )
}
function showReceipt(item, changed) {
  if (!item || status(item) !== 'active') {
    dismiss()
    toast(t(item?.cancelled ? 'cancelled' : 'stale'))
    return
  }
  modal(
    t(changed ? 'changed' : 'thanks') + ' · ' + ref(item),
    '<div data-receipt="' +
      item.id +
      '" data-version="' +
      item.rev +
      '" aria-live="polite">' +
      receipt(item) +
      '</div>' +
      btn('ics:' + item.id, i('download') + t('export'), 'outline block') +
      btn('close', t('visits'), 'primary block'),
  )
}
function refreshReceipt() {
  const card = dialog.open && $('[data-receipt]', dialog)
  if (!card) return
  const visit = data.visits.find((o) => o.id === Number(card.dataset.receipt))
  if (!visit || status(visit) !== 'active' || visit.rev !== Number(card.dataset.version))
    showReceipt(visit, true)
}
function render() {
  refreshReceipt()
  if (!data) return
  const focus = document.activeElement
  const node = focus?.dataset.act,
    field = focus?.name,
    pos = focus?.selectionStart,
    last = focus?.selectionEnd
  $('#app').innerHTML =
    header() +
    `<main id="main" tabindex="-1">${{ book: booking, visits: list, calendar }[view]()}</main><footer>MORI &nbsp; HAIR ATELIER · TAIPEI ${view === 'book' && step !== 3 ? demo() : ''}</footer>`
  if (!dialog.open) {
    if (node) $('[data-act="' + CSS.escape(node) + '"]')?.focus({ preventScroll: true })
    if (field && ['note', 'alias'].includes(field)) {
      const next = $('[name=' + field + ']')
      next?.focus({ preventScroll: true })
      next?.setSelectionRange(pos, last)
    }
  }
}
function route() {
  epoch++
  dismiss()
  warning = ''
  view = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'book'
  syncDates()
  render()
  window.scrollTo(0, 0)
}
function go(page) {
  if (location.hash !== '#' + page) history.pushState(null, '', '#' + page)
  route()
}
function syncDates() {
  if (planDate < day() || planDate > day(41)) planDate = day()
  if (draft.date < day() && step !== 3) {
    draft.date = day()
    draft.start = null
  }
  if (step === 2 && draft.start !== null && !times(data, draft, draft.date).includes(draft.start))
    draft.start = null
  if (step === 2) week = Math.floor((Date.parse(draft.date) - Date.parse(day())) / 604800000)
}
function move(n) {
  step = n
  if (n === 2) {
    syncDates()
    if (!times(data, draft, draft.date).includes(draft.start)) draft.start = null
  }
  render()
  window.scrollTo(0, 0)
  $('#heading')?.focus({ preventScroll: true })
}
function calendarFile(b) {
  const dt = (x) => new Date(x).toISOString().replaceAll('-', '').replaceAll(':', '').split('.')[0] + 'Z'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MORI//Booking demo//EN',
    'BEGIN:VEVENT',
    'UID:mori-' + b.id + '-' + b.created + '@mori.example',
    'SEQUENCE:' + b.rev,
    'DTSTAMP:' + dt(Date.now()),
    'DTSTART:' + dt(stamp(b.date, b.start)),
    'DTEND:' + dt(stamp(b.date, end(b))),
    'SUMMARY:MORI (Demo) - ' + names[b.stylist],
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }))
  a.download = ref(b) + '.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function first() {
  for (let j = 0; j < 42; j++) {
    const date = day(j)
    if (times(data, draft, date).length) {
      draft.date = date
      week = Math.floor(j / 7)
      draft.start = null
      return
    }
  }
  warning = t('blocked')
}
async function act(a, x) {
  if (a === 'retry') return location.reload()
  if (a === 'close') return dismiss()
  const n = Number(x),
    origin = epoch
  warning = ''
  if (a === 'step' || a === 'back') return move(a === 'back' ? step - 1 : n)
  if (a === 'artist' && draft.stylist !== n) {
    draft.stylist = n
    draft.start = null
  }
  if (a === 'service') {
    const list = draft.services
    draft.services = list.includes(n) ? list.filter((j) => j !== n) : [...list, n].sort()
    draft.start = null
  }
  if (a === 'first') first()
  if (a === 'week') {
    week += n
    draft.date = day(week * 7)
    draft.start = null
  }
  if (a === 'date') {
    draft.date = x
    draft.start = null
  }
  if (a === 'time') draft.start = n
  if (a === 'next') {
    if (step < 3) {
      if (step === 1 && !times(data, draft, draft.date).length) first()
      return move(step + 1)
    }
    const b = { ...draft, created: draft.created || Date.now() }
    const saved = await commit((s) => reserve(s, b))
    const item = saved.visits.find((o) => o.id === (b.id || saved.counter))
    draft = blank()
    step = 0
    historyTab = 0
    if (origin !== epoch) {
      render()
      return
    }
    go('visits')
    return showReceipt(
      data.visits.find((o) => o.id === item.id),
      !!b.id,
    )
  }
  if (a === 'new' || a === 'abort') {
    draft = blank()
    step = 0
    week = 0
    return go(a === 'new' ? 'book' : 'visits')
  }
  if (a === 'tab') historyTab = n
  if (['edit', 'drop', 'ics'].includes(a)) {
    const b = data.visits.find((o) => o.id === n)
    if (a === 'ics') {
      const card = $('[data-receipt]', dialog)
      const shown = card ? Number(card.dataset.version) : b?.rev
      const latest = (await commit()).visits.find((o) => o.id === n)
      if (!latest || status(latest) !== 'active' || latest.rev !== shown || origin !== epoch) {
        refreshReceipt()
        throw Error('stale')
      }
      return calendarFile(latest)
    }
    if (!b || status(b) !== 'active') throw Error('stale')
    if (a === 'edit') {
      draft = { ...b }
      step = 0
      return go('book')
    }
    editing = b
    return modal(
      t('drop'),
      receipt(b) + '<p>' + t('sure') + '</p>' + btn('cancel', t('drop'), 'primary block'),
    )
  }
  if (a === 'cancel') {
    const b = editing
    await commit((s) => cancel(s, b))
    if (draft.id === b.id) {
      draft = blank()
      step = 0
    }
    if (origin === epoch) {
      dismiss()
      toast(t('cancelled'))
    }
  }
  if (a === 'plan') planDate = addDay(n)
  if (a === 'shift') return shiftEditor(n)
  if (a === 'save' || a === 'reset') {
    const spec = editing,
      hours =
        a === 'reset'
          ? undefined
          : $('#working').value === 'off'
            ? null
            : [Number($('#start').value), Number($('#end').value)]
    await commit((s) => update(s, spec, hours))
    if (origin === epoch) {
      dismiss()
      toast(t('saved'))
    }
  }
  render()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'),
    a = e.target.closest('nav a,.brand')
  if (a) {
    e.preventDefault()
    go(a.hash.slice(1))
    return
  }
  if (e.target.closest('.skip')) {
    e.preventDefault()
    $('#main').focus()
    return
  }
  if (!b || locked) return
  locked = true
  try {
    await act(...b.dataset.act.split(':'))
  } catch (e) {
    const msg = t(messages[e.message] ? e.message : 'failed')
    if (dialog.open && $('.err', dialog)) $('.err', dialog).textContent = msg
    else if (view === 'book') {
      warning = msg
      render()
      $('aside .err')?.scrollIntoView({ block: 'nearest' })
    } else toast(msg)
  } finally {
    locked = false
  }
})
document.addEventListener('input', (e) => {
  if (['alias', 'note'].includes(e.target.name)) draft[e.target.name] = e.target.value
})
document.addEventListener('change', (e) => {
  const el = e.target
  if (el.id === 'working') $('#hours').hidden = el.value === 'off'
  if (el.id === 'lang') {
    set(el.value)
    warning = ''
    render()
  }
  if (el.id === 'plan') {
    if (el.value && el.validity.valid) planDate = el.value
    render()
  }
})
function failure() {
  data = null
  dismiss()
  $('#app').innerHTML =
    `<main class="empty"><p>${t('failed')}</p>${btn('retry', t('retry'), 'outline')}</main>`
}
try {
  commit = await database(
    'mori.atelier.v1',
    () => ({ visits: [], shifts: {}, counter: 0 }),
    (s) => {
      if (!s) return failure()
      data = s
      if (view) {
        syncDates()
        render()
      }
    },
  )
  route()
  window.addEventListener('popstate', route)
  setInterval(() => {
    if (data && dialog.open) refreshReceipt()
  }, 1000)
  let today = day()
  setInterval(() => {
    if (!data) return
    if (today !== day()) {
      today = day()
      syncDates()
      render()
    } else if (view === 'visits' || (view === 'book' && step === 2)) {
      syncDates()
      render()
    }
  }, 30000)
} catch {
  failure()
}
