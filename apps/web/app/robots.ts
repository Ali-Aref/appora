import type { MetadataRoute } from 'next';

const base = process.env.APP_URL ?? 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/dashboard', '/studio', '/local', '/api', '/sign-in', '/sign-up'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
