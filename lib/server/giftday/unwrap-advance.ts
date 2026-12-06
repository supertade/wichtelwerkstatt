import * as v from 'valibot';
import { Id, SingleLine } from '../../schema/common';
import type { Edition, SwapMove } from '../../schema/edition';
import { MIN_PARTICIPANTS, type Group } from '../../schema/group';
import { canMove, swapState } from '../../swap-turns';
import { backHidesSanta, isLastGift, santaStillHidden, unwrapState } from '../../unwrap-turns';
import type { Collections } from '../db';
import { playerIds } from '../draw/rules';
import { AppError } from '../errors';
import { giftCounts } from '../gift/marks';
import { santaStepOn } from '../guess/guesses';
import { unwrapPeople, unwrapPicking } from './giftday-view';

/**
 * start: past the intro. spin: the reel landed on whose turn it is. santa: Guess your Santa,
 * show who their Santa was (with their guess and everyone's tally) once they've unwrapped. more / last: their turn is
 * over, with gifts left or not (allAtOnce: always "last"; a known gift count decides by itself).
 * pick: dice (`unwrapPick`), the presenter taps who rolled their turn (`memberId`); instead of spin.
 * White elephant instead of more / last: open (a wrapped gift, `label` optional), steal (`giftNo`), keep (theirs, at the
 * final steal). back: undo the last step.
 * `turnsTaken` is what the presenter saw (turns, or swap moves), so a double tap or a second device can't skip anyone;
 * `currentMemberId` who it showed as up, so someone leaving mid-turn doesn't hand their step to the next person;
 * missing from a presenter tab loaded before it was sent, refused as EDITION_CHANGED so that tab says to reload.
 */
export const AdvanceInput = v.object({
  action: v.picklist(['start', 'spin', 'pick', 'santa', 'more', 'last', 'open', 'steal', 'keep', 'back']),
  turnsTaken: v.pipe(v.number(), v.integer(), v.minValue(0)),
  currentMemberId: v.optional(v.nullable(Id)),
  giftNo: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  label: v.optional(SingleLine(60)),
  memberId: v.optional(Id),
});
type Advance = v.InferOutput<typeof AdvanceInput>;

const swapActions: Advance['action'][] = ['start', 'spin', 'open', 'steal', 'keep', 'back'];

/** The order's people and progress, once sure the presenter saw the latest step (`steps`: turns, or swap moves). */
const checkedOrder = (group: Group, edition: Edition, { action, turnsTaken, currentMemberId }: Advance, steps: 'turns' | 'moves') => {
  const order = edition.unwrapOrder;
  if (!order) throw new AppError('NOT_DRAWN');
  const { progress } = order;
  const stale = currentMemberId === undefined || (progress?.[steps]?.length ?? 0) !== turnsTaken || (action === 'start') === Boolean(progress);
  if (stale) throw new AppError('EDITION_CHANGED');
  return { people: unwrapPeople(order.memberIds, playerIds(group, edition)), progress };
};

/** Saves the step unless another one landed first (`seen`: the steps the presenter saw). */
const saveStep = async (db: Collections, edition: Edition, action: Advance['action'], seen: object, update: object) => {
  const saved = await db.editions.findOneAndUpdate(
    { _id: edition._id, 'unwrapOrder.shuffledAt': edition.unwrapOrder!.shuffledAt, ...(action === 'start' ? { 'unwrapOrder.progress': { $exists: false } } : seen) },
    update,
    { returnDocument: 'after' }
  );
  if (!saved) throw new AppError('EDITION_CHANGED');
  return saved;
};

/** A white elephant swap's next step: the moves replace the turns, no Santas. */
const advanceSwap = async (db: Collections, group: Group, edition: Edition, input: Advance) => {
  const { action, turnsTaken, giftNo, label } = input;
  if (!swapActions.includes(action)) throw new AppError('FORBIDDEN');
  const { people, progress } = checkedOrder(group, edition, input, 'moves');
  // Gift day started by date (or people left since) with too few to swap: the presenter offers to finish it instead.
  if (action === 'start' && people.length < MIN_PARTICIPANTS) throw new AppError('TOO_FEW_PEOPLE', { details: { min: MIN_PARTICIPANTS } });
  const moves = progress?.moves ?? [];
  const state = swapState(people, Boolean(progress), moves);
  if (state.current !== input.currentMemberId) throw new AppError('EDITION_CHANGED');
  if ((action === 'open' || action === 'steal' || action === 'keep') && !canMove(state, action, giftNo)) throw new AppError('FORBIDDEN');
  // Nobody to spin between: a steal hands the turn to the person robbed, the final steal is the first player's, and the
  // last one in the order needs no reel.
  const shown = (next: SwapMove[]) => {
    const after = swapState(people, true, next);
    return after.robbed || after.final || after.finished || people.length - after.doneIds.length <= 1;
  };
  const memberId = state.current!;
  const move: SwapMove | null =
    action === 'open'
      ? { memberId, action, giftNo: state.gifts.length + 1, ...(label && { label }) }
      : action === 'steal'
        ? { memberId, action, giftNo }
        : action === 'keep'
          ? { memberId, action }
          : null;

  const update: object = move
    ? { $push: { 'unwrapOrder.progress.moves': move }, $set: { 'unwrapOrder.progress.currentShown': shown([...moves, move]) } }
    : action === 'start'
      ? { $set: { 'unwrapOrder.progress': { startedAt: new Date(), turns: [], moves: [], currentShown: shown([]) } } }
      : action === 'spin'
        ? { $set: { 'unwrapOrder.progress.currentShown': true } }
        : moves.length === 0
          ? { $unset: { 'unwrapOrder.progress': true } }
          : { $pop: { 'unwrapOrder.progress.moves': 1 }, $set: { 'unwrapOrder.progress.currentShown': true } };
  const seen = {
    'unwrapOrder.progress': { $exists: true },
    // A swap started before moves existed has none yet.
    $or: [{ 'unwrapOrder.progress.moves': { $size: turnsTaken } }, ...(turnsTaken === 0 ? [{ 'unwrapOrder.progress.moves': { $exists: false } }] : [])],
  };
  return saveStep(db, edition, action, seen, update);
};

