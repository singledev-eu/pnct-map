# Paid report polish: merge, hash letter codes, report 0.1.1 (2026-12-06)

Prompt: `.artifacts/paid-report-polish-prompt.md`. No deploys, no R2 uploads, no payment-provider calls. Everything below is on `main`, pushed.

## 1. Phase 0 merged

`feat/paid-report-phase0` was already on top of `main` (no rebase needed). Its suite:

- pytest: 348 passed.
- Vitest: 300 passed.
- e2e: 205 passed, no flaky tests.
- Worker: 20 passed, typecheck clean.

Fast-forwarded `main` `cb87ad1..caf684f` and pushed.

## 2. `fix/hash-letter-codes`

### Parish codes that are not six digits

CAOP 2025 has **18** of the 3,049 parish codes in the form `^\d{4}F[A-N]$`, all in Braga district. None of them is PNCT. There is no 0302FE. Every concelho code (DICO) has four digits.

| DICOFRE | Freguesia | Concelho | PNCT |
|---|---|---|---|
| 0302FA | União das freguesias de Milhazes, Vilar de Figos e Faria | Barcelos | no |
| 0302FB | União das freguesias de Negreiros e Chavão | Barcelos | no |
| 0302FC | União das freguesias de Quintiães e Aguiar | Barcelos | no |
| 0302FD | União das freguesias de Sequeade e Bastuço (São João e Santo Estevão) | Barcelos | no |
| 0302FF | União das freguesias de Tamel (Santa Leocádia) e Vilar do Monte | Barcelos | no |
| 0302FG | União das freguesias de Viatodos, Grimancelos, Minhotães e Monte de Fralães | Barcelos | no |
| 0302FH | União das freguesias de Vila Cova e Feitos | Barcelos | no |
| 0302FI | Barcelos | Barcelos | no |
| 0302FJ | Rio Covo (Santa Eulália) | Barcelos | no |
| 0302FK | Silveiros | Barcelos | no |
| 0302FL | Vila Boa | Barcelos | no |
| 0302FM | Vila Frescainha (São Martinho) | Barcelos | no |
| 0302FN | Vila Frescainha (São Pedro) | Barcelos | no |
| 0308FA | Sande (Vila Nova) | Guimarães | no |
| 0308FB | São Faustino | Guimarães | no |
| 0308FC | Serzedo | Guimarães | no |
| 0308FD | Tabuadelo | Guimarães | no |
| 0308FE | Vermil | Guimarães | no |

### What was wrong, and the fixes

- **`hash.ts`:** `#f=` accepted only `^\d{6}$`, so these 18 parishes could not be deep-linked. Both patterns now live in `data.ts`:
  - `PARISH_CODE = ^\d{4}(?:\d{2}|F[A-Z])$` covers the 6-digit form plus "F" and a capital letter. It is the shape of the real codes, no looser.
  - `CONCELHO_CODE = ^\d{4}$`.

  A Vitest test checks both against every shipped code. A code that matches the pattern but doesn't exist (e.g. `0302FZ`) is still dropped, because `select()` looks it up in the loaded data.
- **`data.ts` `featureId` (a real bug, worse than the hash):**
  - Feature-state ids were `parseInt(code, 10)`, so all 13 Barcelos letter codes got id 302 and all 5 Guimarães codes got 308. Selecting or hovering one of them would have lit up all of them, and id 302 also equals the decimal id that concelho 0302's code gives.
  - All-digit codes keep their decimal id (≤ 189999). Codes with letters are read in base 36, giving ≥ 1,681,462, so ids are unique. A test checks uniqueness across all parish codes and all concelho codes.
