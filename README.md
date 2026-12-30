# Tokasi

Every claim has a source. Tokasi is a local-first writing workspace for connecting a sentence to a paper or a highlighted passage. This repository previously used the name Quire.

## Run the beta

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. The root shows the website. Open /#workspace to try the interactive citation example. Its data lives only in that page. Open `/?app` for the workspace. For offline use, build with `npm run build` and serve `dist` at the root of a stable HTTPS origin or run `npm run preview` on localhost. Development mode intentionally skips service workers.

- Try the illustrative sample or start empty. Double-click a source to read its PDF. On a text PDF, select words, choose Highlight and optionally add a note. Image-only PDFs need OCR elsewhere.
- Choose Continue on the canvas or Plan in the manuscript to leave a next step, reopen your last section or return to a PDF page. Next steps travel with backups and stay out of manuscript exports.
- Choose Write from passage beside a highlight. Write in your own words, then use Cite to link the passage to a sentence. You can reopen an unfinished section from Plan.
- Search Library by note, passage, author, title, year, DOI or citation key. Choose Edit beside a source to correct its details across the project.
- Import a collection from Zotero by exporting BibTeX, RIS or CSL JSON. This copies metadata, with up to 1,000 items per import. Attach PDFs separately.
- Choose Add block, write and type @. Press Tab on a source for highlights, Enter to cite and Done to finish. You can also use Thread and drag a card onto a sentence.
- On phones the manuscript opens first. Choose Read for a continuous view, Edit to write, or Canvas to arrange sources. In a paragraph choose Cite, select a sentence, source and optional highlighted passage, then choose Add citation. Follow a citation through Evidence to see the source.
- Manuscript shows the continuous draft. Evidence shows the relationships you assigned. Defence offers rehearsal questions based on those links. Review prompts are heuristics. Verify the original paper and every citation. Optional Ollama integration is off by default.
- Check revised claims. Confirm, move or unlink the citation. Reorder on the Spine and export Word, LaTeX or print to PDF. Check metadata, author parsing, punctuation and formatting before submission. PDF locators count file pages. Chicago uses notes, APA and MLA use inline references.
- Open Backups for app updates, free local recovery and the monthly guide.

## Unpick a paper

Choose **Unpick a paper** on the welcome screen or **Unpick** in the workspace. The direct link is `/?app&unpick`. Select a searchable PDF from your device or a paper already attached to this project. Check the preview and choose **Rebuild as new project**. The current project stays intact. Tokasi stores the PDF and creates editable blocks, source cards and citation threads locally.

- **Board** opens first. It starts with a small group of linked passages and source papers. Select a card to highlight its threads and read the full text or reference below. Highlighting shows where a source was cited. Verify support in Evidence check.
- **Cards** shows up to four sources and three passages at a time. The arrows move through linked passages in reading order. Use **Focus on this passage** or **Next sources** for a large citation group. Drag within either column, use its grip on touchscreens, or focus a card and press ↑ or ↓. Tokasi keeps the last rearranged group in the local project and its backup. Your manuscript order stays intact.
- **Whole paper** shows every linked citation across PDF pages. Select a page to see its passages, then select a passage or author to return to Cards. **Trace** also includes unmatched and uncited text.
- **Trace** a sentence or a specific citation. Open the original PDF at its page, inspect the printed wording, correct the source or change the link. Use **To review** for unmatched groups and edited claims.
- **Sources** shows every linked sentence for one reference. Select a passage to return to its context. **Argument map** follows the sections in reading order and shows shared sources. Section roles and highlighted clauses are suggestions based on headings and title words.
- In **Evidence check**, attach the cited paper and confirm its identity. Compare suggested passages, search the PDF or choose an existing highlight. Only your decision records support, contradiction or insufficient evidence. Changes to the claim or source can invalidate that decision.
- Use **Canvas** to arrange the reconstruction. **Manuscript** opens editable text. Export via **Spine & export**. Untouched sentences retain citation positions where possible. After edits, confirm the links and check the reformatted document. Keep the original authors’ attribution.

Unpick runs on-device with PDF.js and a local parser. It does not fetch missing papers. Scans need OCR first. Numeric markers and common author–year styles are supported. Tables, footnotes, superscripts, line breaks and ambiguous names can cause missing or incorrect matches. Verify titles, author boundaries, reference metadata and page order. The reconstruction cannot recover drafting history or exact visual layout. See [six published-paper checks](tests/unpick-papers.md).

Full backups containing Unpick projects use archive v2 and need an Unpick-capable version to restore. This build also opens v1 backups. Projects remain local to the browser profile and site where they were created.

### Try a board without importing a PDF

Open `/?unpick-demo` for a standalone, read-only example. It uses three passages from [Ezuruike and Prieto (2014)](https://doi.org/10.1016/j.jep.2014.05.055), reproduced under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Card captions summarise the text. The complete sentences and bibliography entries are available on selection. Headings and line breaks were normalised and a margin query removed. The example covers 15 links in the excerpt, with eight visible on the opening board. It does not open your library or save rearrangements.

## Keep a separate copy

Browser storage belongs to this exact website and browser profile. Keep the same production origin on updates. A preview URL, another computer or a new domain will have its own library. Never uninstall the app, wipe the browser or abandon the old domain before testing a backup.

1. Choose Backups → Download full backup. Confirm that the dated .tokasi file exists in Downloads.
2. Keep at least two dated generations on a separate encrypted drive. Repeat monthly, before updates and after substantial changes. These files are unencrypted and include source PDFs.
3. On the destination, choose Restore a backup or Backups → Choose a .tokasi file. Check the date and project list, then choose Restore as copies.
4. Open the copies, verify the manuscript, a linked PDF, a highlight and an exported document before relying on them. A Word file alone cannot restore a workspace.

Files use an 80-byte ASCII header (TOKASI01, eight decimal digits for UTF-8 manifest length, SHA-256 manifest digest in hexadecimal), a versioned JSON manifest and consecutive PDF bytes with individual sizes and SHA-256 digests. Hashes check for damage. Only load backups from trusted sources. The text manifest limit is 64 MiB, excluding PDFs. Sufficient memory and storage for the archive and restored copies are required.

## Release process

Follow [RELEASE.md](RELEASE.md). This build provides an installable web app. Pricing for native downloads and managed backups is a proposal. No subscription, checkout or hosted backup is active.

## Credits

Citation processing uses Citation.js and citeproc. [Chicago 17](https://github.com/citation-style-language/styles/blob/master/chicago-notes-bibliography-17th-edition.csl) and [MLA 9](https://github.com/citation-style-language/styles/blob/master/modern-language-association.csl) are bundled unchanged. Their author credits and Creative Commons Attribution-ShareAlike licence notices are in the CSL files. APA ships with the CSL plugin. The source retains its historical design handoff and build notes.

## Optional components

[Desktop packaging](desktop/README.md) covers the native shell and release checks. [Hosted accounts](cloud/README.md) covers the disabled-by-default payment and backup integration. In the free beta, hosted services never receive local research files. Cloud upload in a configured environment is manual and requires an explicit action.
