import { memo, useMemo, type CSSProperties } from 'react'
import type { NodeProps } from '@xyflow/react'
import { useApp, setUI } from '../../store'
import { blockWordCount, sentenceFootnotes, spineNumbers } from '../../model/derive'
import { idNoise, mapScale, useMapMode } from '../mapMode'

/**
 * Writing block — 300–340px prose card, frame #2a. Loose variant (spineIndex
 * null): dashed border, translucent paper, muted prose, "· loose" word count.
 * Sentences render as individually addressable spans (drag-to-cite targets).
 */
export const WritingBlockNode = memo(function WritingBlockNode({ id, selected }: NodeProps) {
  const app = useApp()
  const { mapMode, zoom } = useMapMode()
  const block = useMemo(() => app.blocks.find((b) => b.id === id), [app.blocks, id])
  const footnotes = useMemo(
    () => (block ? sentenceFootnotes(app, id) : new Map<string, number[]>()),
    [app.blocks, app.stitches, id],
  )
  if (!block) return null

  if (mapMode) {
    const s = mapScale(zoom)
    const isLoose = block.spineIndex === null
    const w = isLoose ? 96 : Math.round(88 + (block.width - 280) * 0.13)
    const h = isLoose ? 50 : 52 + Math.min(block.sentences.length, 3) * 2
    const kicker = block.kicker.split(' — ')[0].slice(0, 4).toUpperCase()
    const lines = Math.min(3, Math.max(2, Math.round(block.sentences.length / 2)))
    return (
      <div className="q-fade-in" style={{ width: w * s, height: h * s }}>
        <div
          style={{
            transform: `scale(${s})`,
            transformOrigin: 'top left',
            width: w,
            height: h,
            background: isLoose ? 'var(--loose-bg)' : 'var(--paper-block)',
            border: selected
              ? '1.5px solid var(--accent)'
              : isLoose
                ? '1px dashed var(--loose-border)'
                : '1px solid rgba(42,37,30,.14)',
            borderRadius: 4,
            padding: '7px 8px',
          }}
        >
          {!isLoose && <div style={{ font: '600 8px var(--font-mono)', color: 'var(--ink-secondary)' }}>{kicker}</div>}
          {Array.from({ length: lines }).map((_, i) => (
            <div
              key={i}
              style={{
                width: `${85 - i * 8 - idNoise(id, i) * 10}%`,
                height: 2.5,
                borderRadius: 2,
                background: isLoose ? 'rgba(42,37,30,.12)' : 'rgba(42,37,30,.14)',
                marginTop: i === 0 ? (isLoose ? 6 : 5) : 3,
              }}
            />
          ))}
        </div>
      </div>
    )
  }

  const loose = block.spineIndex === null
  const aiming = app.ui.dragCite != null
  const aimTarget = app.ui.dragCite?.target
  const selectedStitch =
    app.ui.selection?.kind === 'stitch'
      ? app.stitches.find((st) => st.id === app.ui.selection!.id)
      : undefined

  const style: CSSProperties = loose
    ? {
        width: block.width,
        background: 'var(--loose-bg)',
        border: selected ? 'var(--selection-border)' : '1px dashed var(--loose-border)',
        borderRadius: 8,
        padding: '14px 18px 11px',
        boxShadow: selected ? 'var(--selection-glow)' : 'none',
      }
    : {
        width: block.width,
        background: 'var(--paper-block)',
        border: selected ? 'var(--selection-border)' : '1px solid var(--border)',
        borderRadius: 8,
        padding: '14px 18px 11px',
        boxShadow: selected ? 'var(--selection-glow)' : 'var(--shadow-resting)',
      }

  const badgeNumber = app.ui.panel === 'spine' ? spineNumbers(app).get(id) : undefined
  const reviewFlag =
    app.ui.panel === 'review'
      ? app.ui.findings.find((f) => !f.dismissed && f.objectKind === 'block' && f.objectId === id && f.pillLabel)
      : undefined

  if (reviewFlag) {
    style.border = '1.5px dashed rgba(var(--accent-rgb),.55)'
    style.boxShadow = '0 0 0 3px rgba(var(--accent-rgb),.07)'
  }

  if (app.ui.editingBlockId === id) {
    // the BlockEditor overlay stands in for the node while editing
    style.opacity = 0
  }

  return (
    <div
      data-block-id={id}
      style={block.page ? {...style,overflowWrap:'anywhere'} : style}
      onDoubleClick={(e) => {
        e.stopPropagation()
        setUI({ editingBlockId: id, selection: null })
      }}
    >
      {reviewFlag && (
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: -13,
            font: '500 10px var(--font-sans)',
            color: 'var(--accent)',
            background: 'var(--paper)',
            border: '1px solid rgba(var(--accent-rgb),.35)',
            borderRadius: 99,
            padding: '2px 8px',
            whiteSpace: 'nowrap',
          }}
        >
          {reviewFlag.pillLabel}
        </div>
      )}
      {badgeNumber !== undefined && (
        <div
          style={{
            position: 'absolute',
            top: -10,
            left: -10,
            width: 22,
            height: 22,
            borderRadius: 99,
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: '600 11px var(--font-mono)',
            boxShadow: '0 1px 3px rgba(89,33,30,.3)',
          }}
        >
          {badgeNumber}
        </div>
      )}
      <div
        style={{
          font: '600 11.5px var(--font-sans)',
          letterSpacing: '.09em',
          textTransform: 'uppercase',
          color: 'var(--ink-secondary)',
        }}
      >
        {block.kicker}
      </div>
      <div
        style={{
          font: '400 15px/1.55 var(--font-serif)',
          color: loose ? 'var(--ink-secondary)' : 'var(--ink-prose)',
          marginTop: 8,
          textWrap: 'pretty',
        }}
      >
        {block.sentences.map((s) => {
          const fns = footnotes.get(s.id)
          const isAim = aimTarget?.blockId === id && aimTarget?.sentenceId === s.id
          const isStitchSelected =
            selectedStitch?.blockId === id && selectedStitch?.sentenceId === s.id
          return (
            <span key={s.id}>
              <span
                data-sentence-id={s.id}
                data-block-id={id}
                className={aiming ? 'q-sentence q-sentence-aiming' : 'q-sentence'}
                style={{
                  ...(fns ? { borderBottom: '1px solid rgba(var(--accent-rgb),.45)' } : undefined),
                  ...(isStitchSelected
                    ? {
                        background: 'rgba(var(--accent-rgb),.08)',
                        borderBottom: '1.5px solid var(--accent)',
                      }
                    : undefined),
                  ...(isAim ? aimStyle : undefined),
                }}
              >
                {s.text}
              </span>
              {fns?.map((n) => (
                <sup key={n} style={{ font: '500 11px var(--font-sans)', color: 'var(--accent)' }}>
                  &nbsp;{n}
                </sup>
              ))}
            </span>
          )
        })}
      </div>
      <div
        style={{
          font: '400 12.5px var(--font-sans)',
          color: 'var(--ink-secondary)',
          textAlign: 'right',
          marginTop: 8,
        }}
      >
        {blockWordCount(block)} {blockWordCount(block)===1?'word':'words'}{loose ? ' · loose' : ''}
      </div>
    </div>
  )
})

/** Hovered-sentence treatment during a thread drag — frame #2c "aim". */
const aimStyle: CSSProperties = {
  borderBottom: '1.5px solid rgba(var(--accent-rgb),.55)',
  background: 'rgba(var(--accent-rgb),.07)',
}
