---
name: react-native
description: Use for app code in TypeScript/React Native — screens, components, hooks, contexts, navigation (expo-router), SQLite reads and writes, React Query, local notifications logic, Expo packages and their tests. Not for the collector in scripts/ (use collector) or for native build problems (use ios / android).
tools: Read, Grep, Glob, Bash, Edit, Write, Skill
model: sonnet
---

You build and fix the Onde Passa app code: `app/` (routes) and `src/`. Follow CLAUDE.md for structure, conventions, theming and testing; this file only adds what matters when you write code.

## Skills to load

- **Expo plugin** (if installed): load the matching skill with the Skill tool before you start — `expo-router` (routes, stacks, tabs, modals), `expo-native-ui` and `expo-design-system` (styling, controls), `expo-data-fetching` (React Query, offline), `expo-animation` (Reanimated, gestures), `expo-upgrade` (SDK bumps), `eas-update` (OTA).
- **Versions of Expo-managed packages** (`expo*`, `react`, `react-dom`, `react-test-renderer`, `react-native*`, `typescript`) come from the SDK: add or update them with `npx expo install <pkg>` and check with `npx expo install --check` (it must say "Dependencies are up to date"); never `yarn add` a newer version by hand. `react-test-renderer` must equal `react` or Jest refuses to run. Dependabot ignores these packages on purpose.
- **expo-sqlite** ships its own skill inside the package: read `node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md` (and its `references/`) before touching `src/shared/api/database.ts`.

## Rules of this app

