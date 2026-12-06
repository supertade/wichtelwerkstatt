import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import * as v from 'valibot';
import { deviceLabel } from '../pairing';
import { PairId } from '../schema/pairing';
import { getDb } from './db';
import { claimFor, hashPairId, hashPairSecret, newPairing } from './pairing';
import { consumeRateLimit } from './rate-limit';

const gone = () => new APIError('BAD_REQUEST', { code: 'PAIRING_GONE', message: 'Pairing expired, rejected or unknown' });

/**
 * Airmail pairing, the signed-out half (lib/pairing.ts): the new device opens a code and polls until a signed-in
 * phone approves it (account router, pairApprove), then collects its own session. Nothing here needs a session.
 */
export const pairSignIn = () =>
  ({
    id: 'pair',
    endpoints: {
      pairStart: createAuthEndpoint('/pair/start', { method: 'POST', requireHeaders: true }, async (ctx) => {
        // Per IP below; this caps everyone together, so a botnet can't fill the collection.
        const { allowed } = await consumeRateLimit('pair:start:all', { window: 10 * 60, max: 600 });
        if (!allowed) throw new APIError('TOO_MANY_REQUESTS');
        const { id, secret, doc } = newPairing({ device: deviceLabel(ctx.headers?.get('user-agent')), now: new Date() });
        await (await getDb()).pairings.insertOne(doc);
        return ctx.json({ id, secret, motif: doc.motif, expiresAt: doc.expiresAt.toISOString() });
      }),
      pairClaim: createAuthEndpoint(
        '/pair/claim',
        {
          method: 'POST',
          body: v.object({ id: PairId, secret: v.pipe(v.string(), v.maxLength(64)) }),
          requireHeaders: true,
        },
        async (ctx) => {
          const { pairings } = await getDb();
          const _id = hashPairId(ctx.body.id);
          const secretHash = hashPairSecret(ctx.body.secret);
          const claim = claimFor(await pairings.findOne({ _id }), { secretHash, now: new Date() });
          if (claim.state === 'pending') return ctx.json({ status: 'pending' as const });
          if (claim.state === 'gone') throw gone();
          // Single use: of two racing polls only the one that deletes the code gets a session.
          const taken = await pairings.findOneAndDelete({ _id, secretHash, status: 'approved' });
          const user = taken && (await ctx.context.internalAdapter.findUserById(claim.userId));
          if (!user) throw gone();
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ status: 'done' as const });
        }
      ),
    },
    // Per IP, and a family at a party shares one: several devices may pair at once, each polling every 2 s.
    rateLimit: [
      { pathMatcher: (path: string) => path === '/pair/start', window: 10 * 60, max: 30 },
      { pathMatcher: (path: string) => path === '/pair/claim', window: 60, max: 150 },
    ],
  }) satisfies BetterAuthPlugin;
