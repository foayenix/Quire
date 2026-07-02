# Handoff: Quire — full app design (all screens)

## Overview

Quire is a **local-first thesis-production environment for PhD researchers**: an infinite spatial canvas where source papers, highlights, and the researcher's own writing blocks live together, connected by hand-drawn citation "threads." Dragging a thread from a source (or a highlight inside it) to a sentence in a writing block *is* the citation. Blocks are sequenced on a "Spine" and exported as a properly cited document (.docx / LaTeX / PDF).

This bundle contains **high-fidelity designs for every screen in the v1 app** plus the visual identity system, and the original product brief (`original-brief.md`) for product intent, tone, and technical constraints.

## About the Design Files

The files in this bundle are **design references created in HTML** — static, pixel-accurate mockups showing intended look and behavior. They are **not production code to copy directly**. The task is to **recreate these designs in the target codebase's environment** using its established patterns. If no codebase exists yet, per the brief: React web app, desktop-first, infinite-canvas library (tldraw SDK or React Flow class), PDF.js for rendering, IndexedDB persistence, local AI via Ollama. No auth, no network dependency, no mobile in v1.

## Fidelity

**High-fidelity.** Colors, typography, spacing, and copy are final and should be matched closely. All app screens are drawn in a **1600×1000 desktop frame** — treat this as a reference viewport, not a fixed size; the app should fill any generous desktop window. All styling in the HTML is **inline on each element**, so every measurement can be read directly off the mockup source.

## How to read the design file

Open `Quire Identity.dc.html` in a browser. It is a design-exploration canvas organized in turns (newest at top). Each screen has an anchor id — append `#2a` etc. to the URL to jump to it. **Turn 1 (`#t1`) shows three identity directions; direction 1a "Scriptorium" was chosen** — ignore 1b/1c styling. All screens in turns 2–4 apply Scriptorium.

## Screens / Views (complete inventory)

### `#4a` — Onboarding (first run)
Three-step tour shown once. Step 1: modal centered over a dimmed empty canvas (scrim `rgba(42,37,30,.14)`) — logo mark, promise line ("Reading on the left, writing on the right.") in EB Garamond 21px, two buttons: primary "Try a sample thesis", secondary "Begin empty", 3-dot progress. Step 2: dark coach-mark card (`#2A251E` bg, ivory text, pointer arrow) anchored to a sample source card, teaching the drag-to-cite gesture only; "Skip tour" / "Next". Step 3: the payoff — the completed stitch, plus a toast pill at bottom-center: "The thread holds. Footnote 1 wrote itself — check the Spine." The tour teaches nothing but the stitch.

### `#2b` — Canvas, empty state
Dot-grid paper field, top bar with logo + "Untitled thesis" (placeholder color `#A39784`). Centered: folded-paper SVG glyph with a dashed oxblood stitch, headline "A quire is a gathering of pages, before they are bound." (EB Garamond 24px), subline, primary "Import a source" + secondary "Write a block", hint "or drop a PDF anywhere". Bottom toolbar present with Thread and Review at `opacity:.4` (disabled until content exists).

### `#2a` — Canvas, populated (the home screen)
Infinite pannable/zoomable field. Contents: ~12 source cards, 6 writing blocks, ~12 threads, 3 region labels ("Chapter 2 · Instruments", "Chapter 3 · Situated knowledge", "Methodology") plus an "Unsorted" area with loose material (an unfiled quote card, a dashed-border "loose" draft block). One selected source card shows the selection treatment. Chrome: top bar (logo · thesis title · "Library" · "Saved · 2m ago"), floating bottom-center toolbar (Add block / Import source / Thread / Review — active tool gets `rgba(115,48,44,.09)` bg + oxblood text), zoom control bottom-right (− 100% +), vertical "Spine" tab on the right edge.

