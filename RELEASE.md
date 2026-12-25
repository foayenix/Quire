# Updating Tokasi

Keep the same origin, installed-app ID, database name (quire) and project identifiers across updates. Treat the historical name as part of the on-disk format. Never clear site data as a troubleshooting step. Close any old Quire tabs before the first upgrade.

1. Branch from the deployed revision. Run npm ci, npm run build, and the browser tests in tests/README.md. Use a separate browser profile and synthetic projects.
2. Before changing the schema, keep a reader for the old format. Migrate by copying, in one transaction. Check the source and destination counts and hashes. Test failure rollback, storage limits and restoration on a fresh device. Bump the archive format before changing the manifest. Keep old readers.
3. Deploy a preview. Check the root, /?app, sw.js, PDF worker, downloads, and offline reopen. Existing local projects cannot appear under a preview origin. Never request real customer backups to test a release.
4. Release to the existing production origin only after reviewing the diff and confirming the tests. Build identifiers use the deployment commit or a local source digest. The service worker installs all app assets in a new cache before activation. Users can check manually, save and restart, or close all app windows and reopen. Activation only removes obsolete Tokasi app caches.
5. On the first app open after a build change, the client stores a local recovery point and retains the two most recent prior versions. Snapshots reference original immutable PDF IDs. They share browser storage with the active library. They do not replace external backups.
6. On failure, stop rollout. Preserve the current library and the previous deployment. Revert code on the same origin only if the previous build understands the current schema. Otherwise issue a forward repair. Restore a verified .tokasi archive as copies if needed. Never ask users to clear storage.

## Voice notes and rollback

Voice notes raised the database to version 4 and the backup format to version 2. The database change adds one store and leaves existing records alone. A browser will not open a version 4 library with an older build, so after this release goes live, fix problems with a forward release instead of redeploying an earlier one.

Speech models are pinned to exact Hugging Face revisions in src/voice/speech.ts. When changing one, update its size too, then run tests/voice.py with SPEECH_WAV.

## PDF support files

vite.config.ts copies PDF.js's image decoders, character tables and fonts into a folder named after its version. Without them, scanned pages are blank. Open PDFs only through src/pdf/openPdf.ts, which points to them. The decoders are saved for offline use at install and the rest when first needed. Run tests/scans.py after updating PDF.js.

## Search for missing papers

src/papers/openalex.ts sends the writer's chosen words straight from their device to api.openalex.org, with no Tokasi server between. It works without a key within a daily allowance for each network. Before a release, run tests/papers.py with PAPERS_LIVE=yes, and check that OpenAlex's price, limits and three-month log period still match what the search panel, Help and README say. The desktop content security policy must allow the same address.

## Link suggestions

The text and measurements read from PDFs live in a separate browser database, tokasi-links. It can be rebuilt at any time, so it is not backed up and its version is independent of the library. Raise VERSION in src/links/links.ts after changing the model in src/links/model.ts or how src/links/passages.ts splits papers, then run tests/links.py with LINK_MODEL.

The app shows no guess about whether a passage supports or contradicts a sentence. On 188 SciFact claims this model put the right passage in its first five 93% of the time. Small on-device models that label contradiction were right for fewer than half of the passages they flagged.

## Commercial release gates

The installable web beta is free. Desktop and Cloud prices are indicative. Before accepting payments, complete signed installer distribution, verify paid entitlement and cancellation, configure private storage and retention, and test cross-account access denial and full restoration with synthetic data. Verify store licences, support arrangements and privacy terms before commercial launch.
