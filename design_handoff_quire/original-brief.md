# Quire — Claude Design Brief

## What Quire is

Quire is a local-first thesis-production environment for PhD researchers. It is a spatial canvas where source papers, notes, highlights, and the researcher's own writing live together as objects in one territory. Citations are made by physically dragging an arrow from a source (or a highlighted passage inside it) to a sentence in a writing block. When the work is ready, blocks are threaded onto a "spine" and exported as a properly cited linear document.

A quire is a gathering of folded pages before they are bound into a book. That is the product in one word: gathered, unbound material on its way to becoming a bound thesis.

Quire is single-user, fully offline, and free to run. There is no login, no cloud, no account. AI assistance runs on the user's own machine via a local model.

## Who it's for

PhD-level researchers producing a long-form, heavily cited document (thesis, dissertation, literature review). The design should assume a serious, focused user who lives in this tool for hours at a time across multiple years. This is not a note-taking toy; it is a workshop.

## Positioning

- Not a reference manager (Zotero), not a notes graph (Obsidian), not a word processor (Word/Scrivener).
- The one-line pitch: **your sources and your argument on the same canvas, connected by hand.**
- The signature gesture is **drag-to-cite**: an arrow from source to sentence that *is* the reference.

## Brand identity

**Metaphor: bookbinding.** The visual language draws from the physical craft of making books — folded signatures, binding thread, vellum, the sewing of loose gatherings into a spine. This should be felt, not literal or skeuomorphic.

- **Arrows are thread.** Connection lines should feel like fine binding thread — slender, slightly organic curves, not rigid engineering splines. Edge types (cites / supports / contradicts) are distinguished by subtle treatment (e.g. solid, doubled, barbed or dashed) and hue, never by loud color-coding.
- **Cards are folded paper.** Source cards can carry the faintest suggestion of a folded sheet — a crease, a deckle edge, a corner. Restraint is everything; this must still read as modern software.
- **The spine is literal.** The sequencing panel where blocks are threaded into chapter order is called the Spine and can visually echo a book's sewn spine — blocks as signatures stitched in order.

**Mood:** a quiet scriptorium with modern tooling. Calm, warm, precise. Closer to a fine stationery brand than a SaaS dashboard. Generous negative space — the canvas is the hero and must feel like open territory, not chrome.

