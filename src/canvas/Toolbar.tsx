import type { ReactNode } from 'react'
import { PlusIcon, ImportIcon, MicIcon, StitchGlyph, ReviewIcon } from '../components/glyphs'

function ToolButton({
  icon,
  label,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  onClick?: () => void
}) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        padding: '9px 14px',minHeight:40,
        borderRadius: 7,
        border: 'none',
        background: active ? 'rgba(var(--accent-rgb),.09)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--ink)',
        font: `${active ? 500 : 400} 14px var(--font-sans)`,
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'default' : 'pointer',
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

/** Floating bottom-center toolbar — frames #2a / #2b. */
export function Toolbar({
  hasContent,
  activeTool,
  reviewOpen,
  onAddBlock,
  onImport,
  onVoice,
  onThread,
  onReview,
}: {
  hasContent: boolean
  activeTool: 'thread' | null
  reviewOpen?: boolean
  onAddBlock?: () => void
  onImport?: () => void
  onVoice?: () => void
  onThread?: () => void
  onReview?: () => void
}) {
  return (
    <div className="tk-tools"
      style={{
        position: 'absolute',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        background: 'var(--paper)',
        border: '1px solid var(--border)',
        borderRadius: 10,
        padding: '5px 6px',
        boxShadow: '0 2px 8px rgba(42,37,30,.08)',
        zIndex: 20,
      }}
    >
      <ToolButton icon={<PlusIcon />} label="Add block" onClick={onAddBlock} />
      <ToolButton icon={<ImportIcon />} label="Import source" onClick={onImport} />
      <ToolButton icon={<MicIcon />} label="Voice" onClick={onVoice} />
      <ToolButton
        icon={<StitchGlyph />}
        label="Thread"
        disabled={!hasContent}
        active={activeTool === 'thread'}
        onClick={onThread}
      />
      <ToolButton
        icon={<ReviewIcon />}
        label="Review"
        disabled={!hasContent}
        active={reviewOpen}
        onClick={onReview}
      />
    </div>
  )
}
