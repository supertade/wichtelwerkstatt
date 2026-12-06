import type { SVGProps } from 'react';

type WichtelLogoProps = SVGProps<SVGSVGElement> & { hat?: string };

// The Wichtelpost mark: a Wichtel with its hat (design/wichtelpost). Drawn in a 64 grid, scaled
// into the 144 viewBox the animations (components/logo-animation/logo-moves.ts) are tuned for;
// data-part names and transform origins are the ones those moves drive.
export const WichtelLogo = ({ hat = '#D7263D', ...props }: WichtelLogoProps) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" {...props}>
    <g data-part="tip-left" style={{ transformOrigin: '0px 136px' }}>
      <g data-part="tip-right" style={{ transformOrigin: '136px 136px' }}>
        <g data-part="body" style={{ transformOrigin: '68px 136px' }}>
          <g transform="scale(2.25)" stroke="#2B1D14" strokeWidth="3" strokeLinejoin="round">
            <path d="M30 4C40 10 50 24 54 38H10C14 24 22 12 30 4z" fill={hat} />
            <circle cx="30" cy="6" r="5" fill="#FFF8EC" />
            <rect x="7" y="34" width="50" height="9" rx="4.5" fill="#FFF8EC" />
            <path d="M12 44c0 11 9 18 20 18s20-7 20-18z" fill="#FFF8EC" />
            <g data-part="shadow" />
            <g data-part="mouth" />
            <g data-part="eyes" style={{ transformOrigin: '32px 46px' }}>
              <circle cx="32" cy="46" r="6" fill="#F6A28F" />
            </g>
          </g>
        </g>
      </g>
    </g>
  </svg>
);
