import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    '@appora/ui',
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
  serverExternalPackages: [
    'sharp',
    '@electric-sql/pglite',
    'pg',
    'bcryptjs',
    'bullmq',
    'ioredis',
  ],
  experimental: {
    optimizePackageImports: ['lucide-react', '@appora/ui'],
  },
  outputFileTracingIncludes: {
    '/api/fixtures/**': ['../../packages/test-fixtures/assets/**'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
