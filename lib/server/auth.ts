import { passkey } from '@better-auth/passkey';
import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { APIError, createAuthEndpoint, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import * as v from 'valibot';
import { locales, PersonName } from '../schema/common';
import { scrub } from '../scrub';
import { getMongoClient, getMongoDb } from './db';
import { requireEnv } from './env';
import { hashKey, keyEmail, newKey } from './key';
import { preferredLocale } from './locale';
import { log } from './log';
import { pairSignIn } from './pair-sign-in';
import { consumeRateLimit } from './rate-limit';
import { retention } from '../privacy';

// Everything else Better Auth (or a plugin) exposes is a 404 over HTTP: no password, no email sign-in, no profile
// updates that would bypass our validation (names go through tRPC). Signing in is the key link or a passkey.
const HTTP_PATHS = new Set([
  '/key/sign-up',
  '/key/sign-in',
  '/key/peek',
  '/pair/start',
  '/pair/claim',
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
  '/passkey/generate-authenticate-options',
  '/passkey/verify-authentication',
  '/passkey/list-user-passkeys',
  '/passkey/delete-passkey',
  '/passkey/update-passkey',
  '/get-session',
  '/sign-out',
  '/list-sessions',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/error',
]);

/** A name only when it would pass our own form; otherwise '' and the app asks for one. */
export const providerName = (name: unknown): string => {
  const result = v.safeParse(PersonName, name);
  return result.success ? result.output : '';
};

const withoutToken = ({ token: _token, ...session }: { token?: unknown }) => session;
const isSessionResponse = (value: unknown): value is { session: { token?: unknown } } =>
  typeof value === 'object' && value !== null && 'session' in value && typeof value.session === 'object' && value.session !== null;

/**
 * Sign-in without email (Wichtelpost): joining with a name creates an account with a placeholder address and a
 * personal key link; the link signs in on any device. Only the key's hash is stored, the key is shown once.
 */
const keySignIn = () =>
  ({
    id: 'key',
    endpoints: {
      keySignUp: createAuthEndpoint(
        '/key/sign-up',
        { method: 'POST', body: v.object({ name: PersonName }), requireHeaders: true },
        async (ctx) => {
          const key = newKey();
          const user = await ctx.context.internalAdapter.createUser(
            { email: keyEmail(), emailVerified: true, name: ctx.body.name, keyHash: hashKey(key) },
            { method: 'key' }
          );
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ key });
        }
      ),
      // Who a key belongs to, before opening the letter (pages/k.tsx): a link alone no longer signs anyone in, so a
      // stranger's link can't slip someone into another account. Tells the key holder nothing they couldn't see.
      keyPeek: createAuthEndpoint(
        '/key/peek',
        { method: 'POST', body: v.object({ key: v.pipe(v.string(), v.maxLength(100)) }), requireHeaders: true },
        async (ctx) => {
          const found = await getMongoDb()
            .collection('users')
            .findOne<{ _id: { toHexString(): string }; name?: string }>(
              { keyHash: hashKey(ctx.body.key) },
              { projection: { _id: 1, name: 1 } }
            );
          if (!found) throw new APIError('BAD_REQUEST', { code: 'INVALID_KEY', message: 'Unknown key' });
          const current = await getSessionFromCtx(ctx);
          const same = current?.user.id === found._id.toHexString();
          return ctx.json({
            name: found.name ?? '',
            current: !current ? ('none' as const) : same ? ('same' as const) : ('other' as const),
            ...(current && !same && { currentName: current.user.name }),
          });
        }
      ),
      keySignIn: createAuthEndpoint(
        '/key/sign-in',
        { method: 'POST', body: v.object({ key: v.pipe(v.string(), v.maxLength(100)) }), requireHeaders: true },
        async (ctx) => {
          const found = await getMongoDb()
            .collection('users')
            .findOne({ keyHash: hashKey(ctx.body.key) }, { projection: { _id: 1 } });
          const user = found && (await ctx.context.internalAdapter.findUserById(found._id.toHexString()));
          if (!user) throw new APIError('BAD_REQUEST', { code: 'INVALID_KEY', message: 'Unknown key' });
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ status: true });
        }
      ),
    },
    rateLimit: [
      { pathMatcher: (path: string) => path === '/key/sign-up', window: 10 * 60, max: 10 },
      // Keys are 256 bits, nothing to guess: the limit only has to stop floods. A family on one Wi-Fi opening their
      // letters at once (peek, then sign-in each) must fit.
      { pathMatcher: (path: string) => path === '/key/sign-in', window: 60, max: 30 },
      { pathMatcher: (path: string) => path === '/key/peek', window: 60, max: 30 },
    ],
  }) satisfies BetterAuthPlugin;

const createAuth = () => {
  const baseURL = new URL(requireEnv('BETTER_AUTH_URL'));

  return betterAuth({
    appName: 'Wichtelpost',
    baseURL: baseURL.origin,
    secret: requireEnv('BETTER_AUTH_SECRET'),
    database: mongodbAdapter(getMongoDb(), { client: getMongoClient(), usePlural: true }),
    session: { expiresIn: retention.sessionDays * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    user: {
      additionalFields: {
        locale: { type: [...locales], required: false, defaultValue: 'de', input: false },
        keyHash: { type: 'string', required: false, input: false, returned: false },
      },
    },
    verification: { storeIdentifier: 'hashed' },
    rateLimit: {
      enabled: true,
      customStorage: { consume: (key, rule) => consumeRateLimit(`auth:${key}`, rule) },
    },
    advanced: {
      // Per-IP limits trust this header only: nginx in front sets X-Real-IP to the peer address and overwrites
      // whatever the client sent. Without the header every client shares one bucket per path.
      ipAddress: { ipAddressHeaders: [process.env.IP_HEADER ?? 'x-real-ip'] },
    },
    databaseHooks: {
      user: {
        create: {
          // New accounts start with the browser's language. No profile photo: avatars are colours.
          before: async ({ image: _image, ...user }, ctx) => ({
            data: { ...user, name: providerName(user.name), locale: preferredLocale(ctx?.request?.headers ?? ctx?.headers) },
          }),
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (!ctx.request) return; // server-side auth.api calls
        if (!HTTP_PATHS.has(ctx.path)) throw new APIError('NOT_FOUND');
        // Better Auth doesn't bound passkey names.
        if (ctx.path.startsWith('/passkey/') && String(ctx.body?.name ?? ctx.query?.name ?? '').length > 254) {
          throw new APIError('BAD_REQUEST', { code: 'NAME_TOO_LONG', message: 'Name too long' });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        // The browser never needs a session token (the cookie is HttpOnly), so no HTTP response carries one:
        // an XSS can't collect them.
        if (!ctx.request) return;
        const returned = ctx.context.returned;
        if ((ctx.path === '/get-session' || ctx.path === '/passkey/verify-authentication') && isSessionResponse(returned)) {
          return ctx.json({ ...returned, session: withoutToken(returned.session) });
        }
        if (ctx.path === '/list-sessions' && Array.isArray(returned)) return ctx.json(returned.map(withoutToken));
      }),
    },
    logger: {
      // Better Auth's messages and arguments can contain tokens: message only, scrubbed.
      log: (level, message) => log[level](scrub(message)),
    },
    plugins: [keySignIn(), pairSignIn(), passkey({ rpID: baseURL.hostname, rpName: 'Wichtelpost', origin: baseURL.origin })],
  });
};

export type Auth = ReturnType<typeof createAuth>;

let auth: Auth | undefined;

/** Created on first use, so `next build` doesn't need the auth secrets. */
export const getAuth = (): Auth => (auth ??= createAuth());
