# Requirement traceability matrix — V0.3.3.1

Covers sections 1–20 of the V0.3.3 requirements and BUG-001 to BUG-007 from the review.

**Status values:** IMPLEMENTED · PARTIALLY IMPLEMENTED · NOT IMPLEMENTED · FUTURE DESIGN ONLY · OUT OF SCOPE.

**Test IDs** refer to checks in `tests/`. Suites: `test_db` (36), `test_privileges` (28), `test_rpc` (11), `test_admin_write` (23), `test_seed_idempotent` (11), `test_roundtrip` (1), `test_search_parity` (28), `test_api_paging` (17), `test_membership` (59), `test_future_drafts` (20), `test_rollback` (9), `test_docs_sync` (4), `test_assets` (10 + 1 BLOCKED), `test_footer` (63), `test_account_ui` (66), `smoke` (20). **Manual** IDs are in TEST_CASES.md and were **not executed**.

"Actual result" = what ran in this workspace on PGlite (DB) or jsdom (UI). Nothing here ran on Supabase DEV.

## Sections 1–3: overview, principles, scope

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S1.1 | Stack; zero budget; no paid services; reuse architecture | IMPLEMENTED | whole repo; no build step added | none | review | No paid dependency added | — |
| S2 | Development principles (review first; no rebuild; no data delete; no main change) | IMPLEMENTED | docs/REVIEW_FEEDBACK.md; branch `feature/v0.3.3.1` | none | review; `test_membership` vocab checks | Vocabulary rows unchanged (10 seed words) | Push blocked (KI-32) |
| S3 | Scope: implement now / prepare future / out of scope | IMPLEMENTED | docs/REQUIREMENTS.md | none | — | Future items are design or drafts only | — |

## Section 4: header navigation

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S4.1 | Exactly six navigation items in the given order | IMPLEMENTED | `public/js/app.js` MODULES | none | H-01, H-02 | PASS | — |
| S4.2 | IT Goi active; others Coming Soon | IMPLEMENTED | app.js (`ComingSoon`, `soon` badge) | none | H-03 | PASS | — |
| S4.3 | Japanese names next to menu labels (IT語彙 etc.) | NOT IMPLEMENTED | — | none | — | Not displayed | KI-36 |
| S4.4 | Logo; click returns to Home | PARTIALLY IMPLEMENTED | app.js brand button; `BrandLogo` | none | TC-NAV-M01 (manual) | Button goes Home (code); logo file missing so text fallback shows | BUG-005 / KI-20 |
| S4.5 | "Speak IT. Work Smart." in header | PARTIALLY IMPLEMENTED | slogan only in footer (`site-config.js`, `SiteFooter`) | none | F-23 (footer) | Header has no slogan | KI-37 |
| S4.6 | Support Us in header | IMPLEMENTED | app.js | none | smoke F; H-04 | PASS | — |
| S4.7 | Login/Register for guests | IMPLEMENTED | app.js account area | none | H-05, H-06 | PASS | — |
| S4.8 | Avatar and account dropdown for members | IMPLEMENTED | `public/js/account.js` `AccountDropdown` | none | M-01, M-03, M-04 | PASS | — |
| S4.9 | Admin Portal only for ADMIN, via dropdown | IMPLEMENTED | account.js (`props.isAdmin`); app.js admin guard | none | H-07, B-03, B-04, M-02 | PASS | Admin screens tested with mock only (KI-46) |

