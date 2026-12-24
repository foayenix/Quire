import {
  S3Client,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { objectKey, authoriseUpload, cloudActive, paidDesktop } from '../cloud/access.mjs'
const env = process.env
const required = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'TOKASI_ORIGIN',
  'TOKASI_S3_REGION',
  'TOKASI_BUCKET',
  'TOKASI_ACCESS_KEY',
  'TOKASI_SECRET_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_CLOUD_PRICE',
]
const active = () =>
  env.TOKASI_BILLING === 'enabled' && required.every((k) => env[k]) && /^https:\/\//.test(env.TOKASI_ORIGIN)
function storage() {
  return new S3Client({
    region: env.TOKASI_S3_REGION,
    credentials: { accessKeyId: env.TOKASI_ACCESS_KEY, secretAccessKey: env.TOKASI_SECRET_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
  })
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (!active()) return res.status(503).json({ error: 'Service disabled' })
  if (req.method !== 'POST' || req.headers.origin !== env.TOKASI_ORIGIN) return res.status(403).end()
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
  if (!token) return res.status(401).end()
  try {
    const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token)
    if (error || !user?.email_confirmed_at || !/^[a-f0-9-]{36}$/.test(user.id)) return res.status(401).end()
    const { action, slot, bytes, product, platform, etag } = req.body || {}
    const s3 = storage(),
      Bucket = env.TOKASI_BUCKET
    const sign = (cmd, opts = {}) => getSignedUrl(s3, cmd, { expiresIn: 180, ...opts })
    if (action === 'list') {
      const result = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: 'backups/' + user.id + '/' }))
      return res.json({
        copies: (result.Contents || [])
          .map((o) => ({
            slot: Number(o.Key.split('/').pop().split('.')[0]),
            bytes: o.Size,
            date: o.LastModified,
            etag: o.ETag,
          }))
          .sort((a, b) => b.date - a.date),
      })
    }
    if (action === 'get' || action === 'delete') {
      const Key = objectKey(user.id, slot)
      if (action === 'get') return res.json({ url: await sign(new GetObjectCommand({ Bucket, Key })) })
      if (!/^"[a-fA-F0-9-]+"$/.test(etag)) return res.status(400).end()
      await s3.send(new DeleteObjectCommand({ Bucket, Key, IfMatch: etag }))
      return res.json({ removed: true })
    }
    const stripe = new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 1, timeout: 10000 })
    let [customer] = (
      await stripe.customers.search({ query: "metadata['tokasi_user']:'" + user.id + "'", limit: 1 })
    ).data
    const desktop = env.TOKASI_DESKTOP === 'enabled' && !!env.STRIPE_DESKTOP_PRICE && !!env.TOKASI_INSTALLER_BUCKET
    const platformKeys = {
      mac: env.TOKASI_MAC_FILE,
      windows: env.TOKASI_WINDOWS_FILE,
      linux: env.TOKASI_LINUX_FILE,
    }
    const platforms = Object.keys(platformKeys).filter((k) => platformKeys[k])
    const subscriptions = customer
      ? (await stripe.subscriptions.list({ customer: customer.id, status: 'all', limit: 100 })).data
      : []
    const paid = cloudActive(subscriptions, env.STRIPE_CLOUD_PRICE)
    if (action === 'put') {
      if (!paid) return res.status(403).end()
      authoriseUpload(paid, bytes)
      const cmd = new PutObjectCommand({
        Bucket,
        Key: objectKey(user.id, slot),
        ContentLength: bytes,
        IfNoneMatch: '*',
        ContentType: 'application/octet-stream',
      })
      const url = await sign(cmd, {
        signableHeaders: new Set(['content-length', 'if-none-match', 'content-type']),
      })
      const headers = new URL(url).searchParams.get('X-Amz-SignedHeaders')?.split(';') || []
      if (!headers.includes('content-length') || !headers.includes('if-none-match'))
        throw Error('Missing signed headers')
      return res.json({ url })
    }
    let owns = false
    if (desktop && customer) {
      for await (const checkout of stripe.checkout.sessions.list({
        customer: customer.id,
        status: 'complete',
        limit: 30,
      })) {
        if (checkout.mode !== 'payment' || checkout.metadata?.product !== 'desktop') continue
        const detail = await stripe.checkout.sessions.retrieve(checkout.id, {
          expand: ['line_items', 'payment_intent.latest_charge'],
        })
        if (paidDesktop(detail, env.STRIPE_DESKTOP_PRICE)) {
          owns = true
          break
        }
      }
    }
    if (action === 'status')
      return res.json({ paid, owns, customer: !!customer, platforms: desktop ? platforms : [] })
    if (action === 'installer' && owns && platforms.includes(platform)) {
      return res.json({
        url: await sign(
          new GetObjectCommand({
            Bucket: env.TOKASI_INSTALLER_BUCKET,
            Key: platformKeys[platform],
            ResponseContentDisposition: 'attachment',
          }),
        ),
      })
    }
    const back = env.TOKASI_ORIGIN + '/?app&account'
    if (action === 'portal' && customer) {
      const session = await stripe.billingPortal.sessions.create({ customer: customer.id, return_url: back })
      return res.json({ url: session.url })
    }
    if (action !== 'checkout' || !['cloud', 'desktop'].includes(product)) return res.status(400).end()
    const recurring = product === 'cloud'
    if (
      recurring
        ? subscriptions.some((s) => !['canceled', 'incomplete_expired'].includes(s.status))
        : !desktop || !platforms.length || owns
    )
      return res.status(409).end()
    const price = await stripe.prices.retrieve(recurring ? env.STRIPE_CLOUD_PRICE : env.STRIPE_DESKTOP_PRICE)
    if (
      !price.active ||
      price.currency !== 'gbp' ||
      price.unit_amount !== (recurring ? 499 : 3900) ||
      (recurring
        ? price.recurring?.interval !== 'month' || price.recurring?.interval_count !== 1
        : price.type !== 'one_time')
    )
      throw Error('Price mismatch')
    if (!customer)
      customer = await stripe.customers.create(
        { email: user.email, metadata: { tokasi_user: user.id } },
        { idempotencyKey: 'tokasi-user-' + user.id },
      )
    const session = await stripe.checkout.sessions.create(
      {
        mode: recurring ? 'subscription' : 'payment',
        customer: customer.id,
        line_items: [{ price: price.id, quantity: 1 }],
        client_reference_id: user.id,
        metadata: { product },
        success_url: back,
        cancel_url: back,
      },
      { idempotencyKey: customer.id + '-' + price.id + '-' + Math.floor(Date.now() / 1800000) },
    )
    return res.json({ url: session.url })
  } catch {
    return res.status(400).json({ error: 'Request failed. Recheck your account or try again.' })
  }
}
