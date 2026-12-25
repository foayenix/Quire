// Build a complete immutable app cache, including the PDF worker and citation styles.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.slice(4) + '/' + f.name)
  // The speech runtime is large and optional. Its worker caches it with the model on first use.
  .filter((f) => !f.endsWith('.wasm'))
  .sort()
const hash = createHash('sha256')
for (const file of files) hash.update(readFileSync('dist' + file))
const cache = 'tokasi-ui-' + hash.update(readFileSync('scripts/offline.mjs')).digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const cache=${JSON.stringify(cache)}, assets=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('tokasi-ui-') && key!==cache)await caches.delete(key)
  await self.clients.claim()
})())
self.onmessage=e=>{if(e.data==='apply')e.waitUntil(self.skipWaiting())}
self.onfetch=e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin)return
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(assets.includes(path))e.respondWith(caches.open(cache).then(c=>c.match(path)).then(hit=>hit||fetch(e.request)))
}
`,
)
