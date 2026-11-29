# AGENTS.md – guide for developers and AI coding agents

## Project in one paragraph
English Cards is an offline-first PWA (React 18 + TypeScript + Vite) for a Slovak learner of English. All state lives in IndexedDB (Dexie). Scheduling uses FSRS via `ts-fsrs`. There is no backend, no account, no paid API. UI language is Slovak.

## Commands
```bash
npm run dev          # Vite dev server
npm run typecheck    # tsc -b (app + node configs, includes tests)
npm test             # Vitest unit/integration tests (jsdom + fake-indexeddb)
npm run build        # typecheck + production build + service worker (dist/)
npm run test:e2e     # Playwright, iPhone 13 viewport, runs against `vite preview` of dist/
npm run data:build   # rebuild src/data/vocab.json from data/generated/*.jsonl
```
Playwright: the project pins `@playwright/test` to the version matching the pre-installed browsers of the dev container. If browsers are missing locally run `npx playwright install chromium`.

## Layout
```
src/
  db/            Dexie schema (db.ts), types.ts (Card, CardState, ReviewLog, Settings…), seed.ts (built-in vocab loader)
  fsrs/          scheduler.ts – thin wrapper over ts-fsrs (grades, previews, mastered criterion, placement seeding)
  features/
    today/       dashboard
    review/      queue.ts (daily/practice queue), grade.ts (apply grade + logs + daily stats, typed-answer check),
                 Flashcard.tsx, GradeBar.tsx, SessionPage.tsx, LearnPage.tsx
    placement/   placement.ts (adaptive entry test) + PlacementPage.tsx
    vocab/       list + editor
    import/      importExport.ts (CSV/JSON/text import, full backup/restore) + ImportPage.tsx
    stats/       stats.ts + StatsPage.tsx
    settings/    SettingsPage, BackupPage, GuidePage
  store/         zustand settings store (persisted in Dexie `meta` table)
  lib/           tts.ts (Web Speech API), date.ts
  data/vocab.json  generated – do not edit by hand (see DATA_SOURCES.md)
data/            raw sources, seed list, generated JSONL chunks, agent prompt
scripts/         data pipeline (select-seed, make-chunks, validate-chunk, build-vocab, make-icons)
e2e/             Playwright specs
```

## Conventions
- Keep all persistence behind `src/db` and the feature service files; UI components must not touch Dexie directly except via `useLiveQuery` for read-only lists.
- Learning state is per card **and** per direction (`states.id = cardId|dir`). Never collapse the two.
- Built-in cards (`source: 'builtin'`) are refreshed from `vocab.json` when `BUILTIN_VERSION` changes, except cards with `userEdited: true`.
- Slovak UI strings live inline in components (no i18n layer yet). Use proper diacritics; never Czech forms.
- Design rules: one card per screen, tap targets ≥ 56 px, no modal dialogs except native `confirm` for destructive actions, honour `data-animations="off"`.
- Any new feature needs: a unit test for logic in `src/**/*.test.ts`, and if it has UI, an e2e assertion in `e2e/app.spec.ts`.
- After each stage: `npm test && npm run build && npm run test:e2e`, update PROGRESS.md / TEST_REPORT.md, commit.

## Data pipeline (vocabulary)
See DATA_SOURCES.md. Word chunks are generated from `data/seed/AGENT_PROMPT.md`; every chunk must pass `node scripts/validate-chunk.mjs NN` before `npm run data:build`. The build merges duplicate senses and keeps distinct senses (e.g. *bridge*).

## Things deliberately not done
- No cloud sync (architecture allows adding a sync adapter that replays `logs` + `states`; see ARCHITECTURE.md).
- No AI chat; no paid TTS. Pronunciation relies on device voices.
