import { squash } from '../links/passages'
import { useEffect, useRef, useState } from 'react'
import { useApp, setUI, setState, getState, newId, type ImportDraft } from '../store'
import { FoldedPageGlyph } from '../components/glyphs'
import {freeSpot} from '../model/work'
import { parsePdf } from '../pdf/parsePdf'
import { getDB } from '../db'

/** Start an import from a dropped/picked file; opens the modal with a draft. */
export async function beginImport(file: File, dropPosition: { x: number; y: number } | null) {
  const token=++importToken
  setUI({
    overlay: 'import',
    importDraft: {
      fileName: file.name,
      fileSize: file.size,
      pageCount: 0,
      parseMs: 0,
      title: '',
      authors: '',
      year: '',
      publisher: '',
      citationKey: '',
      flaggedField: null,
      flagNote: null,
      dropPosition,
      reading: true,
    },
  })
  try {
    const parsed = await parsePdf(file)
    const cur = getState().ui.importDraft
    if (token!==importToken||!cur || cur.fileName !== file.name) return
    const fileId = newId('file')
    try {
      await (await getDB()).put('files',file,fileId)
    } catch {
      setUI({overlay:null,importDraft:null,toast:'Could not save the PDF. Check storage space and try again.'})
      return
    }
    if(getState().ui.importDraft!==cur)return
    pendingFileId = fileId
    setUI({ importDraft: { ...parsed, dropPosition: cur.dropPosition, reading: false } })
  } catch {
    if(token!==importToken)return
    // quiet, instructive — never alarming
    setUI({
      importDraft: null,
      overlay: null,
      toast: 'That PDF kept its pages to itself — it may be damaged or encrypted. The original file is untouched; try another copy.',
    })
  }
}

let importToken=0
let pendingFileId: string | null = null