**Color direction:** warm paper neutrals as the field (unbleached paper, warm ivory — not stark white), with ink-dark text (near-black with warmth, not pure #000). One accent drawn from bookbinding materials — suggest a deep bookcloth colour such as oxblood, bottle green, or indigo — used sparingly for the active arrow, selection states, and primary actions. Highlights inside PDFs use a classic translucent scholar's palette (soft yellow default, with 3–4 alternates). Dark mode: a candlelit-study feel — deep warm charcoal, not blue-black.

**Typography:** a two-voice system. A quietly characterful serif for writing-block prose and titles (the user's thesis should look like scholarship as they write it), and a clean humanist sans for UI chrome, metadata, and labels. Monospace only for citation keys/BibTeX. Reading comfort at long durations is the top requirement.

**Logo direction:** a mark built from the quire itself — a folded gathering of pages viewed edge-on, or a single stitch of thread through folded sheets. Should reduce cleanly to a favicon.

## The three object types

1. **Source cards** — an uploaded PDF, note, or textbook. Card face shows title, authors, year, and a highlight count. Cards are compact by default and never dominate the canvas. Opening a card enters the Reader.
2. **Writing blocks** — rich-text prose containers of any length (a paragraph to a section). This is where the thesis is actually written, in the serif voice. Blocks show a subtle word count and can be titled.
3. **Arrows (thread)** — typed connections: **cites**, **supports**, **contradicts** (design the system to admit more types later). An arrow can originate from a whole card *or from a specific highlight within it*, and anchors to a specific sentence in a writing block. The anchored sentence carries a small inline citation marker.

## Core screens & surfaces

### 1. The Canvas (home)
An infinite, pannable, zoomable field holding cards, blocks, and thread. Requirements:
- A minimal floating toolbar (add block, import source, arrow mode, review).
- A zoomed-out "map" state where blocks and cards abstract into legible shapes — the thesis seen as territory.
- Region labelling: lightweight way to name an area of canvas (e.g. "Chapter 3 lit", "Methodology") without formal containers.
- Selection, multi-select, and tidy alignment affordances that stay out of the way.
- Empty state: a single sheet of folded paper and a short invitation — importing your first paper or writing your first block. Warm, not corporate.

### 2. Drag-to-cite (the signature interaction)
Design this moment with the most care in the product:
- Drag begins from a card edge or a highlight chip; a thread pays out from the origin, following the cursor with slight physical weight.
- As the thread crosses a writing block, sentences become individually targetable — the hovered sentence underlines softly.
- On drop: a small, quiet type-picker (cites / supports / contradicts) appears at the anchor; the thread settles into its final curve; the sentence gains its inline marker.
- The whole interaction should feel like sewing a stitch — deliberate, satisfying, quick.

### 3. The Reader (inside a source card)
A focused PDF reading view with an annotation layer:
- Text selection creates highlights (colour choice, optional note attached to a highlight).
- Every highlight appears as a chip in a margin rail; chips are draggable straight onto the canvas / into arrow creation.
- A back-to-canvas affordance that preserves the user's canvas position.
- Show which highlights are already cited somewhere (a tiny stitch mark), so the user can see used vs. unused material at a glance.

### 4. The Spine
A side panel (expandable to full view) where writing blocks are threaded into linear order:
- Drag blocks from canvas into an ordered sequence; nested levels for chapters/sections.
- Visual language of signatures stitched onto a spine.
- Blocks not yet placed on the spine are visibly "loose gatherings."
- From here: **Export** — compiles the spine into a linear document, resolving every arrow into a formatted citation and generating the bibliography. Export formats: .docx, LaTeX, PDF. Citation style selector (APA, Harvard, Chicago, etc.).

### 5. Review (pull-based AI feedback)
Invoked by the user on a scope: one block, a canvas region, or the whole spine. Never interrupts unprompted.
- Results arrive in a calm side panel, framed as marginalia from a careful reader — not a red-pen grade.
- Feedback leans on the graph: orphan sources never linked, claims with no supporting thread, *contradicts* arrows never addressed in prose, citation-density observations, structural gaps in the spine.
- Each finding links back to the exact object on canvas (clicking pans/zooms to it).
- A small, honest status line indicates the local model in use. If the model is unavailable (Ollama not running), a gentle instructive state — never a scary error.

### 6. Library
A simple list/grid of all imported sources with search (keyword + semantic), metadata editing, and DOI lookup for clean citation data. Secondary surface; the canvas is home.

## Motion & feel

- Motion is minimal and physical: threads settle with a slight relax; cards ease; the canvas glides. Nothing bounces.
- Panning/zooming must feel instant and native-quality — this is the product's floor.
- Long-session comfort over spectacle in every trade-off.

## Tone of voice

Quiet, literate, encouraging. The product speaks like a good supervisor's better half: precise, warm, never gamified. No streaks, no confetti, no exclamation marks.

## Technical context for design (constraints, not the brief's job to solve)

- React web app, desktop-first (built for a Mac mini + external display; design at generous desktop widths, no mobile in v1).
- Canvas built on an infinite-canvas library (tldraw SDK or React Flow class); PDF rendering via PDF.js; persistence in IndexedDB.
- AI runs locally via Ollama (8B-class model + local embeddings). No network dependency anywhere in the core experience.
- Single user, no auth, no sharing in v1.

## Out of scope for v1 (do not design)

- Automatic decomposition of papers into claim nodes (v2).
- Collaboration, sync, accounts, mobile.
- Continuous/push AI feedback.
- Reference import from Zotero/Mendeley (v2 nicety).

## Deliverables requested

1. Visual identity: logo mark, palette, type system, thread/arrow language, card and block styling.
2. High-fidelity designs for: Canvas (populated + empty), drag-to-cite interaction states, Reader with annotation rail, Spine panel + export flow, Review panel, Library.
3. The zoomed-out canvas "map" state.
4. Dark mode for Canvas and Reader.
