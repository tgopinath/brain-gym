# Brain Gym

A playful brain-training web app: 9 training zones, 43 mini-games, 10 levels each, adaptive difficulty, a 5-game fit test, a personal coach, weekly reports, XP, coins, badges, daily challenges and friend challenges. Everything runs offline in the browser and is saved to LocalStorage.

## Features

* **43 games in 9 zones**: Memory (3), Focus (3), Pattern (4), Logic (5), Number (5), Spatial (5), Speed (5), Puzzle (7) and Word Wizard (6: Odd Word Out, Synonym Match, Opposites, Rhyme Time, Word Chain, Spelling Bee). Word games use a word list bundled in the app (`src/games/language/words.ts`), tiered for young kids, older kids and adults, so they work offline.
* **Adaptive difficulty** (`src/lib/adaptive.ts`, on by default, switch in Settings): each game keeps a rolling performance from its last 4 rounds. After a round the next one moves a level up (aced it, or two comfortable passes), down (two fails at that level, or well below the pass mark) or stays. The result screen says why and offers “Next round · Lv N”. Daily and challenge rounds are fixed.
* **Fit test** (`#/baseline`, `src/lib/baseline.ts`): five short games on first run (memory, focus, logic, speed, language) at a calibration level. It sets each skill’s starting level (1–4, never lowering one already open) and shows a skill profile. Skippable, retake from Progress. It is a game-performance snapshot, not an IQ or clinical test, and the app says so.
* **Personal coach** (`src/lib/coach.ts`, Home): a rule-based daily plan of 3 games for the 3 weakest skills (untrained skills count as weakest; the fit test fills gaps), at the adaptive start level, plus one short tip picked by simple rules. Same plan all day.
* **Weekly report** (`#/report`, `src/lib/report.ts`): time played per day (this week vs the week before), games, accuracy and active days with week-on-week changes, highlights and a 6-week trend chart per skill. Browse back through earlier weeks; share the week as an image.
* **Compare with friends**: a shareable score card (PNG drawn on a canvas, shared with the system share sheet or downloaded) and a “Challenge a friend” link that replays the same puzzle at the same level with your score to beat (`?seed=&vs=&by=`). Inside games.baniantreee.com the Baniantree account SDK also gets trophies for badges, XP as the best score, and a cloud save (progress and fit test, merged by max).
* **Leaderboards** (`#/ranks`, Progress → Leaderboards). **Everyone** (`src/lib/globalBoards.ts`, `src/components/GlobalBoards.tsx`): the shared Baniantree boards on games.baniantreee.com, no sign-up: `brain-xp` (XP today, this week, all time; cap 10,000,000), `brain-score` (best brain score 1–100) and `brain-reaction` (fastest Reaction Test tap, 100–5,000 ms, lower is better). Boards are defined in the games site's `src/data/boards.json` (data in Firestore `bt_scores`, rules in its BANIANTREE ACCOUNT block). Inside the games site scores post to the player's Baniantree account (only the profile linked to it); on this site to a guest for the browser, so local profiles on one browser share that guest's entries (best kept). Offline the tab shows the device's best. **Friends** (`src/lib/ranks.ts`, `src/lib/ranksCloud.ts`): opt-in per profile with a nickname, a 6-character friend code and an invite link (`#/ranks?add=CODE`), boards for XP this week, all-time XP and brain score among the people you added. Backend: Firestore `bg_players` / `bg_codes` with anonymous sign-in, code-split. It needs the `VITE_FIREBASE_CONFIG` build variable **and** the BRAIN GYM rules block deployed; neither is live yet, so the Friends tab says it isn't switched on.
* No ads. No claims of scientific backing.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm test         # logic self-test: registry, word lists, 18k generated word questions, adaptive levels, fit test, coach, report, challenge links
npm run lint
npm run test:rules   # Firestore rules for the BRAIN GYM block, in the emulator (port 8181, needs Java 21+)
```

### Friends leaderboard backend (not deployed by this repo; Everyone uses the shared Baniantree boards)

* `firestore.rules`: only the block between `BRAIN GYM (begin)` and `BRAIN GYM (end)` belongs to Brain Gym. The database is shared with other apps, so to deploy: fetch the live rules, replace only that block, deploy the merged file. Never deploy this file as it is.
* `firestore.indexes.json`: one composite index on `bg_players` (`weekKey` asc, `weekXp` desc) for the weekly board.
* Anonymous sign-in must be enabled in the project. Set `VITE_FIREBASE_CONFIG` (web app config JSON) in the Vercel project. `VITE_FIREBASE_EMULATOR=127.0.0.1` points a local build at the emulators (auth 9199, Firestore 8181).
* Scores come from each player's device: the rules check types, ranges, ownership, that total XP never goes down and that weekly XP only drops when the week changes, but a determined cheater could still post a fake in-range score.

## Architecture

```
src/
  types.ts                 Shared domain types (Profile, GameResult, ProgressState…)
  lib/
    storage.ts             StorageAdapter interface + LocalStorage impl (swap for a cloud backend)
    difficulty.ts          Level names, age-group presets, effective difficulty `d`, pass thresholds
    scoring.ts             Central scoring engine: raw outcome → score, stars, pass, XP, coins
    achievements.ts        Badge definitions + progress functions
    daily.ts               Date-seeded daily challenges, daily missions & weekly challenges
    stats.ts               Skill scores, brain score, totals for analytics
    adaptive.ts            Rolling per-game form → next round's level (up / down / same)
    baseline.ts            5-game fit test: calibration, starting levels, skill profile
    coach.ts               Rule-based daily plan (3 weakest skills) + tip
    report.ts              Weekly summaries and per-skill weekly trends
    share.ts               Canvas score cards, share sheet / download, challenge links
    ranks.ts               Leaderboard logic: weekly key, posted stats, ranking, friend codes, invite links
    ranksCloud.ts          Leaderboard backend (Firestore bg_players / bg_codes, anonymous auth), code-split
    baniantree.ts          Baniantree account SDK: trophies, best score, cloud save
    random.ts              Seeded RNG, shuffle/sample, anti-repeat helpers
    sound.ts               Synthesised sound effects + optional music (Web Audio, no files)
    router.ts              Tiny hash router
  store/AppContext.tsx     Profiles, settings, recordResult() (progression, unlocks, rewards)
  games/
    types.ts               GameDef / GameProps / GameApi – the contract every game implements
    registry.ts            Categories + all games
    shared/                QuizEngine (multiple-choice games), Shape SVGs, DraggableTile, hooks
    memory/ focus/ pattern/ logic/ number/ spatial/ speed/ puzzle/ language/   one file per game
    language/words.ts      Bundled offline word lists (groups, synonyms, antonyms, rhymes)
  screens/
    GameShell.tsx          Intro → countdown → play (timer, score, hints, pause) → results
    Home (coach plan), Games, Stats, Report, Baseline (fit test), Rewards, Profile, Settings, Welcome
