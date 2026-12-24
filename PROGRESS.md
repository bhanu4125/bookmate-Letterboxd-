# PROGRESS.md — Bookmate (Letterboxd for Books)

> Resumable execution tracker for the 105-PR build plan defined in `SPEC.md.txt`.
> Read this file plus `AGENTS.md.txt` before starting any task.

## Workflow Rules (from AGENTS.md)

- One branch per PR: `feat/pr-XXX-<slug>`, branched from `main`.
- 1–3 atomic Conventional Commits per PR.
- `npx tsc --noEmit` and `npm run lint` must pass before every merge.
- Merge with `git merge --no-ff feat/pr-XXX-<slug>`, then delete the feature branch.
- Update this file after each completed PR; update `CHANGELOG.md` at the end of each phase.
- Never commit feature work directly to `main`.

## Phase Overview

| Phase | PRs | Name | Status |
| --- | --- | --- | --- |
| 1 | #001–#010 | Foundation & Design System | ✅ Complete |
| 2 | #011–#019 | Authentication & Onboarding | ✅ Complete |
| 3 | #020–#029 | Book Data Layer & External APIs | ✅ Complete |
| 4 | #030–#039 | Book Catalog & Detail UI | ✅ Complete |
| 5 | #040–#049 | Logging, Reviews & Diary | ✅ Complete |
| 6 | #050–#057 | Lists | ✅ Complete |
| 7 | #058–#067 | Social Graph & Activity | ✅ Complete |
| 8 | #068–#075 | Profiles & Settings | ✅ Complete |
| 9 | #076–#083 | Stats & Analytics | ✅ Complete |
| 10 | #084–#091 | Import & Challenges | ✅ Complete |
| 11 | #092–#099 | Discovery, SEO & Polish | ✅ Complete |
| 12 | #100–#105 | Testing, Performance & Release | ✅ Complete |

---

## Phase 1 — Foundation & Design System (#001–#010)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #001 | Next.js scaffold with strict TypeScript, Tailwind, and ESLint | `feat/pr-001-nextjs-scaffold` | ✅ Done |
| #002 | Letterboxd design tokens and Tailwind theme | `feat/pr-002-design-tokens` | ✅ Done |
| #003 | Typography system with Newsreader and Inter fonts | `feat/pr-003-typography` | ✅ Done |
| #004 | Modal and Drawer UI primitives with Framer Motion | `feat/pr-004-modal-drawer` | ✅ Done |
| #005 | Tabs, Tooltip, and Toast UI primitives | `feat/pr-005-tabs-tooltip-toast` | ✅ Done |
| #006 | Button, Input, Avatar, Badge, and Skeleton primitives | `feat/pr-006-button-input-skeleton` | ✅ Done |
| #007 | MongoDB connection singleton and Mongoose setup | `feat/pr-007-db-connection` | ✅ Done |
| #008 | Zod validators and API response conventions | `feat/pr-008-validators-api` | ✅ Done |
| #009 | App shell with Navbar (+LOG) and Footer | `feat/pr-009-navbar-footer` | ✅ Done |
| #010 | Command palette (Cmd+K) search shell | `feat/pr-010-command-palette` | ✅ Done |

## Phase 2 — Authentication & Onboarding (#011–#019)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #011 | NextAuth v5 core configuration with JWT sessions | `feat/pr-011-nextauth-core` | ✅ Done |
| #012 | Credentials provider with bcrypt password hashing | `feat/pr-012-credentials-provider` | ✅ Done |
| #013 | Google and GitHub OAuth providers | `feat/pr-013-oauth-providers` | ✅ Done |
| #014 | User Mongoose model with strict schema and indexes | `feat/pr-014-user-model` | ✅ Done |
| #015 | Registration API route with Zod validation | `feat/pr-015-register-api` | ✅ Done |
| #016 | Login page UI (Letterboxd auth layout) | `feat/pr-016-login-page` | ✅ Done |
| #017 | Register page UI | `feat/pr-017-register-page` | ✅ Done |
| #018 | Onboarding wizard (username, favorites, genres) | `feat/pr-018-onboarding` | ✅ Done |
| #019 | Auth middleware, route protection, and session hooks | `feat/pr-019-auth-middleware` | ✅ Done |

