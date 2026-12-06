import * as v from 'valibot';
import { PAIR_MOTIFS } from '../pairing';

/**
 * `pairings` collection: airmail pairing codes (lib/pairing.ts). `_id` and `secretHash` are hashes; the plain id
 * sits in the QR code, the secret on the new device. Expires via TTL.
 */
export const Pairing = v.object({
  _id: v.string(),
  secretHash: v.string(),
  motif: v.picklist(PAIR_MOTIFS),
  choices: v.array(v.picklist(PAIR_MOTIFS)),
  /** "Mac · Safari", from the new device's user agent. */
  device: v.string(),
  status: v.picklist(['pending', 'approved', 'rejected']),
  /** Set on approval: whose session the new device gets. */
  userId: v.optional(v.string()),
  createdAt: v.date(),
  expiresAt: v.date(),
});
export type Pairing = v.InferOutput<typeof Pairing>;

/** The plain id from the QR code (lib/pairing.ts, pairIdFromLink). */
export const PairId = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{22}$/));
