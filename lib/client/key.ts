import { authClient } from './auth';

type KeyResult = { key: string };

/** Creates an account from a name alone and signs it in; resolves with the key, shown once (lib/key.ts). */
export const keySignUp = async (name: string): Promise<string> => {
  const { data, error } = await authClient.$fetch<KeyResult>('/key/sign-up', { method: 'POST', body: { name } });
  if (error || !data) throw error ?? new Error('Sign-up failed');
  authClient.$store.notify('$sessionSignal');
  return data.key;
};

/** Why a key opened nothing: it fits no account, or too many tries from this network just now. */
export type KeyFailure = 'invalid' | 'busy';
const failure = (error: { status: number }): KeyFailure => (error.status === 429 ? 'busy' : 'invalid');

/** Signs in with a key; null when it worked. */
export const keySignIn = async (key: string): Promise<KeyFailure | null> => {
  const { error } = await authClient.$fetch('/key/sign-in', { method: 'POST', body: { key } });
  if (error) return failure(error);
  authClient.$store.notify('$sessionSignal');
  return null;
};

export type KeyOwner = { name: string; current: 'none' | 'same' | 'other'; currentName?: string };

/** Whose key this is, and who is signed in on this device right now. */
export const keyPeek = async (key: string): Promise<KeyOwner | KeyFailure> => {
  const { data, error } = await authClient.$fetch<KeyOwner>('/key/peek', { method: 'POST', body: { key } });
  return error ? failure(error) : (data ?? 'invalid');
};
