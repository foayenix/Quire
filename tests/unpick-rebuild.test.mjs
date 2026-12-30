import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePaper } from '../src/unpick/parse.ts'
import { rebuild, suggestClause } from '../src/unpick/rebuild.ts'
import { anchored, exportLines } from '../src/unpick/anchors.ts'
import { indexPaper, needsReview, roleOf } from '../src/unpick/explore.ts'

function project(body) {
  let i = 0
  const parsed = parsePaper([
    body +
      '\nReferences\n[1] Wang R. Mapping autumn rainfall. Journal. 2021.\n[2] Patel P. Mapping winter snowfall. Journal. 2023.',
  ])
  return rebuild(parsed, (prefix) => prefix + '-' + ++i, 12)
}

test('trace and reverse trace stay bidirectional, ordered and separate from evidence judgements', () => {
  const { blocks, stitches, sources } = project(
    'Introduction\nBoth surveys report changes [1, 2].\nDiscussion\nRainfall fell [1].',
  )
  const index = indexPaper(blocks, stitches, sources)
  assert.equal(index.rows.length, 2)
  assert.equal(index.rows[0].links.length, 2)
  assert.deepEqual(
    index.uses.get(sources[0].id).map((r) => r.block.kicker),
    ['Introduction', 'Discussion'],
  )
  assert.deepEqual([...index.sections.keys()].map(roleOf), ['Context', 'Interpretation'])
  assert.ok(stitches.every((st) => st.type === 'cites' && !st.check))
  assert.equal(index.rows[0].sentence.text, 'Both surveys report changes.')
  assert.equal(index.rows[0].sentence.extraction.original, 'Both surveys report changes [1, 2].')
})

test('separate clause markers stay at their own positions and only unambiguous hints are offered', () => {
  const { blocks, stitches } = project('Rainfall changed in autumn [1], while snowfall rose in winter [2].')
  const sentence = blocks[0].sentences[0]
  const parts = anchored(sentence, stitches)
  assert.equal(parts.map((p) => p.text + p.marker).join(''), sentence.extraction.original)
  const runs = exportLines(sentence, stitches)
  assert.deepEqual(
    runs.map((p) => p.text),
    ['Rainfall changed in autumn', ', while snowfall rose in winter.'],
  )
  assert.equal(runs[1].refs[0].sourceId, stitches[1].sourceId)
  assert.match(suggestClause(sentence.text, 'Mapping autumn rainfall'), /autumn/)
  assert.equal(suggestClause(sentence.text, 'Mapping autumn rainfall and winter snowfall'), undefined)
  assert.equal(anchored(sentence, [stitches[0]]), undefined)
  assert.equal(anchored(sentence, [{ ...stitches[0], reviewText: 'Changed' }, stitches[1]]), undefined)
})

test('an unresolved group stays visible without duplicating part of it as a managed citation', () => {
  const { blocks, stitches, sources } = project('One claim [1, 4]. A second [2].')
  const index = indexPaper(blocks, stitches, sources)
  assert.equal(index.rows[0].links.length, 0)
  assert.equal(needsReview(index.rows[0]), true)
  assert.match(index.rows[0].sentence.text, /\[1, 4\]/)
  assert.equal(stitches.length, 1)
})

test('consecutive markers export as one cluster while preserving their original wording for inspection', () => {
  const { blocks, stitches } = project('Several reports [1], [2] agree.')
  const runs = exportLines(blocks[0].sentences[0], stitches)
  assert.equal(runs[0].refs.length, 2)
  assert.equal(runs[1].text, ' agree.')
})
