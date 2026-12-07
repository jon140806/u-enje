import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { chromium } from 'playwright'
import { preview } from 'vite'

const first = 'strojni-elementi/prvi-kolokvij'
const demo = 'strojni-elementi/demo'
const draftRoute = demo + '/naloge/demo-primer'
const fixtureText = 'Teorija\nTestna natezna palica se pri osni sili podaljsa.\fVaje\nIzracunaj silo in pomik.'
const lesson = {
  schemaVersion: 1, kind: 'course', subject: 'Strojni elementi', assessment: '1. kolokvij', status: 'draft',
  note: 'Sintetični preizkus uvoza. <img src="https://example.invalid/test.png">',
  topics: [{
    id: 'test-palica', title: 'Preizkus raztezka', summary: 'Raztezek je $\\Delta l$.',
    why: 'Palico obremenimo vzdolž osi.', recognize: 'Podani sta sila in dolžina.', source: 'Sintetični primer',
  }],
  exercises: [], cards: [],
}
async function packageWithImage(size) {
  const icon = await readFile(new URL('../public/icons/icon-' + size + '.png', import.meta.url))
  const bytes = zipSync({ 'manifest.json': strToU8(JSON.stringify(lesson)), 'images/primer.png': icon })
  return { name: 'test.zip', mimeType: 'application/zip', buffer: Buffer.from(bytes) }
}

function fixturePdf() {
  const content = 'BT /F1 14 Tf 50 700 Td (Teorija: sinteticen primer natezne palice.) Tj ET\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, value] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += (index + 1) + ' 0 obj\n' + value + '\nendobj\n'
  }
  const xref = pdf.length
  pdf += 'xref\n0 6\n0000000000 65535 f \n'
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, '0') + ' 00000 n \n'
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'
  return Buffer.from(pdf)
}

const files = [
  { name: 'Sintetično gradivo.txt', mimeType: 'text/plain', buffer: Buffer.from(fixtureText) },
  { name: 'Sintetična teorija.pdf', mimeType: 'application/pdf', buffer: fixturePdf() },
]
const invalidFile = { name: 'Napaka.pdf', mimeType: 'application/pdf', buffer: Buffer.from('broken') }

const servers = []
let browser
const faults = []
const requests = new Set()
const ready = page => page.waitForFunction(
  () => document.querySelector('#offline')?.textContent === 'Pripravljeno za uporabo brez povezave',
)

async function start(port) {
  const server = await preview({
    logLevel: 'silent', preview: { host: 'localhost', port },
    build: { outDir: process.env.APP_DIST || 'dist' },
  })
  servers.push(server)
  return server.resolvedUrls.local[0]
}

async function open(page, origin, route) {
  await page.goto(origin + '#' + route)
  await page.locator('h1').waitFor()
}