- **`drill.ts`:** the 3D view's per-feature variation used `parseInt(code, 10)`; it now uses `featureId`.
- **`shortlist.ts`:** the shared-list parser accepted `^\d{4}(\d{2})?$` and dropped letter codes. It now uses the same two patterns.
- **`search.ts`:** a comment claimed "6-digit dicofre"; it now refers to `PARISH_CODE`.
- **`worker/scripts/gen-codes.mjs`:** its sanity pattern `^\d{4}[0-9A-Z]{2}$` is now the same `PARISH_CODE`. The Worker itself checks codes against the real list (`codes.json`), and its tests already use `0302FA`.
- **Checked, no change needed:**
  - `main.ts` tells parish from concelho by `code.length`.
  - `panel.ts`, `concelho.ts` and `landcheck.ts` carry codes as strings.
  - `insights/data/prepare.py` already handles letters.
  - The other Python `isdigit` checks look at 4-digit INE concelho codes, at ISCED levels, or call `zfill(6)` on 6-character strings.

### Tests

- **Vitest, `web/src/hash.test.ts`:**
  - both patterns match every shipped code (3,049 parish codes, of which 18 have letters);
  - feature ids are unique;
  - a `#f=0302FA` parse/format round trip;
  - 8 invalid codes are rejected (`0302fa`, `0302F`, `0302FAA`, …);
  - a shortlist keeps letter codes.
- **Playwright, `web/tests/e2e/letter-codes.spec.ts`:**
  - opening `#f=0302FA` shows "União das freguesias de Milhazes, Vilar de Figos e Faria" in the panel and keeps `f=0302FA` in the URL;
  - feature-state marks 0302FA as selected and 0302FB (its old id-302 twin) as not selected;
  - `#f=0302ZZ` (bad shape) and `#f=0302FZ` (no such parish) select nothing.

  It uses `waitForParishView`, no `waitForTimeout`, and passed 9/9 on `--repeat-each=3`.
- **Link snapshot:** 0 differences, no update.
- **Full suite:**
  - pytest: 348 passed.
  - Vitest: 312 passed.
  - e2e: 208 passed, no flaky tests.
  - Worker: 20 passed, typecheck clean.

Fast-forwarded `main` `caf684f..3bd4621` and pushed.

## 3. `fix/report-polish` (REPORT_VERSION 0.1.1)

### (a) PNCT result in words

The Summary's status block now starts with a bold result line, followed by the existing legal line (and, for a disputed parish, the existing note with its sources). Glossary terms: "território PNCT", "fora do PNCT", "fontes divergentes".

| State | EN | PT |
|---|---|---|
| PNCT | Result: this parish is PNCT territory. | Resultado: esta freguesia é território PNCT. |
| not PNCT | Result: this parish is not PNCT territory. | Resultado: esta freguesia está fora do PNCT. |
| disputed | Result: not confirmed. The legal definition and the IEFP list disagree, so this report does not treat the parish as PNCT. | Resultado: por confirmar. A definição legal e a lista do IEFP divergem, pelo que este relatório não trata a freguesia como PNCT. |

### (b) The hazard box: "contested and suspended" checked against the law

I read the texts myself, extracted from the PDFs:

