# Database design — THE IT BRIDGE (V0.3.3.1)

Column and constraint details are generated in `DATA_DICTIONARY.md`. Policies and grants are generated in `RLS_MATRIX.md`.
Both are rebuilt from the live catalog by `npm run docs:gen` and checked by `test_docs_sync.js`.

## Current tables (applied by 0001–0004)

```mermaid
erDiagram
  auth_users ||--|| profiles : "id (1:1, created by trigger)"
  avatars ||--o{ profiles : "avatar_id"
  categories ||--o{ vocabularies : "category_id"
  vocabularies ||--o{ vocabulary_examples : "vocabulary_id"
  vocabularies ||--o{ vocabulary_patterns : "vocabulary_id"
  vocabularies ||--o{ related_words : "vocabulary_id"
  vocabularies ||--o{ related_words : "target_vocabulary_id"
  auth_users ||--o{ user_learning_progress : "user_id"
  vocabularies ||--o{ user_learning_progress : "vocabulary_id"
  auth_users ||--o{ user_favorites : "user_id"
  vocabularies ||--o{ user_favorites : "vocabulary_id"
```

`auth_users` is Supabase's `auth.users`. It is shown for clarity; it is not owned by this project.

### Key rules
- **Profile completion**: a completed profile has both `nickname` and `avatar_id`. `profile_completed_at` is set by `save_profile()` only.
- **Nickname**: 2–30 code points, trimmed, no double spaces. Duplicates allowed. Never copied from email.
- **Progress**: one row per (user, word). Status is `LEARNING` or `LEARNED`. NOT_STARTED is the absence of a row.
- **Favourites**: one row per (user, word). No update; delete to remove.
- **Writes to progress and favourites require a completed profile** (RLS `is_profile_complete()`), and the word must be published and not deleted.
- **No rank data**: no table, column or view in V0.3.3.1 stores points. Progress and favourites never produce Rank Points.

## Designed, not applied (drafts in `supabase/future/`)
| Area | Tables (draft) | Notes |
|---|---|---|
| Content | `document_categories`, `podcasts`, `podcast_transcripts`, `documents`, `culture_articles` | Published rows readable by guests |
| IT Game | `game_types`, `game_modes`, `game_questions`, `game_question_options`, `scoring_rules`, `game_sessions`, `game_session_questions`, `game_answers`, `game_results` | Answers and correct options are not readable by clients. Ranked mode requires login. |
| IT Ranking | `rank_levels`, `user_ranking_consents`, `rank_point_transactions`, `user_rank_summary`, `achievements`, `user_achievements`, view `public_leaderboard` | Points written only by the server. Idempotency key and one reward per verified session. Consent is opt-in. Leaderboard exposes nickname, avatar, rank, points, position only. |
| Analytics | `site_daily_statistics`, `content_daily_statistics`, `user_game_statistics` | Aggregates only. No device fingerprinting. |

Drafts are validated on a scratch PGlite database (`tests/test_future_drafts.js`) only. They are not applied to any environment.

## Standards applied to 0004
- Primary keys, foreign keys with explicit `on delete` behaviour, unique constraints, check constraints.
- Indexes: `user_learning_progress(user_id, status)`, `user_favorites(user_id, created_at desc)`.
- Timestamps `timestamptz`, defaults `now()` (UTC storage).
- RLS enabled on every new table. Guests read only `avatars` (active rows).
- Column-level grants: no client UPDATE on identity, role or completion columns.
