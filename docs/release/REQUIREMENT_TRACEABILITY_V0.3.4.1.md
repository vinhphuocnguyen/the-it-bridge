# Requirement traceability — V0.3.4.1

Status key: **PASS** verified by a test run in this package · **FAIL** a test ran and failed · **NOT TESTED** not verified here (reason given).
Evidence refers to files in the patch and to the runs in TEST_RESULTS_V0.3.4.1.md.

## 1. Project status and baseline
| ID | Requirement | Implementation / evidence | Status |
|---|---|---|---|
| 1.1 | Use the actual Production baseline (origin/main 5fa46a1) | Work branched from 5fa46a1; patch checked against a clean checkout of 5fa46a1 | PASS (local); owner must confirm against Production |
| 1.2 | Do not assume the previous branch matches Production | Baseline re-measured from a clean worktree of 5fa46a1 | PASS |

## 3. BUG-UI-002 Admin Bulk Import
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 3.1 | Styled drag-and-drop upload area | `.drop-zone` in app.js and styles.css; screenshots | PASS (visual, live test) · drop event itself NOT TESTED (no automated drag in headless Chrome) |
| 3.2 | Keyboard-accessible file selection | Visually hidden focusable `input[type=file]` inside label; focus ring `:focus-within` | PASS (structure and focus ring by inspection; live test uploads through the input) |
| 3.3 | Show filename and file size | `file.name`, `fmtSize` | PASS (screenshot) |
| 3.4 | Show supported format and actual limits | Format line in drop zone (.xlsx, 2 MB, 24 MB, 100 parts) | PASS (screenshot) |
| 3.5 | Accessible mode cards or radios | Two `label.mode-card` with radio inputs, same `imode` names | PASS (live test, skip default) |
| 3.6 | Skip Existing is the safe default | Default `mode = "skip"` | PASS (live test) |
| 3.7 | Explicit confirmation for Update Existing | Checkbox; import button disabled until ticked | PASS (live test: button appears after confirmation) |
| 3.8 | Loading, validation, preview, success, failure states | Status region, problem list, preview tiles, result tiles, error alert | PASS (live test messages) |
| 3.9 | Prevent duplicate submission | `busy` state and `lockRef` | PASS by code review · double-click race NOT TESTED |
| 3.10 | Summary metrics: inserted, updated, skipped, examples, patterns, related words | Result tiles | PASS (screenshot values match the live run) |
| 3.11 | Responsive import history, aligned columns | Numeric columns right-aligned; stacked labelled rows under 600 px | PASS (screenshot 390 px, live overflow check 360–1024) |
| 3.12 | Consistent Vietnamese labels | Labels reviewed in the component | PASS (review) |
| 3.13 | Preserve validation and security | Validation, ZIP limits, RPCs unchanged | PASS (npm: workbook 80, browser 25, live 74, RPC and privilege suites) |

## 4. Vocabulary pagination
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 4.1 | Default page size 20 | `PAGE_SIZE = 20`; RPC caps at 100, client sends 20 | PASS |
| 4.2 | Total matching records and total pages | `total`, `total_pages` from `vocabulary_page`; pager text | PASS (rpc test, account UI test) |
| 4.3 | Previous, next and page navigation | Numbered pager with previous/next | PASS (page2_next scenario, 20 and 400–10,000 records) |
| 4.4 | Deterministic order | `order by code` in function and client | PASS |
| 4.5 | Reset to page 1 on search or filter change | Debounced search and filter handlers call reset | PASS (code review; account UI test covers filters) · flashcard reset NOT TESTED |
| 4.6 | Empty results and out-of-range pages | Empty state; server clamps; `page` follows server | PASS (security test clamp; empty include returns zero) |
| 4.7 | No client-side paging of the whole dataset | Full-list fetch removed | PASS (home transfer 4 KB at 10,000 records) |
| 4.8 | Fetch children only for requested rows | Second query uses `code in (page codes)` | PASS (api paging test asserts this) |

## 5. Search and filter
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 5.1 | Search Japanese, reading, romaji, Vietnamese meaning | `search_text` via `fold_vi` in `vocabulary_page` | PASS (search parity 28/28) |
| 5.2 | Filters: category, JLPT, status, favourite | Function arguments and UI selects | PASS (rpc and account UI) · JLPT select in browser NOT TESTED |
| 5.3 | Debounce about 300 ms | 300 ms timer in Vocabulary | PASS (typing scenario: 2 requests for 4 characters) |
| 5.4 | No stale responses overwrite newer ones | `alive` guard per effect | PASS by code review · race under slow network NOT TESTED |
| 5.5 | Guest and member behaviour preserved | Guest favourites/progress remain in LocalStorage | PASS (account UI S-01, S-02, M-09) |
| 5.6 | RLS and published/deleted respected | Function runs as caller; anon test | PASS (test_v0341_read_security: 11/11) |
| 5.7 | Counts match active filters | Count from the same WHERE clause | PASS (security test; counts match direct SQL) |
| 5.8 | Review search_text and indexes before new indexes | Measured; no index added | PASS (performance report) |

