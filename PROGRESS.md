# Quire Build Progress

Canvas library chosen: **react-flow (@xyflow/react)** — reason: the design is fully bespoke (custom folded-paper cards, sentence-level thread anchors, semantic zoom map state). React Flow provides pan/zoom, viewport get/set APIs (needed for Reader↔Canvas position restore and Review "show" pan-to-object), plain React custom nodes, and custom SVG edge rendering — without fighting tldraw's opinionated shape/chrome system.

- [x] Stage 0 — Scaffold & design tokens
- [x] Stage 1 — Identity & shell chrome
- [x] Stage 2 — Canvas, empty state
- [x] Stage 3 — Canvas populated + core object components
- [x] Stage 4 — Threads & stitch selection
- [x] Stage 5 — Drag-to-cite interaction
- [x] Stage 6 — Reader (light)
- [ ] Stage 7 — Dark mode
- [ ] Stage 8 — Spine panel + Export
- [ ] Stage 9 — Review panel
- [ ] Stage 10 — Library
- [ ] Stage 11 — Canvas map state
- [ ] Stage 12 — Remaining modals & overlays
- [ ] Stage 13 — Onboarding
- [ ] Stage 14 — Persistence & state wiring
- [ ] Stage 15 — Not-designed states & polish

## Notes / deviations log

- **Stage 6**: Reader (`src/reader/ReaderView.tsx`): 230px contents rail with per-section yellow tick marks + active state, 740px page sheet (running header, EB Garamond 16/1.85 prose, in-text highlights, cited highlights with oxblood underline + target-block pill), 370px highlights rail (All/Stitched/Notes tabs, chips with stitched provenance or "not stitched", selected-chip glow, note display/editing), bottom page-indicator pill. Text selection → Highlight/Note/Thread popover; highlights persist and auto-anchor by substring. Double-click a source card opens the Reader; back-chevron restores exact canvas viewport (verified: transform identical). "Show on canvas" pans/zooms to the card via `ui.focusObjectId`. **Deviations**: sample sources have no PDFs, so the page renders styled text content (`src/reader/sampleText.ts` — Haraway's god-trick page reproduces #3a verbatim); PDF.js canvas rendering hooks in with Stage 12 imports. Chip drag-to-canvas is a "Place on canvas →" action on the selected chip (drag with the canvas hidden isn't physically meaningful); Thread popover action creates the highlight + quiet toast.
- **Stage 5**: Drag-to-cite in `DragCiteLayer` + `dragCite.ts`. Pay-out: rAF loop, endpoint lerps toward cursor (k≈0.35) for physical lag. Aim: forgiving hit test (`hitTestSentence`) — exact span hit, else nearest line box within 10px vertical slack inside the block; hovered sentence gets 1.5px underline + faint bg via store. Drop: pill-row type picker at the anchor (Enter = cites, Tab cycles, Esc cancels, click picks). Settle: endpoint eases onto the anchor ~200ms before the stitch commits, then ThreadLayer takes over; footnotes renumber live. Initiation: with the Thread tool active, pointer-drag from a source card or quote card (node dragging disabled while threading). Highlight-chip initiation arrives with Stage 6's Reader rail.
- **Stage 4**: ThreadLayer renders stitches as SVG cubic beziers in flow coordinates (ViewportPortal): origin filled dot r3 on the source-card edge, anchor open circle r2.2 at the target sentence (measured from the DOM span, zoom-corrected); cites solid / supports doubled (+.5 opacity twin offset 2,4) / contradicts dashed 6 6. Selected thread: 7px underlay, 1.8px stroke, r9 halo rings, type pill at origin, target sentence gets bg + 1.5px underline (#4d). Popover: quote + derived provenance (footnote № real), functional type switcher, Unpick (renumbers footnotes live), dynamic consequence note. Stubs: "Open the highlight in the Reader" wires to Stage 6; "Move the anchor" shows a quiet toast until Stage 5's drag machinery can re-anchor.
- **Stage 3**: Source card / writing block (normal + loose) / quote card / region label as React Flow custom nodes reading entities from the store by id. Sample thesis (`src/model/sample.ts`) reproduces #2a content: 12 sources, 6 blocks, 10 stitches, quote card, 4 region labels incl. Unsorted. Derived state in `src/model/derive.ts` (footnote numbering from spine order, cited counts, word counts). Sample blocks carry display `wordCount` overrides so totals match #3c (880 words). Zoom control + Spine tab (opens Stage 8 panel; stubbed to `ui.panel`). Sample data seeded at startup until Stages 13/14. Deviations: canvas shows 10 threads (one per stitch) vs. the mock's ~12 decorative paths; 9 works cited vs. mock footer's 8 — derived truthfully from data.
- **Stage 2**: Canvas surface (`src/canvas/CanvasView.tsx`) on React Flow with dot-grid Background (gap 24, 1px, `rgba(42,37,30,.05)`); EmptyState + Toolbar components with Thread/Review disabled at `opacity:.4`. Data model (`src/model/types.ts`) and reactive store (`src/store/index.ts`, `useSyncExternalStore`) laid down for later stages. **Deviation**: fonts self-hosted via `@fontsource` packages (same Google typefaces) instead of the Google Fonts CDN link — the brief requires "no network dependency in the core experience", and the CDN is unreachable in this build environment. Empty-state buttons are visual stubs; wired in Stages 3/12. TODO: "drop a PDF anywhere" handler comes with Stage 12 import flow.
- **Stage 1**: Glyph library in `src/components/glyphs.tsx` (LogoMark, LogoMarkSmall, StitchGlyph, SpineGlyph, FoldedPageGlyph + 16×16 UI icons), extracted verbatim from frames #1a/#2a/#2b. Reusable `TopBar` shell in `src/components/TopBar.tsx`. Favicon at `public/quire.svg`. Glyph colors use tokens (`var(--accent)`) so Stage 7 dark mapping is automatic.
- **Stage 0**: Vite 7 + React 19 + TypeScript. Deps: `@xyflow/react` (canvas), `pdfjs-dist`, `idb`, `docx` (for Stage 8 export). Fonts loaded from Google Fonts in `index.html`. Tokens in `src/styles/tokens.css` as CSS variables with a `[data-theme='dark']` scope for the candlelit-study set. IndexedDB wrapper stub in `src/db/index.ts` (schema finalized in Stage 14).
