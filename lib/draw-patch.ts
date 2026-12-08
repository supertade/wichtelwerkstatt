// Pure: changes to a finished draw that touch as few Santas as possible (late joiners, people leaving).
import { allowedBy, type Exclusion } from './draw';

type Assignments = Record<string, string>;
type RandomInt = (max: number) => number;

/**
 * Late joiner: a rotation through two Santas who haven't `started`: A→joiner, joiner→C's old giftee, C→A's old giftee.
 * A one-Santa slot (A→joiner→B) would tell A for sure that the joiner gives to B; this way A and C each only see a
 * new giftee. Falls back to that one-Santa slot when no rotation fits; null when nothing fits.
 */
export const slotIn = (
  assignments: Assignments,
  joiner: string,
  exclusions: Exclusion[],
  randomInt: RandomInt,
  started: string[] = []
): Assignments | null => {
  const allowed = allowedBy(exclusions);
  const free = Object.keys(assignments).filter((santa) => !started.includes(santa));
  const rotations = free.flatMap((a) =>
    allowed(a, joiner)
      ? free
          .filter((c) => c !== a && allowed(joiner, assignments[c]) && allowed(c, assignments[a]))
          .map((c) => [a, c] as const)
      : []
  );
  if (rotations.length > 0) {
    const [a, c] = rotations[randomInt(rotations.length)];
    return { ...assignments, [a]: joiner, [joiner]: assignments[c], [c]: assignments[a] };
  }
  const santas = free.filter((santa) => allowed(santa, joiner) && allowed(joiner, assignments[santa]));
  if (santas.length === 0) return null;
  const santa = santas[randomInt(santas.length)];
  return { ...assignments, [santa]: joiner, [joiner]: assignments[santa] };
};

/**
 * Someone leaves: A→leaver→B. Preferably A swaps with a random other Santa C who hasn't `started` (A→D, C→B), so A
 * can't tell who gets B; else A→B; else (A and the leaver gave to each other) a swap with someone who has started,
 * one changed gift instead of a re-draw for everyone. Null when nothing works; unchanged when the leaver isn't in the
 * draw. Two left give to each other: better than a Santa giving to someone who's gone (the remove dialog says so).
 */
export const takeOut = (
  assignments: Assignments,
  leaver: string,
  exclusions: Exclusion[],
  randomInt: RandomInt,
  started: string[] = []
): Assignments | null => {
  const { [leaver]: giftee, ...rest } = assignments;
  const santa = Object.keys(rest).find((id) => rest[id] === leaver);
  if (giftee === undefined || santa === undefined) return assignments;
  const allowed = allowedBy(exclusions);
  const swaps = Object.keys(rest).filter((other) => other !== santa && allowed(santa, rest[other]) && allowed(other, giftee));
  const swapWith = (candidates: string[]) => {
    const other = candidates[randomInt(candidates.length)];
    return { ...rest, [santa]: rest[other], [other]: giftee };
  };
  const fresh = swaps.filter((other) => !started.includes(other));
  if (fresh.length > 0) return swapWith(fresh);
  if (allowed(santa, giftee)) return { ...rest, [santa]: giftee };
  return swaps.length > 0 ? swapWith(swaps) : null;
};

/** Santas whose giftee is different (or new) in `next`. */
export const changedSantas = (previous: Assignments, next: Assignments): string[] =>
  Object.keys(next).filter((santa) => previous[santa] !== next[santa]);
