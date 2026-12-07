import { execFileSync } from 'node:child_process'
import { copyFile, lstat, mkdir, readdir } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const rootFiles = new Set([
  '.gitignore', '.node-version', 'AGENTS.md', 'README.md', 'index.html',
  'package.json', 'package-lock.json', 'vite.config.js', 'vite.config.mjs',
])
const directories = ['.github/workflows', 'public', 'scripts', 'src', 'test']
const publicFiles = [
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
]

export async function listFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true })
  const found = await Promise.all(entries.map(async entry => {
    const path = prefix + entry.name
    if (entry.isDirectory()) return listFiles(join(directory, entry.name), path + '/')
    if (!entry.isFile()) throw new Error('Zavrnjena povezava ali posebna datoteka: ' + path)
    return [path]
  }))
  return found.flat().sort()
}

export function isPublicFile(path) {
  return publicFiles.includes(path)
}

export function isSourceFile(path) {
  if (rootFiles.has(path)) return true
  if (path.startsWith('public/')) return isPublicFile(path.slice('public/'.length))
  if (path === '.github/workflows/pages.yml') return true
  return /^(src|scripts|test)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:[cm]?js|tsx?|css)$/.test(path) &&
    !/(?:^|[/.])\.(?:[/.]|$)|(?:private|zasebn|backup|course-pack)/i.test(path)
}

function checkHistory() {
  const readGit = args => execFileSync('git', args, {
    cwd: root, encoding: 'utf-8', maxBuffer: 8 * 1024 * 1024,
  }).split('\0').filter(Boolean)
  const tracked = readGit(['ls-files', '-z'])
  const history = readGit(['log', '--all', '--full-history', '-m', '--format=', '--name-only', '-z'])
  const unexpected = [...new Set([...tracked, ...history])].filter(path => !isSourceFile(path))
  const symlinks = readGit(['ls-files', '-s', '-z']).filter(entry => entry.startsWith('120000 '))
  if (unexpected.length || symlinks.length) {
    throw new Error('Objava ustavljena. Sledene datoteke ali zgodovina vsebujejo poti zunaj seznama javne kode (' +
      (unexpected.length + symlinks.length) + '). Izvozi izvorno kodo v nov, prazen repozitorij.')
  }
  console.log('Sledene poti in zgodovina so na seznamu javne kode.')
}

async function exportSource(destination) {
  const target = resolve(process.cwd(), destination ?? join(root, 'local', 'pages-source'))
  const relation = relative(root, target)
  const nested = relation === '' || relation !== '..' && !relation.startsWith('..' + sep) && !isAbsolute(relation)
  // Only the ignored local directory can contain an export inside this repo.
  if (nested && !relation.startsWith('local' + sep)) {
    throw new Error('Izberi prazno ciljno mapo zunaj repozitorija ali mapo pod local/.')
  }
  await mkdir(target, { recursive: true })
  if ((await readdir(target)).length) throw new Error('Ciljna mapa mora biti prazna.')
  const entries = await readdir(root, { withFileTypes: true })
  const files = entries.filter(entry => entry.isFile() && rootFiles.has(entry.name)).map(entry => entry.name)
  for (const directory of directories) {
    try {
      const source = join(root, directory)
      if (!(await lstat(source)).isDirectory()) throw new Error('Zavrnjena izvorna mapa: ' + directory)
      files.push(...await listFiles(source, directory + '/'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  const allowed = files.filter(isSourceFile)
  for (const file of allowed) {
    const output = join(target, file)
    await mkdir(dirname(output), { recursive: true })
    await copyFile(join(root, file), output)
  }
  console.log('Kopirane so samo dovoljene programske datoteke (' + allowed.length + ').')
  console.log(target)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv[2] === 'check') checkHistory()
    else if (process.argv[2] === 'export') await exportSource(process.argv[3])
    else throw new Error('Uporabi npm run check:publication ali npm run export:source.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
