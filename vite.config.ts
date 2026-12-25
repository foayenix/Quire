import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const prefix = JSON.parse(readFileSync('package.json', 'utf8')).version + '-'
function version() {
  const hash = createHash('sha256')
  const paths = ['src', 'public', 'scripts']
    .flatMap((d) =>
      readdirSync(d, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => e.parentPath + '/' + e.name),
    )
    .concat(['vite.config.ts', 'index.html', 'package-lock.json', 'desktop/main.cjs', 'desktop/preload.cjs'])
    .sort()
  for (const path of paths) hash.update(readFileSync(path))
  return prefix + hash.digest('hex').slice(0, 10)
}
const build = process.env.VERCEL_GIT_COMMIT_SHA
  ? prefix + process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 10)
  : version()
export default defineConfig({
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(build) },
  worker: { format: 'es' },
  // Speech runs on the plain WebAssembly runtime: half the size of the WebGPU build the library asks for.
  resolve: { alias: [{ find: 'onnxruntime-web/webgpu', replacement: 'onnxruntime-web/wasm' }] },
})
