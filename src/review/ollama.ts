/**
 * Minimal Ollama client. Everything degrades quietly — a missing or sleeping
 * Ollama is a normal state, never an error.
 */

const BASE = 'http://localhost:11434'
const PREFERRED = ['llama3.1:8b', 'llama3:8b', 'qwen2.5:7b', 'mistral:7b']

export async function ollamaAvailableModel(): Promise<string | null> {
  if(localStorage.getItem('tokasi-ollama')!=='yes')return null
  try {
    const res = await fetch(`${BASE}/api/tags`, { signal: AbortSignal.timeout(1500) })
    if (!res.ok) return null
    const data = (await res.json()) as { models?: Array<{ name: string }> }
    const names = data.models?.map((m) => m.name) ?? []
    if (names.length === 0) return null
    return PREFERRED.find((p) => names.some((n) => n.startsWith(p))) ?? names[0]
  } catch {
    return null
  }
}

export async function ollamaGenerate(model: string, prompt: string): Promise<string | null> {
  if(localStorage.getItem('tokasi-ollama')!=='yes')return null
  try {
    const res = await fetch(`${BASE}/api/generate`, {
      method: 'POST',
      body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.4, num_predict: 80 } }),
      signal: AbortSignal.timeout(30000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { response?: string }
    return data.response?.trim() || null
  } catch {
    return null
  }
}

/** Local embeddings for semantic search (Library). Null when Ollama is away. */
export async function ollamaEmbed(text: string): Promise<number[] | null> {
  if(localStorage.getItem('tokasi-ollama')!=='yes')return null
  try {
    const model = 'nomic-embed-text'
    const res = await fetch(`${BASE}/api/embeddings`, {
      method: 'POST',
      body: JSON.stringify({ model, prompt: text }),
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { embedding?: number[] }
    return data.embedding ?? null
  } catch {
    return null
  }
}
