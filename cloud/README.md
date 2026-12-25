# Optional billing and backup deployment

Both features are off by default. The installable web app, all local tools, and archive import/export work independently. The managed service accepts explicit uploads, with no background upload of research. A desktop owner can choose a desktop .tokasi file on the account page.

## Isolated staging

Use a dedicated test environment and synthetic data. Never commit credentials or put a secret in a VITE_ variable. Leave the desktop build environment free of cloud keys. Define these variables on the server for one origin.

- Set TOKASI_ORIGIN to the exact HTTPS site origin with no trailing slash. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the URL and public key for a dedicated Supabase Auth project. Enable email OTP, use the numeric token in the email template and configure delivery and rate limits. No privileged Supabase key is required.
- Set TOKASI_S3_REGION, TOKASI_BUCKET, TOKASI_ACCESS_KEY and TOKASI_SECRET_KEY for a dedicated private S3 bucket. Block all public access. Scope credentials to list and read/write/delete backups/ in that bucket. Allow browser CORS only from the chosen origin for GET and PUT with Content-Type and If-None-Match. Set retention rules for old versions. Configure monitoring and alerts for storage and egress.
- Set STRIPE_SECRET_KEY to a Stripe test secret. Set STRIPE_CLOUD_PRICE to a recurring monthly GBP 499-pence price. Enable the customer portal for payment-method changes, invoices and cancellation. Do not let a portal user switch to unrecognised products.
- Set TOKASI_BILLING and VITE_TOKASI_BILLING to enabled only in staging. The API checks a verified account token, binds the Stripe customer to the authenticated UUID, and checks current subscription status before each upload. Account setup may take a moment to appear after checkout. Refresh to recheck. Billing sessions are created on explicit requests only.
- For paid installer testing set STRIPE_DESKTOP_PRICE to a one-time GBP 3900-pence price. Give the server read-only access to a separate private TOKASI_INSTALLER_BUCKET. Set TOKASI_MAC_FILE, TOKASI_WINDOWS_FILE or TOKASI_LINUX_FILE to the respective approved installer object keys. Include only qualified platforms. Set TOKASI_DESKTOP to enabled. The landing page lists only the free beta, so add the price there when sales open. Publish new builds under new keys and change the configured pointers. Keep old installers available for recovery. This implementation allows paid accounts to re-download the current version.

## Recovery contract

Each account has 20 separate slots, each at most 1,000,000,000 bytes including encryption overhead. The client verifies the local archive, derives a key from a user-held recovery phrase and random salt, and encrypts it with AES-GCM before requesting temporary upload access. Only the ciphertext is uploaded. Keep the phrase in a password manager. The service cannot recover it. Each copy is held in memory during encryption. Large libraries can exceed browser memory, especially on mobile.

Uploads are conditional on the key being empty. Listing, verifying, downloading and deleting a user's own versions stay available after subscription cancellation while copies remain stored. Deletions check the expected object tag. There is no automatic retention purge. Establish and disclose a retention policy before activating billing. Keep encrypted offline backups as well.

## Required staging tests

Run node --test tests/cloud.test.mjs. Those tests use local fixtures and no external account. In staging, test two accounts, failed and cancelled checkout, duplicate checkouts, refund, portal cancellation, signed installer downloads and rollback. Verify old sessions expire and cannot retrieve another account's objects. Try losing network mid-upload, simultaneous uploads to the same slot, a damaged file, a bad recovery phrase and a full restore on a fresh device. Confirm rendered PDFs, citation anchors and notes. Review privacy, recovery, pricing, taxes and customer support before activating a paid release. Keep both switches disabled in public previews until the service is qualified.
