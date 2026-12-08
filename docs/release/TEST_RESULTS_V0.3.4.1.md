# Test results — V0.3.4.1 final

Run on: local sandbox (Linux, Node 22, Postgres 16.15, PostgREST 12.2.3, headless Google Chrome). Source: the final working tree of feature/v0.3.4.1, based on 5fa46a1. Synthetic test databases only. **No Production system was used.**

Status key: **PASS** / **FAIL** / **NOT TESTED** (reason given).

## A. Full regression suite — `npm test` (tests/)
Final run exit code: **0**.

| Suite | Result | Status |
|---|---|---|
| test:db | 36 passed, 0 failed | PASS |
| test:privileges | 28 passed, 0 failed | PASS |
| test:rpc | 11 passed, 0 failed | PASS |
| test:admin-write | 23 passed, 0 failed | PASS |
| test:seed | 11 passed, 0 failed | PASS |
| test:roundtrip | 1 PASS (10 words, 62 related items match V0.2 field by field) | PASS |
| test:search | 28 passed, 0 failed (search parity incl. Vietnamese folding) | PASS |
| test:paging | 17 passed, 0 failed (RPC contract, children scope, clamp) | PASS |
| test:membership | 59 passed, 0 failed | PASS |
| test:future | 20 passed, 0 failed | PASS |
| test:rollback | 9 passed, 0 failed | PASS |
| test:docs | 4 passed, 0 failed | PASS |
| test:assets | 11 passed, 0 failed, 0 blocked | PASS |
| test:footer | 63 passed, 0 failed | PASS |
| test:account-ui | 66 passed, 0 failed (favourites, progress, auth gates, ADMIN/USER) | PASS |
| test:embeds | 10 passed, 0 failed, 1 NOT TESTED in this npm run (live PostgREST not configured; see B) | PASS (offline) / see B |
| test:import | 19 PASS, 0 FAIL | PASS |
| test:workbook | 80 PASS, 0 FAIL (includes over-limit ZIP and five-sheet cases) | PASS |
| test:workbook-browser | 25 PASS, 0 FAIL | PASS |
| test:workbook-live | 74 PASS, 0 FAIL (fresh database with migrations 0001–0006; contrast audit; TTS wiring; responsive overflow) | PASS (1 TTS item NOT TESTED, see D) |
| test:auth | 9 passed, 0 failed | PASS |
| test:ui (smoke) | ALL SMOKE PASS | PASS |
| test:v0341-read | run separately with ITB_TEST_DB_URL (see C) | PASS (C) |

## B. Live PostgREST embed check (test_embed_hints.js with ITB_REST_URL)
Run against a fresh database built from migrations 0001–0006 with seed data, through a local PostgREST.
- **14 passed, 0 failed, 0 not tested.** Includes "no PGRST201", all 10 seed words load, related-word counts match the database.
- Earlier attempt against the performance database failed only because that database has generated codes (IT-000001) instead of seed codes; this was a test-data mismatch, not an application fault, and is not counted.

## C. V0.3.4.1 read-function security (test_v0341_read_security.js)
Run as the `anon` role inside a transaction that is rolled back.
- **11 passed, 0 failed.** Draft word not returned; soft-deleted word not returned; total equals published non-deleted count; stats total matches; at most 20 codes per page; out-of-range page clamps; literal `%` and `_` in search match nothing; empty include list returns zero rows; unknown JLPT value returns zero rows without error.

## D. Browser and visual checks (live suite)
- Admin Bulk Import desktop 1280 px and mobile 390 px: screenshots taken; no horizontal overflow at 360, 390, 768, 1024, and desktop (live suite).
- Vocabulary list and pager: no horizontal overflow at 360, 390, 768, 1024 and desktop (live suite).
- WCAG AA text contrast audit on preview, update notice, and import screens: PASS (live suite).
- Japanese TTS: wiring PASS (speak buttons on every item; utterance language ja-JP). **Audible playback NOT TESTED**: the headless Chrome has no ja-JP voice (getVoices returned 0).
- Flashcard cross-page navigation (next/previous at page boundary): **NOT TESTED** in automation. The flashcard UI renders from the same paged list, which is covered by the paging and account tests, but the page-boundary path was reviewed by code only.

## E. Performance (before/after; full table in docs/perf/PERFORMANCE_COMPARISON_V0.3.4.1.md)
- Startup vocabulary transfer at 10,000 records: 11,565,049 bytes → 4,079 bytes. **PASS** (no full dataset on startup).
- Vocabulary page at every size: 20 records maximum. **PASS**.
- Search typing 4 characters: 4–5 requests → 2. **PASS**.
- Database function time: 0.3 ms (20 records) to 8 ms (10,000 records). Measured. **PASS** (no index added; none justified).
- Render time: **NOT TESTED** numerically.

## F. Migration 0006 and split scripts
- Full migration applied to a fresh database after 0001–0005: **PASS**.
- Split scripts s1, s2, s3, s4 applied in order to a database after rollback: **PASS** (2 functions present afterwards).
- Rollback 0006_down.sql on a database with 0006 applied: functions removed, 0 functions remain, data untouched: **PASS**.
- Partial recovery (re-running any split script) is idempotent: `create or replace` and `revoke/grant` can be re-run. Verified by running all four split scripts twice in a row on the test database: no errors; anon and authenticated may execute both functions; PUBLIC may not: **PASS**.
- Application to Production: **NOT TESTED**. Not executed, by instruction.

## G. Patch verification
- The consolidated patch applies cleanly (`git apply --check`, then apply) to a clean checkout of 5fa46a1, and all 28 changed files match the tested working tree byte for byte. Details: docs/release/PATCH_VERIFICATION_V0.3.4.1.md.

## H. Not tested in this package
- Production Supabase project, Production data, Cloudflare Pages deploy.
- Real network latency; mobile device CPU render time.
- Real Japanese TTS audio output.
- Drag-and-drop with a real pointer device (drop event simulated only through code path review).
- Double-click or slow-network race in Bulk Import and search (code review only).
