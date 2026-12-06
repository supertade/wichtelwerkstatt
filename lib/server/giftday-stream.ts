import type { ChangeStream } from 'mongodb';
import superjson from 'superjson';
import type { Edition } from '../schema/edition';
import type { Collections } from './db';
import { log } from './log';
import { memberViews } from './giftday/giftday-view';

interface Subscriber {
  /** Whose view: only while they're a joined member of the group. */
  userId: string;
  /** The member view, superjson. */
  send: (data: string) => void;
  /** End the connection: the change stream failed (the client reconnects), or they're no longer a member. */
  close: () => void;
}

/** By edition id. One change stream per server instance, open while anyone listens. */
const subscribers = new Map<string, Set<Subscriber>>();
let changes: ChangeStream<Edition> | null = null;

const watch = async (db: Collections) => {
  const stream = db.editions.watch<Edition>([{ $match: { operationType: { $in: ['update', 'replace'] } } }], { fullDocument: 'updateLookup' });
  changes = stream;
  try {
    // One change at a time, so a slow view never overtakes a newer one.
    for await (const change of stream) {
      const edition = 'fullDocument' in change ? change.fullDocument : undefined;
      if (!edition || !subscribers.has(edition._id)) continue;
      const group = await db.groups.findOne({ _id: edition.groupId, deletedAt: { $exists: false } });
      if (!group) continue;
      const viewOf = await memberViews(db, group, edition);
      for (const subscriber of subscribers.get(edition._id) ?? []) {
        const member = group.members.find((m) => m.userId === subscriber.userId && m.status === 'joined');
        if (member) subscriber.send(superjson.stringify(viewOf(member.id)));
        else subscriber.close();
      }
    }
  } catch (error) {
    if (changes === stream) log.error({ err: error }, 'gift day stream failed');
  } finally {
    // Closed because the last subscriber left (or a new stream took over): nothing to reset.
    if (changes === stream) {
      changes = null;
      const all = [...subscribers.values()].flatMap((set) => [...set]);
      subscribers.clear();
      streamsByUser.clear();
      for (const subscriber of all) subscriber.close();
    }
  }
};

/**
 * A presenter screen, a phone and a few tabs. Every stream costs a view per change, so one person can't hold hundreds.
 * Past this the oldest one closes, never the new one: a phone on a flaky network leaves dead streams behind that the
 * server can't tell from live ones for minutes, and refusing would lock it out right when it reconnects.
 */
export const MAX_STREAMS_PER_USER = 6;
/** By user id, oldest first. */
const streamsByUser = new Map<string, { editionId: string; subscriber: Subscriber }[]>();

export const openStreamsOf = (userId: string) => streamsByUser.get(userId)?.length ?? 0;

const remove = (editionId: string, subscriber: Subscriber) => {
  const own = streamsByUser.get(subscriber.userId)?.filter((stream) => stream.subscriber !== subscriber) ?? [];
  if (own.length) streamsByUser.set(subscriber.userId, own);
  else streamsByUser.delete(subscriber.userId);
  const set = subscribers.get(editionId);
  set?.delete(subscriber);
  if (set?.size === 0) subscribers.delete(editionId);
  if (subscribers.size === 0 && changes) {
    changes.close().catch((error: unknown) => log.warn({ err: error }, 'gift day stream close failed'));
    changes = null;
  }
};

/** The edition's member view after every change to it, until the returned unsubscribe. */
export const subscribeGiftDay = (db: Collections, editionId: string, subscriber: Subscriber) => {
  const own = streamsByUser.get(subscriber.userId) ?? [];
  streamsByUser.set(subscriber.userId, [...own, { editionId, subscriber }]);
  subscribers.set(editionId, (subscribers.get(editionId) ?? new Set()).add(subscriber));
  if (!changes) void watch(db);
  if (own.length >= MAX_STREAMS_PER_USER) {
    const oldest = own[0];
    remove(oldest.editionId, oldest.subscriber);
    oldest.subscriber.close();
  }
  return () => remove(editionId, subscriber);
};