| Act | What it says (verbatim) | Text read |
|---|---|---|
| **Decreto-Lei 82/2021**, 13 Oct 2021 (SGIFR), original | Art. 42.º, n.º 1: "Os territórios correspondentes às classes de perigosidade «alta» e «muito alta» constituem APPS, identificados na carta de perigosidade de incêndio rural". Art. 60.º, n.º 1: in the APPS of those classes, "em solo rústico, com exceção dos aglomerados rurais, são interditos os usos e as ações de iniciativa pública ou privada que se traduzam em operações de loteamento e obras de edificação." | DR 1.ª série n.º 199 (copy hosted by cm-serta.pt) |
| **Decreto-Lei 49/2022**, 19 Jul 2022 | Preamble: the APPS restrictions on building "têm suscitado forte contestação por parte dos municípios". Art. 3.º: "Até à adaptação referida no n.º 3 do artigo 42.º […] mantêm-se em vigor as cartas de perigosidade constantes dos Planos Municipais de Defesa da Floresta contra Incêndios." That adaptation was then due by 31 March 2023 (new art. 42.º, n.º 3). | `files.dre.pt/1s/2022/07/13800/0000300006.pdf` (official) |
| **Decreto-Lei 56/2023**, 14 Jul 2023 | New art. 42.º, n.º 1: the high and very high classes "constituem a base para o processo de delimitação das APPS". New art. 60.º, n.º 1: the ban applies "nos territórios incluídos nas APPS com condicionamentos à edificação, em resultado da aplicação da metodologia prevista no n.º 3 do artigo 42.º". Art. 79.º: PMDFCI in force until 31 Dec 2024. | Consolidated text "versão à data de 14-7-2023", published by sgifr.gov.pt (AGIF). I could not get the act's own DR page: it is rendered with JavaScript. |
| **Decreto-Lei 6/2025**, 11 Feb 2025 | Amends art. 79.º only: PMDFCI "produzem efeitos até 31 de dezembro de 2025". | DR 1.ª série n.º 29 (copy hosted by cm-ilhavo.pt) |
| **Decreto-Lei 86/2026**, 15 Apr 2026 | Amends art. 79.º only: PMDFCI "produzem efeitos até 31 de dezembro de 2026" (effective 1 Jan 2026). | DR 1.ª série n.º 73 (copy hosted by cm-ilhavo.pt) |

**Verdict:**
- **"Contested" is sourced:** the government said so in the preamble of DL 49/2022.
- **"Suspended" is not accurate.** Nothing suspended the rules. DL 49/2022 kept the *older municipal (PMDFCI) hazard maps* in force pending the APPS adaptation. DL 56/2023 then rewrote art. 42/60, so the hazard classes are only the *basis* for delimiting the APPS and the building ban applies inside the APPS delimited by the sub-regional commissions. DL 6/2025 and DL 86/2026 only extend the PMDFCI (now to 31 Dec 2026).

So I replaced the sentence with the cited rule.

- **Report, EN:** "A hazard classification of the land, not a building rule. Under Decreto-Lei 82/2021 (art. 42 and 60, as amended by Decreto-Lei 56/2023), the high and very high classes are only the basis for delimiting priority prevention and safety areas (APPS): the building restrictions apply inside the APPS the sub-regional commissions delimit, not to the classes as such. In 2022, after strong contestation by the municipalities, the hazard maps of the municipal plans (PMDFCI) were kept in force until the APPS are adapted (Decreto-Lei 49/2022, art. 3). What may be built is set by the PDM and the câmara."
- **Report, PT:** the same, with the PT glossary terms.
- **Site** (`strings.en.ts` / `strings.pt.ts` `hazardNote`): the same text without the 2022 sentence. The land check panel and the About dialog both show it; the legend has no explainer sentence.
- **Other updates:** `docs/land-check/DATA.md` (with the quotes) and the glossary (APPS, building restrictions, sub-regional commissions, the result lines).
- **Sources table:** a new row "Hazard map and building rules: Decreto-Lei 82/2021 (SGIFR), art. 42 and 60, as amended by Decreto-Lei 49/2022 (art. 3) and Decreto-Lei 56/2023". Its link goes to the DR consolidated text, and it notes that the later amendments touch art. 79 only.

**Not verified:**
- **Lei 18/2026** (5 May 2026) also amends DL 82/2021. Per the SGIFR legislation index it covers tree-cutting rules and contraordenações, but I did not read it, so I can't rule out that it touches art. 42/60.
- **The DL 56/2023 wording** comes from the consolidated text on sgifr.gov.pt, not the act's DR page.
- **Which hazard map applies today.** I did not find an act that says whether a given câmara uses the ICNF 2020–2030 map or its PMDFCI map for APPS today. The note doesn't claim either way.

### (c) No line breaks inside hyphenated place names

