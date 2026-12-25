import { defineConfig, type Plugin } from 'vite'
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
// PDF.js fetches its image decoders, character tables and fonts by name as a document needs them. The version is
// in the address so that a saved copy never outlives the library it belongs to.
const pdf = 'node_modules/pdfjs-dist/'
const pdfFiles = 'pdf-' + JSON.parse(readFileSync(pdf + 'package.json', 'utf8')).version.replaceAll('.', '-') + '/'
const wanted = ['wasm', 'cmaps', 'standard_fonts'].flatMap((folder) =>
  readdirSync(pdf + folder)
    // Tokasi never runs scripts inside a PDF, and every supported browser has WebAssembly.
    .filter((name) => !/quickjs|nowasm/i.test(name))
    .map((name) => folder + '/' + name),
)
const pdfSupport: Plugin = {
  name: 'pdf-support',
  generateBundle() {
    for (const file of wanted)
      this.emitFile({
        type: 'asset',
        // Licences have no extension, and the desktop app serves only types it knows.
        fileName: pdfFiles + (file.includes('LICENSE') ? file + '.txt' : file),
        source: readFileSync(pdf + file),
      })
  },
  configureServer(server) {
    server.middlewares.use('/' + pdfFiles, (req, res, next) => {
      const file = wanted.find((f) => '/' + f === req.url)
      if (!file) return next()
      if (file.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm')
      res.end(readFileSync(pdf + file))
    })
  },
}
export default defineConfig({
  plugins: [react(), pdfSupport],
  define: { __BUILD__: JSON.stringify(build), __PDF_FILES__: JSON.stringify(pdfFiles) },
  worker: { format: 'es' },
  // Speech runs on the plain WebAssembly runtime: half the size of the WebGPU build the library asks for.
  resolve: { alias: [{ find: 'onnxruntime-web/webgpu', replacement: 'onnxruntime-web/wasm' }] },
})
