interface Progress {
  count: number;
  /** Only for an organizer outside the draw. */
  names?: string[];
}

/**
 * The organizer's "who still needs a gift" (and, by post, "who hasn't posted"). Never what, for whom, or whether it
 * arrived. An organizer who is in the draw gets counts only: the names next to their own "your gift is on its way"
 * (or, on gift day, their own gift count) would single out their Santa.
 */
export const shoppingProgress = ({
  assignments,
  gifts,
  viewerId,
  posted,
  nameOf,
}: {
  /** Santa id → giftee id. */
  assignments: Record<string, string>;
  /** Santa id → their current gift. */
  gifts: ReadonlyMap<string, { postedAt?: Date }>;
  viewerId: string;
  posted: boolean;
  nameOf: (memberId: string) => string;
}): { santas: number; stillShopping: Progress; notPosted?: Progress } => {
  const santas = Object.keys(assignments);
  const named = !santas.includes(viewerId) && !Object.values(assignments).includes(viewerId);
  const progress = (ids: string[]): Progress =>
    named ? { count: ids.length, names: ids.map(nameOf).toSorted((a, b) => a.localeCompare(b)) } : { count: ids.length };
  return {
    santas: santas.length,
    stillShopping: progress(santas.filter((id) => !gifts.has(id))),
    ...(posted && { notPosted: progress(santas.filter((id) => !gifts.get(id)?.postedAt)) }),
  };
};