## 6. Performance
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 6.1 | Eliminate unnecessary requests | Startup full load removed; debounce | PASS (performance report) |
| 6.2 | Avoid N+1 | Children fetched in one query per page | PASS (request counts) |
| 6.3 | Lazy-load ExcelJS and JSZip | Unchanged from V0.3.4.0 | PASS (live test: lazy ExcelJS check) |
| 6.4 | Preserve Japanese TTS | TTS wiring unchanged | PASS (wiring, live) · audible playback NOT TESTED (no ja-JP voice in headless Chrome) |
| 6.5 | No full dataset on initial load | Confirmed by transfer | PASS |
| 6.6 | Responsive rendering | Layout checks 360 to 1280 | PASS |
| 6.7 | Indexes only when justified | None added; measurements in report | PASS |
| 6.8 | No paid services | None introduced | PASS (review) |
| 6.9 | Measure at 20, 400, 1,000, 10,000 | Full runs before and after | PASS |
| 6.10 | Report actual duration, requests, size, render time | Duration, requests, bytes reported. Render time not measured numerically | PARTIAL: render time NOT TESTED |

## 7. Regression and security
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 7.1 | Signup, login, logout | Auth flow suite | PASS (auth 9/9) |
| 7.2 | Profile setup | Membership and account UI suites | PASS (membership 59, account UI 66) |
| 7.3 | ADMIN and USER authorization | Privileges suite; account UI B-03, B-04 | PASS (privileges 28) |
| 7.4 | Favourites and learning progress | Account UI M-05 to M-09; sync | PASS |
| 7.5 | Vocabulary display and all examples | Live and smoke tests | PASS |
| 7.6 | Japanese TTS | As 6.4 | PASS wiring · audible NOT TESTED |
| 7.7 | Excel template download | Live test: template download wired | PASS (wired) · downloaded file content NOT TESTED in this run |
| 7.8 | Five-sheet validation | Workbook suites | PASS |
| 7.9 | Duplicate detection | Workbook suites | PASS |
| 7.10 | Skip and Update Existing | Live test: 9 inserted / 1 skipped; update 10 | PASS |
| 7.11 | Atomic import and rollback | Rollback suite, live test | PASS (rollback 9) |
| 7.12 | Import History | Live test history rows (3) | PASS |
| 7.13 | RLS enforcement | Privileges, RPC, read-security | PASS |
| 7.14 | Draft and published visibility | Read-security test | PASS |
| 7.15 | Text contrast regression | WCAG AA audit in live test | PASS (live audit in 74/74) |
| 7.16 | Existing accounts, UUIDs, favourites, progress, history preserved | No destructive step; migration only adds functions | PASS by design and by rollback test · production data NOT TESTED (no access) |

## 8. Responsive
| ID | Requirement | Evidence | Status |
|---|---|---|---|
| 8.1 | 360, 390, 768, 1024, desktop: no horizontal overflow | Live test overflow checks for Bulk Import and vocabulary list | PASS |
| 8.2 | Readable text, accessible controls | Review and contrast audit | PASS |
| 8.3 | WCAG AA text contrast | Contrast audit | PASS (live audit) |
| 8.4 | Responsive pagination and import history | Pager and history layout checks | PASS |
| 8.5 | Desktop and mobile screenshots of Bulk Import | docs/release/screenshots | PASS |

## Deliverables
| ID | Deliverable | Location | Status |
|---|---|---|---|
| D1 | Consolidated patch against 5fa46a1 | itb_v0.3.4.1_final.patch | PASS (applies cleanly to clean 5fa46a1 checkout) |
| D2 | Migration 0006 and split scripts | supabase/migrations/0006_v0341_read_paths.sql, split_0006/ | PASS (replayed on local database) |
| D3 | Rollback script | supabase/rollback/0006_down.sql | PASS (tested on local database) |
| D4 | Release notes | docs/release/RELEASE_NOTES_V0.3.4.1.md | PASS |
| D5 | Requirement traceability | this file | PASS |
| D6 | Test results | TEST_RESULTS_V0.3.4.1.md | PASS |
| D7 | Performance comparison | docs/perf/PERFORMANCE_COMPARISON_V0.3.4.1.md | PASS |
| D8 | Known issues | KNOWN_ISSUES_V0.3.4.1.md | PASS |
| D9 | Deployment instructions | DEPLOYMENT_AND_ROLLBACK_V0.3.4.1.md | PASS |
| D10 | Screenshots | docs/release/screenshots | PASS |