## Phase 3 — Book Data Layer & External APIs (#020–#029)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #020 | Open Library API adapter (works, editions, covers) | `feat/pr-020-open-library-adapter` | ✅ Done |
| #021 | Google Books API adapter | `feat/pr-021-google-books-adapter` | ✅ Done |
| #022 | Book aggregator with metadata normalization | `feat/pr-022-book-aggregator` | ✅ Done |
| #023 | Cover URL resolver and fallback cover generator | `feat/pr-023-cover-resolver` | ✅ Done |
| #024 | Redis/in-memory cache layer for external API responses | `feat/pr-024-cache-layer` | ✅ Done |
| #025 | Rate limiter for external API and search endpoints | `feat/pr-025-rate-limiter` | ✅ Done |
| #026 | Book and Edition Mongoose models | `feat/pr-026-book-models` | ✅ Done |
| #027 | Book search service with debounced query pipeline | `feat/pr-027-search-service` | ✅ Done |
| #028 | Books API routes (search, work detail, editions) | `feat/pr-028-books-api` | ✅ Done |
| #029 | Database seed script with curated starter catalog | `feat/pr-029-seed-script` | ✅ Done |

## Phase 4 — Book Catalog & Detail UI (#030–#039)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #030 | BookPosterCard with 2:3 cover and hover overlay | `feat/pr-030-book-poster-card` | ✅ Done |
| #031 | RatingStars component with half-star interaction | `feat/pr-031-rating-stars` | ✅ Done |
| #032 | RatingHistogram bar chart (10 bars + weighted average) | `feat/pr-032-rating-histogram` | ✅ Done |
| #033 | Book detail page layout with backdrop hero | `feat/pr-033-book-detail-page` | ✅ Done |
| #034 | EditionSelector component | `feat/pr-034-edition-selector` | ✅ Done |
| #035 | FriendsRatings and member ratings summary | `feat/pr-035-friends-ratings` | ✅ Done |
| #036 | Browse catalog page with decade, genre, mood, rating filters | `feat/pr-036-browse-page` | ✅ Done |
| #037 | Book card quick-action overlay (Mark Read, Like, TBR, More) | `feat/pr-037-quick-actions` | ✅ Done |
| #038 | Skeleton shimmer states for book surfaces | `feat/pr-038-book-skeletons` | ✅ Done |
| #039 | Book page OG/social metadata | `feat/pr-039-book-metadata` | ✅ Done |

## Phase 5 — Logging, Reviews & Diary (#040–#049)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #040 | ReadingLog Mongoose model and log service | `feat/pr-040-reading-log-model` | ✅ Done |
| #041 | LogBookModal (date, re-read, half-stars, heart, tags, spoiler) | `feat/pr-041-log-modal` | ✅ Done |
| #042 | Log API route with validation and duplicate handling | `feat/pr-042-log-api` | ✅ Done |
| #043 | Review model and review service (create/edit/delete) | `feat/pr-043-review-service` | ✅ Done |
| #044 | Review editor with spoiler shield | `feat/pr-044-review-editor` | ✅ Done |
| #045 | ReviewCard and SpoilerShield components | `feat/pr-045-review-card` | ✅ Done |
| #046 | Comment thread on reviews | `feat/pr-046-comment-thread` | ✅ Done |
| #047 | Likes on reviews and activity events | `feat/pr-047-review-likes` | ✅ Done |
| #048 | Diary table with monthly/yearly grouping | `feat/pr-048-diary-table` | ✅ Done |
| #049 | Profile diary page with chronological navigation | `feat/pr-049-diary-page` | ✅ Done |

## Phase 6 — Lists (#050–#057)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #050 | List Mongoose model with ordered entries | `feat/pr-050-list-model` | ✅ Done |
| #051 | ListCard and poster-stack previews | `feat/pr-051-list-card` | ✅ Done |
| #052 | Lists browse page (popular & curated) | `feat/pr-052-lists-page` | ✅ Done |
| #053 | List detail page with grid view | `feat/pr-053-list-detail` | ✅ Done |
| #054 | Annotated editorial list view | `feat/pr-054-annotated-view` | ✅ Done |
| #055 | ListBuilder with drag-and-drop reordering | `feat/pr-055-list-builder` | ✅ Done |
| #056 | CloneListModal and list cloning | `feat/pr-056-clone-list` | ✅ Done |
| #057 | User lists page (created & liked) | `feat/pr-057-user-lists` | ✅ Done |

