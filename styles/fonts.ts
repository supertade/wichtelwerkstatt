import { Bagel_Fat_One, Caveat, Nunito } from 'next/font/google';

// Self-hosted at build time; the generated fallback font metrics prevent layout shift.
// Wichtelpost design (design/wichtelpost): Bagel Fat One for headings, Nunito for text, Caveat for handwriting.
export const headingFont = Bagel_Fat_One({ weight: '400', subsets: ['latin', 'latin-ext'] });
export const bodyFont = Nunito({ subsets: ['latin', 'latin-ext'] });
export const handFont = Caveat({ weight: ['600', '700'], subsets: ['latin', 'latin-ext'] });