- **Source card**: 200px wide, `#FCF9F2` bg, `1px solid rgba(42,37,30,.12)`, radius 8, padding 13/15, shadow `0 1px 2px rgba(42,37,30,.05)`. Title EB Garamond 600 13.5px `#2A251E`; byline Source Sans 11px `#6B6355`; footer row: 8×8 yellow swatch (`#F2E19C`, 2px radius) + "N highlights [· N cited]" 10.5px `#8A8073`. Folded corner: 15×15 top-right, `linear-gradient(225deg,#F4EFE5 50%,#EBE2D0 50%)`, bottom-left radius 6 (in the mock this is a `style-after` pseudo-element).
- **Writing block**: 300–340px wide, `#FFFDF8` bg, same border/radius. Kicker label 10px Source Sans 600, letter-spacing .14em, uppercase, `#A39784`. Prose EB Garamond 13.5px/1.7 `#2A251E`, `text-wrap:pretty`. Cited sentences: `border-bottom:1px solid rgba(115,48,44,.45)` + superscript footnote number (9px Source Sans 500 `#73302C`). Footer word count right-aligned 10.5px `#A39784`.
- **Quote card** (loose highlight on canvas): `#F9EFC2` bg, italic EB Garamond 12px quote + source line.
- **Loose block**: dashed border `1px dashed rgba(42,37,30,.25)`, translucent bg `rgba(255,253,248,.7)`, muted text — visibly "not yet threaded."
- **Thread (arrow)**: SVG cubic bezier, `#73302C`, 1.4px stroke, round caps. Origin: filled circle r3. Anchor: open circle r2.2, stroke 1.4. **Types**: *cites* = single solid; *supports* = doubled (second path offset ~4px, opacity .5); *contradicts* = dashed `6 6`. A selected thread's type shows as a small pill ("cites") near the origin: 10px 500, oxblood text, `#FCF9F2` bg, oxblood-tinted border, radius 99.
- **Selected card**: border `1.5px solid #73302C` + `box-shadow: 0 0 0 3px rgba(115,48,44,.12), 0 1px 3px rgba(42,37,30,.08)`.

### `#2c` — Drag-to-cite (4 interaction moments)
1. **Pay out**: drag starts from a highlight chip/card edge; thread follows cursor with slight physical weight (curve lags the pointer).
2. **Aim**: crossing a block, sentences become individually targetable; hovered sentence gets soft underline `1.5px solid rgba(115,48,44,.55)` + faint bg `rgba(115,48,44,.07)`.
3. **Drop**: quiet type-picker pill row at the anchor (cites / supports / contradicts) — selected segment: white text on `#73302C`, radius-99 pill inside a `#FCF9F2` pill container. Enter confirms *cites*; Tab cycles.
4. **Settle**: picker dismisses, thread relaxes into final curve, sentence gains inline footnote marker permanently.
Motion notes: threads settle with a slight relax; nothing bounces (brief: "like sewing a stitch — deliberate, satisfying, quick").

### `#3a` — Reader, light (inside a source)
No dot grid (grid = canvas only). Top bar: back chevron + "Canvas" (must restore prior canvas position), source title/byline/citation key `@haraway1988` (IBM Plex Mono 11px), right side "15 highlights · 2 stitched" + outline button "Show on canvas".
Three-column body: **Contents rail** (230px, section list; each row has tiny yellow tick marks = highlight count per section; active section: `#FCF9F2` bg + border). **Page** (740px, `#FFFDF8` sheet, radius 10 top, padding 58/68; running header journal name + page number; prose EB Garamond 16px/1.85). Highlights in text: `rgba(242,225,156,.55)` bg; a *cited* highlight additionally has oxblood underline + a small pill naming its target block ("3.4"). Selection popover (pill row): Highlight / Note / Thread. **Highlights rail** (370px): filter tabs All / Stitched / Notes; chips with italic quote, page number, and either "cites → 3.2 …" (oxblood, with thread glyph) or "not stitched". One chip selected (oxblood border + glow). Chips are draggable to the canvas. Bottom-center page indicator pill "p. 581 · 7 of 18" (IBM Plex Mono).

### `#3b` — Reader, dark ("candlelit study")
Same layout 1:1. Field `#211D18`, page `#262220`, panels/cards `#2A2621`, borders `rgba(232,225,212,.08–.12)`, primary text `#E8E1D4`, prose `#DDD5C6`, secondary `#9B9284`, accent shifts from oxblood to **`#C08272`** (terracotta), highlight bg drops to `rgba(242,225,156,.13)`. Note in rail: "The paper never goes white-hot; the page lifts one step from the field."

### `#2d` — Canvas, dark (excerpt)
Same mapping as Reader dark applied to canvas: field `#211D18` with dot grid `rgba(232,225,212,.045)`, cards `#2A2621`, blocks `#262220`, threads/accents `#C08272`, toolbar dark. Dark mode is scoped to **Canvas + Reader only** by design; modals/panels follow the surface they sit over using the same token mapping.