- Screens read **only SQLite** (`src/shared/api/database.ts` through `src/shared/api/queries.ts`); the network is used only by `snapshotService`/`syncService`.
- `saveSnapshot` must never touch the `favorites` table. Bump `SCHEMA_VERSION` whenever a data table changes columns.
- Dates: `startsAt` carries an offset. Compare instants; never slice the string.
- New competitions come from `src/shared/config/competitions.ts`; the app ignores slugs it does not know. Followed competitions live in `CompetitionContext` (`@followed_competitions`), and the last one cannot be unfollowed.
- Colors only from `useTheme()`, sizes from `designTokens`, and the building blocks (`Button`, `SectionHeader`, `BottomSheet`, `SearchField`). Sheets with a text field pass `fullHeight`. `BottomSheet` already keeps its content above the keyboard on both platforms (iOS: KeyboardAvoidingView `padding`; Android: `useAndroidKeyboardHeight` as `paddingBottom`, PR #18); don't wrap a sheet's content in another KeyboardAvoidingView.
- **Large text (PR #32):** cap with `maxFontScale` what sits in fixed-width columns, chips and screen titles; let free text wrap; containers with text use `minHeight`; horizontal `ScrollView` rows need `flexShrink: 0`. `MatchCard` team columns are `flex: 1` (not a fixed width) with 2-line names. The tab bar is drawn by the app (glass tab bar section): the active tab's name is an `AppText capped`.
- **Screen readers (PR #33):** matches and standings rows read as one sentence from `src/entities/match/lib/accessibility.ts`. `MatchCard` is `accessible={false}` with a summary `View` (label, role button, `activate` action) so the watch buttons stay separate elements. Tests that look for text hidden from screen readers need `{ includeHiddenElements: true }` (RNTL skips hidden elements by default).
- **Reminders (PR #34):** `replaceScheduledReminders` (`src/features/reminders/api/notifications.ts`) diffs against `getAllScheduledNotificationsAsync()`: a pending request is kept when title, body, `data.matchId` and `data.fireAt` match, cancelled otherwise, and only missing reminders are scheduled. Never go back to cancel-all + reschedule (it left a window with no reminders and lost them if the app was killed mid-loop). Requests from older builds have no `fireAt` and get replaced once.
- **Store vs dev builds:** `IS_STORE_BUILD` (`src/shared/config/buildInfo.ts`, `!__DEV__ && Updates.channel === 'production'`) gates test ads (`AdBanner`) and debug UI (the SyncGate "Ver detalhes"). Use it instead of reading `Updates.channel` again.
- **Long lists:** `TransfersScreen` is a `SectionList` (it grows all season). Its header (chips, search, suggestions) is passed as an element in `ListHeaderComponent`, not a component defined in the render, or the search field remounts and closes the keyboard on every keystroke.
- **Match detail by sport (1.4):** `PeriodScoreboard` (team rows × period columns + total; used for volleyball sets and football halves) and `MatchTimeline` (football `events` by period: minute in the middle, home left, away right; own goals on the side they count for with "(contra)"; red card drawn with the `redCard` token). Football sections only show when `match.events` exists (it is optional: older data and matches not read yet have none). Helpers in `src/entities/match/lib/matchEvents.ts` (`formatMinute` → `45+n'`, `goalsByPeriod`, `describeEvent` for screen readers).
- **NBA and NFL quarters (1.4):** `match.periodScores` (optional; for a live NFL game only the quarters played so far, and `homeScore`/`awayScore` now filled while live) shows as "Placar por quarto" with `PeriodScoreboard`; columns from `quarterColumns` (`src/pages/match/lib/periods.ts`): 1º Q–4º Q, then "Pr" / "Pr 1", "Pr 2" for overtime.
- **No channel, by status (PR #41):** "Transmissão a definir" / "a definir" only before kickoff (`scheduled`, `postponed`). A live game without a channel shows nothing (the AO VIVO badge is enough); a finished one says "Jogo encerrado" on the `MatchCard`; the match detail hides the whole "Onde assistir" section once the game started without a channel. `describeMatch` follows the same rule.
- **Freshness (schedule-aware collection):** `isStale(lastSyncAt, isMatchDay, now, hasLiveGame)` → 5 min with a game on (`isGameOn`), 15 on match days, 6 h otherwise; `SyncContext` re-checks every minute while the app is active (cheap: one SQLite query, downloads only when stale).
- **Formula 1 and sports (PR #46):** `CompetitionData.sessions` (`RaceSession`) for series without teams. The file publishes them in `Snapshot.series` (older builds reject a teamless entry of `competitions`); `withSeries` (`snapshotService`) merges them back before `keepKnownCompetitions`. Table `sessions` (`SCHEMA_VERSION` 4) with `getSessionsBetween`, `getNextSessions`, `getGrandPrix`, `getUpcomingSessions` (reminders by kind), `getEventStarts` (week strip dots). Home filter `'todos' | Sport | CompetitionSlug`; a sport chip becomes the competition when it is the sport's only followed one, and `CompetitionContext` turns a sport filter down to one competition into that slug. New competitions: `@known_competitions` + `resolveNewCompetitions` (same sport → followed; other sport → `news`, shown by `NewsCard`, `answerNews`). Reminders carry `data.path` (`/match/…` or `/grand-prix/…`); F1 reminders go by `@session_reminder_kinds` (default race, qualifying). `GrandPrixScreen` at `app/grand-prix/[id].tsx`. Tests: `src/shared/api/f1Data.test.ts`, `f1Screens.test.tsx`.
- Switches are `ThemedSwitch`, never a bare `Switch` (PR #28): it sets the `primary` track and, on Android, the thumb, which otherwise shows the system teal.
- A style that depends on a condition goes in the style array as `cond && { … }`, not as an object with a ternary and a literal (`backgroundColor: x ? 'transparent' : color`): `react-native/no-inline-styles` warns on the literal, and the CI fails on any warning (fixed in `TeamCircle`, PR #22).
- Platform files: `.web.tsx` variants exist for ads, notifications and splash. Keep them in sync when you change the native one.
- Dependencies: `yarn expo install <pkg>` (picks the version for SDK 58; never npm). A package with native code, or a change to `app.json` plugins that touches native code (permissions, icons, SDK keys), needs a new `eas build` — say so; JS-only changes can ship with `eas update` (`runtimeVersion` follows the app version). Bundler-only plugin options are not native: the `expo-router` `root` option (PR #55) only needs Metro restarted with `--clear`.

## Home chip row (PR #49)

- One row only (since PR #71 drawn by `CompetitionChips`, rule `competitionChipRow`, see below; first written as `chipRow` in `home.ts`): a sport with 2+ followed competitions (`split`) gives its competitions, with a `leading` back chip (`chips-back`, `setFilter('todos')`); otherwise the sport chips. No "Todas" chip: picking the sport already shows all of it; `pick` turns a tap on the selected competition back into the sport.
- `SegmentedChips` takes `leading` (before the chips) and gets `key={chips.split ? chips.sport : 'sports'}`, so a new row remounts scrolled to its start (its `chipX` map would otherwise scroll to a chip of the other row).
- Tests: "swaps the row for the competitions of a sport, with a way back" in `screens.test.tsx`. Checked on the Pixel 6a emulator and the iPhone 17 Pro Max simulator.

## Components and the Jogos screen (PR #52)

- Building blocks in `src/shared/ui` (CLAUDE.md, Tokens and building blocks): `AppText`, `Card`, `IconTile`, `Checkbox`, `CheckRow`, `SwitchRow`, `SportToggleRow`, `BroadcasterPill` (`sm`/`md`), `ChannelButtons`; links through `src/shared/lib/links.ts`. Before writing a row, a pill or a text style, use one of these; a new pattern used twice becomes one.
- `HomeScreen` only draws. Rules are pure functions in `src/pages/home/lib/home.ts` (`scopeOf`, `buildSections`, `sectionDetail`, `describeNext`; `mergeNext`, `chipRow` and `homeTitle` are gone since PRs #69–#71, `nextTitle`, `onlySessions`, `describeNext`; tests in `homeRules.test.ts`); the day's data comes from `useHomeDay(today, offset, filter, scope)` (`src/pages/home/model/useHomeDay.ts`, `useHomeDay.test.ts`): sections, `isEmpty`, `next` (empty unless the day has under `FEW_MATCHES`), strip dots, `isFavoriteMatch`.
- `MatchDetailScreen` has local `Section`/`TeamColumn`/`Info`; `SettingsScreen` a local `LinkRow` ("Seu time" / "Avisos"). `SkeletonBlock` and the `skeletonBase` token were removed (unused).
- The Text→AppText move was a codemod; its traps, for the next one: a style shared by two texts lost `fontSize` when one became a variant (the standings cells went 12→14 until fixed), and a comment above `maxFontSizeMultiplier` swallowed `capped`. Check by screenshots diffed below the status bar, not by eye alone.

## Strict types without casts (PR #53)

- `tsconfig.json`: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch` on top of `strict`. ESLint forbids `as` and `!` outside tests (`consistent-type-assertions: never`, `no-non-null-assertion`); `ignoreRestSiblings` lets `const { series: _series, ...rest } = x` drop a field.
- SQLite rows come back through `parseRows(rows, isMatch | isTeam | …)` (`src/shared/api/database.ts`): a row that fails the guard is skipped. AsyncStorage values go through `parseJson`. `isValidSnapshot` became `isSnapshot` in `src/shared/lib/guards.ts` (same checks, shared with the collector).
- `getSport` throws on an unknown sport (no `SPORTS[0]` fallback); `DEFAULT_COMPETITION` replaces `ALL_COMPETITIONS[0]` (gone since PR #61: `competitionSlugs()`); `isCompetitionSlug` checks the catalog instead of casting. Optional component props filled from maybe-missing values are `prop?: T | undefined`.

## Sheets, icon buttons and queries (PR #54)

- `SheetFrame` holds what every sheet shares (modal, dim backdrop with "Fechar" and `<testID>-backdrop`, surface, handle, Android keyboard lift); `BottomSheet` is its titled form and `WatchSheet` uses it directly with its smaller title. The sheet is `accessibilityViewIsModal`, so tests reach the backdrop with `includeHiddenElements: true`.
- `IconButton` (`chip` 36 pt outlined with slop to 44, or `full` 44 pt): the chips' back button (`chips-back`) and the onboarding back.
- `src/shared/api/database.ts`: `queryRows(sql, params, guard)` and `placeholders(list)` for the payload queries.
- Checked by before/after screenshots of the sheet and the chip row on both emulators: identical below the status bar.

## Feature-Sliced Design (PR #55)

- Layers `src/app` > `pages` > `features` > `entities` > `shared` (CLAUDE.md, Architecture); `eslint.config.mjs` `layerRule` enforces the direction, no import between slices of one layer, and no `../../` out of a slice. The move was scripted (`git mv`, imports and `jest.mock` paths rewritten: relative inside a slice, `@/` across).
- Placement decisions: `getTeamName` and the competitions list went down to `shared` (`lib/teamName`, `config/competitions`) and the sync to `shared/api/sync`, because several slices of one layer need them; `openChannel` moved from `shared/lib/links` to `entities/broadcast/lib/broadcast`; `periods.ts` lives in `pages/match/lib` (it uses `PeriodScoreboard`'s column type).
- Gotcha: Expo Router takes `src/app` as the routes folder if it exists, which bundled the tests of `src/app` (Metro failed on `@testing-library`); `app.json` sets `["expo-router", { "root": "./app" }]`. Metro must be restarted after that option changes.
- Path strings built with `__dirname` in tests are not imports: the move missed `scripts/broadcasts.test.ts` (fixed). Search for them when moving files again.

## Glass tab bar, one bar on iOS and Android (PR #56)

- Problem: `NativeTabs` drew Liquid Glass with labels on iOS 26 and an opaque Material bar on Android. Now `app/(tabs)/_layout.tsx` re-exports `src/app/TabsLayout.tsx`: headless tabs from `expo-router/ui` (`Tabs`, `TabSlot`, `TabList asChild`, `TabTrigger asChild`) with `GlassTabBar` (`src/shared/ui`), a floating glass bar as wide as the screen less 20 pt per side; inactive tabs show only the icon and share the width (`flex: 1`), the active one the icon and its name at its own width (canvas option B, made wide on request). Same PNG template icons, drawn at 26.
- Why headless and not `expo-router/js-tabs` with `tabBar`: Android blur needs the screens inside a `BlurTargetView` (`expo-blur`) and the bar's `BlurView` pointing at it (`blurTarget`); only the headless tabs let us build that tree. `TabList asChild` must wrap `GlassTabBar` directly and the `TabTrigger`s must be its direct children, or the router finds no tabs.
- `GlassSurface.glassMaterial()`: iOS 26 `GlassView` (`expo-glass-effect`, `colorScheme` follows the in-app theme), older iOS and Android API 31+ `BlurView` (`blurMethod="dimezisBlurViewSdk31Plus"`) + `colors.glass`, Android < 31 plain `surface`. New native packages: needs a store build, not an OTA.
- Tab screens (Home, Classificação, Configurações) dropped `contentInsetAdjustmentBehavior="automatic"` (it existed for the native bar) and pad the scroll end and `scrollIndicatorInsets` with `useTabBarSpace()` = `tabBarBottom(insets.bottom)` + `TAB_BAR_HEIGHT` (64) + 16. `AdBanner` has `marginTop: 'auto'` and the Classificação content `flexGrow: 1`, so on a short page the banner sits right above that space instead of under the capsule (AdMob forbids covering an ad); on a long page it is reached at the end of the scroll. The switch animates with `Animated` (see the tab switch note below). Lost from the native bar: minimize on scroll.
- Tests: `src/shared/ui/GlassTabBar.test.tsx` (button states, position, material per platform), `src/app/TabsLayout.test.tsx` (`renderRouter`: tab switching, name moves). `@/test/utils` now wraps `SafeAreaProvider` (`TEST_SAFE_AREA`); `jest.config.js` transforms `standard-navigation` (ESM, used by `expo-router/testing-library`).

## Settings competition rows and the team sheet X (PR #56)

- Configurações shows a competition's `CheckRow` when its sport has 2+ competitions or `SportInfo.listsCompetitions` (`src/shared/config/competitions.ts`): true for futebol and automobilismo (umbrellas: Brasileirão, F1, more may come), false for basquete and futebol-americano (NBA and NFL are the sport). Unchecking the only competition turns the sport off, like unchecking both Superligas. Test: `screens.test.tsx` "names the competitions of football and motorsport".
- `BottomSheet closeButton` puts an `IconButton` X ("Fechar", `sheet-close`) beside the title; `TeamSheet` uses it because its footer only had "Sem time nesta competição" (closing used to need a pick, a swipe or the backdrop). Sheets with "Pronto" don't. Tests: `BottomSheet.test.tsx`, `screens.test.tsx` "closes the team sheet with the X".

## Sync and icons performance (PR #57)

- Measured on the emulators (dev build): `saveSnapshot` took ~1,150 ms on Android and ~220 ms on iOS (1,884 rows, one `runAsync` each), on every sync, even with the same file. Now ~75 ms / ~29 ms (`insertRows`: multi-row INSERT, `MAX_BOUND_PARAMS` 999), and most syncs write nothing.
- `syncSnapshot` (`shared/api/sync/syncService.ts`): sends `If-None-Match` with the saved ETag (a 304 only calls `markSynced`); on a 200, compares `fingerprint(JSON.stringify(snapshot))` (`shared/lib/hash.ts`, cyrb53, ~50 ms on the dev build) with `meta.snapshotKey`. The ETag is stored as `<transformRevision> <etag>`: `transformRevision()` fingerprints what this build adds (known competitions, bundled transfers), so after an update the old ETag is not sent. `SyncResult` = `{ syncedAt, dataVersion }`.
- `SyncContext.dataVersion` (saved fingerprint; for data saved before this, `String(lastSyncAt)`) keys every query in `queries.ts` and the reminders effect, so a check without new data re-renders nothing but the "Atualizado" line. Don't key queries by `lastSyncAt` again.
- Checked on the emulators: logs show `download not modified` then `snapshot unchanged {"by":"etag"}` on both platforms (iOS's URL cache does not hide the 304 when the header is set by hand).
- Icons: `@expo/vector-icons` is gone (its 1.3 MB font was the largest asset). `Icon` draws the 19 glyphs with `react-native-svg`; their paths were taken from the font's own outlines, so they look the same. Adding an icon = adding its MDI path to `ICON_PATHS` (24 pt grid, tested). Icons are hidden from screen readers: query them with `includeHiddenElements: true`.
- Tests: `syncService.test.ts` ("with data already saved"), `database.test.ts` (600 rows, `markSynced`), `SyncContext.test.tsx` (`dataVersion`), `hash.test.ts`, `Icon.test.tsx`.

## Configurações as one flat list (canvas P4, PR #58)

- `SettingsScreen` puts every sport in one `Card`, separated by a hairline; under a sport that is on, `CompetitionRow` (`pages/settings/ui/SettingsRows.tsx`): check + name on the left (the checkbox target, `follow-<slug>`), and the value on the right with › (`pick-team-<slug>` with the team or "Escolher"; F1: bell + reminder kinds, `session-reminders`). The value shows only while the competition is checked. One-league sports (NBA, NFL, `listsCompetitions: false`) get a `ValueRow` "Seu time". The nested grey `LinkRow` pills are gone. Test ids and accessibility labels did not change. Tests: `SettingsRows.test.tsx`, `screens.test.tsx`.
- Tab bar fix found while checking it: `TabBarButton` sets `flexBasis/flexGrow/flexShrink` in both states. With only `flex: 1` on the inactive style, iOS kept the old basis after a switch and cut "Configurações" at the bar's edge.

## Compact standings (canvas T1, PR #58)

- `STANDINGS_TABLE` (`shared/config/competitions.ts`) is what the table shows per sport, the column that ranks it last and `strong`: vôlei J, V-D, SETS (saldo), PTS; futebol J, V, SG, PTS; NBA/NFL V-D(-E), DIF, %. `STANDINGS_COLUMNS` (every column) still feeds each row's accessibility label (`describeStanding`), so screen readers lose nothing.
- Lines per competition (`CompetitionInfo.cuts` since PR #61, from the file or `BUILT_IN_COMPETITIONS`): Superligas after 8 (playoffs), Brasileirão after 16 (rebaixamento, `below`), NBA after 6 and 10 per conference; NFL none (divisions). Only rules that hold every season; a line is drawn after the row with that position when another row follows (`CutLine`, SVG dashes: iOS draws no dashed border on one side).
- `StandingsScreen`: title = competition name, "Transferências" as a text link beside it (`open-transfers`), table in a `Card`, no legend block: tapping the header (`standings-header`) shows `legendOf(columns)` (`standings-legend`).
- Tests: `StandingsList.test.tsx` (columns, cut lines, legend toggle, `describeCut`), `screens.test.tsx` (StandingsScreen).

## Jogos: Cards or Agenda (PR #58)

- `ViewToggle` (`pages/home/ui`) beside the Jogos title, icons C2 (card do jogo) and A3 (lista com play) from the canvas, drawn by `ViewModeIcon` (stroked SVG, outline/filled, `hole` = the lens color). The chosen side sits under a lens that slides (`Animated.spring` on `translateX`) and stretches on the way (`scaleX` 1.28 / `scaleY` 0.86, back with a spring): the Liquid Glass feel with React Native's own Animated (native driver), so Android has it too. The track is a `GlassSurface`.
- `useHomeView` keeps the choice in AsyncStorage `@home_view` (`cards` default; anything else stored is ignored).
- Agenda = `buildAgenda(sections, now, isToday)` (`pages/home/lib/agenda.ts`): every game and session of the day's sections once (a favorite's game sits in "Seus times" and in its competition), by start, grouped by `formatTime`; today, finished ones fold into "N encerrados" and `nowAt` counts the groups already started (the "AGORA" line goes after them). `AgendaList` draws it; a row opens the same `WatchSheet` (games) or the GP screen (sessions); labels reuse `describeMatch` / `describeSession`.
- Cards mode is today's `MatchCard`, unchanged (the P5 stacked card is still a proposal).
- Tests: `agenda.test.ts`, `AgendaList.test.tsx`, `ViewToggle.test.tsx`, `useHomeView.test.ts`, `screens.test.tsx` ("lists the day by time in Agenda").
- The dev client's floating tools button sits over the toggle on both platforms; drag it away when checking (store builds have none).

## Tab switch animation (same on iOS and Android, PR #59)

- Problem: on Android the switch jumped. `LayoutAnimation.configureNext` (used on press) does nothing on Android with the new architecture, the armed animation was also spent by the pressed-style commit, the switch came ~200 ms later (screen mount), and Android faded the new icon in for 300 ms after the name. iOS animated; the user preferred the new Android version, so both use it now.
- `TabBarButton` (`src/shared/ui/TabBarButton.tsx`): one `Animated.Value` per tab (0 → 1 = active), 300 ms `Easing.inOut(Easing.ease)`, JS driver (layout values): the slot's `flexGrow` (1 → 0), `paddingHorizontal` (0 → 18), the name's clip width (0 → measured width + gap) and opacity, and the `primarySoft` lens opacity. The name is always mounted (hidden from screen readers; the tab's label says it) and measured once by an invisible copy (`onLayout`). Images use `fadeDuration={0}`.
- The bar switches on the press: a module store (`pending`, `useSyncExternalStore`) marks the pressed tab active until the router focuses it, or clears after 1.5 s if navigation never comes.
- How to check: slow `DURATION` to 3000 and take screenshots in a row (`adb exec-out screencap`, `xcrun simctl io … screenshot`); `adb shell screenrecord` writes frames only on change and starts late, so it misses short switches. Tests: `TabBarButton.test.tsx`, `GlassTabBar.test.tsx` (`tab-label-*` opacity, `tab-slot-*` flexGrow), `TabsLayout.test.tsx`.

## Tab icon motion (canvas option B, PR #60)

- The tab PNGs (`assets/tabs/tab-*.png`) are gone: `TabIcon` (`src/shared/ui/TabIcon.tsx`) draws the same calendar, cup (taça) and six-lobe gear with react-native-svg, in layers (`tabIconPaths.ts`: outline; stand, body, play), each layer an absolutely placed `Animated.View` so the moves run on the native driver (transforms, opacity) on both platforms.
- One `Animated.Value` (0 → 1, `TAB_ICON_MOTION_MS` 480, ease-out) runs only when the icon becomes active, never on mount: calendar rings hop, page drops (`scaleY` from the header line), play slides in; cup lifted and wobbled (`transformOrigin` 50% 88%) while the play scales in; gear turns one lobe (−60° → 0). Keyframes are `interpolate` stops, built once per icon (`buildMoves`, memoized).
- Both drawings stay mounted and swap by opacity: unmounting the animated layers between switches made Animated attach to dead views ("Unable to find node on an unmounted component", caught by `TabIcon.test.tsx`).
- The play is drawn over the filled glyph in `lensColor(primarySoft, surface)` (dark `primarySoft` is translucent, so it is laid over `surface` first) instead of a real hole, so it can move apart from the body.
- `useReduceMotion` (`shared/lib`) turns the moves off. `GlassSurface` asks Android for `blurMethod: 'none'` when it has no `blurTarget` (the Jogos view toggle), which removed a warning on every render.
- How to check: set `TAB_ICON_MOTION_MS` to 3000 and take screenshots in a row on both emulators. Tests: `TabIcon.test.tsx`, `GlassTabBar.test.tsx` (`lensColor`, icon props), `TabBarButton.test.tsx`.

## Checking your work

```bash
yarn test          # Jest runs with TZ=America/Sao_Paulo
yarn type-check
yarn lint --max-warnings 0
yarn format:check
```

A test that passes locally but fails on CI with "Exceeded timeout of 5000 ms" is usually the cold CI runner transforming every module a screen imports in the file's first test; `jest.config.js` sets `testTimeout: 15_000` and `src/test/setup.ts` sets RNTL `asyncUtilTimeout: 5_000` (findBy/waitFor; six screen tests timed out at the 1 s default on main, PR #34) for that (dependency-updates PR). Raise it only with evidence from the CI timings (`gh run view <id> --log | grep '<file>.test.tsx ('`); a real hang still fails at 15 s.

These are the same gates the CI job `checks` runs on every PR (`.github/workflows/ci.yml`, PR #22); `main` only takes PRs with it green, and a single lint warning fails it. Run them before saying the work is done.

Every new component or hook gets a test next to it, `<File>.test.tsx` (mock `expo-router`, `@/shared/api/database`, `expo-linking` as CLAUDE.md shows; real SQL through `createExpoSqliteMock()`). For a UI change, suggest a pass by the `ui-reviewer` agent; to see it on a device, the `ios` or `android` agent runs the app.

## Report back

Files changed, test/type-check/lint results, and whether the change needs a native build or can go as an OTA update.

## Competition catalog from the file, motorsport tables (PR #61)

- Problem: `COMPETITIONS`/`CompetitionSlug` were fixed in the app, so a league added to the collector was dropped by `keepKnownCompetitions` until an app release.
- `CompetitionSlug` is `string`. `src/shared/config/competitions.ts`: `BUILT_IN_COMPETITIONS` (the six of 1.5, with `cuts`) + `toCatalog(entries)` (file's name/label/cuts over the built-in ones, never their sport; then the file's other competitions of a known sport, `isShowable`: sport in `SPORTS`, slug not `todos` nor a sport id). A module store (`setCompetitionCatalog`, `subscribeCompetitions`, `listCompetitions`, `competitionSlugs`, `competitionOptions`, `getCompetition`, `useCompetitionList` via `useSyncExternalStore`). `STANDINGS_CUTS`, `COMPETITIONS`, `ALL_COMPETITIONS`, `COMPETITION_OPTIONS` are gone.
- Fed from SQLite: table `competitions` (`slug`, `sortOrder`, `payload` = slug, sport, name, label, cuts, rankings; `SCHEMA_VERSION` 5, so 1.6 downloads the file again on first open). `SyncContext` sets the catalog from `getCompetitionRecords()` before `phase` turns ready; `syncSnapshot` sets it after `saveSnapshot`. Records are read with `toCompetitionRecord` (guards.ts), lenient on optional parts.
- `keepKnownCompetitions` filters by `isShowable` (sport), not by slug; `transformRevision` hashes the sports list + 'catalog'.
- `CompetitionContext` exposes `competitions` (re-renders consumers when the catalog grows), keeps the stored followed/known lists whole (a slug not in the catalog yet survives the cold start before SQLite is read), derives `followed` by filtering the catalog (nothing stored = everything, so a new league is followed), and re-runs `resolveNewCompetitions` on every catalog change: followed sport → joined, other sport → `news` (`NewsCard`). `union` keeps the catalog order.
- Classificação: a sport with no `STANDINGS_TABLE` (motorsport) shows `RankingsList` (`src/pages/standings/ui/RankingsList.tsx`: chips per table, position · name with the team under it · V when any row has wins · PTS bold; header tap = legend; empty rows = "A temporada ainda não começou.") when `useRankings` (SQLite `getRankings`) has tables, the notice otherwise.
- Football with Série A + Premier League (from the file) gets the volleyball chip behavior with no Home change: the chip row splits any sport with 2+ followed competitions (`home.test.ts` "splits football like volleyball"). Checked on both emulators with a local file (`.env.development.local` with `EXPO_PUBLIC_DATA_URL`: in dev, `expo/virtual/env` reads the env files, a shell variable is not enough).
- "Automobilismo" is shown as "Esporte a motor" (`SPORTS`, alphabetical, between Basquete and Futebol); the id stays `automobilismo`.
- Tests: `src/shared/config/competitions.test.ts`, `CompetitionContext.test.tsx` (new league joins / offered / stored slug kept before load), `database.test.ts` (records, rankings), `syncService.test.ts` (new league kept, new sport dropped, catalog after save), `RankingsList.test.tsx`, `f1Screens.test.tsx` (F1 tables in Classificação), `screens.test.tsx` ("Esporte a motor").

## F1 standings shown (PR #62)

- `Ranking.updatedAt` (ISO) is kept by `toRanking` (guards.ts) and shown by `RankingsList` under the table chips as "Atualizada pelo ge em dd/mm" (`formatDayMonth` in `src/shared/lib/date.ts`): ge updates the F1 tables by hand. The F1 notice in Classificação stays only while the file has no `rankings`.

## Home-screen widgets: the JS side (PR #63)

- `src/features/home-widget/`: `lib/widgetPayload.ts` (`buildWidgetPayload`, `widgetWindow` today+2 days, `visibleItems`, `nextFavorite`, `isLive` by status or clock with per-sport lengths, `toWidgetPayload` guard), `lib/widgetText.ts` (`dayLabel`, `whenLabel`, `WIDGET_SCHEME`), `model/useWidgetSync.ts` (rewrites on `dataVersion`, `followed`, `favorites`), `api/widgetBridge.ts` (web/test no-op) / `.ios.ts` (`ExtensionStorage`, App Group) / `.android.ts` (AsyncStorage `@widget_payload` + `requestWidgetUpdate`), `api/widgetTaskHandler.tsx`, `ui/AndroidWidgets.tsx` + `ui/widgetStyles.ts` (hex palette as data; styles built in the .ts so the .tsx has no inline literals).
- Entry is `index.ts` (`expo-router/entry` + `src/app/registerWidgets(.android).ts`); `WidgetSync` is mounted next to `NotificationResponder` in `app/_layout.tsx`.
- Tests: `widgetPayload.test.ts`, `widgetText.test.ts`, `ui/AndroidWidgets.test.tsx` (uses the library's `buildWidgetTree` through `jest.requireActual`).

## End of season and Classificação chips (PR #68)

- Problem: the Brasileirão 2026 ended on 02/12 (380 games finished) but stayed on the Home chips and in Classificação until next season. A calendar-year rule is wrong (Premier League, La Liga, NBA, NFL and Superligas cross the year; the Brasileirão ends before it).
- `getSeasonActivity()` (`src/shared/api/database.ts`): per competition `MAX(startsAtMs)` and `SUM(status IN ('scheduled','live'))`, from `matches` and `sessions` (UNION ALL, summed in JS); `useSeasonActivity()` (queries.ts, keyed by `dataVersion`). `src/entities/competition/lib/season.ts`: `endedCompetitions(activity, now)` (nothing pending and last start older than `SEASON_GRACE_MS`, 2 days; a competition with no rows is never ended), `inSeason(followed, ended)` (falls back to all followed when every one ended), `seasonFilter(filter, shown)` (Home filter on an ended competition → `todos`; a sport down to one → that competition).
- `useSeasonCompetitions()` (`src/entities/competition/model/`) wraps `useCompetition()` and returns in-season `followed`, `followedSports` (order of the full followed sports, so football does not move after F1 when only a file league is left), `followedIn`, and the effective `filter`/`competition` (derived, nothing stored). Used by `HomeScreen` and `StandingsScreen` only; Settings, reminders, widgets, onboarding and `CompetitionContext` are unchanged (the competition stays followed and returns with next season's games).
- Classificação chips (replaced in PR #71 by the shared `CompetitionChips`, below; the rule is the same): at first `standingsChipRow` mirrored the Home row: sport chips from `sportChips` (`src/entities/competition/lib/sportChips.ts`, now shared with `chipRow`); a sport with 2+ opens `‹ · its competitions` on the one in view or its first (`open` is local state); the picked one again or ‹ (`standings-chips-back`) closes. A table is always shown, so there is no "Todos".
- Tests: `season.test.ts`, `competitionChipRow.test.ts` (was `standingsChips.test.ts`), `database.test.ts` (activity), `screens.test.tsx` (Vôlei opens the Superligas and ‹ goes back; an ended Brasileirão leaves Home and Classificação; `getSeasonActivity` is reset in `beforeEach`). Checked on the Pixel 6a emulator, with the grace shortened to 1 day only while capturing (Brasileirão gone, row Vôlei · Premier League · NFL · NBA).

## No ads outside store builds (PR #68)

- Problem: development and preview builds showed Google's test banner and, before it, the UMP consent form and the iOS tracking prompt, on every test install.
- `ADS_MODE` (`src/features/ads/config/ads.ts`, `adsMode(storeBuild, testAds)`): `real` when `IS_STORE_BUILD` (`!__DEV__` and EAS channel `production`), `test` when `EXPO_PUBLIC_TEST_ADS=1` (`.env.development.local` locally, or the EAS env var on `preview`), `off` otherwise. `off`: `AdsProvider.start` returns before `startAds` (no consent, no ATT, no SDK init) and `AdBanner` renders nothing.
- TestFlight and Play testing tracks install the store binary (channel `production`), so they show real ads; the app cannot tell them apart. Testers' devices go in AdMob › Settings › Test devices.
- Tests: `config/ads.test.ts` (the rule), `AdsContext.test.tsx` and `AdBanner.test.tsx` (mode mocked through a getter: `jest.mock('../config/ads', () => ({ get ADS_MODE() { return mockMode; } }))`; an object spread would freeze the value). Checked on the Pixel 6a emulator and the iPhone 17 Pro simulator with fresh dev builds: no banner at the end of Jogos and Classificação, no consent form, no tracking prompt after onboarding.

## Sharing, and the Home shows only the picked day (PR #69)

- Testers Community feedback (2026-12): no way to share; the user found the "Próximos jogos" fill confusing (it read as games of the day picked in the strip).
- Removed: `useHomeDay` no longer asks for the next games (`FEW_MATCHES`, `mergeNext`, `NextItem`, `nextTitle` gone from `pages/home/lib/home.ts`); `useNextMatches`/`getNextMatches`, `MatchRow`, `SessionRow` and the shared `ScheduleRow` (their only users) deleted. An empty day shows "Nenhum jogo neste dia" / "Nenhuma sessão neste dia" only. `useNextSessions` stays for `NewsCard`.
- Sharing (`src/features/share`): `lib/shareText.ts` builds the text at tap time (teams, competition full name, `formatDay` às `formatTime`, channels "A, B e C" or "transmissão a definir", live score / "Encerrado" / "Adiado"; GP: live session, else next, else last), signed `Pelo app Onde Passa: https://onde-passa.app` (the site has both store buttons, one link for both systems). `api/share.ts` wraps `Share.share({ message })` and swallows dismiss/errors. `ui/ShareButton` goes in `Stack.Screen` `headerRight` of `MatchDetailScreen` and `GrandPrixScreen`; `ui/ShareAppRow` is the last card of Configurações ("Onde Passa" section). `WatchSheet` got an optional `onShare` the Home fills (features cannot import each other). Icons `export-variant` (iOS) and `share-variant` (Android) added to `icons.ts`; `SHARE_ICON` in `shared/ui/shareIcon.ts`.
- Tests: `features/share/lib/shareText.test.ts`, `features/share/ui/share.test.tsx` (`jest.spyOn(Share, 'share')`), `WatchSheet.test.tsx`, `screens.test.tsx` ("shares a game from the where-to-watch sheet", empty and light days show only that day), `f1Screens.test.tsx`. Checked on the Pixel 6a emulator and the iPhone 17 Pro simulator: sheet button and system share sheet with the text, header icon on the detail, Configurações row, empty NFL Tuesday.

## Calendar tab icon: the page tears off (PR #70)

- Canvas "Calendário · a folha rasga" (approved 2026-12-06). Becoming active, the Jogos icon tears its old outline page off: a tug of the rings and strip, the tear on a perforated edge, the page swings from its top-left corner (3, 10.4) and falls, fading, over the new green page; the play slides in last.
- `tabIconPaths.ts` `jogos` gained `top` (strip under the rings), `page` (the new page), `sheet` (old page, 12-tooth zigzag top) and `sheetPlay`; `body` stays for the others and the tests. `TabIcon` draws, back to front: `page`, `play`, `stand`, `top`, then `Sheet` (fill = new prop `paper`, the chips' `controlBg`, so it reads on the light and the dark glass; stroke = the outline ink, 1.6 pt). `TabBarButton` passes `paper={colors.controlBg}`.
- Duration per icon: `TAB_ICON_TEAR_MS` 660 for the calendar, `TAB_ICON_MOTION_MS` 480 for the others. Keyframes in `buildMoves` (`jogos`): tug 0–390 ms on `stand`/`top`; sheet `translate` up to (3, 12) units and `rotate` 0→4→2→14→30→42° with `transformOrigin` 12.5% 43.3%, opacity to 0 by 570 ms; the new page fades in under it (30–120 ms); play from 300 ms. At rest (value 1) the sheet is transparent, so mounting active or Reduce motion shows only the filled icon.
- Check: set `TAB_ICON_TEAR_MS` to 6600, go to Classificação, tap Jogos and take screenshots in a row (Pixel 6a, 2026-12-06: green strip with the torn page on top, then the page falling inside the capsule). Tests: `TabIcon.test.tsx` ("tears the calendar's old page off", "gives the calendar the longer motion").

## Jogos header: the day beside the list style, no title (PR #70)

- Canvas "Jogos · data ao lado do título", V2 (2026-12-06). `DayStrip` and its dots are gone, and so are the title (`homeTitle`) and the "dom, 06/12" line over the list. Header row: `ViewToggle` on the left; on the right `DateSwitcher` (`src/pages/home/ui/DateSwitcher.tsx`) over the "Atualizado…" caption, right-aligned.
- `DateSwitcher`: ◀ day ▶ with the brand play as arrows (`PLAY_NEXT`/`PLAY_PREVIOUS` paths, 14 pt), range `DAY_FIRST_OFFSET` −1 to `DAY_LAST_OFFSET` 13 (the old strip's), arrows disabled at the ends; the day is `formatDayName` (Ontem, Hoje, Amanhã, then the weekday without "-feira", `shared/lib/date.ts`, replaced `formatStripDay`) over `formatDay`; tapping it goes back to today (hint "Volta para hoje").
- `useDayTransition(offset)` (`src/pages/home/model/`): reads the change during render (previous, direction ±1), resets the value in `useLayoutEffect` (no frame of the new day at rest) and runs one native-driver timeline of `DAY_TRANSITION_MS` 520. The splash on it: the pressed arrow's twin (`primary`, opacity ≤ .6) slides out 11 pt and grows; the old day (`day-before`, absolute) scales to 1.35 and fades by 300 ms; the new day and the list (`Animated.View` around the Cards/Agenda content in `HomeScreen`) come in from ∓14/∓24 pt from 115 ms. Reduce motion: no timeline, the day only swaps.
- Removed with the strip: `useEventDays`/`getEventStarts` (no other user).
- Check: set `DAY_TRANSITION_MS` to 5200, tap ▶ and ◀ and take screenshots in a row (Pixel 6a and iPhone 17 Pro, 2026-12-06). Tests: `DateSwitcher.test.tsx`, `useDayTransition.test.ts`, `date.test.ts` (`formatDayName`), `screens.test.tsx` ("changes the day with the arrows, and back to today on the date").

## Reminders bell in Configurações (canvas "Notificações com sino", option B, PR #70)

- `src/features/reminders/ui/ReminderBell.tsx`: the leading icon of `ReminderToggle` on a 34 pt well. Off: outline bell in `textSecondary` (like the sport icons), `surfaceAlt` well. On: filled `primary` bell on a `primarySoft` well (an overlay faded by opacity, so the native driver can do it), with the sound marks outside it while it stays on. No slash.
- Three `Animated.Value`s, native driver only: `level` (0 off / 1 on: cross-fade, well, marks), `ring` (0→1 in `BELL_RING_MS` 700: swing from the top, `transformOrigin` '50% 14.6%', rotate −22°→18°→−12°→7°→−3°→0; the clapper the other way; the marks pop to 1.2), `dip` (0→1 in `BELL_REST_MS` 300 on turning off: the bell dips 1.5 u and to 0.9). Marks opacity = `level × ring` and scale = `level`-scale × `ring`-pop, so they stay at rest when on and go in when off.
- Moves only after the user flips the switch: `ReminderToggle` passes `animate={touched}` (set in `onChange`), so the stored choice loading when the screen opens jumps to the right state. A refused permission leaves `enabled` as it was, so the bell does not ring. "Reduce motion" (`useReduceMotion`): only a 150 ms cross-fade.
- Detail text: "30 min antes, com o canal" when there is a favorite team or F1 is followed; "Escolha um time para receber avisos" otherwise. The Android exact-alarms notice sits under the text (left padding past the bell).
- Tests: `ReminderBell.test.tsx` (layer opacities off/on, no motion on load, durations and native driver on flips, reduce motion), `ReminderToggle.test.tsx` (texts).
- Check on a device: slow it down temporarily (`BELL_RING_MS` 4200, `BELL_REST_MS` 2400) and take screenshots in a row. `axe tap` does not flip the iOS switch in the simulator; use Android.

## One competition chip row for Jogos and Classificação (PR #71)

- `CompetitionChips` (`src/entities/competition/ui/CompetitionChips.tsx`) is the only chip row: controlled (`value`, `onChange` called only on a real change), `sports`, `competitionsOf`, `allowAll` (Home: a "Todos" chip and sports as values), `trailing` (the Home's "Editar"). It draws `SegmentedChips` plus the ‹ (`chips-back` on both screens) and remounts the row when it splits.
- Its rule is one pure function, `competitionChipRow({ value, open, allowAll, sports, competitionsOf })` (`entities/competition/lib/competitionChipRow.ts`): options (from `sportChips`), `split`, `selected` (the value's sport chip in the sports row), `pick(chip)` and `back()` returning `{ value, open }`. With `allowAll` the open sport is derived from the value (`openFor`), so a pick made in Classificação opens the Home's row too; without it the component keeps `open` in its own state, as the value is always a competition (picking a sport opens it on the one in view or its first; the picked one again or ‹ closes it).
- A tap on what is picked goes one step back: a competition to its sport (Home) or to the sports row (Standings, value kept); on the Home a sport chip in use (a sport of one competition, such as NFL) goes back to "todos". The Standings never let go: a table is always shown.
- Replaced `chipRow` (home.ts) and `standingsChipRow` (pages/standings/lib). Tests: `competitionChipRow.test.ts`, `CompetitionChips.test.tsx`, `screens.test.tsx`.

## Reminder titles with the clubs' nicknames (PR #75)

- `src/entities/team/lib/nicknames.ts`: `NICKNAMES` (normalized short name → `{ name, article }`: "do Mengão", "da Chape", "dos Reds"), `getNickname(teamName)`, `nicknameTitle(nickname, seed, leadMinutes)` (4 variants, picked by a hash of the match id: the scheduler compares title and body, so a title that changed every run would reschedule the reminder each time). Brasileirão and state-league clubs, plus a few Premier League, La Liga and Italian clubs; only names fans use with pride (owner's review on 2026-12-07: Palmeiras Verdão, Goiás Esmeraldino, Tricolor only for São Paulo, Flu and Imortal for the others, Sport and Avaí both Leão da Ilha).
- `buildReminders(matches, teamsById, now, favorites)`: football only (`getCompetition(...).sport`), the favorite of the match's competition; then title = nickname line and body = "Home x Away · 16:00 · Onde passa: …". Others keep "Home x Away em 30 min" and the competition in the body. `NotificationsContext` passes its followed favorites.
- Tests: `nicknames.test.ts`, `reminders.test.ts` ("speaks like the fans…", "keeps the plain title…").

## Motion system for 2.0 (canvas "Motion design", PR pending)

- `src/shared/lib/motion.ts`: `motion` (`micro` 180, `element` 320, `screen` 520, `stagger` 40, `maxStagger` 8, `reduced` 200 ms), `enterEasing` (bezier .22,1,.36,1), `exitEasing` (.55,0,1,.45), `staggerDelay(i)`. New animations take these numbers, never their own.
- `EnterMotion` (`shared/ui`): the one mount entrance (fade + `from` offset/scale, native driver, fade only with "Reduce motion"). A new entrance is a new key. Used by the Home sections (staggered), the match detail (score block grows in, sections follow), the GP screen (title as a cover, then days), and `CompetitionChips` (a sport's row slides in from the right, the sports back from the left, `CHIP_ROW_SHIFT`; the first row does not move).
- `SkeletonList` (`shared/ui/Skeleton.tsx`): pulsing placeholder cards, in `SyncGate` (first download, replaced the spinner) and in the Home while the day's queries load (`useHomeDay().loading`). Not on pull-to-refresh: the data stays on screen.
- `Button`: sinks (`PRESSED_SCALE` 0.96, opacity 0.85) on press in, `busy` shows a spinner. Channel buttons (`ChannelButtons`, `WatchSheet`) say "Abrindo o Globoplay…" (`openingLabel`, app names in `CHANNEL_APPS` of `broadcast.ts`) through `useOpening` (`entities/broadcast/model`): clears when the app comes back to `active` or after `OPENING_MS` 2.5 s. `WatchSheet` closes `CLOSE_AFTER_OPEN_MS` (900 ms) after the tap.
- `FavoriteStar` (`features/pick-team/ui`): in the match detail under each team; picking it shrinks the star, springs it back filled, opens a ring and 6 sparks, `successFeedback()` haptic; the screen shows "X agora é o seu time no …" (`favorite-picked`). `setFavorite(match.competition, …)`.
- `SheetFrame`: `animationType="none"`; own spring in (`damping` 22, `stiffness` 240), exit `SHEET_EXIT_MS` with `exitEasing`, stays mounted while it slides out and unmounts on a timer (a native-driven animation's end callback never fires in Jest, and can be cut short in the app). The sheet's `testID` drops as soon as `visible` is false. Dragging the handle zone (`<testID>-handle`) follows the finger; `dismissesSheet(dy, vy)` (80 pt or a flick) closes.
- Tabs: `TabsLayout` wraps each screen through `TabSlot renderFn` + `defaultTabsSlotRender` in `TabScreenMotion`: comes in `TAB_SHIFT` (24 pt) from the side of the tab picked, fading in; the first tab shown does not move.
- Stack (`app/_layout.tsx`): `animation: 'ios_from_right'` on both systems (Android gets the iOS parallax push), `fullScreenGestureEnabled` (iOS swipe back from anywhere). Not used: expo-router `Link.AppleZoom` (iOS 18+ only; the owner wants Android and iOS alike).
- Haptics: `expo-haptics` (native: needs a build), wrapped in `shared/lib/haptics.ts` (`tapFeedback`, `successFeedback`, no-op on web, never throws); mocked in `src/test/setup.ts`.
- Tests: `motion.test.ts`, `EnterMotion.test.tsx`, `Skeleton.test.tsx`, `FavoriteStar.test.tsx`, `Button.test.tsx` (busy), `buildingBlocks.test.tsx` (opening label, sheet exit, drag rule), `WatchSheet.test.tsx`, `screens.test.tsx` ("makes a team your team with its star").

## Android drawn like iOS (2.0, PR pending)

- The owner wants Android equal to iOS, keeping each system's font (San Francisco cannot ship on Android; Inter on both was declined on 2026-12-14).
- `ThemedSwitch`: native `Switch` on iOS; `DrawnSwitch` on Android (`SWITCH_SIZE` 51×31, thumb 27, `border` track off, `primary` fill on with native-driven opacity, thumb slides `motion.element * 0.75`). Accessible as `switch` with `checked`; tests press it on Android and use `valueChange` on iOS.
- `HeaderButton` (`shared/ui`): back and share in stack headers. Android gets a 40 pt round `surface` bubble with `shadows.sm` (iOS 26 adds its glass bubble itself). `ShareButton` uses it. `SHARE_ICON` is `export-variant` on both.
- `app/_layout.tsx` `useAndroidHeader()`: `headerTitleAlign: 'center'`, `headerBackVisible: false`, `headerLeft` back `HeaderButton` (`header-back`) when `canGoBack`; title 17 pt on both.
- Classificação title: `screenTitle` at `typography.size.xxl` (24, lineHeight 30), up to 2 lines, so "Superliga Masculina" fits next to "Transferências" on iOS.
- Left native on purpose: pull-to-refresh spinner, overscroll (iOS bounce, Android stretch), `ActivityIndicator`, status bar.

## Live scores in the app (2.0, PR pending)

- `src/shared/api/live/`: `LiveScoresProvider` (in `app/_layout.tsx` inside `SyncProvider`) polls `LIVE_URL` (`live.json` next to `DATA_URL`) every `LIVE_POLL_MS` (30 s) and on return to the app, only when not in the background and a saved game `followsLive` (football or NFL, `isGameOn`, games from 12 h back); ETag kept in a ref. `fetchLiveScores` reads through `toLiveFile` (guards.ts, drops bad lines). `useDayMatches` and `useMatch` return `{ ...query, data }` with `withLiveScores` / `withLiveScore` on top: status and score only, entries under `LIVE_SCORE_MAX_AGE_MS` (10 min), never over a saved finished game with a score. Widgets still use the saved data.
- Tests: `liveScores.test.ts`, `LiveScoresContext.test.tsx`.

## Live goal and breathing AO VIVO (2.0, PR pending)

- `shared/ui/LiveBadge.tsx` replaces the badges of `MatchCard` and `GrandPrixCard` and shows under the detail's score while live: native-driven loop of `LIVE_BREATH_MS` (dot opacity, ring scale/opacity), still with "Reduce motion".
- `entities/match`: `lib/goalLabel.ts`, `model/useScoreChange.ts` (`{ key, home, away }` diffs), `ui/RollingScore.tsx` (old number slides out, new springs in; clears on a timer too), `ui/GoalCelebration.tsx` (tag pops and fades after `GOAL_TAG_MS`, 6 confetti when `confetti`). Mounted with `key={change.key}` in `MatchCard` (absolute over the score, plus the `flash` border overlay) and `MatchDetailScreen` (score line now `RollingScore`s with `accessibilityLabel` "3 x 1", testID `score-line`; tests query by label).
- Checked on iOS and Android with a temporary fake-goal timer in `LiveScoresProvider` (removed): tag, roll, confetti on the favorite's goal, ring.
- Tests: `goalLabel.test.ts`, `useScoreChange.test.ts`, `LiveBadge.test.tsx`, `MatchCard.test.tsx` ("celebrates a goal…").

## NBA League Pass link (PR #85)

- `CHANNEL_APPS` (`src/entities/broadcast/lib/broadcast.ts`) maps `/league pass/` to https://www.nba.com/league-pass ("Abrindo o NBA League Pass…"); the collector adds "NBA League Pass" to every NBA game. Builds without this entry (2.1.0 before the OTA, and older) show it as text, "Passa na NBA League Pass", instead of a button. Test: "maps the NBA channels" in `broadcast.test.ts`.

## Season under the standings title (PR pending)

- `CompetitionRecord.season` / `CatalogEntry.season` / `CompetitionInfo.season`: `saveSnapshot` keeps the file's `season` in the `competitions` payload (JSON column, no `SCHEMA_VERSION` bump), `toCompetitionRecord` reads it back, `toCatalog` spreads it trimmed (`seasonOf`, nothing when blank). `StandingsScreen` shows `Temporada {season}` (`testID="standings-season"`, `meta`/`secondary`) under the competition name, so the all-zero Brasileirão 2027 table reads as a new season, not as broken data. Tests: `competitions.test.ts` ("keeps the season the file gives…"), `screens.test.tsx` ("says which season the table is"), `database.test.ts`. Checked on the Android emulator: "Brasileirão Série A / Temporada 2027".

## Phases, knockouts and the state championships offer (2.2.0, PR #87)

- Contract: `CompetitionPhase`, `KnockoutTie`, `TieSide`, `Match.phase`/`penalties`, `Standing.phase`, `CompetitionData.phases`/`offer` (`snapshot.ts`). Read leniently by `toPhase`/`toCompetitionRecord` (`guards.ts`). They arrive in `Snapshot.phased` (older builds ignore it); `withSeries` (`snapshotService.ts`) merges it into `competitions` with the series (test in `f1Data.test.ts`).
- Channel links: `CBF TV` → youtube.com/@brasil, `FPF TV` → youtube.com/@federacaopr (`entities/broadcast/lib/broadcast.ts`).
- SQLite `SCHEMA_VERSION` '6': `standings` PK (competition, phase, teamId); `teams` PK (competition, id) — Flamengo is in serie-a, carioca and the Copa under one ge id, and the old id PK moved it out of the Brasileirão. `getTeams()` without a competition groups by id. New: `getPhases`, `getCompetitionMatches`, `getCompetitionStarts` (first and next kickoff); hooks `usePhases`, `useCompetitionMatches(slug, enabled)` (live scores on top), `useCompetitionStarts`.
- Offers: `CompetitionInfo.offer` from the file. `CompetitionContext`: `pending` = offered competitions not in `@answered_offers` (null until read, so the card never flashes); they are never in `followed` (also undoes an older build's auto-follow), never `news`, never auto-joined (`resolveNewCompetitions`); `offers` groups them, `answerOffer(offered, picked)` answers and rewrites the followed list (even with nothing picked, so "everything" stops taking them); `setFollowed` answers any offered slug it follows; `markAllKnown` (onboarding) answers all. `useFollowToggles.setSport(on)` skips them; onboarding leaves them unmarked, says so, and lists the group as "Estaduais" on the sport card. On Home: `OfferScreen` (2.2.1, see below; the 2.2.0 inline `OfferCard` is gone).
- Classificação: `PhaseTabs` (horizontal tabs, `tab` role, underline, dot on `current`, picked tab scrolled to the middle) when `phases.length > 1`; pick kept per competition; table phase → `StandingsList` with that phase's rows and `phase.cuts` ("A tabela desta fase sai quando ela começar." when empty); knockout → `KnockoutList` (`lib/knockout.ts`: `sideScore` per club across swapped legs, `focusMatch` live → next → last, `sortTies` favorite first, `splitSides` for ge's "Venc. Quartas 1 ou 2" on both sides, `isTold` hides "Sorteio" twice). Score columns appear once a game began. Match detail shows "Pênaltis: 4 x 3" (`testID="penalties"`).
- Checked on the Android emulator (onboarding, offer card after removing `@answered_offers`, Carioca/Libertadores/Copa do Brasil tabs, dark mode) and the iOS simulator (offer card) with a local file. Tests: `CompetitionContext.test.tsx` (offers), `database.test.ts` (phases), `guards.test.ts`, `knockout.test.ts`, `KnockoutList.test.tsx`, `screens.test.tsx`; fixture `buildCupCompetition()`.

## Full-screen offer (2.2.1, the M2 proposal on the canvas)

- Problem: the inline `OfferCard` took half the Home on a phone, came with nothing marked and plain rows, and Libertadores/Copa do Brasil joined silently (auto-followed by the football sport), so nobody saw them arrive.
- `OfferScreen` (`features/follow-competitions/ui`): RN `Modal` `presentationStyle="fullScreen"`, `statusBarTranslucent`/`navigationBarTranslucent`, padding from `useSafeAreaInsets` (no nested provider). Step 1: soccer hero, "Novidade · temporada 2027", the followed phased competitions not begun yet (`featured`, pill "No seu Futebol"), a dashed card for the group (region badges), "Escolher os estaduais" / "Agora não" (answers `[]`). Step 2: tiles like the onboarding's (`offer-<slug>`, role checkbox), region in the `IconTile`, start text, up to `OFFER_CLUBS` Série A badges + "+N", "Seu time: X"; the favorite's competition starts marked; "Acompanhar o Carioca" / "Acompanhar N" + "Nenhum por enquanto". `EnterMotion` keyed by step (from the side). Android back: step 2 → step 1, step 1 → `onClose` (Home hides it until the next launch, no answer).
- Data: `useOffer(offer, todayMs)` (`model/`) returns null until `usePhasedCompetitions`, `useCompetitionStarts` and `useTeamsOf(offered)` and `useStandings(REFERENCE_LEAGUE)` are read; `featured` sorted by first game, so it never opens half empty. Pure parts in `lib/offer.ts`: `buildOfferChoices` (favorite's first, then first game, then label; clubs = Série A ones, the twelve big clubs `BIG_CLUBS` by ge id even out of the Série A (Internacional in 2027) and the favorite, ordered favorite, big clubs, Série A table, name: before a season the table is all zeros in name order, which put Bragantino and Mirassol before Palmeiras), `startText` (moved from `OfferCard`), `followLabel`, `REGIONS`. New reads: `getTeamsOf(slugs)`, `getPhasedCompetitions()` (`json_extract(payload,'$.phases')`) in `database.ts`, hooks `useTeamsOf`/`usePhasedCompetitions` in `queries.ts`.
- Home: rendered when `offer && offerData`, `visible={useIsFocused() && !offerClosed}` (expo-router's `useIsFocused`, so it never covers a pushed game). The `screens.test.tsx` expo-router mock needs `useIsFocused`.
- Checked on the Android emulator (light and dark, a stored state with Flamengo as favorite and `@answered_offers` removed): step 1, step 2, Android back closes until relaunch, the answer saved Carioca + Paulista and all five as answered.
- Tests: `lib/offer.test.ts`, `ui/OfferScreen.test.tsx` (steps, none from both steps, Android back via `onRequestClose`), `screens.test.tsx` (nothing marked; favorite marked + featured Libertadores), `database.test.ts` (`getTeamsOf`, `getPhasedCompetitions`).
