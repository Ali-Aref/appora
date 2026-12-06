'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/server/session';
import {
  adminCancelExport,
  adminRetryExport,
  upsertContentBlock,
} from '@/lib/server/services/admin';
import {
  archiveAdminStoreSpec,
  createAdminStoreSpecDraft,
  publishAdminStoreSpec,
  rollbackAdminStoreSpec,
  updateAdminStoreSpecDraft,
} from '@/lib/server/services/store-specs-admin';
import {
  createDeviceVersionDraft,
  archiveDeviceVersion,
  publishDeviceVersion,
} from '@/lib/server/services/device-admin';
import {
  createPlatformTemplateDraft,
  generatePlatformTemplatePreview,
  setPlatformTemplateStatus,
} from '@/lib/server/services/platform-templates';
import { updatePlatformRole } from '@/lib/server/services/users';

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value : '';
}

function notice(path: string, message: string, kind: 'notice' | 'error' = 'notice'): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`);
}

function failure(path: string, error: unknown): never {
  notice(path, error instanceof Error ? error.message : 'The action failed.', 'error');
}

function parseSpecification(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error('The specification is not valid JSON.');
  }
}

export async function adminTemplateDraftAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await createPlatformTemplateDraft({
      actorId: user.id,
      actorEmail: user.email,
      builtinId: text(formData, 'builtinId'),
      name: text(formData, 'name') || undefined,
      description: text(formData, 'description') || undefined,
    });
    revalidatePath('/admin/templates');
    revalidatePath('/dashboard/templates');
    notice('/admin/templates', 'Template draft created.');
  } catch (error) {
    failure('/admin/templates', error);
  }
}

export async function adminTemplatePreviewAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await generatePlatformTemplatePreview({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
    });
    revalidatePath('/admin/templates');
    notice('/admin/templates', 'Previews generated.');
  } catch (error) {
    failure('/admin/templates', error);
  }
}

export async function adminTemplateStatusAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const status = text(formData, 'status');
  if (!['draft', 'review', 'published', 'archived'].includes(status)) {
    notice('/admin/templates', 'Unknown template status.', 'error');
  }
  try {
    await setPlatformTemplateStatus({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
      status: status as 'draft' | 'review' | 'published' | 'archived',
    });
    revalidatePath('/admin/templates');
    revalidatePath('/dashboard/templates');
    revalidatePath('/templates');
    notice('/admin/templates', `Template moved to ${status}.`);
  } catch (error) {
    failure('/admin/templates', error);
  }
}

export async function adminStoreSpecCreateAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    const storeId = text(formData, 'storeId');
    const version = text(formData, 'version');
    const specification = parseSpecification(text(formData, 'specification'));
    if (specification && typeof specification === 'object' && !Array.isArray(specification)) {
      const record = specification as Record<string, unknown>;
      record.storeId = storeId;
      record.version = version;
      record.id = `${storeId}-${version.replace(/[^a-zA-Z0-9._-]+/g, '-')}`;
    }
    await createAdminStoreSpecDraft({
      actorId: user.id,
      actorEmail: user.email,
      data: {
        storeId,
        version,
        changelog: text(formData, 'changelog'),
        basedOnVersion: text(formData, 'basedOnVersion') || undefined,
        specification,
      },
    });
    revalidatePath('/admin/store-specs');
    notice('/admin/store-specs', 'Store specification draft created.');
  } catch (error) {
    failure('/admin/store-specs', error);
  }
}

export async function adminStoreSpecUpdateAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await updateAdminStoreSpecDraft({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
      specification: parseSpecification(text(formData, 'specification')),
      changelog: text(formData, 'changelog'),
    });
    revalidatePath('/admin/store-specs');
    notice('/admin/store-specs', 'Draft updated.');
  } catch (error) {
    failure('/admin/store-specs', error);
  }
}

export async function adminStoreSpecPublishAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await publishAdminStoreSpec({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
    });
    revalidatePath('/admin/store-specs');
    revalidatePath('/store-sizes');
    notice('/admin/store-specs', 'Store specification published.');
  } catch (error) {
    failure('/admin/store-specs', error);
  }
}

export async function adminStoreSpecRollbackAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await rollbackAdminStoreSpec({
      actorId: user.id,
      actorEmail: user.email,
      storeId: text(formData, 'storeId'),
      targetVersion: text(formData, 'targetVersion'),
    });
    revalidatePath('/admin/store-specs');
    revalidatePath('/store-sizes');
    notice('/admin/store-specs', 'Store specification rolled back.');
  } catch (error) {
    failure('/admin/store-specs', error);
  }
}

export async function adminStoreSpecArchiveAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await archiveAdminStoreSpec({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
    });
    revalidatePath('/admin/store-specs');
    notice('/admin/store-specs', 'Store specification archived.');
  } catch (error) {
    failure('/admin/store-specs', error);
  }
}

export async function adminDeviceVersionAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const frameId = text(formData, 'frameId');
  try {
    await createDeviceVersionDraft({
      actorId: user.id,
      actorEmail: user.email,
      frameId,
      changelog: text(formData, 'changelog'),
      metadata: {
        name: text(formData, 'name'),
        platform: text(formData, 'platform'),
        family: text(formData, 'family'),
        style: text(formData, 'style'),
        licensing: {
          kind: 'original-vector',
          license: text(formData, 'license'),
          note: text(formData, 'licenseNote'),
          attributionRequired: formData.get('attributionRequired') === 'on',
        },
        notes: text(formData, 'notes'),
      },
    });
    revalidatePath('/admin/devices');
    notice('/admin/devices', 'Device asset version draft created.');
  } catch (error) {
    failure('/admin/devices', error);
  }
}

export async function adminDevicePublishAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await publishDeviceVersion({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
    });
    revalidatePath('/admin/devices');
    revalidatePath('/devices');
    notice('/admin/devices', 'Device asset version published.');
  } catch (error) {
    failure('/admin/devices', error);
  }
}

export async function adminDeviceArchiveAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await archiveDeviceVersion({
      actorId: user.id,
      actorEmail: user.email,
      id: text(formData, 'id'),
    });
    revalidatePath('/admin/devices');
    notice('/admin/devices', 'Device asset version archived.');
  } catch (error) {
    failure('/admin/devices', error);
  }
}

export async function adminRoleAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const role = text(formData, 'platformRole');
  if (role !== 'member' && role !== 'admin') {
    notice('/admin/users', 'Unknown role.', 'error');
  }
  try {
    await updatePlatformRole({
      actorId: user.id,
      userId: text(formData, 'userId'),
      platformRole: role,
    });
    revalidatePath('/admin/users');
    revalidatePath('/admin/audit');
    notice('/admin/users', 'Platform role updated.');
  } catch (error) {
    failure('/admin/users', error);
  }
}

export async function adminContentAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await upsertContentBlock({
      actorId: user.id,
      actorEmail: user.email,
      key: text(formData, 'key'),
      title: text(formData, 'title'),
      body: text(formData, 'body'),
    });
    revalidatePath('/admin/content');
    revalidatePath('/templates');
    notice('/admin/content', 'Content block saved.');
  } catch (error) {
    failure('/admin/content', error);
  }
}

export async function adminCancelExportAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await adminCancelExport({
      actorId: user.id,
      actorEmail: user.email,
      jobId: text(formData, 'jobId'),
    });
    revalidatePath('/admin/exports');
    notice('/admin/exports', 'Export cancelled.');
  } catch (error) {
    failure('/admin/exports', error);
  }
}

export async function adminRetryExportAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  try {
    await adminRetryExport({
      actorId: user.id,
      actorEmail: user.email,
      jobId: text(formData, 'jobId'),
    });
    revalidatePath('/admin/exports');
    notice('/admin/exports', 'Export queued for retry.');
  } catch (error) {
    failure('/admin/exports', error);
  }
}
