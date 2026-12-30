import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePaper } from '../src/unpick/parse.ts'

function citations(parsed) {
  return parsed.blocks.flatMap((block) =>
    block.sentences.flatMap((sentence) => {
      for (const citation of sentence.citations) {
        assert.equal(sentence.text.slice(citation.start, citation.end), citation.marker)
        for (const key of citation.keys) assert.ok(parsed.references.some((r) => r.key === key))
      }
      return sentence.citations
    }),
  )
}

test('preserves pages, paragraphs, reading order, and UTF-16 offsets to grouped markers', () => {
  const paper = parsePaper([
    'Abstract: A short overview.\n\n1. Introduction\nThe result 🧭 was reported [1, 2–4]. Others agreed [2].',
    'Methods\nTwo samples (e.g., [1], [3]) were taken.\n\nThe analysis used 1.5 units.\nREFERENCES\n[1] Davis AB. First title. Journal. 2001. doi:10.1234/a.1.\n[2] R. Smith, “Second title,” Journal, 2002.',
    '[3] David M. Blei and John Liu. 2003. Third title.\n[4]A. B. Smith. Fourth title. Journal, 2004.\n\nA APPENDIX\nAdditional readings [4].',
  ])
  assert.deepEqual(
    paper.blocks.map((b) => [b.section, b.page]),
    [
      ['Abstract', 1],
      ['1. Introduction', 1],
      ['Methods', 2],
      ['Methods', 2],
      ['A APPENDIX', 3],
    ],
  )
  assert.equal(
    paper.blocks[1].sentences.map((s) => s.text).join(''),
    'The result 🧭 was reported [1, 2–4]. Others agreed [2].',
  )
  assert.deepEqual(
    citations(paper).map((c) => c.keys),
    [['1', '2', '3', '4'], ['2'], ['1'], ['3'], ['4']],
  )
  assert.deepEqual(
    paper.references.map((r) => r.title),
    ['First title', 'Second title', 'Third title', 'Fourth title'],
  )
  assert.equal(paper.references[0].doi, '10.1234/a.1')
  assert.equal(paper.references[2].authors, 'David M. Blei and John Liu')
  assert.ok(!paper.references[3].raw.includes('APPENDIX'))
  assert.deepEqual(paper.warnings, [])
})

test('matches grouped and narrative author-year citations across wrapped bibliography lines', () => {
  const paper = parsePaper([
    'Background\nPrior surveys (O’Neil et al., 2014; García & Li, 2016, p. 24) were small. García and Li (2016) followed up. O’Neil et al. (2014) also reported this.\n' +
      'Works cited\nO’Neil, C. B.,\nYang, F., and Doe, J. (2014). A long title over\ntwo lines. Research Letters.\nGarcía, M., Li, D., 2016. Another study. A Journal 5, 78–81.',
  ])
  assert.deepEqual(
    paper.references.map((r) => [r.year, r.title]),
    [
      ['2014', 'A long title over two lines'],
      ['2016', 'Another study'],
    ],
  )
  assert.equal(paper.blocks[0].sentences.length, 3)
  assert.deepEqual(
    citations(paper).map((c) => c.keys),
    [['r1', 'r2'], ['r2'], ['r1']],
  )
  assert.deepEqual(paper.warnings, [])
})

test('keeps year suffixes and refuses to guess among duplicate authors and years', () => {
  const paper = parsePaper([
    'See Romero (2019a, b) and Smith (2022). See also (Smith, 2022; Romero, 2019b).\nReferences\n' +
      'Romero, A. (2019a). First study.\nRomero, A. (2019b). Next study.\nSmith, A. (2022). One title.\nSmith, J. (2022). Another title.',
  ])
  const found = citations(paper)
  assert.deepEqual(
    found.map((c) => c.keys),
    [['r1', 'r2'], [], ['r2']],
  )
  assert.equal(found[1].unresolved, true)
  assert.equal(found[2].unresolved, true)
  assert.match(paper.warnings.join(' '), /ambiguous/)
})

