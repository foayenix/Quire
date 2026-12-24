// A fresh random salt and IV for every archive. Keys and passphrases never leave the client.
const magic = new TextEncoder().encode('TKCLOUD1')
async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  const input = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    input,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function encrypt(file: Blob, password: string) {
  if (password.length < 14) throw Error('Choose a recovery phrase of at least 14 characters.')
  if (file.size > 999999948) throw Error('The archive exceeds the 1 GB limit per recovery point.')
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12))
  const content = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: magic },
    await key(password, salt),
    await file.arrayBuffer(),
  )
  return new Blob([magic, salt, iv, content], { type: 'application/octet-stream' })
}
export async function decrypt(blob: Blob, password: string) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  if (!magic.every((n, i) => n === bytes[i])) throw Error('Not a supported encrypted copy.')
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(24, 36), additionalData: magic },
    await key(password, bytes.slice(8, 24)),
    bytes.slice(36),
  )
  return new Blob([plain])
}