## Section 5: authentication and onboarding

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S5.1a | Register, login, logout, forgot and reset password | IMPLEMENTED | app.js (Login, Signup, ForgotPassword, ResetPassword); api.js (existing V0.3.2) | Supabase Auth | smoke C, F; existing | PASS (jsdom) | Not run on Supabase Auth (KI-30) |
| S5.1b | Email verification when enabled | PARTIALLY IMPLEMENTED | Signup shows confirmation message when session is null | Supabase Auth setting | TC-AUTH-M01 (manual) | NOT RUN | Depends on project setting (KI-39) |
| S5.1c | Registration fields: email, password, confirm | IMPLEMENTED | Signup component (existing) | none | smoke (signup form) | PASS | — |
| S5.1d | Default role USER | IMPLEMENTED | `0001` `handle_new_user()` | profiles.role | `test_privileges`; `test_membership` "new account: role USER" | PASS (PGlite) | DEV not run |
| S5.1e | ADMIN not available through public registration | IMPLEMENTED | `0001` role not in metadata (SEC-003); column grant | profiles.role | `test_privileges` "authenticated cannot set profiles.role"; `test_membership` | PASS (PGlite) | DEV not run |
| S5.2a | Login → check profile → Profile Setup if incomplete → Home | IMPLEMENTED | account.js `gateDecision`; app.js guard effect | profile columns | G-09, G-10, G-11, P-01, P-10 | PASS (jsdom) | Manual on DEV (TC-ONB-M01) |
| S5.2b | Applies to new and existing accounts | IMPLEMENTED | 0004 leaves existing `nickname` NULL; guard uses `profile_completed_at` | profiles | membership "new account: profile not completed"; P-01 | PASS (PGlite, jsdom) | Existing-account path on DEV not run (KI-30) |
| S5.2c | Profile-setup flow saves then Home | IMPLEMENTED | ProfileSetup → `save_profile` → app go home | profiles | P-09, P-10, P-11 | PASS | — |
| S5.3a | Nickname 2–30, Unicode, trimmed, not empty | IMPLEMENTED | account.js `validateNickname`; 0004 check constraint; RPC | profiles.nickname | V-01–V-08; membership nickname checks | PASS | — |
| S5.3b | Duplicates allowed | IMPLEMENTED | no unique constraint on nickname | none | membership "Edit nickname" | PASS | — |
| S5.3c | Do not use email as nickname | IMPLEMENTED | no code path copies email; nickname NULL by default | profiles.nickname | V-09; P-03 | PASS | — |
| S5.3d | Avatar must be explicit and valid; placeholder does not count | IMPLEMENTED | ProfileSetup requires selection; FK to avatars; completion needs avatar_id | profiles.avatar_id FK | P-07, G-02; membership "unknown avatar_id is rejected" | PASS | — |
| S5.3e | Persist profile in Supabase | IMPLEMENTED | api.js `saveProfile` → RPC `save_profile` | profiles | membership save tests | PASS (PGlite) | DEV not run |
| S5.3f | Centralised Profile Guard | IMPLEMENTED | account.js `gateDecision` (one function) | none | G-01–G-16, B-01, B-02, B-05 | PASS | — |
| S5.3g | Prevent bypass by URL or API | PARTIALLY IMPLEMENTED | UI guard (jsdom); DB: progress and favourites need completed profile (RLS); profile fields only via RPC | RLS | B-01, B-02; membership "incomplete profile cannot insert…" | PASS (jsdom, PGlite) | Direct API bypass on Supabase not run (KI-30) |
| S5.3h | Public vocabulary readable by guests | IMPLEMENTED | `vocab_read` policy unchanged | none | G-07, S-02, smoke A | PASS | — |

## Section 6: avatars

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S6.1 | 24 original cartoon avatars AV001–AV024 | IMPLEMENTED | `scripts/generate-avatars.mjs` → `public/assets/avatars/AV001.svg`…`AV024.svg` | `avatars` 24 rows | test_assets (24 files, catalogue match) | PASS | Procedural artwork; artistic review pending (KI-33) |
| S6.2 | Categories 6 / 6 / 6 / 6 | IMPLEMENTED | 0004 seed | avatars.category | membership "categories are 6/6/6/6" | PASS | — |
| S6.3 | Responsive picker with selected indicator | IMPLEMENTED | `AvatarPicker` (account.js); CSS `.avatar-grid` | none | P-08; TC-RESP-M01 (manual) | PASS (jsdom); layout NOT RUN | KI-38 |
| S6.4 | Consistent visual style; original artwork | PARTIALLY IMPLEMENTED | generator uses shared palette and shapes | none | — | Consistent by construction | Originality and quality need human review (KI-33) |
| S6.5 | No user image uploads | IMPLEMENTED | no upload control in code | none | code review | No upload path | — |
| S6.6 | Store avatar_id, not binary | IMPLEMENTED | `profiles.avatar_id` FK to `avatars.id` | profiles.avatar_id | membership FK check | PASS | — |
| S6.7 | Change avatar later | IMPLEMENTED | MyProfile `saveAvatar` → RPC | profiles | MP-05 covers nickname RPC; avatar UI click not automated | Partly automated | TC-PROF-M02 (manual) |

