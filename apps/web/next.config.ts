import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    '@appora/ui',
    '@appora/ai-core',
    '@appora/design-document',
    '@appora/editor-core',
    '@appora/renderer',
    '@appora/device-library',
    '@appora/test-fixtures',
    '@appora/contracts',
    '@appora/database',
    '@appora/export-core',
    '@appora/store-specs',
  ],
  serverExternalPackages: ['sharp', '@electric-sql/pglite', 'pg', 'bcryptjs', 'bullmq', 'ioredis'],
  experimental: {
    optimizePackageImports: ['lucide-react', '@appora/ui'],
  },
  outputFileTracingIncludes: {
    '/api/fixtures/**': ['../../packages/test-fixtures/assets/**'],
  },
  async headers() {
    const production = process.env.NODE_ENV === 'production';
    const appOrigin = (() => {
      try {
        return new URL(process.env.APP_URL ?? 'http://localhost:3000').origin;
      } catch {
        return 'http://localhost:3000';
      }
    })();
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${production ? '' : " 'unsafe-eval'"}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src 'self' ${appOrigin}${production ? '' : ' ws://localhost:* http://localhost:*'}`,
      "media-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "worker-src 'self' blob:",
      ...(production ? ['upgrade-insecure-requests'] : []),
    ].join('; ');
    const headers = [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
      { key: 'X-DNS-Prefetch-Control', value: 'off' },
      { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
      {
        key: 'Permissions-Policy',
        value:
          'camera=(), microphone=(), geolocation=(), browsing-topics=(), usb=(), payment=(), publickey-credentials-get=()',
      },
    ];
    if (production) {
      headers.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      });
    }
    return [
      {
        source: '/(.*)',
        headers,
      },
    ];
  },
};

export default nextConfig;
