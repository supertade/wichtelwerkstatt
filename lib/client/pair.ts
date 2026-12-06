import type { PairMotif } from '../pairing';
import { authClient } from './auth';

export type PairCode = { id: string; secret: string; motif: PairMotif; expiresAt: string };

/** A fresh pairing code for this signed-out device (lib/pairing.ts). */
export const pairStart = async (): Promise<PairCode> => {
  const { data, error } = await authClient.$fetch<PairCode>('/pair/start', { method: 'POST', body: {} });
  if (error || !data) throw error ?? new Error('Pairing failed to start');
  return data;
};

/** 'done' once the phone approved and this device has its session; 'gone' when expired, rejected or unknown. */
export const pairClaim = async ({ id, secret }: Pick<PairCode, 'id' | 'secret'>): Promise<'pending' | 'done' | 'gone'> => {
  const { data, error } = await authClient.$fetch<{ status: 'pending' | 'done' }>('/pair/claim', {
    method: 'POST',
    body: { id, secret },
  });
  if (data?.status === 'done') authClient.$store.notify('$sessionSignal');
  if (data) return data.status;
  // A rate limit or a network hiccup is not the end of the code: keep polling until it expires.
  return error?.status === 400 ? 'gone' : 'pending';
};
