import type { CitationStyle } from '../model/types'

export const CITATION_STYLES: Record<CitationStyle, { label: string; menuLabel: string; tag?: string }> = {
  chicago: { label: 'Chicago 17th — notes & bibliography', menuLabel: 'Chicago 17th', tag: 'the humanities default' },
  apa: { label: 'APA 7th — author–date', menuLabel: 'APA 7th' },
  mla: { label: 'MLA 9th — works cited', menuLabel: 'MLA 9th' },
}

export function bibliographyHeading(style: CitationStyle): string {
  return style === 'apa' ? 'References' : style === 'mla' ? 'Works Cited' : 'Bibliography'
}
