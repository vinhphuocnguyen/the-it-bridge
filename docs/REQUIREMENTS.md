# Requirements — THE IT BRIDGE V0.3.3.1 DEV

Source: "THE IT BRIDGE – V0.3.3 Development Requirements" (sections 1–20, including the footer and brand requirements from sections 19–20 and the V0.3.3 review feedback). Target version V0.3.3.1 DEV. Repository branch `feature/v0.3.3.1`. Production branch `main` is not changed.

Classification: **IMPLEMENT NOW**, **PREPARE FOR FUTURE** (design or draft only), **OUT OF SCOPE**.

## 1. Project overview and constraints
- Free Japanese learning platform for IT professionals. Stack: React (no build step), JavaScript, HTML/CSS, Supabase PostgreSQL and Auth, Cloudflare Pages, GitHub.
- Zero infrastructure budget. No paid services. Reuse the existing architecture.
- Classification: IMPLEMENT NOW (constraints apply to all work).

## 2. Development principles
- Review the existing code and DB before changing them (done: see REVIEW_FEEDBACK.md).
- Do not rebuild the application, delete vocabulary data, reset the database, deploy to Production, or modify `main` without approval.
- Classification: IMPLEMENT NOW (process).

## 3. Scope
- IMPLEMENT NOW: authentication, membership, mandatory profile onboarding, nickname, avatar, My Profile, header navigation, account dropdown, IT Goi, learning progress, favourites, database foundation, RLS, responsive UI.
- PREPARE FOR FUTURE: IT Podcast, IT Shiryou, IT Culture, IT Game, IT Ranking, achievements, analytics.
- OUT OF SCOPE: game gameplay, ranking calculation, multiplayer, real-time competition, payments, advanced analytics.

## 4. Header navigation
- Exactly six items: IT Goi (IT語彙, active), IT Podcast, IT Shiryou, IT Culture, IT Game, IT Ranking (all Coming Soon).
- Header also has the logo (returns to Home), "Speak IT. Work Smart.", Support Us, Login/Register for guests, avatar and account dropdown for members.
- Admin Portal only for ADMIN, inside the account dropdown.

## 5. Authentication and onboarding
- Register, login, logout, forgot and reset password, email verification when enabled.
- Registration fields: email, password, confirm password. Default role USER. ADMIN is never granted through public registration.
- After login: if nickname or avatar is missing, go to Profile Setup. Applies to new and existing accounts.
- Nickname: 2–30 characters, Unicode (Japanese, Vietnamese), duplicates allowed, trimmed, not empty, never the email.
- Avatar: must be explicitly chosen from the catalogue. Placeholder does not count.
- Profile saved in Supabase. Centralised Profile Guard. No bypass by URL or API.

## 6. Avatar system
- 24 original cartoon avatars: 6 anime male, 6 anime female, 6 chibi IT, 6 animal mascots. IDs AV001–AV024. Files under `public/assets/avatars/` (SVG). Responsive picker, selected indicator, consistent style, no user uploads, `avatar_id` stored in the database.

## 7. My Profile
- Shows avatar, nickname, private email, member ID, join date, available statistics.
- Edit nickname, change avatar, change or reset password, logout.
- Account dropdown: My Profile, My Learning, Admin Portal (ADMIN only), Logout.
- Future interfaces for rank, rank points, game statistics, achievements. No fabricated statistics.

## 8. IT Goi
- Keep all existing vocabulary functions (list, detail, search, category filter, favourites, progress, ADMIN management, pronunciation).
- Learning statuses NOT_STARTED, LEARNING, LEARNED.
- Members: favourites and progress stored in Supabase and synchronised across devices.
- Guests: LocalStorage; published vocabulary readable.
- No automatic merge of guest data into an account. Learning status generates no Rank Points.

## 9–10. Future game and ranking
- Prepare game IDs G001–G006, Practice Mode (guests and members, no points) and Ranked Mode (login and completed profile, server-validated, rank eligible), question bank, sessions, results, scoring rules.
- Ranking based on verified game performance only. Configurable rank levels (Beginner to Bridge Legend). Public ranking readable by guests, requires separate opt-in consent, never exposes email or identifiers.
- Classification: PREPARE FOR FUTURE (design and drafts). No gameplay, no calculation.

## 11. Database
- Keep existing tables. Add or extend profiles, avatars, user_learning_progress, user_favorites.
- Future tables: podcasts, documents, culture, games, ranking, analytics (drafts only).
- Standards: keys, foreign keys, unique and check constraints, indexes, UTC timestamps, RLS. Deliver ERD, data dictionary, migrations, RLS matrix.
- Future migration drafts stored separately; never executed automatically.

## 12. Security
- Guest: read published content only. USER: own profile, favourites and progress only. ADMIN: content as permitted.
- No service_role key in frontend, no secrets in GitHub, publishable key only. Prevent privilege escalation. Enforce protected operations in the database, not only the UI.
- Future ranked answers must not leak early; future scoring validated server-side.

## 13. UI and UX
- Reusable components: Header, Footer, Navigation, AccountDropdown, AvatarPicker, ProfileGuard, ProfileSetup, VocabularyCard, VocabularyDetail, LearningStatus, FavoriteButton, LoadingState, ErrorState, ComingSoon.
- Desktop, tablet and smartphone; mobile-first; preserve brand identity; avoid visual clutter.

## 14. Migration and environments
- Environments DEV, STG, PROD. Review existing migrations first. Non-destructive. Preserve data and accounts. Backup and rollback instructions.
- No automatic execution against remote databases. No PROD deployment without approval.

## 15. Testing
- Automated and manual tests for authentication, onboarding, profile management, IT Goi, security, UI and regression.
- Report only what was actually executed. Never report an unexecuted test as PASS.

## 16. Deliverables
- Source, structure, change log, traceability matrix, ERD, data dictionary, migrations, drafts, RLS matrix, test cases and results, local, Supabase and Cloudflare guides, migration and rollback guides, known issues, roadmap, static assets.

## 17. Roadmap
- See ROADMAP.md.

## 18. Final instructions
- Before coding: architecture assessment, gap analysis, impact analysis, proposed ERD, plan, risks. Provided in REVIEW_FEEDBACK.md.
- Footer and brand (sections 19–20 of the earlier V0.3.3 prompt) are preserved: see REQUIREMENT_TRACEABILITY.md.
