# Future migration drafts (NOT APPLIED)

These files describe tables for later versions (IT Podcast, IT Shiryou, IT Culture, IT Game, IT Ranking, analytics).

- They are **drafts**. They are not in `supabase/migrations/` and nothing runs them automatically.
- Do **not** apply them to DEV, STG or PROD as part of V0.3.3.1. They need their own review and version.
- `tests/test_future_drafts.js` loads them into a throw-away in-memory PostgreSQL (PGlite) only, to check the SQL parses and the rules hold. It never connects to Supabase.
- Rank Points, scoring thresholds and game logic are **not** finalised here. Rank thresholds are configurable rows, not constants.

Order if they are ever adopted: `0101` → `0102` → `0103` → `0104` (each depends on 0001–0004).
