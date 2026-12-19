import { cloud, desktop } from './cloud/config'
import { useEffect, useState } from 'react'
import './styles/landing.css'

// A botanical plate, drawn with paired pinnae and tapered, veined leaflets.
function Fern() {
  const leaf = (i: number) => {
    const y = 285 - i * 13,
      x = 53 + 0.00135 * (285 - y) ** 2,
      w = i < 3 ? 62 + i * 7 : 84 - (i - 3) * 4
    return [-1, 1].map((d) => (
      <g
        key={d}
        transform={
          'translate(' +
          x +
          ' ' +
          (y + (d === 1 ? -6 : 0)) +
          ') rotate(' +
          (d === -1 ? 198 + i * 1.2 : -44 - i * 1.15) +
          ') scale(' +
          w / 80 +
          ' ' +
          ((d === 1 ? 1 : -1) * w) / 80 +
          ')'
        }
      >
        <path d="M0 0Q43 1 82 -9" strokeWidth="1.2" fill="none" />
        {Array.from({ length: 13 }, (_, k) => {
          const l = 12 - k * 0.65,
            xx = 4 + k * 5.9,
            yy = -0.00138 * xx * xx
          return [-1, 1].map((s) => (
            <g
              key={s + ':' + k}
              transform={'translate(' + xx + ' ' + yy + ') scale(' + l / 13 + ' ' + (s * l) / 13 + ')'}
            >
              <path
                d="M0 0Q1 -5 4 -7L4 -8L6 -9L6 -10L11 -13Q11 -9 9 -8L9 -7L7 -5L7 -4Q4 -1 0 0"
                fill="#536047"
                strokeWidth=".62"
              />
              <path d="M1 -1L9 -11M3 -4L4 -7M5 -5L8 -7" stroke="#f9f6e9" strokeWidth=".48" />
            </g>
          ))
        })}
      </g>
    ))
  }
  return (
    <svg className="fern" viewBox="-50 -4 260 356" stroke="#394934" aria-label="Illustration of a woodland fern">
      <path d="M58 348Q53 320 53 285Q53 144 161 2" fill="none" strokeWidth="2.4" />
      {Array.from({ length: 22 }, (_, i) => (
        <g key={i}>{leaf(i)}</g>
      ))}
    </svg>
  )
}
function Plate() {
  const [step, pick] = useState(0)
  return (
    <figure className={'plate phase' + step}>
      <div className="sheet under" />
      <div className="sheet botany">
        <div className="spec">
          WOODLAND SURVEY <span>PL. IV</span>
        </div>
        <Fern />
        <em>Woodland ferns</em>
        <div className="lines" />
        <div className="lines mid" />
      </div>
      <div className="slip">
        <div className="spec">
          FIELD NOTES <span>P. 14</span>
        </div>
        <p>
          “<mark>Eight of the ten plots</mark> under tree cover contained ferns.”
        </p>
      </div>
      <div className="sheet claim">
        <div className="spec">§ 2.1 &nbsp; FINDINGS</div>
        <p>
          Ferns appeared in most of the shaded plots.<sup>1</sup>
        </p>
        <div className="lines" />
        <div className="lines mid" />
        <div className="foot">
          <sup>1</sup> Woodland Survey, p. 14
        </div>
      </div>
      <svg className="stitch" viewBox="0 0 600 540" fill="none">
        <path
          d="M 318 157 C 510 130 564 230 516 288 C 488 323 450 286 497 265 C 558 238 590 344 546 378"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <circle cx="318" cy="157" r="5" fill="currentColor" />
        <circle cx="546" cy="378" r="5" fill="currentColor" />
      </svg>
      <figcaption>
        <span>FIG. 01</span>{' '}
        {['A passage and its claim', 'Highlight the source', 'Cite it in your own words'][step]}{' '}
        <button aria-label="Next illustration" onClick={() => pick((step + 1) % 3)}>
          →
        </button>
      </figcaption>
    </figure>
  )
}
type Install = Event & { prompt: () => Promise<void> }
export function Landing() {
  const [install, offer] = useState<Install>()
  useEffect(() => {
    function listen(e: Event) {
      e.preventDefault()
      offer(e as Install)
    }
    window.addEventListener('beforeinstallprompt', listen)
    return () => window.removeEventListener('beforeinstallprompt', listen)
  }, [])
  return (
    <div className="site">
      <header className="wrap site-nav">
        <a className="brand" href="/">
          <img src="/tokasi.svg" width="37" alt="" />
          Tokasi
        </a>
        <nav>
          <a href="#workspace">Workspace</a>
          <a href="#ownership">Backups</a>
          <a href="#access">Pricing</a>
          <a href="#help">FAQ</a>
        </nav>
        <a className="launch" href="/?app">
          Open Tokasi <span>→</span>
        </a>
      </header>
      <main>
        <section className="wrap hero">
          <div className="lead">
            <div className="kicker">
              <b /> RESEARCH &amp; WRITING &nbsp; / &nbsp; BETA
            </div>
            <h1>
              Every claim
              <br />
              has a <em>source.</em>
            </h1>
            <p>
              Keep papers beside your draft. Connect a passage to the sentence it supports, then follow that thread
              back whenever you need it.
            </p>
            <div className="actions">
              <a href="/?app" className="launch">
                Try Tokasi free <span>→</span>
              </a>
              <a className="text-link" href="#workspace">
                How it works ↓
              </a>
            </div>
            <small>No account needed &nbsp; · &nbsp; Saved on this device</small>
          </div>
          <Plate />
        </section>
        <section id="workspace" className="wrap section">
          <div className="kicker">01 &nbsp; / &nbsp; THE WORKSPACE</div>
          <h2>From a marked page to a manuscript.</h2>
          <div className="steps">
            {[
              [
                'Read',
                'Import a PDF or bring references from Zotero. Highlight a passage, add a note and pin it beside your draft.',
              ],
              [
                'Connect',
                'Drag a thread to a sentence. Mark whether the source supports or contradicts it. Revisit the evidence when you revise.',
              ],
              [
                'Write',
                'Reorder sections on the Spine and review your argument in one continuous draft. Export to Word or LaTeX, or print to PDF.',
              ],
            ].map(([h, p], i) => (
              <article key={h}>
                <i>0{i + 1}</i>
                <h3>{h}</h3>
                <p>{p}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="ownership">
          <div className="wrap section divided">
            <div>
              <div className="kicker">02 &nbsp; / &nbsp; YOUR LIBRARY</div>
              <h2>
                Take your work
                <br />
                with you.
              </h2>
            </div>
            <div>
              <p>
                Your projects live in this browser profile. Clearing site data, changing browsers or losing a
                device can put your work out of reach.
              </p>
              <p>
                Open <strong>Backups</strong> to download a free copy with your PDFs, notes and citations. Verify
                the file and restore it as a separate copy on another computer.
              </p>
              <a href="/?app" className="text-link">
                Open your workspace →
              </a>
            </div>
          </div>
        </section>
        <section id="access" className="wrap section">
          <div className="kicker">03 &nbsp; / &nbsp; ACCESS</div>
          <h2>Start for free.</h2>
          <div className="steps plans">
            <article>
              <div className="kicker">AVAILABLE NOW</div>
              <h3>Web beta</h3>
              <h4>Free</h4>
              <p>
                Local projects, PDF reading, manuscript export and free backup files. Keep separate copies during
                the beta.
              </p>
              <a className="launch" href="/?app">
                Open beta →
              </a>
            </article>
            <article>
              <div className="kicker">{desktop ? 'DESKTOP' : 'PROPOSED'}</div>
              <h3>Desktop</h3>
              <h4>
                £39 <small>once</small>
              </h4>
              <p>
                Desktop download with guided updates. Keep the purchased version and back up locally without a
                subscription.
              </p>
              {desktop && (
                <a className="launch" href="/?app&account">
                  Desktop account →
                </a>
              )}
            </article>
            <article>
              <div className="kicker">{cloud ? 'OPTIONAL' : 'PROPOSED'}</div>
              <h3>Cloud backup</h3>
              <h4>
                £4.99 <small>/ month</small>
              </h4>
              <p>
                20 GB for encrypted backups you upload. Keep up to 20 versions of 1 GB each. Local backups stay
                free.
              </p>
              {cloud && (
                <a className="launch" href="/?app&account">
                  Cloud account →
                </a>
              )}
            </article>
          </div>
        </section>
        <section id="help" className="wrap section divided">
          <div>
            <div className="kicker">04 &nbsp; / &nbsp; FAQ</div>
            <h2>Before you begin.</h2>
          </div>
          <div>
            <details open>
              <summary>Can I install Tokasi?</summary>
              <p>
                Open this site in Chrome or Edge and choose Install from the browser menu. In Safari on iPhone,
                choose Share → Add to Home Screen. Open online first and check that your library is present. If
                your device creates separate storage, restore a backup.
              </p>
              {install && (
                <button
                  className="launch"
                  onClick={() => {
                    void install.prompt()
                    offer(undefined)
                  }}
                >
                  Install web app
                </button>
              )}
            </details>
            <details>
              <summary>Where is my Quire project?</summary>
              <p>
                Open Tokasi using the same browser profile and website address as before. Existing projects use the
                original local database. Back up before switching devices or clearing any storage.
              </p>
            </details>
            <details>
              <summary>How do updates work?</summary>
              <p>
                Open Backups, download a copy and check for updates. A complete update can load when you reopen the
                app. Tokasi keeps two previous local recovery points as releases change. These share the same
                storage as your library.
              </p>
            </details>
            <details>
              <summary>Can I trust every citation?</summary>
              <p>
                Check source metadata and printed page numbers against the original. The reader counts PDF pages.
                Review tools flag possible gaps and leave the judgement to you.
              </p>
            </details>
            <details>
              <summary>What does Tokasi mean?</summary>
              <p>
                The name comes from the Yoruba phrase <em>tọ́ka sí</em>, meaning to point to or refer to something.
              </p>
            </details>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <span>Tokasi &nbsp; · &nbsp; A project by Felix Ayeni</span>
        <a href="https://github.com/foayenix/Quire">Source on GitHub →</a>
      </footer>
    </div>
  )
}
