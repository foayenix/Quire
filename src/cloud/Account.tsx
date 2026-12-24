import { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
import { backupBlob, inspect, type Backup } from '../store/vault'
import { encrypt, decrypt } from './envelope'
import { flushSave } from '../store/persist'

const auth = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: true, detectSessionInUrl: false },
}).auth
type Copy = { date: string; slot: number; etag: string; bytes: number }
type Status = { paid: boolean; owns: boolean; customer: boolean; platforms: string[] }
async function call(action: string, params: Record<string, unknown> = {}) {
  const token = (await auth.getSession()).data.session?.access_token
  if (!token) throw Error('Sign in again to continue.')
  const res = await fetch('/api/account', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...params }),
  })
  if (!res.ok) throw Error('Request unavailable. Check your account and try again.')
  return res.json()
}
export default function Account({ onRestore }: { onRestore: (a: Backup) => void }) {
  const [account, sign] = useState(''),
    [email, address] = useState(''),
    [code, otp] = useState(''),
    [sent, wait] = useState(false)
  const [password, phrase] = useState(''),
    [repeat, confirmPhrase] = useState(''),
    [status, show] = useState<Status>()
  const [copies, list] = useState<Copy[]>([]),
    [busy, setBusy] = useState(false),
    [message, say] = useState('')
  async function run(task: () => Promise<void>) {
    setBusy(true)
    say('')
    try {
      await task()
    } catch (e) {
      say(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Could not verify the copy. Check the recovery phrase and your connection.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    const user = (await auth.getSession()).data.session?.user
    if (!user) return
    sign(user.email || 'Signed in')
    list((await call('list')).copies)
    show(await call('status'))
  }
  useEffect(() => {
    void run(refresh)
  }, [])
  async function redirect(action: string, params = {}) {
    await flushSave()
    const { url } = await call(action, params)
    if (new URL(url).protocol !== 'https:') throw Error('Invalid service URL.')
    location.assign(url)
  }
  async function send(file?: File) {
    if (!password || password !== repeat) throw Error('The recovery phrases must match.')
    const slot = Array.from({ length: 20 }, (_, i) => i).find((n) => !copies.some((c) => c.slot === n))
    if (slot === undefined)
      throw Error('All 20 slots are full. Save a local copy before removing an older backup.')
    const blob = file || (await backupBlob())
    await inspect(blob)
    const body = await encrypt(blob, password)
    const { url } = await call('put', { slot, bytes: body.size })
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream', 'If-None-Match': '*' },
      body,
    })
    if (!res.ok) throw Error('Upload did not complete. Refresh and try again.')
    await refresh()
    say('Encrypted backup uploaded. Keep the phrase somewhere safe and test recovery.')
  }
  async function get(copy: Copy) {
    const { url } = await call('get', { slot: copy.slot })
    const res = await fetch(url)
    if (!res.ok) throw Error('Could not download this version.')
    const data = await decrypt(await res.blob(), password)
    const archive = await inspect(data)
    onRestore(archive)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(data)
    a.download = 'Recovered-' + copy.date.slice(0, 10) + '.tokasi'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    say('Verified and downloaded an unencrypted local file. Scroll up to restore as copies.')
  }
  return (
    <fieldset disabled={busy} className="account">
      <h3>Account &amp; downloads</h3>
      {account ? (
        <>
          <p>{account}</p>
          <button className="tk-btn" onClick={() => run(refresh)}>
            Refresh
          </button>{' '}
          <button
            className="tk-btn"
            onClick={() =>
              run(async () => {
                await auth.signOut({ scope: 'local' })
                sign('')
                phrase('')
                confirmPhrase('')
                show(undefined)
                list([])
                wait(false)
                otp('')
              })
            }
          >
            Sign out
          </button>
          {status?.customer && (
            <button className="tk-btn" onClick={() => run(() => redirect('portal'))}>
              Manage billing
            </button>
          )}
          {status && status.platforms.length > 0 && (
            <>
              <h4>Desktop</h4>
              {status.owns ? (
                status.platforms.map((platform) => (
                  <button
                    className="tk-btn"
                    key={platform}
                    onClick={() => run(() => redirect('installer', { platform }))}
                  >
                    Download · {platform}
                  </button>
                ))
              ) : (
                <button className="tk-btn" onClick={() => run(() => redirect('checkout', { product: 'desktop' }))}>
                  Continue to checkout · £39 once
                </button>
              )}
            </>
          )}
          <h4>Cloud backup</h4>
          <p>
            Up to 20 encrypted copies of 1 GB each. Upload manually from this browser or choose a desktop backup
            file. Keep your recovery phrase safe. We cannot reset it.
          </p>
          {status && !status.paid && (
            <button className="tk-btn" onClick={() => run(() => redirect('checkout', { product: 'cloud' }))}>
              Continue to checkout · £4.99/month
            </button>
          )}
          {(status?.paid || copies.length > 0) && (
            <input
              className="tk-search"
              type="password"
              autoComplete="off"
              placeholder="Recovery phrase"
              value={password}
              onChange={(e) => phrase(e.target.value)}
            />
          )}
          {status?.paid && (
            <>
              <input
                className="tk-search"
                type="password"
                autoComplete="off"
                placeholder="Repeat phrase for new backup"
                value={repeat}
                onChange={(e) => confirmPhrase(e.target.value)}
              />
              <button className="tk-btn" onClick={() => run(() => send())}>
                Encrypt &amp; back up now
              </button>{' '}
              <label className="tk-btn">
                Upload local backup
                <input
                  type="file"
                  accept=".tokasi"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void run(() => send(file))
                  }}
                />
              </label>
            </>
          )}
          {copies.map((c) => (
            <p key={c.slot}>
              {new Date(c.date).toLocaleString()} · {Math.ceil(c.bytes / 1024)} KB
              <br />
              <button className="tk-btn" onClick={() => run(() => get(c))}>
                Verify &amp; download
              </button>{' '}
              <button
                className="tk-link"
                onClick={() => {
                  if (
                    confirm('Permanently remove this cloud copy dated ' + new Date(c.date).toLocaleString() + '?')
                  )
                    void run(async () => {
                      await call('delete', { slot: c.slot, etag: c.etag })
                      await refresh()
                    })
                }}
              >
                Delete this version
              </button>
            </p>
          ))}
        </>
      ) : (
        <>
          <p>
            Sign in by email for purchases and cloud backup. Local projects remain on this device unless you upload
            a copy.
          </p>
          <input
            className="tk-search"
            type="email"
            value={email}
            placeholder="Email address"
            onChange={(e) => {
              address(e.target.value)
              wait(false)
            }}
          />
          {sent && (
            <input
              className="tk-search"
              placeholder="Email code"
              inputMode="numeric"
              value={code}
              onChange={(e) => otp(e.target.value)}
            />
          )}
          <button
            className="tk-btn"
            onClick={() =>
              run(async () => {
                if (sent) {
                  const { error } = await auth.verifyOtp({ email, token: code.trim(), type: 'email' })
                  if (error) throw Error('Invalid or expired code.')
                  await refresh()
                } else {
                  const { error } = await auth.signInWithOtp({ email })
                  if (error) throw Error('Unable to send code. Check your email and try again.')
                  wait(true)
                }
              })
            }
          >
            {sent ? 'Verify code' : 'Send sign-in code'}
          </button>
        </>
      )}
      <p role="status">{busy ? 'Working…' : message}</p>
    </fieldset>
  )
}
