import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

function version() {
  const hash = createHash('sha256')
  const paths = ['src', 'public', 'scripts']
    .flatMap((d) =>
      readdirSync(d, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => e.parentPath + '/' + e.name),
    )
    .concat(['vite.config.ts', 'index.html', 'package-lock.json'])
    .sort()
  for (const path of paths) hash.update(readFileSync(path))
  return '0.2.0-' + hash.digest('hex').slice(0, 10)
}
const build = process.env.VERCEL_GIT_COMMIT_SHA
  ? '0.2.0-' + process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 10)
  : version()
export default defineConfig({ plugins: [react()], define: { __BUILD__: JSON.stringify(build) } })
