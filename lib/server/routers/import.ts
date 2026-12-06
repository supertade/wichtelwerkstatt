import * as v from 'valibot';
import { HttpUrl } from '../../schema/common';
import { AppError } from '../errors';
import { cleanProductUrl, titleFromUrl } from '../import/clean-url';
import { importProduct } from '../import/import-product';
import { ImportError } from '../import/safe-fetch';
import { enforceRateLimit } from '../rate-limit';
import { authedProcedure, router } from '../trpc';

const IMPORT_LIMIT = { window: 10 * 60, max: 20 };
// Each import may store a 2 MB image and accounts are free: per day and in total, so fresh accounts can't fill the
// disk faster than retention removes unused images. A family never gets near either.
const IMPORT_DAILY = { window: 24 * 60 * 60, max: 60 };
const IMPORT_DAILY_ALL = { window: 24 * 60 * 60, max: 300 };

/** Paste a product URL, get a prefilled wish to edit before saving. */
export const importRouter = router({
  fromUrl: authedProcedure.input(v.object({ url: HttpUrl })).mutation(async ({ ctx, input }) => {
    await enforceRateLimit(`import:user:${ctx.user.id}`, IMPORT_LIMIT);
    await enforceRateLimit(`import:user-day:${ctx.user.id}`, IMPORT_DAILY);
    await enforceRateLimit('import:all-day', IMPORT_DAILY_ALL);
    try {
      return await importProduct(input.url, ctx.user.id);
    } catch (error) {
      if (!(error instanceof ImportError)) throw error;
      if (error.reason === 'blocked') throw new AppError('IMPORT_BLOCKED');
      // The link is still useful: we guess the title from it and the person fills in the rest.
      const reached = error.url ?? input.url;
      const details = { reason: error.reason, url: cleanProductUrl(reached), title: titleFromUrl(reached) ?? titleFromUrl(input.url) };
      throw new AppError('IMPORT_FAILED', { details });
    }
  }),
});