## Section 7: My Profile and account dropdown

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S7.1 | Show avatar, nickname, private email, member ID, join date, statistics | IMPLEMENTED | `MyProfile` | none | MP-01, MP-02 | PASS | Member ID shown as full UUID (KI-45) |
| S7.2 | Edit nickname | IMPLEMENTED | MyProfile form → `save_profile` | profiles | MP-05 | PASS | — |
| S7.3 | Change avatar | IMPLEMENTED | MyProfile avatar picker → `save_profile` | profiles | TC-PROF-M02 (manual) | Code path only | — |
| S7.4 | Change or reset password | IMPLEMENTED | MyProfile sends reset email (`sendPasswordChangeEmail`) | Supabase Auth | MP-04 | PASS (mock) | Email delivery not verified (KI-39) |
| S7.5 | Logout | IMPLEMENTED | MyProfile button; dropdown item | none | M-02 | PASS (item present) | Logout flow not run on Supabase |
| S7.6 | Account dropdown: My Profile, My Learning, Admin Portal (ADMIN), Logout | IMPLEMENTED | `AccountDropdown` | none | M-02, B-04 | PASS | — |
| S7.7 | Extensible interfaces for rank, rank points, game stats, achievements | PARTIALLY IMPLEMENTED | MyProfile placeholder sentence only | none | MP-03 | Text placeholder, no data | Interfaces are not yet built (KI-43) |
| S7.8 | No fabricated ranking or game statistics | IMPLEMENTED | stats come from progress and favourites only | none | MP-03 | PASS | — |

## Section 8: IT Goi and learning

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S8.1 | Keep existing vocabulary functions | IMPLEMENTED | Vocabulary component unchanged | none | smoke A–C, F; `test_search_parity`; `test_api_paging` | PASS | Pronunciation not tested in a browser (manual) |
| S8.2 | Vocabulary fields (code, word, reading, romaji, meaning, category, usage, nuance, examples, patterns, related, pronunciation) | IMPLEMENTED | existing V0.3.2 schema and mapping | existing | `test_roundtrip` (10 words, 62 related) | PASS | — |
| S8.3 | Statuses NOT_STARTED / LEARNING / LEARNED | PARTIALLY IMPLEMENTED | DB check constraint; app maps new→NOT_STARTED, learning→LEARNING, mastered→LEARNED | `user_learning_progress.status` | membership status checks | PASS (DB) | UI labels still "Chưa học / Đang học / Đã thuộc"; progress write not covered by UI test (KI-35) |
| S8.4 | Members: favourites in Supabase | IMPLEMENTED | api `addFavorite` / `removeFavorite`; app `toggleFav` | `user_favorites` | M-05, M-08; membership favourite tests | PASS (jsdom + PGlite) | DEV not run |
| S8.5 | Members: learning progress in Supabase | IMPLEMENTED | api `setMyProgress`; app `setStatus` | `user_learning_progress` | M-06 (load); membership update/duplicate tests | Load PASS; UI write not automated | KI-35 |
| S8.6 | Synchronise across devices | PARTIALLY IMPLEMENTED | sync on sign-in and page load; no realtime | progress, favourites | M-05, M-06 (load from server) | PASS (mock) | No live sync; manual cross-device test not run (TC-SYNC-M01) (KI-34) |
| S8.7 | Guests: continue LocalStorage | IMPLEMENTED | app guest state keys unchanged | none | S-01 | PASS | — |
| S8.8 | Guests: read published vocabulary | IMPLEMENTED | `vocab_read` | none | G-07, S-02 | PASS | — |
| S8.9 | No automatic merge of guest data into account | IMPLEMENTED | member state never reads guest keys; no merge code | none | S-01, S-02, M-09 | PASS | — |
| S8.10 | Learning status does not generate Rank Points | IMPLEMENTED | no points table or column in 0004; no points code | none | membership "no rank/points tables" | PASS | — |

