import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { chromium } from 'playwright'
import { preview } from 'vite'

const subjectId = 'strojni-elementi'
const assessmentId = 'prvi-kolokvij'
const first = subjectId + '/' + assessmentId
const topicId = 'preizkus-prerez'
const exerciseId = 'preizkus-napetost'
const draftRoute = first + '/naloge/' + exerciseId
const archiveName = 'synthetic-local-course.zip'
const privateSource = 'Synthetic fixture identifier 9A7F3403'
const course = {
  schemaVersion: 1, kind: 'course', subject: 'Strojni elementi', assessment: '1. kolokvij',
  status: 'confirmed', note: 'Sintetični preizkus aplikacije.',
  topics: [{
    id: topicId, title: 'Preizkus osne napetosti',
    summary: 'Sila se prenaša skozi prerez palice. <img src="https://example.invalid/preizkus.png">',
    why: 'Napetost je $\\sigma=F/A$.', recognize: 'Podani sta sila in površina.', source: privateSource,
    lecture: {
      intro:'Napetost pojasni prerez palice.', source:privateSource, group:'Mehanika',
      frames:[{id:'prerez-razlaga',title:'Ravnotežje prereza',
        diagram:{kind:'tensile',caption:'Preizkusni graf napetosti.'},
        points:[{label:'Os napetosti',text:'Napetost dobimo iz sile in prereza.'}],
        explanation:'Napetost dobimo iz sile in prereza.', archive:'Sintetična arhivska oznaka.',
        labels:[{text:'Os napetosti',x:18,y:23}],
        formula:'$\\sigma=\\frac{F}{A}$', symbols:[{symbol:'$F$',meaning:'osna sila [N]'}]}],
    },
    lessons: [{
      id:'preizkus-izpeljava', question:'Kako zapišeš osno napetost v natezni palici?', source:privateSource,
      answer:['Zapišem $\\sigma=F/A$.'],
      why:['Sila je enakomerno porazdeljena po prerezu. <img src="https://example.invalid/preizkus.png">'],
      derivation:[{formula:'$F=\\sigma A$',why:'Ravnotežje prereza da zvezo.'}],
      diagram:{kind:'tensile',caption:'Preizkusni diagram napetosti in raztezka.'},
    }],
  }],
  exercises: [{
    id: exerciseId, topic: topicId, title: 'Napetost v preizkusu',
    prompt: 'Na natezno palico s prerezom 20 mm² deluje sila 800 N.',
    source: privateSource, origin: 'primer',
    steps: [{
      prompt: 'Katera količina opiše prerez?', options: ['Površina', 'Dolžina'], correct: [0],
      feedback: ['Površina določa velikost prereza.', 'Dolžina je potrebna za izračun raztezka.'],
      hint: 'Premisli, po kateri površini se prenaša sila.', explanation: 'Uporabi površino prereza.',
    }, {
      prompt: 'Kolikšna je povprečna osna napetost?', answer: 40, unit: 'MPa',
      hint: 'Deli silo s površino.', explanation: '$800/20=40\\,\\mathrm{MPa}$.',
    }],
  }],
  cards: [{
    id: 'preizkus-kartica-1', topic: topicId, source: privateSource,
    front: 'Koliko MPa je 1 N/mm²?', back: '1 MPa.',
  }, {
    id: 'preizkus-kartica-2', topic: topicId, source: privateSource,
    front: 'Kako izračunam osno napetost?', back: 'Silo deliš s površino prereza.',
  }],
}
const archive = Buffer.from(zipSync({ 'manifest.json': strToU8(JSON.stringify(course)) }))
const outDir = process.env.APP_DIST || 'dist'
const previousCatalogue = process.env.UCNICA_LOCAL_CATALOG
const servers = []
const faults = []
const requests = new Set()
const writes = []
let browser
let fixture

const ready = page => page.waitForFunction(
  () => document.querySelector('#offline')?.textContent === 'Pripravljeno za uporabo brez povezave',
)

async function setUpCatalogue() {
  fixture = await mkdtemp(join(tmpdir(), 'ucnica-browser-'))
  const catalogue = join(fixture, 'prepared.json')
  await writeFile(catalogue, JSON.stringify({
    packs: [{ id: 'synthetic-local-course', subjectId, assessmentId, name: course.assessment, file: archiveName }],
  }))
  await writeFile(join(fixture, archiveName), archive)
  process.env.UCNICA_LOCAL_CATALOG = catalogue
}

async function start(port) {
  const server = await preview({
    logLevel: 'silent', preview: { host: 'localhost', port }, build: { outDir },
  })
  servers.push(server)
  return server.resolvedUrls.local[0]
}

async function open(page, origin, route) {
  await page.goto(origin + '#' + route)
  await page.locator('h1').waitFor()
}

const nav = (page, name) => page.getByRole('link', { name, exact: true })

