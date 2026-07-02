import type { CitationStyle, Highlight, Source } from '../model/types'

export const CITATION_STYLES: Record<CitationStyle, { label: string; menuLabel: string; tag?: string }> = {
  chicago: { label: 'Chicago 17th — notes & bibliography', menuLabel: 'Chicago 17th', tag: 'the humanities default' },
  apa: { label: 'APA 7th — author–date', menuLabel: 'APA 7th' },
  mla: { label: 'MLA 9th — works cited', menuLabel: 'MLA 9th' },
}

/** Footnote text for a stitch (Chicago-style notes; APA/MLA use parenthetical form). */
export function formatFootnote(source: Source, highlight: Highlight | undefined, style: CitationStyle): string {
  const page = highlight ? `, ${highlight.page}` : ''
  switch (style) {
    case 'chicago':
      return `${source.authors}, ${source.title} (${source.publisher ?? source.journal ?? ''}, ${source.year})${page}.`
    case 'apa':
      return `(${source.authors}, ${source.year}${highlight ? `, p. ${highlight.page}` : ''})`
    case 'mla':
      return `(${source.authors}${highlight ? ` ${highlight.page}` : ''})`
  }
}

/** Bibliography / references / works-cited entry. */
export function formatBibliography(source: Source, style: CitationStyle): string {
  switch (style) {
    case 'chicago':
      return `${source.authors}. ${source.title}. ${source.publisher ?? source.journal ?? ''}, ${source.year}.`
    case 'apa':
      return `${source.authors} (${source.year}). ${source.title}. ${source.publisher ?? source.journal ?? ''}.`
    case 'mla':
      return `${source.authors}. ${source.title}. ${source.publisher ?? source.journal ?? ''}, ${source.year}.`
  }
}

export function bibliographyHeading(style: CitationStyle): string {
  return style === 'apa' ? 'References' : style === 'mla' ? 'Works Cited' : 'Bibliography'
}