### `#3c` — Spine panel + Export
Right-side panel, 460px, `#FCF9F2`, left border + `-8px 0 24px rgba(42,37,30,.07)` shadow. Header: stitch icon + "Spine" + close ✕; subline "The argument in reading order. Drag to reorder — the canvas doesn't move; only the thread through it does." Body: chapter group labels (10px uppercase); block rows with 6-dot drag handle, oxblood mono order number, title, stitch-count + word-count meta. Row variants: normal (`#FFFDF8`, 1px border), **selected** (1.5px oxblood + glow), **loose** (dashed border, italic, "64 w · loose"), **reserved slot** (dashed, "2.2 — reserved, nothing written yet", no number). While the Spine is open, blocks on the canvas wear numbered badges (22px oxblood circle, top-left corner). Footer: totals ("880 words · 10 stitches · 8 works cited") + primary "Export…" button.
**Export popover** (anchored above footer, 312px): title "Bind the manuscript"; segmented format control .docx / LaTeX / PDF; citation-style dropdown; note "Footnotes come from your stitches; the bibliography assembles itself… Loose blocks stay behind."; full-width primary "Export manuscript".

### `#3d` — Review panel (pull-based AI feedback)
Right panel, 440px, same shell as Spine. Header: "Review" + subline "Read as a skeptical committee member would. Six notes; none of them stop you." Findings grouped under uppercase category headers with counts: **Claims without support · 3**, **Leaning on one voice · 1**, **Unspent reading · 2**. Each finding card: block/source name (12px 500) + oxblood "show" link (clicking pans/zooms canvas to the object), optional italic quoted claim, and a one-sentence observation in 10.5px `#A39784`. On-canvas annotations while open: a flagged block gets dashed oxblood border + a pill label ("claim without a stitch"); an over-used source gets a pill ("5 of 8 stitches lead here"); contradicts-thread hotspots ringed with a dashed circle. Footer: "Review never blocks export. Dismiss any note you disagree with — it won't return unless the canvas changes." Toolbar shows Review active. (Brief: results come from a local model; include a gentle "Ollama not running" instructive state — not designed, keep tone quiet.)

### `#3e` — Library
Full-screen surface (no dot grid). Top bar: logo + "Library"; right: "New thesis" text button + primary "Import source". Left rail (270px): search field ("Search your reading…" — keyword + semantic per brief), filters with counts (All sources 14 / Cited somewhere 8 / With notes 5 / Not yet read 3), "Theses" section listing canvases (active = filled oxblood dot), footer note "A source lives once in the library and may sit on many canvases." Main: "All sources" (EB Garamond 24px) + sort note; table with uppercase column headers Source / Highlights / Stitches / Opened; rows: title (EB Garamond 600 14.5px) + author·year inline, mono counts (stitch count in oxblood; "—" muted), relative dates; unread rows carry a small oxblood dot; hovered/active row `#FCF9F2` bg. Metadata editing + DOI lookup belong here (brief) — not drawn; follow the `#4b` modal's field styling.

### `#3f` — Canvas map (zoomed out, ~16%)
Semantic zoom, not photographic shrink: card/block text degrades to placeholder strokes, but **region labels grow** (19px uppercase) and gain summary sublines ("4 sources · 2 blocks · 370 words"). Regions render as dashed-border rounded hulls (`1px dashed rgba(42,37,30,.14)`, radius 18, `rgba(255,253,248,.4)` fill). Tiny cards keep their identity: sources ~70×40 with yellow tick, blocks ~96×58 with mono kicker ("2.1"), quote cards yellow, loose blocks dashed. Threads stay visible (1.2px) — "titles fall away, structure and thread remain." Dot grid spacing doubles to 48px, alpha .035. Top hint pill: "Double-click a region to dive back in." Zoom control reads 16%.

### `#4b` — Import source (PDF drop)
Dimmed canvas behind; a dashed oxblood slot on canvas marks where the card "will land." Centered modal (600px, radius 12): header "New source" + file chip (`#F4EFE5` bg: PDF glyph, mono filename, "4.2 MB · 328 pp · read in 6 s"). Auto-extracted fields: Title, Authors, Year, Publisher, Citation key (mono `@suchman2007`) — read-only display style; a **flagged field** (Year) gets the 1.5px oxblood border, with an explanatory footnote line below the fields. Footer: "Goes to Methodology — drop position remembered" + secondary "Edit fields" + primary "Add to canvas".

