import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PAIR_CHOICES, PAIR_MOTIFS, PAIR_TTL_MS, type PairMotif } from '../pairing';
import type { Pairing } from '../schema/pairing';

/** Time the new device gets to collect its session once the phone said yes. */
const CLAIM_GRACE_MS = 30_000;

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/** The stored `_id`: a database dump doesn't hand out codes someone could still approve. */
export const hashPairId = (id: string): string => sha256(`pair-id:${id}`);
export const hashPairSecret = (secret: string): string => sha256(`pair-secret:${secret}`);

const shuffled = <T>(items: readonly T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** The right motif and decoys, in random order. */
export const motifChoices = (motif: PairMotif): PairMotif[] =>
  shuffled([motif, ...shuffled(PAIR_MOTIFS.filter((m) => m !== motif)).slice(0, PAIR_CHOICES - 1)]);

/**
 * A code for a signed-out device. The id travels in the QR code and may be seen by others; the secret never leaves
 * the device, so only it can collect the session the phone approves.
 */
export const newPairing = ({ device, now }: { device: string; now: Date }) => {
  const id = randomBytes(16).toString('base64url');
  const secret = randomBytes(32).toString('base64url');
  const motif = PAIR_MOTIFS[randomInt(PAIR_MOTIFS.length)];
  const doc: Pairing = {
    _id: hashPairId(id),
    secretHash: hashPairSecret(secret),
    motif,
    choices: motifChoices(motif),
    device,
    status: 'pending',
    createdAt: now,
    expiresAt: new Date(now.getTime() + PAIR_TTL_MS),
  };
  return { id, secret, doc };
};

export type Approval = 'approved' | 'rejected' | 'expired' | 'used';

/** One try per code: a wrong motif burns it, so guessing blind wins one time in PAIR_CHOICES at most. */
export const approvalFor = (pairing: Pairing, { motif, now }: { motif: PairMotif; now: Date }): Approval => {
  if (pairing.status !== 'pending') return 'used';
  if (pairing.expiresAt <= now) return 'expired';
  return pairing.motif === motif ? 'approved' : 'rejected';
};

/** After approval the code lives a little longer, for the device's next poll. */
export const approvedUntil = (now: Date): Date => new Date(now.getTime() + CLAIM_GRACE_MS);

export type Claim = { state: 'pending' } | { state: 'approved'; userId: string } | { state: 'gone' };

/** What the polling device learns: nothing but "wait" until approved, and nothing at all without the secret. */
export const claimFor = (pairing: Pairing | null, { secretHash, now }: { secretHash: string; now: Date }): Claim => {
  if (!pairing || pairing.expiresAt <= now) return { state: 'gone' };
  const ours = Buffer.from(pairing.secretHash, 'hex');
  const theirs = Buffer.from(secretHash, 'hex');
  if (ours.length !== theirs.length || !timingSafeEqual(ours, theirs)) return { state: 'gone' };
  if (pairing.status === 'approved' && pairing.userId) return { state: 'approved', userId: pairing.userId };
  return pairing.status === 'pending' ? { state: 'pending' } : { state: 'gone' };
};
