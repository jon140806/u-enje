export const appVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0'

function askWorker(worker, message) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const timeout = setTimeout(() => {
      channel.port1.close()
      reject(new Error('Predpomnilnik se ni odzval. Poskusi še enkrat.'))
    }, 5000)
    channel.port1.onmessage = event => {
      clearTimeout(timeout)
      channel.port1.close()
      resolve(event.data)
    }
    try {
      worker.postMessage(message, [channel.port2])
    } catch (error) {
      clearTimeout(timeout)
      channel.port1.close()
      channel.port2.close()
      reject(error)
    }
  })
}

export async function setupPwa({ onStatus, onUpdate, beforeUpdate }) {
  if (!import.meta.env.PROD) {
    onStatus('Razvojni način')
    return
  }
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    onStatus('Uporaba brez povezave zahteva HTTPS')
    return
  }

  const workers = navigator.serviceWorker
  let reloadApproved = false
  let reloadRequested = false

  async function checkReady() {
    try {
      const controller = workers.controller
      if (!controller) return
      const result = await askWorker(controller, 'READY')
      onStatus(result.ready ? 'Pripravljeno za uporabo brez povezave' : 'Predpomnilnik ni popoln')
    } catch {
      onStatus('Predpomnilnik trenutno ni dosegljiv')
    }
  }

  workers.addEventListener('controllerchange', () => {
    if (reloadApproved && !reloadRequested) {
      reloadRequested = true
      window.location.reload()
    } else {
      void checkReady()
    }
  })

  onStatus('Pripravljam uporabo brez povezave')
  try {
    const registration = await workers.register(import.meta.env.BASE_URL + 'sw.js', {
      updateViaCache: 'none',
    })

    function offerUpdate() {
      const waiting = registration.waiting
      if (!waiting || !workers.controller) return
      onUpdate(async () => {
        await beforeUpdate?.()
        reloadApproved = true
        try {
          const result = await askWorker(waiting, 'ACTIVATE')
          if (!result.activated) throw new Error('Zapri druge zavihke aplikacije in znova izberi Posodobi.')
          onUpdate(null)
        } catch (error) {
          reloadApproved = false
          throw error
        }
      })
    }

    function watchInstall(worker) {
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') offerUpdate()
        if (worker.state === 'redundant' && !workers.controller) {
          onStatus('Namestitev za delo brez povezave ni uspela')
        }
      })
    }

    registration.addEventListener('updatefound', () => watchInstall(registration.installing))
    watchInstall(registration.installing)
    offerUpdate()
    void checkReady()
    let checking = false
    async function checkForUpdate() {
      if (!navigator.onLine || checking || document.visibilityState === 'hidden') return
      checking = true
      try {
        await registration.update()
        offerUpdate()
        void checkReady()
      } catch {
        // A failed update must leave the active version available.
      } finally {
        checking = false
      }
    }
    window.addEventListener('online', checkForUpdate)
    window.addEventListener('focus', checkForUpdate)
    document.addEventListener('visibilitychange', checkForUpdate)
    void checkForUpdate()
  } catch {
    onStatus('Namestitev za delo brez povezave ni uspela')
  }
}