async function openBackup(page) {
  const dialog = page.getByRole('dialog')
  if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Varnostna kopija', exact: true }).click()
  await dialog.getByRole('heading', { name: 'Varnostna kopija', exact: true }).waitFor()
  return dialog
}

async function backup(page) {
  const dialog = await openBackup(page)
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Izvozi kopijo', exact: true }).click()
  const file = await download
  const bytes = await readFile(await file.path())
  const entries = unzipSync(bytes)
  const manifest = JSON.parse(strFromU8(entries['manifest.json']))
  assert.equal(manifest.kind, 'backup')
  assert.equal(manifest.state.packs?.length ?? 0, 0)
  assert.equal(manifest.state.materials?.length ?? 0, 0)
  assert.deepEqual(Object.keys(entries), ['manifest.json'])
  assert(!JSON.stringify(manifest).includes(privateSource))
  return { bytes, manifest }
}

async function restoreBackup(page, bytes) {
  const dialog = await openBackup(page)
  await dialog.locator('#files').setInputFiles({ name: 'kopija.zip', mimeType: 'application/zip', buffer: bytes })
  await dialog.getByRole('heading', { name: 'Obnovi napredek', exact: true }).waitFor()
  await dialog.getByRole('button', { name: 'Potrdi obnovitev', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
}

try {
  const distFiles = await readdir(outDir, { recursive: true })
  assert(!distFiles.some(file => file.includes(archiveName) || file.includes('__ucnica')))
  const worker = await readFile(join(outDir, 'sw.js'), 'utf8')
  assert(!worker.includes(archiveName) && !worker.includes('__ucnica'))

  await setUpCatalogue()
  const primary = await start(43182)
  const restore = await start(43183)
  assert.notEqual(new URL(primary).origin, new URL(restore).origin)
  const catalogueUrl = new URL('__ucnica/catalog.json', primary)
  const localCatalogue = await fetch(catalogueUrl)
  assert.equal(localCatalogue.status, 200)
  assert.equal(localCatalogue.headers.get('cache-control'), 'no-store')
  assert.equal((await localCatalogue.json()).packs[0].file, archiveName)
  assert.equal((await fetch(catalogueUrl, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403)
  assert.equal((await fetch(new URL('__ucnica/packs/other.zip', primary))).status, 404)
  browser = await chromium.launch({ channel: process.env.APP_BROWSER || 'chrome' })
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } })
  context.setDefaultTimeout(10_000)
  context.on('page', page => page.on('pageerror', error => faults.push(error.message)))
  context.on('request', request => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol)) {
      requests.add(url.href)
      if (request.method() !== 'GET') writes.push(request.method() + ' ' + url.pathname)
    }
  })

  const page = await context.newPage()
  await open(page, primary, first + '/danes')
  await ready(page)
  await page.getByRole('region', { name: 'Napredek', exact: true }).waitFor()
  assert.equal(await nav(page, 'Napredek').count(), 0)
  assert.equal(await nav(page, 'Gradiva').count(), 0)
  assert.equal(await page.getByRole('option', { name: 'Demo', exact: true }).count(), 0)
  assert.equal(await page.locator('input[type=file]:visible').count(), 0)
  await nav(page, 'Snov').click()
  await page.getByRole('heading', { name: 'Ravnotežje prereza', exact: true }).waitFor()
  assert.equal(await page.getByRole('heading', { name: 'Izpitno vprašanje', exact: true }).count(),0)
  await page.locator('.diagram-stage').getByText('Os napetosti',{exact:true}).waitFor()
  await page.locator('.archive-marker').getByText('V starih vprašanjih',{exact:true}).waitFor()
  await page.locator('.lecture-equation .katex-display').waitFor()
  await page.getByText('osna sila [N]',{exact:true}).waitFor()
  await page.evaluate(hash=>location.hash=hash,'#'+first+'/snov/'+topicId+'~preizkus-izpeljava')
  await page.getByRole('heading', { name: 'Ravnotežje prereza', exact: true }).waitFor()
  assert.equal(await page.getByRole('heading', { name: 'Kaj napišem', exact: true }).count(),0)
  assert.equal(await page.getByText(course.topics[0].lessons[0].question, {exact:true}).count(),0)
  await page.getByRole('link', { name: 'Vadi to temo' }).click()
  assert.equal(await page.getByText(course.exercises[0].steps[0].explanation, { exact: true }).count(), 0)
  await page.getByRole('radio', { name: 'Dolžina', exact: true }).check()
  await page.getByRole('button', { name: 'Preveri', exact: true }).click()
  await page.getByText('Premisli, po kateri površini se prenaša sila.', { exact: false }).waitFor()
  await page.getByRole('radio', { name: 'Površina', exact: true }).check()
  await page.getByRole('button', { name: 'Preveri', exact: true }).click()
  await page.getByRole('button', { name: 'Naslednji korak' }).click()
  await page.locator('[name=answer]').fill('40 MPa')

  assert([...requests].some(url => new URL(url).pathname.endsWith('/__ucnica/catalog.json')))
  assert([...requests].some(url => new URL(url).pathname.endsWith('/__ucnica/packs/' + archiveName)))
  const privateCached = await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const entries = await (await caches.open(name)).keys()
      if (entries.some(request => new URL(request.url).pathname.includes('/__ucnica/'))) return true
    }
    return false
  })
  assert.equal(privateCached, false)
  console.log('Pripravljeni paket se sam naloži in ostane zunaj javnega izdelka in servisnega predpomnilnika.')

  await context.setOffline(true)
  await page.close()
  const reopened = await context.newPage()
  await open(reopened, primary, draftRoute)
  await ready(reopened)
  assert.equal(await reopened.locator('[name=answer]').inputValue(), '40 MPa')
  await reopened.getByRole('button', { name: 'Preveri', exact: true }).click()
  await reopened.getByRole('button', { name: 'Zaključi vajo' }).click()
  await reopened.getByRole('heading', { name: 'Vaja je končana' }).waitFor()
  await nav(reopened, 'Danes').click()
  const progress = reopened.getByRole('region', { name: 'Napredek', exact: true })
  await progress.getByText('1 od 1 tem v vaji', { exact: true }).waitFor()
  await progress.getByText('1/2 pravilnih prvih poskusov · 1/1 pravilnih ponovitev', { exact: true }).waitFor()
  await nav(reopened, 'Kartice').click()
  assert.equal(await reopened.locator('.flash-card canvas').count(), 0)
  await reopened.getByRole('button', { name: 'Obrni kartico' }).click()
  await reopened.locator('.flash-card canvas').waitFor()
  await reopened.getByRole('button', { name: 'Kratki priklic' }).click()
  assert.equal(await reopened.getByText('1 MPa.', { exact: true }).count(), 0)
  await reopened.getByRole('button', { name: 'Obrni kartico' }).click()
  await reopened.getByText('1 MPa.', { exact: true }).waitFor()
  await reopened.getByRole('button', { name: 'Težko' }).click()
  await reopened.reload()
  await ready(reopened)
  await reopened.getByRole('button', { name: 'Kratki priklic' }).click()
  await reopened.getByRole('heading', { name: 'Kako izračunam osno napetost?' }).waitFor()
  console.log('KaTeX, osnutek, napredek in kartica delujejo po ponovnem odprtju brez omrežja.')

  const exported = await backup(reopened)
  assert.equal(exported.manifest.state.reviews.length, 1)
  const attempts = exported.manifest.state.events.filter(event => event.type === 'attempt')
  assert.equal(attempts.length, 3)
  assert.deepEqual(attempts.map(({ ok, first }) => [ok, first]), [[false, true], [true, false], [true, true]])

  await context.setOffline(false)
  const restored = await context.newPage()
  await open(restored, restore, first + '/kartice')
  await restored.getByRole('button', { name: 'Kratki priklic' }).click()
  await restored.getByRole('heading', { name: 'Koliko MPa je 1 N/mm²?' }).waitFor()
  const dialog = await openBackup(restored)
  await dialog.locator('#files').setInputFiles({ name: archiveName, mimeType: 'application/zip', buffer: archive })
  await dialog.getByRole('alert').getByText('Izberi varnostno kopijo napredka iz Učnice.', { exact: true }).waitFor()
  assert.equal(await dialog.getByRole('button', { name: /Potrdi/ }).count(), 0)
  await dialog.getByRole('button', { name: /Zapri/ }).first().click()
  await restoreBackup(restored, exported.bytes)
  await restoreBackup(restored, exported.bytes)
  const roundTrip = await backup(restored)
  assert.equal(roundTrip.manifest.state.reviews.length, 1)
  assert.equal(roundTrip.manifest.state.events.length, exported.manifest.state.events.length)
  await open(restored, restore, first + '/kartice')
  await restored.getByRole('heading', { name: 'Kako izračunam osno napetost?' }).waitFor()
  assert.deepEqual(faults, [])
  assert.deepEqual(writes, [])
  assert.deepEqual([...new Set([...requests].map(url => new URL(url).origin))].sort(),
    [new URL(primary).origin, new URL(restore).origin].sort())
  console.log('Učna datoteka ni sprejeta prek kopij. Dvojni uvoz napredka obdrži en zapis in ne kliče zunanjih storitev.')
} finally {
  await browser?.close()
  await Promise.all(servers.map(server => new Promise(resolve => server.httpServer.close(resolve))))
  if (previousCatalogue == null) delete process.env.UCNICA_LOCAL_CATALOG
  else process.env.UCNICA_LOCAL_CATALOG = previousCatalogue
  if (fixture) {
    await unlink(join(fixture, archiveName)).catch(() => {})
    await unlink(join(fixture, 'prepared.json')).catch(() => {})
    await rmdir(fixture)
  }
}
