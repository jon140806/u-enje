export const localDay = (date = new Date()) => {
  const part = n => String(n).padStart(2, '0')
  return [date.getFullYear(), part(date.getMonth() + 1), part(date.getDate())].join('-')
}

export function addDays(day, offset) {
  const [year, month, date] = day.split('-').map(Number)
  return localDay(new Date(year, month - 1, date + offset, 12))
}

export function grade(step, value) {
  if (step.options) {
    return Array.isArray(value) && value.length === step.correct.length && step.correct.every(i => value.includes(i))
  }
  if (typeof step.answer !== 'number') return null
  const match = String(value).trim().replaceAll('−', '-').match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?)\s*(.*?)$/i)
  if (!match) return false
  const normalize = unit => unit?.normalize('NFKC').replaceAll('μ','µ').replace(/[\s^·*]/g, '')
  const given = normalize(match[2]) || normalize(step.unit)
  const expected = normalize(step.unit)
  const conversions = {'kN/N': 1000, 'N/kN': .001, 'MPa/N/mm2': 1, 'N/mm2/MPa': 1, 'mm/µm': 1000, 'µm/mm': .001, 'Nm/Nmm': 1000, 'Nmm/Nm': .001, 'mm/N/mm/kN': 1000, 'mm/kN/mm/N': .001, 'kPa/MPa': .001, 'Pa/MPa': .000001}
  const factor = given === expected ? 1 : conversions[given + '/' + expected]
  const n = Number(match[1].replace(',', '.')) * factor
  return Math.abs(n - step.answer) <= (step.tolerance ?? Math.max(1e-8, Math.abs(step.answer) * .01))
}

export function progress(topic, events, exercises) {
  const relevant = events.filter(e => e.topic === topic)
  const variants = new Set(exercises.filter(e => e.topic === topic && ['nova vaja', 'stari rok'].includes(e.origin)).map(e => e.id))
  const independent = relevant.filter(e => e.type === 'completion' && e.independent && variants.has(e.exercise))
  const last = independent.at(-1)
  if (last && relevant.filter(e => e.type === 'attempt' && !e.ok && e.at > last.at).length >= 2) return 'Ponovi po napakah'
  if (new Set(independent.map(e => e.day)).size >= 2) return 'Utrjeno'
  if (independent.length) return 'Samostojno'
  return relevant.some(e => e.type === 'attempt' || e.type === 'completion') ? 'V vaji' : 'Novo'
}

export function studyPlan(topics, exercises, today, deadline, budget) {
  let available = 6
  if (deadline) {
    available = 1
    while (available < 6 && addDays(today, available) < deadline) available++
  }
  const ranked = [...topics].sort((a, b) => ['visok', 'srednji', 'navaden'].indexOf(a.priority ?? 'navaden') -
    ['visok', 'srednji', 'navaden'].indexOf(b.priority ?? 'navaden'))
  const capacity = Math.max(0, available - 1) * (budget >= 25 ? 2 : 1)
  const covered = ranked.slice(0, capacity)
  const rows = Array.from({length: available}, (_, i) => {
    const final = i === available - 1
    const width = budget >= 25 ? 2 : 1
    const newTopics = final ? [] : covered.slice(i * width, (i + 1) * width)
    const previous = i ? ranked[0] : null
    const focus = [...new Set([...(newTopics.length ? newTopics : covered.slice(0, 2)), previous].filter(Boolean))]
    const related = focus.flatMap(t => exercises.filter(e => e.topic === t.id))
    const preferred = i % 2 ? ['stari rok', 'priredba', 'nova vaja', 'primer'] : ['primer', 'priredba', 'nova vaja', 'stari rok']
    const exercise = preferred.map(origin => related.find(e => e.origin === origin)).find(Boolean)
    const review = Math.max(1, Math.floor(budget * .2))
    const reading = final ? 0 : Math.max(1, Math.floor(budget * .25))
    return { day: addDays(today, i), final, focus: focus.map(t => t.id), exercise: exercise?.id,
      blocks: [{text: final ? 'Poskusni preizkus' : 'Naloga', minutes: budget - review - reading},
        ...(reading ? [{text:'Razlaga in priklic',minutes:reading}] : []),
        {text:final ? 'Pregled napak in kartice' : 'Kartice in priklic',minutes:review}] }
  })
  return {rows, omitted: ranked.slice(capacity).map(t => t.title)}
}
