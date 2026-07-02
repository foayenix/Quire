import { FoldedPageGlyph } from '../components/glyphs'

/** Centered empty-state — frame #2b. Copy is final. */
export function EmptyState({
  onImport,
  onWriteBlock,
}: {
  onImport?: () => void
  onWriteBlock?: () => void
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%,-54%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        zIndex: 10,
      }}
    >
      <FoldedPageGlyph />
      <div
        style={{
          font: '500 24px/1.35 var(--font-serif)',
          color: 'var(--ink)',
          marginTop: 22,
          maxWidth: 460,
        }}
      >
        A quire is a gathering of pages,
        <br />
        before they are bound.
      </div>
      <div
        style={{
          font: '400 14px/1.6 var(--font-sans)',
          color: 'var(--ink-secondary)',
          marginTop: 12,
          maxWidth: 420,
        }}
      >
        Bring in your first paper, or begin writing.
        <br />
        The canvas will hold both, side by side.
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 26 }}>
        <button
          onClick={onImport}
          style={{
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            border: 'none',
            borderRadius: 8,
            padding: '9px 18px',
            font: '500 13px var(--font-sans)',
            boxShadow: 'var(--accent-btn-shadow)',
          }}
        >
          Import a source
        </button>
        <button
          onClick={onWriteBlock}
          style={{
            background: 'transparent',
            color: 'var(--ink)',
            border: '1px solid rgba(42,37,30,.25)',
            borderRadius: 8,
            padding: '9px 18px',
            font: '400 13px var(--font-sans)',
          }}
        >
          Write a block
        </button>
      </div>
      <div style={{ font: '400 11.5px var(--font-sans)', color: 'var(--ink-faint)', marginTop: 20 }}>
        or drop a PDF anywhere
      </div>
    </div>
  )
}
