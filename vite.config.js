import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, normalizePath } from 'vite'
import { isPublicFile, listFiles } from './scripts/publication.mjs'
import { serviceWorker } from './scripts/service-worker.mjs'

const root = fileURLToPath(new URL('./', import.meta.url))
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const pdfjs = join(root, 'node_modules', 'pdfjs-dist')
const pdfFiles = new Map()
const pdfDirectories = ['cmaps', 'standard_fonts', 'wasm', 'iccs']
const licenses = {
  'pdfjs-dist': 'pdfjs-dist', 'fflate': 'fflate', 'katex': 'katex',
  'ibm-plex-sans': '@fontsource/ibm-plex-sans',
  'barlow-condensed': '@fontsource/barlow-condensed',
}

for (const directory of pdfDirectories) {
  for (const file of await listFiles(join(pdfjs, directory))) {
    if (/quickjs/i.test(file) || !/^(?:LICENSE[\w.-]*|[\w.-]+\.(?:bcmap|pfb|ttf|wasm|js|icc))$/.test(file)) continue
    pdfFiles.set('pdf-assets/' + directory + '/' + file, join(pdfjs, directory, file))
  }
}

function isAppSource(path) {
  const projectPath = relative(root, path).replaceAll('\\', '/')
  return /^(src|node_modules)\//.test(projectPath) || projectPath === 'index.html'
}

function localAssets(base) {
  return {
    name: 'local-offline-assets',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url, 'http://localhost').pathname
        const file = pdfFiles.get(path.slice(base.length))
        if (!path.startsWith(base) || !file) return next()
        try {
          response.setHeader('content-type', file.endsWith('.wasm') ? 'application/wasm' :
            file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
          response.end(await readFile(file))
        } catch (error) {
          next(error)
        }
      })
    },
    transform(_code, id) {
      const path = id.split('?')[0]
      if (isAbsolute(path) && !isAppSource(path)) this.error('Zasebna ali zunanja pot v buildu: ' + basename(path))
    },
    async buildStart() {
      for (const file of await listFiles(join(root, 'public'))) {
        if (!isPublicFile(file)) this.error('Nepričakovana datoteka v public/: ' + file)
      }
    },
    async generateBundle(_options, bundle) {
      for (const entry of Object.values(bundle)) {
        if (entry.type !== 'asset') continue
        for (const path of entry.originalFileNames) {
          if (!isAppSource(resolve(root, path))) this.error('Zasebno ali zunanje sredstvo: ' + basename(path))
        }
      }
      for (const [fileName, source] of pdfFiles.entries()) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(source) })
      }
      for (const [name, dependency] of Object.entries(licenses)) {
        const source = await readFile(join(root, 'node_modules', dependency, 'LICENSE'))
        this.emitFile({ type: 'asset', fileName: 'licenses/' + name + '.txt', source })
      }
    },
    async writeBundle(options) {
      const output = resolve(root, options.dir)
      const files = (await listFiles(output)).filter(file => file !== 'sw.js')
      const integrity = {}
      for (const file of files) {
        integrity[file] = 'sha256-' + createHash('sha256').update(await readFile(join(output, file))).digest('base64')
      }
      const template = serviceWorker({ files, integrity, version: '' })
      const buildVersion = version + '-' + createHash('sha256').update(template).digest('hex').slice(0, 16)
      await writeFile(join(output, 'sw.js'), serviceWorker({ files, integrity, version: buildVersion }))
    },
  }
}

export default defineConfig(() => {
  const configured = process.env.APP_BASE || '/'
  const base = configured === '/' ? '/' : '/' + configured.replace(/^\/+|\/+$/g, '') + '/'
  if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(base) || base.split('/').includes('..') || base.split('/').includes('.')) {
    throw new Error('APP_BASE mora biti / ali pot, kot je /ime-repozitorija/.')
  }
  const privateDirs = ['local', 'navodila', 'strojni elementi', 'tmp']
    .map(directory => normalizePath(join(root, directory)) + '/**')
  return {
    base,
    define: { __APP_VERSION__: JSON.stringify(version) },
    plugins: [localAssets(base)],
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
          '*.{pdf,heic,HEIC,docx,pptx,zip,gguf,safetensors}', '*.course.json', '*.backup.json', ...privateDirs],
      },
      watch: { ignored: privateDirs },
    },
    build: { sourcemap: false, assetsInlineLimit: 0 },
  }
})
