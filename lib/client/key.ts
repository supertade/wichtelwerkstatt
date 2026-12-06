import { authClient } from './auth';

type KeyResult = { key: string };

/** Creates an account from a name alone and signs it in; resolves with the key, shown once (lib/key.ts). */
export const keySignUp = async (name: string): Promise<string> => {
  const { data, error } = await authClient.$fetch<KeyResult>('/key/sign-up', { method: 'POST', body: { name } });
  if (error || !data) throw error ?? new Error('Sign-up failed');
  authClient.$store.notify('$sessionSignal');
  return data.key;
};

/** Signs in with a key; false when it fits no account. */
export const keySignIn = async (key: string): Promise<boolean> => {
  const { error } = await authClient.$fetch('/key/sign-in', { method: 'POST', body: { key } });
  if (!error) authClient.$store.notify('$sessionSignal');
  return !error;
};

export type KeyOwner = { name: string; current: 'none' | 'same' | 'other'; currentName?: string };

/** Whose key this is, and who is signed in on this device right now; null when it fits no account. */
export const keyPeek = async (key: string): Promise<KeyOwner | null> => {
  const { data, error } = await authClient.$fetch<KeyOwner>('/key/peek', { method: 'POST', body: { key } });
  return error || !data ? null : data;
};