/** The presenter's next step in the unwrapping, stored on the edition. Returns the updated edition. */
export const advanceUnwrapping = async (db: Collections, group: Group, edition: Edition, input: Advance) => {
  if (edition.kind === 'whiteElephant') return advanceSwap(db, group, edition, input);
  const { action, turnsTaken } = input;
  if (action === 'open' || action === 'steal' || action === 'keep') throw new AppError('FORBIDDEN');
  const { people, progress } = checkedOrder(group, edition, input, 'turns');
  const counts = await giftCounts(db, edition);
  const turns = progress?.turns ?? [];
  const mode = edition.unwrapMode ?? 'allAtOnce';
  const picking = unwrapPicking(edition);
  const state = unwrapState(people, mode, Boolean(progress), turns, counts, picking);
  if (state.current !== input.currentMemberId) throw new AppError('EDITION_CHANGED');
  // With dice the presenter picks who's up; the reel only spins through the stored order.
  if (action === 'pick' ? !picking.byHand : action === 'spin' && picking.byHand) throw new AppError('FORBIDDEN');
  // The last one left is up without a pick; tapping them just shows their turn.
  const pickable = (memberId: string) => people.includes(memberId) && !state.doneIds.includes(memberId) && (!state.current || state.current === memberId);
  if (action === 'pick' && (!progress || !input.memberId || !pickable(input.memberId))) {
    throw new AppError('EDITION_CHANGED');
  }
  if (!['start', 'spin', 'pick', 'back'].includes(action) && !state.current) throw new AppError('EDITION_CHANGED');
  const santaShownIds = progress?.santaShownIds ?? [];
  // With guessing on, a turn only ends once their Santa was shown; showing it needs the turn on screen.
  const santaHidden = santaStepOn(edition) && santaStillHidden(state, santaShownIds);
  if ((action === 'more' || action === 'last') && santaHidden) throw new AppError('EDITION_CHANGED');
  if (action === 'santa' && (!santaHidden || !progress?.currentShown)) throw new AppError('EDITION_CHANGED');
  // One person left: there's nobody to spin between, or to roll for.
  const onlyOneLeft = (next: typeof turns) =>
    picking.byHand ? unwrapState(people, mode, true, next, counts, { byHand: true }).current !== null : unwrapState(people, mode, true, next, counts).next === null;
  // Dice, back on a turn that was only picked: the pick is undone, so the dice can roll again.
  const unpick = picking.byHand && progress?.pickedId !== undefined && !backHidesSanta(state, turns, progress.santaShownIds ?? []);
  const turn =
    action === 'more' || action === 'last'
      ? { memberId: state.current!, last: action === 'last' || isLastGift(mode, turns, state.current!, counts) }
      : null;

  const lastTurn = turns.at(-1);
  const update: object = turn
    ? {
        $push: { 'unwrapOrder.progress.turns': turn },
        $set: { 'unwrapOrder.progress.currentShown': onlyOneLeft([...turns, turn]) },
        $unset: { 'unwrapOrder.progress.pickedId': true },
      }
    : action === 'start'
      ? { $set: { 'unwrapOrder.progress': { startedAt: new Date(), turns: [], currentShown: people.length <= 1 } } }
      : action === 'spin'
        ? { $set: { 'unwrapOrder.progress.currentShown': true } }
        : action === 'pick'
          ? { $set: { 'unwrapOrder.progress.pickedId': input.memberId, 'unwrapOrder.progress.currentShown': true } }
          : action === 'santa'
            ? { $addToSet: { 'unwrapOrder.progress.santaShownIds': state.current, 'reveal.santaShownIds': state.current } }
            : backHidesSanta(state, turns, santaShownIds)
              ? { $pull: { 'unwrapOrder.progress.santaShownIds': state.current } }
              : unpick
                ? { $unset: { 'unwrapOrder.progress.pickedId': true }, $set: { 'unwrapOrder.progress.currentShown': false } }
                : !lastTurn
                  ? { $unset: { 'unwrapOrder.progress': true } }
                  : {
                      $pop: { 'unwrapOrder.progress.turns': 1 },
                      // Dice: back to the turn before, so to whoever had it.
                      $set: { 'unwrapOrder.progress.currentShown': true, ...(picking.byHand && { 'unwrapOrder.progress.pickedId': lastTurn.memberId }) },
                    };
  return saveStep(db, edition, action, { 'unwrapOrder.progress.turns': { $size: turnsTaken } }, update);
};
