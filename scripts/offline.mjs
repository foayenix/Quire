// Build a complete immutable app cache, including the PDF worker and citation styles.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.slice(4) + '/' + f.name)
  // The speech runtime is large and optional. Its worker caches it with the model on first use.
  .filter((f) => !/^\/assets\/.*\.wasm$/.test(f))
  .sort()
// Scans need the PDF image decoders, so those are always kept. Character tables and fonts are many files that
// few papers use, so each is kept from the first time it is needed.
const pdf = files.find((f) => f.startsWith('/pdf-')).split('/')[1]
const onUse = files.filter((f) => f.startsWith('/' + pdf + '/') && !f.endsWith('.wasm'))
const upFront = files.filter((f) => !onUse.includes(f))
const hash = createHash('sha256')
for (const file of files) hash.update(readFileSync('dist' + file))
const cache = 'tokasi-ui-' + hash.update(readFileSync('scripts/offline.mjs')).digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const cache=${JSON.stringify(cache)}, assets=${JSON.stringify(upFront)}, pdf=${JSON.stringify(pdf)}
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if((key.startsWith('tokasi-ui-') && key!==cache)||(key.startsWith('tokasi-pdf-') && key!=='tokasi-'+pdf))await caches.delete(key)
  await self.clients.claim()
})())
self.onmessage=e=>{if(e.data==='apply')e.waitUntil(self.skipWaiting())}
self.onfetch=e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin)return
  const path=url.pathname==='/'?'/index.html':url.pathname
  if(assets.includes(path))e.respondWith(caches.open(cache).then(c=>c.match(path)).then(hit=>hit||fetch(e.request)))
  else if(path.startsWith('/'+pdf+'/'))e.respondWith(caches.open('tokasi-'+pdf).then(async c=>{
    const hit=await c.match(path)
    if(hit)return hit
    const res=await fetch(e.request)
    if(res.ok)await c.put(path,res.clone()).catch(()=>{})
    return res
  }))
}
`,
)
