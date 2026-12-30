import assert from 'node:assert/strict'
import test from 'node:test'
import { boardGraph, cluster, moveCard } from '../src/unpick/boardGraph.ts'
import { examplePaper } from '../src/unpick/example.ts'
import { indexPaper } from '../src/unpick/explore.ts'

test('a board only shows real links, while every group member is reachable', () => {
  const { index, initial } = examplePaper()
  const graph = boardGraph(index)
  assert.equal(graph.total, 15)
  const first = cluster(graph, initial)
  assert.equal(first.edges.length, 8)
  assert.equal(first.mostUsed, initial.sourceId)
  assert.equal(first.edges.filter((e) => e.from === first.mostUsed).length, 3)
  for (const [sentenceId, { ids }] of graph.entries) {
    for (const sourceId of ids) {
      const cards = cluster(graph, { sentenceId, sourceId })
      assert(cards.rows.length <= 3 && cards.refs.length <= 4)
      assert(cards.edges.some((e) => e.from === sourceId && e.to === sentenceId))
      for (const edge of cards.edges) assert(graph.entries.get(edge.to).ids.includes(edge.from))
    }
  }
})

test('a stale or repeated card ID never recreates a missing thread', () => {
  const { index, initial } = examplePaper()
  const graph = boardGraph(index)
  const start = cluster(graph, initial)
  const moved = moveCard(start.refs, 0, 1)
  assert.notEqual(moved[0], start.refs[0])
  assert.deepEqual(cluster(graph, { ...initial, sources: moved }).refs, moved)
  assert.equal(moveCard(moved, 0, -1), moved)
  index.refs.delete(initial.sourceId)
  const changed = boardGraph(index)
  const result = cluster(changed, {
    sentenceId: 'removed',
    sourceId: 'removed',
    sources: [...moved, ...moved],
    passages: ['removed'],
  })
  assert(!result.refs.includes(initial.sourceId))
  assert.equal(result.refs.length, new Set(result.refs).size)
  assert.equal(changed.total, 12)
  assert.equal(cluster(boardGraph(indexPaper([], [], []))), undefined)
})

test('sparse adjacent passages share a single source card without changing manuscript order', () => {
  const sentences = ['a', 'b', 'c'].map((id) => ({ id, text: 'Extracted passage ' + id }))
  const index = indexPaper(
    [{ id: 'body', kicker: 'Text', sentences }],
    sentences.map((s) => ({
      sentenceId: s.id,
      sourceId: s.id === 'a' ? 'one' : 'two',
    })),
    [{ id: 'one' }, { id: 'two' }],
  )
  const graph = boardGraph(index)
  const focus = cluster(graph, { sentenceId: 'a', passages: ['c', 'a'] })
  assert.deepEqual(focus.refs, ['one', 'two'])
  assert.deepEqual(focus.rows, ['c', 'a', 'b'])
  assert.equal(focus.edges.length, 3)
  assert.deepEqual(graph.keys, ['a', 'b', 'c'])
})