## Section 9–10: future game and ranking

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S9.1 | Game IDs G001–G006 | FUTURE DESIGN ONLY | `supabase/future/0102_future_game_draft.sql` `game_types` | draft | test_future_drafts (applies) | PASS (draft) | Not applied (KI-42) |
| S9.2 | Practice Mode (no points) and Ranked Mode (login, completed profile, server validated) | FUTURE DESIGN ONLY | 0102 `game_modes` (checks) | draft | test_future_drafts | PASS (draft) | — |
| S9.3 | Reusable question bank, options, difficulty, explanations, versioning | FUTURE DESIGN ONLY | 0102 `game_questions`, `game_question_options` | draft | test_future_drafts | PASS (draft) | — |
| S9.4 | No gameplay in V0.3.3.1 | OUT OF SCOPE | — | none | — | Satisfied: no game code | — |
| S10.1 | Ranking from verified game performance only | FUTURE DESIGN ONLY | 0103 `rank_point_transactions.game_session_id`, unique per session | draft | future: "one reward per verified session" | PASS (draft) | — |
| S10.2 | No points for views, logins, favourites, learned marks, practice | IMPLEMENTED | no points writes exist | none | membership "no rank/points tables" | PASS | — |
| S10.3 | Configurable rank levels; thresholds not hard-coded | FUTURE DESIGN ONLY | 0103 `rank_levels.min_points` (data) | draft | — | Draft only | — |
| S10.4 | Public ranking readable by guests | FUTURE DESIGN ONLY | 0103 `public_leaderboard` view, grant to anon | draft | future: "guests can read the leaderboard" | PASS (draft) | — |
| S10.5 | Separate user consent; opt-out | FUTURE DESIGN ONLY | 0103 `user_ranking_consents` | draft | future: "excludes users without consent" | PASS (draft) | No consent UI (KI-43) |
| S10.6 | Never expose email or authentication identifiers | FUTURE DESIGN ONLY | view columns checked | draft | future: "leaderboard columns…" | PASS (draft) | — |
| S10.7 | No ranking calculation in this version | OUT OF SCOPE | — | none | — | Satisfied | — |

## Section 11: database architecture

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S11.1 | Preserve existing tables and data | IMPLEMENTED | 0001–0003 unchanged | none | test_db; test_roundtrip; membership vocab checks | PASS | — |
| S11.2a | profiles, avatars, user_learning_progress, user_favorites | IMPLEMENTED | 0004 | 4 objects | test_membership (59) | PASS (PGlite) | DEV not run |
| S11.2b | profiles fields: user reference, role, nickname, avatar, completion, timestamps | IMPLEMENTED | 0004 `profiles` columns | profiles | membership tests | PASS | — |
| S11.2c | Unique user–vocabulary for progress and favourites | IMPLEMENTED | composite primary keys | constraints | membership duplicate tests | PASS | — |
| S11.3 | Content tables (podcasts, transcripts, documents, categories, culture) | FUTURE DESIGN ONLY | 0101 draft | draft | test_future_drafts | PASS (draft) | — |
| S11.4 | Game tables (types, modes, questions, options, sessions, answers, results, scoring) | FUTURE DESIGN ONLY | 0102 draft | draft | test_future_drafts | PASS (draft) | — |
| S11.5 | Ranking tables (levels, transactions, summary, achievements, view) | FUTURE DESIGN ONLY | 0103 draft | draft | test_future_drafts | PASS (draft) | — |
| S11.5b | Points: auditable, idempotent, server-validated, no duplicates, no client manipulation | FUTURE DESIGN ONLY | 0103 idempotency key, unique session reward, no client grant | draft | future: idempotency and no-write checks | PASS (draft) | Server functions not drafted (KI-43) |
| S11.6 | Analytics tables; distinguish page views, visits, unique visitors, members, game participation | FUTURE DESIGN ONLY | 0104 | draft | test_future_drafts | PASS (draft) | Unique-visitor method not defined (KI-44) |
| S11.7a | PKs, FKs, unique, check, indexes, UTC timestamps, RLS | IMPLEMENTED | 0004 (new objects) | constraints | membership; docs sync | PASS | — |
| S11.7b | ERD, data dictionary, migrations, RLS matrix | IMPLEMENTED | docs/DATABASE_DESIGN.md (ERD); DATA_DICTIONARY.md and RLS_MATRIX.md (generated) | docs | test_docs_sync (4) | PASS | Regenerate with `npm run docs:gen` after schema changes |
| S11.8 | Apply only migrations required for V0.3.3.1 | IMPLEMENTED | `migrations/` has 0001–0004 only | none | test_future_drafts "no future draft inside migrations" | PASS | — |

