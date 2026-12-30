# Browser regression checks

From the repository root use Python 3.11+ in a virtual environment. Install Playwright and PyMuPDF with pip and run `python -m playwright install chromium`. To use an existing Chromium executable set CHROME_BIN. All tests use a separate browser profile, a loopback server and synthetic research.

- Run `npm ci && npm run build && python tests/journey.py` to exercise PDF import, highlights, live saving, editing citations, three export styles, corruption rejection, copy restore and offline use.
- Build the original Quire revision 24be59f in a separate worktree. Run `LEGACY_DIST=/absolute/path/to/old/dist python tests/upgrade.py`. It compares every thesis and entity record before and after upgrade, checks the writer lock, recovers copies, imports BibTeX and simulates a service-worker update on a temporary copy of the build.
- With the same LEGACY_DIST, run `python tests/orphan.py`. It makes the original Quire store a link to a deleted sentence, then checks that the library still opens, is left unchanged, and can be backed up and recovered.
- Run `python tests/recovery.py` to exercise interrupted saves and the older v2 database upgrade.

- Run `python tests/interface.py` after the production build to check the standalone demo, six responsive widths, keyboard and touch interaction, reading and citing on phones, persistence and dialog focus.
- Run `python tests/continuity.py` for the PDF-to-manuscript journey, page and note recovery, search, and small-screen navigation.
- Run `python tests/writing.py` for paragraph breaks, keyboard-accessible section ordering and review dismissals across restarts.

## Unpick

- Run `node --experimental-strip-types --test tests/unpick*.test.mjs` on Node 22.18+ or 24 for the parser, text-layer extraction, reconstruction, evidence and export-position tests. Without fixtures, seven published-paper tests skip.
- Follow [the six-paper validation notes](unpick-papers.md) and set `UNPICK_PAPER_DIR` to the absolute path of the directory containing the six PDFs to run all 31 Unpick tests. These include real citation links from two papers to a third and a check that each of the 887 reconstructed links is reachable on the board.
- Run `python tests/unpick-board.py` after a production build for the standalone excerpt, source groups, pointer and keyboard reordering, page navigation and responsive widths. Set `UNPICK_PAPER_DIR` to include real imports with `bransen.pdf` and optionally `ezuruike.pdf`. The browser checks verify the card order after reload, trace in both directions, count every overview link and open passages on the board.
- After `npm run build`, run `UNPICK_PAPER_DIR=/absolute/path/to/papers python tests/unpick.py` with the browser dependencies above. Only `bransen.pdf` and `decroos.pdf` are needed for this test. It exercises import and cancellation, responsive layout, bidirectional links, PDF page navigation, the argument map, reference attachment, a simulated reader judgement, offline backup recovery, stale decision removal after an edit, manual relinking, Word export and a second offline import. The scripted judgement tests storage and has no scientific significance.
- The old Quire worktree should be at revision `24be59f` when running the upgrade checks. Libraries without reconstructions still generate v1 archives. The new v2 header prevents older builds from silently dropping Unpick metadata. The beta reads both versions.
