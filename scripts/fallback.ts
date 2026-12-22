import type {
  CompetitionData,
  CompetitionSlug,
  Snapshot,
} from '../src/shared/api/snapshot';
import { fetchText } from './http.ts';
import { isSnapshot } from '../src/shared/lib/guards.ts';
import { parseJson } from '../src/shared/lib/json.ts';
import { assertValidCompetition } from './validate.ts';

/** One site the collector reads; the Superliga page yields two competitions. */
export interface Source {
  name: string;
  slugs: CompetitionSlug[];
  collect: () => Promise<CompetitionData[]>;
}

export interface CollectResult {
  competitions: CompetitionData[];
  /** Sources that failed and were replaced by the published data. */
  kept: string[];
}

type Outcome =
  { ok: true; collected: CompetitionData[] } | { ok: false; error: unknown };

/** A source's competitions, checked; never rejects. */
async function settle(source: Source): Promise<Outcome> {
  try {
    const collected = await source.collect();
    collected.forEach(assertValidCompetition);
    return { ok: true, collected };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * Collects every source, so one site being down or changing its page does not
 * freeze the others: a failed or suspicious source keeps its competitions
 * from the snapshot already online (with their old `updatedAt`); one never
 * published yet (a new league) is left out. Throws when the published
 * snapshot could not be read, or when every source failed, since
 * republishing the same data would only hide the problem. The sources run at
 * the same time (`fetchText` keeps each site to one request at a time); their
 * results are taken in the order given.
 */
export async function collectWithFallback(
  sources: Source[],
  previous: Snapshot | null,
  now = new Date(),
): Promise<CollectResult> {
  const competitions: CompetitionData[] = [];
  const kept: string[] = [];
  const running = sources.map((source) => ({
    source,
    outcome: settle(source),
  }));

  for (const { source, outcome } of running) {
    const result = await outcome;
    if (result.ok) {
      competitions.push(
        ...result.collected.map((c) => ({
          ...c,
          updatedAt: now.toISOString(),
        })),
      );
    } else {
      const { error } = result;
      const reason = error instanceof Error ? error.message : String(error);
      const old = source.slugs.map((slug) =>
        previous?.competitions.find((c) => c.slug === slug),
      );
      if (!previous) {
        throw new Error(`${source.name}: ${reason} (nothing to fall back on)`);
      }
      // A league just added has never been published: leave it out for now
      // rather than holding back the others.
      if (old.every((c) => c === undefined)) {
        console.log(`::warning title=${source.name} left out::${reason}`);
        kept.push(source.name);
        continue;
      }
      if (old.some((c) => c === undefined)) {
        throw new Error(`${source.name}: ${reason} (nothing to fall back on)`);
      }
      // A GitHub Actions annotation: the run stays green but shows it.
      console.log(
        `::warning title=${source.name} kept from the last run::${reason}`,
      );
      competitions.push(
        ...old
          .filter((c): c is CompetitionData => c !== undefined)
          .map((c) => ({
            ...c,
            updatedAt: c.updatedAt ?? previous.generatedAt,
          })),
      );
      kept.push(source.name);
    }
  }

  if (sources.length > 0 && kept.length === sources.length) {
    throw new Error('Every source failed; keeping the published snapshot');
  }
  return { competitions, kept };
}

/** The snapshot online now, or null when it cannot be read. */
export async function loadPrevious(url: string): Promise<Snapshot | null> {
  try {
    const snapshot = parseJson(await fetchText(url));
    if (!isSnapshot(snapshot)) {
      throw new Error('the published file is not a version 2 snapshot');
    }
    // Series and competitions with phases are published apart (see
    // toPublished) but are competitions like the others inside the collector.
    const { series = [], phased = [], ...rest } = snapshot;
    return {
      ...rest,
      competitions: [...snapshot.competitions, ...phased, ...series],
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`::warning title=No previous snapshot::${reason}`);
    return null;
  }
}

/**
 * The file as published: competitions without teams (Formula 1) go to
 * `series`, since builds before 1.5 reject the whole file when an entry of
 * `competitions` has no teams; competitions with phases (cups, state
 * championships) go to `phased`, which builds before the 2.1 OTA ignore:
 * they would follow them by sport and mix every phase in one table.
 */
export function toPublished(
  generatedAt: string,
  all: CompetitionData[],
): Snapshot {
  const competitions = all.filter((c) => !c.sessions && !c.phases);
  const phased = all.filter((c) => !c.sessions && c.phases);
  const series = all.filter((c) => c.sessions);
  return {
    version: 2,
    generatedAt,
    competitions,
    ...(series.length > 0 ? { series } : {}),
    ...(phased.length > 0 ? { phased } : {}),
  };
}
