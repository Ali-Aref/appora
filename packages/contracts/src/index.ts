import { designDocumentSchema } from '@appora/design-document';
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
});

export const assetMimeTypeSchema = z.enum(['image/png', 'image/jpeg']);

export const MAX_CAPTURE_BYTES = 20 * 1024 * 1024;
export const MAX_CAPTURE_PIXELS = 40_000_000;
export const MAX_CAPTURE_SIDE = 12_000;

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};
