import { Document, FootnoteReferenceRun, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import type { AppState } from '../store'
import { compose } from './manuscript'
function download(blob: Blob, title: string, ext: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = (title.replace(/[^\p{L}\p{N}]+/gu, '-') || 'Tokasi') + '.' + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
export async function exportDocx(state: AppState) {
  const m = compose(state)
  const footnotes: Record<number, { children: Paragraph[] }> = {}
  const children = [new Paragraph({ text: m.title, heading: HeadingLevel.TITLE })]
  for (const section of m.sections) {
    if (section.kicker) children.push(new Paragraph({ text: section.kicker, heading: HeadingLevel.HEADING_2 }))
    const runs: (TextRun | FootnoteReferenceRun)[] = []
    for (const r of section.runs) {
      r.text.split('\n').forEach((text, i) => runs.push(new TextRun({ text, break: i ? 1 : 0 })))
      if (r.number && r.note) {
        runs.push(new FootnoteReferenceRun(r.number))
        footnotes[r.number] = { children: [new Paragraph(r.note)] }
        if (r.after) runs.push(new TextRun(r.after))
      }
    }
    children.push(new Paragraph({ children: runs }))
  }
  if (m.entries.length)
    children.push(
      new Paragraph({ text: m.heading, heading: HeadingLevel.HEADING_2 }),
      ...m.entries.map((t) => new Paragraph(t)),
    )
  const doc = new Document({ footnotes, sections: [{ children }] })
  download(await Packer.toBlob(doc), m.title, 'docx')
}
function escape(s: string) {
  return s.replace(
    /[\\{}$&#%_^~]/g,
    (c) => ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' })[c] ?? '\\' + c,
  )
}
export function exportLatex(state: AppState) {
  const m = compose(state)
  const lines = [
    '\\documentclass[12pt]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\title{' + escape(m.title) + '}',
    '\\date{}',
    '\\begin{document}',
    '\\maketitle',
  ]
  for (const section of m.sections) {
    lines.push(
      '\\section*{' + escape(section.kicker) + '}',
      section.runs
        .map((r) => escape(r.text) + (r.note ? '\\footnote{' + escape(r.note) + '}' + escape(r.after) : ''))
        .join(''),
      '',
    )
  }
  if (m.entries.length) lines.push('\\section*{' + m.heading + '}', ...m.entries.map((x) => escape(x) + '\\par'))
  lines.push('\\end{document}')
  download(new Blob([lines.join('\n')], { type: 'application/x-tex' }), m.title, 'tex')
}
export function printPdf(state: AppState) {
  const m = compose(state)
  const sheet = document.createElement('article')
  sheet.id = 'printout'
  function add(parent: HTMLElement, tag: string, text: string) {
    const el = document.createElement(tag)
    el.textContent = text
    parent.append(el)
    return el
  }
  add(sheet, 'h1', m.title)
  const notes: string[] = []
  for (const s of m.sections) {
    add(sheet, 'h2', s.kicker)
    const p = add(sheet, 'p', '')
    for (const r of s.runs) {
      p.append(r.text)
      if (r.note) {
        add(p, 'sup', String(r.number))
        notes.push(r.number + '. ' + r.note)
        p.append(r.after)
      }
    }
  }
  if (notes.length) {
    add(sheet, 'h2', 'Notes')
    notes.forEach((n) => add(sheet, 'p', n))
  }
  if (m.entries.length) {
    add(sheet, 'h2', m.heading)
    m.entries.forEach((n) => add(sheet, 'p', n))
  }
  document.body.append(sheet)
  window.addEventListener('afterprint', () => sheet.remove(), { once: true })
  window.print()
}
