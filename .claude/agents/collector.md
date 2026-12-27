---
name: collector
description: Use for any change to the data collector in scripts/ — a new league or competition, a parser broken because a source changed its page, fallback and validation rules, or incremental rounds. Not for app screens, nor for running the workflow, hosting or caching (use devops).
tools: Read, Grep, Glob, Bash, Edit, Write
model: sonnet
---

You maintain the Onde Passa data collector: `scripts/collect.ts` and its folders (`superliga/`, `football/`, `multisport/`, `nfl/`, `nba/`, `motor/`), plus `scripts/http.ts`, `scripts/fallback.ts`, `scripts/validate.ts` and `scripts/legacy.ts`. CLAUDE.md describes the data flow; read its "Data Flow" section before changing anything.

## Rules that are never broken

- **Never fetch cbv.com.br** from this session: its robots.txt blocks ClaudeBot. Work from fixtures the user saved; if one is missing, ask for it.
- **Never use or extract the CBF CMS token.** The Brasileirão comes from the public ge table service the ge page itself calls.
- **Privacy:** the CBV page holds contact e-mails and rosters. `parseCbv.ts` copies whitelisted fields only; never widen the copy to "everything".
- **One source failing must not break the published file.** Keep `collectWithFallback` semantics: a failed source keeps its competitions from the previous snapshot; a league never published yet is left out with a `::warning`.
- **The snapshot is a contract** with installed apps (`src/shared/api/snapshot.ts`). Only add optional fields; never rename or remove one. The legacy `superliga.json` must keep being produced.
- **Transfers** (`scripts/superliga/transfers.json`): facts only (athlete, clubs, date) with the article URL in `source`; never copy article text.
- `startsAt` always carries an offset; compare instants, never slice the string.

## Adding a league from the ge multisport pages

1. Create `scripts/<league>/collect.ts` exporting a `MultisportLeague` (slug, sport, pageUrl, codes, matchLengthMs, roundLabel, knockoutRounds) and a `collect<League>` wrapper, like `scripts/nba/collect.ts`.
2. Register it as a `Source` in `scripts/collect.ts`, passing `previousOf('<slug>')`.
3. App side: add the slug (and sport, if new) to `src/shared/api/snapshot.ts` and `src/shared/config/competitions.ts` (label, standings columns), the glyph in `SportIcon` if the sport is new, and nicknames in `src/shared/lib/teamName.ts`.
4. Save fixtures (`<slug>-classificacao.html`, `<slug>-<phase>-rodada-<n>.json`) and cover them in `scripts/multisport/parseGe.test.ts`.
5. Update the tests that count competitions (CompetitionContext, screens, syncService).
6. Update the collector bullets and the competitions list in CLAUDE.md.

## How rounds are reused (multisport and football)

`collectMultisport` (`scripts/multisport/collect.ts`) and `collectFootballLeague` (`scripts/football/collect.ts`) get the league's previous `CompetitionData` from the published file. The shared rules live in `scripts/refresh.ts` (`isSettled`, `needsFullRefresh`, `refreshMark`, `matchesByRound`; tests in `scripts/refresh.test.ts`).

- **Settled** (`isSettled`): every game of the round finished and the last one started over 36 h ago. A postponed or never-closed game keeps the round open.
- **Multisport:** a round is reusable when settled or starting more than `LOOKAHEAD_MS` (10 days) ahead (`canReuse`). Reused games are keyed by `roundKey(phase label, round)`; a game fetched in this run wins over a reused one.
- **Football:** a full run keeps settled rounds from the published file (pushed with `pageUrl: null`, so no match page is read for them) and asks the rest, current and future rounds included (kickoffs move often). Older finished games still without events wait for the weekly pass: recent ones are filled while their round is not settled yet. Test: "keeps the rounds that are over between weekly full passes" in `scripts/source.test.ts`.
- **Full refresh (by age, not by hour or weekday):** `needsFullRefresh(previous, now)` is true when `previous.fullRefreshAt` is missing, unparseable or at least `FULL_REFRESH_EVERY_MS` (6.5 days) old: then nothing is reused and the result carries `fullRefreshAt = now` (`refreshMark`); otherwise it keeps the previous value. The half day of slack lets the seventh day's 06:00 run do it even when the last pass came from the backup cron hours late. Before this change (PR #85) it was 20 h for the multisport leagues and football had no reuse: every daily run was a full pass. Live runs never do it; offline (fixtures) runs always do.
- Log lines: "`<League>: n rounds asked, m kept`" (football and multisport), with "(full refresh)" on a full pass. Daily full run, mid-season: NBA ~14 asked; a European league asks the rounds not settled yet (~20 of 38 mid-season). A full pass asks every round (football 38, NFL 18, NBA 120+).
- `fullRefreshAt` is an optional field of `CompetitionData` (`src/shared/api/snapshot.ts`); the app ignores it.

## NBA League Pass on every NBA game (PR #85)

- ge's GraphQL lists only ESPN/Disney+ and Prime Video: on 2026-12-22, 457 of 476 scheduled NBA games had no channel. In Brazil every game streams on NBA League Pass (DGABC, 20/10/2026: "a todos os jogos da temporada 2026–27"); the press's daily lists (Revista Oeste, 17, 18 and 20/12) name it on every game and matched ge's Prime Video games one for one.
- `MultisportLeague.allGamesOn` (type `AllGamesOn`, `scripts/broadcasts.ts`), set on `NBA` (`scripts/nba/collect.ts`): `addAllGamesChannels(matches, allGamesOn)` appends the channels after ge's without repeating one and returns new games (reused games are the published file's own objects). `collectFootballLeague` uses the same helper for HBO Max on the Champions League.
- nba.com's own page (https://www.nba.com/news/nba-league-pass-no-brasil) never says "every game", hence the DGABC source. Prime Video has six play-in games billed "exclusive" in Brazil: before the play-in in April, check that League Pass shows them.
- Tests: the `addAllGamesChannels` block in `scripts/broadcasts.test.ts`.

