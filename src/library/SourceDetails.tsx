import { useEffect, useRef } from 'react'
import type { Source } from '../model/types'
import { setState, setUI } from '../store'

const fields = [
  ['title', 'Title', 'title'],
  ['authors', 'Authors', 'author'],
  ['year', 'Year', 'issued'],
  ['journal', 'Journal', 'container-title'],
  ['publisher', 'Publisher', 'publisher'],
  ['doi', 'DOI', 'DOI'],
  ['citationKey', 'Citation key', ''],
] as const

function initial(s: Source, field: (typeof fields)[number][0], key: string) {
  const value = s[field] ?? s.csl?.[key]
  return typeof value === 'string' ? value : ''
}

export function SourceDetails({ source, close }: { source: Source; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-labelledby="details-title"
      ref={dialog}
      className="source-details"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const values = new FormData(e.currentTarget)
          const changes: Partial<Source> = {}
          const csl = { ...source.csl }
          for (const [field, , key] of fields) {
            const value = String(values.get(field) ?? '').trim()
            if (value === initial(source, field, key).trim()) continue
            changes[field] = value
            // The export formatter prefers original structured CSL data. Only override edited fields.
            if (key) delete csl[key]
          }
          setState((s) => ({
            sources: s.sources.map((x) => (x.id === source.id ? { ...x, ...changes, csl } : x)),
          }))
          close()
          setUI({ toast: 'Source details updated across this project.' })
        }}
      >
        <h2 id="details-title">Edit source</h2>
        <p>Changes apply to every citation of this work. The original file stays as it is.</p>
        <div>
          {fields.map(([field, label, key]) => (
            <label key={field}>
              {label}
              <input
                name={field}
                defaultValue={initial(source, field, key)}
                required={field === 'title'}
                pattern={field === 'title' ? '.*\\S.*' : undefined}
              />
              {field === 'authors' && <small>Separate authors with &amp; or a semicolon.</small>}
            </label>
          ))}
        </div>
        <footer>
          <button className="tk-btn" type="button" onClick={close}>
            Cancel
          </button>
          <button className="tk-btn primary">Save details</button>
        </footer>
      </form>
    </dialog>
  )
}
