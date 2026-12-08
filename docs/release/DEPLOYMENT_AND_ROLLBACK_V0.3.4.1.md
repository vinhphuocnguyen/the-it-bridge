# Deployment and rollback — V0.3.4.1

**Nothing here has been run against Production.** Each step is for the owner to perform after reviewing the patch.

## 0. Requirements
- Production runs V0.3.4.0 from `origin/main` 5fa46a1, with migrations 0001–0005 applied.
- Cloudflare Pages serves `public/`. Supabase is the only backend.
- No new service or paid plan is required.

## 1. Confirm the baseline (owner)
```
git -C <your-repo> rev-parse origin/main          # must print 5fa46a1bb115089c90bc58d4b41ed126058a98d9
git -C <your-repo> log -1 --format='%H %s' 5fa46a1  # "Release V0.3.4.0 - Admin Bulk Import and UI Fixes"
```
If the commit differs, stop: the patch was built against 5fa46a1 and must be rebased before use.
Confirm Production migration history contains 0001–0005 (Supabase dashboard → migrations, or the table `supabase_migrations` if used). Do not run 0001–0005 again.

## 2. Backup (owner, before any change)
- Take a full database backup of the Production project and keep it until the release is verified.
- Export a copy of `user_favorites`, `user_learning_progress`, `profiles` and `import_history` for reference.

## 3. Apply the patch to a branch (never main)
```
git fetch origin
git checkout -b release/v0.3.4.1 5fa46a1
git apply --check itb_v0.3.4.1_final.patch
git apply itb_v0.3.4.1_final.patch
```
Review the diff. Do not push to main.

## 4. Development database first
1. Run `supabase/migrations/split_0006/0006_s1_vocabulary_page_function.sql` in the SQL Editor. Wait for success.
2. Run `0006_s2_vocabulary_page_grants.sql`.
3. Run `0006_s3_vocabulary_stats_function.sql`.
4. Run `0006_s4_vocabulary_stats_grants.sql`.
Order matters only for readability: s2 needs s1, s4 needs s3. Each script is one complete statement, safe to re-run.
Check:
```
select public.vocabulary_page(null,null,null,null,null,1,20)->>'total';
select public.vocabulary_stats(null,null);
```
5. Run the local test suite against the DEV database (`ITB_TEST_DB_URL`, `ITB_REST_URL`, `ITB_REST_KEY` with anon key only).
6. Deploy the branch to a Cloudflare Pages preview. Check: home counts, vocabulary page 1 and page 2, search, one favourite, one progress change, My Learning, Bulk Import preview with the template file, a Skip import on DEV.

## 5. Production (after the DEV checks pass and the owner approves)
1. Run s1, s2, s3, s4 in the Production SQL Editor, in order. Verify with the two `select` statements above.
2. Merge the release branch to main only after the Production database step has succeeded.
3. Let Cloudflare Pages build main, then check the live site: home, IT語彙 page 1, search, filters, favourite, progress, My Learning, login/logout, Bulk Import (preview only; do not import on Production unless you intend to).

## 6. Recovery if a step fails
- **s1 fails:** nothing was created. Fix and re-run s1.
- **s2 or s4 fails:** the function exists without grants. Re-run s2 or s4. The app will show an error until grants are present.
- **s3 fails after s1 succeeded:** re-run s3. The page list keeps working; only the header and Home counts fail. Re-run s3 and s4.
- **Front-end error after deploy:** roll back the Cloudflare Pages deployment to the previous build (V0.3.4.0). Database changes can stay: V0.3.4.0 does not use the new functions.

## 7. Rollback
Two independent steps. Do both if the release must be reverted completely.
1. **Front end:** roll back Cloudflare Pages to the V0.3.4.0 build (main at 5fa46a1). Users then use the old app immediately.
2. **Database:** run `supabase/rollback/0006_down.sql` in the SQL Editor. It removes only `vocabulary_page` and `vocabulary_stats`. It does not touch tables, rows, favourites, progress, profiles, vocabulary UUIDs or import history.
Order: front end first, then the database. Running the database rollback while V0.3.4.1 is still live leaves the vocabulary list in an error state.
Post-check: `select count(*) from pg_proc where proname in ('vocabulary_page','vocabulary_stats');` must return 0.

## 8. Post-release checks
- Vocabulary count on home equals the published count.
- Favourites and progress for an existing account are unchanged (compare with the export from step 2).
- Import History still lists earlier imports.
- Monitor the Supabase logs for errors on `rpc/vocabulary_page` and `rpc/vocabulary_stats` for 24 hours.

## 9. Test databases used in this package
Built from migrations 0001–0006 with the auth stub from `tests/e2e/test_workbook_live.js`. The embed and read-security tests need:
```
ITB_TEST_DB_URL=postgres://<user>@<host>:<port>/<db>     # test_v0341_read_security.js (rolls back)
ITB_REST_URL=http://<host>:<port>  ITB_REST_KEY=<anon key only>   # test_embed_hints.js
```
Never point these at Production.