## Section 12: security

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S12.1 | RLS implemented and verified | PARTIALLY IMPLEMENTED | RLS in 0001 and 0004 | RLS | test_privileges (28), test_membership | PASS (PGlite) | Not verified on Supabase DEV (KI-30) |
| S12.2 | Guest: read published vocabulary, no writes | PARTIALLY IMPLEMENTED | grants and policies | grants | test_privileges; membership "guest cannot read progress/favourites" | PASS (PGlite) | DEV not run |
| S12.3 | USER: own profile, favourites, progress; no others; no role change | PARTIALLY IMPLEMENTED | 0004 policies and grants | RLS | membership cross-user tests; "promote self to ADMIN" | PASS (PGlite) | DEV not run |
| S12.4 | ADMIN: manage vocabulary as authorised | IMPLEMENTED | 0003 RPCs with `is_admin()` | existing | test_admin_write (23), test_rpc (11) | PASS (PGlite) | Admin UI tested with mock (KI-46) |
| S12.5 | No service_role key in frontend; publishable key only | IMPLEMENTED | `public/js/config.js` placeholder; `build-config.mjs` guard | none | test_assets credential scan | PASS | — |
| S12.6 | Prevent privilege escalation | IMPLEMENTED | no client UPDATE on role; RPCs revoke from anon | profiles | test_privileges; membership | PASS (PGlite) | — |
| S12.7 | Validate ownership in the database | IMPLEMENTED | `user_id = auth.uid()` in policies; no user_id UPDATE grant | RLS | membership cross-user | PASS (PGlite) | — |
| S12.8 | Future ranked answers not exposed | FUTURE DESIGN ONLY | 0102 options table has no client grant | draft | future: answer keys unreadable | PASS (draft) | — |
| S12.9 | Future scoring validated server-side | FUTURE DESIGN ONLY | 0102/0103 no client insert grants | draft | future: no client writes | PASS (draft) | — |

## Section 13: UI and UX

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S13.1 | Reusable components listed | PARTIALLY IMPLEMENTED | Header, Footer, Navigation, AccountDropdown, AvatarPicker, ProfileGuard (gate + effect), ProfileSetup, LearningStatus (StatusSelect), ComingSoon, ErrorState (Notice + retry), LoadingState (text) | none | H, P, M tests | PASS | VocabularyDetail, FavoriteButton, LoadingState, ErrorState not separate files (KI-47) |
| S13.2 | Desktop, tablet and smartphone layouts | PARTIALLY IMPLEMENTED | CSS media queries (560px, 768px, 900px) | none | TC-RESP-M01–M03 (manual) | NOT RUN | KI-38 |
| S13.3 | Responsive, mobile-first | PARTIALLY IMPLEMENTED | mobile base styles, min-width breakpoints | none | TC-RESP-M01 (manual) | NOT RUN | KI-38 |
| S13.4 | Preserve brand identity | IMPLEMENTED | palette variables from V0.3.3 | none | F-14 | PASS | — |
| S13.5 | Avoid visual complexity | PARTIALLY IMPLEMENTED | judgement; not measured | none | manual review | NOT RUN | — |

## Section 14: migration and environments

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S14.1 | DEV, STG, PROD | PARTIALLY IMPLEMENTED | DEV_SETUP, PROD_DEPLOY; STG not defined | none | — | — | No STG project (KI-31) |
| S14.2 | Review existing migrations first | IMPLEMENTED | REVIEW_FEEDBACK §2 | none | — | — | — |
| S14.3 | Non-destructive migration | IMPLEMENTED | 0004 has no DROP or data change | none | membership vocab checks; test_rollback | PASS | — |
| S14.4 | Preserve accounts and vocabulary | IMPLEMENTED | `display_name` kept; `vocabularies` unchanged | none | membership; test_rollback | PASS | — |
| S14.5 | Migration verification | PARTIALLY IMPLEMENTED | PGlite run of 0001→0004; DEV steps in MIGRATION_GUIDE | none | test_membership | PASS (PGlite) | Not on DEV (KI-30) |
| S14.6 | Backup instructions | IMPLEMENTED | BACKUP_RESTORE.md; ROLLBACK_GUIDE step 1 | none | — | — | Restore not rehearsed (existing KI-13) |
| S14.7 | Rollback instructions | IMPLEMENTED | `supabase/rollback/0004_down.sql`; ROLLBACK_GUIDE.md | rollback | test_rollback (9) | PASS (PGlite) | Destructive; rehearse on DEV |
| S14.8 | Never execute migrations against remote databases automatically | IMPLEMENTED | no script connects to Supabase | none | — | — | — |
| S14.9 | No production deployment without approval | IMPLEMENTED | none performed | none | — | — | — |

