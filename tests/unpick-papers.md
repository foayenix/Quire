# Unpick on published papers

The PDF integration tests load the actual article files, extract their text with PDF.js, parse citations and build editable Tokasi projects in memory. The six papers below span 144 PDF pages. The repository contains the tests and observations only. Keep source PDFs and extracted text outside the checkout.

## Run

Use the project's installed dependencies and Node 22.18+ or 24. Run from the repository root.

```sh
node --experimental-strip-types --test tests/unpick-pdf.test.mjs
```

This generates text-layer PDFs in memory and checks column order, running headers, blank pages, grouped citation reconstruction, cancellation, preservation of the file bytes and size limits. Tests of individual publications skip unless the directory is set.

Place the six corresponding PDF editions in a separate local directory using the filenames below. Set `UNPICK_PAPER_DIR` to that directory. The test process reads local files only.

```sh
UNPICK_PAPER_DIR=../papers node --experimental-strip-types --test tests/unpick-pdf.test.mjs
```

To try one paper, add `--test-name-pattern=simpson` before the test filename. The links identify each work. Publisher proofs, proceedings and preprints can differ in page numbering, citation style, content and text encoding. Check the edition before interpreting a change in counts as a regression.

## Results on the tested editions

| PDF and paper | Pages | Bibliography entries | Markers | Matched targets | Selected check |
| --- | ---: | ---: | ---: | ---: | --- |
| `simpson.pdf` · [Simpson et al., Seq2Event (2022)](https://eprints.soton.ac.uk/458099/1/KDD22_paper_CReady_v20220606.pdf) | 11 | 35 | 49 | 60 | Page 1, [9, 34] → Decroos and Watson et al. |
| `robberechts.pdf` · [Robberechts et al., A Bayesian Approach to In-Game Win Probability in Soccer (2021)](https://lirias.kuleuven.be/3466717) | 10 | 41 | 42 | 63 | Page 2, [1, 32] → Albert & Bennett and Pettigrew |
| `bransen.pdf` · [Bransen & Van Haaren, Player Chemistry (2020)](https://www.sloansportsconference.com/research-papers/player-chemistry-striving-for-a-perfectly-balanced-soccer-team) | 25 | 10 | 12 | 12 | Page 10, [10] → Prokhorenkova et al. |
| `anzer.pdf` · [Anzer & Bauer, A Goal Scoring Probability Model (2021)](https://doi.org/10.3389/fspor.2021.624475) | 15 | 48 | 36 | 55 | Page 2, (Beshai, 2014) → Buckets |
| `decroos.pdf` · [Decroos et al., Actions Speak Louder than Goals (2019), arXiv 1802.07127v2](https://lirias.kuleuven.be/2823063) | 11 | 29 | 30 | 42 | Page 1, [1, 5, 20, 21] → Altman, Caley, Lucey et al. and Mackay |
| `ezuruike.pdf` · [Ezuruike & Prieto, The use of plants in the traditional management of diabetes in Nigeria (2014), numbered proof](https://pubmed.ncbi.nlm.nih.gov/24929108/) | 72 | 766 candidates | 709 | 675 | Page 4, (Gbolade, 2009) → Lagos plant inventory |

A marker is a citation group in the paper. A group naming three references counts as one marker and up to three matched targets. A repeated reference within a sentence can produce a single editable thread. Partially matched groups remain in the original wording for review. The tests check that each thread points to an existing source and sentence and starts as a citation. The selected checks compare actual links to the corresponding bibliography entries.

## Independent checks and limits

- Across the six editions the editable projects contained 887 distinct sentence-to-source links. Each was reachable by focusing the corresponding sentence and source on the board. The 72-page review opened on four papers and three passages, with eight links visible out of 658. The preselected Lagos inventory connects PDF pages 2, 3 and 4. These counts describe extracted citations, not evidence quality.
- For the four papers using square brackets, compare `pdftotext -raw` output with the PDF and count numeric groups in the text, including appendices and excluding bibliography labels. Review bracketed mathematical intervals, vectors and model settings separately. The independently counted markers and expanded targets agreed with the first-pass counts above on those editions.
- The [Frontiers article](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2021.624475/full) lists 48 references. Its grouped and narrative parenthesised citations account for the 55 targets above. A bare author and year in Table 1 falls outside the supported syntax. Matching totals cannot establish that every span, parsed title or source association is correct.
- The Nigerian review is a stress case. Its numbered margins and long tables can interleave cells and split author names. In the tested run, 76 target mentions were missing or ambiguous. The test checks the Gbolade link and reports overall counts without asserting the bibliography total. Review the PDF directly before relying on table data.
- To test the evidence workflow manually, attach `decroos.pdf` to reference [10] in the Simpson project or [6] in the Bransen project. Compare the source passage to the claim before recording any assessment. A match to a bibliography entry alone establishes no evidential support.
- The integration tests do not assess UI behaviour, source truth, OCR, exact typography or reproduction of the original layout. PDF.js can log standard-font warnings in Node for some PDFs. Check the text and the selected markers if a different runtime changes the output.
