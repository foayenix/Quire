import { getState, setState, setUI, type AppState } from '../store'
import type { ReviewFinding } from '../model/types'
import { footnoteNumbers, highlightCount } from '../model/derive'
import { ollamaAvailableModel, ollamaGenerate } from './ollama'

/**
 * Review — margin notes from a skeptical committee member. Findings are
 * derived from the actual thread graph; a local model (Ollama), when
 * present, rewrites each observation in a closer reading. Nothing here
 * blocks export, and nothing raises an error state.
 */

export type ReviewScope = { kind: 'all' } | { kind: 'block'; blockId: string }

// Avoid retaining copies of discarded prose in project metadata.
function promptKey(f: ReviewFinding) {
  const value = JSON.stringify([f.title, f.quote, f.observation])
  let code = 0
  for (let i = 0; i < value.length; i++) code = (Math.imul(31, code) + value.charCodeAt(i)) | 0
  return f.id + '-' + code
}

function blockShort(kicker: string): string {
  const [no, title] = kicker.split(' — ')
  return title ? `${no} · ${title}` : no
}

function deriveFindings(s: AppState, scope: ReviewScope): ReviewFinding[] {
  const findings: ReviewFinding[] = []
  const inScope = (blockId: string) => scope.kind === 'all' || scope.blockId === blockId

  for (const st of s.stitches) {
    if (!st.reviewText || !inScope(st.blockId)) continue
    const block = s.blocks.find((b) => b.id === st.blockId)
    if (!block) continue
    findings.push({
      id: 'edited-' + st.id,
      category: 'Edited citations',
      objectId: block.id,
      objectKind: 'block',
      title: blockShort(block.kicker),
      quote: st.reviewText,
      observation:
        'The original sentence changed. Check the source and confirm or move the citation before exporting.',
      dismissed: false,
    })
  }

  // --- Citation checks ---
  for (const block of s.blocks) {
    if (block.reserved || !inScope(block.id) || !block.sentences.some((t) => t.text.trim())) continue
    const blockStitches = s.stitches.filter((st) => st.blockId === block.id)
    if (blockStitches.length === 0 && block.sentences.length > 0) {
      const longest = [...block.sentences].sort((a, b) => b.text.length - a.text.length)[0]
      findings.push({
        id: `claim-none-${block.id}`,
        category: 'Citation checks',
        objectId: block.id,
        objectKind: 'block',
        title: blockShort(block.kicker),
        quote: `“…${longest.text.trim().replace(/^[,;—\s]+|[.,;\s]+$/g, '')}…”`,
        observation: 'This section has no linked source. Is it your observation, or would a reader need evidence?',
        pillLabel: 'check citation',
        dismissed: false,
      })
      continue
    }
    // a block that closes on a substantial claim with no stitch behind it
    const stitched = new Set(blockStitches.map((st) => st.sentenceId))
    const substantive = block.sentences.filter((x) => x.text.trim().length > 3)
    for (const candidate of substantive.filter((t) => !stitched.has(t.id) && t.text.trim().length > 40)) {
      const nearby = s.sources.filter(
        (src) =>
          block.region &&
          src.region === block.region &&
          highlightCount(s, src.id) > 0 &&
          !s.stitches.some((st) => st.sourceId === src.id),
      )
      findings.push({
        id: `claim-sent-${block.id}-${candidate.id}`,
        category: 'Citation checks',
        objectId: block.id,
        objectKind: 'block',
        title: blockShort(block.kicker),
        quote: `“…${candidate.text.trim().replace(/^[,;—\s]+|[,;\s]+$/g, '')}”`,
        observation: nearby.length
          ? `Check whether this passage needs a citation. ${nearby[0].authors} is on your canvas, ${highlightCount(s, nearby[0].id)} highlights unspent.`
          : 'Check whether this passage needs a citation.',
        pillLabel: 'check citation',
        dismissed: false,
      })
    }
  }
  // contradicts-stitches that float on the card, not a passage — the reader
  // will ask where exactly the disagreement lives
  const numbers = footnoteNumbers(s)
  for (const st of s.stitches) {
    if (st.highlightId || st.type !== 'contradicts' || !inScope(st.blockId)) continue
    const block = s.blocks.find((b) => b.id === st.blockId)
    const source = s.sources.find((x) => x.id === st.sourceId)
    if (!block || !source) continue
    const n = numbers.get(st.id)
    if (highlightCount(s, source.id) === 0) continue
    findings.push({
      id: `claim-float-${st.id}`,
      category: 'Citation checks',
      objectId: block.id,
      objectKind: 'block',
      title: blockShort(block.kicker),
      observation: `${n !== undefined ? `Footnote ${n}` : 'A stitch'} points at ${source.authors.split(/,|&/)[0].trim()}, but no highlight is attached — the stitch floats on the card, not a passage.`,
      dismissed: false,
    })
  }

  // --- Leaning on one voice (per region) ---
  if (scope.kind === 'all') {
    for (const region of [...s.regions, { id: undefined, label: 'Unfiled blocks' }]) {
      if (region.id === 'unsorted') continue
      const regionBlocks = new Set(s.blocks.filter((b) => b.region === region.id).map((b) => b.id))
      const regionStitches = s.stitches.filter((st) => regionBlocks.has(st.blockId))
      if (regionStitches.length < 4) continue
      const bySource = new Map<string, number>()
      for (const st of regionStitches) bySource.set(st.sourceId, (bySource.get(st.sourceId) ?? 0) + 1)
      const [topId, topN] = [...bySource.entries()].sort((a, b) => b[1] - a[1])[0]
      if (topN < 2 || topN / regionStitches.length < 0.4) continue
      const top = s.sources.find((x) => x.id === topId)
      if (!top) continue
      const others = s.sources.filter(
        (x) => x.region === region.id && x.id !== topId && !s.stitches.some((st) => st.sourceId === x.id),
      )
      const otherHl = others.reduce((sum, x) => sum + highlightCount(s, x.id), 0)
      findings.push({
        id: `voice-${region.id}-${topId}`,
        category: 'Leaning on one voice',
        objectId: topId,
        objectKind: 'source',
        title: `${region.label.split(' · ')[0]} · ${top.authors.split(/,|&/)[0].trim()} ${top.year}`,
        observation: `${topN} of the ${region.label.split(' · ')[0].toLowerCase()}'s ${regionStitches.length} stitches lead to one paper.${
          others.length
            ? ` ${others
                .map((o) => o.authors.split(/,|&/)[0].trim())
                .slice(0, 2)
                .join(
                  ' and ',
                )} ${others.length > 1 ? 'are' : 'is'} on the canvas with ${otherHl} highlights ${others.length > 1 ? 'between them' : 'waiting'}.`
            : ''
        }`,
        pillLabel: `${topN} of ${regionStitches.length} stitches lead here`,
        dismissed: false,
      })
    }
  }

  // --- Unspent reading ---
  if (scope.kind === 'all') {
    for (const source of s.sources) {
      const hl = highlightCount(s, source.id)
      if (hl < 2) continue
      if (s.stitches.some((st) => st.sourceId === source.id)) continue
      findings.push({
        id: `unspent-${source.id}`,
        category: 'Unspent reading',
        objectId: source.id,
        objectKind: 'source',
        title: source.title,
        observation: `${hl} highlights, none cited. Either it belongs ${source.region ? `in ${s.regions.find((r) => r.id === source.region)?.label.split(' · ')[0] ?? 'a chapter'}` : 'somewhere'}, or it can leave the canvas with a clear conscience.`,
        dismissed: false,
      })
    }
  }

  return findings
}

