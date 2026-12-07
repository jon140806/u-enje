import { zipSync } from 'fflate'

const MiB = 1024 * 1024
const maxFile = 25 * MiB
const maxManifest = 16 * MiB
const maxArchive = 100 * MiB
const collections = ['subjects', 'assessments', 'materials', 'packs', 'events', 'drafts', 'reviews', 'plans']
export const pageCategories = ['pravila/obseg', 'teorija', 'vaje', 'stari kolokvij/izpit', 'rešitve', 'mešano', 'nejasno']
const decoder = new TextDecoder('utf-8', { fatal: true })
const encoder = new TextEncoder()
const dbName = 'ucni-zvezek'

export function defaultState() {
  return {
    schemaVersion: 1,
    subjects: [
      { id: 'strojni-elementi', name: 'Strojni elementi' },
      { id: 'fluidi', name: 'Fluidi' },
      { id: 'fourier', name: 'Fourierova analiza' },
    ],
    assessments: [], materials: [], packs: [], events: [], drafts: [], reviews: [], plans: [],
  }
}

let connection
let baseline
let writes = Promise.resolve()

function openDatabase() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('state')
    request.onblocked = () => reject(new Error('Za dostop do shrambe zapri druge zavihke aplikacije.'))
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
  }).catch(error => {
    connection = undefined
    throw error
  })
  return connection
}

function checkVersion(state) {
  if (state.schemaVersion !== 1) {
    throw new Error('Shramba je v drugi različici. Odpri ustrezno različico aplikacije.')
  }
  return state
}

export async function loadState() {
  await writes.catch(() => {})
  const db = await openDatabase()
  const state = await new Promise((resolve, reject) => {
    const request = db.transaction('state', 'readonly').objectStore('state').get('current')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result ?? defaultState())
  })
  baseline = structuredClone(checkVersion(state))
  return state
}

// Binary files are immutable. Their companion hashes and metadata carry changes.
function comparable(record) {
  return JSON.stringify(record, (_key, value) => value instanceof Blob
    ? { size: value.size, type: value.type }
    : value)
}

function applyChanges(remote, snapshot, previous) {
  const result = { ...remote }
  for (const key of collections) {
    const last = new Map(previous[key].map(record => [record.id, record]))
    const next = new Map(snapshot[key].map(record => [record.id, record]))
    const items = new Map(remote[key].map(record => [record.id, record]))
    for (const id of last.keys()) if (!next.has(id)) items.delete(id)
    for (const [id, record] of next) {
      if (comparable(record) !== comparable(last.get(id))) items.set(id, record)
    }
    result[key] = [...items.values()]
  }
  return result
}

export function saveState(state) {
  const snapshot = structuredClone(checkVersion(state))
  writes = writes.catch(() => {}).then(async () => {
    const db = await openDatabase()
    await new Promise((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite')
      const store = tx.objectStore('state')
      const request = store.get('current')
      let saveError
      request.onsuccess = () => {
        try {
          const current = checkVersion(request.result ?? defaultState())
          store.put(applyChanges(current, snapshot, baseline ?? defaultState()), 'current')
        } catch (error) {
          saveError = error
          tx.abort()
        }
      }
      tx.oncomplete = resolve
      tx.onabort = () => reject(saveError ?? tx.error ?? new Error('Sprememb ni bilo mogoče shraniti.'))
    })
    baseline = snapshot
  })
  return writes.catch(error => {
    if (error.name === 'QuotaExceededError') {
      throw new DOMException('V shrambi brskalnika je premalo prostora. Izvozi gradiva in napredek v varnostno kopijo.', error.name)
    }
    throw error
  })
}

function invalid(message = 'Datoteka nima veljavne oblike.') {
  throw new Error(message)
}

