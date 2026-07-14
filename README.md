# Quire

Quire is a local-first thesis-production environment for PhD researchers: an infinite spatial canvas where source papers, highlights, and your own writing live together, connected by hand-drawn citation "threads." Dragging a thread from a source (or a highlight inside it) to a sentence in a writing block *is* the citation. Blocks are sequenced on a **Spine** and exported as a properly cited document (.docx / LaTeX / PDF).

Quire is single-user, fully offline, and free to run — no login, no cloud, no account. Optional AI feedback runs on your own machine via a local model (Ollama).

## The idea

- **Not** a reference manager, notes graph, or word processor.
- **The pitch:** your sources and your argument on the same canvas, connected by hand.
- **The signature gesture:** drag-to-cite — an arrow from a source to a sentence that *is* the reference.

### The three object types

1. **Source cards** — an imported PDF with title, authors, year, and highlight count. Opening a card enters the Reader.
2. **Writing blocks** — rich-text prose containers where the thesis is actually written.
3. **Threads** — typed connections (`cites` / `supports` / `contradicts`) from a source or highlight to a specific sentence in a block, producing an inline footnote marker.

## Tech stack

- [React 19](https://react.dev/) + TypeScript, built with [Vite 7](https://vitejs.dev/)
- [@xyflow/react](https://reactflow.dev/) (React Flow) for the infinite pan/zoom canvas
- [pdfjs-dist](https://mozilla.github.io/pdf.js/) for PDF parsing and rendering
- [idb](https://github.com/jakearchibald/idb) for IndexedDB persistence (fully local, no server)
- [docx](https://github.com/dolanmiu/docx) for `.docx` manuscript export
- Self-hosted fonts via `@fontsource` (EB Garamond, Source Sans 3, IBM Plex Mono) — no network dependency at runtime
- Optional local AI (Ollama) for the Review panel and semantic search; the app degrades quietly when it isn't running

## Getting started

```bash
npm install
npm run dev       # start the dev server
npm run build     # type-check and build for production
npm run preview   # preview a production build
```

## Project structure

```
src/
  canvas/      infinite canvas surface, custom React Flow nodes
  components/  shared UI chrome (top bar, glyphs/icons)
  db/          IndexedDB schema and access
  export/      .docx / LaTeX export
  library/     Library view (all sources, thesis switcher)
  model/       data model, derived state (footnotes, bibliography, etc.)
  modals/      import, settings, search, and other overlays
  onboarding/  first-run tour
  pdf/         PDF import/parsing
  reader/      source Reader view (PDF + highlights + annotation)
  review/      pull-based AI review (findings, Ollama integration)
  store/       reactive app store, persistence wiring
  styles/      design tokens (light "Scriptorium" / dark "candlelit study")
```

## Design & product intent

See [`design_handoff_quire/`](./design_handoff_quire) for the full design brief, high-fidelity mockups, and visual identity system that this app implements. [`PROGRESS.md`](./PROGRESS.md) tracks build status stage by stage.
