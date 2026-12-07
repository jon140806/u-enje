export function serviceWorker({ files, integrity, version }) {
  return `const files = ${JSON.stringify(files)}
const integrity = ${JSON.stringify(integrity)}
const version = ${JSON.stringify(version)}
const scope = new URL(self.registration.scope)
const prefix = 'ucna-delavnica:' + scope.pathname + ':'
const cacheName = prefix + version
const shell = new URL('index.html', scope).href
const urls = new Set(files.map(file => new URL(file, scope).href))

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName)
      for (let index = 0; index < files.length; index += 12) {
        const batch = files.slice(index, index + 12)
        const requests = batch.map(file => new Request(new URL(file, scope), {
          cache: 'reload',
          integrity: integrity[file],
        }))
        await cache.addAll(requests)
      }
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName)
    await Promise.all(old.map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

function isShell(url) {
  return url.origin === scope.origin && (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname)
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  const target = event.request.mode === 'navigate' && isShell(url) ? shell : url.href
  if (!urls.has(target)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(target) ?? fetch(event.request)
  })())
})

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (!port) return
  if (event.data === 'READY') {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName)
      const known = new Set((await cache.keys()).map(request => request.url))
      port.postMessage({ ready: [...urls].every(url => known.has(url)) })
    })())
  }
  if (event.data === 'ACTIVATE') {
    event.waitUntil((async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (tabs.some(tab => tab.id !== event.source?.id && isShell(new URL(tab.url)))) {
        port.postMessage({ activated: false })
        return
      }
      port.postMessage({ activated: true })
      await self.skipWaiting()
    })())
  }
})
`
}
