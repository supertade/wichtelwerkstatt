import { createHash, randomBytes } from 'node:crypto';
import { KEY_EMAIL_DOMAIN } from '../key';

/** 256 bits of randomness, base64url (43 characters). */
export const newKey = (): string => randomBytes(32).toString('base64url');

/** Only this hash is stored: a database dump doesn't hand out working links. */
export const hashKey = (key: string): string => createHash('sha256').update(key).digest('hex');

export const keyEmail = (): string => `${randomBytes(12).toString('hex')}@${KEY_EMAIL_DOMAIN}`;
