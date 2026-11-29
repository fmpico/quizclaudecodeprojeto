# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

`prd.md` (PT-BR) is the approved MVP spec: a True/False quiz web app about Claude Code. Read it before any non-trivial work. The planned build order is in `prd.md` §11; follow it (setup → domain with TDD → question bank → UI → Supabase leaderboard → E2E → Vercel deploy).

## Stack

React 19 · Vite 8 · TypeScript 6 (strict, `noUncheckedIndexedAccess`) · Tailwind 4 (via `@tailwindcss/vite`; dark mode is class-based through `@custom-variant dark` in `src/index.css`) · React Router 7 · Zod 4 · Supabase (`@supabase/supabase-js`) · Vitest 5 + React Testing Library · Playwright · ESLint 9 + Prettier · Vercel (static `vite build`, SPA rewrite in `vercel.json`).

ESLint is pinned to v9 because `eslint-plugin-jsx-a11y` does not support v10 yet.

No Redux — quiz state lives in a `useReducer` state machine.

## Commands

- `npm run dev` — dev server
- `npm run build` — `tsc -b` type check + `vite build`
- `npm run test` — Vitest unit/component tests (`tests/unit/**`); single file: `npx vitest run tests/unit/scoring.test.ts`; by name: `npx vitest run -t "<name>"`
- `npm run test:e2e` — Playwright (`tests/e2e/`, Desktop Chrome + Pixel 7). It builds its own copy into `dist-e2e` and serves it on port **4174**, with `VITE_SUPABASE_URL` pointing to a **fake** Supabase (`tests/e2e/constants.ts`) that `mockSupabase()` in `tests/e2e/helpers.ts` intercepts with `page.route` (all other `*.supabase.co` traffic is aborted), so a real `.env` is never used. Tests control time with `page.clock` (`startGame` installs it; `playAll` advances 2 s per answer so the game passes the 5 s minimum). First run needs `npx playwright install chromium`.
- `npm run lint` / `npm run format` (Prettier; `.gitattributes` forces LF so `prettier --check .` stays clean on Windows)
- Lighthouse (not a dependency): `npm run build`, `npx vite preview --port 4175`, then `npx lighthouse http://localhost:4175/` (add `--preset=desktop` for desktop); set `CHROME_PATH` to Playwright's Chromium if Chrome isn't installed.

Acceptance criteria require `npm run test` and `npm run build` to pass, and Lighthouse ≥ 90 for Performance and Accessibility (last run: 100/100 on mobile and desktop).

The initial theme class is set by an inline script in `index.html` (reads `ccquiz:theme`) to avoid a flash; keep it in sync with `useTheme`. `vercel.json` sets security headers and its CSP allows that script **by sha256 hash** — any edit to the script (even whitespace) needs the hash in `vercel.json` updated; `tests/unit/sqlSync.test.ts` fails if they drift.

## Architecture

