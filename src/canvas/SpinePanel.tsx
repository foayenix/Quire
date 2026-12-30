import { useMemo, useState } from 'react'
import { useApp, setState, setUI, getState } from '../store'
import type { CitationStyle } from '../model/types'
import {
  footnoteNumbers,spineBlocks,blockWordCount,
  citedSources,
  spineRows,
  totalWords,
  type SpineRow,
} from '../model/derive'
import { SpineGlyph, StitchGlyph, ChevronDownIcon, DragHandleIcon } from '../components/glyphs'
import { CITATION_STYLES } from '../export/cite'


/** The Spine — right panel, reading order over the canvas. Frame #3c. */
export function SpinePanel() {
  const app = useApp()
  const rows = useMemo(() => spineRows(app), [app.blocks, app.regions])
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const stitchTotal = footnoteNumbers(app).size
  const included=spineBlocks(app).filter(b=>!b.reserved)
  const move=(index:number,delta:number)=>{
    const a=included[index],b=included[index+delta]
    if(!a||!b)return
    setState(s=>({blocks:s.blocks.map(x=>x.id===a.id?{...x,spineIndex:b.spineIndex}:x.id===b.id?{...x,spineIndex:a.spineIndex}:x)}))
  }
  const worksCited = useMemo(() => citedSources(app).length, [app.stitches, app.blocks, app.sources])

  const onDrop = () => {
    if (dragIdx === null || overIdx === null || dragIdx === overIdx) {
      setDragIdx(null)
      setOverIdx(null)
      return
    }
    const order = [...rows]
    const [moved] = order.splice(dragIdx, 1)
    order.splice(overIdx, 0, moved)
    // Reassign spine positions in the new order. The dragged block attaches
    // to the spine if it was loose; other loose blocks stay loose. Canvas
    // positions never change — only the thread through them does.
    const s = getState()
    const seq = new Map<string, number>()
    let i = 0
    for (const r of order) {
      if (!r.loose || r.block.id === moved.block.id) seq.set(r.block.id, i++)
    }
    setState({
      blocks: s.blocks.map((b) => (seq.has(b.id) ? { ...b, spineIndex: seq.get(b.id)! } : b)),
    })
    setDragIdx(null)
    setOverIdx(null)
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 'min(460px,100vw)',
        background: 'var(--paper)',
        borderLeft: '1px solid var(--border)',
        boxShadow: 'var(--shadow-panel)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 30,
      }}
    >
      <div style={{ padding: '22px 26px 16px', borderBottom: '1px solid var(--border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <SpineGlyph size={15} color="var(--ink-secondary)" />
          <span style={{ font: '500 17px var(--font-serif)', color: 'var(--ink)' }}>Spine</span>
          <button
            onClick={() => setUI({ panel: null })}
            style={{
              marginLeft: 'auto',
              font: '400 12px var(--font-sans)',
              color: 'var(--ink-secondary)',
              background: 'none',
              border: 'none',
              padding: 0,
            }}
          >
            Close ✕
          </button>
        </div>
        <div style={{ font: '400 12px/1.55 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 6 }}>
          Drag or use the arrows to change the manuscript order. Cards stay in place on your canvas.
        </div>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        {rows.map((row, i) => (
          <div key={row.block.id}>
            {row.groupLabel && (
              <div
                style={{
                  font: '600 12.5px var(--font-sans)',
                  letterSpacing: '.16em',
                  textTransform: 'uppercase',
                  color: 'var(--ink-secondary)',
                  padding: '10px 2px 4px',
                }}
              >
                {row.groupLabel}
              </div>
            )}
            <div className="order-controls">
            {!row.loose&&!row.block.reserved&&included.length>1&&[-1,1].map(delta=>{
              const i=included.findIndex(b=>b.id===row.block.id)
              return <button key={delta} className="tk-btn" aria-label={'Move '+row.block.kicker+(delta<0?' up':' down')} disabled={!included[i+delta]} onClick={()=>move(i,delta)}>{delta<0?'↑':'↓'}</button>
            })}
            {!row.block.reserved&&<button className="tk-link" onClick={()=>setState(a=>({blocks:a.blocks.map(b=>b.id===row.block.id?{...b,spineIndex:row.loose?1+Math.max(-1,...a.blocks.map(x=>x.spineIndex??-1)):null}:b)}))}>{row.loose?'Include in manuscript':'Move to loose notes'}</button>}
            </div>
            <SpineRowView
              row={row}
              selected={app.ui.selection?.kind === 'block' && app.ui.selection.id === row.block.id}
              dropTarget={overIdx === i && dragIdx !== null && dragIdx !== i}
              onDragStart={() => setDragIdx(i)}
              onDragOverRow={() => setOverIdx(i)}
              onClick={() => {
                if (row.block.reserved) return
                setUI({ selection: { kind: 'block', id: row.block.id }, focusObjectId: row.block.id })
              }}
            />
          </div>
        ))}
      </div>

      <div
        style={{
          padding: '16px 26px 20px',
          borderTop: '1px solid var(--border-hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ font: '400 12.5px var(--font-sans)', color: 'var(--ink-secondary)' }}>
          {totalWords(app)} words · {stitchTotal} stitches · {worksCited} works cited
        </span>
        <button
          onClick={() => setExportOpen((o) => !o)}
          style={{
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            borderRadius: 8,
            padding: '9px 18px',
            font: '500 13px var(--font-sans)',
            border: 'none',
            boxShadow: 'var(--accent-btn-shadow)',
          }}
        >
          Export…
        </button>
      </div>

      {exportOpen && <ExportPopover worksCited={worksCited} onClose={() => setExportOpen(false)} />}
    </div>
  )
}

function SpineRowView({
  row,
  selected,
  dropTarget,
  onDragStart,
  onDragOverRow,
  onClick,
}: {
  row: SpineRow
  selected: boolean
  dropTarget: boolean
  onDragStart: () => void
  onDragOverRow: () => void
  onClick: () => void
}) {
  const { block, number, loose } = row
  const reserved = !!block.reserved
  const stitchCount = getState().stitches.filter((st) => st.blockId === block.id).length

  const border = selected
    ? '1.5px solid var(--accent)'
    : reserved
      ? '1px dashed rgba(42,37,30,.2)'
      : loose
        ? '1px dashed var(--loose-border)'
        : '1px solid rgba(42,37,30,.1)'

  return (
    <div
      draggable={!reserved}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        e.preventDefault()
        onDragOverRow()
      }}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: reserved ? '9px 12px' : '10px 12px',
        border,
        borderRadius: 8,
        background: reserved ? 'transparent' : loose ? 'var(--loose-bg)' : 'var(--paper-block)',
        boxShadow: selected ? '0 0 0 3px rgba(var(--accent-rgb),.1)' : dropTarget ? '0 -2px 0 0 var(--accent)' : 'none',
        cursor: reserved ? 'default' : 'grab',
      }}
    >
      {reserved ? (
        <span style={{ width: 8 }} />
      ) : (
        <DragHandleIcon size={13} color={selected ? 'var(--ink-secondary)' : 'var(--ink-faintest)'} />
      )}
      <span
        style={{
          font: '600 12.5px var(--font-mono)',
          color: reserved ? 'var(--ink-faintest)' : 'var(--accent)',
          width: 26,
          flex: 'none',
        }}
      >
        {number ?? '·'}
      </span>
      <span
        style={{
          font: `${selected ? 500 : 400} ${reserved ? '12.5px' : '13px'} var(--font-sans)`,
          color: reserved ? 'var(--ink-secondary)' : loose ? 'var(--ink-secondary)' : 'var(--ink)',
          fontStyle: reserved || loose ? 'italic' : 'normal',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {reserved ? `${block.kicker} — reserved, nothing written yet` : block.kicker}
      </span>
      {!reserved && (
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          {stitchCount > 0 && (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                font: '400 12.5px var(--font-sans)',
                color: 'var(--accent)',
              }}
            >
              <StitchGlyph size={11} color="var(--accent)" />
              {stitchCount}
            </span>
          )}
          <span style={{ font: '400 12.5px var(--font-mono)', color: 'var(--ink-secondary)' }}>
            {blockWordCount(block)} w{loose ? ' · loose' : ''}
          </span>
        </span>
      )}
    </div>
  )
}

