# CHANGELOG — Bookmate

All notable changes to Bookmate are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/); versioning follows the 105-PR roadmap.

## [Unreleased]

## [1.1.0] - 2026-12-24

- **PR #106** — Author directory & `/author/[slug]` page: `authorService` bibliography grouping, reader completion tracking, and `/author/[slug]` SSR page.

- **PR #107** — Book series reading-order tracker: `seriesService` (`SERIES_CATALOG`, `getSeriesProgress`) and `/series/[slug]` progress page.

- **PR #108** — Tag directory & `/tag/[tag]` browse page: `tagService`, `GET /api/tags/[tag]`, and `/tag/[tag]` SSR page activating `ReviewCard` tag links.

- **PR #109** — Curated editorial collections: `editorialCollections` catalog groupings (`Essential Science Fiction`, `Timeless Classics`, `Page-Turning Mysteries & Thrillers`) and `EditorialCollectionsBanner`.

- **PR #110** — Reading quotes & favorite passages: `BookQuote` Mongoose model, `quoteService`, `GET/POST /api/books/[workId]/quotes`, and `BookQuoteCard` component.

- **PR #111** — Book clubs & directory: `BookClub` model, `clubService` (slug de-collision, membership toggles), `GET/POST /api/clubs`, and `/clubs` directory page.

- **PR #112** — Buddy read schedules & milestone discussions: `buddyReadService` checkpoint gating and `BuddyReadBoard` spoiler-protected discussion UI.

- **PR #113** — Moderation & content reporting: `ContentReport` model, `reportService` duplicate-report guard and status transitions, `POST /api/reports`, and `ReportContentModal`.

- **PR #114** — User mute & block controls: `blockMuteService` (`UserRelation` persistence, self-action guard, `filterBlockedAuthors`) and `POST/DELETE /api/members/[username]/mute`.

- **PR #115** — Activity feed filters: `FeedFilterType` and `filterActivityEvents` in `feedService`, plus `FeedFilterTabs` UI component.

- **PR #116** — Notification preferences: `notificationPrefsService` per-type toggles and `shouldEmitNotification` guard, plus `GET/PATCH /api/settings/notifications`.

- **PR #117** — Full reading archive export: `bundleExport` JSON/Markdown archive generator stripping sensitive credentials and `GET /api/export/bundle`.

- **PR #118** — Custom bookshelves: `CustomShelf` Mongoose model, `customShelfService` with slug de-collision and book membership, plus `GET/POST /api/shelves`.

- **PR #119** — Health check, structured logging & CI: redacting JSON `logger`, `GET /api/health` readiness endpoint, and `.github/workflows/ci.yml` pipeline.

## [1.0.0] - 2026-12-18

### Added

#### Phase 1 — Foundation & Design System (#001–#010)
- **PR #001** — Next.js 14 scaffold with strict TypeScript (`noUncheckedIndexedAccess`), Tailwind CSS, and ESLint.
- **PR #002** — Letterboxd design tokens (`#14181C`, `#1F262E`, `#2C3440`, `#00E054`, `#FF8000`, `#40BCF4`) as CSS custom properties, Tailwind theme mapping, and typed `themeColors` constants.
- **PR #003** — Newsreader (serif display) + Inter (sans UI) font system with `micro-label`, `display`, `tabular`, and `prose-body` typography utilities.
- **PR #004** — Modal and Drawer primitives with Framer Motion, focus trapping, Escape/backdrop dismissal, and body scroll lock.
- **PR #005** — Tabs (WAI-ARIA pattern with arrow-key navigation), Tooltip, and Toast provider with `useToast` hook.
- **PR #006** — Button, Input/TextArea, Avatar, Badge, and Skeleton primitives.
- **PR #007** — MongoDB/Mongoose connection singleton with global cache and graceful no-env degradation.
- **PR #008** — Shared Zod validators (workId, slug, half-star rating, tags, ISO date, username, pagination) and API response envelope helpers (`ok`, `created`, `fail`, `ApiError`, `handleApi`).
- **PR #009** — App shell: sticky Navbar with signature `+ LOG` trigger, Logo, and Footer.
- **PR #010** — Cmd+K search command palette with `useKeyboardShortcut` hook.

#### Vitest (infrastructure, outside the 105-PR roadmap)
- Vitest test runner with `@vitejs/plugin-react`, `@/` path alias, and `"test": "vitest run"` script.
- Baseline sanity suite in `src/tests/health.test.ts`.

