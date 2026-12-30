import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readPages } from '../src/unpick/pdf.ts'
import { parsePaper } from '../src/unpick/parse.ts'
import { rebuild } from '../src/unpick/rebuild.ts'
import { indexPaper } from '../src/unpick/explore.ts'
import { boardGraph, cluster } from '../src/unpick/boardGraph.ts'

// Tiny text-layer PDF, built in memory to exercise the actual PDF.js pipeline.
// content is an array of pages, each containing [x, baseline, ASCII text] rows.
function makePdf(content) {
  const kids = content.map((_, i) => (4 + i * 2) + ' 0 R').join(' ')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' + content.length + ' /Kids [' + kids + '] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  for (const lines of content) {
    const body = lines.map(([x, y, text]) => 'BT /F1 10 Tf ' + x + ' ' + y + ' Td (' + text + ') Tj ET\n').join('')
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (objects.length + 2) + ' 0 R >>')
    objects.push('<< /Length ' + body.length + ' >>\nstream\n' + body + 'endstream')
  }
  let data = '%PDF-1.4\n'
  let xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n'
  for (const [i, obj] of objects.entries()) {
    xref += String(data.length).padStart(10, '0') + ' 00000 n \n'
    data += (i + 1) + ' 0 obj\n' + obj + '\nendobj\n'
  }
  return new Blob([data, xref, 'trailer\n<< /Root 1 0 R /Size ' + (objects.length + 1) + ' >>\nstartxref\n' + data.length + '\n%%EOF\n'])
}

test('orders paired columns, removes running heads and retains blank PDF page anchors', async () => {
  const header = [40, 770, 'Example journal']
  const pairs = Array.from({ length: 7 }, (_, i) => [
    [314, 670 - 13 * i, 'Right line ' + i + ' on another topic.'],
    [40, 670 - 13 * i, 'Left line ' + i + ' contains considerably more detail here.'],
  ]).flat()
  const file = makePdf([[header, ...pairs], [], [header, [40, 690, 'The closing sentence.']]])
  const calls = []
  const pages = await readPages(file, (...args) => calls.push(args))
  assert.deepEqual(calls, [[1, 3], [2, 3], [3, 3]])
  assert.equal(pages[1], '')
  assert.equal(pages[2], 'The closing sentence.')
  assert.doesNotMatch(pages[0], /Example journal/)
  assert.match(pages[0], /Left line 0[\s\S]*Left line 6[\s\S]*Right line 0[\s\S]*Right line 6/)
})

test('rebuilds a grouped PDF citation and keeps its original page and marker', async () => {
  const file = makePdf([
    [[40, 620, 'Introduction'], [40, 590, 'Two groups reported this finding [1, 2].']],
    [[40, 620, 'References'], [40, 590, '[1] Jo Jones. 2021. First paper.'], [40, 565, '[2] Ed Smith. 2022. Second paper.']],
  ])
  let seq = 0
  const project = rebuild(parsePaper(await readPages(file)), prefix => prefix + ++seq, 0)
  assert.equal(project.blocks[0].page, 1)
  assert.deepEqual(project.sources.map(s => s.title), ['First paper', 'Second paper'])
  assert.deepEqual(project.stitches.map(s => s.sourceId), project.sources.map(s => s.id))
  assert.equal(project.stitches[0].origin.marker, '[1, 2]')
  assert.equal(project.stitches[0].sentenceId, project.stitches[1].sentenceId)
})

test('retains source bytes, supports cancellation, rejects excess size and page count', async () => {
  const file = makePdf([[[50, 600, 'Test paper.']]])
  const original = await file.arrayBuffer()
  await assert.rejects(readPages(file, () => { throw Error('Cancelled') }), /Cancelled/)
  assert.deepEqual(await file.arrayBuffer(), original)
  assert.deepEqual(await readPages(file), ['Test paper.'])
  await assert.rejects(readPages({ size: 101 * 1024 * 1024 }), /100 MB/)
  await assert.rejects(readPages(makePdf(Array.from({ length: 501 }, () => []))), /500 pages/)
})

// Optional, local-only integration tests. See unpick-papers.md for the editions.
const fixtures = [
  ['simpson', 11, [35, 49, 60], 1, '[9, 34]', [/Decroos.*Soccer Analytics/, /Watson.*Integrating machine learning/]],
  ['robberechts', 10, [41, 42, 63], 2, '[1, 32]', [/Albert.*Curve ball/, /Pettigrew.*Offensive Productivity/]],
  ['bransen', 25, [10, 12, 12], 10, '[10]', [/Prokhorenkova.*CatBoost/]],
  ['anzer', 15, [48, 36, 55], 2, '(Beshai, 2014)', [/Beshai.*Buckets/]],
  ['decroos', 11, [29, 30, 42], 1, '[1, 5, 20, 21]', [/Altman/, /Caley/, /Lucey/, /Mackay/]],
  ['ezuruike', 72, null, 4, '(Gbolade, 2009)', [/Gbolade.*Inventory of antidiabetic plants/]],
]

const dir = process.env.UNPICK_PAPER_DIR
for (const [name, pageCount, expected, page, marker, targets] of fixtures) {
  test('PDF → parsed citations → editable project · ' + name, { skip: !dir }, async t => {
    const pages = await readPages(new Blob([await readFile(join(dir, name + '.pdf'))]))
    assert.equal(pages.length, pageCount)
    const parsed = parsePaper(pages)
    const groups = parsed.blocks.flatMap(b => b.sentences.flatMap(s => s.citations))
    const counts = [parsed.references.length, groups.length, groups.reduce((n, c) => n + c.keys.length, 0)]
    t.diagnostic('References, markers, target links = ' + counts.join(', ') + '. ' + parsed.warnings.join(' '))
    if (expected) assert.deepEqual(counts, expected)

    let seq = 0
    const project = rebuild(parsed, prefix => prefix + ++seq, 0)
    const sources = new Map(project.sources.map(s => [s.id, s]))
    const blocks = new Map(project.blocks.map(b => [b.id, b]))
    const graph = boardGraph(indexPaper(project.blocks,project.stitches,project.sources))
    assert.equal(graph.total,project.stitches.length)
    const first=cluster(graph)
    assert(first && first.edges.length)
    for(const {sourceId, sentenceId} of project.stitches) {
      const board=cluster(graph,{sentenceId,sourceId})
      assert(board.edges.some(edge=>edge.to===sentenceId && edge.from===sourceId))
    }
    if(name==='ezuruike'){
      assert.equal(graph.total,658)
      assert.equal(first.edges.length,8)
      assert.match(sources.get(first.mostUsed).authors,/Gbolade/)
      assert.deepEqual(first.rows.map(id=>graph.entries.get(id).row.block.page),[2,3,4])
    }
    for (const link of project.stitches) {
      assert.ok(sources.has(link.sourceId))
      assert.ok(blocks.get(link.blockId).sentences.some(s => s.id === link.sentenceId))
      assert.equal(link.type, 'cites')
    }
    const found = project.stitches.filter(link => link.origin.marker === marker && blocks.get(link.blockId).page === page)
    assert.equal(found.length, targets.length)
    found.forEach((link, i) => assert.match(sources.get(link.sourceId).reference.raw, targets[i]))
    t.diagnostic('Rebuilt blocks, citation threads = ' + project.blocks.length + ', ' + project.stitches.length)
  })
}
