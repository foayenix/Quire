const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const asar = require('@electron/asar')
const pkg = process.argv[2]
assert(pkg, 'Pass the packaged resources/app.asar path')
const list = asar.listPackage(pkg)
for (const file of ['main.cjs', 'preload.cjs', 'package.json', 'web/index.html'])
  assert(list.includes('/' + file), file)
for (const entry of fs.readdirSync('../dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const src = path.join(entry.parentPath, entry.name)
  const inner = 'web/' + path.relative('../dist', src).split(path.sep).join('/')
  assert.deepEqual(asar.extractFile(pkg, inner), fs.readFileSync(src), inner)
}
assert(list.every((f) => /^\/(?:web(?:\/|$)|main.cjs$|preload.cjs$|package.json$)/.test(f)))
console.log('Every bundled web asset matches the tested build. No profile files were packaged.')