- **The fix:** `report.typ` has `#show regex("\p{Lu}\p{L}*(?:-\p{L}+)+"): it => box(it)`. Every hyphenated run that starts with a capital becomes an unbreakable box, wherever it appears: title, services table, concelho, sentences.
- **Coverage:** all 34 hyphenated parish, concelho and district names contain such a run (d'El-Rei through "El-Rei"), and so do all facility names except two lower-case shop words.
- **Why not U+2011:** Noto Sans Regular and Bold both have the glyph (uni2011). But Typst maps it back to U+2011 in the PDF text, so a name copied from the report would not be the real name. Copied text from the boxed version gives plain hyphens (checked with PyMuPDF).
- **Why only capitalised runs:** boxing *every* hyphenated run (URLs included) made PDFs about 6% bigger.
- **Before:** the 0.1.0 run had 11 breaks inside place names: Proença-a-Nova ×4, Albergaria-a-Velha ×3, and Idanha-a-Velha, Condeixa-a-Nova, Montemor-o-Velho, Cantim-Reguenga ×1 each.
- **After:** the full 0.1.1 run (6,098 PDFs) has 0 breaks outside URLs, no text block past the right margin, and no U+2011.
- **Left as before:** long lower-case PDM URLs still wrap at hyphens, as in 0.1.0.
- **Test case:** the longest parish name, 070107 "União das freguesias de Alandroal (Nossa Senhora da Conceição), São Brás dos Matos (Mina do Bugalho) e Juromenha (Nossa Senhora do Loreto)" (138 characters). I also rendered 011321 (Santiago de Riba-Ul).

### Tests

`tests/test_report_model.py` gained 9 tests, 43 in total:

- the PNCT result text for the 3 states × 2 languages, exact strings, with the disputed note present only for the disputed parish;
- the hazard note has no "suspen…" and cites 82/2021, 56/2023, 49/2022 and the articles (EN and PT);
- the Sources table lists the acts, and `REPORT_VERSION` is 0.1.1.

### Samples

In `.artifacts/paid-report/`, overwritten, EN and PT:
- `050520` Monsanto e Idanha-a-Velha (PNCT);
- `160209` Dem (disputed);
- `110656` Arroios (not PNCT);
- `070107` the longest name;
- `011321` Riba-Ul.

I rasterized and looked at all 40 pages.

### Full `make reports`

| | 0.1.0 | 0.1.1 |
|---|---|---|
| Time (wall, 6 workers, M3) | 117.3 s | 125.7 s |
| PDFs | 6,098, 753 MiB | 6,098, 787 MiB |

That is +7% time and +4.5% size. About 20 MiB is the new text (result line, longer hazard note, the extra Sources row); the rest is the boxes.

## Test results (`fix/report-polish`)

- **Worker:** 20 passed, typecheck clean.
- **pytest:** 357 passed (348 + the 9 new report tests).
- **Vitest:** 312 passed, `ui-text.guard` included; link snapshot at 0 differences.
- **e2e:** 208 passed in 15.6 min, no flaky tests.

Fast-forwarded into `main` and pushed. Nothing was deployed.

## What's left for you to check

- **The new hazard wording.** On the site it's in the land check panel and in About (PT and EN); in a sample PDF it's on page 2. Ideally have someone who knows Portuguese planning law read it.
- **Lei 18/2026 is unread** (see 3b). Whether a given câmara uses the ICNF map or its PMDFCI map for APPS can't be answered from open data.
- **A letter-code deep link on the phone**, once deployed, e.g. `https://pnct.singledev.eu/#f=0302FA`. Nothing is deployed: production still shows the old hazard note and drops letter-code links until you run `npm run deploy:preview` / `npm run deploy`.
- **The R2 upload, when you do it,** must use `data/reports/0.1.1/`. `worker/wrangler.toml` `REPORT_VERSION` is already bumped to `0.1.1`, not deployed.
