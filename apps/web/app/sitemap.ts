import type { MetadataRoute } from 'next';
import { listDeviceFrames } from '@appora/device-library';
import { listPublishedPlatformTemplates } from '@/lib/server/services/platform-templates';
import { listBuiltinTemplates } from '@/lib/templates/catalog';

const base = process.env.APP_URL ?? 'http://localhost:3000';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes = [
    '',
    '/templates',
    '/devices',
    '/store-sizes',
    '/tools',
    '/tools/validator',
    '/tools/convert',
    '/tools/mockup',
    '/docs',
    '/design-system',
  ].map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : path.startsWith('/tools') ? 0.7 : 0.8,
  }));

  const templates = listBuiltinTemplates().map((template) => ({
    url: `${base}/templates/${template.slug}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  let platformTemplates: MetadataRoute.Sitemap = [];
  try {
    platformTemplates = (await listPublishedPlatformTemplates()).map((template) => ({
      url: `${base}/templates/${template.slug}`,
      lastModified: template.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }));
  } catch {
    platformTemplates = [];
  }

  const devices = listDeviceFrames({ style: 'realistic' }).map((frame) => ({
    url: `${base}/devices/${frame.id}`,
    lastModified: now,
    changeFrequency: 'yearly' as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...templates, ...platformTemplates, ...devices];
}
