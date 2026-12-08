# THE IT BRIDGE — Release notes V0.3.4.1

**Scope:** UI/UX and performance release on top of V0.3.4.0.
**Baseline:** `5fa46a1` (`Release V0.3.4.0 - Admin Bulk Import and UI Fixes`), the commit at `origin/main` in the repository used for this work. The owner must confirm this against Production (see DEPLOYMENT_AND_ROLLBACK, step 1).
**Not deployed.** Nothing in this package has been pushed, deployed, or run against Production.

## What changed

### Vocabulary: no full-dataset load, server-side paging
- The application no longer loads every published word at startup. The V0.3.4.0 startup query returned all words with their children; it is removed.
- Vocabulary lists request one page at a time: 20 records per page, with total matching count and total pages.
- Search, category, JLPT level, status and favourite filters run in the database (new function `vocabulary_page`). Search matches Japanese, reading, romaji and Vietnamese meaning through the existing folded `search_text` column.
- Search input is debounced by 300 ms. A newer search or filter discards older responses.
- Changing a search or filter returns to page 1. An out-of-range page is clamped by the server and the pager follows.
- Flashcard mode uses the same 20-record pages and moves to the next or previous page at the ends. The previous 500-record deck was removed.
- Children (examples, patterns, related words) are fetched only for the codes on the requested page.

### Home, header, favourites, progress, My Learning, related words
- Home and header counts come from one function, `vocabulary_stats`. It returns totals, related-word count, and the mastered and learning counts for the codes the browser sends.
- Favourite and progress sync maps only the signed-in user's own rows to codes.
- Writes (favourite, progress) resolve the vocabulary UUID from rows already on screen, or from one lookup. UUIDs are unchanged.
- My Learning fetches kanji and meaning only for the user's own codes.
- Related-word links use the embedded target code; a link appears only when the target is visible under RLS.

### Admin Bulk Import (BUG-UI-002)
- Drag-and-drop file area with a keyboard-focusable file input (Tab, then Enter or Space). Visible focus ring.
- Shows file name and size. Shows the format and limits (.xlsx, 2 MB file, 24 MB uncompressed, 100 parts).
- Non-.xlsx files are rejected before parsing.
- Import mode as two accessible cards (radio inputs). Skip Existing is the default.
- Update Existing needs an explicit confirmation checkbox. The import button stays disabled until it is ticked.
- Clear states: loading, validation errors, warnings, preview metrics, success metrics, failure. A duplicate submit is blocked.
- Result and preview use metric tiles: inserted or new, updated, skipped, examples, patterns, related words, new categories.
- Import history is a responsive table: scrollable region on wide screens; stacked, labelled rows on phones, with file names wrapping.
- The validation, five-sheet checks, ZIP limits, duplicate detection, atomic import and history are unchanged from V0.3.4.0.

### Database
- Migration `0006_v0341_read_paths.sql` adds two read functions: `vocabulary_page` and `vocabulary_stats`. Both run with the caller's rights, so row-level security applies. Both are granted to `anon` and `authenticated`.
- No table, column, index, policy, trigger or row is changed. No index was added (see performance report).
- Split scripts for the SQL Editor are in `supabase/migrations/split_0006/` (s1 to s4).
- Rollback: `supabase/rollback/0006_down.sql` removes only the two functions.

### Other
- Expanded tests and harnesses (see TEST_RESULTS). One new test file: `tests/test_v0341_read_security.js`.
- `tests/perf/perf_harness.js`: reproducible performance harness with `--root` for a clean baseline checkout.

## Not changed (scope exclusions honoured)
IT Game, Ranking, Homepage redesign, Vocabulary Master 400 content, paid services, unrelated refactoring. No new paid service. No new mandatory operating cost.

## Compatibility
- Requires migrations 0001–0005 already applied (they are in V0.3.4.0 Production per the owner).
- Requires migration 0006 before the V0.3.4.1 front end is deployed. Without it, the vocabulary list shows an error.
- Existing users, vocabulary UUIDs, favourites, learning progress and import history are not modified by any step in this release.
