import { cloud } from '../cloud/config'
import { lazy, Suspense } from 'react'
import { useEffect, useState } from 'react'
import { backupBlob, inspect, restore, snapshots, type Backup } from '../store/vault'
import { setUI, useApp } from '../store'
import { apply, check, pending } from '../updates'
import { getDB } from '../db'
import { flushSave } from '../store/persist'

const Account = lazy(() => import('../cloud/Account'))
const date = (t: number) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
function contents(b: Backup) {
  const files = [...b.files.values()]
  const pdfs = files.filter((f) => f.type === 'application/pdf').length
  const voices = files.length - pdfs
  return pdfs + ' PDF(s)' + (voices ? ' and ' + voices + ' voice recording(s)' : '')
}
export function Vault() {
  const a = useApp()
  const [busy, lock] = useState(false),
    [message, say] = useState(''),
    [last, stamp] = useState(0),
    [available, offer] = useState(pending)
  const [archive, preview] = useState<Backup>(),
    [history, list] = useState<Awaited<ReturnType<typeof snapshots>>>([])
  useEffect(() => {
    if (location.search.includes('account')) {
      window.history.replaceState(null, '', '/?app')
      document.getElementById('account')?.scrollIntoView()
    }
    void snapshots()
      .then(list)
      .catch(() => say('Cannot read local recovery points.'))
    void getDB()
      .then((db) => db.get('meta', 'downloaded'))
      .then((d) => stamp(Number(d) || 0))
  }, [])
  // On a slow connection or computer an update can arrive well after the check has finished.
  useEffect(() => {
    const ready = () => {
      offer(true)
      say('Update ready. Back up first.')
    }
    window.addEventListener('tokasi-update', ready)
    return () => window.removeEventListener('tokasi-update', ready)
  }, [])
  async function run(fn: () => Promise<void>) {
    lock(true)
    say('')
    try {
      await fn()
    } catch (e) {
      say(
        e instanceof Error && e.message.length < 180
          ? e.message
          : 'Could not complete that action. Check the file, connection and storage space.',
      )
    } finally {
      lock(false)
    }
  }
  async function download() {
    const blob = await backupBlob()
    const verified = await inspect(blob)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'Tokasi-' + new Date().toISOString().slice(0, 19).replaceAll(':', '-') + '.tokasi'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    const now = Date.now()
    await (await getDB()).put('meta', String(now), 'downloaded')
    stamp(now)
    say(
      'Verified ' +
        verified.projects.length +
        ' project(s) and ' +
        contents(verified) +
        '. Check your downloads before closing this window.',
    )
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation()
        setUI({ overlay: null })
      }
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [busy])
  return (
    <div className="tk-shade">
      <section className="tk-modal">
        <header>
          <div>
            <small>TOKASI · {__BUILD__}</small>
            <h2>Backups &amp; updates</h2>
          </div>
          <button className="tk-btn" disabled={busy} onClick={() => setUI({ overlay: null })}>
            Done
          </button>
        </header>
        <div className="tk-scroll">
          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
          <fieldset disabled={busy}>
            <h3>Keep your own copy</h3>
            <p>
              {a.theses.length === 1 ? 'Your project lives' : 'Your ' + a.theses.length + ' projects live'} in this{' '}
              {window.tokasiDesktop ? 'desktop profile. Removing app data' : 'browser profile. Clearing site data'}{' '}
              or losing this device can erase your work. Autosave and recovery points share this storage.
            </p>
            <button className="tk-btn primary" onClick={() => run(download)}>
              {busy ? 'Working…' : 'Download full backup'}
            </button>
            <p>{last ? 'Last download requested ' + date(last) : 'No backup requested yet.'}</p>
            <details>
              <summary>Free monthly backup guide</summary>
              <ol>
                <li>
                  Download the full library after major edits and at least once a month. A .tokasi archive includes
                  PDFs, drafts, highlights, notes, voice recordings, threads and settings.
                </li>
                <li>
                  Copy it to a second device or an encrypted drive. The archive itself is unencrypted. Keep older
                  dated copies.
                </li>
                <li>
                  Choose the file below to check its contents. Restore opens separate copies and preserves your
                  current work. Test it before changing browsers, computers or web addresses.
                </li>
              </ol>
            </details>
            <hr />
            <h3>Verify or restore</h3>
            <label className="tk-btn">
              Choose a .tokasi file
              <input
                type="file"
                className="file-access"
                accept=".tokasi"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  preview(undefined)
                  if (file) void run(async () => preview(await inspect(file)))
                }}
              />
            </label>
            {archive && (
              <div className="notice">
                <strong>Verified · {date(archive.created)}</strong>
                <p>
                  {archive.projects.map((p) => p.thesis.title || 'Untitled').join(' · ')} · {contents(archive)}
                </p>
                <button
                  className="tk-btn primary"
                  onClick={() =>
                    run(async () => {
                      await restore(archive.projects, archive.files)
                      setUI({ toast: 'Backup restored as separate copies. See Library.' })
                    })
                  }
                >
                  Restore as copies
                </button>{' '}
                <button className="tk-btn" onClick={() => preview(undefined)}>
                  Cancel
                </button>
              </div>
            )}
            {history.map(
              (h, i) =>
                h && (
                  <p key={i}>
                    Before updating from {h.build} · {date(h.created)}{' '}
                    <button
                      className="tk-btn"
                      onClick={() =>
                        run(async () => {
                          if (confirm('Open ' + h.projects.length + ' project(s) as separate copies?'))
                            await restore(h.projects)
                        })
                      }
                    >
                      Recover copies
                    </button>
                  </p>
                ),
            )}
            <hr />
            <h3>App updates</h3>
            <p>
              Updates replace the app files. Tokasi keeps two previous library snapshots locally across updates.
              Download a separate backup before updating.
            </p>
            <button
              className="tk-btn"
              onClick={() =>
                run(async () => {
                  if (window.tokasiDesktop) {
                    say(await window.tokasiDesktop.check())
                    return
                  }
                  const found = await check()
                  offer(found)
                  say(
                    found
                      ? 'Update ready. Back up first.'
                      : 'No pending update. Reopen the app if you just installed it.',
                  )
                })
              }
            >
              Check for updates
            </button>{' '}
            {window.tokasiDesktop && (
              <button
                className="tk-btn"
                onClick={() =>
                  run(async () => {
                    await flushSave()
                    await window.tokasiDesktop?.releases()
                  })
                }
              >
                Desktop releases →
              </button>
            )}
            {available && (
              <button className="tk-btn primary" onClick={() => run(apply)}>
                Save &amp; restart
              </button>
            )}
            <hr />
            <h3>Optional local AI</h3>
            <label>
              <input
                type="checkbox"
                defaultChecked={localStorage.getItem('tokasi-ollama') === 'yes'}
                onChange={(e) => localStorage.setItem('tokasi-ollama', e.target.checked ? 'yes' : 'no')}
              />{' '}
              Allow sending text to my Ollama service on localhost for search and review.
            </label>
            <hr />
            <div id="account">
              {cloud ? (
                <Suspense fallback={<p>Opening account…</p>}>
                  <Account onRestore={preview} />
                </Suspense>
              ) : (
                <>
                  <h3>Cloud backup · planned</h3>
                  <p>
                    Proposed at £4.99/month for 20 GB and version history. Cloud backup is unavailable in this
                    beta. No files are uploaded.
                  </p>
                </>
              )}
            </div>
            <button
              className="tk-btn"
              onClick={() =>
                run(async () => {
                  await flushSave()
                  location.assign('/')
                })
              }
            >
              Visit Tokasi home
            </button>
          </fieldset>
        </div>
      </section>
    </div>
  )
}
