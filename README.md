# Tokasi

Every claim has a source. Tokasi is a local-first writing workspace for connecting a sentence to a paper or a highlighted passage. This repository previously used the name Quire.

## Run the beta

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. The root shows the website. Open /#workspace to try the interactive citation example. Its data lives only in that page. Open `/?app` for the workspace. For offline use, build with `npm run build` and serve `dist` at the root of a stable HTTPS origin or run `npm run preview` on localhost. Development mode intentionally skips service workers.

- Try the illustrative sample or start empty. Double-click a source to read its PDF. On a text PDF, select words, choose Highlight and optionally add a note. Image-only PDFs need OCR elsewhere.
- Choose Continue on the canvas or Plan in the manuscript to leave a next step, reopen your last section or return to a PDF page. Next steps travel with backups and stay out of manuscript exports.
- Choose Write from passage beside a highlight. Write in your own words, then use Cite to link the passage to a sentence. You can reopen an unfinished section from Plan.
- Choose Look through my papers in Review, or Find passages beside a sentence or voice note, to find passages in your own PDFs that may support or challenge it. A small matching model (about 40 MB with its runtime, once, from Hugging Face) runs on your device, and no text is uploaded. Open a suggested passage in its paper to accept it. Scans without selectable text are skipped.
- Choose Find papers I don’t have in Review, beside a sentence or under a voice note, to search OpenAlex for papers you may have missed. The words to be sent are shown first and can be edited. OpenAlex needs no account for about 100 searches a day on each network; a free personal key gives more. It keeps searches with your internet address for three months. Save to read adds a paper as not read yet, without citing it. Importing its PDF later joins it to that entry.
- Choose Talk about this passage beside a highlight, or Voice on the canvas, to record a thought. Voice can turn recordings into text on your device after a one-time speech model download from Hugging Face (about 140 MB, or 515 MB for the more accurate model). Audio is not uploaded. Check the words, then start a section with them. You can also upload recordings of up to 30 minutes.
- Search Library by note, passage, author, title, year, DOI or citation key. Choose Edit beside a source to correct its details across the project.
- Import a collection from Zotero by exporting BibTeX, RIS or CSL JSON. This copies metadata, with up to 1,000 items per import. Attach PDFs separately.
- Choose Add block, write and type @. Press Tab on a source for highlights, Enter to cite and Done to finish. You can also use Thread and drag a card onto a sentence.
- On phones the manuscript opens first. Choose Read for a continuous view, Edit to write, or Canvas to arrange sources. In a paragraph choose Cite, select a sentence, source and optional highlighted passage, then choose Add citation. Follow a citation through Evidence to see the source.
- Manuscript shows the continuous draft. Evidence shows the relationships you assigned. Defence offers rehearsal questions based on those links. Review prompts are heuristics. Verify the original paper and every citation. Optional Ollama integration is off by default.
- Check revised claims. Confirm, move or unlink the citation. Reorder on the Spine and export Word, LaTeX or print to PDF. Check metadata, author parsing, punctuation and formatting before submission. PDF locators count file pages. Chicago uses notes, APA and MLA use inline references.
- Open Backups for app updates, free local recovery and the monthly guide.

## Keep a separate copy

Browser storage belongs to this exact website and browser profile. Keep the same production origin on updates. A preview URL, another computer or a new domain will have its own library. Never uninstall the app, wipe the browser or abandon the old domain before testing a backup.

1. Choose Backups → Download full backup. Confirm that the dated .tokasi file exists in Downloads.
2. Keep at least two dated generations on a separate encrypted drive. Repeat monthly, before updates and after substantial changes. These files are unencrypted and include source PDFs and voice recordings.
3. On the destination, choose Restore a backup or Backups → Choose a .tokasi file. Check the date and project list, then choose Restore as copies.
4. Open the copies, verify the manuscript, a linked PDF, a highlight and an exported document before relying on them. A Word file alone cannot restore a workspace.

Files use an 80-byte ASCII header (TOKASI02, eight decimal digits for UTF-8 manifest length, SHA-256 manifest digest in hexadecimal), a versioned JSON manifest and consecutive PDF and audio bytes with individual sizes and SHA-256 digests. Hashes check for damage. This release also reads TOKASI01 files, which hold no voice notes. Releases before voice notes refuse TOKASI02 files. Only load backups from trusted sources. The text manifest limit is 64 MiB, excluding PDFs. Sufficient memory and storage for the archive and restored copies are required.

## Release process

Follow [RELEASE.md](RELEASE.md). This build provides an installable web app. Pricing for native downloads and managed backups is a proposal. No subscription, checkout or hosted backup is active.

## Credits

Link suggestions use the all-MiniLM-L6-v2 sentence model (Apache 2.0), converted by Xenova. Speech recognition uses OpenAI's Whisper models, converted by the ONNX community, through Transformers.js and ONNX Runtime Web. Citation processing uses Citation.js and citeproc. [Chicago 17](https://github.com/citation-style-language/styles/blob/master/chicago-notes-bibliography-17th-edition.csl) and [MLA 9](https://github.com/citation-style-language/styles/blob/master/modern-language-association.csl) are bundled unchanged. Their author credits and Creative Commons Attribution-ShareAlike licence notices are in the CSL files. APA ships with the CSL plugin. The source retains its historical design handoff and build notes.

## Optional components

[Desktop packaging](desktop/README.md) covers the native shell and release checks. [Hosted accounts](cloud/README.md) covers the disabled-by-default payment and backup integration. In the free beta, hosted services never receive local research files. Cloud upload in a configured environment is manual and requires an explicit action.
