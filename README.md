# Bookmate — Letterboxd for Books

A dark-mode social book cataloging, diary logging, reviews, lists, and reading analytics web application built with Next.js 14 App Router, TypeScript, Tailwind CSS, Framer Motion, MongoDB/Mongoose, and NextAuth v5.

## Features

- **Design System & Navigation:** Letterboxd dark palette (`#14181C`, `#1F262E`, `#00E054`, `#FF8000`, `#40BCF4`), `Newsreader` + `Inter` typography, `+ LOG` trigger, `Cmd+K` command palette, and accessible skip-link / focus-visible support.
- **Auth & Onboarding:** Credentials (bcrypt) + Google/GitHub OAuth via NextAuth v5 JWT sessions, onboarding wizard with 36 genres and starter shelf.
- **Dual-Source Book Catalog:** Open Library + Google Books aggregator, cover resolver with typographic `FallbackCover`, LRU / Upstash Redis cache, fixed-window rate limiter, and 23-book seed catalog.
- **Logging, Reviews & Lists:** Half-star `RatingStars`, 10-bucket `RatingHistogram`, `LogBookModal`, spoiler-shielded reviews, threaded comments, likes, monthly diary table, drag-and-drop `ListBuilder`, and list cloning.
- **Social, Profiles & Analytics:** Follow graph, activity feed, notifications, `TasteMatchCalculator`, Four Favorites, Watchlist shelf, Profile Settings + avatar upload + CSV export, `ReadingHeatmap`, genre/decade/pace charts, and `YearInReviewCard`.
- **Import & Challenges:** RFC-4180 CSV parser, Goodreads/StoryGraph/custom mappers, `/import` dry-run/commit wizard, annual reading challenges, and 5×5 Reading Bingo.

## Scripts

```bash
npm run dev        # Start local Next.js dev server
npm run build      # Production Next.js build
npm run start      # Start production server
npm run lint       # Run ESLint (next lint)
npm run typecheck  # Run TypeScript check (tsc --noEmit)
npm test           # Run Vitest unit & integration suite
npm run seed       # Seed starter catalog into MongoDB
```

## Environment Variables

Configure `.env.local` for full database, auth, and external API functionality (the app degrades gracefully to seed/in-memory mode when optional integrations are unset):

- `MONGODB_URI` — MongoDB connection string
- `AUTH_SECRET` — NextAuth v5 signing secret (32+ chars in production)
- `AUTH_URL` / `NEXT_PUBLIC_SITE_URL` — Canonical app URL
- `GOOGLE_BOOKS_API_KEY` — Optional Google Books API key
- `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` — Optional Google OAuth
- `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` — Optional GitHub OAuth
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Optional Upstash Redis cache