#### Phase 2 — Authentication & Onboarding (#011–#019)
- **PR #011** — NextAuth v5 core configuration with JWT sessions (30-day max age), edge-safe config for middleware, type-augmented session/JWT identity (`id`, `username`), pure enrichment helpers with unit tests, and `/api/auth/[...nextauth]` route handler.
- **PR #012** — Credentials provider with bcrypt (cost 12) password hashing, auth-core `User` Mongoose model, timing-safe `authenticateCredentials`/`createUserWithPassword` service with injectable store, and 17 unit tests covering hashing, verification, and enumeration resistance.
- **PR #013** — Google and GitHub OAuth providers with `slugifyHandle` username derivation, an env-conditional provider registry that hides unconfigured buttons, and tests for slug edge cases and provider composition.
- **PR #014** — Full `User` Mongoose model: profile, taste (genres + 4 pinned books), privacy switches, aggregated counters, computed virtuals (`profileUrl`, `initials`, `isOnboarded`), normalisation/clamping middleware hooks, compound + partial indexes, and a `toPublicUser` projection that strips every secret.
- **PR #015** — `POST /api/auth/register` with shared auth form validators (reserved usernames, 8–128 char passwords), a conflict-aware `registerMember` service that maps duplicate identities to field-scoped 409s, and 19 tests covering schema rules and collision handling.
- **PR #016** — `(auth)` route group with centred Letterboxd shell, `AuthCard`, login page backed by `loginSchema`, credentials sign-in with NextAuth error copy, OAuth buttons driven by an env-conditional provider registry, and `safeCallbackUrl` open-redirect protection.
- **PR #017** — Register page that validates with `registerSchema`, creates the account through a typed browser API client, signs the member in, and hands them to `/onboarding`; plus shared `ApiErrorCode`/status table and 10 client tests.
- **PR #018** — Onboarding wizard with debounced username availability, a 36-genre vocabulary, and a curated starter shelf of 23 books with verified Open Library work ids; `POST /api/onboarding` completes the profile in one write, `handleApi` now rethrows Next's control-flow errors, and the auth shell sizes per page.
- **PR #019** — Edge middleware built from the JWT-only config, route decisions extracted into one pure module (with a test that reads `src/middleware.ts` and fails if the literal matcher drifts), `requireSession`/`requireApiUser` guards, a typed `useSessionUser` hook behind a mounted `SessionProvider`, and a navbar account menu with sign-out.
- **PR #020** — Open Library adapter with an injectable `fetch`, a four-value failure taxonomy (`not-found`/`invalid-response`/`http`/`network`), defensive normalizers for works, editions, and paginated edition pages, and 26 tests — including a live-API verification pass (work, editions cursor, edition detail) before the suite was locked back to hermetic fixtures.

