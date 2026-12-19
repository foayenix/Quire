// All tenant identifiers come from the verified session. Callers only supply a numbered slot.
export const slots = 20,
  maxBytes = 1_000_000_000
export function objectKey(user, slot) {
  if (!/^[a-f0-9-]{36}$/.test(user) || !Number.isInteger(slot) || slot < 0 || slot >= slots)
    throw Error('Invalid slot')
  return 'backups/' + user + '/' + slot + '.enc'
}
export function authoriseUpload(paid, bytes) {
  if (!paid || !Number.isSafeInteger(bytes) || bytes < 80 || bytes > maxBytes) throw Error('Upload unavailable')
}
export function cloudActive(subscriptions, price) {
  return subscriptions.some(
    (s) => ['active', 'trialing'].includes(s.status) && s.items.data.some((i) => i.price.id === price),
  )
}
export function paidDesktop(session, price) {
  const charge = session.payment_intent?.latest_charge
  return (
    session.mode === 'payment' &&
    session.payment_status === 'paid' &&
    session.line_items?.data.some((i) => i.price.id === price) &&
    charge?.paid &&
    !charge.refunded &&
    !charge.disputed &&
    !charge.amount_refunded
  )
}
