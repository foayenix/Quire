# Browser regression checks

From the repository root use Python 3.11+ in a virtual environment. Install Playwright and PyMuPDF with pip and run `python -m playwright install chromium`. To use an existing Chromium executable set CHROME_BIN. All tests use a separate browser profile, a loopback server and synthetic research.

- Run `npm ci && npm run build && python tests/journey.py` to exercise PDF import, highlights, live saving, editing citations, three export styles, corruption rejection, copy restore and offline use.
- Build the original Quire revision 24be59f in a separate worktree. Run `LEGACY_DIST=/absolute/path/to/old/dist python tests/upgrade.py`. It compares every thesis and entity record before and after upgrade, checks the writer lock, recovers copies, imports BibTeX and simulates a service-worker update on a temporary copy of the build.
- With the same LEGACY_DIST, run `python tests/orphan.py`. It makes the original Quire store a link to a deleted sentence, then checks that the library still opens, is left unchanged, and can be backed up and recovered.
- Run `python tests/recovery.py` to exercise interrupted saves and the older v2 database upgrade.

- Run `python tests/interface.py` after the production build to check the standalone demo, six responsive widths, keyboard and touch interaction, reading and citing on phones, persistence and dialog focus.
- Run `python tests/continuity.py` for the PDF-to-manuscript journey, page and note recovery, search, and small-screen navigation.
- Run `python tests/scans.py` for scanned pages (JPEG 2000, fax and JBIG2) and Chinese text, online and offline. It reads tests/fixtures/scans.pdf.
- Run `python tests/papers.py` for the search for missing papers. OpenAlex's answers are fixed in the test. Set PAPERS_LIVE=yes to also ask the real service once.
- Run `python tests/links.py` for link suggestions. Without LINK_MODEL it checks consent and an unreachable model. Set LINK_MODEL to `yes` to run the real matching model from Hugging Face, or to a folder holding its files, to check finding, reading, accepting, declining and offline use.
- Run `python tests/voice.py` for recording, uploads, linking, drafting, backups in both formats, deletion and refused microphones. It uses a synthetic tone and blocks the model download. To also run real speech recognition online and then offline, set SPEECH_WAV to a spoken WAV and SPEECH_EXPECT to a word in it.
- Run `python tests/writing.py` for paragraph breaks, keyboard-accessible section ordering and review dismissals across restarts.