const FORMATS = ['.docx', 'LaTeX', 'PDF'] as const

/** "Bind the manuscript" — export popover anchored above the Spine footer. */
function ExportPopover({ worksCited, onClose }: { worksCited: number; onClose: () => void }) {
  const app = useApp()
  const [format, setFormat] = useState<(typeof FORMATS)[number]>(() =>
    app.thesis.exportFormat === 'latex' ? 'LaTeX' : app.thesis.exportFormat === 'pdf' ? 'PDF' : '.docx',
  )
  const [styleOpen, setStyleOpen] = useState(false)

  const doExport = async () => {
    const state = getState()
    if(!state.blocks.some(b=>!b.reserved&&b.spineIndex!==null&&b.sentences.some(t=>t.text.trim()))){
      setUI({toast:'Include a written block on the Spine to export.'});onClose();return
    }
    if(state.stitches.some(st=>st.reviewText&&state.blocks.some(b=>b.id===st.blockId&&b.spineIndex!==null))){
      setUI({overlay:'desk',toast:'Check edited citations before exporting.'});onClose();return
    }
    try {
      const {exportDocx,exportLatex,printPdf}=await import('../export/exportManuscript')
      if (format === '.docx') await exportDocx(state)
      else if (format === 'LaTeX') exportLatex(state)
      else printPdf(state)
      onClose()
    } catch {
      setUI({
        toast: 'The manuscript wouldn’t bind this time. Nothing was lost — try exporting again.',
      })
    }
  }

  const setStyle = (s: CitationStyle) => {
    setState({ thesis: { ...getState().thesis, citationStyle: s } })
    setStyleOpen(false)
  }

  return (
    <div
      style={{
        position: 'absolute',
        right: 26,
        bottom: 80,
        width: 'min(312px,90vw)',maxHeight:'70dvh',overflowY:'auto',
        background: 'var(--paper-block)',
        border: '1px solid rgba(42,37,30,.15)',
        borderRadius: 10,
        boxShadow: '0 10px 32px rgba(42,37,30,.18)',
        padding: '18px 20px',
        zIndex: 40,
      }}
    >
      <div style={{ font: '500 15px var(--font-serif)', color: 'var(--ink)' }}>Bind the manuscript</div>

      <div style={{ display: 'flex', gap: 2, background: 'var(--field)', borderRadius: 8, padding: 3, marginTop: 12 }}>
        {FORMATS.map((f) => {
          const sel = f === format
          return (
            <button
              key={f}
              onClick={() => setFormat(f)}
              style={{
                flex: 1,
                textAlign: 'center',
                font: `${sel ? 500 : 400} 12.5px var(--font-sans)`,
                color: sel ? 'var(--ink)' : 'var(--ink-secondary)',
                background: sel ? 'var(--paper-block)' : 'transparent',
                border: sel ? '1px solid var(--border)' : '1px solid transparent',
                borderRadius: 6,
                padding: '6px 0',
              }}
            >
              {f}
            </button>
          )
        })}
      </div>

      <div style={{ position: 'relative' }}>
        <button
          onClick={() => setStyleOpen((o) => !o)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            marginTop: 12,
            padding: '9px 12px',
            border: '1px solid var(--border)',
            borderRadius: 8,
            background: 'transparent',
            font: '400 12px var(--font-sans)',
            color: 'var(--ink)',
          }}
        >
          <span>{CITATION_STYLES[app.thesis.citationStyle].label}</span>
          <ChevronDownIcon size={10} color="var(--ink-secondary)" />
        </button>
        {styleOpen && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              marginTop: 4,
              background: 'var(--paper-block)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              boxShadow: 'var(--shadow-popover)',
              overflow: 'hidden',
              zIndex: 41,
            }}
          >
            {(Object.keys(CITATION_STYLES) as CitationStyle[]).map((s) => (
              <button
                key={s}
                onClick={() => setStyle(s)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 12px',
                  font: `${s === app.thesis.citationStyle ? 500 : 400} 12px var(--font-sans)`,
                  color: s === app.thesis.citationStyle ? 'var(--accent)' : 'var(--ink)',
                  background: 'transparent',
                  border: 'none',
                }}
              >
                {CITATION_STYLES[s].label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ font: '400 12.5px/1.6 var(--font-sans)', color: 'var(--ink-secondary)', marginTop: 10 }}>
        {app.thesis.unpick && <p>Reconstructed from a PDF. Review inferred links, unresolved markers and attribution. Tables and figures may need rebuilding.</p>}
        {worksCited} works cited · {app.blocks.filter(b=>!b.reserved&&b.spineIndex===null).length} loose blocks excluded. Check authors, dates and page numbers before submission. PDF uses your print dialog.
      </div>

      <button
        onClick={doExport}
        style={{
          marginTop: 14,
          width: '100%',
          background: 'var(--accent)',
          color: 'var(--on-accent)',
          borderRadius: 8,
          padding: '10px 0',
          textAlign: 'center',
          font: '500 13px var(--font-sans)',
          border: 'none',
          boxShadow: 'var(--accent-btn-shadow)',
        }}
      >
        Export manuscript
      </button>
    </div>
  )
}
