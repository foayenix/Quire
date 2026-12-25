const { app, BrowserWindow, protocol, session, ipcMain, shell, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const base = 'tokasi://workspace'
const releases = 'https://github.com/foayenix/Quire/releases'
const types = {
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.bcmap': 'application/octet-stream',
  '.pfb': 'application/octet-stream',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
}
// These three names form the storage identity. Do not change with versions or installer locations.
app.setPath('userData', path.join(app.getPath('appData'), 'Tokasi'))
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'tokasi',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true },
  },
])
let win
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app.whenReady().then(() => {
    const root = app.isPackaged ? path.join(app.getAppPath(), 'web') : path.resolve(__dirname, '../dist')
    const lib = session.fromPartition('persist:tokasi')
    // The microphone, for voice notes, and nothing else. The camera shares its permission name.
    const ours = (w) => !!win && w === win.webContents && w.getURL().startsWith(base + '/')
    lib.setPermissionRequestHandler((w, permission, reply, details) =>
      reply(ours(w) && permission === 'media' && details.mediaTypes?.join() === 'audio'),
    )
    lib.setPermissionCheckHandler(
      (w, permission, _origin, details) => ours(w) && permission === 'media' && details.mediaType === 'audio',
    )
    lib.protocol.handle('tokasi', async (req) => {
      const url = new URL(req.url)
      const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
      if (
        url.host !== 'workspace' ||
        !/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(name) ||
        !types[path.extname(name)]
      )
        return new Response(null, { status: 404 })
      try {
        const file = await fs.promises.readFile(path.join(root, name))
        return new Response(file, {
          headers: {
            'Content-Type': types[path.extname(name)],
            'Content-Security-Policy':
              "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://localhost:11434 https://api.openalex.org https://huggingface.co https://*.huggingface.co https://*.hf.co; media-src blob:; worker-src 'self' blob:; img-src 'self' data: blob:; base-uri 'none'; frame-src 'none'; object-src 'none'",
          },
        })
      } catch {
        return new Response(null, { status: 404 })
      }
    })
    function trusted(e) {
      return (
        win &&
        e.sender === win.webContents &&
        e.senderFrame === win.webContents.mainFrame &&
        e.senderFrame.url.startsWith(base + '/')
      )
    }
    ipcMain.handle('tokasi:check', async (e) => {
      if (!trusted(e)) throw Error('Unexpected sender')
      const res = await fetch('https://api.github.com/repos/foayenix/Quire/releases/latest', {
        signal: AbortSignal.timeout(10000),
      })
      if (res.status === 404) return 'No published desktop release is available yet.'
      if (!res.ok) throw Error('Release check failed')
      const release = await res.json()
      const tag = String(release.tag_name)
      if (!/^v?\d+\.\d+\.\d+$/.test(tag)) return 'See release notes for the latest supported version.'
      return (
        'Installed ' +
        app.getVersion() +
        ' · Latest published ' +
        tag +
        '. Download a backup before replacing the application.'
      )
    })
    ipcMain.handle('tokasi:download', async (e) => {
      if (trusted(e)) await shell.openExternal(releases)
    })
    const open = () => {
      win = new BrowserWindow({
        width: 1360,
        height: 940,
        minWidth: 720,
        minHeight: 540,
        backgroundColor: '#f6f3ea',
        title: 'Tokasi',
        webPreferences: {
          session: lib,
          preload: path.join(__dirname, 'preload.cjs'),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true,
        },
      })
      // Links to a paper open in the person's own browser. Nothing from the web opens inside the app.
      win.webContents.setWindowOpenHandler(({ url }) => {
        if (URL.canParse(url) && new URL(url).protocol === 'https:') void shell.openExternal(url)
        return { action: 'deny' }
      })
      win.webContents.on('will-navigate', (e, url) => {
        if (!url.startsWith(base + '/')) {
          e.preventDefault()
          if (url === 'https://github.com/foayenix/Quire') void shell.openExternal(url)
        }
      })
      win.webContents.on('will-prevent-unload', () => {
        dialog.showErrorBox(
          'Tokasi',
          'There are unsaved changes. Keep this window open until your changes are saved.',
        )
      })
      win.on('closed', () => {
        win = null
      })
      win.loadURL(base + '/?app')
    }
    app.on('activate', () => {
      if (!win) open()
    })
    open()
  })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