### `#4c` — Writing a block + @-cite palette
Focused block (560px): oxblood focus border/glow, header kicker + "editing" tag, prose at 15px/1.8, live footer "86 words · saved as you type" / "esc to finish" (mono). Typing `@` opens the **cite palette** below the caret (420px): header "Cite a source — keep typing to filter"; result rows: mono citation key + serif title + highlight count, active row `rgba(115,48,44,.07)` bg; footer key hints: `↵` cite the work · `⇥` pick a highlight to stitch · `esc` dismiss. Keyboard citation creates the same stitch as dragging — thread appears when the block closes. The typed `@har` fragment renders as a mono chip with faint oxblood bg; caret is a 2px oxblood bar.

### `#4d` — Stitch selected (thread management)
Clicking a thread selects it: both anchors gain halo rings (r9, `rgba(115,48,44,.35)`), the path gets a wide soft underlay (7px stroke, `rgba(115,48,44,.18)`) beneath the normal 1.8px line. Popover at the curve midpoint (300px): header with the italic source quote + provenance line "Haraway 1988, p. 582 → 3.2, sentence 2 · footnote 4"; segmented type switcher (cites / supports / contradicts) — retyping is one click; action list: "Open the highlight in the Reader", "Move the anchor to another sentence", "Unpick the stitch" (oxblood, dashed-thread icon); footer consequence note: "Unpicking renumbers footnotes 5–10 and drops Haraway from the bibliography if this is her last stitch."

### `#4e` — Search (⌘K)
Scrim over canvas; centered palette (660px, radius 12, `0 20px 60px rgba(42,37,30,.3)`). Input row: search icon + query in EB Garamond 16px + `esc` key pill. Results grouped: **Blocks** (mono block number + title with match highlighted in translucent yellow + meta "156 words · 1 stitch"), **Highlights** (yellow swatch + italic quote + "Collins 1985 · p. 79 · unspent"), **Sources** (mono citation key + title + counts). Active row `rgba(115,48,44,.07)`. Footer hints: `↑↓` move · `↵` open · `⌘↵` show on canvas.

### `#4f` — Settings
Scrim + centered modal (920×640, radius 12) with left nav (210px, `#F4EFE5`): Citation (active) / Appearance / Canvas / Export defaults; footer note "Settings are per thesis; the Library remembers each one's choices." Citation pane: title + "Changing style re-lays every footnote and the bibliography. Nothing to fix by hand." Three radio cards — Chicago 17th (selected: oxblood border/glow + tag "the humanities default"), APA 7th, MLA 9th — **each with a live formatted preview** of the same citation in that style (serif, below a dashed divider). Footer: "10 footnotes and 8 bibliography entries will re-lay" + primary "Apply".

## Interactions & Behavior

- **Canvas**: pan/zoom must feel instant and native (product floor). Zoom crossfades to the semantic map state (`#3f`) at low zoom. Drag cards/blocks freely; threads re-route with a relaxed settle. Region labels are lightweight text, not containers.
- **Drag-to-cite**: see `#2c`. Per-sentence hit targets inside blocks during a drag. Type-picker on drop; Enter = cites, Tab = cycle, Esc = cancel.
- **Stitch lifecycle**: create (drag or @-palette) → select (click) → retype / re-anchor / follow / unpick (`#4d`). Unpicking renumbers footnotes and prunes the bibliography.
- **Reader ↔ Canvas**: opening a source preserves canvas viewport for the return trip. Highlight chips drag out of the Reader onto the canvas.
- **Spine**: drag to reorder; canvas positions never change — only reading order. Numbered badges appear on canvas blocks while open. Export resolves stitches → footnotes → bibliography; loose blocks excluded.
- **Review**: user-invoked only, on a scope (block / region / whole spine). Findings link back — "show" pans/zooms to the object. Dismissible per finding; never blocks export.
- **Keyboard**: ⌘K search; `@` cite palette inside a block; Esc closes block editing / palettes / panels.
- **Persistence**: everything saves as you type ("Saved · 2m ago" in top bar); IndexedDB.
- **Not designed (implement in the same voice)**: PDF import failure, empty search results, Ollama-offline state for Review, loading states. Quiet, instructive, never alarming — no red error banners.

## State Management (suggested)