tools/selftest.ts          Logic self-test run by `npm test`
tools/rules.test.mjs       Firestore rules test run by `npm run test:rules`
```

### Adding a game

1. Create `src/games/<category>/MyGame.tsx` exporting a `GameDef`.
2. Scale only with `diff.d` (1–12) and `diff.time`; use the `rng` prop for all puzzle randomness.
3. Report through `api.correct()`, `api.wrong()`, `api.progress()`, `api.finish()`; register hints with `api.onHint()`.
4. Add it to the category's `index.ts`.

### Difficulty & progression

* Effective difficulty `d = level + ageOffset + preferenceOffset` (clamped 1–12). Timers are multiplied by an age factor.
* A level is passed when the game is completed with accuracy ≥ the level's threshold (60% rising to 85%). Passing your highest level unlocks the next. Nothing is random.
* With adaptive difficulty on, the level of the next round follows the game's recent form (see Features); the fit test sets each skill's starting level.
* Daily challenges are seeded from the date and profile, so they survive refreshes and change at midnight.

### Note on scores

Brain/skill scores, the fit test and the weekly report are game-performance measures (accuracy weighted by level). They are not a validated cognitive assessment or an IQ test, and the games were not made with scientists; the app says so where scores appear.

## Phone apps (native looks)

The Android app (Capacitor shell, `~/Documents/android-wrappers/brain-gym`) and the iPhone app (`tgopinath/BrainGym-iOS`, SwiftUI WKWebView shell) load the live site. Inside them `src/lib/native.ts` switches on the shared Kolam kits loaded in `index.html`: Material Design 3 app bar and navigation bar in the Android app, Apple HIG navigation bar and tab bar in the iPhone app. In a browser nothing changes. Preview in a browser with `?app=android`, `?app=ios`, and `?app=web` to go back.
