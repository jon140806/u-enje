import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync } from 'fflate'
import { classifyPage, defaultState, makeBackup, mergeBackup, readImport } from '../src/data.js'

const scope = { subjectId: 'strojni-elementi', assessmentId: 'izpit' }
const topic = {
  id: 'raztezek', title: 'Raztezek', summary: 'Palica se podaljša.',
  why: 'Obremenitev deformira palico.', recognize: 'Podani sta osna sila in dolžina.', source: 'Demo, str. 1',
}
const course = {
  schemaVersion: 1, kind: 'course', subject: 'Strojni elementi', assessment: 'Izpit',
  status: 'draft', note: 'Demo', topics: [topic], exercises: [], cards: [],
}

function packageFile(manifest, entries = {}) {
  const contents = { 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)), ...entries }
  return new File([zipSync(contents)], 'paket.zip', { type: 'application/zip' })
}

test('classification distinguishes sections from the file name and flags sparse scans', () => {
  assert.equal(classifyPage('Obseg snovi\nDovoljeni pripomočki so kalkulator in ravnilo.', 'teorija.pdf'), 'pravila/obseg')
  assert.equal(classifyPage('Teorija\nElastične lastnosti materiala in dimenzije prereza.', 'vaje.pdf'), 'teorija')
  assert.equal(classifyPage('Vaje\nIzračunaj silo in pomik v vsaki nalogi.', 'teorija.pdf'), 'vaje')
  assert.equal(classifyPage('Prvi kolokvij\nRešitve po posameznih podnalogah.', 'podatki.pdf'), 'rešitve')
  assert.equal(classifyPage('2024', 'kolokvij.pdf'), 'nejasno')
})

test('identical file imports share a hash and are deduplicated only in their scope', async () => {
  const file = new File(['Preizkus gradiva z več besedami.\fVaje\nIzračunaj silo iz osne napetosti.'], 'Gradivo 2024.txt', { type: 'text/plain' })
  const first = (await readImport(file, scope)).data
  const same = (await readImport(file, scope)).data
  const different = (await readImport(file, { ...scope, subjectId: 'fluidi' })).data
  assert.equal(first.id, same.id)
  assert.notEqual(first.id, different.id)
  assert.equal(first.hash, different.hash)
  assert.equal(first.year, '2024')
  assert.equal(first.pages[1].category, 'vaje')
  assert.equal(await first.original.text(), await file.text())
})

test('rejects damaged, mislabeled and unsupported files', async () => {
  await assert.rejects(readImport(new File(['broken'], 'bad.pdf'), scope), /podpis/)
  await assert.rejects(readImport(new File(['besedilo'], 'bad.txt', { type: 'text/html' }), scope), /MIME/)
  await assert.rejects(readImport(new File(['broken'], 'paper.docx'), scope), /izvozi/)
})

test('validates course metadata and rejects traversal and active entries', async () => {
  const { kind, data } = await readImport(packageFile(course))
  assert.equal(kind, 'course')
  assert.deepEqual(data.topics, [topic])
  await assert.rejects(readImport(packageFile(course, { '../page.js': new Uint8Array([0]) })), /nedovoljene poti/)
  await assert.rejects(readImport(packageFile(course, { 'images/page.svg': new Uint8Array([0]) })), /slike/)
  await assert.rejects(readImport(packageFile({ ...course, links: [{ title: 'Primer', url: 'javascript:1' }] })), /povezave/)
  await assert.rejects(readImport(packageFile({ ...course, topics: [{ ...topic, id: 'outside/scope' }] })), /ciljev/)
  await assert.rejects(readImport(packageFile({ ...course, cards: [{ id: 'c', topic: 'missing', front: 'Kaj?', back: 'To.', source: 'Demo' }] })), /kartice/)
})

test('ZIP expansion must match the central directory size', async () => {
  const file = packageFile({ ...course, note: 'dovolj dolga ponovitev '.repeat(400) })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(bytes.buffer)
  const central = view.getUint32(bytes.length - 6, true)
  view.setUint32(central + 24, 50, true)
  await assert.rejects(readImport(new File([bytes], 'lying.zip')), /poškodovana/)
})

test('backup preserves binary originals and optionally restores only their text', async () => {
  const state = defaultState()
  state.assessments.push({ id: 'izpit', name: 'Izpit', subjectId: 'strojni-elementi' })
  const file = new File(['# Primer besedila\n<script>never()</script>'], 'opombe.md', { type: 'text/markdown' })
  const { data } = await readImport(file, scope)
  state.materials.push(data)
  state.packs.push({ ...course, ...scope, id: 'pack' })
  state.events.push({ id: 'event', ...scope, type: 'attempt', ok: false })
  for (const include of [true, false]) {
    const blob = await makeBackup(state, include)
    const backup = await readImport(new File([blob], 'backup.zip'))
    assert.equal(backup.kind, 'backup')
    assert.equal(backup.includesOriginals, include)
    assert.equal(backup.data.materials[0].pages[0].text, await file.text())
    assert.equal(await backup.data.materials[0].original?.text(), include ? await file.text() : undefined)
    const restored = mergeBackup(defaultState(), backup.data)
    assert.equal(restored.events.length, 1)
    assert.equal(mergeBackup(restored, backup.data).materials.length, 1)
  }
})

test('conflicts retain both records, remap references and repeat without another copy', () => {
  const current = defaultState()
  const incoming = defaultState()
  current.assessments.push({ id: 'izpit', subjectId: 'strojni-elementi', name: 'Prvi' })
  incoming.assessments.push({ id: 'izpit', subjectId: 'strojni-elementi', name: 'Drugi' })
  incoming.events.push({ id: 'poskus', ...scope })
  incoming.reviews.push({ id: 'strojni-elementi/izpit/kartica', ...scope, card: 'kartica', due: '2027-01-03', streak: 1 })
  const merged = mergeBackup(current, incoming)
  assert.equal(merged.assessments.length, 2)
  assert.equal(merged.assessments[1].conflictOf, 'izpit')
  assert.equal(merged.events[0].assessmentId, merged.assessments[1].id)
  assert.equal(merged.reviews[0].id, `strojni-elementi/${merged.assessments[1].id}/kartica`)
  assert.deepEqual(mergeBackup(merged, incoming), merged)
})

test('backup validation rejects malformed drafts before changing local data', async () => {
  const state = defaultState()
  state.drafts.push({ id: 'draft', ...scope, exercise: 'practice', index: 0, answers: null })
  const file = packageFile({ schemaVersion: 1, kind: 'backup', includesOriginals: false, state })
  await assert.rejects(readImport(file), /neveljavne zapise/)
})
