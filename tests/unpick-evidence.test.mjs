import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { closest, findPassages, identityHint, passages, validCheck } from '../src/unpick/evidence.ts'

const pages = [
  'Light improves seedling growth. Germination varies between sites.',
  '',
  'Germination rates were lower on the northern\nslope.\n\nDrought re-\nsistance varied, too.',
]

test('rank only actual, single-page passages and preserve page numbering through blank pages', () => {
  const items = passages(pages)
  const [top] = closest(items, 'Are germination rates higher on the northern slope?')
  assert.equal(top.page, 3)
  assert.ok(top.text.includes('lower'))
  assert.ok(items.every((p) => pages[p.page - 1].includes(p.text)))
  assert.deepEqual(closest(items, 'Unrelated claims about clouds [1, 2]'), [])
  assert.deepEqual(findPassages(items, 'nórthern slope', 3), [top])
  assert.equal(findPassages(items, 'germination', 1).length, 1)
  assert.equal(findPassages(items, 'drought resistance').length, 1)
  assert.deepEqual(findPassages(items, '', 2), [])
})

test('PDF identity hints distinguish weak matches from DOI or title overlaps', () => {
  const source = { doi: 'https://doi.org/10.9999/ABC', title: 'Patterns of alpine seedling growth' }
  assert.match(identityHint(source, 'Other research'), /No clear/)
  assert.match(identityHint(source, 'Fine-scale patterns of alpine seedling growth'), /title words/)
  assert.match(identityHint(source, 'doi 10.9999/abc'), /contains the cited DOI/)
})

test('a decision requires matching source, passage, locator, sentence and verdict', () => {
  const sentence = { id: 'a', text: 'Seedlings grow more rapidly under light.' }
  const highlight = { id: 'b', text: 'Light improves seedling growth.', sourceId: 'c', page: 1 }
  const stitch = {
    sourceId: 'c',
    sentenceId: 'a',
    highlightId: 'b',
    type: 'supports',
    check: { verdict: 'supports', text: sentence.text, passage: highlight.text, checkedAt: Date.now() },
  }
  assert.equal(validCheck(stitch, sentence, highlight), true)
  assert.equal(validCheck({ ...stitch, check: undefined }, sentence, highlight), false)
  assert.equal(validCheck({ ...stitch, type: 'contradicts' }, sentence, highlight), false)
  assert.equal(validCheck(stitch, { ...sentence, text: 'A different claim.' }, highlight), false)
  for (const patch of [{ id: 'z' }, { sourceId: 'd' }, { text: 'Changed.' }, { page: 0 }])
    assert.equal(validCheck(stitch, sentence, { ...highlight, ...patch }), false)
  assert.equal(
    validCheck(
      { ...stitch, type: 'cites', check: { ...stitch.check, verdict: 'insufficient' } },
      sentence,
      highlight,
    ),
    true,
  )
})

// The optional published-paper fixture set is supplied locally. Do not redistribute the articles.
const dir = process.env.UNPICK_PAPER_DIR
test('trace two real papers to their shared Decroos reference', { skip: !dir }, async () => {
  const { readPages } = await import('../src/unpick/pdf.ts')
  const { parsePaper } = await import('../src/unpick/parse.ts')
  const read = async (name) => readPages(new Blob([await readFile(join(dir, name + '.pdf'))]))
  const source = await read('decroos')
  const items = passages(source)
  assert.ok(items.length > 0 && items.every((p) => source[p.page - 1].includes(p.text)))
  for (const [name, key, count] of [
    ['bransen', '6', 2],
    ['simpson', '10', 4],
  ]) {
    const paper = parsePaper(await read(name))
    const ref = paper.references.find((r) => r.key === key)
    assert.match(ref.title, /Actions speak louder than goals/i)
    assert.doesNotMatch(identityHint(ref, source[0]), /No clear/)
    const sentences = paper.blocks.flatMap((b) =>
      b.sentences.filter((s) => s.citations.some((c) => c.keys.includes(key))),
    )
    assert.equal(sentences.length, count)
    for (const t of sentences) {
      const suggestions = closest(items, t.text)
      assert.ok(suggestions.length > 0)
      for (const term of ['VAEP', 'SPADL']) {
        if (t.text.includes(term)) assert.ok(suggestions.some((p) => p.text.includes(term)))
      }
    }
  }
})
