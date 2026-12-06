/**
 * Sign-in without email: everyone gets a personal key link instead (Wichtelwerkstatt).
 * Key accounts carry a placeholder address under the reserved `.invalid` TLD (RFC 2606), so no mail can reach it.
 */
export const KEY_EMAIL_DOMAIN = 'schluessel.invalid';

/** Path of the key link; the key itself goes in the fragment, which browsers never send to the server. */
export const KEY_LINK_PATH = '/k';

const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const isKeyEmail = (email: string | null | undefined): boolean => Boolean(email?.endsWith(`@${KEY_EMAIL_DOMAIN}`));

/** The key from a pasted link or the bare key; null for anything else. */
export const keyFromLink = (input: string): string | null => {
  const text = input.trim();
  if (text.length > 300) return null;
  const candidate = text.includes('#') ? text.slice(text.lastIndexOf('#') + 1) : text;
  return KEY_PATTERN.test(candidate) ? candidate : null;
};

export const keyLink = (origin: string, key: string): string => `${origin}${KEY_LINK_PATH}#${key}`;