#### Phase 3 — Book Data Layer & External APIs (#020–#029)
- **PR #021** — Google Books adapter (`src/lib/books/googlebooks/`) mirroring the Open Library client contract: volume fetch, text search, and ISBN lookup with injectable `fetch`, optional `GOOGLE_BOOKS_API_KEY`, a five-value failure taxonomy (`not-found`/`invalid-response`/`http`/`rate-limited`/`network`), HTML-stripping description normalizers, and 15 hermetic tests.
- **PR #022** — Book aggregator (`src/lib/books/aggregator.ts`) merging Open Library canonical identity with Google enrichment: `getBook` scans editions for ISBNs, enriches by ISBN (Google failures degrade gracefully), resolves OL author names when Google has none, and `searchBooks` merges cross-source hits by normalized title + author. Adds `searchWorks`/`getAuthor` to the Open Library client with normalized search hits.
- **PR #023** — Cover resolver with source priority (Google thumbnail → Open Library by ISBN → by cover id), Google thumbnail normalization (https + zoom), OL ISBN cover URLs, `next/image` hosts for Google Books images, and deterministic typographic fallback covers (`FallbackCover`) with FNV-hashed Letterboxd-token palettes and hard-splitting title wrap.
- **PR #024** — Cache layer for external book-API responses: bounded in-memory LRU with per-entry TTL, defensive cloning, and hit/miss/eviction stats; Upstash Redis over the REST command endpoint (no SDK) selected by env; a fail-open `withCache` read-through helper; and stable detail/editions/search cache keys.
- **PR #025** — Fixed-window rate limiter (`InMemoryRateLimiter`) behind a store-agnostic interface, with proxy-aware caller-key derivation (user id → forwarded IP), an `assertWithinLimit` helper raising the standard 429 envelope, `X-RateLimit-*`/`Retry-After` header generation, and shared search (30/min) and books-API (120/min) limiters.
- **PR #026** — `Book` and `Edition` Mongoose models mirroring the unified aggregator shapes: unique Open Library ids, a member-stats subdocument (ratings count, average, 10-bucket histogram padded on validate, clamping hooks), de-duplicating list normalization, text/genre/year/top-rated/ISBN indexes, `bookUrl`/`primaryCoverId`/`isEbook` virtuals, and `toPublicBook`/`toPublicEdition` projections with upsert-data converters for the seed and API layers.
- **PR #027** — Book search service running the full pipeline (query normalization with a 2-char minimum gate → cached aggregator page → stable relevance ranking → genre/year filtering), a promise-coalescing `DebouncedExecutor` for keystroke bursts, an abortable `useBookSearch` client hook, `getJson` on the browser API client, and `categories` on unified search hits for genre filtering.
- **PR #028** — Books API routes: `GET /api/books/search` (Zod query validation incl. inverted-year rejection, 30/min limiter), `GET /api/books/[workId]` and `.../editions` (cached aggregator reads, `Cache-Control`, 120/min limiter). Upstream failures map through `toApiError` (404/429/500), and `ApiError` now carries response headers so `Retry-After` survives the envelope.
- **PR #029** — Database seed script (`npm run seed`, via `tsx`): the curated 23-book starter catalog built from verified starter-shelf records plus editorial years/genres, upserted by `workId` through an injectable store so re-runs refresh metadata without touching member stats; clean exit-1 failure when `MONGODB_URI` is unset.

#### Phase 4 — Book Catalog & Detail UI (#030–#039)
- **PR #030** — `BookPosterCard`: 2:3 cover with hairline ring and emerald hover/focus ring, typographic `FallbackCover` when no artwork resolves, optional tabular average-rating score, author/year metadata line, badge slot, and a quick-action overlay bar (Mark Read ✓ green, Like ♥ orange, Watchlist + blue, More) wired to an optional handler.
- **PR #031** — `RatingStars` with ten half-star radio controls (hover/focus preview in emerald, keyboardAccessible), a display-only mode, and shared rating math in `src/lib/utils/rating.ts` (clamp, half-star rounding, per-star fills, compact `★★★★½` strings, average formatting, step validation).
- **PR #032** — `RatingHistogram`: ten vertical bars (0.5★–5.0★) with emerald fills, an orange peak bucket, per-bar tooltips, large tabular weighted average (stored average preferred, histogram-derived otherwise), compact counts, and a no-ratings empty state; backed by pure histogram math in `src/lib/utils/ratingHistogram.ts`.
- **PR #033** — Book detail page (`/book/[workId]`) with a Letterboxd backdrop hero (blurred cover fading into `#14181C`, poster, serif title, byline, meta, average stars, first-sentence pull quote, genre chips into browse filters), an About + Details rail (publishers, pages, ISBNs, languages, subjects, external links), and a ratings panel fed by a fail-soft Mongo stats provider; upstream 404s map to `notFound()`.
- **PR #034** — `EditionSelector` for the book page: newest-first ordering (hardcover → paperback → ebook within a year, undated last), cover thumbnails with typographic fallback, format/year/publisher/pages/ISBN meta lines, emerald selected ring with check, controlled-or-uncontrolled selection, and a "Showing N of M editions" footer; the detail service fetches the first editions page alongside the book record (failures degrade to the empty state).
- **PR #035** — `FriendsRatings` panel: social summary (average, count, ten-bucket histogram from friend ratings), viewer's own rating chip, member rows with avatars, stars, and serif review snippets, "+N more" capping, and an honest empty state. Wired into the book page through a `FriendsRatingsProvider` seam (empty until the follow graph lands; failures degrade to empty).
- **PR #036** — Browse catalog page (`/books`) with URL-driven filters — free text, genre (shared vocabulary), decade (derived from the catalog), mood (new `MOODS` vocabulary matched by genre/subject), minimum rating, and sorting — backed by a browse service with a Mongo store that falls back to the curated seed set when unconfigured or empty; results render as a `BookPosterCard` grid with an honest empty state.
- **PR #037** — Quick-action overlay, wired: `BookPosterCard` now reflects watched/liked/watchlist state (`aria-pressed`, active glyphs, emerald/orange/blue corner chips), and `BookPosterCardInteractive` owns the toggles with pure state transitions (`applyQuickAction`), defensive localStorage persistence per work id, and an `onActionChange` seam for the upcoming log/watchlist backends. Browse cards use the interactive variant.
- **PR #038** — Skeleton shimmer states matching real layouts: `PosterGridSkeleton` (browse columns), `BookDetailSkeleton` (hero + about/ratings columns), `HistogramSkeleton` (ten bars), and `FriendsRatingsSkeleton`, all `aria-busy` status regions built on the `Skeleton`/`SkeletonPoster` primitives; wired as `loading.tsx` boundaries for `/books` and `/book/[workId]` so navigation never flashes blank.
- **PR #039** — Book page OG/social metadata: `generateMetadata` now emits Open Graph `book` cards (real cover share image, authors, canonical URL from site env) and Twitter cards, plus an inline schema.org `Book` JSON-LD block with aggregate rating when member ratings exist (script-safe serialization). Also fixes Google thumbnail normalization leaking `?zoom=1` onto non-Google cover URLs.