function parseJson(bytes) {
  if (bytes.length > maxManifest) invalid('Opis paketa je prevelik.')
  try {
    return JSON.parse(decoder.decode(bytes), (key, value) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) invalid()
      return value
    })
  } catch {
    invalid('Opis paketa JSON je poškodovan ali neveljaven.')
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function str(value, limit = 12_000) {
  return typeof value === 'string' && value.length <= limit && value.trim().length > 0
}

function optionalStr(value, limit) {
  return value == null || (typeof value === 'string' && value.length <= limit)
}

function id(value) {
  return str(value, 500)
}

function routeId(value) {
  return str(value, 160) && /^[a-z0-9][a-z0-9._-]*$/i.test(value)
}

function records(value, max, validate) {
  if (!Array.isArray(value) || value.length > max) return false
  const seen = new Set()
  return value.every(record => {
    if (!isRecord(record) || !id(record.id) || seen.has(record.id) || !validate(record)) return false
    seen.add(record.id)
    return true
  })
}

function optionalRecords(value, max, validate) {
  return value == null || (Array.isArray(value) && value.length <= max &&
    value.every(item => isRecord(item) && validate(item)))
}

function httpsUrl(value) {
  if (!str(value, 2048)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function validStep(step) {
  if (!str(step.prompt) || !str(step.hint) || !str(step.explanation) ||
      !optionalStr(step.unit, 80) ||
      (step.tolerance != null && (!Number.isFinite(step.tolerance) || step.tolerance < 0))) return false
  if (step.answer != null && !Number.isFinite(step.answer)) return false
  if (step.options == null) return step.correct == null
  if (step.answer != null || !Array.isArray(step.options) ||
      step.options.length < 2 || step.options.length > 12 ||
      !step.options.every(option => str(option, 2_000)) ||
      !Array.isArray(step.correct) || step.correct.length === 0 ||
      !step.correct.every(index => Number.isInteger(index) && index >= 0 && index < step.options.length) ||
      new Set(step.correct).size !== step.correct.length) return false
  return step.feedback == null || (Array.isArray(step.feedback) &&
    step.feedback.length === step.options.length && step.feedback.every(message => optionalStr(message, 4_000)))
}

const validDiagram = diagram => isRecord(diagram) && routeId(diagram.kind) && str(diagram.caption, 4_000)

function validTheoryLesson(lesson) {
  const paragraphs = value => Array.isArray(value) && value.length > 0 && value.length <= 16 &&
    value.every(text => str(text, 4_000))
  return routeId(lesson.id) && str(lesson.question, 4_000) && str(lesson.source) &&
    paragraphs(lesson.answer) && paragraphs(lesson.why) &&
    optionalRecords(lesson.derivation, 16, step => str(step.formula, 4_000) && str(step.why, 4_000)) &&
    validDiagram(lesson.diagram) && (lesson.kind == null || ['arhiv','priredba'].includes(lesson.kind)) &&
    (lesson.additionalDiagram == null || validDiagram(lesson.additionalDiagram)) &&
    optionalStr(lesson.recall, 4_000) && optionalStr(lesson.feedback, 4_000)
}

function validLecture(lecture) {
  const coordinate = value => Number.isFinite(value) && value>=0 && value<=100
  const labels = value => optionalRecords(value,8,label=>str(label.text,60) && coordinate(label.x) && coordinate(label.y))
  const example = value => value==null || (isRecord(value) && str(value.title,300) && str(value.text,2_000) &&
    str(value.alt,1_000) && str(value.asset,240) && /^images\/[a-z\d][a-z\d._-]*\.(?:png|jpe?g|webp)$/i.test(value.asset))
  return isRecord(lecture) && str(lecture.intro,4_000) && str(lecture.source) && optionalStr(lecture.group,160) &&
    example(lecture.example) &&
    Array.isArray(lecture.frames) && lecture.frames.length>0 && records(lecture.frames,24,frame=>
      routeId(frame.id) && str(frame.title,300) && validDiagram(frame.diagram) && optionalStr(frame.source,4_000) &&
      optionalStr(frame.formula,4_000) && optionalStr(frame.reason,4_000) &&
      optionalStr(frame.explanation,2_000) && optionalStr(frame.archive,1_000) && labels(frame.labels) &&
      optionalRecords(frame.symbols,20,item=>str(item.symbol,300) && str(item.meaning,600)) &&
      (frame.sketches==null || Array.isArray(frame.sketches) && frame.sketches.length>0 &&
        optionalRecords(frame.sketches,6,sketch=>validDiagram(sketch) && labels(sketch.labels))) &&
      Array.isArray(frame.points) && frame.points.length>0 && optionalRecords(frame.points,8,point=>
        str(point.label,260) && str(point.text,4_000) &&
        (point.x==null && point.y==null || coordinate(point.x) && coordinate(point.y))))
}

function validateCourse(data) {
  if (!isRecord(data) || data.kind !== 'course' || data.schemaVersion !== 1 ||
      !str(data.subject, 180) || !str(data.assessment, 180) ||
      !['draft', 'confirmed'].includes(data.status) || !optionalStr(data.note, 12_000) ||
      !records(data.topics, 300, topic => routeId(topic.id) && str(topic.title, 500) && str(topic.summary) &&
        str(topic.why) && str(topic.recognize) && str(topic.source) &&
        optionalStr(topic.diagram, 80) && optionalStr(topic.evidence, 12_000) &&
        (topic.lessons == null || records(topic.lessons, 20, validTheoryLesson)) &&
        (topic.lecture == null || validLecture(topic.lecture)) &&
        (topic.priority == null || ['visok', 'srednji', 'navaden'].includes(topic.priority)))) {
    invalid('Učni paket nima veljavnega opisa predmeta ali učnih ciljev.')
  }
  const topics = new Set(data.topics.map(topic => topic.id))
  if (!records(data.exercises, 1500, exercise => routeId(exercise.id) && topics.has(exercise.topic) && str(exercise.title, 500) &&
      str(exercise.prompt) && str(exercise.source) && optionalStr(exercise.check, 6_000) &&
      ['primer', 'priredba', 'stari rok', 'nova vaja'].includes(exercise.origin) &&
      Array.isArray(exercise.steps) && exercise.steps.length > 0 && exercise.steps.length <= 30 &&
      exercise.steps.every(step => isRecord(step) && validStep(step))) ||
      !records(data.cards, 3000, card => routeId(card.id) && topics.has(card.topic) && str(card.front) && str(card.back) &&
        str(card.source) && (card.diagram == null || validDiagram(card.diagram))) ||
      !optionalRecords(data.mapping, 5000, entry => str(entry.task) && str(entry.source) &&
        ['znotraj', 'delno', 'zunaj', 'nejasno'].includes(entry.status) &&
        (entry.topic == null || topics.has(entry.topic))) ||
      !optionalRecords(data.links, 300, link => str(link.title, 500) && httpsUrl(link.url) && optionalStr(link.detail, 12_000))) {
    invalid('Učni paket vsebuje nezdružljive naloge, kartice ali izvorne povezave.')
  }
  return data
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

function crc32(bytes) {
  let result = 0xffffffff
  for (const byte of bytes) result = (result >>> 8) ^ crcTable[(result ^ byte) & 255]
  return (result ^ 0xffffffff) >>> 0
}

function safePath(path) {
  return path.length <= 240 && path.split('/').every(part =>
    part !== '.' && part !== '..' && /^[a-z0-9._-]+$/i.test(part))
}

function archiveBytes(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (bytes.length < 22 || view.getUint32(0, true) !== 0x04034b50) invalid('Datoteka nima podpisa ZIP.')
  const short = offset => view.getUint16(offset, true)
  const long = offset => view.getUint32(offset, true)
  let end = bytes.length - 22
  const minimum = Math.max(0, end - 65535)
  while (end >= minimum && (long(end) !== 0x06054b50 || end + 22 + short(end + 20) !== bytes.length)) end--
  if (end < minimum || short(end + 4) || short(end + 6) || short(end + 8) !== short(end + 10)) {
    invalid('Glava paketa ZIP je poškodovana.')
  }
  const count = short(end + 10)
  const central = long(end + 16)
  if (count < 1 || count > 1000 || central < 0 || central + long(end + 12) !== end) {
    invalid('Kazalo paketa ZIP je poškodovano ali preveliko.')
  }
  const entries = new Map()
  const ranges = []
  let total = 0
  let cursor = central
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > end || long(cursor) !== 0x02014b50) invalid('Kazalo paketa ZIP je poškodovano.')
    const flags = short(cursor + 8)
    const method = short(cursor + 10)
    const crc = long(cursor + 16)
    const compressed = long(cursor + 20)
    const size = long(cursor + 24)
    const nameLength = short(cursor + 28)
    const local = long(cursor + 42)
    const next = cursor + 46 + nameLength + short(cursor + 30) + short(cursor + 32)
    if (next > end || flags & 1 || ![0, 8].includes(method) ||
        local + 30 > central || long(local) !== 0x04034b50 ||
        short(local + 6) !== flags || short(local + 8) !== method) {
      invalid('Paket ZIP ima neveljavne ali šifrirane zapise.')
    }
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength))
    const key = name.toLowerCase()
    const start = local + 30 + short(local + 26) + short(local + 28)
    total += size
    if (!safePath(name) || entries.has(key) || start + compressed > central ||
        short(local + 26) !== nameLength ||
        decoder.decode(bytes.subarray(local + 30, local + 30 + nameLength)) !== name ||
        size > maxFile || total > maxArchive || (method === 0 && size !== compressed)) {
      invalid('Paket ZIP presega omejitve ali vsebuje nedovoljene poti.')
    }
    ranges.push([local, start + compressed])
    entries.set(key, { name, method, crc, size, bytes: bytes.subarray(start, start + compressed) })
    cursor = next
  }
  ranges.sort((left, right) => left[0] - right[0])
  if (cursor !== end || ranges.some(([start], index) => index > 0 && start < ranges[index - 1][1])) {
    invalid('Zapisi paketa ZIP se prekrivajo.')
  }
  return entries
}