## Phase 7 — Social Graph & Activity (#058–#067)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #058 | Follow model, FollowButton, and follow API | `feat/pr-058-follow-system` | ✅ Done |
| #059 | Activity feed model and aggregation service | `feat/pr-059-activity-feed` | ✅ Done |
| #060 | ActivityFeedItem components | `feat/pr-060-activity-item` | ✅ Done |
| #061 | Home feed page with personalized timeline | `feat/pr-061-home-feed` | ✅ Done |
| #062 | Popular This Week carousel and activity ticker | `feat/pr-062-popular-carousel` | ✅ Done |
| #063 | Notification model and NotificationDrawer | `feat/pr-063-notifications` | ✅ Done |
| #064 | TasteMatchCalculator service | `feat/pr-064-taste-match` | ✅ Done |
| #065 | Members page with featured reviewers leaderboard | `feat/pr-065-members-page` | ✅ Done |
| #066 | Network page (followers, following, compatibility) | `feat/pr-066-network-page` | ✅ Done |
| #067 | TasteMatchBadge and social proof components | `feat/pr-067-taste-badge` | ✅ Done |

## Phase 8 — Profiles & Settings (#068–#075)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #068 | Profile page with stats bar and backdrop | `feat/pr-068-profile-page` | ✅ Done |
| #069 | Four Favorites pinned grid | `feat/pr-069-four-favorites` | ✅ Done |
| #070 | Profile books library page with sort/filter | `feat/pr-070-library-page` | ✅ Done |
| #071 | Profile reviews page | `feat/pr-071-profile-reviews` | ✅ Done |
| #072 | Watchlist (Want-to-Read) shelf | `feat/pr-072-watchlist` | ✅ Done |
| #073 | Settings page: profile editing and Favorite 4 picker | `feat/pr-073-settings` | ✅ Done |
| #074 | Privacy settings and CSV export | `feat/pr-074-privacy-export` | ✅ Done |
| #075 | Avatar upload and profile media handling | `feat/pr-075-avatar-upload` | ✅ Done |

## Phase 9 — Stats & Analytics (#076–#083)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #076 | Reading statistics service (aggregations) | `feat/pr-076-stats-service` | ✅ Done |
| #077 | ReadingHeatmap component (calendar heatmap) | `feat/pr-077-heatmap` | ✅ Done |
| #078 | GenreBreakdownChart component | `feat/pr-078-genre-chart` | ✅ Done |
| #079 | DecadeBarChart and page-count charts | `feat/pr-079-decade-chart` | ✅ Done |
| #080 | YearInReviewCard component | `feat/pr-080-year-in-review` | ✅ Done |
| #081 | Stats page: All-Time Reading Analytics | `feat/pr-081-stats-page` | ✅ Done |
| #082 | Ratings distribution and author stats widgets | `feat/pr-082-author-stats` | ✅ Done |
| #083 | Stats API routes and caching | `feat/pr-083-stats-api` | ✅ Done |

## Phase 10 — Import & Challenges (#084–#091)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #084 | CsvDropzone upload component | `feat/pr-084-csv-dropzone` | ✅ Done |
| #085 | CSV parser service and ColumnMapper | `feat/pr-085-csv-parser` | ✅ Done |
| #086 | Goodreads CSV import mapping | `feat/pr-086-goodreads-import` | ✅ Done |
| #087 | StoryGraph CSV import mapping | `feat/pr-087-storygraph-import` | ✅ Done |
| #088 | Import wizard UI with progress tracker | `feat/pr-088-import-wizard` | ✅ Done |
| #089 | Import API route with dry-run and commit | `feat/pr-089-import-api` | ✅ Done |
| #090 | Reading challenges model and goals page | `feat/pr-090-challenges` | ✅ Done |
| #091 | Bingo challenge builder and progress tracking | `feat/pr-091-bingo` | ✅ Done |

## Phase 11 — Discovery, SEO & Polish (#092–#099)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #092 | RecommendationEngine service | `feat/pr-092-recommendations` | ✅ Done |
| #093 | Personalized "Because you read" shelves | `feat/pr-093-because-you-read` | ✅ Done |
| #094 | Dynamic OG image routes for books and lists | `feat/pr-094-og-images` | ✅ Done |
| #095 | SEO: sitemap, robots, and structured data | `feat/pr-095-seo` | ✅ Done |
| #096 | Infinite scroll and pagination hooks | `feat/pr-096-infinite-scroll` | ✅ Done |
| #097 | Accessibility pass (focus, ARIA, keyboard) | `feat/pr-097-a11y` | ✅ Done |
| #098 | Framer Motion micro-interaction polish (150ms) | `feat/pr-098-motion-polish` | ✅ Done |
| #099 | Empty states, error boundaries, and toasts | `feat/pr-099-error-states` | ✅ Done |

