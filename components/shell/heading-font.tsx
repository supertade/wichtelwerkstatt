import { bodyFont, handFont, headingFont } from '../../styles/fonts';

// Exposes the next/font families to CSS (styles/globals.css --font-heading, --font-sans, --font-hand).
export const HeadingFont = () => (
  <style jsx global>{`
    :root {
      --font-heading-family: ${headingFont.style.fontFamily};
      --font-body-family: ${bodyFont.style.fontFamily};
      --font-hand-family: ${handFont.style.fontFamily};
    }
  `}</style>
);
