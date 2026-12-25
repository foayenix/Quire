import { flushSave } from './store/persist'
let registration: ServiceWorkerRegistration | undefined
export function offline() {
  if (window.tokasiDesktop || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      registration = reg
      function notify() {
        if (reg.waiting && reg.active) window.dispatchEvent(new Event('tokasi-update'))
      }
      notify()
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', notify))
      setInterval(() => void reg.update().catch(() => {}), 3600000)
    })
    .catch(() => {})
}
export const pending = () => !!registration?.waiting && !!registration.active
export async function check() {
  if (!registration)
    throw Error('Offline installation is unavailable in this window. Try a supported browser over HTTPS.')
  const reg = registration
  const arriving = new Promise((resolve) => reg.addEventListener('updatefound', resolve, { once: true }))
  await reg.update()
  // The browser can finish looking a moment before it announces what it found.
  if (!reg.installing && !reg.waiting) await Promise.race([arriving, new Promise((r) => setTimeout(r, 1000))])
  const worker = reg.installing
  if (worker?.state === 'installing')
    await new Promise<void>((resolve, reject) => {
      worker.onstatechange = () => {
        if (worker.state === 'installed' || worker.state === 'activated') resolve()
        if (worker.state === 'redundant') reject(Error('Could not download the complete update.'))
      }
    })
  return pending()
}
export async function apply() {
  await flushSave()
  const sw = registration?.waiting
  if (!sw) throw Error('No update is waiting. Reopen Tokasi to check the installed version.')
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  sw.postMessage('apply')
}