- **PR #040** — \ReadingLog\ model and log service: diary entry with book snapshot, half-star rating validation, UTC-noon read dates, same-day duplicate guard (409), owner-checked update/delete, monthly grouping helpers, and injectable in-memory/Mongoose stores.

- **PR #041** — LogBookModal: Letterboxd log dialog (poster rail, read date, re-read, half-star RatingStars, heart, review + spoiler flag, comma tags) over pure draft helpers (create/validate/payload) with unit tests.

- **PR #042** — Log API routes: POST/GET /api/logs and PATCH/DELETE /api/logs/[id] with requireApiUser guards, Zod validation, 60/min rate limiting, 409 duplicate mapping, year/month/workId filtering and cursor pagination.

- **PR #043** — Review model and service: one review per ReadingLog (409), book-snapshot + rating inheritance, wordCount/reading-time helpers, owner-checked edit/delete, counter adjustment, and bidirectional log linking via ReadingLogStore.attachReview.

- **PR #044** — ReviewEditor with spoiler flag, live word/reading-time/character counters, and pure draft validation; extracts client-safe text helpers (countWords, readingTimeMinutes, charProgress, truncateAtWord) into lib/utils/text shared by the Review model.

- **PR #045** — ReviewCard and SpoilerShield: blurred spoiler treatment with teaser + Reveal button and aria-hidden hidden text, serif paragraph rendering, author/stars/heart byline, tag chips to /tag/[tag], like/comment counters, and compact rail mode.

- **PR #046** — Comment thread on reviews: Comment model (one nesting level), comment service with thread building/orphan promotion, counter sync on the parent review, CommentThread/CommentComposer UI, and GET/POST /api/reviews/[id]/comments routes.

- **PR #047** — Likes on reviews and activity events: polymorphic Like model (unique member/target), ActivityEvent append-only model + recording service, toggle implementation moving denormalised counters (floored at 0) for reviews/comments, recipient routing for notifications, and POST /api/reviews/[id]/like.

- **PR #048** — DiaryTable with monthly/yearly grouping: year sections with distinct-book/entry counts, month subheads, poster rows with stars/heart/re-read badge/review link/tags, diary summary strip (entries, years, best year), and date/grouping helpers built on groupLogsByMonth.

- **PR #049** — Profile diary page (/[username]/diary) with chronological DiaryTable, profile sub-navigation, ?year= filtering and year pills, username validation with honest 404s (empty diary when no database), and a diary data service with year-param/link helpers.

- **PR #050** — List model with ordered entries: ReadingList schema (unique slug, visibility, entry snapshots with notes, clone lineage, counters), list service (slug de-collision, owner-gated CRUD, duplicate-entry 409, full-permutation reorder, private-list hiding, completion %), list validators, and slugifyTitle.

- **PR #051** — ListCard and poster-stack previews: 2x2-ish four-cover collage with typographic/dashed fallbacks, ranked/count badges, serif title, owner line, entry + like counts, and collage/meta-line helpers.

