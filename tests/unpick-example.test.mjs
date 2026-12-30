import assert from 'node:assert/strict'
import test from 'node:test'
import { anchored } from '../src/unpick/anchors.ts'
import { examplePaper } from '../src/unpick/example.ts'

test('the review excerpt opens on the eight threads shared with the four introduction sources', () => {
  const { index, initial } = examplePaper()
  const [intro, results, preparation] = index.rows
  assert.equal(initial.sentenceId, intro.sentence.id)
  assert.equal(index.refs.get(initial.sourceId).authors, 'Gbolade, A.A.')
  assert.deepEqual(index.uses.get(initial.sourceId), [intro, results, preparation])
  assert.deepEqual(index.rows.map((row) => row.block.page), [2, 3, 4])
  assert.deepEqual(index.rows.map((row) => row.links.length), [4, 10, 1])
  assert.equal(index.refs.size, 11)
  assert.equal(intro.links.reduce((n, link) => n + index.uses.get(link.sourceId).length, 0), 8)
  assert.match(results.sentence.text, /or from primary research papers \(as indicated in Table 1\)\.$/)
  for (const { sentence, links } of index.rows) {
    const segments = anchored(sentence, links)
    assert.equal(segments.map((part) => part.text + part.marker).join(''), sentence.extraction.original)
    assert.ok(links.every((st) => st.type === 'cites' && !st.check && index.refs.has(st.sourceId)))
  }
})

test('reopening the example builds an independent board', () => {
  const first = examplePaper()
  first.index.refs.clear()
  first.index.rows[0].links.length = 0
  const second = examplePaper()
  assert.deepEqual(second.initial, first.initial)
  assert.equal(second.index.refs.size, 11)
  assert.equal(second.index.rows[0].links.length, 4)
})
