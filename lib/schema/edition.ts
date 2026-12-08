import * as v from 'valibot';
import { HttpUrl, Id, LocalDate, LocalTime, MultiLine, Price, SingleLine, type Locale } from './common';
import { ExchangeMode } from './group';
import { WishFields } from './wish';

export const editionStatuses = ['draft', 'open', 'drawn', 'giftday', 'done'] as const;
/** draft (33: nothing sent yet) → open (joinable) → drawn → giftday → done. */
export const EditionStatus = v.picklist(editionStatuses);
export type EditionStatus = v.InferOutput<typeof EditionStatus>;

/** People can still join, and the participants and keep-apart rules can change. */
export const isBeforeDraw = ({ status }: { status: EditionStatus }) => status === 'draft' || status === 'open';
/** From the draw (or lock-in, 88) until gift day is over: `edition.draw` is the live result when the kind draws names. */
export const isDrawn = ({ status }: { status: EditionStatus }) => status === 'drawn' || status === 'giftday';
/** Gift day has started (by date or by hand), also once it's over. */
export const isFromGiftDay = ({ status }: { status: EditionStatus }) => status === 'giftday' || status === 'done';

/**
 * secretSanta: names are drawn. whiteElephant: everyone brings one gift, no draw; the edition is locked in
 * instead (status `drawn` without `draw`), and gift day's reel picks who chooses next. conspiracy: no draw either;
 * everyone but X plans one gift for X on X's board. Absent = secretSanta.
 */
export const EditionKind = v.picklist(['secretSanta', 'whiteElephant', 'conspiracy']);
export type EditionKind = v.InferOutput<typeof EditionKind>;

/** Everything that hangs off the draw (giftees, tips, Q&A, guessing, the big reveal) only exists for these. */
export const drawsNames = ({ kind }: { kind?: EditionKind }) => (kind ?? 'secretSanta') === 'secretSanta';

/** Tips can be written from the moment people join until gift day is over (before the draw too), for a Santa. */
export const tipsOpen = (edition: { status: EditionStatus; kind?: EditionKind }) =>
  drawsNames(edition) && (edition.status === 'open' || isDrawn(edition));

/** Someone shops for you, so your wishlist matters: not in a White Elephant. */
export const wishesOn = ({ kind }: { kind?: EditionKind }) => kind !== 'whiteElephant';

/** Kind names stay English in German too, like "Secret Santa". */
// In the group's language (group.locale), as the kind names in messages/*/create.json.
const kindTitles: Record<Locale, Record<EditionKind, string>> = {
  de: { secretSanta: 'Wichteln', whiteElephant: 'Klauwichteln', conspiracy: 'Gemeinsam schenken' },
  en: { secretSanta: 'Secret Santa', whiteElephant: 'White Elephant', conspiracy: 'Conspiracy Santa' },
};

/** Gifts go by post: `byPost` or `both`. */
export const isPosted = ({ exchangeMode }: { exchangeMode: ExchangeMode }) => exchangeMode !== 'inPerson';

/** e.g. "Secret Santa 2026". */
export const EditionTitle = SingleLine(80);

/** "Secret Santa 2026", or "Secret Santa 2026 (2)", "(3)" … when the group has that title already. */
export const defaultEditionTitle = (year: number, takenTitles: string[], kind: EditionKind = 'secretSanta', locale: Locale = 'de'): string => {
  const title = `${kindTitles[locale][kind]} ${year}`;
  const numbered = (n: number) => (n === 1 ? title : `${title} (${n})`);
  return Array.from({ length: takenTitles.length + 1 }, (_, i) => numbered(i + 1)).find((title) => !takenTitles.includes(title))!;
};

/**
 * The title after switching kind: still the old kind's default ('White Elephant 2026', '… (2)'; any case, older
 * titles say 'White elephant') → the new kind's default for that year. A title someone typed stays.
 */
export const titleForKind = (title: string, from: EditionKind, to: EditionKind, takenTitles: string[]): string => {
  for (const locale of Object.keys(kindTitles) as Locale[]) {
    const year = new RegExp(`^${kindTitles[locale][from]} (\\d{4})(?: \\(\\d+\\))?$`, 'i').exec(title)?.[1];
    if (year) return defaultEditionTitle(Number(year), takenTitles, to, locale);
  }
  return title;
};

/** Local date + optional time in the group's time zone, not a UTC instant: all-day events must not shift a day. */
export const GiftDay = v.object({
  date: LocalDate,
  time: v.optional(LocalTime),
  place: v.optional(SingleLine(200)),
  /** By post: a video call to unwrap together; dropped when gifts change hands in person. */
  callUrl: v.optional(HttpUrl),
});
export type GiftDay = v.InferOutput<typeof GiftDay>;

