import { withSentryConfig } from '@sentry/nextjs/config';

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

// One static policy for every page, no nonce: a nonce needs per-request rendering, and the pages are prerendered.
// `pnpm build` swaps 'unsafe-inline' for the hashes of the inline scripts (theme, locale, Turbopack's chunk loader)
// once they exist (scripts/csp-hashes.mjs); dev keeps it. React needs eval only in development.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${sentryDsn ? ` ${new URL(sentryDsn).origin}` : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export default withSentryConfig(
  {
    // No `i18n`: only the indexable pages have the language in the URL, as pages/de/.
    // The dashboard moved; old links and bookmarks keep working.
    redirects: async () => [{ source: '/groups', destination: '/app', permanent: true }],
    poweredByHeader: false,
    headers: async () => [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Join and invite links carry their token in the URL.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
        ],
      },
    ],
    experimental: { globalNotFound: true },
  },
  {
    // Source maps upload only when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are set.
    silent: !process.env.CI,
    telemetry: false,
    // No tracing, so no build-time instrumentation of server dependencies.
    buildTimeInstrumentation: false,
  }
);