- **PR #052** — Lists browse page (/lists): popular/recent/title/most-cloned sorting, curated picks rail (likes>=5, >=3 books), poster-stack card grid, sort tabs, and an honest empty state; backed by a lists browse service with pure sort/parse helpers.

- **PR #053** — List detail page (/list/[slug]) with grid view: editorial header with owner byline/meta/completion progress bar, ranked poster grid, owner Edit link, grid/annotated view tabs, private-list 404s, and a detail data service (rank labels, completion copy, viewer completion from reading logs).


- **PR #054** — Annotated editorial list view: numbered rows with poster rail and pull-quote entry notes, annotation coverage stat, owner/visitor missing-note placeholders, wired into the list detail ?view=annotated tab.

- **PR #055** — ListBuilder with drag-and-drop reordering: HTML5 drag rows with drop indicator, keyboard up/down alternatives, inline debounced notes, remove actions, and pure move/permutation helpers; plus the lists API (CRUD, entries append/remove/note, full-permutation reorder) the builder persists through.

- **PR #056** — CloneListModal and list cloning: clone service (deep copy with notes, source lineage, clones counter, de-collided slugs, private-source rules), clone/retitle/visibility modal with validation, CloneListButton wired to POST /api/lists/[slug]/clone from the list detail page.

- **PR #057** — User lists page (/[username]/lists) with Created/Liked tabs (private lists owner-only), toggleListLike in the like service, patch/put/delete JSON client helpers, ListEditorClient (metadata form, add-by-search with Google-only handling, builder callbacks), and /list/new + /list/[slug]/edit builder pages. **Phase 6 complete.**

- **PR #058** — Follow model, FollowButton, and follow API: directed Follow edges with unique pair guard and self-follow rejection, toggle service emitting user-followed activity events with live counts, optimistic FollowButton with rollback, and POST /api/members/[username]/follow.

- **PR #059** — Activity feed model and aggregation service: feed merges own + followed actors' ActivityEvents newest-first with ISO cursor pagination over the #047 event spine, in-memory/Mongo listByActors support, and opt-in book-logged/review-created/comment-created emission from the log/review/comment services (wired in the logs and comments routes).

- **PR #060** — ActivityFeedItem components: actor/avatar rows with type-specific verb phrases, Letterboxd-accent glyphs (green check, orange heart, blue follow), subject links resolved by type, relative timestamps, self-as-You rendering, and ActivityFeedList with an honest empty state.

- **PR #061** — Home feed page with personalized timeline: signed-in members see followed members' activity, anonymous visitors see the global stream, cursor-based Load more via ?cursor= (tuple cursor helpers), Bookmate hero without placeholder stats, and honest empty states; replaces the placeholder home page.

- **PR #062** — Popular This Week carousel and activity ticker: popularity ranking service (ratings volume weighted by average, seed fallback), ranked snap-scrolling poster rail with position badges and rating counts, latest-activity ticker strip, both wired into the home page.

- **PR #063** — Notification model and NotificationDrawer: inbox schema with unread partial index, notification service minting from activity events (likes/comments/follows wired through their services and routes), owner-checked mark-read/mark-all API at /api/notifications, and a slide-in drawer with unread badge/highlighting.

- **PR #064** — TasteMatchCalculator service: pure comparison blending rating agreement (mean absolute difference) with Pearson correlation over common books, minimum-overlap gating (null score, never fake precision), tier labels from Different shelves to Kindred spirits, shared-likes counting, genre Jaccard overlap, and a store-backed calculator over reading logs.

- **PR #065** — Members page with featured reviewers leaderboard: member summaries joining users, review aggregates, and follow counts; pure ranking by likes/reviews/followers/books-read with metric tabs; featured reviewers rail (review authors only); /members page with FollowButtons for signed-in viewers and an honest empty state.

- **PR #066** — Network page (followers, following, compatibility): /[username]/network with tabbed follower/following lists, FollowButtons for the viewer, and the viewer's TasteMatch against the profile owner computed from both diaries; backed by a network data service with honest 404/empty handling.

- **PR #067** — TasteMatchBadge and social proof components: tier-colored compatibility pill (emerald/blue/muted, honest not-enough-overlap state, no fake percentages), badge label/detail helpers, mutual-follower computation and Followed-by prose; badge wired into the network page compatibility header. **Phase 7 complete.**

