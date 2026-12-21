/**
 * Pure helpers over internship records, kept apart from astro:content so they can be unit-tested.
 */

export interface TermData {
  role: string;
  organization: string;
  team?: string | undefined;
  start: Date;
  end?: Date | undefined;
  term?: string | undefined;
  order: number;
  story: string;
  sample: boolean;
}

/** One job as the resume lists it, with the terms that share its title and dates. */
export interface Position<T> {
  role: string;
  organization: string;
  team?: string | undefined;
  start: Date;
  end?: Date | undefined;
  /** The blog post that tells this position's story. */
  story: string;
  terms: T[];
}

const samePosition = (a: Omit<Position<unknown>, 'terms'>, b: TermData) =>
  a.role === b.role &&
  a.organization === b.organization &&
  a.team === b.team &&
  a.start.getTime() === b.start.getTime() &&
  a.end?.getTime() === b.end?.getTime();

/** Career order, oldest first: consecutive terms of the same job become one position. */
export function groupPositions<T extends { data: TermData }>(entries: readonly T[]): Position<T>[] {
  const positions: Position<T>[] = [];
  for (const entry of entries.toSorted((a, b) => a.data.order - b.data.order)) {
    const { role, organization, team, start, end, story } = entry.data;
    let position = positions.at(-1);
    if (!position || !samePosition(position, entry.data)) {
      position = { role, organization, team, start, end, story, terms: [] };
      positions.push(position);
    }
    position.terms.push(entry);
  }
  return positions;
}

const isoMonth = (date: Date) => date.toISOString().slice(0, 7);

/**
 * Start and finish of each position, newest first, for the terminal's `git log`.
 * A finish date still in the future is left out.
 */
export function careerMilestones<T extends { data: TermData }>(
  entries: readonly T[],
  now: Date,
): { date: string; text: string }[] {
  const milestones: { date: string; text: string; at: number }[] = [];
  for (const position of groupPositions(entries)) {
    const sample = position.terms.some(({ data }) => data.sample) ? ' (sample)' : '';
    const team = position.team ? ` ${position.team}` : '';
    const where = `${position.role} at ${position.organization}${team}${sample}`;
    const { start, end } = position;
    milestones.push({ date: isoMonth(start), text: `Started as ${where}`, at: start.getTime() });
    if (end && end <= now) {
      milestones.push({ date: isoMonth(end), text: `Finished as ${where}`, at: end.getTime() });
    }
  }
  return milestones.toSorted((a, b) => b.at - a.at).map(({ date, text }) => ({ date, text }));
}