async function importFiles(page, uploads, review) {
  await page.locator('#files').setInputFiles(uploads)
  await page.getByRole('heading', { name: 'Predogled uvoza' }).waitFor()
  await review?.(page.getByRole('dialog'))
  await page.getByRole('button', { name: 'Potrdi uvoz' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
}

async function backup(page, originals) {
  await page.locator('#include-originals').setChecked(originals)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Izvozi kopijo' }).click()
  const file = await download
  const bytes = await readFile(await file.path())
  const entries = unzipSync(bytes)
  const manifest = JSON.parse(strFromU8(entries['manifest.json']))
  assert.equal(manifest.includesOriginals, originals)
  return { bytes, manifest, entries }
}

try {
  const primary = await start(43182)
  const restore = await start(43183)
  assert.notEqual(new URL(primary).origin, new URL(restore).origin)
  browser = await chromium.launch({ channel: process.env.APP_BROWSER || 'chrome' })
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } })
  context.setDefaultTimeout(10_000)
  context.on('page', page => page.on('pageerror', error => faults.push(error.message)))
  context.on('request', request => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol)) requests.add(url.origin)
  })

  const page = await context.newPage()
  await open(page, primary, first + '/danes')
  await ready(page)
  await page.getByRole('link', { name: 'Preizkusi Demo' }).click()
  await page.getByRole('link', { name: 'Začni učenje' }).click()
  await page.getByText('Pokaži zakaj', { exact: true }).click()
  await page.locator('.katex').first().waitFor()
  await page.getByRole('link', { name: 'Reši prvi korak' }).click()
  assert.equal(await page.getByText('Za povprečno normalno napetost uporabiš površino prereza.', { exact: true }).count(), 0)
  await page.getByRole('radio', { name: 'Dolžino palice' }).check()
  await page.getByRole('button', { name: 'Preveri' }).click()
  await page.getByText('Zamisli si, da palico prerežeš pravokotno na silo.', { exact: false }).waitFor()
  await page.getByRole('radio', { name: 'Površino A' }).check()
  await page.getByRole('button', { name: 'Preveri' }).click()
  await page.getByRole('button', { name: 'Naslednji korak' }).click()
  await page.locator('[name=answer]').fill('40 MPa')
  await context.setOffline(true)
  await page.close()

  const reopened = await context.newPage()
  await open(reopened, primary, draftRoute)
  await ready(reopened)
  assert.equal(await reopened.locator('[name=answer]').inputValue(), '40 MPa')
  await reopened.getByRole('button', { name: 'Preveri' }).click()
  await reopened.getByRole('button', { name: 'Zaključi vajo' }).click()
  await reopened.getByRole('heading', { name: 'Vaja je končana' }).waitFor()
  await reopened.getByRole('link', { name: 'Napredek' }).click()
  await reopened.getByText('1/2 pravilnih prvih poskusov · 1/1 pravilnih ponovitev', { exact: true }).waitFor()
  await reopened.getByRole('link', { name: 'Kartice' }).click()
  assert.equal(await reopened.getByText('1 MPa.', { exact: true }).count(), 0)
  await reopened.getByRole('button', { name: 'Obrni kartico' }).click()
  await reopened.getByText('1 MPa.', { exact: true }).waitFor()
  await reopened.getByRole('button', { name: 'Težko' }).click()
  await reopened.reload()
  await ready(reopened)
  await reopened.getByRole('heading', { name: 'Kaj je naklon grafa F v odvisnosti od podaljška?' }).waitFor()
  console.log('Demo, KaTeX, osnutek, napredek in kartica delujejo po ponovnem odprtju brez omrežja.')

  await open(reopened, primary, first + '/gradiva')
  await importFiles(reopened, [...files, invalidFile], dialog => dialog.getByText('Napaka.pdf', { exact: false }).waitFor())
  await reopened.getByRole('button', { name: /Sintetična teorija\.pdf/ }).click()
  await reopened.getByText('Teorija: sinteticen primer natezne palice.', { exact: true }).waitFor()
  await reopened.getByRole('button', { name: 'Prikaži stran PDF' }).click()
  await reopened.waitForFunction(() => {
    const canvas = document.querySelector('#pdf')
    return canvas.width > 300 && canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] > 0
  })
  await importFiles(reopened, files)
  await reopened.getByText('2 dvojnikov preskočenih.', { exact: false }).waitFor()
  await reopened.getByRole('button', { name: /Sintetično gradivo\.txt/ }).click()
  await reopened.getByLabel('Aktualno za to ocenjevanje').check()
  await reopened.getByRole('button', { name: 'Predlagaj učne cilje iz označenih strani' }).click()
  await reopened.getByRole('heading', { name: 'Snov' }).waitFor()
  await reopened.getByRole('link', { name: 'Gradiva' }).click()
  const packageA = await packageWithImage(192)
  await importFiles(reopened, packageA)
  await reopened.getByText('Obseg za potrditev', { exact: true }).waitFor()
  await reopened.getByRole('link', { name: 'Snov' }).click()
  await reopened.getByRole('link', { name: /Preizkus raztezka/ }).click()
  await reopened.locator('.katex').first().waitFor()
  await reopened.getByRole('link', { name: 'Gradiva' }).click()
  const full = await backup(reopened, true)
  const partial = await backup(reopened, false)
  assert.equal(full.manifest.state.materials.length, 2)
  assert.equal(full.manifest.state.packs.filter(pack => pack.topics.some(topic => topic.id === 'test-palica')).length, 1)
  assert.equal(full.manifest.state.reviews.length, 1)
  assert.equal(full.manifest.state.events.filter(event => event.type === 'attempt').length, 3)
  assert.deepEqual(full.manifest.state.materials.map(file => file.original && full.entries[file.original]?.length),
    files.map(file => file.buffer.length))
  assert(partial.manifest.state.materials.every(file => !file.original))
  console.log('Paket ZIP, PDF z lokalnim workerjem, podvojeni uvoz in varnostni kopiji delujejo brez omrežja.')

  const packageB = await packageWithImage(512)
  await importFiles(reopened, packageB)
  await reopened.getByRole('heading', { name: '1. kolokvij (nov uvoz)', exact: true }).waitFor()
  await reopened.getByRole('link', { name: 'Gradiva' }).click()
  await importFiles(reopened, packageB)
  await reopened.getByRole('heading', { name: '1. kolokvij (nov uvoz)', exact: true }).waitFor()
  await reopened.getByRole('link', { name: 'Gradiva' }).click()
  const imageVersions = await backup(reopened, true)
  const imagePacks = imageVersions.manifest.state.packs.filter(pack => pack.assets?.length)
  assert.equal(imagePacks.length, 2)
  assert.equal(new Set(imagePacks.map(pack => pack.fingerprint)).size, 2)
  assert.equal(new Set(imagePacks.map(pack => imageVersions.entries[pack.assets[0].blob].length)).size, 2)
  console.log('Spremenjena slika ustvari ločeno različico paketa; ponovitev istega ZIP-a jo ohrani eno.')

  await context.setOffline(false)
  const restored = await context.newPage()
  await open(restored, restore, first + '/gradiva')
  assert.equal(await restored.getByRole('heading', { name: 'Uvožene datoteke' }).count(), 0)
  const copy = { name: 'kopija.zip', mimeType: 'application/zip', buffer: full.bytes }
  for (let index = 0; index < 2; index++) {
    await importFiles(restored, copy, dialog => dialog.getByText('z izvirniki', { exact: false }).waitFor())
  }
  await restored.getByRole('heading', { name: 'Uvožene datoteke' }).waitFor()
  assert.equal(await restored.getByRole('button', { name: /Sintetično gradivo\.txt/ }).count(), 1)
  const restoredCopy = await backup(restored, true)
  assert.equal(restoredCopy.manifest.state.materials.length, 2)
  assert.equal(restoredCopy.manifest.state.events.length, full.manifest.state.events.length)
  await open(restored, restore, demo + '/kartice')
  await restored.getByRole('heading', { name: 'Kaj je naklon grafa F v odvisnosti od podaljška?' }).waitFor()
  assert.deepEqual(faults, [])
  assert.deepEqual([...requests].sort(), [new URL(primary).origin, new URL(restore).origin].sort())
  console.log('Kopija na drugem izvoru ohrani gradiva, poskuse in ponovitve; brez zunanjih omrežnih zahtev.')
} finally {
  await browser?.close()
  await Promise.all(servers.map(server => new Promise(resolve => server.httpServer.close(resolve))))
}
