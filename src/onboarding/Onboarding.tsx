import { useEffect, useRef } from 'react'
import { ViewportPortal } from '@xyflow/react'
import { useApp, setState, setUI, getState } from '../store'
import { sampleState } from '../model/sample'
import { footnoteNumbers } from '../model/derive'
import { LogoMarkSmall, StitchGlyph } from '../components/glyphs'

/**
 * First-run tour — frame #4a. Three steps; it teaches nothing but the stitch.
 */

function finishTour() {
  const s = getState()
  setState({ thesis: { ...s.thesis, onboarded: true } })
  setUI({ onboardingStep: null, activeTool: null })
}

/** Step 1 — welcome modal over the dimmed empty canvas (screen-fixed). */
export function OnboardingWelcome() {
  const app = useApp()
  if (app.ui.onboardingStep !== 1) return null

  const trySample = () => {
    const seeded = sampleState()
    setState({
      thesis: { ...seeded.thesis, id:app.thesis.id, onboarded:true },
      sources: seeded.sources,
      highlights: seeded.highlights,
      blocks: seeded.blocks,
      stitches: seeded.stitches,
      regions: seeded.regions,
      quoteCards: seeded.quoteCards,
    })
    // the gesture needs the Thread tool in hand
    setUI(innerWidth<1000?{onboardingStep:null,activeTool:null,overlay:'desk'}:{ onboardingStep: 2, activeTool: 'thread' })
  }

  const beginEmpty = () => {
    finishTour()
    if(matchMedia('(max-width:720px)').matches)setUI({overlay:'desk'})
  }

  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(42,37,30,.14)', zIndex: 70 }} />
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 'min(94vw,380px)',maxHeight:'92dvh',overflow:'auto',
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.15)',
          borderRadius: 12,
          padding: '26px 20px',
          boxShadow: '0 14px 40px rgba(42,37,30,.22)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          zIndex: 71,
        }}
      >
        <LogoMarkSmall size={40} />
        <div style={{ font: '500 21px/1.35 var(--font-serif)', color: 'var(--ink)', marginTop: 14 }}>
          {innerWidth<=720?'Your manuscript, close at hand.':<>Reading on the left,<br/>writing on the right.</>}
        </div>
        <div style={{ font: '400 15px/1.6 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 10 }}>
          Link a sentence to its source. Try a sample or start your own project. Your work stays on this device. Download regular backups.
        </div>
        <div style={{ display:'flex',gap:8,marginTop:20,flexWrap:'wrap',justifyContent:'center' }}>
          <button
            onClick={trySample}
            style={{
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              borderRadius: 8,
              padding: '10px 12px',minHeight:44,
              font: '500 15px var(--font-sans)',
              border: 'none',
              boxShadow: 'var(--accent-btn-shadow)',
            }}
          >
            Try a sample thesis
          </button>
          <button
            onClick={beginEmpty}
            style={{
              background: 'transparent',
              color: 'var(--ink)',
              border: '1px solid rgba(42,37,30,.25)',
              borderRadius: 8,
              padding: '10px 12px',minHeight:44,
              font: '400 15px var(--font-sans)',
            }}
          >
            Begin empty
          </button>
          <button className="tk-link" onClick={()=>setUI({overlay:'unpick'})}>Unpick a paper</button>
        </div>
        <button className="tk-link" style={{marginTop:16}} onClick={()=>{finishTour();setUI({overlay:'vault'})}}>Restore a backup</button>
        <div style={{ display: 'flex', gap: 6, marginTop: 18 }}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: 99,
                background: i === 0 ? 'var(--accent)' : 'rgba(42,37,30,.18)',
              }}
            />
          ))}
        </div>
      </div>
    </>
  )
}

/** Steps 2 & 3 — coach mark anchored to a sample card, then the payoff toast. */
export function OnboardingCoach() {
  const app = useApp()
  const step = app.ui.onboardingStep
  const baselineStitches = useRef<number | null>(null)

  // watch for the stitch being made during step 2
  useEffect(() => {
    if (step !== 2) {
      baselineStitches.current = null
      return
    }
    if (baselineStitches.current === null) baselineStitches.current = app.stitches.length
    if (app.stitches.length > (baselineStitches.current ?? 0)) {
      setUI({ onboardingStep: 3 })
    }
  }, [step, app.stitches.length])

  // step 3 payoff dismisses itself
  useEffect(() => {
    if (step !== 3) return
    const t = setTimeout(finishTour, 7000)
    return () => clearTimeout(t)
  }, [step])

  if (step !== 2 && step !== 3) return null

  const card = app.sources.find((s) => s.id === 'src-haraway') ?? app.sources[0]
  if (!card) return null

  return (
    <>
      {step === 2 && (
        <ViewportPortal>
          <div
            className="q-fade-in"
            style={{
              position: 'absolute',
              left: card.position.x - 30,
              top: card.position.y + 118,
              width: 290,
              background: '#2A251E',
              borderRadius: 10,
              padding: '14px 17px',
              boxShadow: '0 8px 24px rgba(42,37,30,.3)',
              zIndex: 940,
              pointerEvents: 'all',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: -6,
                left: 56,
                width: 12,
                height: 12,
                background: '#2A251E',
                transform: 'rotate(45deg)',
              }}
            />
            <div
              style={{
                font: '600 10px var(--font-sans)',
                letterSpacing: '.14em',
                textTransform: 'uppercase',
                color: 'rgba(246,239,226,.5)',
              }}
            >
              2 of 3
            </div>
            <div style={{ font: '400 15px/1.6 var(--font-sans)', color: '#F6EFE2', marginTop: 5 }}>
              This card is a source — a paper we've read for you. Drag from its edge to the block and let go on a
              sentence.
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 12,
              }}
            >
              <button
                onClick={finishTour}
                style={{
                  font: '400 11px var(--font-sans)',
                  color: 'rgba(246,239,226,.45)',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                }}
              >
                Skip tour
              </button>
              <button
                onClick={() => setUI({ onboardingStep: 3 })}
                style={{
                  font: '500 11.5px var(--font-sans)',
                  color: '#F6EFE2',
                  border: '1px solid rgba(246,239,226,.3)',
                  borderRadius: 6,
                  padding: '5px 12px',
                  background: 'transparent',
                }}
              >
                Next
              </button>
            </div>
          </div>
        </ViewportPortal>
      )}
    </>
  )
}

/** Step 3 toast — screen-fixed, rendered beside the toolbar. */
export function OnboardingPayoff() {
  const app = useApp()
  if (app.ui.onboardingStep !== 3) return null
  const latest = [...app.stitches].sort((a, b) => b.createdAt - a.createdAt)[0]
  const n = (latest && footnoteNumbers(app).get(latest.id)) ?? 1
  return (
    <div
      className="q-fade-in"
      onClick={finishTour}
      style={{
        position: 'absolute',
        bottom: 84,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        background: 'var(--paper)',
        border: '1px solid rgba(42,37,30,.15)',
        borderRadius: 99,
        padding: '8px 18px',
        boxShadow: '0 4px 14px rgba(42,37,30,.14)',
        zIndex: 72,
        cursor: 'pointer',
      }}
    >
      <StitchGlyph size={13} color="var(--accent)" />
      <span style={{ font: '400 12px var(--font-sans)', color: 'var(--ink)' }}>
        The thread holds. Footnote {n} wrote itself — check the Spine.
      </span>
    </div>
  )
}
