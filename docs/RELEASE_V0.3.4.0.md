# THE IT BRIDGE — Release V0.3.4.0 (Admin workbook import, final review)

Status: **DEV build. Not deployed.** No Production deployment. No migration has been run on any deployed database.
Base: V0.3.3.3 (`af92e2e`). Contract: `THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx`.
Delivery: one patch, `itb_v0.3.4.0_final.patch`, against `af92e2e`. It supersedes the earlier consolidated patch.

Legend: **PASS** = executed in this release and passed. **FAIL** = executed and failed. **NOT TESTED** = not executed; the reason is stated.

---

## 1. Release notes

### Fixed in the final review
- **BUG-UI-001 — text contrast.** Text in the vocabulary information boxes (usage note, nuance, note, related-word nuance) was almost invisible. Root cause: the legacy alias `--navy-2` was defined as `var(--light-blue)`, a background colour (#E0F2FE), and then used as a text colour in `.note` and `.rel-nuance`. Measured ratio: 1.09:1. Fix: `--navy-2` is now the text colour `#2B4A6F` (8.65:1 on the box). Full record in §5.
- **Primary text and button colour** `--primary` changed from `#0284C7` to `#0369A1` (the V0.3.3.2 `--primary-dark` value). White on `#0284C7` measured 4.1:1; white on `#0369A1` measures 5.93:1. The V0.3.3.2 blue is kept as `--brand` for decorative use. The layout and palette are otherwise unchanged.
- **Muted text on coloured tints** (related-word counter and chevron): `#4E5F75` (6.13:1 on the tint, was 4.47:1). The global `--text-2` token is unchanged.
- **Every imported example is shown.** The vocabulary card and flashcard back used to show only the first example per word. All examples are now listed, each with its own speak button.
- **Speak buttons on every item:** each example, pattern and related-word example has a speak button; the duplicate "Nghe câu" in related items was removed.
- **ZIP resource limits, checked before decompression.** A small `.xlsx` could expand into a very large package in memory. The browser now reads the central directory first and refuses packages with more than 100 parts, any part over 8 MB uncompressed, a compression ratio over 100:1, or a total over 24 MB uncompressed. Each refusal has a readable Vietnamese message.
- **Boolean formula cells.** LibreOffice saves booleans as `TRUE()` / `FALSE()` formulas with no cached value. These are now read as literal booleans. Before the fix, every `is_published` cell in a LibreOffice-saved copy was rejected.

### Added earlier in this release (unchanged)
- Admin workbook import (`#admin-import`, admin only) for the five V1.1 sheets: `05_Categories`, `01_Vocabulary`, `02_Examples`, `03_Patterns`, `04_RelatedWords`.
- Validation before any write (browser and database), preview, skip-existing default, explicit update mode with confirmation, import history (admin RLS), template download, Japanese speak buttons for patterns and related examples.
- ExcelJS 4.4.0 and JSZip 3.10.1, self-hosted under `public/vendor/`, loaded only on the admin import screen.
- Migration `0005_v0340_bulk_import.sql` (consolidated; `0006` removed; not deployed).

### Removed
- Single-sheet legacy functions `admin_preview_vocabulary_import`, `admin_import_vocabularies`, `vocab_import_validate`. Migration 0005 drops them if they exist.
- CSV import. Only `.xlsx` is accepted.
- SheetJS (`xlsx`) from the frontend and the test tree.
- Obsolete tests `tests/test_import_db.js` and `tests/integration/import_live_check.js` (they targeted the removed functions).

### Not in this release
- Audible Japanese speech (NOT TESTED; see §3.3).
- Supabase Cloud DEV and Production (NOT TESTED).
- Physical phones and real Excel (NOT TESTED).

---

## 2. Requirement traceability (current release only)

Earlier IDs `IMP-01` to `IMP-04` (single-sheet / CSV flow) are withdrawn and replaced below. Rows marked `AUTH-*` are unchanged from V0.3.4.0 draft.

| ID | Requirement | Implementation | Evidence | Status |
|---|---|---|---|---|
| IMP-01 | Import the five V1.1 sheets with exact names and headers | `public/js/import.js` `SHEETS`; `admin_workbook_check` | `test_workbook_browser`: field-by-field equality with the independent reader; LibreOffice copy equal too | PASS |
| IMP-02 | Validation of all sheets before any write; errors name sheet and workbook row | Browser checks; `admin_workbook_check` | `test_workbook_import` (invalid workbook, nothing written); `test_workbook_browser` (row 2 errors) | PASS |
| IMP-03 | Atomic parent/child import | Single function call, rollback on error | `test_workbook_import`: forced failure leaves no rows | PASS |
| IMP-04 | Skip-existing is the default and does not overwrite | `p_mode = 'skip'` | `test_workbook_live`: IT-0011 unchanged, children and favourite kept | PASS |
| IMP-05 | Update mode requires explicit confirmation | `p_mode = 'update'` and `p_confirm = true`; UI checkbox | `test_workbook_import` (refused without confirm); `test_workbook_live` (button hidden until ticked) | PASS |
| IMP-06 | Preview writes nothing | `admin_preview_workbook` | `test_workbook_import`: snapshot unchanged; `test_workbook_live`: 10 words still in DB after preview | PASS |
| IMP-07 | Duplicate detection | Duplicate code in file; existing code in database | `test_workbook_import`: 0 duplicates after reimport | PASS |
| IMP-08 | Import history, admin only | `import_history` with RLS | `test_workbook_live`: member and anonymous cannot read; admin sees 3 rows | PASS |
| IMP-09 | Template download and reimport | `ITB_IMPORT.downloadTemplate()` | `test_workbook_browser`: captured blob passes header validation; reimport round trip | PASS |
| IMP-10 | Authorization at database level | `is_admin()` in each function; execute denied to member and anon | `test_workbook_live`: 42501 for member and anon | PASS |
| IMP-11 | Batch limits enforced at database level | 50 categories, 500 vocabularies, 2000 examples, 2000 patterns, 1000 related; 2 MB payload | `test_workbook_import` §12: 5 over-limit cases, payload over 2 MB, exact 500 boundary | PASS |
| IMP-12 | Compressed-workbook limits before decompression | ZIP checks in `import.js` (`zipLimitProblem`) | `test_workbook_browser`: `part_too_large`, `bad_ratio`, `too_many_parts`, `total_too_large` fixtures each refused with its code | PASS |
| IMP-13 | Oversize file refused before reading | `MAX_BYTES` 2 MB check | `test_workbook_browser`: 2 MB + 1 byte refused | PASS |
| IMP-14 | Rollback | `supabase/rollback/0005_down.sql` | `test_workbook_import`: data kept; re-apply works | PASS |
| IMP-15 | Preserve profiles, favourites, progress, UUIDs | No writes to those tables; update keeps UUID | `test_workbook_live`: favourite and progress still attached after update | PASS |
| CNT-01 | Every imported example shown on the card and flashcard | `mapWord` returns `examples`; `WordCard` renders all | `test_workbook_live` content check: 10 words, example counts equal the workbook | PASS |
| CNT-02 | Every imported pattern and related word shown | `WordCard`, `RelatedSection` | `test_workbook_live` content check: pattern, synonym and antonym counts equal the workbook | PASS |
| TTS-01 | Speak button on every Japanese learning item (word, example, pattern, related word, related example) | `SpeakBtn` on each | `test_workbook_live` content check: all 10 words; wiring checks `lang = ja-JP` | PASS (wiring). Audible: NOT TESTED |
| UI-001 (BUG-UI-001) | Text contrast WCAG AA 4.5:1 for normal text across vocabulary, profile, auth, admin, import | §5 | `test_workbook_live` contrast audit at desktop and 390 px: 0 failing text nodes on all screens | PASS |
| UI-002 | Layouts at desktop and mobile without horizontal overflow | CSS unchanged except tokens | `test_workbook_live`: overflow checks on 6 screens at 390 px and desktop | PASS (emulated viewport). Physical phones: NOT TESTED |
| UI-003 | Japanese Light UI design preserved | Tokens changed minimally (§1) | Screenshots before and after (§5.4) | PASS (visual review by the reviewer required) |
| AUTH-01 | Confirmation redirect and resend (KI-56, KI-57) | Code | `test_auth_flow` static checks | PASS static. Live: NOT TESTED |
| AUTH-02 | Clear unconfirmed-account message (KI-58) | Code | `test_auth_flow` static checks | PASS static. Live: NOT TESTED |
| AUTH-03 | One redirect source (KI-59) | Code | `test_auth_flow` static checks | PASS static |
| PAL-01 | V0.3.3.2 palette tokens still declared | `--brand` keeps `#0284C7`; `--primary` changed (documented) | `test_footer` F-14 PASS; `smoke` palette check updated to the documented value | PASS |

---

## 3. Test results

### 3.1 Current release, `npm test` in `tests/`

Exit code **0**. Every suite printed 0 FAIL. Counts are from the final run of this release.

| Suite | Result |
|---|---|
| test:db | 36 PASS, 0 FAIL |
| test:privileges | 28 PASS, 0 FAIL |
| test:rpc | 11 PASS, 0 FAIL |
| test:admin-write | 23 PASS, 0 FAIL |
| test:seed | 11 PASS, 0 FAIL |
| test:roundtrip | exit 0 (prints no count; KI-69) |
| test:search | 28 PASS, 0 FAIL |
| test:paging | 17 PASS, 0 FAIL |
| test:membership | 59 PASS, 0 FAIL |
| test:future | 20 PASS, 0 FAIL |
| test:rollback | 9 PASS, 0 FAIL |
| test:docs | 4 PASS, 0 FAIL |
| test:assets | 11 PASS, 0 FAIL, 0 blocked |
| test:footer | 63 PASS, 0 FAIL |
| test:account-ui | 66 PASS, 0 FAIL |
| test:embeds | 10 PASS, 0 FAIL, 1 NOT TESTED (live PostgREST select needs `ITB_REST_URL`) |
| test:import (module logic) | 19 PASS, 0 FAIL |
| test:workbook (PGlite, real workbook, batch limits) | **80 PASS, 0 FAIL** |
| test:workbook-browser (headless Chrome) | **25 PASS, 0 FAIL** |
| test:workbook-live (Postgres, PostgREST, app in Chrome) | **66 PASS, 0 FAIL, 1 NOT TESTED** (audible TTS) |
| test:auth | 9 PASS, 0 FAIL |
| test:ui (smoke) | ALL SMOKE PASS, 0 FAIL (the script now exits non-zero on failure) |

### 3.2 Changes in counts since the first V0.3.4.0 draft

These are new checks, not removed ones. Every check from the draft still runs.

| Suite | Draft | Current | New checks |
|---|---|---|---|
| test:workbook | 61 | 80 | Over-limit payloads per sheet (5), payload over 2 MB, exact 500 boundary |
| test:workbook-browser | 18 | 25 | Four ZIP limits, LibreOffice second producer (parse plus field equality) |
| test:workbook-live | 47 | 66 | Content counts and speak buttons for all 10 words; contrast audit on 7 screens; overflow checks; screenshots |
| test:footer | 63 | 63 | F-14 kept, updated for `--brand` |
| test:ui (smoke) | ALL SMOKE PASS | ALL SMOKE PASS | Palette pin updated; exit code now enforced |

### 3.3 NOT TESTED in this release

| Item | Reason |
|---|---|
| Audible Japanese speech (all TTS items) | The headless Chrome has no `ja-JP` voice (`getVoices()` returns 0). Wiring is PASS (`lang = ja-JP`, correct text). |
| Microsoft Excel and Google Sheets output | Not installed in this environment. The V1.1 workbook and a LibreOffice-saved copy were tested. |
| Supabase Cloud DEV and Production | Not deployed, by instruction. |
| Physical phones, Safari, Firefox | Mobile layout was tested in headless Chrome with a 390 px emulated viewport only. |
| Live PostgREST select for vocabulary (`test:embeds`) | Needs `ITB_REST_URL` pointing at a running PostgREST. |
| Visual sign-off on the colour change | Screenshots are attached (§5.4); a human reviewer must confirm the look. |

---

## 4. Migration, deployment and rollback

### Migration (DEV first)
1. Back up DEV: `node scripts/backup.mjs` (see `docs/BACKUP_RESTORE.md`).
2. Apply `supabase/migrations/0005_v0340_bulk_import.sql` after 0001 to 0004. Idempotent. Drops the legacy single-sheet functions if present, creates `import_history` with RLS. No change to vocabularies, examples, patterns, related words, categories, profiles, favourites or progress.
3. Check: `select to_regprocedure('public.admin_import_vocabularies(jsonb)')` returns null; `select to_regprocedure('public.admin_import_workbook(jsonb,text,boolean,text)')` returns a value; `select relrowsecurity from pg_class where relname='import_history'` returns true.
4. Deploy the frontend to a DEV Pages preview. Environment variables are unchanged.
5. As an admin on DEV: download the template; upload the V1.1 workbook; check the preview; import; reimport and confirm 0 inserted.
6. Production: only after explicit approval, after repeating steps 1 to 5 there.

### Deployment
- Cloudflare Pages build unchanged. New static files: `public/vendor/exceljs/4.4.0/*`, `public/vendor/jszip/3.10.1/*`.
- No new secret. The browser never receives the service-role key.
- Order: migration, then frontend. The previous frontend calls no import RPC, so either order is safe.

### Rollback
- Frontend: redeploy the V0.3.3.3 build.
- Database: `supabase/rollback/0005_down.sql` after a backup. Removes the import functions and `import_history` only. Export `import_history` first if the audit trail is needed.
- Verified on PGlite (rollback, data kept, re-apply). Not verified on a deployed database (NOT TESTED).

---

## 5. BUG-UI-001 — record and verification

### 5.1 Root cause
`public/css/styles.css` defined `--navy-2: var(--light-blue)`. `--light-blue` is the background tint `#E0F2FE`. `.note` and `.rel-nuance` used `--navy-2` as their text colour, so the usage/nuance/note text was light blue on a near-white box. `.nav-sep` used the same alias as a background; it now uses `--light-blue` directly, so its look is unchanged.

### 5.2 Measured before and after (WCAG 2.x contrast)

| Pair | Before | After | Need |
|---|---|---|---|
| Related-word nuance text on its box (the reported case) | 1.09:1 (`#E0F2FE` on `#F5FAFE`) | 8.65:1 (`#2B4A6F`) | 4.5:1 |
| White on primary button | 4.10:1 (`#0284C7`) | 5.93:1 (`#0369A1`) | 4.5:1 |
| Primary text on white | 4.10:1 | 5.93:1 | 4.5:1 |
| Primary text on light-blue tag/nav | 3.57:1 | 5.17:1 | 4.5:1 |
| Grey counter on green tint | 4.47:1 (`#64748B`) | 6.13:1 (`#4E5F75`) | 4.5:1 |
| Grey counter on red tint | 4.48:1 | 6.15:1 | 4.5:1 |

### 5.3 Audit
`tests/e2e/lib_contrast.js` checks every visible text node in the real page. It composites each background up the ancestor chain and checks gradients against every stop. Thresholds: 4.5:1 normal text, 3:1 large text.
- The auditor was self-tested on a page with known bad and good samples (bad flagged, good passed). A first version passed everything because colour values were read as arrays and produced NaN. That was found and fixed; a non-finite ratio now counts as a failure.
- Before the fix (first real run): the audit failed on the vocabulary card (desktop and mobile), profile, login, sign-up and admin import screens. Examples: the grey counter, primary buttons, footer links, auth links.
- After the fix: 0 failing text nodes on all screens at desktop and 390 px.

### 5.4 Screenshots (headless Chrome, emulated viewport)
- Before: `screenshots/before/` (vocab_card_desktop, vocab_card_mobile, profile_desktop, login_desktop/mobile, signup_desktop/mobile, admin_import_desktop/mobile)
- After: `screenshots/after/` (same names)

### 5.5 Vocabulary content verification
- Every workbook word is checked for number of examples, patterns, synonyms and antonyms against the independent reader's output (`tests/fixtures/workbook_v1.1.json`), and a speak button is checked on each item.
- Before the fix the card rendered only the first example for each word (`mapWord` kept `[0]`). The content check was not run against the old card in its final form, because its selector `.examples .example` needs the new container.
- After the fix: all 10 words match the workbook counts (examples, patterns, synonyms, antonyms) and each item has a speak button.

---

## 6. Security review

### 6.1 Shipped browser bundles

| File | Version | SHA-256 (re-checked in this release) |
|---|---|---|
| `public/vendor/exceljs/4.4.0/exceljs.min.js` | ExcelJS 4.4.0 | `6a117e88e5f031b63d6741b9b441d2bf662212c2ed4bef18fa68b83812c52d90` |
| `public/vendor/jszip/3.10.1/jszip.min.js` | JSZip 3.10.1 | `acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e` |

### 6.2 What is in the ExcelJS bundle
A check of the bundle for each declared dependency (by code signature, not the build manifest):
- Present: `readable-stream`, `saxes`, `xmlchars`, `dayjs`, `uuid`, `buffer` (Feross), `tmp` (string match only; not confirmed as code), `lodash` (string match).
- Absent: `unzipper`, `archiver`. These are Node-only, and their advisories do not reach the browser build.
- `uuid`: the only call in the bundle is `uuid.v1`. The advisory (`<11.1.1`) concerns v3, v5 and v6 with a caller-supplied buffer. **Not reachable from this bundle.**

### 6.3 npm audit on the exact shipped versions
A clean project with `exceljs@4.4.0` and `jszip@3.10.1` (lockfile generated) reports 8 advisories (6 moderate, 2 high):
- `unzipper` (high, Zip Slip, `<=0.12.3`), `archiver`, `archiver-utils`, `zip-stream`, `glob`, `rimraf`: all Node-only dependencies of ExcelJS. **Not in the shipped bundle.**
- `exceljs` itself is listed because of its dependency chain. npm proposes a different `exceljs` version as the fix. The release does **not** take it: the parser is tested against 4.4.0, and a change of version would need its own test run.
- `uuid` (moderate): see 6.2. Not reachable.
- The JSZip tree (`pako` 1.0.11, `lie`, `setimmediate`, `readable-stream` 3.6.2) reports **0 advisories**.

### 6.4 Test tree
`npm audit` in `tests/` reports **0 vulnerabilities**.

### 6.5 Database and access control
- Each import function checks `is_admin()` and raises `42501` otherwise. Execute is granted to `authenticated`; the function enforces admin.
- `import_history`: RLS enabled; admin-only select; no insert, update or delete for clients.
- The live test runs against a throwaway local database. It refuses a non-localhost connection string and generates its JWT secret per run.

### 6.6 Browser
- File size capped at 2 MB before reading; package checked for part count, part size, compression ratio and total size before decompression (§1).
- Cells are read as text; formulas use the cached result, or a literal `TRUE()`/`FALSE()`, otherwise empty (reported as missing).
- The import sends JSON only; the database validates it again.

---

## 7. Known issues

| ID | Level | Issue | Action |
|---|---|---|---|
| KI-61 | M | Audible Japanese speech NOT TESTED (no `ja-JP` voice in test Chrome) | Check on a device with a Japanese voice before sign-off |
| KI-62 | H | Import on Supabase Cloud DEV NOT TESTED | Run §4 steps on DEV |
| KI-63 | M | Failed imports are not written to `import_history` | Add an error log if rejected files must be audited |
| KI-64 | M | Update mode replaces child rows only for sheets that contain rows for a code; omitting a sheet keeps the old children | Document for admins; add an explicit clear option if needed |
| KI-65 | L | The namespace rewrite covers the SpreadsheetML main prefix only; unusual packaging may still fail | Report such files |
| KI-66 | M | `uuid` advisory not reachable (only `uuid.v1` is called). Node-only ExcelJS dependencies have advisories but are not shipped. Re-audit at each ExcelJS upgrade | Re-run §6.3 at each upgrade |
| KI-68 | L | React, React DOM and supabase-js still load from CDNs in production (unchanged architecture) | Decide on self-hosting later |
| KI-69 | L | `test:roundtrip` exits 0 but prints no count | Add a count line |
| KI-70 | L | Batch limits and ZIP limits are now tested (closed). Remaining: a real 2 MB file produced by Excel | Covered by KI-71 |
| KI-71 | M | Microsoft Excel and Google Sheets NOT TESTED. A LibreOffice-saved copy of the V1.1 workbook was tested and passes | Test with a file saved by Excel and by Google Sheets |
| KI-72 | L | `smoke.js` previously exited 0 when checks failed; now fixed (exit 1). Any future failing smoke check now fails the run | None |
| KI-56 to KI-60 | H | Auth and email flows need Supabase Cloud verification | Carried over from the V0.3.4.0 draft |

---

## 8. Verification commands

```
cd tests
npm ci
npm test                       # full regression; the live step needs Postgres and PostgREST, otherwise it is NOT TESTED
npm run test:workbook          # PGlite database checks
npm run test:workbook-browser  # headless Chrome parser checks
ITB_SCREEN_DIR=/path/to/screens npm run test:workbook-live   # also saves the screenshots
```

Environment for the live suites: `ITB_PG_ADMIN_URL` (default `postgres://postgres@127.0.0.1:5434/postgres`), `ITB_POSTGREST_BIN` (default `/tmp/itb_live/postgrest`), `CHROME_PATH` (default `/usr/bin/google-chrome`). The live suite drops and recreates a database named `itb` on that cluster. Use a throwaway cluster.