- **PR #068** — Profile page with stats bar and backdrop: /[username] with blurred-cover hero (favorite/recent cover), avatar/bio/genre chips, live-derived stats bar (books/ratings/reviews/lists/followers + average given), recent logs rail, recent activity column, follow button for viewers, and a profile data service computing stats from logs/reviews/follows/lists instead of stored counters.

- **PR #069** — Four Favorites pinned grid: four-slot poster quartet with OL cover resolution, dashed empty slots (owner pin prompts to settings, quiet for visitors), completion counter, and normalize/pad helpers; wired into the profile page under the header.

- **PR #070** — Profile books library page with sort/filter: /[username]/books collapsing diary logs to one row per work (latest rating, best rating, read counts) with recent/title/rating/year sorting, minimum-rating filter tabs, text search filtering, and a library data service.

- **PR #071** — Profile reviews page: /[username]/reviews rendering ReviewCards (spoiler-shielded) with recent/most-liked sorting, honoring the showReviews privacy switch (owner always sees their own), backed by a profile-reviews data service.

- **PR #072** — Watchlist (Want-to-Read) shelf: `WatchlistItem` Mongoose model and store, Zod validators, `GET/POST/DELETE /api/watchlist` and `POST /api/watchlist/toggle`, and `/[username]/watchlist` sortable/searchable shelf with owner remove actions and privacy gating.

- **PR #073** — Profile settings and Favorite 4 picker: `GET/PATCH /api/settings/profile`, Zod profile settings validator, `settingsService` with Favorite 4 slot normalization/reordering, and `/settings` UI with bio, genre chips, and live book-search Favorite 4 picker.

- **PR #074** — Privacy settings and CSV export: `PATCH /api/settings/privacy`, RFC-4180 `csvExport` serializer with formula-injection neutralization, `GET /api/export/csv` attachment endpoint, and `PrivacyExportPanel` in `/settings`.

- **PR #075** — Avatar upload and profile media handling: magic-byte image validation (`JPEG`/`PNG`/`WebP`, 2 MB cap), `POST/DELETE /api/settings/avatar`, and `AvatarUploader` wired into `/settings`. **Phase 8 complete.**

#### Phase 9 — Stats & Analytics (#076–#083)
- **PR #076** — Reading statistics service (`statsService`): pure reducers for histograms, medians, monthly/daily activity, decade/genre/author breakdowns, year filtering, and `showStats` privacy enforcement. **Phase 9 started.**

- **PR #077** — `ReadingHeatmap` component: Sunday–Saturday UTC calendar matrix utilities (`buildHeatmapGrid`, `computeReadingStreaks`), accessible gridcells, and emerald intensity scale.

- **PR #078** — `GenreBreakdownChart` component: proportional genre/tag distribution bars with `rollupGenres` tail-bucket aggregation and average rating annotations.

- **PR #079** — `DecadeBarChart` and `PageCountChart` components: publication-decade vertical histogram (with orange peak highlight), monthly reading pace sparkbars, and `bucketPageLengths` helper.

- **PR #080** — `YearInReviewCard` component: editorial summary card with headline counters, top tag, first/latest reads, and highest-rated poster spotlight.

- **PR #081** — Profile stats page (`/[username]/stats`): composes `YearInReviewCard`, `ReadingHeatmap`, `GenreBreakdownChart`, `DecadeBarChart`, and `PageCountChart` with All-Time/year filtering, privacy gate, and `loading.tsx` skeleton.

- **PR #082** — Ratings distribution and author stats widgets: `PersonalRatingStats` (histogram + median + tendency label) and `TopAuthorsWidget` wired into `/[username]/stats`.

- **PR #083** — Stats API route and caching: `GET /api/members/[username]/stats?year=` with `withCache` (5 min TTL), rate limiting, 400/403/404 handling, and `Cache-Control` headers. **Phase 9 complete.**

#### Phase 10 — Import & Challenges (#084–#091)
- **PR #084** — `CsvDropzone` upload component: drag-and-drop and keyboard CSV picker with 5 MB limit, MIME/extension validation, and row-count preview. **Phase 10 started.**

- **PR #085** — CSV parser service and `ColumnMapper`: RFC-4180 `parseCsv` (BOM, quoted commas/newlines, escaped quotes), `autoMapCsvColumns`, and interactive `ColumnMapper` preview table.

- **PR #086** — Goodreads CSV import mapping: shared `NormalizedImportRow` types and `mapGoodreadsRows` handling Excel-wrapped ISBNs, `YYYY/MM/DD` dates, zero-ratings, shelves, tags, and re-reads.