- `thesis`: id, title, settings (citation style, appearance), canvas viewport.
- `sources[]`: metadata (title, authors, year, publisher, citationKey, file), canvas position, region.
- `highlights[]`: sourceId, page, text anchor, color, optional note.
- `blocks[]`: title/kicker, rich text with sentence-level ids, canvas position, spine position (nullable → "loose"), region.
- `stitches[]`: origin (sourceId | highlightId), target (blockId + sentenceId), type (`cites | supports | contradicts` — extensible), footnote number (derived from spine order).
- `regions[]`: label + bounds (derived hull is fine).
- UI state: active tool, selection (cards/blocks/stitches), open panel (spine/review), open overlays (search/settings/import), zoom level, dark mode.
- Derived: footnote numbering, bibliography, per-source cited counts, review findings.

## Design Tokens

**Light ("Scriptorium")**
- Canvas field: `#F4EFE5` · dot grid `radial-gradient(rgba(42,37,30,.05) 1px, transparent 1px)` 24px/24px (map: 48px, alpha .035)
- Panel/card paper: `#FCF9F2` · writing-block paper: `#FFFDF8`
- Ink: `#2A251E` · secondary `#6B6355` · tertiary `#8A8073` · faint `#A39784` · faintest `#BFB29B`
- Accent (oxblood): `#73302C` · text on accent `#F6EFE2` · accent button shadow `0 1px 3px rgba(89,33,30,.25)`
- Highlight yellow: chip `#F2E19C` · in-text `rgba(242,225,156,.55)` · quote card `#F9EFC2`
- Borders: `rgba(42,37,30,.12)` (hairlines .06–.08) · scrim `rgba(42,37,30,.14–.16)`
- Selection: `1.5px solid #73302C` + `0 0 0 3–4px rgba(115,48,44,.10–.14)`

**Dark ("candlelit study")**
- Field `#211D18` · card `#2A2621` · page/block `#262220`
- Text `#E8E1D4` / prose `#DDD5C6` · secondary `#9B9284` · borders `rgba(232,225,212,.08–.12)`
- Accent: `#C08272` (replaces oxblood everywhere) · highlight `rgba(242,225,156,.13)`

**Typography** (Google Fonts)
- Prose/titles: **EB Garamond** — block prose 13.5px/1.7 (canvas) / 15px/1.8 (editing) / 16px/1.85 (Reader); titles 400–600, 13.5–26px
- UI chrome: **Source Sans 3** — 10–13px; uppercase labels 10–10.5px, 600, letter-spacing .14–.16em
- Citation keys / numbers / kbd: **IBM Plex Mono** — 10.5–12px
- Minimum text size anywhere: 10px (metadata only)

**Radii**: cards 8 · blocks/toolbars/popovers 10 · modals 12 · pills 99
**Shadows**: resting `0 1px 2px rgba(42,37,30,.05)` · popover `0 12px 34px rgba(42,37,30,.2)` · modal `0 18–20px 50–60px rgba(42,37,30,.28–.3)` · panel `-8px 0 24px rgba(42,37,30,.07)`
**Thread**: stroke 1.4px (1.8 selected, 1.2 map), round caps; origin dot r3 filled; anchor circle r2.2 open; supports = doubled path (+.5 opacity twin); contradicts = dashed `6 6`; selected = r9 halo rings + 7px `rgba(115,48,44,.18)` underlay.

## Assets

No raster assets. All iconography is inline SVG in the design file:
- **Logo mark**: nested curved-page strokes in oxblood (see top bars; 64×64 viewBox).
- **Stitch/thread glyph**: dot + curved path (used for Thread tool, cited-highlight chips).
- **Spine glyph**: three horizontal lines + dashed vertical oxblood stitch.
- **Folded-page glyph**: empty state + file chips.
- Misc 16×16 UI icons (plus, import, search, chevrons, drag-handle dots, cursor arrow).
Fonts load from Google Fonts: EB Garamond, Source Sans 3, IBM Plex Mono.

## Files

- `Quire Identity.dc.html` — all 17 design frames (identity `#1a–1c`, canvas `#2a–2d`, rooms `#3a–3f`, flows `#4a–4f`). Open in a browser; use anchor ids to navigate. All styles inline.
- `support.js` — runtime for the design file (lets it render standalone; not part of the design).
- `original-brief.md` — the product brief: positioning, brand metaphor, motion/tone rules, technical constraints, v1 scope exclusions. **Read this first for intent; the mocks are the visual authority.**