test('flags missing and duplicated numbers rather than routing to an arbitrary source', () => {
  const paper = parsePaper([
    'A test [1, 2, 8], then another [3].\nReferences\n[1] A. James. 2015. Alpha.\n[2] A. Brown. 2016. Beta.\n[2] F. Lomas. 2017. Gamma.',
  ])
  assert.deepEqual(
    citations(paper).map((c) => c.keys),
    [['1'], []],
  )
  assert.ok(citations(paper).every((c) => c.unresolved))
  assert.equal(new Set(paper.references.map((r) => r.key)).size, 3)
  assert.match(paper.warnings.join(' '), /Duplicate reference/)
})

test('handles numbered parenthetical references and excludes dates, figure labels and intervals', () => {
  const paper = parsePaper([
    'Methods\nWe compared Figure (1), Table (2), ages (18–65), and 2021–2022 records (07 Apr 2018). The validation followed other work (1, 2).\nBibliography\n1. Smith M. Study one. Journal. 2011.\n2. Reid D. Study two. Journal. 2014.',
  ])
  assert.deepEqual(
    citations(paper).map((c) => c.marker),
    ['(1, 2)'],
  )
})

test('retains body text and uncertain markers when the PDF lacks a reference list', () => {
  const paper = parsePaper([
    '',
    'Results\nAn unknown source [9]. A nonsensical range [1-9999] and a confidence interval [0, 1].',
  ])
  assert.equal(paper.blocks[0].page, 2)
  assert.equal(paper.references.length, 0)
  assert.deepEqual(
    citations(paper).map((c) => c.keys),
    [[]],
  )
  assert.match(paper.warnings.join(' '), /OCR/)
  assert.match(paper.warnings.join(' '), /No reference list/)
  assert.deepEqual(parsePaper(['']).blocks, [])
})

test('groups wrapped headings and tolerates omitted reference headers', () => {
  const paper = parsePaper([
    '3 ANALYSIS OF\nPRIOR WORK\nWe compared two studies [1–2].\n\n[1] Doe AB. A first study. 2020.\n[2] Smith R. Another study. 2021.',
  ])
  assert.equal(paper.blocks[0].section, '3 ANALYSIS OF PRIOR WORK')
  assert.deepEqual(citations(paper)[0].keys, ['1', '2'])
  assert.match(paper.warnings.join(' '), /inferred/)
})

test('avoids numeric data structures and retains legitimate nested bracket citations', () => {
  const paper = parsePaper([
    'The model sets x = [1, 2]. Training uses {"depth": [1,2]}. Two studies (e.g., [1], [2]) agree.\n' +
      'References\n[1] J. Wang. 2019. Quality vs. Quantity: An Example. Published 2019.\n[2] C. Lee. [n.d.]. Another method. Unpublished.',
  ])
  assert.deepEqual(
    citations(paper).map((c) => c.marker),
    ['[1]', '[2]'],
  )
  assert.deepEqual(
    paper.references.map((r) => r.title),
    ['Quality vs. Quantity: An Example', 'Another method'],
  )
  assert.equal(paper.references[1].year, 'n.d.')
})

test('uses explicit coauthors to distinguish shared years and retains partial groups for review', () => {
  const paper = parsePaper([
    'Introduction\nEarlier work (Garcia and Ng, 2010; WHO, 2011) changed. Garcia (2010) is ambiguous. Qureshi (2018) also reported this.\n' +
      'References\nGarcia, M., Jones, K., 2010. Sample.\nGarcia, M., Ng, K., 2010. Another.\nWHO, 2011. A report.\nQ2 Qureshi, S., 2018. Follow-up.',
  ])
  const groups = citations(paper)
  assert.deepEqual(
    groups.map((c) => c.keys),
    [['r2', 'r3'], [], ['r4']],
  )
  assert.equal(groups[1].unresolved, true)
})