/** invited: ticked for this edition, not confirmed yet. joined: in. declined: sits this one out. */
export const ParticipantStatus = v.picklist(['invited', 'joined', 'declined']);
export type ParticipantStatus = v.InferOutput<typeof ParticipantStatus>;

/**
 * A group member ticked for this edition. Keyed by member id (managed members have no
 * user id; the member links the account). The next edition starts with every current
 * member ticked; the organizer unticks (`participates: false`) or adds before opening.
 */
export const Participant = v.object({
  memberId: Id,
  /** In the draw. The organizer may sit out. */
  participates: v.boolean(),
  status: ParticipantStatus,
  addedAt: v.date(),
  /** Last time this participant, as a Santa, viewed their giftee's wishlist (35: skip stale notifications). */
  gifteeWishlistSeenAt: v.optional(v.date()),
  /** Set when this Santa's giftee changed after the draw (late joiner, someone left, re-draw); cleared once they've seen it. */
  gifteeChangedAt: v.optional(v.date()),
});
export type Participant = v.InferOutput<typeof Participant>;

/** Santa member id → giftee member id. */
export const Assignments = v.record(Id, Id);
export type Assignments = v.InferOutput<typeof Assignments>;

export const Draw = v.object({
  assignments: Assignments,
  drawnAt: v.date(),
  /** Earlier draws replaced by a re-draw. Server-only, like `assignments`. */
  history: v.array(v.object({ assignments: Assignments, drawnAt: v.date(), replacedAt: v.date() })),
  /** Who caused the latest re-draw: the organizer (also by removing someone; absent on older draws) or someone leaving. */
  redrawCause: v.optional(v.picklist(['organizer', 'leave'])),
});
export type Draw = v.InferOutput<typeof Draw>;

/** allAtOnce: each person opens all their gifts in their turn. oneByOne: one gift per turn, round and round until nobody has any left. */
export const UnwrapMode = v.picklist(['allAtOnce', 'oneByOne']);
export type UnwrapMode = v.InferOutput<typeof UnwrapMode>;

/** Who's up next: the reel spins through the stored order (default), or `dice`: the group rolls real dice and the presenter taps who's up. */
export const UnwrapPick = v.picklist(['reel', 'dice']);
export type UnwrapPick = v.InferOutput<typeof UnwrapPick>;

/** One turn taken in the presenter view. `last`: that was their last gift (always true in allAtOnce). */
export const UnwrapTurn = v.object({ memberId: Id, last: v.boolean() });
export type UnwrapTurn = v.InferOutput<typeof UnwrapTurn>;

/**
 * One move in a White Elephant swap: open the next wrapped gift (numbered in opening order, with an optional
 * label the presenter typed), steal an opened one, or, at the first player's final steal, keep theirs.
 */
export const SwapMove = v.object({
  memberId: Id,
  action: v.picklist(['open', 'steal', 'keep']),
  giftNo: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  label: v.optional(SingleLine(60)),
});
export type SwapMove = v.InferOutput<typeof SwapMove>;

/**
 * Unwrap order: independent of the Santa chain. `progress`: the presenter's turns so far,
 * stored so a refresh or another device carries on and the group home shows who's unwrapping.
 * Who's up, the round and who's done follow from the order and the turns (lib/unwrap-turns.ts).
 */
export const UnwrapOrder = v.object({
  memberIds: v.array(Id),
  shuffledAt: v.date(),
  progress: v.optional(
    v.object({
      startedAt: v.date(),
      turns: v.array(UnwrapTurn),
      /** White Elephant: the swap's moves instead of `turns` (lib/swap-turns.ts). */
      moves: v.optional(v.array(SwapMove)),
      /** The presenter's "Who's next?" reel has landed on the current person (until then members don't see who). */
      currentShown: v.boolean(),
      /** Guess your Santa: people whose Santa (and guess) the presenter showed at their turn, in that order. */
      santaShownIds: v.optional(v.array(Id)),
      /** `unwrapPick` dice: who the presenter tapped after the roll, until their turn is over. */
      pickedId: v.optional(Id),
    })
  ),
});

/** A wish as a done edition keeps it. Without link images: those go with the wish. */
export const SavedWish = v.object({ id: Id, ...WishFields.entries });
export type SavedWish = v.InferOutput<typeof SavedWish>;

/**
 * The big reveal: organizer toggle, off by default. What's out stays on record whatever the switches and the
 * presenter do after: `revealedAt` (also kept when switched off) and `santaShownIds`, everyone whose Santa was shown
 * at a turn, which outlives `progress` (a new mode or order, the presenter's Back).
 */
export const Reveal = v.object({
  enabled: v.boolean(),
  revealedAt: v.optional(v.date()),
  santaShownIds: v.optional(v.array(Id)),
});

