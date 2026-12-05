import { brandTokensSchema, designDocumentSchema } from '@appora/design-document';
import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['owner', 'admin', 'editor', 'viewer']);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const appPlatformSchema = z.enum(['ios', 'android', 'universal']);
export type AppPlatform = z.infer<typeof appPlatformSchema>;

export const userEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254, 'Email addresses must be 254 characters or fewer.');

export const userNameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(80, 'Name must be 80 characters or fewer.');

export const userPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(200, 'Password must be 200 characters or fewer.')
  .regex(/[A-Za-z]/, 'Password must include a letter.')
  .regex(/[0-9]/, 'Password must include a number.');

export const signInSchema = z.object({
  email: userEmailSchema,
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const signUpSchema = z.object({
  name: userNameSchema,
  email: userEmailSchema,
  password: userPasswordSchema,
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(80),
});

export const createAppSchema = z.object({
  name: z.string().trim().min(1, 'App name is required.').max(80, 'App name must be 80 characters or fewer.'),
  category: z.string().trim().max(60).optional(),
  platform: appPlatformSchema.default('universal'),
});

export const updateAppSchema = createAppSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Provide at least one field to update.',
);

export const createProjectSchema = z.object({
  appId: z.string().min(1, 'Choose an app.'),
  name: z.string().trim().min(1, 'Project name is required.').max(120, 'Project name must be 120 characters or fewer.'),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required.').max(120),
});

export const saveDocumentSchema = z.object({
  baseRevision: z.number().int().min(0),
  document: designDocumentSchema,
});

export type SaveDocumentInput = z.infer<typeof saveDocumentSchema>;

export const assetListQuerySchema = z.object({
  workspaceId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  q: z.string().trim().max(120).optional(),
  folderId: z.string().min(1).optional(),
  tag: z.string().trim().max(60).optional(),
});

export const assetMimeTypeSchema = z.enum(['image/png', 'image/jpeg']);

export const MAX_CAPTURE_BYTES = 20 * 1024 * 1024;
export const MAX_CAPTURE_PIXELS = 40_000_000;
export const MAX_CAPTURE_SIDE = 12_000;
export const MAX_FONT_BYTES = 5 * 1024 * 1024;

export const TEMPLATE_CATEGORIES = [
  'finance',
  'productivity',
  'health',
  'social',
  'travel',
  'education',
  'commerce',
  'utilities',
  'creator',
  'lifestyle',
] as const;

export const TEMPLATE_STYLES = [
  'dark',
  'light',
  'bold',
  'minimal',
  'playful',
  'editorial',
  'gradient',
] as const;

export const templateCategorySchema = z.enum(TEMPLATE_CATEGORIES);
export const templateStyleSchema = z.enum(TEMPLATE_STYLES);
export const TEMPLATE_STATUSES = ['draft', 'published'] as const;
export const templateStatusSchema = z.enum(TEMPLATE_STATUSES);
export const templateDeviceFamilySchema = z.enum(['phone', 'tablet']);

export const templateMetadataSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required.').max(120),
  description: z.string().trim().max(2000).default(''),
  category: templateCategorySchema.default('productivity'),
  style: templateStyleSchema.default('minimal'),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  platforms: z.array(appPlatformSchema).min(1).default(['universal']),
  deviceFamilies: z.array(templateDeviceFamilySchema).min(1).default(['phone']),
  status: templateStatusSchema.default('draft'),
});

export const saveProjectAsTemplateSchema = templateMetadataSchema;

export const updateTemplateSchema = templateMetadataSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Provide at least one field to update.',
);

export const instantiateTemplateSchema = z.object({
  appId: z.string().min(1, 'Choose an app.'),
  name: z.string().trim().min(1, 'Project name is required.').max(120).optional(),
  version: z.number().int().positive().optional(),
});

export const createAssetFolderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required.').max(60),
});

export const updateAssetSchema = z
  .object({
    originalName: z.string().trim().min(1).max(200).optional(),
    folderId: z.string().min(1).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');

export const createBrandKitSchema = z.object({
  name: z.string().trim().min(1, 'Brand kit name is required.').max(80),
  description: z.string().trim().max(500).default(''),
  tokens: brandTokensSchema,
  logoAssetId: z.string().min(1).nullable().optional(),
  appIconAssetId: z.string().min(1).nullable().optional(),
  fontIds: z.array(z.string().min(1)).max(12).default([]),
});

export const updateBrandKitSchema = createBrandKitSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Provide at least one field to update.',
);

export const brandFontLicenseSchema = z.object({
  family: z.string().trim().min(1, 'Font family is required.').max(120),
  weight: z.coerce.number().int().min(100).max(900).default(400),
  style: z.enum(['normal', 'italic']).default('normal'),
  license: z.string().trim().min(2, 'Record the font licence.').max(200),
  licenseAcknowledged: z
    .union([z.boolean(), z.literal('true'), z.literal('on')])
    .transform((value) => value === true || value === 'true' || value === 'on'),
});

export const FONT_MIME_TYPES = [
  'font/woff2',
  'font/woff',
  'font/ttf',
  'font/otf',
  'application/font-woff',
  'application/x-font-ttf',
  'application/x-font-otf',
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];
export type TemplateStyle = (typeof TEMPLATE_STYLES)[number];
export type TemplateStatus = (typeof TEMPLATE_STATUSES)[number];

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};
