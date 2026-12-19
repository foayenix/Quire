/**
 * Tokasi iconography — inline SVG glyphs, extracted from the design file
 * (`Tokasi Identity.dc.html`, frames #1a / #2a / #2b). All accept a `size`
 * and optional color overrides; defaults use design tokens so the glyphs
 * follow light/dark theme mapping.
 */

interface GlyphProps {
  size?: number
  color?: string
}

/** Logo mark — nested curved-page strokes ("the gathering, edge-on"). 64×64 viewBox. */
export function LogoMark({ size = 48, color = 'var(--accent)' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Tokasi">
      <path d="M18 12 C 44 20, 44 44, 18 52" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M24 17 C 42 23, 42 41, 24 47" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M30 22 C 40 26, 40 38, 30 42" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  )
}

/** Compact two-stroke logo used in the 22px top bar (heavier strokes). */
export function LogoMarkSmall({ size = 22, color = 'var(--accent)' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Tokasi">
      <path d="M18 12 C 44 20, 44 44, 18 52" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
      <path d="M26 18 C 42 24, 42 40, 26 46" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </svg>
  )
}

/** Stitch/thread glyph — dot + curved path (Thread tool, cited-highlight chips). */
export function StitchGlyph({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <circle cx={3} cy={12} r={1.6} fill={color} />
      <path d="M3 12 C 6 4, 10 12, 14 5" stroke={color} strokeWidth={1.5} strokeLinecap="round" fill="none" />
    </svg>
  )
}

/** Spine glyph — three sheets crossed by a dashed vertical stitch. */
export function SpineGlyph({
  size = 14,
  color = 'currentColor',
  stitchColor = 'var(--accent)',
}: GlyphProps & { stitchColor?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <path d="M15 22 H49 M15 32 H49 M15 42 H49" fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
      <path d="M32 12 V52" fill="none" stroke={stitchColor} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="7 6" />
    </svg>
  )
}

/** Folded-page glyph — empty state / file chips. Paper sheet with folded corner + dashed stitch. */
export function FoldedPageGlyph({ size = 104 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 104 104">
      <path
        d="M32 20 h34 l14 14 v50 h-48 z"
        fill="var(--paper)"
        stroke="rgba(42,37,30,.25)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path
        d="M66 20 v14 h14"
        fill="#EBE2D0"
        stroke="rgba(42,37,30,.25)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path
        d="M40 36 V72"
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeDasharray="6 5"
      />
    </svg>
  )
}

/* ---- 16×16 UI icons ---- */

export function PlusIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d="M8 3v10M3 8h10" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  )
}

export function ImportIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path
        d="M8 2v7M5 6.5 8 9.5l3-3M3 13h10"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}

export function ReviewIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d="M8 2v12M4 5l8 6M12 5l-8 6" stroke={color} strokeWidth={1.3} strokeLinecap="round" />
    </svg>
  )
}

export function SearchIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <circle cx={7} cy={7} r={4.4} stroke={color} strokeWidth={1.4} fill="none" />
      <path d="M10.4 10.4 13.5 13.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  )
}

export function ChevronLeftIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d="M10 3 5 8l5 5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

export function ChevronDownIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d="M3 6l5 5 5-5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

export function CloseIcon({ size = 14, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d="M4 4l8 8M12 4l-8 8" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  )
}

/** 6-dot drag handle (Spine rows). */
export function DragHandleIcon({ size = 12, color = 'currentColor' }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      {[4, 8, 12].flatMap((y) =>
        [5.5, 10.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.15} fill={color} />),
      )}
    </svg>
  )
}
