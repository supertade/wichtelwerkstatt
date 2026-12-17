import * as v from 'valibot';
import type { RouterInputs, RouterOutputs } from '@/lib/client/trpc';
// Relative, so tests/wish-draft.check.mjs can load this file without the `@/` alias.
import { toCents, toMajor } from '../../lib/format-budget';
import { MAX_WISH_LINKS, WishKind, WishLink } from '../../lib/schema/wish';
import { shopName } from './shop-name';

export type WishView = RouterOutputs['wish']['list'][number];
export type WishInput = RouterInputs['wish']['create'];
export type ImportedWish = RouterOutputs['import']['fromUrl'];

/** The add/edit form's state: strings as typed, converted to the API shape on submit. */
export interface WishDraft {
  kind: WishKind;
  title: string;
  description: string;
  links: WishLink[];
  price: string;
  currency: string;
  variant: string;
  reallyWant: boolean;
}

export const emptyDraft: WishDraft = {
  kind: 'wish',
  title: '',
  description: '',
  links: [],
  price: '',
  currency: 'EUR',
  variant: '',
  reallyWant: false,
};

export const draftFromWish = (wish: WishView): WishDraft => ({
  ...emptyDraft,
  kind: wish.kind,
  title: wish.title,
  description: wish.description ?? '',
  links: wish.links,
  price: wish.price ? toMajor(wish.price.amount) : '',
  currency: wish.price?.currency ?? emptyDraft.currency,
  variant: wish.variant ?? '',
  reallyWant: wish.reallyWant ?? false,
});

/** A pasted link as read by the server; when the wish has no title yet, it takes the product's title, notes and price. */
export const addImportedLink = (draft: WishDraft, { url, title, description, price, imageId }: ImportedWish): WishDraft => {
  const link: WishLink = { url, ...(title && { title }), ...(price && { price }), ...(imageId && { imageId }) };
  const links = [...draft.links, link];
  if (draft.title.trim()) return { ...draft, links };
  return {
    ...draft,
    links,
    title: title ?? '',
    description: draft.description || description || '',
    ...(price && { price: toMajor(price.amount), currency: price.currency }),
  };
};

const optional = (text: string) => text.trim() || undefined;

export const draftToInput = (draft: WishDraft): WishInput => ({
  kind: draft.kind,
  title: draft.title,
  description: optional(draft.description),
  links: draft.links,
  price: draft.price.trim() ? { currency: draft.currency, amount: toCents(draft.price) } : undefined,
  variant: optional(draft.variant),
  reallyWant: draft.reallyWant,
});

/**
 * The title a wish is saved with. A pasted link whose page couldn't be read leaves the title empty, and an empty
 * required field quietly blocks the form on phones: such a wish takes the link's title or is named after the shop.
 */
export const titleForSave = (draft: WishDraft, untitled: (shop: string) => string): string => {
  const first = draft.links[0];
  return draft.title.trim() || first?.title || (first ? untitled(shopName(first.url)) : '');
};

export const isDraftChanged = (draft: WishDraft, initial: WishDraft) => JSON.stringify(draft) !== JSON.stringify(initial);

const StoredDraft = v.object({
  kind: v.optional(WishKind),
  title: v.optional(v.pipe(v.string(), v.maxLength(200))),
  description: v.optional(v.pipe(v.string(), v.maxLength(2000))),
  links: v.optional(v.pipe(v.array(WishLink), v.maxLength(MAX_WISH_LINKS))),
  price: v.optional(v.pipe(v.string(), v.maxLength(20))),
  currency: v.optional(v.pipe(v.string(), v.length(3))),
  variant: v.optional(v.pipe(v.string(), v.maxLength(200))),
  reallyWant: v.optional(v.boolean()),
});

/** An unsaved new wish kept on the device (localStorage, so untrusted): null unless well-formed and not empty. */
export const readStoredDraft = (raw: string | null): WishDraft | null => {
  if (!raw) return null;
  try {
    const parsed = v.safeParse(StoredDraft, JSON.parse(raw));
    if (!parsed.success) return null;
    const draft = { ...emptyDraft, ...parsed.output };
    return isDraftChanged(draft, emptyDraft) ? draft : null;
  } catch {
    return null;
  }
};
