import test from 'node:test'
import assert from 'node:assert/strict'
import { encrypt, decrypt } from '../src/cloud/envelope.ts'
import { objectKey, cloudActive, authoriseUpload, paidDesktop } from '../cloud/access.mjs'
import handler from '../api/account.js'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

test('new randomised encrypted archives can only be read back with the supplied recovery phrase', async () => {
  const copy = new Blob(['test library with \u0010 synthetic records'])
  const pass = 'example only passphrase'
  const a = await encrypt(copy, pass),
    b = await encrypt(copy, pass)
  assert.notDeepEqual(await a.arrayBuffer(), await b.arrayBuffer())
  assert.equal(await (await decrypt(a, pass)).text(), await copy.text())
  await assert.rejects(decrypt(a, 'different example phrase'))
  await assert.rejects(decrypt(b.slice(0, b.size - 1), pass))
})
test('tenant and slot restrictions', () => {
  const a = '11111111-1111-1111-1111-111111111111',
    b = '22222222-2222-2222-2222-222222222222'
  assert.notEqual(objectKey(a, 1), objectKey(b, 1))
  for (const slot of [-1, 20, 0.5, '0', null]) assert.throws(() => objectKey(a, slot))
  assert.throws(() => authoriseUpload(false, 500))
  assert.throws(() => authoriseUpload(true, 1_000_000_001))
  authoriseUpload(true, 1_000_000_000)
})
test('only a qualifying plan or paid and unrefunded installer grants access', () => {
  const sub = { status: 'active', items: { data: [{ price: { id: 'cloud' } }] } }
  assert.equal(cloudActive([sub], 'cloud'), true)
  assert.equal(cloudActive([sub], 'desktop'), false)
  assert.equal(cloudActive([{ ...sub, status: 'canceled' }], 'cloud'), false)
  const paid = {
    mode: 'payment',
    payment_status: 'paid',
    line_items: { data: [{ price: { id: 'desktop' } }] },
    payment_intent: { latest_charge: { paid: true, amount_refunded: 0 } },
  }
  assert.ok(paidDesktop(paid, 'desktop'))
  paid.payment_intent.latest_charge.refunded = true
  assert.ok(!paidDesktop(paid, 'desktop'))
})
test('disabled deployment is closed', async () => {
  delete process.env.TOKASI_BILLING
  let code
  await handler(
    { method: 'POST' },
    {
      setHeader() {},
      status(n) {
        code = n
        return this
      },
      json() {},
    },
  )
  assert.equal(code, 503)
})
test('storage signature binds size and prevents overwrites', async () => {
  const client = new S3Client({
    region: 'eu-west-2',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    requestChecksumCalculation: 'WHEN_REQUIRED',
  })
  const command = new PutObjectCommand({
    Bucket: 'mock-tokasi',
    Key: 'synthetic',
    ContentLength: 500,
    IfNoneMatch: '*',
    ContentType: 'application/octet-stream',
  })
  const url = await getSignedUrl(client, command, {
    expiresIn: 180,
    signableHeaders: new Set(['content-length', 'if-none-match', 'content-type']),
  })
  const headers = new URL(url).searchParams.get('X-Amz-SignedHeaders').split(';')
  assert.ok(headers.includes('content-length') && headers.includes('if-none-match'))
})