async function extract(entries, key) {
  const entry = entries.get(key)
  if (!entry) invalid('V paketu manjka obvezna datoteka.')
  let content = entry.bytes
  try {
    if (entry.method === 8) {
      content = new Uint8Array(entry.size)
      const reader = new Blob([entry.bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      let offset = 0
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          if (offset + value.length > entry.size) invalid('Paket presega navedeno razširjeno velikost.')
          content.set(value, offset)
          offset += value.length
        }
        if (offset !== entry.size) invalid('Paket se po razširitvi ne ujema z navedeno velikostjo.')
      } finally {
        await reader.cancel().catch(() => {})
        reader.releaseLock()
      }
    }
  } catch {
    invalid('V paketu je poškodovana stisnjena datoteka.')
  }
  if (content.length !== entry.size || crc32(content) !== entry.crc) invalid('Vsebina paketa ZIP je poškodovana.')
  return content
}

function imageType(bytes, name) {
  if (/\.png$/i.test(name) && bytes.length >= 8 &&
      [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return 'image/png'
  if (/\.jpe?g$/i.test(name) && bytes.length >= 3 && bytes[0] === 255 &&
      bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (/\.webp$/i.test(name) && bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)) === 'RIFFWEBP') return 'image/webp'
  invalid('Paket vsebuje sliko z napačnim podpisom.')
}

async function parseCourse(metadata, entries) {
  const data = validateCourse(metadata)
  const assets = []
  for (const [key, entry] of entries) {
    if (key === 'manifest.json') continue
    if (!/^images\/[a-z\d._-]+\.(?:png|jpe?g|webp)$/i.test(key) || entry.size > 5 * MiB) {
      invalid('Učni paket lahko vsebuje le opis in slike PNG, JPEG ali WebP.')
    }
    const bytes = await extract(entries, key)
    assets.push({ name: entry.name, blob: new Blob([bytes], { type: imageType(bytes, entry.name) }) })
  }
  return { ...data, assets }
}

function materialType(bytes, fileName) {
  if (/\.pdf$/i.test(fileName) && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') return 'application/pdf'
  if (/\.(?:txt|md)$/i.test(fileName) && !bytes.includes(0)) {
    decoder.decode(bytes)
    return /\.md$/i.test(fileName) ? 'text/markdown' : 'text/plain'
  }
  invalid('Vrsta datoteke ali njen podpis je neveljaven.')
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T12:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function inScope(record) {
  return routeId(record.subjectId) && routeId(record.assessmentId)
}

function validAnswer(value) {
  return typeof value === 'string' && value.length <= 100_000 || Array.isArray(value) &&
    value.length <= 12 && value.every(index => Number.isInteger(index) && index >= 0 && index < 12)
}

function validDraft(record) {
  if (!inScope(record)) return false
  if (record.id.endsWith('/simulation')) {
    return Array.isArray(record.queue) && record.queue.length <= 300 &&
      record.queue.every(entry => isRecord(entry) && routeId(entry.id) && Number.isInteger(entry.index) &&
        entry.index >= 0 && entry.index < 30) &&
      optionalRecords(record.results, 300, result => str(result.title, 500) && str(result.explanation) &&
        (typeof result.ok === 'boolean' || result.ok === null)) &&
      (record.field == null || validAnswer(record.field))
  }
  return routeId(record.exercise) && Number.isInteger(record.index) && record.index >= 0 && record.index <= 30 &&
    isRecord(record.answers) && Object.keys(record.answers).length <= 30 &&
    Object.entries(record.answers).every(([index, answer]) => /^\d{1,2}$/.test(index) && validAnswer(answer))
}

function checkBackupState(state) {
  if (!isRecord(state) || state.schemaVersion !== 1) invalid('Različica varnostne kopije ni podprta.')
  if (!records(state.subjects, 1000, row => routeId(row.id) && str(row.name, 250)) ||
      !records(state.assessments, 5000, row => routeId(row.id) && routeId(row.subjectId) &&
        str(row.name ?? row.title, 250) && (row.date == null || row.date === '' || validDate(row.date)) &&
        (row.minutes == null || Number.isInteger(row.minutes) && row.minutes >= 5 && row.minutes <= 360)) ||
      !records(state.materials, 5000, row => inScope(row) &&
        typeof row.hash === 'string' && /^[a-f0-9]{64}$/.test(row.hash) && str(row.name, 1000) &&
        Array.isArray(row.pages) && row.pages.length <= 400 && row.pages.every(page =>
          isRecord(page) && Number.isInteger(page.number) && page.number > 0 &&
          typeof page.text === 'string' && page.text.length <= maxFile && pageCategories.includes(page.category))) ||
      !records(state.packs, 5000, row => inScope(row) && Boolean(validateCourse(row))) ||
      !records(state.events, 100_000, row => inScope(row) && str(row.type, 80)) ||
      !records(state.drafts, 100_000, validDraft) ||
      !records(state.reviews, 100_000, row => inScope(row) && routeId(row.card) && validDate(row.due) &&
        Number.isInteger(row.streak) && row.streak >= 0) ||
      !records(state.plans, 100_000, row => inScope(row) && validDate(row.start) &&
        Array.isArray(row.done) && row.done.every(validDate) &&
        (row.log == null || Array.isArray(row.log) && row.log.every(validDate)))) {
    invalid('Varnostna kopija vsebuje neveljavne zapise.')
  }
  return state
}

async function parseBackup(metadata, entries) {
  const state = checkBackupState(metadata.state)
  if (typeof metadata.includesOriginals !== 'boolean') invalid('Manjka podatek o izvirnikih.')
  const remaining = new Set(entries.keys())
  remaining.delete('manifest.json')
  for (const [index, material] of state.materials.entries()) {
    if (material.original == null) continue
    const key = `originals/${index}`
    if (material.original !== key || !metadata.includesOriginals) invalid()
    const bytes = await extract(entries, key)
    const type = materialType(bytes, material.name)
    if (await hashBytes(bytes) !== material.hash) invalid('Izvirnik v kopiji ne ustreza svojemu zapisu.')
    material.original = new Blob([bytes], { type })
    remaining.delete(key)
  }
  for (const [packIndex, pack] of state.packs.entries()) {
    if (!optionalRecords(pack.assets, 1000, asset => str(asset.name, 240) && str(asset.blob, 240))) invalid()
    for (const [index, asset] of (pack.assets ?? []).entries()) {
      const key = `assets/${packIndex}-${index}`
      if (asset.blob !== key || !/^images\/[a-z\d._-]+\.(?:png|jpe?g|webp)$/i.test(asset.name)) invalid()
      const bytes = await extract(entries, key)
      asset.blob = new Blob([bytes], { type: imageType(bytes, asset.name) })
      remaining.delete(key)
    }
  }
  if (remaining.size) invalid('Varnostna kopija vsebuje nepričakovane datoteke.')
  return state
}

export async function makeBackup(state, includeOriginals = true) {
  const snapshot = structuredClone(checkVersion(state))
  const files = Object.create(null)
  let total = 0
  async function add(path, blob) {
    if (blob.size > maxFile || total + blob.size > maxArchive) {
      invalid('Ta kopija je prevelika. Poskusi izvoz brez izvirnikov.')
    }
    const bytes = new Uint8Array(await blob.arrayBuffer())
    files[path] = bytes
    total += bytes.length
    return path
  }
  for (const [index, material] of snapshot.materials.entries()) {
    if (includeOriginals && material.original instanceof Blob) {
      material.original = await add(`originals/${index}`, material.original)
    } else {
      delete material.original
    }
  }
  for (const [packIndex, pack] of snapshot.packs.entries()) {
    for (const [index, asset] of (pack.assets ?? []).entries()) {
      if (asset.blob instanceof Blob) asset.blob = await add(`assets/${packIndex}-${index}`, asset.blob)
    }
  }
  const metadata = encoder.encode(JSON.stringify({
    schemaVersion: 1, kind: 'backup', includesOriginals: includeOriginals, state: snapshot,
  }))
  if (metadata.length > maxManifest || total + metadata.length > maxArchive || Object.keys(files).length > 999) {
    invalid('Kopija presega velikost ali dovoljeno število datotek.')
  }
  files['manifest.json'] = metadata
  const archive = zipSync(files, { level: 1 })
  if (archive.length > maxArchive) invalid('Kopija je prevelika. Poskusi izvoz brez izvirnikov.')
  return new Blob([archive], { type: 'application/zip' })
}

function quickHash(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
  return (hash >>> 0).toString(36)
}

export function mergeBackup(current, incoming) {
  const merged = { ...current }
  const remap = {}
  const references = {
    subjectId: 'subjects', assessmentId: 'assessments', materialId: 'materials', packId: 'packs',
  }
  for (const key of collections) {
    const byId = new Map(current[key].map(record => [record.id, record]))
    remap[key] = new Map()
    for (const record of incoming[key]) {
      const candidate = { ...record }
      for (const [field, collection] of Object.entries(references)) {
        if (remap[collection]?.has(candidate[field])) candidate[field] = remap[collection].get(candidate[field])
      }
      if (candidate.subjectId !== record.subjectId || candidate.assessmentId !== record.assessmentId) {
        const scope = `${record.subjectId}/${record.assessmentId}/`
        if (record.id.startsWith(scope)) {
          candidate.id = `${candidate.subjectId}/${candidate.assessmentId}/${record.id.slice(scope.length)}`
        }
        if (key === 'materials' && record.id === JSON.stringify([record.subjectId, record.assessmentId, record.hash])) {
          candidate.id = JSON.stringify([candidate.subjectId, candidate.assessmentId, record.hash])
          remap[key].set(record.id, candidate.id)
        }
      }
      const existing = byId.get(candidate.id)
      if (!existing) {
        byId.set(candidate.id, candidate)
        continue
      }
      if (comparable(existing) === comparable(candidate)) continue
      if (key === 'materials' && existing.hash === candidate.hash &&
          existing.subjectId === candidate.subjectId && existing.assessmentId === candidate.assessmentId &&
          comparable({ ...existing, original: undefined }) === comparable({ ...candidate, original: undefined })) {
        if (!existing.original && candidate.original) byId.set(candidate.id, candidate)
        continue
      }
      const suffix = quickHash(comparable(candidate))
      const base = `${candidate.id.slice(0, key === 'subjects' || key === 'assessments' ? 135 : 450)}-kopija-${suffix}`
      let alternate = { ...candidate, id: base, conflictOf: candidate.id }
      let number = 1
      while (byId.has(alternate.id) && comparable(byId.get(alternate.id)) !== comparable(alternate)) {
        alternate = { ...alternate, id: `${base}-${++number}` }
      }
      byId.set(alternate.id, alternate)
      remap[key].set(record.id, alternate.id)
    }
    merged[key] = [...byId.values()]
  }
  return merged
}

async function hashBytes(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
}

const categoryRules = [
  ['pravila/obseg', /\b(obseg snovi|dovoljen[ai] pripomočki|navodila za (?:pisanje|kolokvij|izpit)|ocenjevanje)\b/i],
  ['teorija', /\b(teorija|definicija|lastnosti|trdnost|napetost|spoji|prerezi|zakonitosti)\b/i],
  ['vaje', /\b(vaj[aeo]|nalog[aeio]|primer|predloga|izračunaj\p{L}*|določi\p{L}*)\b/iu],
  ['stari kolokvij/izpit', /\b(kolokvij\p{L}*|izpit\p{L}*)\b/iu],
  ['rešitve', /(?:rešitve?|odgovori|rešen[aei]? primer|rešeni primeri)/iu],
]

export function classifyPage(text, name = '') {
  if (text.trim().length < 20) return 'nejasno'
  const headings = text.split(/\r?\n/).filter(Boolean).slice(0, 7).join('\n')
  const matches = categoryRules.filter(([, rule]) => rule.test(headings)).map(([category]) => category)
  const explicit = matches.filter(category => category !== 'teorija' && category !== 'vaje')
  if (explicit.includes('stari kolokvij/izpit') && explicit.includes('rešitve')) return 'rešitve'
  if (explicit.length > 1) return 'mešano'
  if (explicit.length === 1) return explicit[0]
  if (matches.includes('vaje') && matches.includes('teorija')) return 'mešano'
  if (matches.length) return matches[0]
  const byName = categoryRules.filter(([, rule]) => rule.test(name)).map(([category]) => category)
  return byName.includes('rešitve') ? 'rešitve' :
    byName.includes('stari kolokvij/izpit') ? 'stari kolokvij/izpit' :
      byName[0] ?? 'nejasno'
}

let pdfLibrary
async function pdf() {
  pdfLibrary ??= Promise.all([
    import('pdfjs-dist/build/pdf.mjs'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]).then(([library, worker]) => {
    library.GlobalWorkerOptions.workerSrc = worker.default
    return library
  })
  return pdfLibrary
}

async function openPdf(bytes) {
  const library = await pdf()
  const resources = new URL(import.meta.env.BASE_URL + 'pdf-assets/', location.href).href
  return library.getDocument({
    data: bytes, isEvalSupported: false, enableXfa: false, stopAtErrors: true,
    disableFontFace: false, useSystemFonts: true, isImageDecoderSupported: false,
    disableWorkerRendering: true, maxImageSize: 30_000_000, canvasMaxAreaInBytes: 120_000_000,
    cMapUrl: resources + 'cmaps/', cMapPacked: true, standardFontDataUrl: resources + 'standard_fonts/',
    wasmUrl: resources + 'wasm/', iccUrl: resources + 'iccs/',
  })
}

function textFromPdf(items) {
  let result = ''
  let previousY
  for (const item of items) {
    if (typeof item.str !== 'string') continue
    const y = item.transform?.[5]
    if (previousY != null && Math.abs(y - previousY) > 3 && !result.endsWith('\n')) result += '\n'
    else if (result && !result.endsWith('\n') && !result.endsWith(' ')) result += ' '
    result += item.str
    if (item.hasEOL) result += '\n'
    previousY = y
  }
  return result.trim()
}

async function extractPdf(bytes) {
  const task = await openPdf(bytes)
  try {
    const doc = await task.promise
    if (doc.numPages > 400) invalid('PDF ima več kot 400 strani. Razdeli ga na manjše dokumente.')
    const pages = []
    let length = 0
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number)
      const { items } = await page.getTextContent()
      const text = textFromPdf(items)
      length += text.length
      if (length > maxManifest) invalid('PDF vsebuje preveč izločenega besedila.')
      pages.push({ number, text })
      page.cleanup()
    }
    return pages
  } finally {
    await task.destroy()
  }
}

export async function renderPdf(blob, pageNumber, canvas) {
  const task = await openPdf(new Uint8Array(await blob.arrayBuffer()))
  try {
    const doc = await task.promise
    const page = await doc.getPage(pageNumber)
    const natural = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(1.7, 1800 / Math.max(natural.width, natural.height)) })
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport, annotationMode: 0 }).promise
  } finally {
    await task.destroy()
  }
}