## Phase 12 — Testing, Performance & Release (#100–#105)

| PR | Title | Branch | Status |
| --- | --- | --- | --- |
| #100 | Unit tests for utils and validators (Vitest) | `feat/pr-100-unit-tests` | ✅ Done |
| #101 | Integration tests for services (BookAggregator, TasteMatch) | `feat/pr-101-service-tests` | ✅ Done |
| #102 | API route tests with mocked Mongo | `feat/pr-102-api-tests` | ✅ Done |
| #103 | Rate limiting, security headers, and env hardening | `feat/pr-103-security` | ✅ Done |
| #104 | Performance: caching, bundle, and image optimization | `feat/pr-104-performance` | ✅ Done |
| #105 | Final release hardening: CHANGELOG, docs, and build verification | `feat/pr-105-release` | ✅ Done |

---

## Completion Log

| Date | Event |
| --- | --- |
| 2026-12-14 | `PROGRESS.md` created with the full 105-PR roadmap and committed to `main`. |
| 2026-12-14 | PR #001 merged: Next.js scaffold with strict TypeScript, Tailwind, ESLint. |
| 2026-12-14 | PR #002 merged: Letterboxd design tokens and Tailwind theme mapping. |
| 2026-12-14 | PR #003 merged: typography system with Newsreader and Inter fonts. |
| 2026-12-14 | PR #004 merged: Modal and Drawer primitives (Framer Motion, focus trap, scroll lock). |
| 2026-12-14 | PR #005 merged: Tabs, Tooltip, and Toast primitives. |
| 2026-12-14 | PR #006 merged: Button, Input, Avatar, Badge, and Skeleton primitives. |
| 2026-12-14 | PR #007 merged: MongoDB connection singleton with global cache. |
| 2026-12-14 | PR #008 merged: Zod validators and API response envelope helpers. |
| 2026-12-14 | PR #009 merged: app shell with Navbar (+LOG trigger) and Footer. |
| 2026-12-14 | PR #010 merged: Cmd+K search command palette. **Phase 1 complete.** |
| 2026-12-14 | Infrastructure merge: Vitest test runner (`npm test` → `vitest run`) with baseline `src/tests/health.test.ts`. Outside the 105-PR roadmap. |
| 2026-12-14 | PR #011 merged: NextAuth v5 core config, JWT session enrichment, auth route handler. **Phase 2 started.** |
| 2026-12-14 | PR #012 merged: credentials provider, bcrypt password utilities, timing-safe auth service. |
| 2026-12-14 | PR #013 merged: Google/GitHub OAuth providers with env-conditional registry. |
| 2026-12-14 | PR #014 merged: full User model with profile/stats/privacy subdocs, virtuals, hooks, and compound indexes. |
| 2026-12-14 | PR #015 merged: registration API with reserved-username rules and field-scoped 409 conflicts. |
| 2026-12-14 | PR #016 merged: Letterboxd auth layout and login page with credentials + OAuth buttons. |
| 2026-12-14 | PR #017 merged: register page, browser API client, and auto sign-in into onboarding. |
| 2026-12-14 | PR #018 merged: three-step onboarding wizard (handle, genres, favourite books) with live username availability. |
| 2026-12-14 | PR #019 merged: edge middleware, pure route rules, server guards, session hooks, and navbar account menu. |
| 2026-12-14 | PR #020 merged: Open Library adapter (works, editions, covers) with injectable fetch and typed failures. |
| 2026-12-14 | PR #021 merged: Google Books adapter with volume search, ISBN lookup, HTML stripping, and typed failures. |
| 2026-12-14 | PR #022 merged: book aggregator merging Open Library identity with Google enrichment, plus OL work search and author lookup. |
| 2026-12-14 | PR #023 merged: cover resolver (Google → ISBN → cover-id priority) and deterministic typographic fallback covers. |
| 2026-12-14 | PR #024 merged: cache layer with in-memory LRU/TTL and Upstash Redis REST stores behind a fail-open read-through helper. |
| 2026-12-14 | PR #025 merged: fixed-window rate limiter with caller-key derivation, 429 envelope helper, and shared search/books limiters. |
| 2026-12-14 | PR #026 merged: Book and Edition Mongoose models mirroring the unified shapes, with stats subdocs, normalization hooks, catalog indexes, and public projections. |
| 2026-12-14 | PR #027 merged: book search service (normalize → cache → rank → filter), promise-coalescing debounce executor, client search hook, and `getJson`. |
| 2026-12-14 | PR #028 merged: books API routes (search, work detail, editions) with Zod query validation, caching, rate limits, and upstream error mapping. |
| 2026-12-14 | PR #029 merged: database seed script with the curated 23-book starter catalog (idempotent upserts preserving member stats). **Phase 3 complete.** |
| 2026-12-14 | PR #030 merged: BookPosterCard with 2:3 cover, fallback artwork, emerald hover ring, and quick-action overlay. |
| 2026-12-14 | PR #031 merged: interactive half-star RatingStars with rating math utilities (clamp, round, fills, star strings). |
| 2026-12-14 | PR #032 merged: RatingHistogram with ten bars, orange peak bucket, weighted average, and empty state. |
| 2026-12-14 | PR #033 merged: book detail page with blurred backdrop hero, cached aggregator fetch, member-stats panel, and details rail. |
| 2026-12-14 | PR #034 merged: EditionSelector (newest-first ordering, controlled/uncontrolled selection) wired into the book page. |
| 2026-12-14 | PR #035 merged: FriendsRatings panel with social summary math, wired into the book page behind a provider seam. |
| 2026-12-14 | PR #036 merged: browse catalog page with decade/genre/mood/rating/text filters over Mongo-or-seed catalog data. |
| 2026-12-14 | PR #037 merged: wired quick-action overlay (watched/liked/watchlist state, corner chips, local persistence) on browse cards. |
| 2026-12-14 | PR #038 merged: skeleton shimmer states for poster grid, book detail, histogram, and friends ratings, wired as route loading boundaries. |
| 2026-12-14 | PR #039 merged: book OG/social metadata and schema.org JSON-LD for every book page. **Phase 4 complete.** |
| 2026-12-18 | PR #040 merged: ReadingLog model + log service (diary duplicate rule, monthly grouping, in-memory/Mongo stores). **Phase 5 started.** |
| 2026-12-18 | PR #041 merged: LogBookModal with pure draft helpers and spoiler-aware payload building. |
| 2026-12-18 | PR #042 merged: Log API (POST/GET/PATCH/DELETE) with auth, validation, rate limits, and 409 duplicate handling. |
| 2026-12-18 | PR #043 merged: Review model + service with one-review-per-log, ownership checks, and log linking. |
| 2026-12-18 | PR #044 merged: Review editor with spoiler toggle, live counters, and shared text helpers. |
| 2026-12-18 | PR #045 merged: ReviewCard + SpoilerShield with blur-reveal, teasers, tags, and counters. |
| 2026-12-18 | PR #046 merged: Comment model, threaded service + UI, and comments API. |
| 2026-12-18 | PR #047 merged: Polymorphic likes, activity-event recording, and review like toggle API. |
| 2026-12-18 | PR #048 merged: DiaryTable with year/month grouping and diary summary stats. |
| 2026-12-18 | PR #049 merged: Profile diary page with year navigation. **Phase 5 complete.** |
| 2026-12-18 | PR #050 merged: ReadingList model + list service with ordered entries and slug de-collision. |
| 2026-12-18 | PR #051 merged: ListCard with four-cover collage previews and meta helpers. |
| 2026-12-18 | PR #052 merged: Lists browse page with sorting and curated picks. |
| 2026-12-18 | PR #053 merged: List detail page with ranked grid, completion bar, and detail service. |
| 2026-12-18 | PR #054 merged: AnnotatedListView editorial rows with pull-quote notes, coverage stats, wired into list detail ?view=annotated. |
| 2026-12-18 | PR #055 merged: ListBuilder drag-and-drop + keyboard reorder and lists API. |
| 2026-12-18 | PR #056 merged: CloneListModal, clone service, and clone API wired into list detail. |
| 2026-12-18 | PR #058 merged: Follow model/service, optimistic FollowButton, and follow toggle API. |
| 2026-12-18 | PR #072 merged: Watchlist model, API (`/api/watchlist`, `/api/watchlist/toggle`), and `/[username]/watchlist` shelf. |
| 2026-12-18 | PR #073 merged: Settings page (`/settings`), Favorite 4 picker, and `GET/PATCH /api/settings/profile`. |
| 2026-12-18 | PR #074 merged: Privacy switches (`PATCH /api/settings/privacy`) and RFC-4180 CSV diary export (`GET /api/export/csv`). |
| 2026-12-18 | PR #075 merged: Avatar magic-byte media validation, `/api/settings/avatar` upload/clear, and `AvatarUploader`. **Phase 8 complete.** |
| 2026-12-18 | PR #076 merged: Reading statistics aggregation service (`statsService`) with pure reducers and `showStats` privacy gating. **Phase 9 started.** |
| 2026-12-18 | PR #077 merged: `ReadingHeatmap` calendar matrix, streak calculation, and component tests. |
| 2026-12-18 | PR #078 merged: `GenreBreakdownChart` with percentage rollup and empty state. |
| 2026-12-18 | PR #079 merged: `DecadeBarChart` and `PageCountChart` analytics widgets. |
| 2026-12-18 | PR #080 merged: `YearInReviewCard` editorial reading summary component. |
| 2026-12-18 | PR #081 merged: `/[username]/stats` analytics page, year-filter links, and loading skeleton. |
| 2026-12-18 | PR #082 merged: `PersonalRatingStats` and `TopAuthorsWidget` wired into `/[username]/stats`. |
| 2026-12-18 | PR #083 merged: Cached `GET /api/members/[username]/stats` endpoint with privacy gating. **Phase 9 complete.** |
| 2026-12-18 | PR #084 merged: `CsvDropzone` upload component with file/size validation. **Phase 10 started.** |
| 2026-12-18 | PR #085 merged: RFC-4180 `csvParser` service, header auto-mapping, and `ColumnMapper` UI. |
| 2026-12-18 | PR #086 merged: Goodreads CSV import mapper with Excel ISBN unwrapping and shelf routing. |
| 2026-12-18 | PR #087 merged: StoryGraph CSV import mapper with quarter-star rounding and spoiler flags. |
| 2026-12-18 | PR #088 merged: `ImportWizard`, `ImportProgressTracker`, custom CSV mapper, and `/import` page. |
| 2026-12-18 | PR #089 merged: Batch `importRunner` service and `POST /api/import` with dry-run & idempotent commit. |
| 2026-12-18 | PR #090 merged: `ReadingChallenge` model, pacing service, `/api/challenges`, and `/challenges` page. |
| 2026-12-18 | PR #091 merged: `BingoBoard` model, line/blackout detector, `/api/challenges/bingo`, and `BingoBoardClient`. **Phase 10 complete.** |
| 2026-12-18 | PR #092 merged: `RecommendationEngine` affinity + peer scoring and `BecauseYouRead` shelf builder. **Phase 11 started.** |
| 2026-12-18 | PR #093 merged: `GET /api/recommendations` and `BecauseYouReadShelves` wired into home page. |
| 2026-12-18 | PR #094 merged: Dynamic `ImageResponse` OG card routes for `/api/og/book/[workId]` and `/api/og/list/[slug]`. |
| 2026-12-18 | PR #095 merged: `sitemap.ts`, `robots.ts`, and script-safe JSON-LD structured data helpers. |
| 2026-12-18 | PR #096 merged: `useInfiniteCursor` hook and `InfiniteScrollSentinel` component. |
| 2026-12-18 | PR #097 merged: `SkipLink`, `#main-content` target, and global `:focus-visible` outlines. |
| 2026-12-18 | PR #098 merged: Centralized 150ms motion presets and `MotionConfig reducedMotion="user"`. |
| 2026-12-18 | PR #099 merged: Shared `EmptyState`, root `error.tsx`, and `not-found.tsx` boundaries. **Phase 11 complete.** |
| 2026-12-18 | PR #100 merged: Expanded Vitest unit test coverage for common validators and text utilities. **Phase 12 started.** |
| 2026-12-18 | PR #101 merged: End-to-end cross-service integration tests (Import → Stats → Challenges → Recs → TasteMatch). |
| 2026-12-18 | PR #102 merged: API route envelope, 401 auth guard, and malformed payload tests. |
| 2026-12-18 | PR #103 merged: Security headers in `next.config.mjs`, runtime env validator, and secret redaction. |
| 2026-12-18 | PR #104 merged: HTTP cache presets (`httpCache`) and AVIF/WebP `next/image` configuration. |
| 2026-12-18 | PR #105 merged: Finalized `README.md`, `CHANGELOG.md` (`1.0.0`), and production build verification. **All 105 roadmap PRs complete.** |
