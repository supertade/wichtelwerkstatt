import { retention } from '../../privacy';
import type { Group } from '../../schema/group';
import { deleteGroup } from '../account/delete';
import type { Collections } from '../db';
import { monthsBefore } from './dates';
import { runEach } from './run-each';

const lastActivity = async (db: Collections, group: Group) => {
  const edition = await db.editions.findOne({ groupId: group._id }, { sort: { updatedAt: -1 }, projection: { updatedAt: 1 } });
  return Math.max(group.updatedAt.getTime(), edition?.updatedAt.getTime() ?? 0);
};

/** Groups without activity for `inactiveGroupMonths` are deleted. No warning: the app sends no email. */
export const cleanUpInactiveGroups = async (db: Collections, now: Date) => {
  const cutoff = monthsBefore(now, retention.inactiveGroupMonths);
  const candidates = await db.groups.find({ updatedAt: { $lt: cutoff } }).limit(200).toArray();
  const counts = await runEach('inactiveGroup', candidates, async (group) => {
    if ((await lastActivity(db, group)) >= cutoff.getTime()) return 'active';
    await deleteGroup(db, group);
    return 'deleted';
  });
  return { inactiveGroups: counts };
};