- `src/domain/` holds **pure, framework-free logic** and is the core to test first:
  - `scoring.ts` — correct answer: `base + round(base * 0.5 * timeLeft / 30)`; wrong/timeout: 0. Base: iniciante 10, intermediario 20, avancado 30; "misto" uses each question's own base.
  - `draw.ts` — Fisher-Yates shuffle, 10 distinct questions; "misto" = 4 iniciante / 3 intermediario / 3 avancado; 4–6 "true" answers per game; avoid questions from the last 2 games of the same level (from local history) when the bank allows.
  - `quizReducer.ts` — `idle → playing(i) → feedback(i) → playing(i+1) … → finished`. Actions: `START(level, nickname, questions)` (questions are drawn outside the reducer so it stays pure), `ANSWER(value, timeLeftMs)`, `TIMEOUT`, `NEXT`, `SUBMITTED(result)` (records the leaderboard submission once, so revisiting the result page can't resubmit), `RESTART`. Times are in ms.
  - `schema.ts` — Zod schema for `src/data/questions.json` (used by tests only; `tests/unit/questionBank.test.ts` validates the real bank).
  - `leaderboard.ts` — `validateSubmission` mirrors the `submit_score` SQL checks (incl. total time 5–300 s and `maxScoreForTime`, the score ceiling implied by the scoring formula for a given total time); `compareEntries` is the ranking order.
- Quiz state lives in `QuizProvider` (`src/state/`) above the routes so Quiz/Result/Review/Ranking share the game; `useStartGame()` draws questions (using local history) and navigates to `/quiz`. Routes are PT-BR: `/`, `/quiz`, `/resultado`, `/revisao`, `/ranking?nivel=…`. `Layout` wraps the route outlet in `ErrorBoundary` (keyed by pathname, so navigating clears the error) — it covers failed lazy-chunk loads after a redeploy.
- Timer (`useTimer`): deadline-based, 30s per question, paused during feedback, **keeps running when the tab is hidden** (anti-cheat; don't pause on `visibilitychange`). An answer given after the deadline but before the next tick counts as a timeout. `QuestionView` is keyed by question index so each question remounts and restarts the timer. Local history is written once per game by `QuizProvider` when the state reaches `finished`.
- `src/services/leaderboard.ts` — `LeaderboardService` interface (`submit`, `top`) with `SupabaseLeaderboard` and `LocalLeaderboard`. `createLeaderboardService()` picks Local when the Supabase env vars are missing; `@supabase/supabase-js` is dynamically imported so it stays out of the initial bundle. Tests inject a service via `LeaderboardContext.Provider`. The quiz must keep working if Supabase is down; only the leaderboard shows an error with retry.
- `src/services/storage.ts` — all `localStorage` keys prefixed `ccquiz:` (`nickname`, `theme` = light|dark|system, `history` = last 20 games).
- Supabase (`supabase/migrations/`): table `scores` with RLS, public SELECT, **no direct INSERT** — writes go only through `submit_score(...)` RPC (`security definer`) which validates per-level max score (iniciante 150, intermediario 300, avancado 450, misto 285), score vs. correct-count and score vs. total-time plausibility, rate limits (30 total per minute + 5 per nickname / 10 min), and nickname sanitization (NFC, same profanity lists as `src/domain/nickname.ts` via `nickname_is_blocked`). Reads via `get_leaderboard(level, limit)`. Ordering: score desc → total_time_ms asc → created_at asc. RPC error codes: `P0422` invalid submission, `P0429` rate limited (mapped in `SupabaseLeaderboard`). Keep `supabase/migrations/001_scores.sql` in sync with `src/domain/leaderboard.ts` and `src/domain/nickname.ts`; `tests/unit/sqlSync.test.ts` checks the profanity lists, time range and max scores. No per-IP limit or captcha on purpose (PRD: no personal data beyond the nickname). `supabase/tests/rpc_checks.sql` is a manual check to run in the Supabase SQL editor (wrapped in a rolled-back transaction).
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (document in `.env.example`).

## Question bank rules

`src/data/questions.json`: each item `{id, level, topic, statement, answer, explanation, docUrl}`; ids like `int-007`. A unit test must enforce: unique ids, ≥20 per level, `docUrl` on an official Anthropic domain, 40–60% true per level. Every fact and link must be verified against the current official Claude Code docs before adding — the seed examples in `prd.md` §7.3 are unverified. Statements must be objective with no wording tricks; explanations 2–4 sentences.

## Constraints

- UI text in **PT-BR**. Mobile-first (360px+), V/F buttons ≥48px touch target.
- WCAG 2.1 AA: full keyboard play (`V`/`F` or `←`/`→` to answer, `Enter` for next), visible focus, `aria-live` for feedback and timer (announce every 10s and in the last 5s), respect `prefers-reduced-motion`.
- Initial bundle < 200 KB gzip; Lighthouse ≥ 90 for Performance and Accessibility.
- Nickname: 3–20 chars, `[A-Za-z0-9 _-]` plus accents, trimmed, local profanity filter. No other personal data, no tracking cookies.
- Out of MVP scope (don't build unless asked): login, social sharing, i18n, admin panel, study mode, badges.
