import {
  Document,
  FootnoteReferenceRun,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx'
import type { AppState } from '../store'
import { citedSources, footnoteNumbers, spineBlocks } from '../model/derive'
import { bibliographyHeading, formatBibliography, formatFootnote } from './cite'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function safeName(title: string, ext: string) {
  const base = (title || 'untitled-thesis').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${base}.${ext}`
}

/**
 * Resolve the spine into a linear manuscript: stitches → footnotes →
 * bibliography. Loose blocks stay behind; reserved slots are skipped.
 */
export async function exportDocx(state: AppState) {
  const style = state.thesis.citationStyle
  const numbers = footnoteNumbers(state)
  const blocks = spineBlocks(state).filter((b) => !b.reserved)

  const footnotes: Record<number, { children: Paragraph[] }> = {}
  for (const st of state.stitches) {
    const n = numbers.get(st.id)
    if (n === undefined) continue
    const source = state.sources.find((s) => s.id === st.sourceId)
    if (!source) continue
    const highlight = state.highlights.find((h) => h.id === st.highlightId)
    footnotes[n] = { children: [new Paragraph({ text: formatFootnote(source, highlight, style) })] }
  }

  const children: Paragraph[] = [
    new Paragraph({ text: state.thesis.title || 'Untitled thesis', heading: HeadingLevel.TITLE }),
  ]

  for (const block of blocks) {
    children.push(new Paragraph({ text: block.kicker, heading: HeadingLevel.HEADING_2, spacing: { before: 360 } }))
    const runs: (TextRun | FootnoteReferenceRun)[] = []
    for (const sentence of block.sentences) {
      runs.push(new TextRun(sentence.text))
      const fns = state.stitches
        .filter((st) => st.blockId === block.id && st.sentenceId === sentence.id)
        .map((st) => numbers.get(st.id))
        .filter((n): n is number => n !== undefined)
        .sort((a, b) => a - b)
      for (const n of fns) runs.push(new FootnoteReferenceRun(n))
    }
    children.push(new Paragraph({ children: runs }))
  }

  children.push(
    new Paragraph({ text: bibliographyHeading(style), heading: HeadingLevel.HEADING_2, spacing: { before: 480 } }),
  )
  for (const source of citedSources(state)) {
    children.push(new Paragraph({ text: formatBibliography(source, style), spacing: { after: 120 } }))
  }

  const doc = new Document({
    footnotes,
    styles: {
      default: {
        document: { run: { font: 'EB Garamond', size: 24 } },
      },
    },
    sections: [{ children }],
  })

  const blob = await Packer.toBlob(doc)
  download(blob, safeName(state.thesis.title, 'docx'))
}

const texEscape = (s: string) =>
  s.replace(/[\\{}$&#%_^~]/g, (c) => ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' })[c] ?? `\\${c}`)

/** LaTeX export — same resolution, plain article class with \footnote and thebibliography. */
export function exportLatex(state: AppState) {
  const style = state.thesis.citationStyle
  const numbers = footnoteNumbers(state)
  const blocks = spineBlocks(state).filter((b) => !b.reserved)
  const lines: string[] = [
    '\\documentclass[12pt]{article}',
    '\\usepackage[utf8]{inputenc}',
    `\\title{${texEscape(state.thesis.title || 'Untitled thesis')}}`,
    '\\begin{document}',
    '\\maketitle',
  ]
  for (const block of blocks) {
    lines.push(`\\section*{${texEscape(block.kicker)}}`)
    let para = ''
    for (const sentence of block.sentences) {
      para += texEscape(sentence.text)
      const sts = state.stitches
        .filter((st) => st.blockId === block.id && st.sentenceId === sentence.id)
        .sort((a, b) => (numbers.get(a.id) ?? 0) - (numbers.get(b.id) ?? 0))
      for (const st of sts) {
        if (!numbers.has(st.id)) continue
        const source = state.sources.find((s) => s.id === st.sourceId)
        if (!source) continue
        const highlight = state.highlights.find((h) => h.id === st.highlightId)
        para += `\\footnote{${texEscape(formatFootnote(source, highlight, style))}}`
      }
    }
    lines.push(para, '')
  }
  const cited = citedSources(state)
  if (cited.length > 0) {
    lines.push(`\\begin{thebibliography}{${cited.length}}`)
    for (const source of cited) lines.push(`\\bibitem{${source.citationKey.replace(/^@/, '')}} ${texEscape(formatBibliography(source, style))}`)
    lines.push('\\end{thebibliography}')
  }
  lines.push('\\end{document}', '')
  download(new Blob([lines.join('\n')], { type: 'application/x-tex' }), safeName(state.thesis.title, 'tex'))
}
