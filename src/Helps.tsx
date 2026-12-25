import { MicIcon, SearchIcon } from './components/glyphs'
import './styles/helps.css'

/** What Tokasi does beside the writer, told with the same woodland survey as the rest of the page. */
export function Helps() {
  return (
    <section id="helps" className="wrap section helps" aria-labelledby="helps-title">
      <div className="kicker">While you write</div>
      <h2 id="helps-title">You do the writing. Tokasi helps you find what you missed.</h2>
      <div className="steps">
        <article>
          <div className="scene spoken" aria-hidden="true">
            <div className="scrap">
              <div className="spec">
                <span>
                  <MicIcon size={13} /> Voice note
                </span>
                <span>0:09</span>
              </div>
              <svg viewBox="0 0 240 34" className="wave">
                {[6, 12, 22, 30, 16, 9, 20, 32, 25, 13, 7, 15, 28, 21, 10, 5, 13, 24, 31, 18, 11, 19, 27, 14, 7, 11, 17, 8, 5, 4].map(
                  (h, i) => (
                    <path key={i} d={`M${4 + i * 8} ${17 - h / 2}v${h}`} />
                  ),
                )}
              </svg>
            </div>
            <div className="scrap words">
              <p>“Maybe it’s the damp, not the shade.”</p>
            </div>
          </div>
          <h3>Say it out loud</h3>
          <p>
            Record a thought beside the passage that sparked it. Tokasi turns it into words on your device. You check
            them and shape them into your draft.
          </p>
        </article>
        <article>
          <div className="scene linked" aria-hidden="true">
            <svg viewBox="0 0 360 270" preserveAspectRatio="none">
              <path d="M62 113C28 142 34 196 84 198" />
            </svg>
            <div className="scrap">
              <div className="spec">You wrote</div>
              <p>Ferns need shade to grow.</p>
            </div>
            <div className="scrap found">
              <div className="spec">
                <span>Field notes</span>
                <span>p. 15</span>
              </div>
              <p>“In the clearing, ferns grew in just two of the ten plots.”</p>
            </div>
          </div>
          <h3>Find links you missed</h3>
          <p>
            Tokasi looks through your own PDFs for passages close to your sentence. Read each one in its paper, then
            decide whether it supports you, contradicts you or is background.
          </p>
        </article>
        <article>
          <div className="scene beyond" aria-hidden="true">
            <div className="scrap">
              <div className="spec">
                <span>
                  <SearchIcon size={12} /> Words to send
                </span>
              </div>
              <p>Ferns need shade to grow.</p>
            </div>
            <div className="scrap paper">
              <p>Soil moisture and fern cover</p>
              <div className="lines" />
              <div className="lines mid" />
              <div className="status">Not read yet</div>
            </div>
          </div>
          <h3>Find papers you don’t have</h3>
          <p>
            Look up one sentence in OpenAlex, a free public index of research. Save what looks useful to read.
            Nothing is cited until you link it yourself.
          </p>
        </article>
      </div>
      <dl>
        <div>
          <dt>What leaves your device</dt>
          <dd>
            When you search for papers, the words you choose go to OpenAlex, which keeps them with your internet
            address for three months. You see them before they go. Voice and link suggestions work on your device
            after a one-time download.
          </dd>
        </div>
        <div>
          <dt>What to expect</dt>
          <dd>
            Some suggestions will be wrong, and no search finds everything. You can read scanned pages in Tokasi, but
            it can’t search their words yet.
          </dd>
        </div>
      </dl>
    </section>
  )
}