/** Fields the organizer edits. All dates are local dates in the group's time zone. */
export const EditionFields = v.object({
  title: EditionTitle,
  kind: v.optional(EditionKind),
  giftDay: v.optional(GiftDay),
  /** Scheduled draw (an instant, for the scheduler); absent = the organizer draws manually. */
  drawAt: v.optional(v.date()),
  wishlistBy: v.optional(LocalDate),
  exchangeMode: ExchangeMode,
  /** Posted exchanges: post by this date. */
  postBy: v.optional(LocalDate),
  budget: v.optional(Price),
  notes: v.optional(MultiLine(2000)),
  /** "Not the same as last time": one-way exclusions derived server-side from the previous edition's draw, never exposed. */
  avoidPreviousGiftees: v.optional(v.boolean(), false),
});
export type EditionFields = v.InferOutput<typeof EditionFields>;

type EditionDates = Partial<Pick<EditionFields, 'giftDay' | 'wishlistBy' | 'postBy'>>;

/**
 * Pipe this onto edition inputs that carry dates: wishlists and posting no later than
 * gift day (ISO dates compare as strings). "Draw before gift day" and "not in the past"
 * need the group's time zone, so the procedure checks those.
 */
export const checkEditionDates = v.check<EditionDates, 'dates_out_of_order'>(
  ({ giftDay, wishlistBy, postBy }) =>
    !giftDay ||
    ((!wishlistBy || wishlistBy <= giftDay.date) && (!postBy || postBy <= giftDay.date)),
  'dates_out_of_order'
);

/**
 * `editions` collection: one Secret Santa of a group. Claims, tips, questions, nudges and
 * notification logs reference `editionId`.
 */
export const Edition = v.object({
  _id: Id,
  groupId: Id,
  /** 1, 2, 3 … per group; the `[edition]` URL segment (`/g/[slug]/[edition]`). Unique where a year might not be. */
  number: v.pipe(v.number(), v.integer(), v.minValue(1)),
  /** The edition's label year, e.g. 2026 in "Secret Santa 2026". */
  year: v.pipe(v.number(), v.integer(), v.minValue(2000), v.maxValue(2100)),
  ...EditionFields.entries,
  status: EditionStatus,
  /** When the edition entered each status. */
  statusChangedAt: v.object({
    draft: v.optional(v.date()),
    open: v.optional(v.date()),
    drawn: v.optional(v.date()),
    giftday: v.optional(v.date()),
    done: v.optional(v.date()),
  }),
  participants: v.array(Participant),
  previousEditionId: v.optional(Id),
  draw: v.optional(Draw),
  /** Set when the draw changes, unset once its notices are out: the deliveries job only retries these. */
  drawNoticesPendingAt: v.optional(v.date()),
  unwrapOrder: v.optional(UnwrapOrder),
  /** Organizer setting; absent = allAtOnce. */
  unwrapMode: v.optional(UnwrapMode),
  /** Organizer setting; absent = reel. */
  unwrapPick: v.optional(UnwrapPick),
  reveal: Reveal,
  /** Guess your Santa: organizer setting, absent = on. Off hides all guessing (the guesses stay stored). */
  guessing: v.optional(v.boolean()),
  /**
   * Champions and badges: what outlives the guesses (deleted with the edition messages), written when the edition
   * becomes done, from only what was out then. Arrays, so account deletion can pull a person's entries.
   */
  results: v.optional(
    v.object({
      points: v.array(v.object({ memberId: Id, points: v.pipe(v.number(), v.integer(), v.minValue(0)) })),
      /** Guessed their own Santa right. */
      nailedIds: v.array(Id),
      drawSize: v.pipe(v.number(), v.integer(), v.minValue(0)),
      savedAt: v.date(),
    })
  ),
  /**
   * Everyone's wishlist as their group showed it when the edition ended, so a done edition doesn't change with
   * later edits. Absent: it ended before wishlists were kept. Arrays, so account deletion can pull a person's entry.
   */
  wishlists: v.optional(v.array(v.object({ memberId: Id, wishes: v.array(SavedWish) }))),
  /** A scheduled draw that couldn't run (too few people, rules): when, and why, for the organizer. */
  missedDraw: v.optional(v.object({ at: v.date(), reason: v.string() })),
  /** The dates before gift day was started early: "back to shopping" puts the time and the deadlines back. */
  plannedDates: v.optional(v.object({ giftDay: v.optional(GiftDay), wishlistBy: v.optional(LocalDate), postBy: v.optional(LocalDate) })),
  /** iCalendar SEQUENCE, absent = 0: bumped when the calendar events change, so re-imports update instead of duplicating. */
  calendarSequence: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
  createdAt: v.date(),
  updatedAt: v.date(),
});
export type Edition = v.InferOutput<typeof Edition>;