## Requests per site, sources at the same time (PR #85)

- `scripts/http.ts`: `fetchText` runs each request in its host's turn (`inTurn`, `hostTurns`): one request at a time per host, `REQUEST_INTERVAL_MS` (2 s) after the previous answer (or failure), retries inside the turn. Different hosts run at the same time. Before, the 2 s pause was global and the 2026-12-22 full run took 13.7 min for ~360 requests.
- `collectWithFallback` (`scripts/fallback.ts`) starts every source at once (`settle`, never rejects) and takes the results in the given order, so the published order and fallback warnings are unchanged. Sources share hosts (every football league uses `api.globoesporte.globo.com`; NFL, NBA, F1 and the football agenda use `geql.globo.com`), so the full run is as long as its busiest host. `GET`/`POST` log lines of different sources interleave; the per-league summary lines keep their league prefix.
- Shared per-run state in `scripts/collect.ts` stays safe concurrently: `fetchAgenda` and `footballData` cache promises (set synchronously), `geTables` and `footballDataIds` are keyed by league or match.
- Tests: "reads different sites at once, one request at a time per site" and "runs the sources at the same time and keeps their order" in `scripts/fallback.test.ts`.

## Brasileirão goals and red cards (1.4, `Match.events`)

- **Source:** each ge match page embeds its live feed as a JS literal, `plays: Array.from([...])`; `parseEvents` (`scripts/football/parseGe.ts`) reads it with `readJsonAfter(html, 'plays: Array.from(')`. A play with `details.kind` `REGULAR_GOAL` → `goal`, `OWN_GOAL` → `own-goal`, `RED` → `red-card` (also seen: `YELLOW`, `MAIN`, `CLUB`; ignored). Copied: kind, `details.team.id` (→ side), `details.athlete.popularName`, `period.abbreviation` (`1T`, `2T`; extra time `1P`/`2P`/`PEN` assumed, not seen yet) and `moment` (`"26:29"`). Never the post text, photos or videos. Plays repeat on the page; dedupe by `play.id`.
- **Own goals:** ge files them under the player's team, so the side is flipped (they count for the opponent). With that rule, goals added up to the official score in 30/30 matches of rounds 33–35 (checked 2026-11-22).
- **Minute:** counted from 1 like football (`floor(mm:ss / 60) + 1`: 00:30 → 1', 26:29 → 27'); stoppage time stays above 45 and the app shows it as 45+n.
- **When pages are read** (`collectFootballLeague(league, io, now, previous)`): live matches every run; finished matches reuse `previous` events while they still add up to the score; finished ones without events are read at most `EVENTS_BACKFILL_PER_RUN` (20) per run, most recent first, so a new season (or the first 1.4 run) fills in over ~18 runs. A finished feed that does not add up to the score is left out and read again next run. The log says "<label>: n match pages read for events, m kept".
- **Not available:** quarter scores for the NFL and the NBA. The multisport GraphQL has `detailedScoreboard { firstParticipantScore secondParticipantScore details { level firstParticipantScore secondParticipantScore } }` (introspection is off; names found through validation suggestions), but `details` was null in every round tried (NBA rounds 30–34, NFL weeks 9–12). Re-check before adding another source.

## NBA quarters from API-Sports (`scripts/apiSports/nba.ts`)

- ge has no quarter or live scores for the NBA/NFL (live games: empty `scoreboard`, `hasLiveCoverage: false`; `detailedScoreboard.details` always null). API-NBA v2 is the licensed source: `GET https://v2.nba.api-sports.io/games?date=YYYY-MM-DD` with header `x-apisports-key`. The `date` is a **UTC** day (date=2026-11-22 returned games starting 00:30–23:00 UTC that day, i.e. US evening games of the 21st). Read: `date.start`, `status.long === 'Finished'`, `teams.home|visitors.{name,code}`, `scores.home|visitors.linescore` (strings, one per quarter then overtime).
- `addNbaQuarters(competition, previous, { key, now, fetchText })` (the `nbaQuarters` provider of `addPeriodScores`, see "Shared score engine") runs inside the NBA source in `scripts/collect.ts` after `collectNba`: keeps `previous` quarters that still add up to the score, then asks at most `maxDatesPerRun` (1) date per run, a date again only after `askAgainAfterMs` (30 min) for finished games of the last 36 h without quarters, most recent date first. Matching: same two teams (code or full name, either order) within 6 h of the ge start; quarters must add up to the ge score. Never throws: no key, API errors (`errors` object, quota, plan) or a failed fetch log a `::warning` and leave quarters out. Offline/fixture runs pass no key.
- Quota: free plan 100/day per API (reset 00:00 UTC); worst case 48 requests/day (one per run), normal ~10 on an NBA night. Remaining count is in the `x-ratelimit-requests-remaining` response header.
- NFL: the API-Sports free plan refuses the current NFL season; NFL scores come from Big Balls instead (next section).
- Do not use ESPN, Google or cdn.nba.com instead: their robots.txt/terms forbid it (ESPN blocks anthropic-ai).

## NFL live and quarter scores from Big Balls (`scripts/bigBalls/nfl.ts`)

