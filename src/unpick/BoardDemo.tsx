import { Board } from './Board'
import type { ReactNode } from 'react'
import { examplePaper } from './example'
import './unpick.css'

const { title, index, initial } = examplePaper()
// Short editorial captions for the excerpt only. Selecting a card reveals
// the original bibliographic details or the complete cited sentence.
const labels = new Map<string, ReactNode>()
const captions = [
  'Medicinal plants in south-west Nigeria',
  'Survey methods in north-west Nigeria',
  'Lagos State plant inventory',
  'Traditional plant use in south-west Nigeria',
]
const compactSources = ['South-west survey', 'North-west survey', 'Lagos inventory', 'Traditional plant use']
function caption(full: ReactNode, compact: ReactNode) {
  return (
    <>
      <span className="ub-long">{full}</span>
      <span className="ub-short">{compact}</span>
    </>
  )
}
index.rows[0].links.forEach((l, i) => labels.set(l.sourceId, caption(captions[i], compactSources[i])))
const passages = [
  <>
    The authors introduce <mark>ethnobotanical surveys</mark> from different parts of Nigeria.
  </>,
  <>
    The review draws on surveys and primary research to compile data on <mark>115 plants</mark>.
  </>,
  <>
    The authors describe two preparations of <i>Cucumeropsis mannii</i> using <mark>ash or juice</mark>.
  </>,
]
const compactPassages = [
  <>
    <mark>Plant surveys</mark> across Nigeria
  </>,
  <>
    How the review identified <mark>115 plants</mark>
  </>,
  <>
    <i>C. mannii</i> as <mark>ash or juice</mark>
  </>,
]
index.rows.forEach((r, i) => labels.set(r.sentence.id, caption(passages[i], compactPassages[i])))

export function BoardDemo() {
  return (
    <main className="up-shell ub-demo">
      <header className="ub-header">
        <a className="ub-wordmark" href="/">
          <img src="/tokasi.svg" alt="" width="31" height="31" />
          Tokasi
        </a>
        <span>Unpick</span>
        <div>{title}</div>
        <a className="tk-btn primary" href="/?app&unpick">
          Unpick a paper →
        </a>
      </header>
      <Board index={index} initial={initial} labels={labels} />
      <footer className="ub-credit">
        <span>
          Excerpt adapted from{' '}
          <a href="https://doi.org/10.1016/j.jep.2014.05.055" target="_blank" rel="noopener noreferrer">
            Ezuruike &amp; Prieto (2014)
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">
            CC BY 3.0
          </a>
        </span>
        <span>Card captions summarise the original text.</span>
      </footer>
    </main>
  )
}
