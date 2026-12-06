import type { ComponentProps } from 'react';

/** The Wichtel in its hat, red unless `hat` says otherwise, drawn as in design/wichtelpost (64×64). */
export const WichtelHat = ({ hat = '#D7263D', ...props }: ComponentProps<'svg'> & { hat?: string }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true" {...props}>
    <path d="M30 4C40 10 50 24 54 38H10C14 24 22 12 30 4z" fill={hat} stroke="#2B1D14" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="30" cy="6" r="5" fill="#FFF8EC" stroke="#2B1D14" strokeWidth="3" />
    <rect x="7" y="34" width="50" height="9" rx="4.5" fill="#FFF8EC" stroke="#2B1D14" strokeWidth="3" />
    <path d="M12 44c0 11 9 18 20 18s20-7 20-18z" fill="#FFF8EC" stroke="#2B1D14" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="32" cy="46" r="6" fill="#F6A28F" stroke="#2B1D14" strokeWidth="3" />
  </svg>
);

const starPath = 'M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z';

/** A star, gold with an ink outline unless `fill` says otherwise (then without outline). */
export const PostStar = ({ fill, ...props }: ComponentProps<'svg'> & { fill?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
    {fill ? <path d={starPath} fill={fill} /> : <path d={starPath} fill="#F2B632" stroke="#2B1D14" strokeWidth="1.7" strokeLinejoin="round" />}
  </svg>
);
