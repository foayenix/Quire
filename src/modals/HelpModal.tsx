import { useEffect, useState, type ReactNode } from 'react'
import { setUI } from '../store'
import { StitchGlyph } from '../components/glyphs'

/**
 * Help — a small handbook inside the app. Same left-nav modal shell as
 * Settings; each pane is a short, plain-language walkthrough of one part
 * of Tokasi. Opened with the ? button or ⌘/ from anywhere.
 */

type Pane =
  | 'First steps'
  | 'Sources & reading'
  | 'Voice notes'
  | 'Threads & footnotes'
  | 'Writing blocks'
  | 'The Spine & export'
  | 'Review'
  | 'Library & theses'
  | 'Keyboard shortcuts'

const PANES: Pane[] = [
  'First steps',
  'Sources & reading',
  'Voice notes',
  'Threads & footnotes',
  'Writing blocks',
  'The Spine & export',
  'Review',
  'Library & theses',
  'Keyboard shortcuts',
]

function H({ children }: { children: ReactNode }) {
  return <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>{children}</div>
}

function P({ children }: { children: ReactNode }) {
  return (
    <div style={{ font: '400 12.5px/1.7 var(--font-sans)', color: 'var(--ink-secondary)', maxWidth: 560 }}>
      {children}
    </div>
  )
}

function Sub({ children }: { children: ReactNode }) {
  return (
    <div style={{ font: '600 10.5px var(--font-sans)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-tertiary)', marginTop: 10 }}>
      {children}
    </div>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        font: '500 11px var(--font-mono)',
        color: 'var(--ink)',
        background: 'var(--field)',
        border: '1px solid var(--border)',
        borderBottomWidth: 2,
        borderRadius: 5,
        padding: '2px 7px',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}

function ShortcutRow({ keys, does }: { keys: string[]; does: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '7px 0', borderBottom: '1px solid var(--border-hairline)' }}>
      <span style={{ width: 150, display: 'flex', gap: 5, flex: 'none' }}>
        {keys.map((k) => (
          <Kbd key={k}>{k}</Kbd>
        ))}
      </span>
      <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>{does}</span>
    </div>
  )
}