## Section 15–16: testing and deliverables

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S15 | Automated and manual tests for every area | PARTIALLY IMPLEMENTED | suites listed above; manual cases in TEST_CASES.md | none | `npm test` | Automated: PASS; manual: NOT RUN | Manual and DEV tests not executed |
| S16 | Deliverables 1–18 (source, change log, RTM, ERD, dictionary, migrations, drafts, RLS matrix, tests, results, guides, known issues, roadmap) | PARTIALLY IMPLEMENTED | docs/ folder; supabase/ folder | none | test_docs_sync | Delivered except logo | Logo (item 19) missing |
| S16.19 | All required static assets | PARTIALLY IMPLEMENTED | avatars (24) present; logo absent | none | test_assets | Avatars PASS; logo BLOCKED | BUG-005 |

## Section 17–18: roadmap and pre-coding analysis

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S17 | Product roadmap | IMPLEMENTED | docs/ROADMAP.md | none | — | — | — |
| S18 | Before-coding assessment, gap analysis, impact, ERD, plan, risks; classify every requirement | IMPLEMENTED | docs/REVIEW_FEEDBACK.md; this file | none | — | — | — |

## Sections 19–20: footer and brand (preserved from V0.3.3)

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| S19.1 | Footer: logo, slogan, description, community message | IMPLEMENTED | `SiteFooter`; `site-config.js` | none | F-23, F-25 | PASS | Logo file missing (KI-20) |
| S19.2 | Facebook and TikTok links, new tab, rel | IMPLEMENTED | `site-config.js` social entries | none | F-01, F-02, F-18–F-21 | PASS | Live links not opened (manual) |
| S19.3 | YouTube and Contact Us configured but hidden until valid | IMPLEMENTED | `enabled: false`, URL empty | none | F-03, F-04, F-22, F-34, F-35 | PASS | — |
| S19.4 | Support Us reuses modal | IMPLEMENTED | `SupportModal` | none | F-27, F-28 | PASS | QR is placeholder (KI-15) |
| S19.5 | Terms and Privacy as separate pages | IMPLEMENTED | `LegalPage`, `legal.js` | none | F-29–F-33 | PASS | Legal review pending (KI-22) |
| S19.6 | Copyright year automatic | IMPLEMENTED | `SiteFooter` | none | F-11, F-24 | PASS | — |
| S19.7 | Responsive footer (two columns desktop, one mobile) | PARTIALLY IMPLEMENTED | CSS 768px breakpoint | none | F-15 (static); TC-FT-M03 | Static PASS; layout NOT RUN | KI-38 |
| S20.1 | Official logo in header, footer, login, register, profile setup, favicon | PARTIALLY IMPLEMENTED | `BrandLogo` in header, footer, login, signup; favicon link; profile setup has no logo | none | F-13, F-25, F-26, F-37 | Fallback text shown | File missing (BUG-005); profile-setup logo not added (KI-24) |
| S20.2 | Brand colours navy, cyan, white, yellow | IMPLEMENTED | CSS variables | none | F-14 | PASS | Cyan contrast limited (KI-23) |
| S20.3 | Keep aspect ratio; no distortion | IMPLEMENTED | `.brand-img` height only | none | F-37 | PASS | — |
| S20.4 | Optimise image loading | IMPLEMENTED | lazy footer and auth; eager header | none | F-25 | PASS | — |