export async function readImport(file, { subjectId, assessmentId } = {}) {
  if (file.size === 0) invalid('Datoteka je prazna.')
  if (/\.(?:docx|pptx|heic)$/i.test(file.name)) {
    invalid('To datoteko najprej izvozi v besedilni PDF. Za fotografijo ali sken je potrebno besedilo.')
  }
  if (/\.zip$/i.test(file.name)) {
    if (file.size > maxArchive) invalid('Paket ZIP presega 100 MB.')
    const entries = archiveBytes(new Uint8Array(await file.arrayBuffer()))
    if ((entries.get('manifest.json')?.size ?? 0) > maxManifest) invalid('Opis paketa je prevelik.')
    const manifest = parseJson(await extract(entries, 'manifest.json'))
    if (!isRecord(manifest) || manifest.schemaVersion !== 1) invalid('Različica paketa ni podprta.')
    if (manifest.kind === 'course') return { kind: 'course', data: await parseCourse(manifest, entries) }
    if (manifest.kind === 'backup') {
      return { kind: 'backup', data: await parseBackup(manifest, entries), includesOriginals: manifest.includesOriginals }
    }
    invalid('Paket ZIP mora biti učni paket ali varnostna kopija.')
  }
  if (!/\.(?:txt|md|pdf)$/i.test(file.name)) invalid('Izberi PDF, TXT, MD ali pripravljen paket ZIP.')
  if (!id(subjectId) || !id(assessmentId)) invalid('Izberi predmet in ocenjevanje.')
  if (file.size > maxFile) invalid('Datoteka presega 25 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = materialType(bytes, file.name)
  const allowedMime = ['application/octet-stream', type]
  if (type === 'text/markdown') allowedMime.push('text/plain', 'text/x-markdown')
  if (file.type && !allowedMime.includes(file.type)) invalid('Vrsta MIME se ne ujema z vsebino datoteke.')
  const hash = await hashBytes(bytes)
  let pages
  try {
    if (type === 'application/pdf') {
      pages = await extractPdf(bytes.slice())
    } else {
      if (bytes.length > maxManifest) invalid('Besedilna datoteka presega 16 MB.')
      const sections = decoder.decode(bytes).split('\f')
      if (sections.length > 400) invalid('Besedilna datoteka ima več kot 400 odsekov.')
      pages = sections.map((text, index) => ({ number: index + 1, text }))
    }
  } catch (error) {
    if (type !== 'application/pdf') throw error
    if (error.name === 'PasswordException') invalid('PDF je zaščiten z geslom. Izvozi odklenjeno kopijo.')
    if (error.name.endsWith('Exception')) invalid('PDF je poškodovan ali ga ni mogoče prebrati.')
    throw error
  }
  const lowConfidence = pages.filter(page => page.text.replace(/[^\p{L}\p{N}]/gu, '').length < 25)
  const yearPattern = /\b(?:19[89]\d|20\d{2})\b/
  const year = file.name.match(yearPattern)?.[0] ?? pages[0]?.text.slice(0, 1000).match(yearPattern)?.[0] ?? null
  return {
    kind: 'material',
    data: {
      id: JSON.stringify([subjectId, assessmentId, hash]), subjectId, assessmentId, name: file.name,
      hash, year, status: lowConfidence.length ? 'za pregled' : 'izločeno besedilo',
      pages: pages.map(page => ({ ...page, category: classifyPage(page.text, file.name) })),
      warning: lowConfidence.length
        ? `Malo ali nič besedila na straneh ${lowConfidence.map(page => page.number).slice(0, 12).join(', ')}${lowConfidence.length > 12 ? ' …' : ''}. Preveri izvirnik.`
        : '',
      original: new Blob([bytes], { type }),
    },
  }
}
