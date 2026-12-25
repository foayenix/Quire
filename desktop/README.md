# Desktop packaging

Build the root web app with npm ci and npm run build. Then run npm ci and npm run package in this directory on the target operating system. The output directory is desktop/build. Use npm start for local development after installing the Electron binary. The web app and the desktop app have separate storage. To move between them, use Backups → Download full backup and restore as copies.

The desktop shell loads local bundled files with Node access disabled in the renderer. Keep app.tokasi.desktop, the Tokasi userData path, the persist:tokasi session partition and tokasi://workspace unchanged. The shell allows the microphone for voice notes and refuses every other device permission. It connects only to Hugging Face for the optional speech and matching models and to Ollama on this computer. New binaries replace application resources. They do not include or overwrite the local database. Keep build outputs separate from the profile. The app checks GitHub release tags on demand. It does not silently run remote installers.

## Release checklist

1. Bump the desktop and web package versions and regenerate both lockfiles. Build each target in a clean environment. Use a real Apple Developer ID with notarisation on macOS and a trusted signing identity on Windows. Do not distribute unsigned test builds.
2. Use a fresh test OS profile to install the previous signed release. Create two projects with threads, highlights and PDFs. Verify an external backup and quit the app. Install the candidate over the previous version and inspect both projects. Record and transcribe a voice note, checking the macOS microphone prompt on a signed build. Test a second launch, offline reading, Word export, archive restoration and storage exhaustion. Repeat on every supported platform.
3. Publish a versioned GitHub release note for the exact build. Point the paid account area at the signed binaries. On paid releases link back to the account page in those notes. Customers download a backup, quit the existing app, then replace the app with the new version. Never direct them to clear the profile.
4. A fresh installation has an empty library until it imports a backup. If an update fails, retain the profile. Restore onto a separate device or use the local recovery points after fixing the application. Test schema compatibility before rolling back a binary.