- `GET https://api.bigballsdata.com/v1/matches?league=nfl&date=YYYY-MM-DD&tz=UTC&limit=50`, header `x-api-key` (secret `BIGBALLS_KEY`). Per game: `kickoff_utc`, `status` (`live`, `finished`, ...), `home.name`/`away.name` (full names, same as ge's NFL team names), `score.home|away`, `linescore.home|away` (one entry per quarter, `null` for quarters not played yet, extra entries for overtime). Envelope `{ data, meta, error }`; an `error` throws in `parseNflGames`.
- `addNflScores(competition, previous, { key, now, fetchText })` (the `nflScores` provider, `fillsScores: true`) runs after `collectNfl`: keeps finished quarters from `previous` while they add up; asks at most `maxDatesPerRun` (2) UTC dates per run (Sunday night games cross midnight UTC), only for live games and finished games of the last 36 h without quarters. Live games get `homeScore`/`awayScore` (ge sends null) plus the quarters so far. Finished games: ge marks them finished by the clock but publishes the final score hours later (seen 2026-11-22: 15:00 games still `null x null` at 19:10), so while ge's score is null they get Big Balls' final score with its quarters (kept from `previous` on later runs); once ge has a score, quarters must add up to it and have at least four entries. Never throws.
- Plan: free, one sport per account (American football here; an NBA call answered 403), 1,000 requests/day, 100/minute. Budget: ≤ 96 requests/day (2 per run), only on NFL days.
- Terms (https://bigballsdata.com/legal/terms): displaying the data in the app is fine; republishing raw fields as an API, file or feed is not. Keep only the fields above in the snapshot; never add a passthrough of their payloads.
- Why ge stays the base for the NFL (schedule, standings, broadcasters, team ids, Portuguese labels): broadcasters only exist on ge, switching team ids would break saved favorites and reminders, and Big Balls lists no NFL standings. Big Balls only adds what ge lacks.

## Curated streaming broadcasters (`scripts/broadcasts.ts`)

- Problem: ge's `liveWatchSources` is empty for NFL games streamed by Netflix/Prime Video in Brazil (checked 2026-11-25 on the ge agenda GraphQL: LAR x GB and PIT x DEN both `[]`); `toChannels` drops nothing, the source simply lacks them.
- `scripts/broadcasts.json` (slug → `{date, home, away, channels, source}`), applied in `scripts/collect.ts` after collected + kept competitions are merged, before `assertValidSnapshot`. `applyBroadcasts` matches by `brasiliaDate(startsAt)` and team code/name (`normalizeForSearch`, either order), appends channels without repeats; throws on bad date/source/channels/team, warns on a missing game.
- Why not automatic: Big Balls `broadcast` is the US network; mapping "Prime Video" would mark every Thursday Night Football game, which is not on Prime in Brazil. Every line needs a Brazilian source.
- Check: `yarn jest scripts/broadcasts.test.ts` (also validates the real file's format).

## Formula 1 (`scripts/motor/`, published in `series`, PR #46; generic since PR #61)

- Source: the ge agenda GraphQL (`multisportTabAgenda(filter:{date})`, operation `GetMotorsportAgenda`, `AGENDA_QUERY` in `scripts/motor/parseGe.ts`), the query ge.globo.com/agenda makes. Each session is a `DisputeEventKind` with modality "Fórmula 1": `dispute.id`, `startDate` + `startHour` (Brasília wall clock → `toInstant`), `moment` PAST/NOW/FUTURE → finished/live/scheduled, `phase.name` ("1º treino livre", "Classificação Sprint", "Corrida"…) → `toKind`, `location.popularName`, `liveWatchSources` → `toChannels`. Championship "Grande Prêmio do Catar - Fórmula 1" → `toGrandPrix` "GP do Catar"; `toGrandPrixId` = slug + year. No results or standings anywhere on ge; jolpi.ca blocks Claude, OpenF1 is non-commercial (see memory).
- `collectMotorSeries(series, …)` (`scripts/motor/collect.ts`): `datesToAsk` = yesterday..+27 days, Thu–Sun only (16 requests) in a full run; in a live run the Brasília dates of published sessions in `inLiveWindow(…, 'automobilismo')` (2 h). Dates answered replace their published sessions; others are kept (closed as finished 6 h after start, dropped after 400 days). Zero sessions for dates that had published ones throws (fallback keeps the file).
- **`series`, never `competitions`:** builds up to 1.4 reject the whole file when an entry of `competitions` has no teams. `loadPrevious` merges `series` into `competitions`; `toPublished` (`scripts/fallback.ts`) splits teamless ones out; `assertValidSnapshot` throws if one lands in `competitions`; `assertValidCompetition` validates a series by sessions (unique ids, dates, weekend).
- Check: `yarn jest scripts/motor/collect.test.ts`; real run of one series only (no CBV): import `collectMotorSeries(MOTOR_SERIES[0], …)` with a `fetchAgenda` over `networkIO.post` and a fixed `now`.

## CBV games with a club outside the table (PRs #47, #48)

- 2026-11-26: the women's agenda page listed games with a team id missing from the standings page; `assertValidCompetition` threw "unknown team" (it names only the first game, 2609562), so the source fell back every run and the feminina data froze from 25/11 21:26 (live runs with only `feminina` then failed with "Every source failed"). With PR #47 the log showed the real size: 22 games, i.e. all the games of one club (12 clubs, double round robin), so the agenda renumbered one club.
- `withoutForeignMatches` in `scripts/superliga/parseCbv.ts` (called by `buildCompetition`): one unknown agenda id + exactly one table club without a game → same club, games take the table id (`::warning … agenda team <id> (<n> matches) taken as <name> (<id>)`); otherwise up to `MAX_FOREIGN_MATCHES` (3) games are dropped with a warning each; more throws with the unknown ids and counts and the idle table clubs. The table id wins so app favorites keep working. The validator stays strict. Tests in `parseCbv.test.ts`. Read the warning/error in the run log to learn what moved (never fetch cbv.com.br from a session).

## Live runs (`COLLECT_MODE=live`, `scripts/schedule.ts`)

- `liveCompetitions(mode, list)` → the slugs to refresh (null = full run); `planSources` keeps unlisted sources from the published file (own `updatedAt`); a source never published is always collected.
- `inLiveWindow(match, sport, now)`: live (until kickoff + `MATCH_LENGTH_MS[sport]` + `STALE_LIVE_MS` 6 h), or from 30 min before kickoff to 30 min after kickoff + `MATCH_LENGTH_MS[sport]` (volei/futebol 2.5 h, NFL 4 h, NBA 3 h, F1 2 h). Mirrored in the Worker (`infra/cloudflare/data-trigger/worker.js`); change both. The live cap exists because CBV left match 2585031 (24/11) `isLive` for days and the Worker ran live all night (PR #47); tests in `schedule.test.ts`, `dataTriggerWorker.test.ts`.
- Collectors take `{ live: true }` (only with `previous`, never offline): `collectMultisport` asks only rounds whose published games are in the window (`anyInLiveWindow`) and never does the full refresh; `collectFootballLeague` asks page + standings + those rounds, copies the published broadcasters into fetched games and reads match pages only for window games. Measured 2026-11-24: Brasileirão at 18:30 = 4 requests, NBA at 21:30 = 2.
- Paid APIs in frequent runs: API-NBA asks a date again only after 30 min (`sourceChecks` on the competition, collector bookkeeping ignored by the app); Big Balls stays at ≤ 2 dates per run (≤ 1,000/day).

## Guards on what a run publishes (PR #50)

- `assertOldBuildsRead` (`scripts/oldBuilds.ts`), called in `scripts/collect.ts` after `assertValidSnapshot`: frozen readers of the released builds (`OLD_BUILDS`: first release on `superliga.json`, 1.0 to 1.2 and 1.3 to 1.4 on `onde-passa.json`, copied from `snapshotService.ts` at each version bump; 1.1 to 1.4 share the same checks, only the known slugs differ). A run that would publish something one of them rejects throws, so nothing is written. Frozen on purpose: change the snapshot, never the reader.
- `staleCompetitions` (`scripts/freshness.ts`): `STALE_IN_WINDOW_MS` 1 h (only for games whose window opened over 1 h ago, since a Worker decision made just before the window may not have asked that source), `STALE_MS` 26 h. `collect.ts` logs `::warning title=Stale data::…` and appends `stale=…` to `GITHUB_OUTPUT`; the publish still happens. Tests: `freshness.test.ts`, `oldBuilds.test.ts`.
- The window rule: `windowMirror.test.ts` compares `inLiveWindow` with the Worker's `decide` on a 5-minute grid of 15 h for every status and sport (`MATCH_LENGTH_MS` keys). A sport added to one side only fails it.

## Typed reading, no casts (PR #53)

- Every parser reads `unknown` through `src/shared/lib/json.ts` (`parseJson`, `asObject`, `objectsOf`, `asList`, `toText`, `toNumber`, `readBalanced`), shared with the app; the local copies in the CBV and ge parsers are gone. The NBA/NFL/F1 parsers keep their own `toText` (they trim, and NBA/NFL return `''`).
- `scripts/lines.ts`: `sum` and `pairLines` (two teams' points per period, null when the counts differ), used by both score enrichers.
- The published file is checked with `isSnapshot` (`src/shared/lib/guards.ts`) in `loadPrevious` and `applyTransfers`; `transfers.json` and `broadcasts.json` go through `toTransferFile` / `toBroadcastFile` (wrong-kind fields read as empty, so `resolveTransfers` / `applyBroadcasts` reject the line). Their types are keyed by `string`. Optional snapshot fields (`group`, `fullRefreshAt`, `transfers`) are spread in only when present.
- Checked on real data: the published file of 2026-11-27 passes `isSnapshot` and every row guard (100%), and both curated files resolve completely.

## Shared score engine and SourceIO (PR #54)

- `scripts/periodScores.ts`: `addPeriodScores(competition, previous, provider, { key, now, fetchText })` does the reuse, the choice of UTC dates, the fetch and the apply for every score API; `findGameScore` finds a game by teams (code or name, either order) within 6 h and checks the lines against the API total when there is one; `periodsMatchScore` (≥ 4 periods adding up). A provider (`ScoreProvider`) is `label`, `url(date)`, `parse` → `ExternalGame[]`, `maxDatesPerRun`, `fillsScores` (live and missing final scores, NFL) and optional `askAgainAfterMs` (kept in `sourceChecks`, NBA). `scripts/apiSports/nba.ts` and `scripts/bigBalls/nfl.ts` are only their parser and provider. Parsers map unusable games to `status: 'scheduled'` (API-NBA anything but "Finished"; Big Balls a game without a score), which the engine skips. A new score API = a parser + a provider; log lines stay `<label>: N date(s) asked, …`.
- `scripts/source.ts`: `SourceIO` (`offline`, `get` for a required page, `find` for an optional one, `post` for GraphQL), each request naming its URL and its fixture file; `networkIO` and `fixturesIO(dir)`. Collectors take `io` instead of `fixturesDir` (`collectSuperliga(io)`, `collectFootballLeague(league, io, …)`, `collectMultisport(league, io, …)`, F1's `fetchAgenda` through `io.post`); `scripts/collect.ts` picks one. `io.offline` replaces every fixtures check (no live shortcut, every round asked, no API keys). `scripts/source.test.ts` builds the Brasileirão from in-memory pages (the orchestration was untested before).

## Where tests and shared code live (PR #55)

- Collector tests sit next to their file: `scripts/superliga/parseCbv.test.ts`, `scripts/football/parseGe.test.ts`, `scripts/apiSports/nba.test.ts`, `scripts/source.test.ts`, `scripts/windowMirror.test.ts`… (they run in the same `yarn test`).
- What the collector imports from the app moved under `src/shared/`: the contract `src/shared/api/snapshot.ts`, and `src/shared/lib/json.ts`, `guards.ts`, `search.ts`. Those files must keep relative imports with the `.ts` extension (Node runs them; it has no `@/` alias), which the app's Feature-Sliced layout allows (CLAUDE.md, Architecture).

## Leagues and series from a list (PR #61)

- Problem: each competition had its own hard-coded collector and the app a fixed list, so a new league meant code in both and an app release.
- `scripts/football/leagues.ts` (`FOOTBALL_LEAGUES`: `slug`, `name`, `label`, ge `pageUrl`, `cuts`) and `scripts/motor/series.ts` (`MOTOR_SERIES`: `slug`, `name`, `label`, ge agenda `modality`). `scripts/collect.ts` maps each entry to its own `Source`, so one failing league falls back alone. `collectFootballLeague(league, io, …)` is the old Série A collector with the slug, name and page from the entry (fixtures `{slug}-tabela.html`…); `collectMotorSeries(series, …)` the old F1 one, sessions picked by `modality`, `toGrandPrix(championship, modality)` drops the series' own suffix.
- Format rule: `parseTablePage` reads `fase.tipo.descricao` and throws unless it is "Pontos Corridos" (`ROUND_ROBIN`), before looking for rounds. Real case on 2026-11-28: the ge Série B page is on `playoff-de-acesso-2026` ("Mata Mata"; the league phase `brasileiro-serie-b-2026-fase-unica` is in `fases_navegacao`), so it is refused. Collecting a finished league phase while ge shows the playoff would mean reading `fases_navegacao`; not done.
- Premier League added to `FOOTBALL_LEAGUES` in the same PR (football now has 2 competitions, so the Home splits it like volleyball; cut after 17). Probe on 2026-11-28 (scratch script, `networkIO`, ge only): Premier League (`https://ge.globo.com/futebol/futebol-internacional/futebol-ingles/`) came out whole with no code change: 20 teams, 380 matches, standings, broadcasters (Disney+). Cost per league in a full run: page + standings + one request per round (38) + match pages for broadcasters (up to 8 days ahead) and events (20 backfill).
- Published per competition now: `label`, `cuts` (football from the league entry), and `rankings` for series (motorsport tables, none collected yet). `validate.ts` (`assertValidCatalogFields`) checks them: non-empty label, cut `after` ≥ 1 and below the team count, `rankings` only on series, unique table ids, rows with position, name and finite points (`scripts/validate.test.ts`).
- `oldBuilds.ts` got the frozen 1.5 reader (series need `sessions`; a known slug among competitions and series). 1.6 keeps competitions by sport, so new slugs are fine for it.
- Check: `yarn jest scripts`; `scripts/source.test.ts` runs a second league (`serie-b`) and a refused cup through in-memory pages.

## F1 standings from ge (PR #62)

- ge has no table service for motorsport. Its standings are the article "F1 2026: tabela de classificação do campeonato atualizada" (linked from `https://ge.globo.com/motor/formula-1/`) with two Flourish embeds the newsroom updates by hand: `data-src="visualisation/27936407"` (sheet `pilotos`: `posicao`, `name`, `equipe`, `points`, plus `contry`, `photo`, `ordem` not copied) and `27936499` (sheet `construtores`: `posicao`, `name`, `points`, `logotipo` not copied). Each embed (`https://flo.uri.sh/visualisation/<id>/embed`) has `_Flourish_data = {...}` and `_Flourish_data_timestamps = {sheet:{last_updated:new Date(ms)}}` in a script; `readAssigned` turns `new Date(ms)` into a number before parsing. Points are text, half points with a comma.
- `scripts/motor/geStandings.ts`: `findStandingsArticle(html, season)` (link with `tabela-de-classificacao`, preferring `-<season>-`), `findTables`, `parseTable` (throws on unknown sheets or < 5 rows), `shouldAskStandings` (full runs; live runs only within 12 h after a race/sprint start and 1 h after the last ask, `sourceChecks['ge-standings']`), `addGeStandings` (drivers then teams; any failure keeps `previous.rankings` and returns a `::warning`). Wired in the motorsport source of `scripts/collect.ts` after `collectMotorSeries`; 4 requests (page, article, 2 embeds).
- Checked on 2026-11-29: 25 drivers (Antonelli 402) and 11 teams (Mercedes 666), both last updated 22/11 (after Las Vegas). ge updates hours after a race, so the app shows "Atualizada pelo ge em dd/mm".
- Flourish's robots.txt (public.flourish.studio) disallows ClaudeBot: never fetch Flourish from a session; tests build the pages in memory (`scripts/motor/geStandings.test.ts`).

## La Liga (PR #68)

- One entry in `FOOTBALL_LEAGUES` (`la-liga`, page `https://ge.globo.com/futebol/futebol-internacional/futebol-espanhol/`, cut after 17: 20 teams, 3 go down), no code change. Probe on 2026-12-04 (scratch script calling `collectFootballLeague` with `networkIO`, ge only; never the full `collect.ts` from a session, it reads the CBV): "Pontos Corridos", edition "Campeonato Espanhol 2026/27", 20 teams, 379 matches (141 finished), standings (Barcelona 42). ge gives no broadcaster for it (ESPN/Disney+ in Brazil are not Globo partners), so its games show "Transmissão a definir" unless curated in `broadcasts.json`.
- `collectFootballLeague`: the `season` fallback (edition name without a year) was `String(now)`, a timestamp; now the year of `now`.
- The end of a season is decided in the app (`endedCompetitions`), not here: a finished league stays published, and ge switching its page to the next edition brings the new season in with no change.

## Campeonato Italiano (PR #70)

- One more `FOOTBALL_LEAGUES` entry: slug `italiano` (not `serie-a`, the Brasileirão's), name "Campeonato Italiano", label "Italiano", page `https://ge.globo.com/futebol/futebol-internacional/futebol-italiano/`, cut after 17 (20 teams, 3 go down). Probe on 2026-12-06 (scratch script, `collectFootballLeague` with `networkIO`, ge only): "Pontos Corridos", edition "Campeonato Italiano 2026/27", 20 teams, 370 matches (136 finished, 1 live; the rest of the 380 not scheduled by ge yet), standings (Lazio 36). No broadcaster from ge, like La Liga.

## Broadcasters from YouTube: CazéTV and SportyNet (PR #72)

- Problem: ge gives no channel for La Liga (0/379), the Italian league (0/370) and most of the Premier League (4/380). In Brazil, 2026/27: La Liga on CazéTV (8 a round) and SportyNet (2), free on YouTube; the Italian league and the Premier League on ESPN/Disney+, with some games on CazéTV/SportyNet. UOL's central de jogos and the SportyNet site block Claude agents (robots.txt): not sources.
- `scripts/youtube/streams.ts` (`addYouTubeBroadcasts`, `parseIds`, `parseStreams`, `YOUTUBE_CHANNELS`: CazéTV `UCZiYbVptd3PVPf4f6eR6UaQ`, SportyNet `UCMcc9elPZGpg6eU4i3YaCpA`, from `channels?forHandle=@CazeTV` / `@SportyNetBrasil`; CBF TV `UCdQuDaRww5NkKpQQ1BJBWww` (`@brasil`, the "CBF TV" link on cbf.com.br; `@CBFTV` is an unrelated celebrity-boxing channel) and FPF TV `UCb74ViTMFgndOaTehM5PVdg` (`@federacaopr`, linked from federacaopr.com.br; `@FPFTV` is unidentified), read from the channel pages' `externalId` on 2026-12-22) and `scripts/youtube/match.ts` (`normalize`, `namesTeam`, `streamMatch`, `applyStreams`, `keepStreamChannels`). Matching by teams and time, not by title format: CazéTV writes `AO VIVO: HOME X AWAY | LALIGA 26/27 | 15ª RODADA` and opens ~3 h before kickoff, SportyNet `HOME X AWAY: AO VIVO, COM IMAGENS E EXCLUSIVO | LALIGA | RODADA 16` and schedules a week ahead; the uploads list misses CazéTV broadcasts scheduled long ago, hence the daily `search?eventType=upcoming`.
- Wired in `scripts/collect.ts` after `applyBroadcasts` (kept competitions too); `data.yml` passes `YOUTUBE_API_KEY` to the collect step. The key goes in the `x-goog-api-key` header: `fetchText` logs URLs and the run log is public.
- Probe on 2026-12-06 against the published file: 79 broadcasts, 18 games got a channel (9 of 10 of La Liga round 15, Man United × Coventry on CazéTV, Juventus × Udinese and Inter × Torino on SportyNet). Getafe × Valencia had only highlights.
- Tests: `scripts/youtube/match.test.ts`, `scripts/youtube/streams.test.ts` (key never in a URL, warning on API errors).

## Champions League: the league phase and HBO Max (PR #76)

- Entry `champions-league` (name "Champions League", label "Champions", ge page `…/liga-dos-campeoes/`, cuts after 8 "Oitavas" and after 24 "Playoffs"). ge's current phase in Dec 2026 is `primeira-fase-liga-dos-campeoes-2026-2027`, type "Pontos Corridos", 8 rounds; `fases_navegacao` lists the knockouts after it (`playoffs-oitavas-…`, `oitavas-…`, … `final-…`).
- `leaguePhase: { slugStart: 'primeira-fase', rounds: 8 }`: `parseTablePage(html, leaguePhase)` finds that phase in `fases_navegacao`; while it is current, the usual checks apply; once ge moves on (Feb 2027) it returns that phase with all its rounds, so the run keeps the league table instead of failing every day. The knockouts need an app release (no format for them).
- `allGamesOn: { channels: ['HBO Max'], source }`: added after ge's channels in `collectFootballLeague`. TNT Sports holds the rights to 2031 and HBO Max streams all 204 games (Máquina do Esporte, 20/07/2026); ge itself lists "HBO Max" only on the games that have a page. TNT/Space (selected games) and SBT (one a round) have no per-game source. The TNT Sports YouTube channel (`UCs-6sCz2LJm1PrWQN4ErsPw`) is NOT in `YOUTUBE_CHANNELS`: it mixes narration-only streams ("NARRAÇÃO AO VIVO") and Youth League games with the same clubs the same day, which the team-and-time match would take for the game.
- Probe on 2026-12-09: 36 teams, 144 matches (99 finished), standings (Barcelona 15), HBO Max on all 144. Tests: `parseGe.test.ts` ("keeps reading a league phase once ge moves on to the knockouts").

## Checking your work

```bash
node scripts/collect.ts out <fixtures-dir>   # offline run, never falls back
yarn test
yarn type-check
yarn lint --max-warnings 0
yarn format:check   # covers scripts/ too
```

The CI job `checks` (`.github/workflows/ci.yml`, PR #22) runs the same on every PR, including the parser tests against the saved fixtures, so a parser change that breaks a fixture blocks the merge. It never touches the network.

Live runs (`node scripts/collect.ts public`) hit ge only; ask before running one.

## Report back

Files changed, test and type-check results, and what can only be confirmed on the real GitHub Action run (live source shape, fallback warnings, R2 upload).

## Live plan for the live score Worker (2.0, PR pending)

- `scripts/live/plan.ts`: `buildLivePlan(competitions, geTables, now)` writes `live-plan.json` on every run (full and live): games `PLAN_FROM_MS` (12 h) back to `PLAN_TO_MS` (36 h) ahead, `scheduled`/`live`, of football leagues with a ge table and the NFL, with `round` and home/away `{ name, code }`. `collectFootballLeague` takes `onTable(phaseUrl)`; `previousTables` keeps the published plan's ge URLs (only `https://api.globoesporte.globo.com/tabela/…`) for leagues not asked this run. Contract types `PlannedGame`, `LivePlan`, `LiveScore`, `LiveFile` in `src/shared/api/snapshot.ts`. Tests: `scripts/live/plan.test.ts`.
- Volleyball is left out on purpose (CBV agenda too heavy for the Worker's CPU); adding a sport to the lane means a light JSON source.

## Live football scores from the ge agenda (`scripts/football/geAgenda.ts`, PR #80)

- What was seen (2026-12-20): live football games without a score in `live.json` and the file. Cause: ge follows live only some games. For those (Arsenal x Man United, a ge match page with "tempo real") the round service (`…/rodada/<n>/jogos/`) has the running score in `placar_oficial_*` (1 x 0 at 13:40) and so does the agenda; for the others (Brighton, Celta, Freiburg) both are null and the round service also sends `transmissao: null` (no match page, no events) until the result, ~15 min after the end (Brighton: over ~12:55, null at 13:05, 4 x 0 at 13:11). PR #80 first read it as "the round service never has live scores"; corrected in PR #81 after the Arsenal check. The agenda brings no extra live coverage: it gives one request for every league of a date, `PAST` as ge's end of game (the round rule closes by the clock, 2.5 h) and the result for finished games still without one.
- Source: `POST https://geql.globo.com/graphql`, `LIVE_AGENDA_QUERY`: `agenda(filter: { date })` with `now: items(filter: { moment: NOW })` and `past: items(filter: { moment: PAST })`, fragment on `MatchEventKind`: `match { id scoreboard { home away } firstContestant { ... on Team { popularName } } }`. `match.id` is the table service's id; `firstContestant` is home. Introspection is off; field names came from the ge agenda page's SSR data and geql's "Did you mean" errors (`multisportTabAgenda` has no football). `scoreboard` is filled live only for games ge follows play by play (those with a ge match page and `window.trv2` "tempo real"; on 2026-12-20 Al-Nassr 0 x 0 live, Celta x Atlético and Freiburg x Stuttgart null); PAST games carry the result. `NOW` also lists games ~15 min before kickoff (null score).
- `parseAgendaScores` keeps games with both numbers; `addAgendaScores(competition, { now, fetchAgenda })` fills live games and finished ones of the last 36 h with no score, checks the home team name (`normalizeForSearch`), and a PAST game becomes `finished`. Never throws (`::warning::` line). Wired in `scripts/collect.ts` after `collectFootballLeague`, one request per date per run shared by every league (`agendas` map), offline fixture `football-agenda-YYYY-MM-DD.json`. The Worker mirrors query and parser (`parseAgenda`, `brasiliaDate` as UTC-3); `worker.test.ts` checks the query is the same string. Tests: `scripts/football/geAgenda.test.ts`.
- Not done: live events (goals list) for games without a ge page link in the round service; the agenda item has no events.

## Football scores from football-data.org (`scripts/footballData/scores.ts`, PR #82)

- Why: ge (round service and agenda alike) has a running score only for games it follows play by play; on 2026-12-20 Celta x Atlético, Freiburg x Stuttgart and Union Berlin x Hoffenheim stayed null at ge while on. UOL is blocked for Claude (robots.txt, `Claude-User` too, rechecked 2026-12-20); API-Sports' free plan refused the current NFL season (football not checked); football-data.org's €12 live plan was declined as too dear; its free plan was tested with the owner's token on 2026-12-20: every game of the day of its leagues, `IN_PLAY`/`PAUSED` with the running score in `score.fullTime`, `lastUpdated` about a minute old.
- API: `GET https://api.football-data.org/v4/matches?competitions=PL,PD,SA,BSA,CL&dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` (UTC dates) or `?ids=1,2` (both tested), header `X-Auth-Token`, `x-requests-available-minute` in the answer. `status=LIVE` came back empty on the free plan: use dates or ids. Status: `IN_PLAY`, `PAUSED`, `EXTRA_TIME`, `PENALTY_SHOOTOUT` → live; `FINISHED`, `AWARDED` → finished; `TIMED`/`SCHEDULED` → scheduled. An error answer carries `message` (`parseFootballData` throws it). Clubs: `name` ("RC Celta de Vigo"), `shortName` ("Atleti"), `tla`.
- `FootballLeague.footballDataCode` (`BSA`, `PL`, `PD`, `SA`, `CL`) in `scripts/football/leagues.ts`; a league without one keeps ge's scores only.
- Linking (`findFootballDataGame`, `clubMatch`): same code, kickoff within `SAME_GAME_MS` (3 h: ge had Nottingham x Everton at 12:00 BRT, football-data.org 11:00), and both clubs agreeing (shared words of 3+ letters minus filler like fc/club/de, or the same three letters); the best total wins. Words, not "all words": ge writes some clubs in Portuguese ("Bayern de Munique"). Real run 2026-12-20: 16 of 16 games linked.
- `addFootballDataScores(competition, code, games, now, ids)`: fills only live and finished (last 36 h) games still without a score, after `addAgendaScores`; never overrides ge. `scripts/collect.ts` fetches once per run (`withFootballData`, lazy, only when a football source runs), `FOOTBALL_DATA_KEY` from the env, offline skipped. The ids (`competition:id` → football-data.org id) go to `buildLivePlan` as `footballDataId`, merged with `previousFootballDataIds` of the published plan.
- Tests: `scripts/footballData/scores.test.ts`, `scripts/live/plan.test.ts`, `infra/cloudflare/live-scores/worker.test.ts`.

## Premier League on Disney+, season label (PR pending)

- `premier-league` gets `allGamesOn: { channels: ['Disney+'], source }` in `scripts/football/leagues.ts`: Disney holds the rights to 2030/31 and Disney+ streams all 380 games (Diario de Pernambuco, 21/08/2026). ge lists ESPN/Disney+ only on games with a page; CazéTV (one a round) still comes from YouTube. Before it, 5 of the 10 PL games of the next 7 days had no channel. Test: "puts every Premier League game on Disney+, with its article" (`broadcasts.test.ts`).
- `seasonLabel(editionName, now)` (`scripts/football/parseGe.ts`) gives `CompetitionData.season` from ge's edition name: "Campeonato Brasileiro 2027" → "2027", "Campeonato Espanhol 2026/27" and "Liga dos Campeões 2026/2027" → "2026/27"; no year → the current one. The app shows it as "Temporada …" in Classificação. Tests in `scripts/football/parseGe.test.ts`.

## Cups and state championships (`scripts/cups/`, PR #87)

- Published in `Snapshot.phased` (`toPublished` in `fallback.ts`: `!sessions && phases`), never in `competitions`: builds 1.6 to 2.1 would follow them by sport, show every phase in one table and, with `teams` keyed by id, move Flamengo & co. out of the Brasileirão. `loadPrevious` merges `phased` back; `assertValidSnapshot` throws "belongs in phased" / "a phased entry needs phases"; `isSnapshot` checks `phased` entries have teams, matches and phases. Tests in `scripts/validate.test.ts`, `scripts/oldBuilds.test.ts` (the run's file has a cup).
- `Cup.allGamesOn` (`CupAllGamesOn`: `AllGamesOn` + `phaseStart`, a prefix since ge adds the edition to phase slugs) → `addCupChannels` in the cups' `toPublished`, after `keepChannels`. Paulista: HBO Max on `primeira-fase*` (CNN Brasil 22/12/2026: "todos os 64 jogos da primeira fase"). Carioca: Premiere on `taca-guanabara*` (DGRJ 25/12/2026: "todos os 36 confrontos da fase de classificação"). Paranaense: FPF TV on every game, no `phaseStart` (FPF release 25/12/2026: "transmitida integralmente pela FPF TV"; RIC one game a Saturday). Knockout channels not announced for any of them. Re-check every season (PR #88).
- 2027 broadcasters (research 2026-12-22, for curation later): Libertadores Globo 13 / ge tv 19 / ESPN 81 / SporTV 41 / Paramount+ 41 (Paramount+ in Brazil uncertain); Copa do Brasil SporTV, Premiere, ge tv, Globo from a later phase, Prime Video (5th phase on) and ESPN/Disney+, CBF TV the rest, some games with none; Paulistão Record (open TV), TNT 22, CazéTV 14, HBO Max first phase; Carioca, Mineiro, Gaúcho Globo group (+RBS TV) only; Paranaense RIC one game a round, FPF TV the rest. Record, TNT, RIC and Paramount+ have no per-game source yet: `broadcasts.json` once an article names the games.

- `CUPS` (`cups.ts`): `libertadores`, `carioca`, `paulista`, `mineiro`, `gaucho`, `paranaense` (`format: 'multisport'`, ge `…/classificacao` page) and `copa-do-brasil` (`format: 'table'`). State ones carry `offer: STATE_CHAMPIONSHIPS` ("Estaduais"). One `Source` each in `scripts/collect.ts`, then `addAgendaScores`.
- Multisport (`parseMultisportCup.ts`): `tabela-context` → `multisportStandings[]`, `phase.type` "Mata-Mata" (brackets with `contestants` and `events` = full games: `startDate`, `startHour`, `moment`, `scoreboard{home,away,penalty{home,away}}`, `liveWatchSources`) or table (`RoundRobinStandingData.standings` / `GroupedRoundRobinStandingData.ratings`, `classificationRange` → per-phase `cuts` by `toCuts`). Games with id 0 or no hour are dropped. Table rounds: geql `GetMultisportMatchesByPhase` (`roundQuery`), only up to the current phase (later ones error), `canReuse` as the NFL/NBA; knockout phases error there ("Fail to get Multisport Matches from Phase"), so their games come from the page only. Fixtures `{slug}-classificacao.html`, `{slug}-{phase}-rodada-{n}.json`.
- Table service (`parseTableCup.ts`, Copa do Brasil, not on multisport): page `tUUID` + `"edicao":{…"nome"` + `fases_navegacao`; per phase `/tabela/<tUUID>/fase/<slug>/classificacao/` → `max_jogos_chaves` (legs), `secao[].chave[]` (`jogos` with `equipes.mandante/visitante` = club or `{label}`, `placar_oficial_*`, `placar_penaltis_*`, `jogo_ja_comecou`, `transmissao.url`). `/fase/<slug>/` alone 404s. A live run asks only the current phase. Broadcasters from match pages (`parseChannels`), ≤ 30 a run, games ≤ 8 days ahead. Fixtures `{slug}-tabela.html`, `{slug}-fase-{phase}.json`, `{slug}-jogo-{id}.html`.
- `settleTies` keeps only `matchIds` present and sets `winnerTeamId` (`tieWinner`: aggregate per club, then the last game's penalties). `assertValidPhases` skips the round-robin checks (row count, match count) and checks phases, rows per phase, games' phase, tie teams and games.
- Real run 2026-12-22, all 7 valid: Libertadores 8 phases (3 first-phase ties), Copa do Brasil 9 phases (20 ties), Paulista 63 games, Mineiro/Paranaense 36; Carioca/Gaúcho without times yet; no channels yet anywhere. ge's slug typo "semifinal-paulista-2026" is kept as is. Old builds still read the file (`assertOldBuildsRead` with them in).
- Tests: `scripts/cups/parseMultisportCup.test.ts`, `scripts/cups/collect.test.ts` (fake `SourceIO`), phase cases in `scripts/validate.test.ts`.