export function HelpModal() {
  const [pane, setPane] = useState<Pane>('First steps')
  const close = () => setUI({ overlay: null })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <>
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', zIndex: 60 }} />
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 920,
          height: 640,
          maxHeight: 'calc(100% - 60px)',
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.15)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-modal)',
          display: 'flex',
          overflow: 'hidden',
          zIndex: 61,
        }}
      >
        {/* left nav */}
        <div
          style={{
            flex: 'none',
            width: 210,
            background: 'var(--field)',
            borderRight: '1px solid var(--border-hairline)',
            padding: '24px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ font: '500 17px var(--font-serif)', color: 'var(--ink)', padding: '0 10px 14px' }}>Help</div>
          {PANES.map((p) => (
            <button
              key={p}
              onClick={() => setPane(p)}
              style={{
                padding: '8px 12px',
                borderRadius: 7,
                background: pane === p ? 'var(--paper)' : 'transparent',
                border: pane === p ? '1px solid rgba(42,37,30,.1)' : '1px solid transparent',
                font: `${pane === p ? 500 : 400} 12.5px var(--font-sans)`,
                color: pane === p ? 'var(--ink)' : 'var(--ink-secondary)',
                textAlign: 'left',
              }}
            >
              {p}
            </button>
          ))}
          <div style={{ marginTop: 'auto', padding: '0 12px', font: '400 10.5px/1.6 var(--font-sans)', color: 'var(--ink-faint)' }}>
            Use Backups to download your library and restore copies on a new device.
          </div>
        </div>

        {/* pane */}
        <div style={{ flex: 1, padding: '28px 34px', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
          {pane === 'First steps' && (
            <>
              <H>What Tokasi is</H>
              <P>
                Tokasi gives you a canvas that holds your
                reading on the left and your writing on the right — and the threads you stitch between them.
                Footnotes, bibliography, and chapter order all fall out of those threads; you never manage them by
                hand.
              </P>
              <Sub>Coming back to a project</Sub>
              <P>Choose <em>Continue</em> on the canvas or <em>Plan</em> in Manuscript. Leave a next step, return to your last section or reopen a PDF on the last page you read. Your next step stays in your project and its backups.</P>
              <P>Choose <em>Write from passage</em> on a highlight to keep it beside a new section. Write in your own words, then choose <em>Cite</em> and select the sentence it supports.</P>
              <Sub>The canvas</Sub>
              <P>
                The dotted field is your desk. Drag anything anywhere; scroll or pinch to zoom. Zoom far out and the
                canvas becomes a map of your chapters — double-click a region to dive back in.
              </P>
              <Sub>Getting something on the table</Sub>
              <P>
                Drop a PDF anywhere on the canvas, or use <em>Import source</em> in the toolbar. Tokasi reads the
                front matter and asks you to confirm the details. To start writing instead, choose{' '}
                <em>Add block</em> and just type.
              </P>
              <Sub>The one gesture worth learning</Sub>
              <P>
                With the <em>Thread</em> tool in hand, drag from a source card and let go on a sentence you wrote.
                That stitch <StitchGlyph size={11} color="var(--accent)" /> becomes a footnote by itself. Everything
                else in Tokasi is furniture around this one move.
              </P>
            </>
          )}

          {pane === 'Sources & reading' && (
            <>
              <H>Sources &amp; reading</H>
              <P>
                Every paper or book you bring in becomes a source card — a small folded-paper rectangle on the
                canvas. Its yellow ticks count your highlights; an oxblood number counts the places you've cited it.
              </P>
              <Sub>Opening the Reader</Sub>
              <P>
                Double-click a source card to read it. The Reader keeps a contents rail on the left, the page in the
                middle, and every highlight you've made on the right. The back chevron returns you to the canvas
                exactly where you left it.
              </P>
              <Sub>Highlights &amp; notes</Sub>
              <P>
                Select any passage in the Reader and choose <em>Highlight</em>, <em>Note</em>, or <em>Thread</em>.
                Highlights collect in the right-hand rail, where each chip shows whether it's been stitched into
                your writing yet. A highlight can also be placed on the canvas as a small yellow quote card — useful
                when a line needs to sit in view while you write.
              </P>
            </>
          )}

          {pane === 'Threads & footnotes' && (
            <>
              <H>Threads &amp; footnotes</H>
              <P>
                A thread ties a specific source — or a specific highlight — to a specific sentence of yours. Tokasi
                calls one tied thread a stitch. The footnote number appears in your prose the moment the stitch
                lands, and renumbers itself if the order of your writing changes.
              </P>
              <Sub>Making one</Sub>
              <P>
                Pick up the <em>Thread</em> tool from the toolbar, drag from the edge of a source card (or a quote
                card), and release on a sentence in one of your blocks. A small picker asks what kind of thread it
                is: <em>cites</em>, <em>supports</em>, or <em>contradicts</em> — press <Kbd>⇥</Kbd> to cycle,{' '}
                <Kbd>↵</Kbd> to confirm.
              </P>
              <Sub>From the keyboard</Sub>
              <P>
                While writing in a block, type <Kbd>@</Kbd> to summon your library at the caret. Choose a work and
                the stitch is made to the sentence you're in — same thread, no dragging.
              </P>
              <Sub>Finding links you missed</Sub>
              <P>
                Open <em>Review</em> and choose <em>Look through my papers</em>, or choose <em>Find passages</em>{' '}
                beside a sentence in the Manuscript or under a voice note. Tokasi shows passages from your own PDFs
                that are about the same thing, hanging by a dotted thread. Read one in its paper, then say whether it
                supports your sentence, contradicts it or is background. Only then does the thread become real.
                Select fewer words first to link just those.
              </P>
              <P>
                Expect some misses: a suggestion is about your subject, not proof of your point, and papers that
                disagree with you turn up too. The matching model is a one-time download of about 40 MB from Hugging
                Face. After that everything happens on this device, even offline. Scanned pages without selectable
                text cannot be searched, and it works best in English.
              </P>
              <Sub>Finding papers you don’t have</Sub>
              <P>
                Choose <em>Find papers I don’t have</em> in Review, beside a sentence in the Manuscript or under a
                voice note. Tokasi shows you the words it will send, and you can change them first. They go to
                OpenAlex, a free public index of research, which keeps searches with your internet address for three
                months. Only those words are sent, and only when you press the button.
              </P>
              <P>
                The results are about your subject, and some may disagree with you. <em>Save to read</em> puts a
                paper in your library as not read yet. It is not cited until you read it and link it yourself. Tokasi
                does not download papers: get the PDF, then import it and it joins the paper you saved. No search
                finds everything, so check the details of a reference before you cite it.
              </P>
              <Sub>Tending them</Sub>
              <P>
                Click any thread to inspect it: see the quoted passage, change its type, jump to the highlight in
                the Reader, or <em>unpick</em> it. Unpicking removes the footnote and renumbers the rest — nothing
                to clean up.
              </P>
            </>
          )}

          {pane === 'Writing blocks' && (
            <>
              <H>Writing blocks</H>
              <P>
                A block is a passage of your manuscript living on the canvas — a few paragraphs with a small label
                (its kicker, like "3.2 — Situated knowledge"). Click into a block to write; press <Kbd>esc</Kbd>{' '}
                when you're done and any new threads settle in.
              </P>
              <Sub>Loose vs. bound</Sub>
              <P>
                New blocks join the Spine automatically. Choose Move to loose notes to exclude one.
                Loose blocks are for drafts and asides; they still take threads, and their footnotes join the
                sequence once the block is bound.
              </P>
              <Sub>Regions</Sub>
              <P>
                The faint uppercase labels on the canvas are regions — chapters, roughly. They're just labels; drag
                cards near one and the canvas treats them as belonging together. Zoomed out, regions become the map.
              </P>
            </>
          )}

          {pane === 'The Spine & export' && (
            <>
              <H>The Spine &amp; export</H>
              <P>
                The Spine (the tab on the right edge) is your manuscript's running order. Every bound block appears
                as a row. Drag rows or use the arrows to reorder sections without moving anything on the canvas. Footnotes renumber
                live as you do.
              </P>
              <Sub>Reserved slots</Sub>
              <P>
                A dashed row with a dot is a reserved slot — a numbered place you've promised to write. It keeps the
                order honest while the writing catches up.
              </P>
              <Sub>Export</Sub>
              <P>
                From the Spine, <em>Export</em> assembles the whole manuscript — prose in Spine order, footnotes,
                and bibliography — as .docx, LaTeX or a printed PDF. The citation style (Chicago, APA, MLA) is chosen in Settings,
                and changing it re-lays every footnote for you.
              </P>
            </>
          )}

          {pane === 'Voice notes' && (
            <>
              <H>Voice notes</H>
              <P>
                Say what you think while you read. In the Reader, highlight a passage and choose{' '}
                <em>Talk about this passage</em>. Turn pages while you talk, then choose <em>Stop &amp; save</em>.
                For a thought about nothing in particular, choose <em>Voice</em> on the canvas. It lands there as a
                card you can move.
              </P>
              <Sub>Turning speech into text</Sub>
              <P>
                Open Voice, pick the language you speak and choose <em>Download and transcribe</em>. The speech
                model comes from Hugging Face once, then works offline on this device. It is free, and your
                recordings are not sent anywhere. The more accurate model is a larger download and takes longer.
              </P>
              <P>
                Expect mistakes, especially in names, technical terms and quick speech. Listen again and correct the
                words. The original transcript stays with the note, so you can always go back to it.
              </P>
              <Sub>From a thought to a draft</Sub>
              <P>
                <em>Start a section with these words</em> opens a section with exactly what you said. If the note is
                about a passage, choose <em>Cite</em> to link it. The section keeps a link back to your recording.
              </P>
              <Sub>Recordings you already have</Sub>
              <P>
                Choose <em>Upload a recording</em> for M4A, MP3 or WAV files up to 30 minutes long. Backups include
                your recordings. Deleting a voice note erases its recording from this library, but not from backups
                you have already downloaded.
              </P>
            </>
          )}

          {pane === 'Review' && (
            <>
              <H>Review</H>
              <P>
                Review highlights passages without a
                thread behind them, blocks with no sources at all, arguments leaning too hard on one voice, and
                reading you've highlighted but never used.
              </P>
              <Sub>Working through it</Sub>
              <P>
                Open a prompt to check the passage or source. Select a block before running Review to focus on one section. Dismissals stay with your project while the prompt is unchanged.
              </P>
              <Sub>Local checks</Sub>
              <P>Review checks links between your text and sources. You decide whether the evidence supports your claim. If you enable Ollama in Settings, a local model can rephrase prompts and help search your Library.</P>
            </>
          )}

          {pane === 'Library & theses' && (
            <>
              <H>Library &amp; theses</H>
              <P>
                The Library (top right of the canvas) is your reading ledger — every source, its highlights,
                stitches, and when you last opened it. Search titles, authors, years, DOIs, citation keys, notes or highlights. Open a result to read the matching passage. Choose <em>Edit</em> to correct source details across your project.
              </P>
              <Sub>More than one thesis</Sub>
              <P>
                Each thesis is its own canvas with its own sources and spine. <em>New thesis</em> starts a fresh
                one; the <em>Theses</em> list in the left rail shows the whole shelf — the filled dot marks the one
                that's open, and clicking another switches to it. Everything saves as you go, so switching loses
                nothing.
              </P>
              <Sub>Naming one</Sub>
              <P>
                Click the title in the canvas top bar and type. Until then it stays "Untitled thesis," which is an
                honest name for most of them.
              </P>
              <Sub>Removing one</Sub>
              <P>
                In the Theses list, hover a thesis and choose ×. You'll be asked once to confirm — removal takes its
                canvas, sources, and stitches with it, and it can't be undone.
              </P>
            </>
          )}

          {pane === 'Keyboard shortcuts' && (
            <>
              <H>Keyboard shortcuts</H>
              <div style={{ maxWidth: 560 }}>
                <ShortcutRow keys={['⌘', 'K']} does="Search everything — blocks, highlights, sources" />
                <ShortcutRow keys={['⌘', ',']} does="Settings" />
                <ShortcutRow keys={['⌘', '/']} does="This help" />
                <ShortcutRow keys={['@']} does="While writing in a block: cite a work at the caret" />
                <ShortcutRow keys={['⇥']} does="In the thread picker: cycle cites / supports / contradicts" />
                <ShortcutRow keys={['↵']} does="In the thread picker: confirm the stitch" />
                <ShortcutRow keys={['esc']} does="Close whatever is open — editor, panel, popover, modal" />
              </div>
              <P>
                The sun/moon in the top bar switches the canvas and Reader into the candlelit study for late work.
              </P>
            </>
          )}
        </div>
      </div>
    </>
  )
}
