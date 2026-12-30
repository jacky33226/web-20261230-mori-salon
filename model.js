export const names = ['Yuna', 'Ren', 'Hana', 'Ivy']
export const services = [
  ['cut', 60, 1200, 'scissors'],
  ['color', 120, 2800, 'droplet'],
  ['perm', 150, 3200, 'wind'],
  ['treat', 45, 1400, 'sparkles'],
  ['spa', 45, 1000, 'flower-2'],
]
export const minutes = (b) => b.services.reduce((v, j) => v + services[j][1], 0)
export const fee = (b) => b.services.reduce((v, j) => v + services[j][2], 0)
export const day = (n = 0) => new Date(Date.now() + 28800000 + n * 86400000).toISOString().slice(0, 10)
export const stamp = (date, start = 0) => Date.parse(date + 'T00:00:00+08:00') + start * 60000
export const fmt = (m) => [Math.floor(m / 60), m % 60].map((x) => String(x).padStart(2, '0')).join(':')
export const end = (b) => b.start + minutes(b)
export const key = (j, date) => date + '-' + j
export const defaults = (j, date) =>
  new Date(date).getUTCDay() === [1, 2, 3, 4][j]
    ? null
    : [
        [600, 1140],
        [660, 1200],
        [600, 1080],
        [720, 1200],
      ][j]
export const shift = (s, j, date) =>
  s.shifts[key(j, date)]?.hours === undefined ? defaults(j, date) : s.shifts[key(j, date)].hours
export const fits = (b, h) => h && b.start >= h[0] && end(b) <= h[1]
export const visits = (s, j, date) =>
  s.visits.filter((b) => !b.cancelled && b.date === date && b.stylist === j)
const collides = (b, o) =>
  !o.cancelled && o.id !== b.id && o.date === b.date && o.start < end(b) && b.start < end(o)
const validDate = (d) => d >= day() && d <= day(41)
export function free(s, b) {
  return (
    validDate(b.date) &&
    minutes(b) > 0 &&
    stamp(b.date, b.start) >= Date.now() + 1800000 &&
    fits(b, shift(s, b.stylist, b.date)) &&
    !visits(s, b.stylist, b.date).some((o) => collides(b, o))
  )
}
export function times(s, b, date) {
  const h = shift(s, b.stylist, date),
    list = []
  if (h)
    for (let start = h[0]; start < h[1]; start += 30) if (free(s, { ...b, date, start })) list.push(start)
  return list
}
const check = (ok, msg = 'stale') => {
  if (!ok) throw Error(msg)
}
function existing(s, b) {
  const current = s.visits.find((o) => o.id === b.id)
  check(
    current &&
      !current.cancelled &&
      current.rev === b.rev &&
      stamp(current.date, current.start) > Date.now(),
  )
  return current
}
export function reserve(s, draft) {
  const b = { ...draft, alias: draft.alias.trim(), note: draft.note.trim() }
  const prev = b.id ? existing(s, b) : null
  check(b.alias.length && [...b.alias].length <= 24 && [...b.note].length <= 200, 'invalid')
  check(times(s, b, b.date).includes(b.start), 'taken')
  check(
    !s.visits.some(
      (o) =>
        collides(b, o) &&
        o.alias.normalize('NFKC').toLowerCase() === b.alias.normalize('NFKC').toLowerCase(),
    ),
    'overlap',
  )
  if (prev) Object.assign(prev, b, { rev: b.rev + 1 })
  else s.visits.push({ ...b, id: ++s.counter, rev: 1 })
}
export function cancel(s, b) {
  const o = existing(s, b)
  o.cancelled = true
  o.rev++
}
export function update(s, { j, date, rev }, hours) {
  const k = key(j, date)
  check(validDate(date) && (s.shifts[k]?.rev || 0) === rev)
  if (hours)
    check(
      hours[0] >= 600 && hours[1] <= 1200 && hours[1] > hours[0] && hours.every((m) => m % 30 === 0),
      'invalidShift',
    )
  const h = hours === undefined ? defaults(j, date) : hours
  check(
    visits(s, j, date).every((b) => fits(b, h)),
    'busy',
  )
  s.shifts[k] = { hours, rev: rev + 1 }
}
