# THE IT BRIDGE — V0.3.3.3 Supabase Integration Hotfix

## 1. Symptom
After the V0.3.3.2 deployment, the IT語彙 module shows "Không tải được từ vựng." The Supabase API returns:
- Code `PGRST201`: "Could not embed because more than one relationship was found for 'vocabularies' and 'related_words'."
- Candidate relationships: `related_words_target_vocabulary_id_fkey`, `related_words_vocabulary_id_fkey`.

## 2. Root cause
- Table `related_words` has two foreign keys to `vocabularies`:
  - `related_words_vocabulary_id_fkey` (the source word; outgoing relations)
  - `related_words_target_vocabulary_id_fkey` (the linked word, nullable)
- The shared select string `WORD_SELECT` in `public/js/api.js` embedded `related_words(...)` without naming a foreign key. PostgREST cannot choose between the two and returns PGRST201.
- `WORD_SELECT` is used by every vocabulary read: the public list, paged search and category filter, the flashcard deck, and the admin list. So all of them failed together.
- The nested `target:vocabularies!related_words_target_vocabulary_id_fkey(code)` already named its foreign key. That is correct and was not changed.
- Why the earlier tests missed it: `smoke.js` mocks the nested data and never sends the query to PostgREST. No test compared the select string against the real foreign keys.

## 3. Fix
- `public/js/api.js`: the outgoing embed is now `related_words!related_words_vocabulary_id_fkey(...)`. Nothing else in the query or in the response mapping changed, so the response shape is the same.
- No migration, RLS policy, grant, vocabulary row, or foreign key was changed or removed.

## 4. Review of other nested queries
| Query | Embedded table | FKs to `vocabularies` | Hint needed? |
|---|---|---|---|
| WORD_SELECT (public list, paging, flashcards, admin) | `vocabulary_examples` | 1 | No (kept as is) |
| WORD_SELECT | `vocabulary_patterns` | 1 | No (kept as is) |
| WORD_SELECT | `related_words` (outgoing) | 2 | **Yes, fixed** |
| WORD_SELECT, nested | `vocabularies` via `target` | uses the target FK | Already explicit |
| Homepage statistics | no separate query; computed from `fetchPublishedWords` and progress | — | Same fix applies |
| Admin list and editor | same `WORD_SELECT` | — | Same fix applies |
| categories, profiles, avatars, favourites, progress | no embedding | — | No |

## 5. Verification
See TEST_RESULTS.md, section "V0.3.3.3". Summary:
- Local stack: PostgreSQL 16.4 with migrations 0001–0004 and seed 0002, served by PostgREST 12.2.3. Before the fix: HTTP 300 with PGRST201. After the fix: HTTP 200, 10 rows.
- Browser (headless Chrome): before the fix the IT語彙 page shows "Không tải được từ vựng." and 0 words. After the fix it shows 10 words, the related-word sections (for example 乖離 and 齟齬), and the homepage stats (10 IT vocabulary words, 52 related words).

## 6. Not changed
- Database migrations, RLS, grants, Supabase Auth, vocabulary data, learning progress and favourites, the Japanese Light UI, and `main`.
- No Production deployment was made, and no migration was run on a remote Supabase project.

## 7. Changed files
- `public/js/api.js` (the fix)
- `tests/test_embed_hints.js` (new regression test: static, catalog, live PostgREST)
- `tests/package.json` (adds `test:embeds` to the chain)
- `docs/HOTFIX_V0.3.3.3.md` (this file), `docs/CHANGELOG.md`, `docs/TEST_RESULTS.md`, `docs/REQUIREMENT_TRACEABILITY.md`, `docs/KNOWN_ISSUES.md`

## 8. Deployment note
This is a client-side query change only. Deploy it to Cloudflare Pages as a normal release after review. It needs no database step. Run `ITB_REST_URL=<DEV PostgREST> npm test` in `tests/` against DEV first. Use the anon key only, never a service_role key.
