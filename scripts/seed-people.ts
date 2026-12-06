// Demo people and their wishlists for `pnpm seed` (scripts/seed.ts).
import { KEY_EMAIL_DOMAIN } from '../lib/key';
import type { Locale, Price } from '../lib/schema/common';
import type { WishFields } from '../lib/schema/wish';

export type Person = { key: string; name: string; email: string; locale: Locale };

export const eur = (euros: number, maxEuros?: number): Price => ({
  currency: 'EUR',
  amount: euros * 100,
  ...(maxEuros !== undefined && { maxAmount: maxEuros * 100 }),
});
const shop = (path: string) => `https://example.com/shop/${path}`;

// Key accounts like everyone in the app (lib/key.ts), with a readable placeholder address.
export const people = (): Person[] =>
  [
    ['you', 'Alex Weber'],
    ['ann', 'Anna Sommer'],
    ['bram', 'Ben Sommer'],
    ['chloe', 'Clara Becker'],
    ['dries', 'Daniel Schulz'],
    ['eva', 'Eva Wagner'],
    ['femke', 'Frieda Hoffmann'],
    ['gilles', 'Georg Klein'],
    ['hanne', 'Hanna Wolf'],
    ['jonas', 'Jonas Neumann'],
  ].map(([key, name]) => ({ key, name, email: `seed-${key}@${KEY_EMAIL_DOMAIN}`, locale: 'de' as Locale }));

type SeedWish = Partial<WishFields> & Pick<WishFields, 'title'>;

/** Daniel (dries) has none: his Santa sees an empty wishlist and can send a Psst!. */
export const wishlists: Record<string, SeedWish[]> = {
  you: [
    { title: 'Espressokocher, 6 Tassen', price: eur(35), links: [{ url: shop('moka-pot') }], reallyWant: true },
    { title: 'Wollsocken', variant: 'Größe 43-46', price: eur(15) },
    { title: 'Kafka am Strand', description: 'Taschenbuch reicht.', price: eur(12), links: [{ url: shop('kafka-on-the-shore') }] },
    { kind: 'surpriseMe', title: 'Überrasch mich: etwas für den Garten' },
  ],
  ann: [
    { title: 'Gutschein für einen Töpferkurs', price: eur(40, 60), links: [{ url: shop('pottery-workshop') }], reallyWant: true },
    { title: 'Leinenschürze', variant: 'Salbeigrün', price: eur(29) },
  ],
  bram: [
    { title: 'Brettspiel: Cascadia', price: eur(35), links: [{ url: shop('cascadia') }] },
    { title: 'Akku-Fahrradlampen', price: eur(25) },
  ],
  chloe: [
    { title: 'Monstera', description: 'Eine kleine, meine Wohnung ist winzig.', price: eur(20) },
    { title: 'Duftkerze', variant: 'Feige oder Zeder', price: eur(18), links: [{ url: shop('candle') }] },
    { kind: 'donation', title: 'Eine Spende ans Tierheim', links: [{ url: shop('animal-shelter') }] },
  ],
  eva: [
    { title: 'Füller', price: eur(30), links: [{ url: shop('fountain-pen') }], reallyWant: true },
    { title: 'Notizbuch A5, gepunktet', price: eur(14) },
  ],
  femke: [
    { title: 'Yogamatte', variant: 'Nicht lila', price: eur(45), links: [{ url: shop('yoga-mat') }] },
    { title: 'Probierset loser Tee', price: eur(22) },
  ],
  gilles: [
    { title: 'Geschenkset Chilisoßen', price: eur(28), links: [{ url: shop('hot-sauce') }] },
    { title: 'Kind of Blue auf Vinyl', price: eur(25) },
  ],
  hanne: [
    { title: 'Puzzle, 1000 Teile', description: 'Landschaften, bitte keine Katzen.', price: eur(19) },
    { title: 'Ottolenghi-Kochbuch', price: eur(30), links: [{ url: shop('cookbook') }] },
  ],
  jonas: [
    { title: 'Kopfhörer-Etui', price: eur(15) },
    { title: 'Chalkbag zum Klettern', variant: 'Farbe egal', price: eur(20), links: [{ url: shop('chalk-bag') }] },
  ],
};