## BUG-001 to BUG-007 (review feedback)

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| BUG-001 | Mandatory profile onboarding; nickname; avatar; Profile Setup; Profile Guard; completion validation; existing accounts; My Profile; edit nickname; change avatar; persist in Supabase; 24 avatar assets; email not used | IMPLEMENTED | account.js; app.js; api.js; 0004; avatars | profiles, avatars | G-*, P-*, MP-*, V-*, membership profile tests | PASS (jsdom + PGlite) | DEV verification (KI-30) |
| BUG-002 | Six header items; only IT Goi active; Support Us and avatar kept; Admin Portal in dropdown | IMPLEMENTED | app.js; account.js | none | H-01–H-07, M-02, B-04 | PASS | Japanese labels (KI-36) |
| BUG-003 | Review 0001–0003; new migration 0004; profiles, avatars, progress, favourites; FKs, uniques, checks, indexes, RLS, validation, ownership, role protection; no reset; no overwrite | IMPLEMENTED | supabase/migrations/0004_v0331_membership.sql | new objects | test_membership (59); test_rollback (9) | PASS (PGlite) | Not applied to any remote DB (by instruction) |
| BUG-004 | Learning progress and favourites in Supabase for members; sync across devices; RLS ownership; guest localStorage; independent of rank; no rank points | PARTIALLY IMPLEMENTED | api.js; app.js sync; 0004 | progress, favourites | M-05, M-06, M-08, S-01, S-02; membership | PASS (mock and PGlite) | Live cross-device sync, progress UI write not automated (KI-34, KI-35) |
| BUG-005 | Official logo at public/assets/brand/logo.webp; verify in header, footer, login, register, profile setup, favicon; ZIP contains it | NOT IMPLEMENTED | `public/assets/brand/` empty | none | test_assets (BLOCKED) | BLOCKED: file missing | Upload `logo_culture_v3.webp` (KI-20) |
| BUG-006 | ERD, data dictionary, SQL drafts for podcast, shiryou, culture, game, question bank, sessions, results, scoring, rank levels, rank points, leaderboard, achievements, statistics; no execution | FUTURE DESIGN ONLY | supabase/future/0101–0104; DATABASE_DESIGN.md; DATA_DICTIONARY.md | drafts only | test_future_drafts (20); test_docs_sync (4) | PASS (drafts on scratch DB) | Drafts need review before V0.4 (KI-42) |
| BUG-007 | Traceability for sections 1–20 and BUG-001–007 with status, file, DB impact, test, result, issues | IMPLEMENTED | this file | none | review of this file | Covers all sections | Manual rows NOT RUN (see TEST_RESULTS) |

## V0.3.3.2 – Header redesign and Japanese Light UI

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| UI-001 | Header nav uses Japanese labels (IT語彙, ITポッドキャスト, IT資料, 日本のIT文化, ITゲーム, ランキング) | IMPLEMENTED | docs/UI spec §2–3 | none | smoke V0.3.3.2 UI-001; test_account_ui H-02 | PASS | — |
| UI-002 | Support Us fully visible (heart icon, no clipping) | IMPLEMENTED | spec §2–3 | none | smoke UI-002; viewport check 320–1440px | PASS (headless Chrome, React local); Support Us 134px wide at every width | KI-51 |
| UI-003 | Two-row header, aligned, no overlap | IMPLEMENTED | spec §3 | none | viewport check (no overflow at 320, 375, 390, 768, 1024, 1280, 1440) | PASS (headless) | KI-50, KI-51 |
| UI-004 | Coming Soon badges removed from header; pages kept | IMPLEMENTED | spec §3 | none | test_account_ui H-03; smoke UI-004 | PASS | — |
| UI-005 | Brand slogan "Speak IT. Work Smart." shown | IMPLEMENTED | spec §3 | none | smoke UI-005 | PASS | — |
| UI-006 | Dark navy theme replaced by light tokens | IMPLEMENTED (header, footer, buttons, hero, tags) | spec §4 | none | smoke token check; test_footer F-14 | PASS for token values; visual review of other screens NOT RUN | KI-49, KI-52 |
| UI-007 | Consistent outline SVG icons for nav items | IMPLEMENTED | spec §3 | none | smoke UI-007, Sakura accent check | PASS | — |
| BRAND-LOGO | Official logo 64px, `public/assets/brand/logo.webp` | BLOCKED | spec §3 | none | test_assets | BLOCKED (file missing) | KI-48 |

