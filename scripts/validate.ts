import type { CompetitionData, Snapshot } from '../src/shared/api/snapshot';

const MIN_TEAMS = 8;

/** Throws on a suspicious result so the last good snapshot stays published. */
export function assertValidSnapshot(snapshot: Snapshot): void {
  if (snapshot.competitions.length === 0) {
    throw new Error('No competition collected');
  }

  // Builds before 1.5 reject the whole file over one entry of
  // `competitions` without teams: those belong in `series`.
  for (const competition of snapshot.competitions) {
    if (competition.sessions || competition.teams.length === 0) {
      throw new Error(
        `${competition.name}: belongs in series, not competitions`,
      );
    }
    // Builds before the 2.1 OTA would follow it by sport and mix its phases.
    if (competition.phases) {
      throw new Error(
        `${competition.name}: belongs in phased, not competitions`,
      );
    }
    assertValidCompetition(competition);
  }
  for (const competition of snapshot.phased ?? []) {
    if (!competition.phases || competition.sessions) {
      throw new Error(`${competition.name}: a phased entry needs phases`);
    }
    assertValidCompetition(competition);
  }
  for (const series of snapshot.series ?? []) {
    if (!series.sessions) {
      throw new Error(`${series.name}: a series needs sessions`);
    }
    assertValidCompetition(series);
  }
}

/** Throws when one competition looks broken (a source changed its page). */
export function assertValidCompetition(competition: CompetitionData): void {
  assertValidCatalogFields(competition);
  if (competition.sessions) {
    assertValidSeries(competition);
    return;
  }
  const { name, teams, matches, standings } = competition;
  if (teams.length < MIN_TEAMS) {
    throw new Error(`${name}: only ${teams.length} teams found`);
  }
  if (competition.phases) {
    assertValidPhases(competition);
    return;
  }
  if (standings.length !== teams.length) {
    throw new Error(`${name}: standings do not match the teams`);
  }
  if (matches.length < teams.length) {
    throw new Error(`${name}: only ${matches.length} matches found`);
  }

  const teamIds = new Set(teams.map((team) => team.id));
  const orphan = matches.find(
    (match) => !teamIds.has(match.homeTeamId) || !teamIds.has(match.awayTeamId),
  );
  if (orphan) throw new Error(`${name}: unknown team in match ${orphan.id}`);

  const invalidDate = matches.find((m) => Number.isNaN(Date.parse(m.startsAt)));
  if (invalidDate) {
    throw new Error(`${name}: invalid date in match ${invalidDate.id}`);
  }
}

/**
 * What the app shows of a competition it does not ship with: a short name,
 * the lines across the table and, for motorsport, the standings tables.
 */
function assertValidCatalogFields(competition: CompetitionData): void {
  const {
    name,
    label,
    cuts = [],
    rankings = [],
    teams,
    sessions,
  } = competition;
  if (!name.trim()) throw new Error(`${competition.slug}: no name`);
  if (label !== undefined && !label.trim()) {
    throw new Error(`${name}: empty short name`);
  }
  for (const cut of cuts) {
    if (!Number.isInteger(cut.after) || cut.after < 1 || !cut.label.trim()) {
      throw new Error(`${name}: bad standings line ${JSON.stringify(cut)}`);
    }
    if (!sessions && cut.after >= teams.length) {
      throw new Error(
        `${name}: standings line after ${cut.after} of ${teams.length} teams`,
      );
    }
  }
  if (rankings.length > 0 && !sessions) {
    throw new Error(`${name}: rankings are for motorsport series`);
  }
  const ids = new Set<string>();
  for (const ranking of rankings) {
    if (!ranking.id || ids.has(ranking.id) || !ranking.title.trim()) {
      throw new Error(`${name}: bad ranking "${ranking.id}"`);
    }
    ids.add(ranking.id);
    const bad = ranking.rows.find(
      (row) =>
        !Number.isInteger(row.position) ||
        row.position < 1 ||
        !row.name.trim() ||
        !Number.isFinite(row.points),
    );
    if (bad) {
      throw new Error(`${name}: bad row in ${ranking.title}: ${bad.name}`);
    }
  }
}

/**
 * A motorsport series: sessions only. It may be empty between seasons (ge
 * lists only the coming weekends), but never with teams or matches, and
 * every session needs a date, a weekend and a unique id.
 */
function assertValidSeries(competition: CompetitionData): void {
  const { name, teams, matches, sessions = [] } = competition;
  if (teams.length > 0 || matches.length > 0) {
    throw new Error(`${name}: a series has sessions, not teams or matches`);
  }
  const ids = new Set<string>();
  for (const session of sessions) {
    if (ids.has(session.id)) {
      throw new Error(`${name}: session ${session.id} twice`);
    }
    ids.add(session.id);
    if (Number.isNaN(Date.parse(session.startsAt))) {
      throw new Error(`${name}: invalid date in session ${session.id}`);
    }
    if (!session.grandPrixId || !session.name) {
      throw new Error(`${name}: session ${session.id} without a weekend`);
    }
  }
}

/**
 * A competition with phases (state championships, cups): its tables need
 * not hold every club (a cup has none, a relegation group a few), nor its
 * games outnumber them (a phase whose times are not out yet has none). What
 * must hold: known clubs everywhere, one row per club in a phase, each game
 * of a tie in the list and in its phase, valid dates.
 */
function assertValidPhases(competition: CompetitionData): void {
  const { name, teams, matches, standings, phases = [] } = competition;
  if (phases.length === 0) throw new Error(`${name}: phases without a phase`);
  const teamIds = new Set(teams.map((team) => team.id));
  const slugs = new Set<string>();
  for (const phase of phases) {
    if (!phase.slug || slugs.has(phase.slug) || !phase.name.trim()) {
      throw new Error(`${name}: bad phase "${phase.slug}"`);
    }
    slugs.add(phase.slug);
  }
  const rows = new Set<string>();
  for (const standing of standings) {
    const key = `${standing.phase ?? ''}#${standing.teamId}`;
    if (!teamIds.has(standing.teamId) || rows.has(key)) {
      throw new Error(`${name}: bad standings row ${key}`);
    }
    if (!standing.phase || !slugs.has(standing.phase)) {
      throw new Error(`${name}: standings row ${key} outside the phases`);
    }
    rows.add(key);
  }
  const matchesById = new Map(matches.map((match) => [match.id, match]));
  for (const match of matches) {
    if (!teamIds.has(match.homeTeamId) || !teamIds.has(match.awayTeamId)) {
      throw new Error(`${name}: unknown team in match ${match.id}`);
    }
    if (Number.isNaN(Date.parse(match.startsAt))) {
      throw new Error(`${name}: invalid date in match ${match.id}`);
    }
    if (match.phase !== undefined && !slugs.has(match.phase)) {
      throw new Error(`${name}: match ${match.id} outside the phases`);
    }
  }
  for (const phase of phases) {
    for (const tie of phase.ties ?? []) {
      const sides = [tie.home.teamId, tie.away.teamId, tie.winnerTeamId];
      if (sides.some((id) => id !== null && !teamIds.has(id))) {
        throw new Error(`${name}: unknown team in tie ${tie.id}`);
      }
      const orphan = tie.matchIds.find(
        (id) => matchesById.get(id)?.phase !== phase.slug,
      );
      if (orphan)
        throw new Error(`${name}: tie ${tie.id} lost match ${orphan}`);
    }
  }
}