- **PR #087** — StoryGraph CSV import mapping: `mapStoryGraphRows` and `roundStoryGraphRating` converting quarter-star ratings, `Contains Spoilers` flags, moods/tags, and `ISBN/UID` fields.

- **PR #088** — Import wizard UI with progress tracker: `detectImportSource`, `mapCustomCsvRows`, `ImportProgressTracker`, multi-step `ImportWizard`, and protected `/import` route.

- **PR #089** — Import API route with dry-run and commit: Zod import schema, batch `runLibraryImport` deduplicating against logs/watchlist and attaching reviews, and `POST /api/import`.

- **PR #090** — Reading challenges model and goals page: `ReadingChallenge` Mongoose model and store, calendar pacing calculator (`computeChallengeProgress`), `GET/POST /api/challenges`, and protected `/challenges` page.

- **PR #091** — Bingo challenge builder and progress tracking: `BingoBoard` model, row/column/diagonal/blackout detector (`detectBingoLines`), `GET/PATCH /api/challenges/bingo`, and interactive `BingoBoardClient` on `/challenges`. **Phase 10 complete.**

#### Phase 11 — Discovery, SEO & Polish (#092–#099)
- **PR #092** — `RecommendationEngine` service: genre/author/decade affinity weighting, peer signal blending, read/watchlist exclusion, cold-start fallback, and `buildBecauseYouReadShelves`. **Phase 11 started.**

- **PR #093** — Personalized "Because you read" shelves: `GET /api/recommendations` and `RecommendationShelf` / `BecauseYouReadShelves` mounted on `/`.

- **PR #094** — Dynamic OG image routes: `ImageResponse` PNG routes `/api/og/book/[workId]` and `/api/og/list/[slug]`, `ogUrls` helpers, and list detail OG/Twitter metadata wiring.

- **PR #095** — SEO metadata & structured data: `src/app/sitemap.ts`, `src/app/robots.ts`, and script-safe schema.org JSON-LD helpers (`websiteJsonLd`, `personJsonLd`, `listJsonLd`).

- **PR #096** — Infinite scroll and pagination hooks: `useInfiniteCursor` (single-flight, abortable, id-deduplicating cursor pager) and `InfiniteScrollSentinel` with `IntersectionObserver` + button fallback.

- **PR #097** — Accessibility pass: `SkipLink` skip-to-content control wired into root layout (`#main-content`) and global keyboard `:focus-visible` outline rings in `globals.css`.

- **PR #098** — Framer Motion micro-interaction polish: centralized 150ms motion tokens (`src/lib/ui/motion.ts`) and `MotionConfig reducedMotion="user"` mounted in `AppProviders`.

- **PR #099** — Empty states and error boundaries: shared `EmptyState` component, root `error.tsx` (stack-safe recovery UI), and `not-found.tsx`. **Phase 11 complete.**

#### Phase 12 — Testing, Performance & Release (#100–#105)
- **PR #100** — Unit tests for utils and validators: added `src/tests/unit/validators-and-utils.test.ts` covering Zod common primitives, error formatting, word counting, reading time, and truncation. **Phase 12 started.**

- **PR #101** — Service integration tests: added `src/tests/integration/services-flow.test.ts` testing full CSV import → diary/stats/challenges/recommendations and `TasteMatchCalculator` compatibility flows.

- **PR #102** — API route tests: added `src/tests/api/route-envelopes.test.ts` verifying 401 auth guards, malformed JSON 400s, and Zod validation envelopes across protected write endpoints.

- **PR #103** — Security & env hardening: added HTTP security headers in `next.config.mjs`, `SECURITY_HEADERS` / CSP definitions, `validateServerEnv`, and `redactSecret` helpers.

- **PR #104** — Performance optimization: standardized `CACHE_CONTROL_PRESETS` (`httpCache.ts`) and enabled AVIF/WebP image formats, 1-hour `minimumCacheTTL`, and `poweredByHeader: false` in `next.config.mjs`.

- **PR #105** — Release v1.0.0: finalized `README.md`, promoted `CHANGELOG.md` to `1.0.0`, marked all 105 core roadmap PRs complete in `PROGRESS.md`, and verified production build. **Phase 12 complete.**

[Unreleased]: https://github.com/bhanu4125/bookmate-Letterboxd-/compare/main...HEAD