/** Ask the local model to rewrite an observation as one quiet marginal note. */
async function narrate(model: string, f: ReviewFinding): Promise<string> {
  const prompt = `You are a careful, kind doctoral supervisor writing one-sentence margin notes. Rewrite the following observation about a thesis draft as a single calm sentence (max 25 words). No exclamation marks, no praise, no preamble — just the note.\n\nObject: ${f.title}\n${f.quote ? `Quoted claim: ${f.quote}\n` : ''}Observation: ${f.observation}\n\nNote:`
  const out = await ollamaGenerate(model, prompt)
  if (!out) return f.observation
  const line = out
    .split('\n')[0]
    .trim()
    .replace(/^["“]|["”]$/g, '')
  return line.length > 10 && line.length < 220 ? line : f.observation
}

export async function runReview(scope: ReviewScope = { kind: 'all' }) {
  const s = getState()
  const dismissed = new Set(s.thesis.dismissedPrompts)

  setUI({ panel: 'review', reviewBusy: true })

  let findings = deriveFindings(s, scope)
  findings = findings.map((f) => {
    const context = promptKey(f)
    return { ...f, context, dismissed: dismissed.has(context) }
  })

  const model = await ollamaAvailableModel()
  if (model) {
    const narrated = await Promise.all(
      findings.map(async (f) =>
        f.dismissed || f.category === 'Edited citations' ? f : { ...f, observation: await narrate(model, f) },
      ),
    )
    findings = narrated
  }

  if (getState().thesis.id !== s.thesis.id) return
  setUI({
    findings,
    reviewBusy: false,
  })
}

export function dismissFinding(id: string) {
  const s = getState()
  const context = s.ui.findings.find((f) => f.id === id)?.context
  if (!context) return
  setState({
    thesis: { ...s.thesis, dismissedPrompts: [...(s.thesis.dismissedPrompts || []), context].slice(-200) },
  })
  setUI((u) => ({ findings: u.findings.map((f) => (f.id === id ? { ...f, dismissed: true } : f)) }))
}
