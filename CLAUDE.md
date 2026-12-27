# Where to Watch - Mobile Application

## Project Overview

A React Native (Expo) mobile application that shows where Superliga volleyball matches (men's and women's), Brasileirão Série A football matches, NFL and NBA games and Formula 1 sessions are broadcast, with day matches and standings. There is no login and no backend: the app downloads a static JSON on first run and keeps everything on the device in SQLite.

## Tech Stack

- **Framework**: React Native with Expo SDK 58
- **Language**: TypeScript (`strict`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`); no casts outside tests
- **Navigation**: Expo Router (file-based routing with tabs + stack-over-tabs)
- **Package Manager**: Yarn (do NOT use npm)
- **Testing**: Jest + React Native Testing Library
- **Linting**: ESLint 9 (flat config) with TypeScript, React, React Native, and Prettier plugins
- **Formatting**: Prettier
- **Git Hooks**: Husky + lint-staged (runs ESLint + Prettier on pre-commit)
- **Icons**: `Icon` (`src/shared/ui/Icon.tsx`, `react-native-svg`): the Material Design Icons the app uses, as 24 pt paths in `icons.ts` (no icon font)
- **Local storage**: `expo-sqlite` (matches, standings, teams, favorites)

## Project Structure

```
.
├── app/                        # Expo Router routes only, each re-exporting a page (`@/pages/...`)
│   ├── _layout.tsx             # Providers, gates, root Stack
│   ├── (tabs)/                 # Jogos, Classificacao, Configuracoes
│   └── match/[id].tsx, grand-prix/[id].tsx, transferencias.tsx
├── src/                        # Feature-Sliced Design, see Architecture
│   ├── app/                    # start-up and layouts: AnimatedSplash, SyncGate, OnboardingGate, ErrorBoundary, NotificationResponder, TabsLayout
│   ├── pages/                  # home, match, grand-prix, standings, transfers, settings, onboarding
│   ├── features/               # follow-competitions, pick-team, reminders, watch-match, choose-theme, ads
│   ├── entities/               # competition, team, match, session, broadcast
│   ├── shared/                 # ui (AppText, Card, rows, sheets…), theme, api (snapshot contract, SQLite, queries, sync), lib, config
│   └── test/                   # test helpers: utils (render with providers), fixtures, sqlite mock, setup
├── index.ts                    # App entry: expo-router/entry + Android widget task handler (src/app/registerWidgets)
├── targets/widget/             # iOS widgets (WidgetKit, Swift), linked by @bacons/apple-targets on prebuild
├── scripts/build.ts            # yarn build:ios | build:android | build:apps: local store builds per version
├── scripts/collect.ts          # Collector entry point: writes onde-passa.json and the legacy superliga.json
├── scripts/source.ts           # SourceIO: network or saved pages for every collector
├── scripts/periodScores.ts     # engine for score APIs (apiSports/, bigBalls/ are providers)
├── scripts/superliga/          # CBV parser for both Superligas, curated transfers
├── scripts/football/           # any round-robin football league on ge (`leagues.ts`: Série A, Premier League)
├── scripts/multisport/         # ge "multisport" pages (standings page + matches GraphQL), shared by NFL and NBA
├── scripts/nfl/, scripts/nba/  # league configs for the multisport collector
├── scripts/motor/              # motorsport series from the ge agenda GraphQL (`series.ts`: F1 today; published in `series`)
├── infra/cloudflare/           # the data trigger Worker
└── .github/workflows/          # Scheduled collector, publishes to GitHub Pages
```

Tests sit next to the file they test (`AppText.tsx` + `AppText.test.tsx`), in `src/` and in `scripts/`; tests across several pages live in `src/pages/` (`screens.test.tsx`).

## Architecture (Feature-Sliced Design)

The app follows [Feature-Sliced Design](https://feature-sliced.design). Layers, from top to bottom:

| Layer          | What goes there                                                | Examples                                                                                                       |
| -------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `src/app`      | start-up and global wiring, used only by the layouts in `app/` | `SyncGate`, `OnboardingGate`, `NotificationResponder`, splash, `TabsLayout`                                    |
| `src/pages`    | one slice per screen: the screen and what only it uses         | `pages/home` (`HomeScreen`, `MatchCard`, `DateSwitcher`, `useHomeDay`, `home.ts`)                              |
| `src/features` | a user action that changes something                           | `follow-competitions`, `pick-team`, `reminders`, `watch-match`, `choose-theme`, `ads`                          |
| `src/entities` | the business things the app shows                              | `competition` (followed list), `team` (favorites, `TeamCircle`), `match`, `session`, `broadcast` (channels)    |
| `src/shared`   | no business meaning, used everywhere                           | `ui`, `theme`, `api` (snapshot contract, SQLite, React Query reads, sync), `lib`, `config` (competitions list) |

- **Slices and segments**: inside a layer, one folder per slice (`features/reminders`); inside a slice, segments: `ui/` (components), `model/` (contexts, hooks, state), `api/` (I/O), `lib/` (pure helpers), `config/`. `shared` has segments only.
- **The import rule** (ESLint `no-restricted-imports`, `layerRule` in `eslint.config.mjs`): a layer imports only from layers below it, and never from another slice of its own layer. Inside a slice, imports are relative; another slice or layer is reached by its `@/` path (`@/entities/team/ui/TeamCircle`), and `../../` (leaving the slice) is refused so every crossing goes through a checked `@/` path. Tests and `src/test/` are exempt. Files the collector runs in Node (`shared/lib/json.ts`, `guards.ts`, `search.ts`, `shared/api/snapshot.ts`) keep relative imports with the `.ts` extension: Node does not resolve `@/`.
- **Where a new file goes**: used by one screen → that page's slice; a user action reused by screens → a feature; data about a business thing → an entity; generic → shared. When two slices of the same layer need each other, move the shared part down a layer (as `openChannel` moved to `entities/broadcast` and the competitions list to `shared/config`).
- **No barrel files** (`index.ts`): imports name the file (`@/features/reminders/model/NotificationsContext`), which keeps `jest.mock` paths exact.
- **`src/app` vs `app/`**: Expo Router would take `src/app` as the routes folder when it exists; `app.json` pins it with the `expo-router` plugin option `"root": "./app"`. Never put routes in `src/app`, nor screens in `app/`.

## Navigation Flow

```
Bottom Tabs (TabsLayout: headless expo-router/ui tabs + GlassTabBar, a floating glass capsule drawn by the app, the same on
iOS and Android; icons only, the active tab shows its name):
  Jogos (/)                    → no title (the tab says Jogos): ViewToggle on the left; on the right DateSwitcher (◀ the day as
                                 people say it (formatDayName) over its date ▶, yesterday to +13 days, tapping the day goes back to
                                 today; a change plays the splash: a lighter play slides out of the arrow, the old day grows and
                                 fades, the new one and the list come in from behind, useDayTransition), "Atualizado…" under it; one chip per
                                 followed sport (named after the competition when it is the sport's only one; picking a sport
                                 with 2+ swaps the same row for ‹ · Superliga M · Superliga F, ‹ back to Todos, the picked one
                                 again back to the sport) + "Editar" (Suas competições sheet);
                                 "Todos" groups the day: Seus times first, then one section per competition (F1: GrandPrixCard);
                                 only the picked day (an empty day says so);
                                 tapping a game opens WatchSheet (open the channel, details, "Compartilhar jogo");
                                 NewsCard offers once a new competition of a sport the user does not follow;
                                 OfferScreen (full screen, 2 steps) asks once about an offer group (the Estaduais): what came
                                 this season, then tiles to pick, the favorite's one marked;
                                 ViewToggle: Cards (the sections above) or Agenda (AgendaList: the day by time,
                                 a line at now, today's finished games folded), kept in @home_view
  Classificacao (/classificacao) → standings per followed competition, chips as on Jogos (one per sport, a sport with 2+ opens
                                 ‹ · its competitions; the same `CompetitionChips` as Jogos): title = competition name (+ "Transferências" link), compact table
                                 (STANDINGS_TABLE: few columns, the ranking one last in bold), cut lines (STANDINGS_CUTS), header tap = legend
  Configuracoes (/configuracoes) → reminders switch; Esportes e competições (sport switch, competition checks (2+ competitions or `listsCompetitions`: football, motorsport ("Esporte a motor")), team sheet;
                                 F1: "Avisos" → SessionRemindersSheet by session kind); theme; Onde Passa: "Compartilhar o Onde Passa"

Stack over tabs:
  MatchDetailScreen (/match/[id]) → score, sets, channel links; share icon in the header
  GrandPrixScreen (/grand-prix/[id]) → F1 weekend: session now/next with channel buttons, sessions by day, a bell per session kind; share icon
  TransfersScreen (/transferencias) → season transfers, favorite team first; opened from Classificacao, link hidden while there are none
```

- **Transfers**: CBV publishes no transfer list, so they are hand-curated from news articles in `scripts/superliga/transfers.json` and merged by the collector. Each line needs the article URL in `source` (shown in the app as "Fonte"); Superliga clubs go by their standings code (e.g. `SDC`) or full name, any other club by plain name. `resolveTransfers` rejects the whole run on a bad line, so the last good snapshot stays published. Record facts only (athlete, clubs, date), never copy article text.

```json
{
  "masculina": [
    {
      "athlete": "Nome",
      "position": "Ponteiro",
      "from": "Modena (ITA)",
      "to": "SDC",
      "date": "2026-07-15",
      "loan": false,
      "source": "https://..."
    }
  ],
  "feminina": []
}
```

- **Streaming broadcasters (curated)**: ge only lists Globo's channels and its partners, so games streamed in Brazil by Netflix or Prime Video (NFL Thanksgiving Eve, Black Friday, Christmas) come with no broadcaster. They are hand-curated in `scripts/broadcasts.json` (per competition slug: `date` = Brasília day of the kickoff, `home`/`away` = standings codes or full names in either order, `channels`, `source` = article URL saying it is shown **in Brazil**) and `applyBroadcasts` adds them after the source's channels on every run (kept competitions too, since a live run asks ge for the round again). A bad line rejects the run; a line whose game is not found is a `::warning`. Never derive Brazilian broadcasters from US ones (Big Balls `broadcast`): Thursday Night Football is Prime Video in the US only.

```json
{
  "nfl": [
    {
      "date": "2026-11-25",
      "home": "LAR",
      "away": "GB",
      "channels": ["Netflix"],
      "source": "https://..."
    }
  ]
}
```

## Data Flow

```
Cloudflare Worker cron (every 5 min: full run at 06:00, live runs during game windows) → workflow_dispatch → GitHub Action → reads cbv.com.br, ge.globo.com, API-Sports (NBA quarters), Big Balls (NFL live and quarter scores), football-data.org (football scores ge leaves out) and the YouTube Data API (games streamed by CazéTV and SportyNet) → validates → publishes onde-passa.json
  → Cloudflare R2 bucket onde-passa-data, served at https://dados.onde-passa.app/onde-passa.json (app 1.2+)
  → GitHub Pages (older builds, plus the legacy superliga.json)
App → downloads the JSON (EXPO_PUBLIC_DATA_URL, If-None-Match with the saved ETag) → writes SQLite only when the data changed → screens read only SQLite
```

- **Trigger (schedule-aware)**: GitHub's cron is best effort, so the Worker `onde-passa-trigger` (`infra/cloudflare/data-trigger/worker.js`, pasted in the Cloudflare dashboard, Cron Trigger `*/5 * * * *`) decides when to run from the published file and calls `workflow_dispatch` with inputs `mode` and `competitions`:
  - `full` at **06:00 Brasília** (09:00 UTC): everything, once a day (also when the file is over 26 h old, i.e. the morning run was missed);
  - `live` during **game windows** (30 min before kickoff until 30 min after the expected end, or while a game is live, up to 6 h after its expected end (`STALE_LIVE_MS`: CBV once left a game live for days), or an NFL game waits for its score), when the file is at least 8 min old, i.e. about every 10 minutes, listing only the competitions with a game in the window;
  - nothing otherwise (no runs at night or between games).
    The window rule lives in `scripts/schedule.ts` (`inLiveWindow`, lengths per sport, F1 sessions 2 h) and is mirrored in the Worker, which also reads the sessions in `series`: keep both in sync (`scripts/windowMirror.test.ts` runs both over the same games for every sport and fails on any difference; the Worker is type-checked through JSDoc against `src/shared/api/snapshot.ts` and linted). Its secret `GITHUB_TOKEN` is a fine-grained token (this repo, Actions read/write) that expires: a 401 in the Worker logs means renew it. The workflow's own cron (`40 9 * * *`) only backs up the morning run: its `gate` job skips unless the published file is over 2 h old.
- **Live score lane (2.0)**: the collector also writes `live-plan.json` (`scripts/live/plan.ts`, `buildLivePlan`: games from 12 h ago to 36 h ahead, scheduled or live, of football leagues with a known ge table and the NFL; `geTables` = the ge table phase URL per league, from `collectFootballLeague`'s `onTable`, merged with the published plan's for leagues not asked), uploaded to R2 next to the snapshot (`data.yml`, cache 60 s). The Worker **`onde-passa-live`** (`infra/cloudflare/live-scores/worker.js`, pasted in the dashboard, Cron `* * * * *`, R2 binding `DATA` = `onde-passa-data`, secret `BIGBALLS_KEY`) reads the plan through the binding every minute and stops at once when no game is in its window (same rule as `scripts/schedule.ts`, checked by `windowMirror.test.ts`): outside game hours it fetches and writes nothing. With games on: football from the ge agenda GraphQL (`LIVE_AGENDA_QUERY`, `agenda(filter:{date}).items(filter:{moment: NOW|PAST})`, one request per Brasília date, matched by ge match id and home team) every minute (one request for every league instead of one per round; like the round service's `placar_oficial_*`, the running score exists only for the games ge follows play by play, the others stay without one until the result; a `PAST` game is over by ge's word, not by the clock), the football games ge left without a score from football-data.org by `footballDataId` (`/v4/matches?ids=`) every `FOOTBALL_DATA_EVERY_MINUTES` (2; secret `FOOTBALL_DATA_KEY`), NFL from Big Balls every `NFL_EVERY_MINUTES` (5; free plan 1,000 a day), the last scores kept in between or when a source fails; writes `live.json` (`LiveFile`: `scores` with `competition`, `id`, `status`, scores, `at`; cache 15 s). Volleyball and the NBA are not in it: the CBV agenda is the whole season's page (too heavy for the free plan's 10 ms of CPU per run) and ge has no live NBA score. Free plan throughout, no database and no user data (not a backend: one file in, one file out). The app (`LiveScoresProvider`, `shared/api/live/`) asks `LIVE_URL` every `LIVE_POLL_MS` (30 s) only while open and a football or NFL game is on (`followsLive`), with the ETag; `useDayMatches` / `useMatch` put the score on top (`withLiveScore`: only status and score, only entries younger than `LIVE_SCORE_MAX_AGE_MS` (10 min), never over a game the saved data has finished). Push notifications (goal alerts with the app closed, Live Activities) would need a server for device tokens: not done.
- **Live football scores in the file**: after each football league the collector calls `addAgendaScores` (`scripts/football/geAgenda.ts`): live games, and finished ones of the last 36 h without a score, get the ge agenda's score (same query as the Worker, `worker.test.ts` checks they are equal; one request per date shared by every league in a run, offline fixture `football-agenda-YYYY-MM-DD.json`). Both ge sources have a running score only for the games ge follows live (the Brasileirão, big games abroad: those with a ge match page); the rest get their score when ge publishes the result, ~15 min after the end (the round service also drops their page link while on, so no events). Never fails the source.
- **Football scores ge leaves out (football-data.org)**: ge has a running score only for the games it follows play by play. `scripts/footballData/scores.ts` reads football-data.org (free plan: 12 leagues incl. `BSA`, `PL`, `PD`, `SA`, `CL`; 10 requests a minute; header `X-Auth-Token`; scores updated about every minute on 2026-12-20, the free plan says "delayed" without a figure): one request per run (`footballDataUrl`: every `footballDataCode` of `FOOTBALL_LEAGUES`, 12 h back to 36 h ahead), shared by the football sources. `addFootballDataScores` links each ge match (same league, kickoff within 3 h, both clubs by shared words or code, `clubMatch`; ge's kickoff was once an hour off) and fills only live and recently finished games still without a score; the ids go into the live plan (`PlannedGame.footballDataId`, kept from the published plan for leagues not asked, `previousFootballDataIds`). Secret `FOOTBALL_DATA_KEY` (GitHub, `collect` step; and the Worker); no key or an error leaves ge's scores alone with a `::warning`. Terms of use are not published: written confirmation from the site owner is pending.
- **Live runs**: `COLLECT_MODE=live` with `COLLECT_COMPETITIONS` (from the inputs) makes `scripts/collect.ts` collect only the listed sources (`planSources`); the others stay as published with their own `updatedAt`. Inside a listed source, only rounds with a game in its window are asked (Brasileirão also its standings and the pages of those games; NFL/NBA the standings page and today's round), every other round, and the broadcasters already found, come from the published file. A live run makes ~5 requests in ~1 min. A full run asks what is not settled (see Incremental rounds), and once a week everything (~360 requests). Live runs never do the full refresh.
- **Collector resilience**: `scripts/http.ts` makes one request at a time per host, 2 s apart (different hosts at the same time, and `collectWithFallback` starts every source at once), and retries timeouts, network errors, 5xx and 429 twice (5 s, 15 s); other statuses fail at once. `scripts/fallback.ts` validates each source on its own: one that fails or looks suspicious keeps its competitions from the published file (`PREVIOUS_SNAPSHOT_URL`, the R2 copy, with their old `updatedAt`) and leaves a `::warning` on the run. A league never published yet (just added) that fails is left out with a warning. CBV agenda games with a club outside the table (`withoutForeignMatches`): when one unknown id meets the only table club without a game, it is the same club renumbered and its games take the table id; otherwise up to `MAX_FOREIGN_MATCHES` (3) games are left out and more reject the source, with the ids in the error. Each case leaves a `::warning`. The run fails only when the published file could not be read and a source failed, or when every source failed. Offline (fixtures) runs never fall back. The Pages upload tries twice and the deploy three times, since GitHub's artifact and OIDC services drop now and then; the R2 upload (AWS CLI, secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ACCOUNT_ID`, cache 5 min) runs even when Pages failed.

- **Competitions**: `masculina` and `feminina` (volleyball, CBV), `serie-a`, `premier-league`, `la-liga`, `italiano` and `champions-league` (football, ge, `scripts/football/leagues.ts`), `libertadores`, `copa-do-brasil`, `carioca`, `paulista`, `mineiro`, `gaucho` and `paranaense` (football with phases, ge, `scripts/cups/cups.ts`, published in `phased`), `nfl` (American football, ge), `nba` (basketball, ge) and `f1` (motorsport, sport id `automobilismo`, shown as "Esporte a motor"; the id stays because build 1.5 reads it). `src/shared/config/competitions.ts` holds the sports (`SPORTS`, with the standings columns of each) and the **catalog**: `BUILT_IN_COMPETITIONS` (the six of 1.5, with their `cuts`; the Premier League is not built in, it comes from the file) merged by `toCatalog` with what the published file says of each competition (`name`, `label`, `cuts`, `season`: Classificação shows "Temporada 2027" / "Temporada 2026/27" under the title; football takes it from ge's edition name, `seasonLabel`), plus the file's other competitions of a known sport, after the built-in ones. The catalog is set from SQLite (`competitions` table, `getCompetitionRecords`) at start in `SyncContext` and after each save in `syncSnapshot` (`setCompetitionCatalog`); read it with `listCompetitions()`, `competitionSlugs()`, `getCompetition()`, or `useCompetition().competitions` / `useCompetitionList()` in components so they re-render. `keepKnownCompetitions` keeps competitions of a known sport (`isShowable`: also never a slug equal to a sport or `todos`, which the Home filter would misread); a new sport waits for an app update. `CompetitionContext` keeps the stored lists whole (a league not loaded yet is not lost) and runs `resolveNewCompetitions` again whenever the catalog grows.
- **End of season**: the Home and the Classificação show only followed competitions still in season (`useSeasonCompetitions`): one with nothing scheduled or live whose last game or session started over `SEASON_GRACE_MS` (2 days) ago leaves (`endedCompetitions`, from `getSeasonActivity`: per competition `MAX(startsAtMs)` and the scheduled/live count). It stays followed and comes back by itself when the source publishes next season's games. Not the calendar year: the Premier League, La Liga, the NBA, the NFL and the Superligas cross it. A competition with nothing saved is never "ended"; when every followed one is over, all of them show. Settings, reminders and widgets are unchanged.
- **Adding a competition (no app release, 1.6+)**: football round-robin league → one entry in `scripts/football/leagues.ts` (`slug`, `name`, `label`, ge `pageUrl`, `cuts`); `collectFootballLeague` refuses a league whose ge phase (`fase.tipo.descricao`) is not "Pontos Corridos" (cups, groups, knockouts), unless the entry pins a `leaguePhase` (`slugStart`, `rounds`: the Champions League's 36-team table, read from `fases_navegacao` even once ge shows the knockouts, which the app does not have yet). `allGamesOn` (`channels`, `source`) adds the channels that show every game of a league in Brazil to each game (HBO Max for the Champions League, Disney+ for the Premier League; multisport leagues take it too: NBA League Pass); use it only when an article says all games. Motorsport series → one entry in `scripts/motor/series.ts` (`slug`, `name`, `label`, ge agenda `modality`). Each entry is its own `Source` (fallback per league). The app shows it once the file has it: followed straight away when its sport is followed, offered once by `NewsCard` otherwise. Cups and state championships (knockouts, groups) → one entry in `scripts/cups/cups.ts` (see Competitions with phases). Needs an app release: a new sport, or a different look.
- **Competitions with phases (cups, state championships; 2.2 on)**: `CompetitionData.phases` (`CompetitionPhase`: `slug`, `name`, `kind` table/knockout, `current`, table `cuts`, knockout `legs` and `ties` (`KnockoutTie`: `home`/`away` `TieSide` = team id or ge's words such as "1º A", `matchIds`, `winnerTeamId`)); `Standing.phase` and `Match.phase` name the phase, `Match.penalties` the shoot-out. `scripts/cups/cups.ts` (`CUPS`) lists them: Libertadores and the Carioca, Paulista, Mineiro, Gaúcho and Paranaense on the ge multisport page (`parseMultisportCup.ts`: tables and brackets with their games in `tabela-context`; table rounds from geql `GetMultisportMatchesByPhase`, which errors on football knockout phases), the Copa do Brasil on the older table service (`parseTableCup.ts`: `tUUID` and `fases_navegacao` on the page, ties per phase at `api.globoesporte.globo.com/tabela/<tUUID>/fase/<slug>/classificacao/`, broadcasters from each match page up to 8 days ahead). `collectCup` per entry, each its own `Source`; `assertValidPhases` (`validate.ts`) checks phases, rows per phase, ties against games; the live plan includes them. `offer: 'Estaduais'` marks the state championships: never followed by their sport (`resolveNewCompetitions`, sport switch, onboarding leave them unmarked), the Home asks once (`OfferScreen`: a full-screen modal over the Home while it is focused; step 1 shows the season's followed cups not begun yet (`featured`) and the group, step 2 a tile per competition with its start, its Série A clubs (`REFERENCE_LEAGUE`) and the favorite's one marked (`buildOfferChoices`, `useOffer`); Android back on step 1 closes it until the next launch without answering; `offers`/`answerOffer` in `CompetitionContext`, answered slugs in `@answered_offers`; following one in Configurações answers it; an older build's auto-follow is undone until answered). Classificação: `PhaseTabs` (one tab per phase, opens on the current one, dot on it) over `StandingsList` (rows of that phase, its `cuts`) or `KnockoutList` (a card per tie, favorite first: one game or IDA/VOLTA/TOTAL once a game began, penalties in brackets, winner bold, next leg's date and channels, tap opens the game; "Sorteio" twice is hidden, "Venc. Quartas 1 ou 2" split by `splitSides`). SQLite (`SCHEMA_VERSION` 6): `standings` keyed by (competition, phase, teamId), `teams` by (competition, id) since a club plays several competitions under one ge id; `phases`/`offer` in the competitions payload (`getPhases`, `getCompetitionMatches`, `getCompetitionStarts`). Published in **`Snapshot.phased`, never in `competitions`** (`toPublished`; `assertValidSnapshot` throws on a competition with phases among `competitions`): builds before the 2.1 OTA ignore the key, since they would follow every state championship by the football switch and mix every phase in one table; the app merges it back in `withSeries`, the trigger Worker reads it for the live windows. Every game of a cup, or of its phases whose slug starts with `phaseStart`, may take channels from the entry's `allGamesOn` (`addCupChannels`; 2027: HBO Max on the Paulistão's first phase, Premiere on the Carioca's Taça Guanabara, FPF TV on every Paranaense game).
- **Motorsport standings (`rankings`)**: `CompetitionData.rankings` (series only, validated in `validate.ts`): tables `{ id, title, rows: { position, name, team, points, wins? } }` ("Pilotos", "Equipes", a WEC class). The app shows them in Classificação (`RankingsList`, chips per table); without them the notice stays. F1 gets them from ge (see the F1 bullet); `RankingsList` says "Atualizada pelo ge em dd/mm" from `Ranking.updatedAt`.
- **Scores**: `homeScore`/`awayScore` are sets in volleyball, goals in football and points in the NFL; `setScores` is empty outside volleyball. Football matches may carry `events` (goals, own goals, red cards with side, player, period and minute) from the ge live feed; the match detail shows them with the score by half. Quarter scores for the NFL/NBA are not available from ge. `Standing.scoredFor`/`scoredAgainst` follow the same rule, and `draws` is always 0 in volleyball. `Standing.group` names the NFL division ("AFC Leste") or the NBA conference, `position` counts within it, and `points` is 0; `StandingsList` renders one section per group.
- **Legacy file**: the first release reads `superliga.json` (version 1, Superligas only). `scripts/legacy.ts` keeps publishing it from the new snapshot until those installs are gone.
- **Builds already released**: `scripts/oldBuilds.ts` holds frozen copies of what each released build checks before taking the file (first release: `superliga.json` with exactly the two Superligas; 1.0 to 1.4: `version` 2, every competition with teams, one slug it knows; 1.5: the same plus every `series` entry with a `sessions` list, one known slug among competitions and series). From 1.6 the app keeps competitions by sport, not by slug. Every run calls `assertOldBuildsRead` before writing, and `oldBuilds.test.ts` checks a full snapshot on every PR. Never edit a frozen reader to make something pass; add one when a new build changes its checks.
- **Stale data turns the run red**: `staleCompetitions` (`scripts/freshness.ts`) lists competitions whose `updatedAt` is over 1 h old while a game's window has been open for over 1 h, or over 26 h old at all. The run still publishes; the collect step sets the output `stale` and the last step of `data.yml` fails with it, so a source stuck on the fallback sends the failure e-mail.
- **Football source (Brasileirão and any other league)**: `scripts/football/collect.ts` (`collectFootballLeague(league, …)`), one run per `FOOTBALL_LEAGUES` entry. The ge championship page names the public table service (`api.globoesporte.globo.com/tabela/...`) the page itself calls; rounds and standings come from there, and the broadcasters from each match page (`liveWatchSources`), fetched only for matches up to 8 days ahead. The same pages give goals and red cards (`plays` live feed) for live matches and, 20 per run, finished ones; finished events are reused from the published file. ge gives Brasília wall-clock times; `toInstant` adds the offset.
- **NFL and NBA source**: one collector, `scripts/multisport/` (each league is a `MultisportLeague` in `scripts/nfl/collect.ts` / `scripts/nba/collect.ts`). The ge standings page (`ge.globo.com/futebol-americano/nfl/classificacao/`, `ge.globo.com/basquete/nba/classificacao/`) embeds a `tabela-context` JSON with the season phases and the table by division/conference; each round comes from the GraphQL service the page itself calls (`geql.globo.com/graphql`, `GetMultisportMatchesByPhase`), already with the Brazilian broadcasters per game, so no match pages and no manual curation. ge lists only ESPN/Disney+ and Prime Video (about 300 of the 1,230 NBA games); every NBA game also gets "NBA League Pass" through the league's `allGamesOn` (`MultisportLeague.allGamesOn`, the football helper `addAllGamesChannels` in `scripts/broadcasts.ts`). Playoff phases are asked for only once the season reaches them (the service errors on future ones); NBA series ask up to 7 rounds and stop at the first empty one. NFL rounds are "Semana n"; NBA rounds are game days (150+ a season), so cards show the phase name. ge's odd NFL codes (`KCC`, `SF4`) are mapped to the league ones; games with teams outside the table (All-Star, Pro Bowl) are dropped.
- **Formula 1 (`series`)**: F1 has sessions (`RaceSession`: weekend `grandPrixId`, `name`, `kind` practice/sprint-qualifying/sprint/qualifying/race, `startsAt`, `status`, channels, circuit), no teams, matches or standings. It is published in **`Snapshot.series`, never in `competitions`**: every build up to 1.4 rejects the whole file when an entry of `competitions` has no teams (`isValidSnapshot`), and ignores `series`. Inside the collector it is a `CompetitionData` like the others (`loadPrevious` merges `series` back; `toPublished` splits it out; `assertValidSnapshot` throws if a teamless entry lands in `competitions`); the app merges it back in `withSeries`. Source: the ge agenda GraphQL (`multisportTabAgenda(date)`, the query ge.globo.com/agenda makes, `scripts/motor/parseGe.ts`, sessions picked by the series' `modality`; `collectMotorSeries(series, …)` per `MOTOR_SERIES` entry), one request per Brasília date: a full run asks yesterday to +27 days, Thursday to Sunday only (16 requests); a live run only the dates of sessions in their window. Asked dates replace what was published for them, the rest of the season is kept (sessions not asked again 6 h after their start become finished; kept 400 days). ge answering dates of published sessions with none fails the source (fallback keeps the file). ge has no F1 results. **Standings** (`scripts/motor/geStandings.ts`, `MotorSeries.standingsPage`): the ge F1 page links the article "F1 <year>: tabela de classificação do campeonato atualizada", whose two Flourish tables (`data-src="visualisation/<id>"`, embed `https://flo.uri.sh/visualisation/<id>/embed`, rows in `_Flourish_data`, sheets `pilotos` and `construtores`, `_Flourish_data_timestamps.last_updated`) the ge newsroom updates by hand after each race. Only position, name, team and points are copied, plus `updatedAt`. Asked in every full run and, in live runs, once an hour for 12 h after a race or sprint (`sourceChecks['ge-standings']`); a failure keeps the published `rankings` with a `::warning` and never fails the calendar. Flourish's robots.txt blocks ClaudeBot: never fetch flourish/flo.uri.sh from a session (the collector reads it, like the CBV). jolpi.ca blocks Claude and OpenF1 is non-commercial. Offline fixtures: `f1-classificacao.html`, `f1-classificacao-artigo.html`, `f1-classificacao-<id>.html`. Offline fixtures: `{slug}-agenda-YYYY-MM-DD.json` (`f1-agenda-…`).
- **NBA quarter scores (API-Sports)**: ge has no quarter or live scores for the NBA/NFL (live games come with an empty scoreboard). `scripts/apiSports/nba.ts` adds `Match.periodScores` (points per quarter, then overtimes) from API-NBA v2 (`https://v2.nba.api-sports.io/games?date=YYYY-MM-DD`, a **UTC** date; header `x-apisports-key`). It asks one date per run at most, only for games ge marks finished in the last 36 h and without quarters, keeps published quarters, and matches games by team name/code and start; quarters must add up to the ge score. A missing key or an API error leaves quarters out with a warning; it never fails the run. Both score APIs run on one engine, `scripts/periodScores.ts` (`addPeriodScores` with a `ScoreProvider` per API: `nbaQuarters`, `nflScores`); a new score API is a parser plus a provider.
  - Site: https://api-sports.io (NBA product page https://api-sports.io/sports/nba; docs https://api-sports.io/documentation/nba/v2). Account, API key and per-API usage: https://dashboard.api-football.com (My Access). One key for every API-Sports API; each API has its own daily quota.
  - Plan: Free, 100 requests/day per API, reset at 00:00 UTC; the collector uses about 10/day for the NBA. The free plan serves the current NBA season but **not the current NFL season** ("Free plans do not have access to this season, try from 2022 to 2024"); NFL scores come from Big Balls instead (next bullet).
  - Secret: `API_SPORTS_KEY` (GitHub Actions secret, passed only to the collect step of `data.yml`). Set it with `gh secret set API_SPORTS_KEY`; never paste it in chats, logs or code. If it leaks, reset it in the dashboard (My Access) and set the secret again.
- **Broadcasters on YouTube (CazéTV, SportyNet, CBF TV, FPF TV)**: ge lists only Globo and its partners, so La Liga (CazéTV 8 games a round, SportyNet 2), part of the Italian league and the Premier League came with no channel; from 2027 also the Copa do Brasil games no partner picked (CBF TV, `@brasil`: never `@CBFTV`, a boxing channel), the Paranaense games off RIC (FPF TV, the Federação Paranaense's `@federacaopr`) and CazéTV's Paulistão games. `scripts/youtube/` (`addYouTubeBroadcasts`, run in `scripts/collect.ts` after `applyBroadcasts`, on every competition with teams) reads each channel's live broadcasts through the **YouTube Data API v3** (`YOUTUBE_CHANNELS` by channel id): every run the last 100 uploads (`playlistItems` of the `UU…` playlist, 1 unit a page) and, on full runs, `search?eventType=upcoming` (100 units a channel), then `videos?part=snippet,liveStreamingDetails` for the start. Only videos with `liveStreamingDetails` count; replays, highlights and compacts are dropped by title. A broadcast is a game when both teams are in its title (words of 4+ letters as whole words, or `ALIASES` such as "inter" for Internazionale) and it starts from 5 h before to 1 h after kickoff (CazéTV's pre-game opens ~3 h early); two candidates is a guess and is skipped. The channel is added after the source's ones; finds of earlier runs are kept from the published file (`keepStreamChannels`). Key: secret `YOUTUBE_API_KEY` (Google Cloud project OndePassa, key restricted to the YouTube Data API v3), sent in the `x-goog-api-key` header, **never in the URL** (the run log prints URLs and the repo is public). Quota: 10,000 units a day, ~16 a run plus 400 on the full run (four channels). No key or an API error leaves the games as they were, with a `::warning`. The app opens `SportyNet`, `CBF TV` and `FPF TV` on their YouTube channels (`broadcast.ts`). Never read UOL or the SportyNet site: both block Claude agents in robots.txt.
- **NFL live and quarter scores (Big Balls Sports Data)**: ge sends live NFL games with an empty scoreboard and no quarters, and the free API-Sports plan refuses the current NFL season. `scripts/bigBalls/nfl.ts` (`addNflScores`, run in the NFL source of `scripts/collect.ts` after `collectNfl`) fills `homeScore`/`awayScore` of **live** games (and of finished ones while ge, which marks them finished by the clock, has not published the final score yet) and `Match.periodScores` (quarters played so far, then overtime) from `GET https://api.bigballsdata.com/v1/matches?league=nfl&date=YYYY-MM-DD&tz=UTC` (header `x-api-key`; `score.home|away`, `linescore.home|away` with `null` for unplayed quarters, `status` `live`/`finished`). It asks at most two UTC dates per run, only when there are live games or finished ones of the last 36 h without quarters; finished quarters are kept from the published file. Games are matched by full team name (either order) and kickoff; quarters must add up to the score. ge stays the source of the schedule, standings, broadcasters, team ids and Portuguese labels; Big Balls only adds scores. No key or an API error leaves them out with a warning.
  - Site: https://bigballsdata.com (NFL page https://bigballsdata.com/nfl-api). Docs for machines: https://bigballsdata.com/llms-full.txt and the OpenAPI spec https://bigballsdata.com/openapi.json. API key: https://bigballsdata.com/dashboard/keys. Terms: https://bigballsdata.com/legal/terms.
  - Plan: Free, **one sport** per account (this account's is American football: an NBA request answered 403), 1,000 requests/day, 100/minute; headers `x-ratelimit-remaining`. Covers the current NFL season, live. Not used for the NBA (API-Sports does it; Big Balls lists NBA only up to 2025-26).
  - Terms: building products on the API and **displaying** its data in an app is allowed ("A site, an app or a dashboard that displays statistics to its own readers is not redistribution"); reselling or republishing the raw fields as an API, file or feed is not. Our `onde-passa.json` is a public file read by the app: confirm with legal@bigballsdata.com that this is fine before relying on it long term.
  - Secret: `BIGBALLS_KEY` (GitHub Actions, only the `collect` step of `data.yml`). Set with `gh secret set BIGBALLS_KEY`; never paste it anywhere else.
- **Incremental rounds** (`scripts/refresh.ts`): with the published file, the multisport collector reuses rounds that are settled (all finished, last game over 36 h ago) or more than 10 days ahead, and asks for the rest (NBA: ~13 rounds instead of 120+); the football collector reuses settled rounds only (kickoffs of future rounds move often). A fetched game wins over a reused one. Every round is asked again when the league's `fullRefreshAt` is over 6.5 days old, so about once a week the 06:00 run does it (by age, not by weekday: GitHub delays runs); live runs never do.

- **First run**: `SyncGate` blocks with a loader; on failure it shows a retry. Then `OnboardingGate` shows `OnboardingScreen` once (`@onboarding_done` in AsyncStorage): two steps: the sports, then their competitions already marked (skipped when every chosen sport has a single competition).
- **Followed competitions**: `CompetitionContext.followed`, stored as `@followed_competitions`; nothing stored (installs from before) means all. `@known_competitions` (absent: the five competitions up to 1.4) lists what the install was offered: on load (`resolveNewCompetitions`) a new competition of a followed sport is followed straight away, one of another sport (F1 for everyone who set up the app before 1.5) is offered once by the Home `NewsCard` (`news`, `answerNews`); the onboarding marks everything known. The Home filter is `'todos' | Sport | CompetitionSlug`; sport switches and the last-competition lock live in `useFollowToggles`. Filters, standings, the Home and reminders only use followed ones; the last one cannot be unfollowed. Favorite teams are picked in Configurações (`TeamSheet`); the first pick offers the reminders once (`@reminders_offered`).
- **Reminder texts**: a football favorite with a nickname in `src/entities/team/lib/nicknames.ts` (`NICKNAMES`, by the normalized short name; only names fans use with pride, reviewed by the owner on 2026-12-07) gets a title in the fans' voice (`nicknameTitle`: "Vai começar o jogo do Mengão!", "Daqui a 30 min tem Galo!"…, the variant fixed by the match id so the pending reminder is not rescheduled) and the teams in the body; everything else keeps "Home x Away em 30 min". `buildReminders` takes the favorites (competition → team id) to know which side is the user's.
- **Match reminders**: local notifications only (`expo-notifications` with `enableRemoteNotifications: false`; no push server, no Firebase/FCM, no `google-services.json`). `NotificationsContext` keeps the pending list equal to the reminders 30 min before each scheduled match of the favorites whenever favorites, data or the switch change: `replaceScheduledReminders` cancels or schedules only what changed (each request carries `matchId`, `path` and `fireAt` in `data` to compare; `path` is the screen a tap opens). F1 has no team: reminders go by session kind (`@session_reminder_kinds`, default race and qualifying; `SessionRemindersSheet`, or the bells of `GrandPrixScreen`) for followed series (max 60, iOS caps at 64). `NotificationResponder` opens `data.path` on tap (reminders from before 1.5: `/match/[matchId]`), with `router.replace` when a match or Grand Prix detail is already open, `push` otherwise. On only when the in-app choice (`@match_reminders`) and the system permission are both on. Android declares `SCHEDULE_EXACT_ALARM`: without it Android 12+ may fire a reminder up to 1 h late (after kickoff); Android 14+ leaves it off, so turning reminders on explains it and opens "Alarmes e lembretes", and Configuracoes keeps a notice while it is off. Web has no reminders (`notifications.web.ts`).
- **Ads**: `react-native-google-mobile-ads`. Nothing starts at launch: `AdsStarter` (inside `OnboardingGate`) runs consent, then the iOS tracking prompt (only when the app is active, retried on the next foreground while unanswered), then the SDK. Only store builds (`IS_STORE_BUILD`: production channel, not `__DEV__`) run ads (`ADS_MODE` in `features/ads/config/ads.ts`): development and preview builds start no SDK, consent form or tracking prompt and show no banner; `EXPO_PUBLIC_TEST_ADS=1` (e.g. `.env.development.local`) shows Google's test banner there. TestFlight and Play testing tracks install the store binary, so they show real ads: testers' devices go in AdMob › Settings › Test devices.
- **Later runs**: opens from SQLite and refreshes in the background when data is older than 6h, 15 min on match days, **5 min while a game is on** (`isGameOn`: live, or from 15 min before kickoff to 4 h after); an open app re-checks every minute (`SyncContext`). A check sends the saved ETag (304: nothing downloaded) and skips the write when the snapshot's `fingerprint` equals the saved one; only `lastSyncAt` moves. Screens' queries are keyed by `dataVersion` (the saved fingerprint), not `lastSyncAt`, so they re-read only when the data changed. `saveSnapshot` writes multi-row INSERTs (≤ 999 bound values each): ~12 statements for ~1,900 rows.
- **Offline**: keeps local data and says so on the Home header.
- **`saveSnapshot` must never touch the `favorites` table.**
- **Schema changes**: bump `SCHEMA_VERSION` in `database.ts` whenever a data table changes columns. A mismatch drops and recreates the data tables (never `favorites`), because `CREATE TABLE IF NOT EXISTS` keeps an old table as it is. Standings are read in snapshot order (`sortOrder`), since divided tables restart `position` per group. Version 5 added the `competitions` table (catalog record per competition: name, label, cuts, rankings).
- **Dates**: `startsAt` carries an offset (European for the CBV, Brasília for ge). Always compare instants; never slice the text to get the day.
- **Collector privacy**: the source page holds contact e-mails and rosters. `parseCbv.ts` copies only whitelisted fields.

```bash
node scripts/collect.ts public                 # live collection: public/onde-passa.json + public/superliga.json
node scripts/collect.ts out <dir-with-fixtures> # offline (fixturesIO in scripts/source.ts; collectors take a SourceIO): {slug}-agenda.html, {slug}-classificacao.html (CBV),
                                               # {slug}-tabela.html, {slug}-classificacao.json, {slug}-rodada-{n}.json, {slug}-jogo-{id}.html (ge football, serie-a-…)
                                               # nfl-classificacao.html, nfl-{phase-slug}-rodada-{n}.json (ge), same for nba-
                                               # {slug}-agenda-YYYY-MM-DD.json (ge agenda GraphQL answer per date, f1-agenda-…)
```

## Home-screen widgets

- **What:** "Jogos de hoje" (iOS small/medium/large, Android 4×2 resizable) and "Seu time" (iOS small + lock-screen rectangular, Android 2×2): the day's games and sessions of the followed competitions with the channel, live by data or by the clock, a favorite's next game. Taps open deep links (`where-to-watch://match/<id>`, `/grand-prix/<id>`).
- **Data:** the widgets never read SQLite or the network. `src/features/home-widget/model/useWidgetSync.ts` (mounted by `src/app/WidgetSync.tsx`) builds a `WidgetPayload` (`lib/widgetPayload.ts`: today + 2 days, followed competitions, favorites flagged) whenever `dataVersion`, the followed list or a favorite changes, and hands it to `api/widgetBridge.{ios,android}.ts`. The widgets pick what is still ahead at their own clock: `visibleItems` / `nextFavorite` in TS, mirrored in `targets/widget/Payload.swift` (keep both in step).
- **iOS:** WidgetKit extension in `targets/widget/` (`expo-target.config.js`, `index.swift`, `Widgets.swift`, `Payload.swift`), bundle id `<app>.widget`, iOS 17+. The payload is JSON under key `payload` in the App Group `group.com.diego-serrat.wheretowatch` (`ios.entitlements` in app.json, mirrored in the target config), written with `ExtensionStorage` and followed by `reloadWidget()`. Timeline entries at each start, end and midnight of the next 12 h; reload policy 30 min.
- **Android:** `react-native-android-widget` (config plugin in app.json, widgets `OndePassaHoje` and `OndePassaTime`, previews in `assets/widget-preview/`). Widgets are JSX (`ui/AndroidWidgets.tsx`, palette and styles in `ui/widgetStyles.ts`, hex only); the app redraws them with `requestWidgetUpdate` and stores the payload in AsyncStorage (`@widget_payload`) for Android's own updates (`api/widgetTaskHandler.tsx`, registered headless in `index.ts`).
- Native change: needs a store build (not OTA). EAS must create the extension's bundle id and App Group on the first iOS build (`eas credentials` or an interactive `eas build`).

## Commands

```bash
yarn start            # Start Expo dev server
yarn android          # Start on Android
yarn ios              # Start on iOS
yarn web              # Start on web
yarn test             # Run tests
yarn test:watch       # Run tests in watch mode
yarn test:coverage    # Run tests with coverage report
yarn lint             # Run ESLint
yarn lint:fix         # Run ESLint with auto-fix
yarn format           # Format code with Prettier
yarn format:check     # Check formatting without writing
yarn type-check       # Run TypeScript type checking
yarn build:ios        # Local store build: builds/app-store/<version>/onde-passa-<version>.ipa
yarn build:android    # Local store build: builds/play-store/<version>/onde-passa-<version>.aab (--preview: test APK)
yarn build:apps       # Both, one after the other
```

### EAS Build & Update

```bash
# Full native build (required for native changes: new packages, app.json plugins, etc.)
eas build --platform android --profile development    # Dev build (Android)
eas build --platform android --profile production     # Production build (Android)

# OTA JavaScript update (no rebuild needed — for JS-only changes)
eas update --channel development --message "description"   # Update dev builds
eas update --channel preview --message "description"       # Update preview builds
eas update --channel production --message "description"    # Update production builds
```

**When to use each:**

- **`eas build`**: Native changes (new packages, `app.json` plugin changes, permissions, icons, etc.)
- **`eas update`**: JS-only changes (bug fixes, UI changes, logic changes) — much faster, no reinstall needed

## Code Conventions

- **Always use TypeScript strict mode** — no `any` types unless absolutely necessary
- **No casts** (`as X`, non-null `!`) in `src/`, `scripts/` and `app/`; ESLint enforces it (`consistent-type-assertions: never`, `no-non-null-assertion`), tests excepted. `as const` and `satisfies` are fine. Data from outside (source pages, APIs, SQLite, AsyncStorage, the published file, `transfers.json`/`broadcasts.json`) is read as `unknown` and checked: `src/shared/lib/json.ts` (`parseJson`, `asObject`, `objectsOf`, `asList`, `toText`, `toNumber`, `readBalanced`) and `src/shared/lib/guards.ts` (`isSnapshot`, `isMatch`, `isTeam`, `isStanding`, `isRaceSession`, `isTransfer`); curated files through `toTransferFile` / `toBroadcastFile`. Both utils are imported by the collector too, so their own imports carry the `.ts` extension.
- **`noUncheckedIndexedAccess`**: `list[0]` may be `undefined`. Destructure and check (`const [first] = list; if (!first) …`) instead of indexing; a named default (`DEFAULT_COMPETITION`, the first palette color) where a value must exist. Optional props that callers fill from maybe-missing values are declared `prop?: T | undefined` (`exactOptionalPropertyTypes`); snapshot fields stay exact and are only spread in when present (`...(group ? { group } : {})`).
- **Route files** in `app/` only re-export a page: `export { default } from '@/pages/home/ui/HomeScreen';`
- **Component files**: PascalCase (e.g., `MatchCard.tsx`)
- **Hook files**: camelCase with `use` prefix (e.g., `useTodayMatches.ts`)
- **Utility files**: camelCase (e.g., `championshipLabel.ts`)
- **Test files**: next to the file they test, named `<File>.test.ts(x)` (casts and `!` are allowed there: `list[0]!` when the test would fail anyway without it); helpers in `src/test/`
- **Styles**: Use `StyleSheet.create()` for layout/spacing; override colors via style arrays `[styles.card, { backgroundColor: colors.surface }]`
- **Theming**: Always use `useTheme()` for colors — never hardcode color values. ESLint enforces it in every `.tsx` of `src/` and `app/` (tests aside) (hex/rgb/hsl literals, a bare `Switch` instead of `ThemedSwitch`, inline styles are errors); a palette that is data (team colors with `TEAM_TEXT_COLOR`, the splash) lives in a `.ts` file (`src/entities/team/lib/teamColor.ts`, `src/app/splash.ts`)
- **Functional components only**: No class components
- **Named exports** for components; default export for route/screen components
- **Expo Router hooks**: `useRouter()` for navigation, `useLocalSearchParams()` for route params, `<Stack.Screen options={...}/>` for dynamic headers

## Testing Guidelines

- Every new component/hook must have at least one test
- Use `@testing-library/react-native` for component tests
- Mock `expo-router` in tests: `jest.mock('expo-router', () => ({ useRouter, useLocalSearchParams, Stack: { Screen: () => null } }))`
- Mock `@/shared/api/database` for screen tests (mock paths use the same `@/` paths as the imports); for tests of the SQL itself, mock `expo-sqlite` with `createExpoSqliteMock()` from `src/test/sqlite.ts` (real SQLite through `node:sqlite`)
- Jest runs with `TZ=America/Sao_Paulo` (set in `jest.config.js`)
- `render` from `@/test/utils` wraps a `SafeAreaProvider` (`TEST_SAFE_AREA`: 390×844, 47 top, 34 bottom). Navigator tests use `renderRouter` from `expo-router/testing-library` (`src/app/TabsLayout.test.tsx`)
- Mock `expo-linking` in tests that use Linking: `jest.mock('expo-linking', () => ({ openURL: jest.fn() }))`
- Test behavior, not implementation details
- Run `yarn test` before committing (husky pre-commit runs lint-staged, which only lints and formats the staged files)
- The CI job `checks` (`.github/workflows/ci.yml`) runs `type-check`, `lint --max-warnings 0`, `format:check`, `yarn test --coverage` and `expo export` (iOS and Android bundles) on every PR; `main` only takes PRs with it green. Type-check and lint cover the Worker (`infra/**/*.js`, JSDoc types, `@eslint/js` recommended). Coverage counts `src/` and `scripts/` and has a floor in `jest.config.js` (`coverageThreshold`, just under the current numbers): raise it when coverage climbs, never lower it to pass. `npx expo install --check` only warns (Expo ships patches with no change here)

## Theming (Dark Mode / Light Mode)

The app supports automatic dark/light mode via `ThemeContext`. System preference is detected via `useColorScheme()` from React Native, with manual toggle override.

### Architecture

- **`src/shared/theme/theme.ts`**: Defines `ThemeColors` interface, `lightTheme` and `darkTheme` palettes
- **`src/shared/theme/ThemeContext.tsx`**: `ThemeProvider` (wraps app in `_layout.tsx`), `useTheme()` hook
- **`app.json`**: `userInterfaceStyle: "automatic"` (enables system dark mode detection)

### Usage

```tsx
const { colors, toggleTheme, isDark } = useTheme();
// Use colors.primary, colors.surface, etc. in style arrays
<View style={[styles.card, { backgroundColor: colors.surface }]}>
```

### Color Tokens

Named by role, never by component (no `watchBtnBg`): reuse these before adding one. Source of truth is `src/shared/theme/theme.ts`.

| Token               | Light              | Dark                  | Usage                                       |
| ------------------- | ------------------ | --------------------- | ------------------------------------------- |
| `background`        | `#f8f9fa`          | `#0b1120`             | Screen backgrounds                          |
| `surface`           | `#fff`             | `#141d2e`             | Cards, sheets, grouped lists                |
| `surfaceAlt`        | `#f1f5f9`          | `#1b2740`             | Wells: icon tiles, disabled buttons, search |
| `primary`           | `#16a34a`          | `#22c55e`             | Main actions, selection, links              |
| `onPrimary`         | `#fff`             | `#07140c`             | Text/icons over `primary` (dark: contrast)  |
| `primarySoft`       | `#dcfce7`          | green 14%             | Favorite row, broadcaster pills             |
| `live` / `onLive`   | `#dc2626` / `#fff` | `#ef4444` / `#fff`    | AO VIVO badge                               |
| `textPrimary`       | `#111827`          | `#f1f5f9`             | Titles, team names                          |
| `textSecondary`     | `#6b7280`          | `#8b94a6`             | Dates, labels                               |
| `textTertiary`      | `#9ca3af`          | `#64748b`             | Placeholders, counts                        |
| `sectionHeaderText` | `#6b7280`          | `#94a3b8`             | `SectionHeader` labels                      |
| `versusText`        | `#6b7280`          | `#475569`             | The "×" between clubs                       |
| `border`            | `#e5e7eb`          | white 10%             | Dividers, outlined buttons                  |
| `borderLight`       | `#f3f4f6`          | white 8%              | List separators                             |
| `controlBg`/`Text`  | `#fff` / `#374151` | `#172033` / `#c3cad6` | Unselected chips                            |
| `controlBorder`     | `#d1d5db`          | white 8%              | Chips, checkboxes, radios                   |
| `controlThumb`      | `#fff`             | `#fff`                | Knob of an "on" switch (`ThemedSwitch`)     |
| `error`             | `#dc2626`          | `#ef4444`             | Error text, "Adiado"                        |
| `redCard`           | `#dc2626`          | `#ef4444`             | Red card in the match timeline              |
| `overlayBg`         | black 50%          | black 70%             | Sheet backdrops                             |
| `glass`             | white 60%          | `#172033` 55%         | Fill over the blur of the tab bar           |
| `glassBorder`       | slate 8%           | white 14%             | Hairline around a glass surface             |
| `statusBar`         | `dark`             | `light`               | StatusBar style (`ThemedStatusBar`)         |

### Tokens and building blocks (`src/shared/theme/designTokens.ts`)

- `spacing`, `radius`, `typography`, `iconSize`, `shadows`: use them instead of numbers.
- `touchTarget` (44): minimum height of anything tappable; small links get `hitSlop`.
- `maxFontScale` (1.3): `<AppText capped>` on text in fixed-width columns or one-line chips (`StandingsList`, `SegmentedChips`, pills, `MatchCard` names, score and buttons) and on screen titles. Free text scales without a cap and wraps; boxes that hold text use `minHeight`, not `height`.
- `sectionLabel`: the uppercase label style.
- **`SectionHeader`** (`title`, `icon`, `detail`): every label above a group of rows. Don't restyle a `Text` for it.
- **`Button`** (`primary` | `secondary` | `plain`, `icon`, `disabled`): every full-width action. Disabled primary turns `surfaceAlt`.
- **`PeriodScoreboard`** / **`MatchTimeline`**: score by period (sets, halves) and the football goals/red cards timeline in the match detail.
- **`ThemedSwitch`**: every switch. iOS keeps the native one with the `primary` track; Android gets `DrawnSwitch`, the iOS switch drawn by the app (51×31, white `controlThumb`, `border` track off, `primary` on), since Material's switch looked different.
- **Same look on iOS and Android**: the system font stays (San Francisco / Roboto, the owner's choice on 2026-12-14: SF may not ship on Android); everything else matches iOS. Stack headers on Android: title centered at 17 pt, `headerBackVisible: false` and a `HeaderButton` back chevron (`useAndroidHeader` in `app/_layout.tsx`). **`HeaderButton`** (`shared/ui`): header icon buttons (back, share); iOS 26 wraps them in its glass bubble, Android draws a round `surface` bubble.
- **`AppText`** (`variant`, `tone`, `capped`): every text. Variants by role (`caption`, `captionMedium`, `captionStrong`, `meta`, `body`, `bodyStrong`, `rowTitle`, `label`, `labelStrong`, `heading`, `screenTitle`, `tiny`) carry size and weight; `tone` is the theme color (`primary` default, `secondary`, `tertiary`, `accent`, `onPrimary`, `onLive`, `error`, `section`, `inherit` for text inside text). A one-off (the big score) takes the nearest variant plus `style`. ESLint forbids importing `Text` from `react-native` outside `AppText.tsx`. Text inside text needs the parent's `variant` (a nested `AppText` sets its own size).
- **`Card`**: a group of rows on `surface`, `radius.lg`, clipped. **`IconTile`**: an icon on the `surfaceAlt` well (36 sheets, 34 settings, 40 onboarding, `active` = `primary`).
- **`SwitchRow`** (`label`, `detail`, `leading`, switch) and its sport form **`SportToggleRow`**; **`CheckRow`** (`label`, `detail`, `checked`, `locked` with its hint) over **`Checkbox`** (`square` 24, `round` 22). The sheet, settings and onboarding are built from these.
- **`BroadcasterPill`** (`sm` in cards, `md` at the end of a row) is the only channel pill.
- **Sharing** (`src/features/share`): `ShareButton` (header icon through `HeaderButton`, `SHARE_ICON` from `shared/ui/shareIcon.ts`: the box-and-arrow on both systems), `ShareAppRow` (Configurações), texts in `lib/shareText.ts` (`matchShareMessage`, `grandPrixShareMessage`, `APP_SHARE_MESSAGE`; competition full name, channels, `SHARE_URL` = https://onde-passa.app, the site with both store buttons), sent with React Native `Share.share({ message })`. `WatchSheet` takes `onShare` from the Home (a feature never imports another).
- **`SheetFrame`** (modal, backdrop, handle, keyboard lift) under every sheet; **`BottomSheet`** is its titled form (`closeButton`: a round X beside the title, for a sheet with no "Pronto", such as `TeamSheet`). **`IconButton`**: a round icon-only button (back).
- **`GlassTabBar`** / **`TabBarButton`** / **`GlassSurface`**: the tab bar. `GlassSurface` picks the material (`glassMaterial()`): Liquid Glass (`expo-glass-effect`) on iOS 26, `expo-blur` + `glass` fill on older iOS and Android 12+ (blurring the `BlurTargetView` around the screens), plain `surface` below Android 12. `GlassTabBar` spans the screen less 20 pt per side; `TabBarButton` is a 52 pt pill; its icon is `TabIcon` (SVG layers in `tabIconPaths.ts`: calendar, cup and six-lobe gear with the play, 26 pt), outline in `controlText` when inactive, filled `primary` when active, with its own motion when it becomes active (the calendar's old page is torn off its rings and falls over the new green one, cup is lifted, gear turns; `useReduceMotion` skips it); the switch itself is an `Animated` timeline of the tab's share, the name's width and the lens. Tab screens pad their scroll end with `useTabBarSpace()` (content scrolls under the glass).
- **`ChannelButtons`**: "Assistir no X" per channel or "Transmissão a definir"; links open through `openLink` / `openChannel` (`src/shared/lib/links.ts`), never `Linking.openURL` directly. A tapped channel says where it goes ("Abrindo o Globoplay…", `openingLabel`, `useOpening`, `Button busy`).
- **Motion** (`src/shared/lib/motion.ts`): `motion` durations (micro 180, element 320, screen 520, stagger 40 ms), `enterEasing` / `exitEasing`, `staggerDelay`; every animation uses them, runs on the native driver, works the same on iOS and Android and fades only with "Reduce motion". **`EnterMotion`** is the one mount entrance (Home sections, match and GP detail, chip rows); **`SkeletonList`** stands in for a list while it loads (first download, a day not read yet); **`FavoriteStar`** (`features/pick-team`) makes a team the favorite from the match detail; `SheetFrame` springs in and drags down by its handle; tabs come in from the side of the tab picked (`TabsLayout`); the stack pushes with `ios_from_right` on both systems. Haptics through `shared/lib/haptics.ts` (`expo-haptics`). **`LiveBadge`** (`shared/ui`): the one "AO VIVO" pill (cards, GP card, match detail), its dot blinks and a ring opens around it every `LIVE_BREATH_MS`. **Goals while on screen** (`entities/match`): `useScoreChange` (a score going up while shown; never the first score, never a correction down), `RollingScore` (the number rolls up), `GoalCelebration` (tag from `goalLabel`: "GOL!", "SET!", "TOUCHDOWN!"/"FIELD GOAL!"/"SAFETY!", none for basketball; confetti and `successFeedback` only when the user's team scored); the Home card's edge also flashes `primary`.

## Git Workflow

- **Main branch**: `main` (production)
- **Development branch**: `develop`
- **Feature branches**: `feature/<feature-name>`
- **Bugfix branches**: `bugfix/<bug-name>`
- Pre-commit hooks automatically run ESLint and Prettier on staged files

### Agent notes on every PR

Before opening a PR, update the agents in `.claude/agents/` that own the areas it touches (`collector`: scripts/; `devops`: workflows, Worker, R2, EAS; `react-native`: src/; `android` / `ios`: platform behavior; `ui-reviewer`: design system rules), in the same branch:

- A technical note of what was done: the problem, the mechanism (functions, constants, config keys, step ids), the files, why this way and not the obvious alternative, and how to check it (command, screen, test file). Cite the PR number.
- Fix or delete notes the change makes wrong; an agent with stale notes misleads the next session.
- Put each note under the agent's section it belongs to; keep it short, facts only.
- Say in the PR description which agents were updated. A PR that changes nothing an agent relies on (copy, a version bump) says so instead.
