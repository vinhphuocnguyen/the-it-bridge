# Performance comparison: V0.3.4.0 baseline vs V0.3.4.1 final

Baseline: git 5fa46a1 (origin/main), label baseline_v0.3.4.0, measured 2026-12-08T13:08:03.365Z.
After: feature/v0.3.4.1 working tree, based on 5fa46a1, label after_v0.3.4.1_final, measured 2026-12-08T13:45:53.999Z.

Method: tests/perf/perf_harness.js. Isolated local databases itb_perf_20 / 400 / 1000 / 10000 (synthetic vocabulary; 70% published). Browser: headless Chrome via puppeteer-core, cache disabled, 1280x900 viewport. Transfer bytes are DevTools encodedDataLength for /rest/v1/ requests (wire bytes). Wall time is scenario duration including waits. Database times are the median of 3 EXPLAIN ANALYZE runs. A blank value means the item does not exist in that version. Nothing is estimated.

## Browser scenarios

| Records | Scenario | REST requests | Transfer bytes | Wall ms | Requests while typing 4 characters | Cards rendered |
|---:|---|---|---:|---:|---|---:|
| 20 | home | 3 → 3 | 26,945 → 4,074 | 1383 → 1425 | – → – | – |
| 20 | vocabulary_page1 | 4 → 5 | 50,118 → 27,741 | 309 → 299 | – → – | 14 |
| 20 | search_typing_tuan | 8 → 7 | 103,440 → 31,567 | 2030 → 2058 | 4 → 2 | 2 |
| 20 | page2_next | 4 → 5 | 50,118 → 27,741 | 1449 → 1428 | – → – | – |
| 400 | home | 3 → 3 | 464,515 → 4,076 | 1374 → 1369 | – → – | – |
| 400 | vocabulary_page1 | 4 → 5 | 497,561 → 37,683 | 295 → 350 | – → – | 20 |
| 400 | search_typing_tuan | 8 → 7 | 629,209 → 71,021 | 2072 → 2122 | 4 → 2 | 20 |
| 400 | page2_next | 5 → 7 | 530,607 → 71,289 | 1508 → 1485 | – → – | – |
| 1000 | home | 3 → 3 | 1,155,942 → 4,077 | 1374 → 1386 | – → – | – |
| 1000 | vocabulary_page1 | 4 → 5 | 1,188,988 → 37,684 | 341 → 334 | – → – | 20 |
| 1000 | search_typing_tuan | 8 → 7 | 1,320,638 → 71,023 | 2109 → 2112 | 4 → 2 | 20 |
| 1000 | page2_next | 5 → 7 | 1,222,034 → 71,290 | 1475 → 1429 | – → – | – |
| 10000 | home | 3 → 3 | 11,565,049 → 4,079 | 2267 → 1360 | – → – | – |
| 10000 | vocabulary_page1 | 3 → 5 | 36,820 → 37,688 | 354 → 318 | – → – | 20 |
| 10000 | search_typing_tuan | 8 → 7 | 11,729,750 → 71,029 | 2357 → 2060 | 5 → 2 | 20 |
| 10000 | page2_next | 5 → 7 | 11,631,143 → 71,296 | 1518 → 1472 | – → – | – |

## Database queries (ms, median of 3)

| Records | Query | Before | After |
|---:|---|---:|---|
| 20 | startup_all | 0.38 | 0.35 |
| 20 | page1 | 0.39 | 0.38 |
| 20 | page1_count | 0.02 | 0.01 |
| 20 | search_tuan | 0.11 | 0.1 |
| 20 | search_tuan_count | 0.03 | 0.02 |
| 20 | rpc_page1 | – | 0.3 |
| 20 | rpc_search_tuan | – | 0.27 |
| 20 | rpc_stats | – | 0.24 |
| 400 | startup_all | 6.05 | 6.02 |
| 400 | page1 | 0.52 | 0.52 |
| 400 | page1_count | 0.06 | 0.08 |
| 400 | search_tuan | 0.61 | 0.64 |
| 400 | search_tuan_count | 0.17 | 0.2 |
| 400 | rpc_page1 | – | 0.55 |
| 400 | rpc_search_tuan | – | 0.46 |
| 400 | rpc_stats | – | 0.61 |
| 1000 | startup_all | 15.03 | 15.12 |
| 1000 | page1 | 0.55 | 0.51 |
| 1000 | page1_count | 0.17 | 0.14 |
| 1000 | search_tuan | 0.65 | 0.64 |
| 1000 | search_tuan_count | 0.46 | 0.46 |
| 1000 | rpc_page1 | – | 0.69 |
| 1000 | rpc_search_tuan | – | 0.64 |
| 1000 | rpc_stats | – | 1.07 |
| 10000 | startup_all | 172.97 | 170.65 |
| 10000 | page1 | 0.62 | 0.51 |
| 10000 | page1_count | 1.91 | 1.66 |
| 10000 | search_tuan | 0.65 | 0.63 |
| 10000 | search_tuan_count | 4.39 | 4.39 |
| 10000 | rpc_page1 | – | 3.7 |
| 10000 | rpc_search_tuan | – | 3.45 |
| 10000 | rpc_stats | – | 8.04 |

The before query startup_all is the full-list query the V0.3.4.0 app ran at startup. The V0.3.4.1 app no longer runs it; it is kept here to show the cost avoided. The rpc_* rows are the functions the V0.3.4.1 app calls.

## Reading the results

- Startup no longer fetches the vocabulary dataset. Home transfer fell from about 27 KB at 20 records to about 4 KB at every size, and from about 11.6 MB to about 4 KB at 10,000 records.
- A vocabulary page transfers about 28–38 KB at every size, since a page holds at most 20 words with their examples, patterns and related words. At 1,000 records the first page previously transferred about 1.2 MB, most of it the startup load.
- Typing a four-character search sends 2 requests (debounce) instead of 4–5.
- Requests per page load rose from 3–4 to 5 (header statistics call plus the child fetch for the page's codes). Both are small; this is the trade for bounded transfer.
- The new functions take about 0.3 ms at 20 records and 3–4 ms at 10,000 records. vocabulary_stats takes about 8 ms at 10,000 records. No index was added: no measured query justifies one, and search remains the unindexed ILIKE on search_text as in V0.3.4.0.
- Not measured: production Supabase network latency, Cloudflare caching, and numeric render time. Only scenario wall times are reported.

