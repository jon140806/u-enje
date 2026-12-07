import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { isPublicFile, listFiles } from './publication.mjs'

const output = resolve(process.argv[2] ?? 'dist')
const files = await listFiles(output)
const allowed = path => ['index.html', 'sw.js'].includes(path) || isPublicFile(path) ||
  /^licenses\/(?:pdfjs-dist|fflate|katex|ibm-plex-sans|barlow-condensed)\.txt$/.test(path) ||
  /^assets\/[\w.-]+-[\w-]+\.(?:js|mjs|css|woff2?|ttf)$/.test(path) ||
  /^pdf-assets\/(?:cmaps|standard_fonts|wasm|iccs)\/(?:LICENSE[\w.-]*|[\w.-]+\.(?:bcmap|pfb|ttf|wasm|js|icc))$/.test(path)

const unexpected = files.filter(path => !allowed(path))
if (unexpected.length) throw new Error('Nepričakovane poti v izdelku: ' + unexpected.join(', '))
const required = [
  'index.html', 'sw.js', 'manifest.webmanifest', 'icons/icon-192.png',
  'icons/icon-512.png', 'icons/maskable-512.png', 'pdf-assets/wasm/openjpeg.wasm',
]
for (const path of required) {
  if (!files.includes(path)) throw new Error('V izdelku manjka ' + path)
}
const manifest = JSON.parse(await readFile(join(output, 'manifest.webmanifest'), 'utf8'))
if (manifest.scope !== './' || manifest.start_url !== './' || manifest.display !== 'standalone' ||
    manifest.icons.some(icon => !files.includes(icon.src))) {
  throw new Error('Manifest ne ustreza nameščanju v podmapi.')
}
const worker = await readFile(join(output, 'sw.js'), 'utf8')
const [fileLine, integrityLine] = worker.split('\n', 2)
const precached = JSON.parse(fileLine.slice('const files = '.length))
const integrity = JSON.parse(integrityLine.slice('const integrity = '.length))
const expected = files.filter(path => path !== 'sw.js')
if (JSON.stringify(precached) !== JSON.stringify(expected)) throw new Error('Predpomnilnik ne pokriva celotne aplikacije.')
for (const path of expected) {
  const hash = createHash('sha256').update(await readFile(join(output, path))).digest('base64')
  if (integrity[path] !== 'sha256-' + hash) throw new Error('Kontrolna vsota se ne ujema z izdelkom: ' + path)
}
if (!files.some(path => /^assets\/[\w.-]*pdf\.worker[\w.-]*\.mjs$/.test(path))) {
  throw new Error('V izdelku manjka lokalni PDF worker.')
}
const html = await readFile(join(output, 'index.html'), 'utf8')
if (/(?:src|href)=["'](?:https?:)?\/\//i.test(html)) throw new Error('Ogrodje vsebuje zunanji URL.')
console.log('Preverjen statični izdelek, manifest in predpomnilnik (' + files.length + ' datotek).')
