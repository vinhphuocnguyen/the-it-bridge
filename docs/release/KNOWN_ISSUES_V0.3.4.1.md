# Known issues — V0.3.4.1

| ID | Area | Issue | Impact | Workaround / plan |
|---|---|---|---|---|
| KI-V0341-01 | Audio | Japanese TTS audible playback not verified: headless Chrome has no ja-JP voice. Wiring is verified. | Audio quality on user devices unverified here | Owner checks on a phone and a desktop browser |
| KI-V0341-02 | Flashcards | Page-boundary navigation (last card of a page to the next page) is code-reviewed, not automated | Possible regression at page edges | Manual check: 25+ words, step through a page boundary |
| KI-V0341-03 | My Learning | The list is not paginated. Users with many favourites or progress rows see a long list | Long page for heavy users | Planned: paginate My Learning in a later release |
| KI-V0341-04 | Related words | "Mở bài" searches for the related word's text. If that text differs from the target's word, the search can show no results | Occasional empty result after opening a related word | Content rule: related word text must equal the target word |
| KI-V0341-05 | Search | Search is an unindexed ILIKE on search_text. At 10,000 records it is about 4 ms | Acceptable now; will grow with size | Re-measure at 1,000+ real records. Consider a trigram index only if measured |
| KI-V0341-06 | Stats | vocabulary_stats takes about 8 ms at 10,000 records (related-word join) | Negligible now | Materialise only if measured above budget |
| KI-V0341-07 | Requests | A vocabulary page makes 5 REST requests (was 3–4) | More round trips, far fewer bytes | Accepted trade-off; see performance report |
| KI-V0341-08 | Performance data | Synthetic data only; no real Supabase network latency; no render-time numbers | Real-world timings may differ | Owner measures on Production-like DEV with real data |
| KI-V0341-09 | Baseline | Compatibility verified against origin/main 5fa46a1 in this sandbox. The owner's Production repository was not accessible here | Patch may not match if Production differs | Step 1 of the deployment guide |
| KI-V0341-10 | Admin list | Admin vocabulary list was not changed in this release | Unchanged from V0.3.4.0 | Out of scope for V0.3.4.1 |
| KI-V0341-11 | Test data | The embed test needs a database with seed codes; the performance database uses generated codes | Test setup must match | Documented in the deployment guide, section 9 |
| KI-V0341-12 | Drag and drop | Drop event tested by code path only, not with a real pointer | Minor | Manual check on desktop |
| KI-V0341-13 | Race conditions | Double-click on import and slow-network search races are code-reviewed, not automated | Low | Guarded by busy flag, lock and alive checks |
