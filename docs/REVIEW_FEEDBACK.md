# Review feedback and pre-implementation analysis — V0.3.3.1

## 1. Review result (V0.3.3 review)
The V0.3.3 ZIP was **NOT APPROVED**. It covered sections 19–20 (footer, brand) but not most of sections 1–18.

| ID | Finding | Status in V0.3.3.1 |
|---|---|---|
| BUG-001 | No mandatory profile onboarding (nickname, avatar), no My Profile, no Profile Guard | Implemented in UI and DB (see traceability). DEV not yet verified. |
| BUG-002 | Header navigation not the six required items; Admin Portal in header | Implemented: six items, IT Goi active, Admin Portal in dropdown. |
| BUG-003 | No membership tables, RLS, profile validation | Implemented in migration 0004 (PGlite-verified). Not run on Supabase. |
| BUG-004 | Learning progress and favourites not in Supabase | Implemented: members use Supabase; guests keep LocalStorage. Cross-device verified only by code path, not on DEV. |
| BUG-005 | Official logo missing | **Not resolved.** File `logo_culture_v3.webp` was not provided; `public/assets/brand/logo.webp` is absent. Verification BLOCKED. |
| BUG-006 | No future architecture (ERD, dictionary, drafts) | Done as drafts in `supabase/future/` and generated docs. Not applied. |
| BUG-007 | Traceability incomplete | Done: REQUIREMENT_TRACEABILITY.md covers sections 1–20 and BUG-001..007. |

## 2. Current architecture assessment (before changes)
- Static front-end: `public/` with React 18 UMD and plain `React.createElement`. No build step. Hash routing.
- Data access only through `window.ITB_API` (api.js). UI never calls Supabase directly.
- Supabase: `0001` schema (profiles, categories, vocabularies and children, related words, triggers, search folding), `0002` seed (10 V0.2 words), `0003` admin RPCs. Writes to content only through `SECURITY DEFINER` RPCs with `is_admin()` checks.
- Client state before V0.3.3.1: favourites and progress only in LocalStorage (`itbridge.favorites.v1`, `itbridge.progress.v1`), keyed by word code.
- Navigation before: nine module entries (V0.2 names), admin button in the top bar.

## 3. Requirement gap analysis
- No profile fields, no avatars, no profile guard, no profile pages.
- Header items and labels differ from the spec. Japanese labels absent.
- Progress and favourites not persisted for members.
- No future architecture artefacts.
- Logo asset absent.

## 4. Source code impact
- `public/js/api.js`: new membership functions (profile, avatars, favourites, progress). Existing functions unchanged.
- `public/js/account.js` (new): pure rules (nickname validation, gate decision) and components (ProfileSetup, AvatarPicker, AccountDropdown, MyProfile, MyLearning).
- `public/js/app.js`: header items, guard, routes, state split (guest vs member), sync. Vocabulary and admin code unchanged.
- `public/css/styles.css`: membership styles appended.
- `public/index.html`: loads `account.js` before `app.js`.
- `public/assets/avatars/`: 24 SVG files from `scripts/generate-avatars.mjs`.

## 5. Database impact
- Additive migration `0004`. New table `avatars`, new columns on `profiles`, two new tables, one RPC, one helper. No data change to vocabularies. Rollback script provided (destructive for membership data).

## 6. Proposed architecture
- Guard decision is a pure function (`ITB_ACCOUNT.gateDecision`) used by one place in `App`.
- Writes to nickname and avatar go through RPC `save_profile`, which validates server-side. Clients have no column grant for those fields.
- Member favourites and progress are keyed by vocabulary UUID in the database; the UI maps UUID ↔ word code using the loaded word list.
- Guest and member state are separate in memory. Member state never writes LocalStorage. Guest state is never merged.

## 7. Implementation plan (as executed)
1. BUG-003: migration 0004 and PGlite tests.
2. BUG-001 and BUG-002: profile setup, guard, nav, dropdown, My Profile, My Learning (`account.js`, `app.js`).
3. BUG-004: API functions and sync in `App`.
4. BUG-005: avatars generated; logo blocked.
5. BUG-006: future drafts and generated docs.
6. BUG-007: traceability, tests, changelog, known issues.

## 8. Risks and mitigations
| Risk | Mitigation |
|---|---|
| RLS behaves differently on Supabase than on PGlite | Run `0004` on DEV and check grants (MIGRATION_GUIDE step 3). Marked unverified. |
| Profile race on first load shows wrong page | Fixed: a session without its own profile is "loading" (test B-03). |
| Members lose guest progress on sign-in | By design: no merge. Stated in UI docs and requirements. |
| Rollback deletes learner data | Export first (ROLLBACK_GUIDE). Destructive warning in the file. |
| Avatars look generic | Procedural original artwork; artistic review recommended (KI-33). |
| Logo absent | Fallback text; BLOCKED status; asks for the file. |

## 9. Classification
- IMPLEMENT NOW: sections 1–7 membership, header, DB foundation, RLS, progress and favourites, responsive layout (CSS), docs.
- PREPARE FOR FUTURE: sections 9–11 game, ranking, analytics, content tables (drafts).
- OUT OF SCOPE: gameplay, ranking calculation, multiplayer, real-time, payments, advanced analytics.
