export const MODEL = {
  repo: 'Xenova/all-MiniLM-L6-v2',
  // Pinned so the file behind a release cannot change underneath it.
  revision: '751bff37182d3f1213fa05d7196b954e230abad9',
  bytes: 22972370,
}

export interface LinkRequest {
  texts: string[]
}
export type LinkReply =
  | { type: 'downloading'; progress: number }
  | { type: 'done'; vectors: Float32Array }
  | { type: 'failed' }