function fmtSize(bytes: number): string {
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

/** Import source modal — frame #4b. */
export function ImportModal() {
  const app = useApp()
  const draft = app.ui.importDraft
  const [editing, setEditing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const close = () => setUI({ overlay: null, importDraft: null })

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

  const nearestRegionLabel = (): string | null => {
    const pos = draft?.dropPosition
    if (!pos) return null
    const s = getState()
    let best: { label: string; d: number } | null = null
    for (const obj of [...s.sources, ...s.blocks.filter((b) => !b.reserved)]) {
      if (!obj.region) continue
      const d = Math.hypot(obj.position.x - pos.x, obj.position.y - pos.y)
      if (d < 420 && (!best || d < best.d)) {
        const label = s.regions.find((r) => r.id === obj.region)?.label
        if (label) best = { label: label.split(' · ')[0], d }
      }
    }
    return best?.label ?? null
  }

  const addToCanvas = () => {
    if (!draft || draft.reading) return
    const s = getState()
    // The PDF of a paper saved earlier from a search or a reference list belongs to that paper.
    const saved = s.sources.find((x) => !x.fileId && (x.doi || x.csl) && squash(x.title) === squash(draft.title))
    if (saved) {
      const file = { fileName: draft.fileName, fileId: pendingFileId ?? undefined, pageCount: draft.pageCount }
      setState({ sources: s.sources.map((x) => (x.id === saved.id ? { ...x, ...file } : x)) })
      pendingFileId = null
      close()
      setUI({ toast: 'Added to “' + saved.title + '”, which was already in your library.' })
      return
    }
    const v=s.thesis.viewport
    const pos = draft.dropPosition ?? freeSpot(s,{ x: (Math.max(120,innerWidth*0.25)-v.x)/v.zoom-100, y: (innerHeight*0.34-v.y)/v.zoom },200,130)
    const sourceId=newId('src')
    const regionLabel = nearestRegionLabel()
    const region = s.regions.find((r) => r.label.startsWith(regionLabel ?? '§'))?.id
    setState({
      sources: [
        ...s.sources,
        {
          id: sourceId,
          title: draft.title,
          authors: draft.authors,
          year: draft.year,
          publisher: draft.publisher || undefined,
          citationKey: draft.citationKey,
          fileName: draft.fileName,
          fileId: pendingFileId ?? undefined,
          pageCount: draft.pageCount,
          position: pos,
          region,
          unread: true,
        },
      ],
    })
    pendingFileId = null
    close()
    if(s.ui.view==='canvas' && (pos.y*v.zoom+v.y>innerHeight-175||pos.x*v.zoom+v.x<0))setUI({focusObjectId:sourceId})
    setUI({toast:innerWidth<=720?'Paper added. Open it from Library.':'Paper added. Double-click the card to start reading.'})
  }

  if (!draft) {
    // opened without a file: quiet landing state
    return (
      <ModalShell onClose={close}>
        <div style={{ padding: '22px 28px 18px', borderBottom: '1px solid var(--border-hairline)' }}>
          <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>New source</div>
        </div>
        <div
          role="button" tabIndex={0} aria-label="Choose a PDF"
          onKeyDown={(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileRef.current?.click()}}}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f && f.type === 'application/pdf') void beginImport(f, null)
          }}
          style={{
            margin: '20px 28px',
            border: '1.5px dashed rgba(var(--accent-rgb),.5)',
            borderRadius: 8,
            background: 'rgba(var(--accent-rgb),.04)',
            padding: '40px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
            cursor: 'pointer',
          }}
        >
          <FoldedPageGlyph size={56} />
          <span style={{ font: '400 13px var(--font-sans)', color: 'var(--ink-secondary)' }}>
            Drop a PDF here, or click to browse. Tokasi reads the front matter; you confirm it.
          </span>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void beginImport(f, null)
          }}
        />
        <div style={{ padding: '0 28px 20px', font: '400 14px/1.6 var(--font-sans)', color: 'var(--ink-secondary)' }}>
          <label className="tk-btn">Import from Zotero · BibTeX, RIS or CSL JSON<input type="file" accept=".bib,.ris,.json" className="file-access" onChange={async e=>{
            const f=e.target.files?.[0];e.target.value=''
            if(!f)return
            try{await (await import('../model/references')).importReferences(f)}catch{setUI({toast:'Check the file format. Choose up to 1,000 references from Zotero.'})}
          }}/></label><p>Export a collection from Zotero, then choose its file here. Imports reference details only.</p>
        </div>
      </ModalShell>
    )
  }

  const goesTo = nearestRegionLabel()

  const field = (
    label: string,
    key: 'title' | 'authors' | 'year' | 'publisher' | 'citationKey',
    opts: { serif?: boolean; mono?: boolean; width?: number | string; flagged?: boolean } = {},
  ) => (
    <div style={{ width: opts.width, flex: opts.width ? undefined : 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
      <span
        style={{
          font: '600 10px var(--font-sans)',
          letterSpacing: '.14em',
          textTransform: 'uppercase',
          color: 'var(--ink-tertiary)',
        }}
      >
        {label}
      </span>
      {editing ? (
        <input
          value={draft[key]}
          onChange={(e) => setUI({ importDraft: { ...draft, [key]: e.target.value, ...(key === 'year' ? { flaggedField: null, flagNote: null } : {}) } as ImportDraft })}
          style={{
            font: opts.serif ? '500 15px var(--font-serif)' : opts.mono ? '400 12.5px var(--font-mono)' : '400 13px var(--font-sans)',
            color: 'var(--ink)',
            border: '1.5px solid rgba(var(--accent-rgb),.4)',
            borderRadius: 7,
            padding: '9px 12px',
            background: 'var(--paper-block)',
            outline: 'none',
            width: '100%',
          }}
        />
      ) : (
        <div
          style={{
            font: opts.serif ? '500 15px var(--font-serif)' : opts.mono ? '400 12.5px var(--font-mono)' : '400 13px var(--font-sans)',
            color: 'var(--ink)',
            border: opts.flagged ? '1.5px solid var(--accent)' : '1px solid rgba(42,37,30,.14)',
            borderRadius: 7,
            padding: '9px 12px',
            background: 'var(--paper-block)',
            minHeight: 37,
          }}
        >
          {draft[key] || <span style={{ color: 'var(--ink-faintest)' }}>—</span>}
        </div>
      )}
    </div>
  )

  return (
    <ModalShell onClose={close}>
      <div style={{ padding: '22px 28px 18px', borderBottom: '1px solid var(--border-hairline)' }}>
        <div style={{ font: '500 19px var(--font-serif)', color: 'var(--ink)' }}>New source</div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            marginTop: 12,
            background: 'var(--field)',
            border: '1px solid rgba(42,37,30,.1)',
            borderRadius: 8,
            padding: '9px 13px',
          }}
        >
          <svg width={16} height={16} viewBox="0 0 104 104">
            <path d="M32 20 h34 l14 14 v50 h-48 z" fill="var(--paper-block)" stroke="rgba(42,37,30,.4)" strokeWidth={5} strokeLinejoin="round" />
            <path d="M66 20 v14 h14" fill="var(--fold-back)" stroke="rgba(42,37,30,.4)" strokeWidth={5} strokeLinejoin="round" />
          </svg>
          <span style={{ font: '400 12px var(--font-mono)', color: 'var(--ink)' }}>{draft.fileName}</span>
          <span style={{ font: '400 11.5px var(--font-sans)', color: 'var(--ink-tertiary)' }}>
            {draft.reading
              ? 'reading the front matter…'
              : `${fmtSize(draft.fileSize)} · ${draft.pageCount} pp · read in ${draft.parseMs < 1000 ? `${Math.max(1, Math.round(draft.parseMs / 100) / 10)} s`.replace('0.', '.') : `${Math.round(draft.parseMs / 1000)} s`}`}
          </span>
        </div>
      </div>

      <div style={{ padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {field('Title', 'title', { serif: true })}
        <div style={{ display: 'flex', gap: 12 }}>
          {field('Authors', 'authors')}
          {field('Year', 'year', { width: 110, flagged: draft.flaggedField === 'year' })}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          {field('Publisher', 'publisher')}
          {field('Citation key', 'citationKey', { mono: true, width: 190 })}
        </div>
        <div style={{ font: '400 11px/1.6 var(--font-sans)', color: 'var(--ink-tertiary)' }}>
          {draft.flagNote ?? 'Read from the PDF’s front matter. Everything here can be edited later in the Library.'}
        </div>
      </div>

      <div
        style={{
          padding: '16px 28px 20px',
          borderTop: '1px solid var(--border-hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ font: '400 12px var(--font-sans)', color: 'var(--ink-secondary)' }}>
          {goesTo
            ? `Goes to ${goesTo} — drop position remembered`
            : draft.dropPosition
              ? 'Lands where you dropped it'
              : 'Lands at the centre of your view'}
        </span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => setEditing((e) => !e)}
            style={{
              font: '400 12.5px var(--font-sans)',
              color: 'var(--ink-secondary)',
              border: '1px solid rgba(42,37,30,.2)',
              borderRadius: 8,
              padding: '8px 15px',
              background: 'transparent',
            }}
          >
            {editing ? 'Done editing' : 'Edit fields'}
          </button>
          <button
            onClick={addToCanvas}
            disabled={!!draft.reading}
            style={{
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              borderRadius: 8,
              padding: '8px 16px',
              font: '500 12.5px var(--font-sans)',
              border: 'none',
              boxShadow: 'var(--accent-btn-shadow)',
              opacity: draft.reading ? 0.5 : 1,
            }}
          >
            Add to canvas
          </button>
        </div>
      </div>
    </ModalShell>
  )
}

function ModalShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', zIndex: 60 }} />
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 600,
          background: 'var(--paper)',
          border: '1px solid rgba(42,37,30,.15)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-modal)',
          overflow: 'hidden',
          zIndex: 61,
        }}
      >
        {children}
      </div>
    </>
  )
}
