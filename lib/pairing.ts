/**
 * Airmail pairing: a signed-out device shows a QR code and a motif; a phone that is signed in scans it, picks the
 * same motif and lets the device in (issue #2). Shared by browser and server; the server side is lib/server/pairing.ts.
 */
export const PAIR_MOTIFS = ['tree', 'gift', 'star', 'snowflake', 'bell', 'cookie', 'candy-cane'] as const;
export type PairMotif = (typeof PAIR_MOTIFS)[number];

/** Motifs the phone offers. Guessing blind hits one in this many, and a wrong pick burns the code. */
export const PAIR_CHOICES = 4;

/** How long a code waits for the phone. Short: it only has to cross the table. */
export const PAIR_TTL_MS = 2 * 60 * 1000;

/** How often the new device asks whether the phone said yes. */
export const PAIR_POLL_MS = 2_000;

export const PAIR_LINK_PATH = '/pair';

const PAIR_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export const isPairMotif = (value: unknown): value is PairMotif => PAIR_MOTIFS.includes(value as PairMotif);

/** The id from a scanned link, its fragment or the bare id; null for anything else. */
export const pairIdFromLink = (input: string): string | null => {
  const text = input.trim();
  if (text.length > 300) return null;
  const candidate = text.includes('#') ? text.slice(text.lastIndexOf('#') + 1) : text;
  return PAIR_ID_PATTERN.test(candidate) ? candidate : null;
};

/** The id goes in the fragment, which browsers never send to the server. */
export const pairLink = (origin: string, id: string): string => `${origin}${PAIR_LINK_PATH}#${id}`;

// First match wins: Edge and Samsung Internet also say Chrome, Chrome also says Safari, Android also says Linux.
const SYSTEMS: [RegExp, string][] = [
  [/SMART-TV|SmartTV|Tizen|Web0S|webOS|BRAVIA/i, 'Smart-TV'],
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/CrOS/, 'ChromeOS'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/Windows/, 'Windows'],
  [/Linux|X11/, 'Linux'],
];
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

/** "Mac · Safari" from a user agent, so the phone can say which device it lets in; '' when unclear. */
export const deviceLabel = (userAgent: string | null | undefined): string => {
  if (!userAgent || userAgent.length > 1000) return '';
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  return [system, browser].filter(Boolean).join(' · ');
};
