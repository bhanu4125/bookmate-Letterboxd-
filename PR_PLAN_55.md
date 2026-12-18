# PR_PLAN_55.md — Bookmate 55-PR Execution Plan & Specification (#072–#126)

> Specification-only execution plan covering **55 PRs** starting from the current repository baseline (`#001`–`#071` complete per `PROGRESS.md` and `CHANGELOG.md`, currently positioned at `feat/pr-072-watchlist`).
>
> - **Part I (#072–#105 — 34 PRs):** Completes the remaining phases of the 105-PR roadmap in `SPEC.md.txt` and `PROGRESS.md` (Phases 8–12).
> - **Part II (#106–#126 — 21 PRs):** Extends the roadmap through Phases 13–15 (Author/Series/Quotes, Book Clubs & Moderation, Portability, PWA, CI/CD & E2E) to deliver a complete **55-PR plan**.

---

## Baseline & Repository Notes

- **Completed so far:** PRs `#001`–`#071` (Phases 1–7 complete, Phase 8 in progress).
- **Tracking note in `PROGRESS.md`:** PR `#040` is listed as `⬜ Pending` in the Phase 5 table even though the Completion Log and `CHANGELOG.md` record `#040` as merged; PR `#057` is marked `✅ Done` in Phase 6 and documented in `CHANGELOG.md`, though omitted from the Completion Log. Reconcile those two rows when updating `PROGRESS.md` on the next merge.
- **Design tokens (Letterboxd dark aesthetic):** `#14181C` canvas, `#1F262E` / `#2C3440` surfaces, `#384250` active hover, `#00E054` emerald (watched/read, primary CTAs), `#FF8000` orange (likes, warm accents), `#40BCF4` sky blue (links, watchlist, active tabs), `Newsreader` display serif + `Inter` UI sans.

### Mandatory PR Workflow (from `AGENTS.md.txt`)

For every PR `#XXX`:
1. Branch from `main`: `git checkout -b feat/pr-XXX-<slug>`
2. Make 1–3 atomic Conventional Commits (`feat(db):`, `feat(api):`, `feat(ui):`, `refactor:`, `test:`, `docs:`).
3. Verify zero errors: `npx tsc --noEmit && npm run lint && npm test`
4. Push & open PR: `git push -u origin feat/pr-XXX-<slug>` and `gh pr create --base main --head feat/pr-XXX-<slug> --title "feat(pr-XXX): <title>" --body "Implements PR #XXX per SPEC.md"`
5. Merge via GitHub (`gh pr merge --merge --delete-branch`), pull `main`, and update `PROGRESS.md` (plus `CHANGELOG.md` at phase boundaries).

---

## Summary Index (55 PRs)

| Range | Phase | Count | Focus |
| --- | --- | ---: | --- |
| `#072`–`#075` | Phase 8 (cont.) | 4 | Watchlist, Settings, Privacy/Export, Avatar Upload |
| `#076`–`#083` | Phase 9 | 8 | Stats Service, Heatmap, Charts, Year in Review, Stats Page & API |
| `#084`–`#091` | Phase 10 | 8 | CSV Dropzone/Parser, Goodreads & StoryGraph Importers, Challenges & Bingo |
| `#092`–`#099` | Phase 11 | 8 | Recommendations, OG Images, SEO, Infinite Scroll, A11y, Motion, Error States |
| `#100`–`#105` | Phase 12 | 6 | Unit/Service/API Tests, Security Hardening, Performance, v1.0 Release |
| `#106`–`#110` | Phase 13 | 5 | Author Pages, Series Tracker, Tag Browse, Editorial Collections, Quotes |
| `#111`–`#116` | Phase 14 | 6 | Book Clubs, Buddy Reads, Reporting/Moderation, Mute/Block, Feed & Notif Prefs |
| `#117`–`#126` | Phase 15 | 10 | Full Backup, Custom Shelves, ISBN Quick-Log, Progress %, Saved Filters, Stats OG, PWA, Observability, CI, Playwright E2E |
| **Total** | | **55** | |

---

## Part I — Remaining Core Roadmap PRs (#072–#105, 34 PRs)

### Phase 8 (Remainder) — Profiles & Settings (#072–#075)

#### PR #072 — Watchlist (Want-to-Read) shelf
- **Branch:** `feat/pr-072-watchlist`
- **Scope:** DB model/store + API + UI page (`/[username]/watchlist`) + quick-action integration.
- **Specification:**
  - Add `WatchlistItem` Mongoose model + injectable store (unique `(userId, workId)`, `addedAt`, `priority`, `note`, book snapshot fields) and pure sorting/filtering helpers (date added, publication year, title, genre).
  - Add `GET/POST/DELETE /api/watchlist` (and `POST /api/watchlist/toggle`) with `requireApiUser`, Zod validation, and rate limiting.
  - Build `src/app/(main)/[username]/watchlist/page.tsx` with `BookPosterCardInteractive` grid, sort/filter bar, count header, remove-from-watchlist action, and privacy enforcement when `showWatchlist` is disabled (owner always sees own shelf).
  - Wire quick-action "TBR / Watchlist +" button from PR #037 to persist through the watchlist API when signed in.
- **Atomic Commits:**
  1. `feat(db): add WatchlistItem model, store, and sort helpers`
  2. `feat(api): add watchlist CRUD/toggle routes with Zod validation`
  3. `feat(ui): add profile watchlist page and quick-action API sync`
- **Acceptance & Tests:** Unit tests for duplicate-guard toggle, privacy visibility, sorting, and route auth/validation; `tsc`, `lint`, `vitest` pass.

#### PR #073 — Settings page: profile editing and Favorite 4 picker
- **Branch:** `feat/pr-073-settings`
- **Scope:** API + UI (`/settings`).
- **Specification:**
  - Add `PATCH /api/settings/profile` (display name, bio, location, website, preferred genres from shared 36-genre vocabulary, and `favoriteBooks` up to 4 unique works) with Zod validation and cache revalidation.
  - Build `src/app/(main)/settings/page.tsx` with tabbed settings navigation (Profile, Favorites, Privacy, Account).
  - Build Favorite 4 picker component using `useBookSearch` to search, select, reorder (1–4), and clear pinned books with live 2:3 poster preview.
- **Atomic Commits:**
  1. `feat(api): add profile and favorite-4 settings update endpoint and validators`
  2. `feat(ui): add settings page with profile form and Favorite 4 picker`
  3. `test: cover settings validation and Favorite 4 slot normalization`
- **Acceptance & Tests:** Validates max-4 unique favorites, bio length limits, safe URL validation; unit tests for schema & picker state helpers.

#### PR #074 — Privacy settings and CSV export
- **Branch:** `feat/pr-074-privacy-export`
- **Scope:** API + UI (`/settings` Privacy & Export tabs).
- **Specification:**
  - Add `PATCH /api/settings/privacy` toggling `isPrivateProfile`, `showDiary`, `showReviews`, `showWatchlist`, and `showStats` on the `User` model.
  - Build pure CSV serializer (`lib/services/csvExport.ts`) exporting the member's reading logs, ratings, read dates, re-read flags, tags, and review text with RFC 4180 escaping and formula-injection sanitization (`=`, `+`, `-`, `@` prefix guard).
  - Add `GET /api/export/csv` returning `text/csv; charset=utf-8` with `Content-Disposition: attachment` and rate limiting.
  - Wire Privacy toggles and "Download Reading Diary CSV" panel into `/settings`.
- **Atomic Commits:**
  1. `feat(api): add privacy settings endpoint and RFC-4180 CSV export service`
  2. `feat(ui): add privacy switches and CSV download controls to settings`
  3. `test: cover CSV escaping, formula-injection guard, and privacy route`
- **Acceptance & Tests:** Verified CSV round-trip compatibility with Goodreads/Bookmate columns and privacy flag enforcement on profile subpages.

#### PR #075 — Avatar upload and profile media handling
- **Branch:** `feat/pr-075-avatar-upload`
- **Scope:** Validation, storage adapter, API, and avatar crop/preview UI.
- **Specification:**
  - Add `lib/services/mediaUpload.ts` with MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), max size guard (2 MB), magic-byte validation, and storage adapter (data-URI / configured object-storage URL seam with safe fallback).
  - Add `POST /api/settings/avatar` and `DELETE /api/settings/avatar` updating `User.avatarUrl` and refreshing session avatar claims.
  - Build avatar uploader control in `/settings` with drag/select preview, clear/reset option, and error toasts.
  - Mark Phase 8 complete in `PROGRESS.md` and `CHANGELOG.md`.
- **Atomic Commits:**
  1. `feat(api): add avatar media validator, upload service, and avatar route`
  2. `feat(ui): add avatar upload and preview widget to profile settings`
  3. `test: cover magic-byte checks, size limits, and avatar reset`
- **Acceptance & Tests:** Rejects spoofed MIME types or oversized files with 400/413 envelopes; unit tests pass.

---

### Phase 9 — Stats & Analytics (#076–#083)

#### PR #076 — Reading statistics service (aggregations)
- **Branch:** `feat/pr-076-stats-service`
- **Scope:** Pure analytics + Mongo/in-memory aggregation service.
- **Specification:**
  - Create `src/lib/services/statsService.ts` computing per-user all-time and year-scoped metrics from `ReadingLog`, `Review`, and `Book`: total books, unique books, total pages, average rating, rating distribution (10 buckets), daily activity counts, monthly/yearly velocity, genre breakdown, decade distribution, top authors, longest/shortest book, and re-read ratio.
  - Enforce `showStats` privacy check for non-owner viewers.
- **Atomic Commits:**
  1. `feat(api): add reading statistics aggregation service and pure metric reducers`
  2. `test: cover stats aggregations, edge cases, and privacy gating`
- **Acceptance & Tests:** Deterministic outputs on empty logs, half-star logs, and multi-read books; all unit tests pass.

#### PR #077 — ReadingHeatmap component (calendar heatmap)
- **Branch:** `feat/pr-077-heatmap`
- **Scope:** UI component + calendar matrix utilities.
- **Specification:**
  - Add pure date-grid utilities generating a 52/53-week Sunday–Saturday matrix for a given year with intensity levels (0–4) in emerald ramp (`#1F262E` → `#00E054`).
  - Build `src/components/stats/ReadingHeatmap.tsx` with month labels, accessible day tooltips (`N books logged on YYYY-MM-DD`), streak summary (longest & current streak), and year switcher hooks.
- **Atomic Commits:**
  1. `feat(ui): add calendar heatmap matrix utilities and ReadingHeatmap component`
  2. `test: cover leap-year grids, intensity buckets, and streak calculations`
- **Acceptance & Tests:** Zero layout overflow on mobile via horizontal scroll container; keyboard focusable day cells.

#### PR #078 — GenreBreakdownChart component
- **Branch:** `feat/pr-078-genre-chart`
- **Scope:** UI chart component + genre share helpers.
- **Specification:**
  - Build `src/components/stats/GenreBreakdownChart.tsx` displaying top genres with proportional horizontal bars (`#00E054`, `#40BCF4`, `#FF8000` palette), percentages, book counts, average rating per genre, and "Other" rollup beyond top 8.
  - Include interactive hover/selection state and empty-state copy when logs lack genre metadata.
- **Atomic Commits:**
  1. `feat(ui): add GenreBreakdownChart with proportional bars and rollup math`
  2. `test: cover genre rollup, tie-breaking, and empty state rendering`
- **Acceptance & Tests:** Percentages sum cleanly and tabular figures align.

#### PR #079 — DecadeBarChart and page-count charts
- **Branch:** `feat/pr-079-decade-chart`
- **Scope:** UI chart components.
- **Specification:**
  - Build `src/components/stats/DecadeBarChart.tsx` showing books read by publication decade (pre-1900 through 2020s) with vertical bars, peak-decade highlight in `#FF8000`, and average rating tooltip.
  - Build `src/components/stats/PageCountChart.tsx` (short `<200`, medium `200–400`, long `400–600`, epic `600+` plus monthly pages-read sparkbars).
- **Atomic Commits:**
  1. `feat(ui): add DecadeBarChart and PageCountChart analytics widgets`
  2. `test: cover decade bucketing and page-length distribution math`
- **Acceptance & Tests:** Handles missing publication years or page counts gracefully without `NaN`.

#### PR #080 — YearInReviewCard component
- **Branch:** `feat/pr-080-year-in-review`
- **Scope:** Editorial summary card UI.
- **Specification:**
  - Build `src/components/stats/YearInReviewCard.tsx` mimicking Letterboxd's Year in Review summary: hero year badge, books/pages/reviews/hearts headline counters, highest-rated book poster, first & last book logged that year, top genre badge, and link to `/[username]/stats?year=YYYY`.
- **Atomic Commits:**
  1. `feat(ui): add YearInReviewCard component and summary selector helpers`
  2. `test: cover first/last/top-rated selection and empty-year fallback`
- **Acceptance & Tests:** Cleanly degrades when a user has fewer than 3 logs in the selected year.

#### PR #081 — Stats page: All-Time Reading Analytics
- **Branch:** `feat/pr-081-stats-page`
- **Scope:** App route (`/[username]/stats`) + loading skeleton.
- **Specification:**
  - Build `src/app/(main)/[username]/stats/page.tsx` composing Profile sub-nav, All-Time / Year selector tabs, headline KPI strip, `YearInReviewCard`, `ReadingHeatmap`, `GenreBreakdownChart`, `DecadeBarChart`, and `PageCountChart`.
  - Add `loading.tsx` skeleton boundary and honor `showStats` privacy with an honest private-stats notice for visitors.
- **Atomic Commits:**
  1. `feat(ui): add profile stats page and loading skeleton boundary`
  2. `test: cover stats page view-model and year-filter parsing`
- **Acceptance & Tests:** Verified 404 on unknown username and private gate on protected profiles.

#### PR #082 — Ratings distribution and author stats widgets
- **Branch:** `feat/pr-082-author-stats`
- **Scope:** UI widgets wired into `/[username]/stats`.
- **Specification:**
  - Build personal ratings distribution widget reusing `RatingHistogram` plus skew label (generous vs. tough critic), mean/median rating, and 5-star favorites strip.
  - Build `TopAuthorsWidget` showing most-read and highest-rated authors with book counts and expandable titles.
- **Atomic Commits:**
  1. `feat(ui): add personal rating distribution and TopAuthorsWidget to stats page`
  2. `test: cover critic-skew labels and author ranking tie-breakers`
- **Acceptance & Tests:** Widgets handle single-book histories cleanly.

#### PR #083 — Stats API routes and caching
- **Branch:** `feat/pr-083-stats-api`
- **Scope:** API route + cache invalidation + phase docs.
- **Specification:**
  - Add `GET /api/members/[username]/stats?year=` backed by `statsService` and the cache layer (`withCache` with 5-minute TTL, invalidated when the user creates/updates/deletes a reading log or review).
  - Add `Cache-Control` headers for public profiles and `private, no-store` for private profiles.
  - Mark Phase 9 complete in `PROGRESS.md` and `CHANGELOG.md`.
- **Atomic Commits:**
  1. `feat(api): add cached member stats endpoint with log-mutation invalidation`
  2. `test: cover stats API caching, privacy 403/404, and invalidation hooks`
- **Acceptance & Tests:** All stats tests pass with mocked cache/stores.

---

### Phase 10 — Import & Challenges (#084–#091)

#### PR #084 — CsvDropzone upload component
- **Branch:** `feat/pr-084-csv-dropzone`
- **Scope:** Reusable UI component.
- **Specification:**
  - Build `src/components/import/CsvDropzone.tsx` supporting drag-and-drop and keyboard-accessible file picker, `.csv` extension/MIME checks, 5 MB file limit, clear preview of file name/size/row count estimate, and remove/replace action.
- **Atomic Commits:**
  1. `feat(ui): add CsvDropzone upload component with file validation`
  2. `test: cover file size, type guards, and dropzone state transitions`
- **Acceptance & Tests:** Accessible dropzone announcements and clean error states.

#### PR #085 — CSV parser service and ColumnMapper
- **Branch:** `feat/pr-085-csv-parser`
- **Scope:** Pure CSV parser + column mapping UI.
- **Specification:**
  - Build `src/lib/services/csvParser.ts` (RFC-4180 compliant streaming/string parser handling quoted commas, escaped quotes, CRLF/LF, BOM stripping, and header detection without fragile naive `split(',')`).
  - Build `src/components/import/ColumnMapper.tsx` allowing users to map arbitrary CSV headers to Bookmate fields (`title`, `author`, `isbn13`, `isbn`, `rating`, `dateRead`, `shelf`, `review`, `tags`) with auto-detection heuristics and sample-row preview.
- **Atomic Commits:**
  1. `feat(api): add RFC-4180 CSV parser and auto-mapping heuristics`
  2. `feat(ui): add ColumnMapper component with live sample preview`
  3. `test: cover quoted newlines, BOM, escaped quotes, and header matching`
- **Acceptance & Tests:** Parser handles malformed rows with row-numbered warnings rather than crashing.

#### PR #086 — Goodreads CSV import mapping
- **Branch:** `feat/pr-086-goodreads-import`
- **Scope:** Importer adapter + normalization tests.
- **Specification:**
  - Build `src/lib/services/importers/goodreads.ts` mapping `goodreads_library_export.csv` columns (`Title`, `Author`, `ISBN`, `ISBN13` with `="..."` Excel wrapper stripping, `My Rating` 1–5 → Bookmate half-star, `Date Read`, `Date Added`, `Exclusive Shelf` (`read`, `to-read`, `currently-reading`), `Bookshelves`, `My Review`, `Read Count`).
  - Route `to-read` rows to Watchlist and `read` rows to `ReadingLog` (+ optional `Review`).
- **Atomic Commits:**
  1. `feat(api): add Goodreads CSV mapper with ISBN wrapper stripping`
  2. `test: cover Goodreads shelf routing, rating conversion, and review mapping`
- **Acceptance & Tests:** Verified against realistic Goodreads export fixtures.

#### PR #087 — StoryGraph CSV import mapping
- **Branch:** `feat/pr-087-storygraph-import`
- **Scope:** Importer adapter + tests.
- **Specification:**
  - Build `src/lib/services/importers/storygraph.ts` mapping StoryGraph export columns (`Title`, `Authors`, `ISBN/UID`, `Format`, `Read Status`, `Last Date Read`, `Dates Read`, `Star Rating` including quarter/half-star rounding to 0.5 increments, `Review`, `Contains Spoilers`, `Moods`, `Tags`).
- **Atomic Commits:**
  1. `feat(api): add StoryGraph CSV mapper with quarter-star rounding and spoiler flags`
  2. `test: cover StoryGraph status mapping, moods/tags, and date parsing`
- **Acceptance & Tests:** Verified quarter-star rounding (`3.75` → `4.0`, `3.25` → `3.5`) and spoiler boolean parsing.

#### PR #088 — Import wizard UI with progress tracker
- **Branch:** `feat/pr-088-import-wizard`
- **Scope:** UI wizard (`/import`) + progress tracker component.
- **Specification:**
  - Build `src/components/import/ImportProgressTracker.tsx` showing matched/created/skipped/duplicate/error counts, per-row diagnostic log, and animated progress bar.
  - Build `src/app/(main)/import/page.tsx` multi-step wizard: (1) Source selector (Goodreads, StoryGraph, Custom CSV), (2) Upload & `ColumnMapper`, (3) Dry-run preview table with conflict resolution choice (skip vs. overwrite), (4) Commit & summary links to Diary/Watchlist.
- **Atomic Commits:**
  1. `feat(ui): add ImportProgressTracker and multi-step /import wizard page`
  2. `test: cover wizard step state machine and conflict-option helpers`
- **Acceptance & Tests:** Keyboard navigable wizard steps and clear error recovery.

#### PR #089 — Import API route with dry-run and commit
- **Branch:** `feat/pr-089-import-api`
- **Scope:** Server batch importer service + API route.
- **Specification:**
  - Build `src/lib/services/importRunner.ts` resolving each row against local `Book` catalog / `BookAggregator` (ISBN first, then title+author), deduplicating against existing `ReadingLog` / `WatchlistItem`, and supporting `mode: "dry-run" | "commit"`.
  - Add `POST /api/import` with `requireApiUser`, strict payload caps (max 2,000 rows per request), rate limiting, and structured summary response (`matched`, `importedLogs`, `importedWatchlist`, `skipped`, `errors[]`).
- **Atomic Commits:**
  1. `feat(api): add batch import runner and POST /api/import dry-run/commit route`
  2. `test: cover dry-run isolation, duplicate skipping, and row error reporting`
- **Acceptance & Tests:** Dry-run performs zero DB writes; commit idempotently skips duplicates.

#### PR #090 — Reading challenges model and goals page
- **Branch:** `feat/pr-090-challenges`
- **Scope:** DB model + service + API + UI (`/challenges`).
- **Specification:**
  - Add `ReadingChallenge` Mongoose model (`userId`, `year`, `targetBooks`, `targetPages`, `status`, `createdAt`) with unique `(userId, year)` index.
  - Compute live progress & pacing status ("Ahead by N books", "On track", "Behind pace") from the user's `ReadingLog` entries for that year.
  - Add `GET/POST/PATCH /api/challenges` and `src/app/(main)/challenges/page.tsx` with goal editor, progress ring/bar, and shelf of books read toward the goal.
- **Atomic Commits:**
  1. `feat(db): add ReadingChallenge model and pace-calculation service`
  2. `feat(api): add challenges CRUD endpoints`
  3. `feat(ui): add /challenges goals page with progress and pacing indicators`
- **Acceptance & Tests:** Unit tests for pacing math across start/mid/end of year.

#### PR #091 — Bingo challenge builder and progress tracking
- **Branch:** `feat/pr-091-bingo`
- **Scope:** Bingo schema/service + interactive 5x5 grid UI.
- **Specification:**
  - Extend challenges domain with `BingoBoard` (5×5 / 3×3 configurable squares with prompt label, assigned `workId` + cover snapshot, completion timestamp, and line/diagonal/blackout detection).
  - Add preset prompt templates ("Translated Fiction", "Published Before 1970", "Under 200 Pages", "5-Star Re-read", etc.) plus custom prompts.
  - Add `POST/PATCH /api/challenges/bingo` and interactive Bingo tab on `/challenges` with book-picker modal for filling squares and celebratory line highlights (`#00E054`).
  - Mark Phase 10 complete in `PROGRESS.md` and `CHANGELOG.md`.
- **Atomic Commits:**
  1. `feat(api): add BingoBoard model, line-completion detector, and bingo routes`
  2. `feat(ui): add interactive Bingo challenge grid and square book-picker`
  3. `test: cover row/column/diagonal/blackout bingo detection`
- **Acceptance & Tests:** All 12 bingo win lines verified in unit tests.

---

### Phase 11 — Discovery, SEO & Polish (#092–#099)

#### PR #092 — RecommendationEngine service
- **Branch:** `feat/pr-092-recommendations`
- **Scope:** Pure scoring + store-backed recommendation service.
- **Specification:**
  - Build `src/lib/services/recommendationEngine.ts` generating personalized recommendations using: (1) collaborative signals from high-`TasteMatch` members' 4★–5★ logs, (2) genre/author/decade affinity weights derived from the user's highly rated logs and Favorite 4, excluding already-read and watchlisted works, and (3) cold-start fallback to popular/seed picks.
  - Return transparent explanation tags (e.g., `"Because you loved Dune"`, `"Popular with 88% taste matches"`).
- **Atomic Commits:**
  1. `feat(api): add RecommendationEngine scoring and cold-start fallback service`
  2. `test: cover affinity weighting, read/TBR exclusion, and cold-start ranking`
- **Acceptance & Tests:** Never recommends a work already logged or in watchlist; deterministic tie-breaking.

#### PR #093 — Personalized "Because you read" shelves
- **Branch:** `feat/pr-093-because-you-read`
- **Scope:** API + Home/Discover shelf components.
- **Specification:**
  - Add `GET /api/recommendations` (cached per user with short TTL) returning grouped recommendation rows (`"Because you loved <Book>"` + `"Top Picks for You"`).
  - Build `RecommendationShelf` horizontal poster carousel and mount it on the home page (`/`) and `/books` discovery header for signed-in members.
- **Atomic Commits:**
  1. `feat(api): add cached GET /api/recommendations endpoint`
  2. `feat(ui): add RecommendationShelf carousel to home and browse surfaces`
  3. `test: cover recommendation shelf grouping and empty-history hiding`
- **Acceptance & Tests:** Anonymous visitors see curated popular shelves without auth errors.

#### PR #094 — Dynamic OG image routes for books and lists
- **Branch:** `feat/pr-094-og-images`
- **Scope:** Next.js `ImageResponse` OG routes.
- **Specification:**
  - Add `src/app/api/og/book/[workId]/route.tsx` rendering a 1200×630 Letterboxd-dark (`#14181C`) social card with book cover, serif title, author, average star rating badge (`#00E054`), and Bookmate wordmark.
  - Add `src/app/api/og/list/[slug]/route.tsx` rendering a 4-cover poster stack, list title, curator handle, and book count.
  - Wire `generateMetadata` on `/book/[workId]` and `/list/[slug]` to reference these OG image routes with safe fallbacks.
- **Atomic Commits:**
  1. `feat(api): add dynamic ImageResponse OG routes for books and lists`
  2. `feat(ui): wire dynamic OG image URLs into book and list metadata`
  3. `test: cover OG metadata URL generation and fallback handling`
- **Acceptance & Tests:** Valid `image/png` responses and graceful fallback when cover artwork is absent.

#### PR #095 — SEO: sitemap, robots, and structured data
- **Branch:** `feat/pr-095-seo`
- **Scope:** Metadata routes + JSON-LD helpers.
- **Specification:**
  - Add `src/app/sitemap.ts` generating dynamic URLs for core static routes, catalog books, public lists, and public member profiles (capped & fail-soft when Mongo is unconfigured).
  - Add `src/app/robots.ts` disallowing `/api/`, `/settings`, `/import`, and `/onboarding` while pointing to `sitemap.xml`.
  - Add schema.org JSON-LD (`ItemList` for `/list/[slug]`, `Person` for public `/[username]` profiles, `WebSite` search action on `/`).
- **Atomic Commits:**
  1. `feat(api): add dynamic sitemap.ts and robots.ts metadata routes`
  2. `feat(ui): add JSON-LD structured data helpers for lists, profiles, and site`
  3. `test: cover sitemap generation without DB and JSON-LD script safety`
- **Acceptance & Tests:** Script-safe JSON-LD serialization (`<` escaped) and valid robots directives.

#### PR #096 — Infinite scroll and pagination hooks
- **Branch:** `feat/pr-096-infinite-scroll`
- **Scope:** Reusable React hook + UI sentinel component.
- **Specification:**
  - Build `src/lib/hooks/useInfiniteCursor.ts` managing cursor state, deduplication by item id, abortable fetches, loading/error states, and `hasMore`.
  - Build `InfiniteScrollSentinel` using `IntersectionObserver` with an accessible `"Load more"` fallback button for keyboard/reduced-motion users.
  - Wire into home activity feed, `/books` browse pagination, and review comment loading.
- **Atomic Commits:**
  1. `feat(ui): add useInfiniteCursor hook and InfiniteScrollSentinel component`
  2. `test: cover cursor deduplication, abort handling, and end-of-feed state`
- **Acceptance & Tests:** Prevents duplicate page requests while a fetch is in flight.

#### PR #097 — Accessibility pass (focus, ARIA, keyboard)
- **Branch:** `feat/pr-097-a11y`
- **Scope:** Cross-app A11y audit & fixes.
- **Specification:**
  - Add skip-to-content link in root shell, landmark roles (`main`, `nav`, `aside`), and focus-visible rings (`#40BCF4` / `#00E054`) across interactive cards, modals, drawers, and tabs.
  - Audit `RatingStars`, `SpoilerShield`, `BookPosterCard` quick-actions, `CommandPalette`, and `NotificationDrawer` for `aria-label`, `aria-live`, `aria-expanded`, and Escape/Tab focus restoration.
- **Atomic Commits:**
  1. `feat(ui): add skip link, focus-visible styling, and landmark improvements`
  2. `fix(ui): improve ARIA labels and keyboard navigation on interactive widgets`
  3. `test: cover keyboard focus and ARIA attribute invariants`
- **Acceptance & Tests:** Zero `eslint-plugin-jsx-a11y` warnings under `npm run lint`.

#### PR #098 — Framer Motion micro-interaction polish (150ms)
- **Branch:** `feat/pr-098-motion-polish`
- **Scope:** Motion tokens + reduced-motion compliance.
- **Specification:**
  - Centralize snappy 150ms easing/spring presets in `src/lib/ui/motion.ts` and wrap app shell with `MotionConfig reducedMotion="user"`.
  - Apply subtle 150ms hover/press transitions to poster cards, rating star pops, heart toggles, tab indicators, and drawer/modal entrances without layout thrashing.
- **Atomic Commits:**
  1. `feat(ui): add centralized 150ms motion presets and reduced-motion MotionConfig`
  2. `feat(ui): polish card, tab, and modal transitions across main surfaces`
- **Acceptance & Tests:** Respects `prefers-reduced-motion: reduce`; no TypeScript or ESLint regressions.

#### PR #099 — Empty states, error boundaries, and toasts
- **Branch:** `feat/pr-099-error-states`
- **Scope:** Shared `EmptyState`, route `error.tsx` / `not-found.tsx`, and mutation toast wiring.
- **Specification:**
  - Build unified `EmptyState` component (`src/components/ui/EmptyState.tsx`) with icon slot, serif heading, concise guidance, and optional primary CTA; adopt consistently across empty feed, diary, lists, watchlist, and search results.
  - Add root and `(main)` `error.tsx` / `global-error.tsx` / `not-found.tsx` boundaries styled in Letterboxd dark tokens with retry actions.
  - Standardize success/error toast feedback across log, review, list, follow, and settings mutations.
  - Mark Phase 11 complete in `PROGRESS.md` and `CHANGELOG.md`.
- **Atomic Commits:**
  1. `feat(ui): add shared EmptyState component and route error/404 boundaries`
  2. `feat(ui): standardize mutation error and success toast notifications`
  3. `test: cover error boundary recovery and EmptyState rendering`
- **Acceptance & Tests:** Route errors never leak stack traces in client UI.

---

### Phase 12 — Testing, Performance & Release (#100–#105)

#### PR #100 — Unit tests for utils and validators (Vitest)
- **Branch:** `feat/pr-100-unit-tests`
- **Scope:** Comprehensive unit test coverage (`src/tests/unit/`).
- **Specification:**
  - Close any coverage gaps across `src/lib/validators/*` and `src/lib/utils/*` (dates, slugs, rating math, histogram math, text counters, cover resolvers, callback sanitizers, CSV escaping).
- **Atomic Commits:**
  1. `test: add comprehensive unit tests for shared validators and utilities`
- **Acceptance & Tests:** 100% pass rate on `npm test` with edge-case coverage documented.

#### PR #101 — Integration tests for services (BookAggregator, TasteMatch)
- **Branch:** `feat/pr-101-service-tests`
- **Scope:** Service-level integration tests (`src/tests/integration/`).
- **Specification:**
  - Add multi-step integration tests exercising `BookAggregator`, `SearchService`, `TasteMatchCalculator`, `RecommendationEngine`, `ImportRunner`, `StatsService`, and `ActivityFeed` end-to-end with injectable in-memory stores and fixture HTTP clients.
- **Atomic Commits:**
  1. `test: add cross-service integration tests for catalog, social, and import flows`
- **Acceptance & Tests:** Hermetic, zero live network dependencies, deterministic execution.

#### PR #102 — API route tests with mocked Mongo
- **Branch:** `feat/pr-102-api-tests`
- **Scope:** Route handler tests (`src/tests/api/`).
- **Specification:**
  - Test Next.js route handlers directly (`/api/books/*`, `/api/logs/*`, `/api/reviews/*`, `/api/lists/*`, `/api/watchlist/*`, `/api/members/*`, `/api/import`, `/api/settings/*`) with mocked session guards and in-memory/mocked Mongoose stores verifying status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`), envelopes, and headers.
- **Atomic Commits:**
  1. `test: add API route handler tests covering auth, validation, and error envelopes`
- **Acceptance & Tests:** Every API route has verified happy-path and auth/validation failure assertions.

#### PR #103 — Rate limiting, security headers, and env hardening
- **Branch:** `feat/pr-103-security`
- **Scope:** Security headers, env validation, rate-limit coverage.
- **Specification:**
  - Add CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` in `next.config.mjs` / middleware.
  - Add startup/runtime env schema (`src/lib/env.ts`) validating required secrets in production (`AUTH_SECRET`, `MONGODB_URI`, etc.) without breaking local/CI static builds.
  - Ensure write routes (logs, reviews, comments, lists, imports, avatar upload) enforce rate limits and input length bounds.
- **Atomic Commits:**
  1. `feat(api): add security headers, runtime env validator, and write-route rate limits`
  2. `test: cover env validation and security header configuration`
- **Acceptance & Tests:** `next build` and unit tests pass; no secrets logged on error paths.

#### PR #104 — Performance: caching, bundle, and image optimization
- **Branch:** `feat/pr-104-performance`
- **Scope:** Bundle & image optimization.
- **Specification:**
  - Audit client vs. server components, dynamically import heavy modal/chart/drag-drop bundles (`LogBookModal`, `ListBuilder`, charts, `ImportWizard`), configure `next/image` `sizes` on poster grids and backdrops, and tune ISR/cache headers on public catalog/list routes.
- **Atomic Commits:**
  1. `perf(ui): lazy-load heavy modals/charts and optimize next/image sizes`
  2. `perf(api): tune cache TTLs and static/dynamic rendering boundaries`
- **Acceptance & Tests:** `npm run build` succeeds cleanly with reduced first-load JS on core routes.

#### PR #105 — Final release hardening: CHANGELOG, docs, and build verification
- **Branch:** `feat/pr-105-release`
- **Scope:** Documentation, `.env.example` verification, final release prep.
- **Specification:**
  - Update `README.md` with setup, architecture overview, scripts (`dev`, `build`, `lint`, `typecheck`, `test`, `seed`), and deployment checklist.
  - Reconcile `PROGRESS.md` (all `#001`–`#105` marked complete) and promote `CHANGELOG.md` `[Unreleased]` to `[1.0.0]`.
  - Verify `npx tsc --noEmit && npm run lint && npm test && npm run build`.
- **Atomic Commits:**
  1. `docs: finalize README, deployment guide, and v1.0.0 CHANGELOG`
  2. `docs: mark all 105 roadmap PRs complete in PROGRESS.md`
- **Acceptance & Tests:** Full typecheck, lint, test, and production build green.

---

## Part II — Extended Roadmap PRs (#106–#126, 21 PRs)

### Phase 13 — Author, Series & Editorial Taxonomy (#106–#110)

#### PR #106 — Author directory & `/author/[id]` detail page
- **Branch:** `feat/pr-106-author-pages`
- **Specification:** Add Open Library author bio/photo normalization + `/author/[id]` page displaying author biography, bibliography poster grid sorted by member popularity/year, and user's read-progress count for that author.
- **Commits:** `feat(api): add author detail aggregator and bibliography query`, `feat(ui): add /author/[id] page with read progress`, `test: cover author bio normalization and sorting`.

#### PR #107 — Book series model, reading-order tracker, and `/series/[slug]`
- **Branch:** `feat/pr-107-series-pages`
- **Specification:** Add `Series` Mongoose model (`slug`, `title`, ordered `entries` with `volumeNumber`, `isMainEntry`), service, and `/series/[slug]` page showing reading order, completion bar from user's logs, and series badge links on `/book/[workId]`.
- **Commits:** `feat(db): add Series model and series progress service`, `feat(ui): add /series/[slug] page and book-detail series link`, `test: cover volume ordering and completion calculation`.

#### PR #108 — Tag directory & `/tag/[tag]` browse page
- **Branch:** `feat/pr-108-tag-browse`
- **Specification:** Activate `/tag/[tag]` links already emitted by `ReviewCard` (PR #045) with a tag aggregation service (matching logs, reviews, and lists), popular tags directory, and filtered feed/grid view.
- **Commits:** `feat(api): add tag aggregation service and GET /api/tags/[tag]`, `feat(ui): add /tag/[tag] browse page`, `test: cover tag normalization and aggregation`.

#### PR #109 — Curated reading lists & editorial collections seed
- **Branch:** `feat/pr-109-editorial-collections`
- **Specification:** Extend seed script (`scripts/seed.ts`) with idempotent curated Bookmate editorial lists (e.g., "Essential Sci-Fi", " Booker Winners", "Cozy Autumn Reads") and featured collection banners on `/lists`.
- **Commits:** `feat(db): add idempotent editorial collections to seed script`, `feat(ui): highlight featured collections on /lists`, `test: cover editorial list seed idempotency`.

#### PR #110 — Reading quotes & favorite passages model + card
- **Branch:** `feat/pr-110-quotes-highlights`
- **Specification:** Add `BookQuote` model (`userId`, `workId`, `quoteText`, `pageNumber`, `spoiler`, `likesCount`), CRUD API (`/api/books/[workId]/quotes`), quote tab on `/book/[workId]`, and serif pull-quote card component.
- **Commits:** `feat(db): add BookQuote model and quote service`, `feat(api): add book quotes CRUD endpoints`, `feat(ui): add BookQuoteCard and quotes panel on book detail`.

---

### Phase 14 — Community Clubs, Buddy Reads & Moderation (#111–#116)

#### PR #111 — Book club model, membership, and club directory (`/clubs`)
- **Branch:** `feat/pr-111-book-clubs`
- **Specification:** Add `BookClub` & `ClubMembership` models (slug, name, description, visibility, current pick, member roles), `/api/clubs` join/leave/create endpoints, and `/clubs` + `/club/[slug]` pages.
- **Commits:** `feat(db): add BookClub and ClubMembership models and service`, `feat(api): add clubs CRUD and membership routes`, `feat(ui): add /clubs directory and /club/[slug] landing page`.

#### PR #112 — Buddy read schedules & milestone discussions
- **Branch:** `feat/pr-112-buddy-reads`
- **Specification:** Add `BuddyRead` model (start/end dates, chapter/percentage checkpoints) and checkpoint-gated discussion threads (preventing accidental spoilers past a reader's current checkpoint) on `/club/[slug]`.
- **Commits:** `feat(api): add BuddyRead model, checkpoint service, and routes`, `feat(ui): add milestone discussion board with progress-gated spoilers`, `test: cover checkpoint gating and thread ordering`.

#### PR #113 — Content reporting & moderation queue API/UI
- **Branch:** `feat/pr-113-moderation-reports`
- **Specification:** Add `ContentReport` model (`reporterId`, `targetType`: review/comment/list/quote, `targetId`, `reason`, `status`), `POST /api/reports` rate-limited endpoint, report button in card overflow menus, and admin-only moderation queue route.
- **Commits:** `feat(db): add ContentReport model and moderation service`, `feat(api): add report submission and admin review endpoints`, `feat(ui): add ReportContentModal and admin moderation queue`.

#### PR #114 — Member mute/block controls wired into feeds & comments
- **Branch:** `feat/pr-114-mute-block`
- **Specification:** Add `UserBlock` / `UserMute` edges, `/api/members/[username]/block` and `/mute` routes, and filter blocked/muted actors out of activity feeds, comment threads, friends' ratings, and notifications (and remove follow edges on block).
- **Commits:** `feat(db): add UserBlock/UserMute service and feed/comment filters`, `feat(api): add block and mute toggle endpoints`, `feat(ui): add block/mute controls in profile menu and settings`.

#### PR #115 — Activity feed filtering (reviews-only, logs-only, lists-only)
- **Branch:** `feat/pr-115-feed-filters`
- **Specification:** Extend `activityFeed` service and `GET /api/feed` with event-type filters (`all`, `logs`, `reviews`, `lists`) and add Letterboxd-style filter pills to the home feed header.
- **Commits:** `feat(api): add event-type filtering to activity feed service and API`, `feat(ui): add feed filter tabs on home page`.

#### PR #116 — Notification preferences & mute-thread settings
- **Branch:** `feat/pr-116-notification-prefs`
- **Specification:** Add per-type notification preferences (`likes`, `comments`, `follows`, `clubUpdates`) and thread-mute records so members can silence noisy review threads; enforce preferences in notification minting service.
- **Commits:** `feat(api): add notification preferences and thread-mute checks`, `feat(ui): add notification preferences section to /settings`, `test: cover preference suppression during notification minting`.

---

### Phase 15 — Export, Portability, PWA & CI/CD (#117–#126)

#### PR #117 — Full account JSON/Markdown backup export
- **Branch:** `feat/pr-117-full-export`
- **Specification:** Add `GET /api/export/bundle` generating a portable JSON archive (or Markdown review pack) containing profile, Favorite 4, reading logs, reviews, lists, watchlist, and challenges, linked from `/settings`.
- **Commits:** `feat(api): add full account JSON/Markdown export service and route`, `feat(ui): add full backup download option in /settings`, `test: cover export schema completeness and secret stripping`.

#### PR #118 — Custom shelves & multi-tag batch organizer
- **Branch:** `feat/pr-118-custom-shelves`
- **Specification:** Add `CustomShelf` model (beyond Watchlist/Read, e.g. `Currently Reading`, `Did Not Finish`, `Owned Unread`) with quick-switcher pills in `LogBookModal`, book detail rail, and `/[username]/books?shelf=` filter.
- **Commits:** `feat(db): add CustomShelf model and shelf assignment service`, `feat(api): add custom shelves CRUD and item assignment routes`, `feat(ui): add shelf filter pills on library and book detail`.

#### PR #119 — ISBN barcode/quick-lookup entry in `+ LOG` modal
- **Branch:** `feat/pr-119-isbn-quick-log`
- **Specification:** Enhance `LogBookModal` and `CommandPalette` (`Cmd+K`) to detect 10/13-digit ISBNs immediately, resolving straight to edition/work via `lookupByIsbn` with one-click log prefill.
- **Commits:** `feat(api): add ISBN detection and fast-path resolver to search service`, `feat(ui): support direct ISBN entry in Cmd+K and LogBookModal`, `test: cover ISBN-10/13 normalization and check-digit detection`.

#### PR #120 — Reading progress tracker (currently-reading % / page checkpoints)
- **Branch:** `feat/pr-120-reading-progress`
- **Specification:** Add `ReadingProgress` model (`userId`, `workId`, `currentPage`, `totalPages`, `percent`, `updatedAt`) with quick-update slider/page input on book detail and a "Currently Reading" strip on the home page & profile.
- **Commits:** `feat(db): add ReadingProgress model and percentage calculation service`, `feat(api): add reading progress update endpoints`, `feat(ui): add Currently Reading strip and progress update popover`.

#### PR #121 — Saved catalog filters & custom browse presets
- **Branch:** `feat/pr-121-saved-filters`
- **Specification:** Allow signed-in members to save/name `/books` filter combinations (decade + genre + mood + min rating) via `SavedFilter` model/API and quick-apply them from the browse sidebar.
- **Commits:** `feat(api): add SavedFilter model and CRUD routes`, `feat(ui): add save/apply filter presets bar on /books`, `test: cover query-param serialization and preset validation`.

#### PR #122 — Dynamic profile & Year-in-Review shareable OG cards
- **Branch:** `feat/pr-122-stats-og-cards`
- **Specification:** Add `GET /api/og/stats/[username]` rendering a shareable Year-in-Review / All-Time stats 1200×630 PNG card (`books`, `pages`, `avgRating`, top 4 covers) and wire into `/[username]/stats` metadata + "Share Stats Card" copy button.
- **Commits:** `feat(api): add ImageResponse OG card route for member reading stats`, `feat(ui): wire stats OG metadata and share button on /[username]/stats`.

#### PR #123 — PWA manifest, offline shell, and installable mobile polish
- **Branch:** `feat/pr-123-pwa-offline`
- **Specification:** Add `src/app/manifest.ts` (Bookmate dark theme `#14181C`, icons, standalone display), offline fallback page, and mobile bottom-bar quick `+ LOG` ergonomics.
- **Commits:** `feat(ui): add web app manifest, icons metadata, and offline fallback view`, `feat(ui): add mobile sticky bottom action bar polish`.

#### PR #124 — Structured logging, `/api/health`, and observability hooks
- **Branch:** `feat/pr-124-observability`
- **Specification:** Add structured JSON logger (`src/lib/logger.ts`) redacting secrets/tokens, `GET /api/health` checking Mongo & cache readiness without exposing credentials, and request-id propagation in `handleApi`.
- **Commits:** `feat(api): add redacting structured logger and GET /api/health endpoint`, `test: cover log redaction and healthcheck degraded states`.

#### PR #125 — GitHub Actions CI workflow (typecheck, lint, test, build)
- **Branch:** `feat/pr-125-ci-pipeline`
- **Specification:** Add `.github/workflows/ci.yml` running `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` on PRs to `main` with dependency caching.
- **Commits:** `chore(ci): add GitHub Actions workflow for typecheck, lint, test, and build`.

#### PR #126 — Playwright end-to-end smoke suite & v1.1 release tag
- **Branch:** `feat/pr-126-e2e-release`
- **Specification:** Add Playwright config + critical-path smoke tests (browse catalog, book detail + histogram, auth redirect, log modal draft flow, lists & profile navigation), update `PROGRESS.md` and `CHANGELOG.md` (`[1.1.0]`), and tag release readiness.
- **Commits:** `test(e2e): add Playwright smoke suite for core user journeys`, `docs: update PROGRESS.md and CHANGELOG.md for v1.1.0`.