## V0.3.3.3 – Supabase integration hotfix

| ID | Requirement | Status | Source | DB impact | Test | Actual result | Remaining issues |
|---|---|---|---|---|---|---|---|
| BUG-001 (PGRST201) | Vocabulary API loads all 10 items; related words attach to the correct source | IMPLEMENTED | docs/HOTFIX_V0.3.3.3.md | none | test_embed_hints (static, catalog, live PostgREST); browser check of IT語彙 and homepage | PASS locally (PostgREST 12.2.3 + PG 16.4, headless Chrome). Before the fix: HTTP 300, PGRST201, UI error. | KI-53, KI-54 |

## V0.3.4.0 — Current traceability (final review)

Full matrix with evidence: `docs/RELEASE_V0.3.4.0.md` §2. Only the current release is listed here; earlier draft rows were removed.

| ID | Requirement | Status | Evidence | Remaining |
|---|---|---|---|---|
| IMP-01 | Import the five V1.1 sheets with exact names and headers | PASS | test_workbook_browser (field equality; LibreOffice copy) | Excel NOT TESTED (KI-71) |
| IMP-02 | Validate all sheets before any write; errors name sheet and row | PASS | test_workbook, test_workbook_browser | — |
| IMP-03 | Atomic parent and child import | PASS | test_workbook (forced failure) | — |
| IMP-04 | Skip-existing is the default; no overwrite | PASS | test_workbook_live | — |
| IMP-05 | Update mode requires explicit confirmation | PASS | test_workbook, test_workbook_live | — |
| IMP-06 | Preview writes nothing | PASS | test_workbook, test_workbook_live | — |
| IMP-07 | Duplicate detection | PASS | test_workbook | — |
| IMP-08 | Import history, admin only (RLS) | PASS | test_workbook_live | — |
| IMP-09 | Template download and reimport | PASS | test_workbook_browser | — |
| IMP-10 | Authorization at database level | PASS | test_workbook_live (42501 for member and anon) | Cloud NOT TESTED (KI-62) |
| IMP-11 | Batch and payload limits at database level | PASS | test_workbook §12 (over-limit cases, 2 MB, 500 boundary) | — |
| IMP-12 | ZIP limits before decompression | PASS | test_workbook_browser (four fixtures) | — |
| IMP-13 | Oversize file refused before reading | PASS | test_workbook_browser | — |
| IMP-14 | Rollback keeps data | PASS | test_workbook | not run on a deployed DB (NOT TESTED) |
| IMP-15 | Profiles, favourites, progress and UUIDs preserved | PASS | test_workbook_live | Cloud NOT TESTED |
| CNT-01 | Every imported example shown | PASS | test_workbook_live (10 words, counts equal the workbook) | — |
| CNT-02 | Every imported pattern and related word shown | PASS | test_workbook_live | — |
| TTS-01 | Speak button on every Japanese learning item | PASS (wiring) | test_workbook_live (`lang = ja-JP`) | Audible NOT TESTED (KI-61) |
| UI-001 | BUG-UI-001: text contrast WCAG AA 4.5:1 | PASS | test_workbook_live contrast audit, 7 screens | visual sign-off (release doc §3.3) |
| UI-002 | Layouts without horizontal overflow, desktop and 390 px | PASS (emulated) | test_workbook_live | physical phones NOT TESTED |
| UI-003 | Japanese Light UI preserved | PASS (review) | screenshots before and after | reviewer confirmation |
| SEC-01 | ExcelJS and JSZip shipped versions audited | PASS with notes | release doc §6 | KI-66 |
| AUTH-01 | Confirmation redirect and resend (KI-56, KI-57) | PASS static | test_auth_flow | live NOT TESTED (KI-60) |
| AUTH-02 | Clear unconfirmed-account message (KI-58) | PASS static | test_auth_flow | live NOT TESTED (KI-60) |
| AUTH-03 | One redirect source (KI-59) | PASS static | test_auth_flow | Dashboard allowlist to confirm |
| PAL-01 | V0.3.3.2 palette tokens still declared | PASS | test_footer F-14, smoke | `--primary` changed to AA value (documented) |
