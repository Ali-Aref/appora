import { createHash } from 'node:crypto';
import { getStoreTarget, getStoreSpecificationForStore } from '@appora/store-specs';
import type {
  PublishDeviceClass,
  PublishFileSnapshot,
  PublishOperationAction,
  PublishPlan,
  PublishPlanGroup,
  PublishPlanInput,
  PublishPlanOperation,
  RemoteGroup,
  RemoteInventory,
  RemoteScreenshot,
  StoreId,
} from './types';

/** Apple screenshot display types supported by the current App Store Connect API. */
const APPLE_DISPLAY_TYPES: Record<string, string> = {
  'apple:iphone-dynamic-island-medium': 'APP_IPHONE_61',
  'apple:iphone-dynamic-island-large': 'APP_IPHONE_67',
  'apple:iphone-face-id-large': 'APP_IPHONE_65',
  'apple:ipad-13': 'APP_IPAD_PRO_3GEN_129',
  'apple:ipad-11': 'APP_IPAD_PRO_3GEN_11',
};

/** Google Play Android Publisher listing image types. */
const GOOGLE_IMAGE_TYPES: Record<string, string> = {
  'google:phone': 'phoneScreenshots',
  'google:tablet': 'tenInchScreenshots',
  'google:feature-graphic': 'featureGraphic',
};

const APPLE_REVERSE = new Map(Object.entries(APPLE_DISPLAY_TYPES).map(([id, type]) => [type, id]));
const GOOGLE_REVERSE = new Map(Object.entries(GOOGLE_IMAGE_TYPES).map(([id, type]) => [type, id]));

export function displayTypeFor(storeId: StoreId, targetId: string): string | undefined {
  return storeId === 'apple-app-store'
    ? APPLE_DISPLAY_TYPES[targetId]
    : GOOGLE_IMAGE_TYPES[targetId];
}

export function targetForDisplayType(
  storeId: StoreId,
  displayType: string,
): { targetId: string; deviceClass: PublishDeviceClass } | undefined {
  const targetId =
    storeId === 'apple-app-store'
      ? APPLE_REVERSE.get(displayType)
      : GOOGLE_REVERSE.get(displayType);
  if (!targetId) return undefined;
  return {
    targetId,
    deviceClass:
      targetId === 'google:feature-graphic'
        ? 'feature-graphic'
        : (getStoreTarget(targetId)?.deviceClass ?? 'phone'),
  };
}

export function publishGroupKey(targetId: string, storeLocale: string): string {
  return `${targetId}::${storeLocale}`;
}

/** Canonical JSON with sorted object keys, used to make plan hashes stable. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((entry) => stableStringify(entry)).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

export function hashPublishPlan(plan: Omit<PublishPlan, 'planHash'>): string {
  return createHash('sha256').update(stableStringify(plan)).digest('hex');
}

function operationId(
  groupKey: string,
  action: PublishOperationAction,
  order: number,
  remoteId?: string,
): string {
  return `op_${createHash('sha256')
    .update(`${groupKey}:${action}:${order}:${remoteId ?? ''}`)
    .digest('hex')
    .slice(0, 20)}`;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function maxForTarget(storeId: StoreId, targetId: string): number {
  if (targetId === 'google:feature-graphic') {
    return getStoreSpecificationForStore(storeId)?.featureGraphic ? 1 : 0;
  }
  return getStoreTarget(targetId)?.count.max ?? 0;
}

function deviceClassFor(
  targetId: string,
  files: readonly PublishFileSnapshot[],
): PublishDeviceClass {
  if (targetId === 'google:feature-graphic') return 'feature-graphic';
  return files[0]?.deviceClass ?? getStoreTarget(targetId)?.deviceClass ?? 'phone';
}

function remoteForGroup(
  inventory: RemoteInventory,
  targetId: string,
  storeLocale: string,
): RemoteGroup | undefined {
  return inventory.groups.find(
    (group) => group.targetId === targetId && group.storeLocale === storeLocale,
  );
}

function baseOperation(input: {
  groupKey: string;
  action: PublishOperationAction;
  targetId: string;
  deviceClass: PublishDeviceClass;
  displayType: string;
  storeLocale: string;
  order: number;
  file?: PublishFileSnapshot;
  remoteId?: string;
  remoteChecksum?: string | null;
  reason: string;
}): PublishPlanOperation {
  return {
    id: operationId(input.groupKey, input.action, input.order, input.remoteId),
    groupKey: input.groupKey,
    action: input.action,
    targetId: input.targetId,
    deviceClass: input.deviceClass,
    displayType: input.displayType,
    storeLocale: input.storeLocale,
    order: input.order,
    ...(input.file ? { file: input.file } : {}),
    ...(input.remoteId ? { remoteId: input.remoteId } : {}),
    ...(input.remoteChecksum !== undefined ? { remoteChecksum: input.remoteChecksum } : {}),
    reason: input.reason,
  };
}

/** Remote APIs expose different digest algorithms (Apple MD5, Google SHA-256/SHA-1). */
export function checksumMatchesFile(
  file: PublishFileSnapshot,
  remoteChecksum: string | null | undefined,
): boolean {
  if (!remoteChecksum) return false;
  return [file.sha256, file.md5, file.sha1].some(
    (candidate) => candidate !== undefined && candidate === remoteChecksum,
  );
}

function sameLocalAndRemote(
  local: readonly PublishFileSnapshot[],
  remote: readonly RemoteScreenshot[],
): boolean {
  if (local.length !== remote.length) return false;
  return local.every((file, index) => checksumMatchesFile(file, remote[index]?.checksum));
}

function planCounts(operations: readonly PublishPlanOperation[]) {
  return {
    add: operations.filter((operation) => operation.action === 'add').length,
    replace: operations.filter((operation) => operation.action === 'replace').length,
    delete: operations.filter((operation) => operation.action === 'delete').length,
    unchanged: operations.filter((operation) => operation.action === 'unchanged').length,
    total: operations.filter((operation) => operation.action !== 'unchanged').length,
  };
}

/**
 * Builds the immutable review plan. The plan is deterministic for the same
 * export snapshot, inventory and selection, so the confirmation hash cannot be
 * silently reused after the remote listing or scope changes.
 */
export function buildPublishPlan(input: PublishPlanInput): PublishPlan {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const operations: PublishPlanOperation[] = [];
  const groups: PublishPlanGroup[] = [];
  const targetIds = unique(input.targetIds);
  const locales = unique(input.locales);

  if (input.inventory.storeId !== input.storeId) {
    blockers.push('The cached listing inventory belongs to a different store.');
  }
  if (targetIds.length === 0) blockers.push('Select at least one device target.');
  if (locales.length === 0) blockers.push('Select at least one locale.');

  for (const file of input.files) {
    if (file.storeId !== input.storeId) {
      blockers.push(`Exported file ${file.path} belongs to a different store.`);
    }
  }

  const seenGroupKeys = new Set<string>();
  for (const targetId of targetIds) {
    const target = getStoreTarget(targetId);
    if (targetId !== 'google:feature-graphic') {
      if (!target) {
        blockers.push(`Unknown device target "${targetId}".`);
        continue;
      }
      if (target.storeId !== input.storeId) {
        blockers.push(`Target "${target.label}" does not belong to this store.`);
        continue;
      }
    } else if (input.storeId !== 'google-play') {
      blockers.push('Feature graphics are only supported by Google Play.');
      continue;
    }

    const displayType = displayTypeFor(input.storeId, targetId);
    if (!displayType) {
      blockers.push(`No current store display type is mapped for target "${targetId}".`);
      continue;
    }

    for (const locale of locales) {
      const localFiles = input.files
        .filter((file) => file.targetId === targetId && file.locale === locale)
        .sort((a, b) => a.order - b.order);
      if (localFiles.length === 0) {
        blockers.push(
          `The export has no file for ${locale}${target ? ` on ${target.label}` : ''}. Re-run the export with this scope.`,
        );
        continue;
      }
      const storeLocales = unique(localFiles.map((file) => file.storeLocale));
      if (storeLocales.length > 1) {
        blockers.push(
          `Locale ${locale} maps to multiple store locales (${storeLocales.join(', ')}); export one mapping at a time.`,
        );
        continue;
      }
      const storeLocale = storeLocales[0]!;
      const groupKey = publishGroupKey(targetId, storeLocale);
      if (seenGroupKeys.has(groupKey)) continue;
      seenGroupKeys.add(groupKey);

      const max = maxForTarget(input.storeId, targetId);
      if (max === 0) {
        blockers.push(`Target "${targetId}" is not available in the current store specification.`);
        continue;
      }
      if (localFiles.length > max) {
        blockers.push(
          `${localFiles.length} files target ${storeLocale} for "${targetId}", but the store allows at most ${max}.`,
        );
      }
      const duplicateOrder = localFiles.some(
        (file, index) => index > 0 && file.order === localFiles[index - 1]?.order,
      );
      if (duplicateOrder) {
        blockers.push(`Duplicate screenshot order in ${storeLocale} for "${targetId}".`);
      }

      const remoteGroup = remoteForGroup(input.inventory, targetId, storeLocale);
      const remote = [...(remoteGroup?.screenshots ?? [])].sort((a, b) => a.order - b.order);
      const groupOperations: PublishPlanOperation[] = [];
      const deviceClass = deviceClassFor(targetId, localFiles);

      if (input.strategy === 'replace') {
        if (sameLocalAndRemote(localFiles, remote)) {
          localFiles.forEach((file, index) => {
            groupOperations.push(
              baseOperation({
                groupKey,
                action: 'unchanged',
                targetId,
                deviceClass,
                displayType,
                storeLocale,
                order: index,
                file,
                remoteId: remote[index]?.id,
                remoteChecksum: remote[index]?.checksum ?? null,
                reason: 'Remote file already matches this export.',
              }),
            );
          });
        } else {
          remote.forEach((screenshot, index) => {
            groupOperations.push(
              baseOperation({
                groupKey,
                action: 'delete',
                targetId,
                deviceClass,
                displayType,
                storeLocale,
                order: index,
                remoteId: screenshot.id,
                remoteChecksum: screenshot.checksum ?? null,
                reason: 'Replace strategy clears the reviewed scope before uploading in order.',
              }),
            );
          });
          localFiles.forEach((file, index) => {
            groupOperations.push(
              baseOperation({
                groupKey,
                action: remote.length > 0 ? 'replace' : 'add',
                targetId,
                deviceClass,
                displayType,
                storeLocale,
                order: index,
                file,
                reason:
                  remote.length > 0
                    ? 'Uploaded after the reviewed remote files are cleared.'
                    : 'Added in the reviewed screenshot order.',
              }),
            );
          });
        }
      } else {
        const matchedRemoteIds = new Set<string>();
        localFiles.forEach((file, index) => {
          const match = remote.find(
            (screenshot) =>
              !matchedRemoteIds.has(screenshot.id) &&
              checksumMatchesFile(file, screenshot.checksum),
          );
          if (match) matchedRemoteIds.add(match.id);
          groupOperations.push(
            match
              ? baseOperation({
                  groupKey,
                  action: 'unchanged',
                  targetId,
                  deviceClass,
                  displayType,
                  storeLocale,
                  order: index,
                  file,
                  remoteId: match.id,
                  remoteChecksum: match.checksum ?? null,
                  reason: 'An identical remote screenshot already exists.',
                })
              : baseOperation({
                  groupKey,
                  action: 'add',
                  targetId,
                  deviceClass,
                  displayType,
                  storeLocale,
                  order: index,
                  file,
                  reason: 'Added without deleting unrelated remote screenshots.',
                }),
          );
        });
        for (const screenshot of remote) {
          if (matchedRemoteIds.has(screenshot.id)) continue;
          groupOperations.push(
            baseOperation({
              groupKey,
              action: 'unchanged',
              targetId,
              deviceClass,
              displayType,
              storeLocale,
              order: screenshot.order,
              remoteId: screenshot.id,
              remoteChecksum: screenshot.checksum ?? null,
              reason: 'Kept because merge mode never deletes unrelated remote files.',
            }),
          );
        }
      }

      operations.push(...groupOperations);
      const counts = planCounts(groupOperations);
      groups.push({
        key: groupKey,
        targetId,
        deviceClass,
        displayType,
        storeLocale,
        remoteGroupId: remoteGroup?.remoteGroupId ?? null,
        remoteCount: remote.length,
        localCount: localFiles.length,
        counts,
      });
    }
  }

  const counts = planCounts(operations);
  if (input.strategy === 'replace') {
    warnings.push(
      'Replace deletes reviewed remote screenshots before uploading. Appora cannot roll back a completed remote change automatically.',
    );
  } else {
    warnings.push(
      'Merge only adds missing screenshots and keeps every existing remote screenshot, including files outside the reviewed export.',
    );
  }
  if (input.storeId === 'apple-app-store') {
    warnings.push(
      'App Store Connect has no explicit screenshot order field; upload order is used and may need manual confirmation in the console.',
    );
  }
  if (counts.total === 0 && counts.unchanged > 0 && blockers.length === 0) {
    warnings.push(
      'The selected scope already matches this export; confirmation will make no remote changes.',
    );
  }
  if (counts.delete > 0) {
    warnings.push('Remote rollback is not possible: deleted screenshots must be re-uploaded.');
  }

  const withoutHash: Omit<PublishPlan, 'planHash'> = {
    version: 1,
    createdAt: input.createdAt ?? new Date().toISOString(),
    exportJobId: input.exportJobId,
    exportRevisionId: input.exportSnapshot.revisionId,
    exportRevision: input.exportSnapshot.revision,
    exportReleaseId: input.exportSnapshot.releaseId,
    exportReleaseVersion: input.exportSnapshot.releaseVersion,
    exportZipChecksum: input.exportSnapshot.zipChecksum ?? null,
    projectName: input.exportSnapshot.projectName,
    connectionId: input.connectionId,
    storeId: input.storeId,
    localAppId: input.localAppId,
    localAppName: input.localAppName,
    remoteAppId: input.listing.remoteAppId,
    remoteAppName: input.listing.remoteAppName,
    listingId: input.listing.listingId,
    listingName: input.listing.listingName,
    strategy: input.strategy,
    targetIds,
    locales,
    groups,
    operations,
    counts,
    warnings,
    blockers,
    reversible: !operations.some(
      (operation) => operation.action === 'delete' || operation.action === 'replace',
    ),
  };
  return { ...withoutHash, planHash: hashPublishPlan(withoutHash) };
}

/** Groups a plan's operations by their target+locale group. */
export function operationGroups(plan: PublishPlan): Map<string, PublishPlanOperation[]> {
  const grouped = new Map<string, PublishPlanOperation[]>();
  for (const operation of plan.operations) {
    const list = grouped.get(operation.groupKey) ?? [];
    list.push(operation);
    grouped.set(operation.groupKey, list);
  }
  return grouped;
}

/**
 * Rebuilds the remote inventory from the immutable plan and per-operation
 * results. Adapters use this after a successful run so the review screen can
 * show the resulting order without a second remote read.
 */
export function remoteGroupsFromPlan(
  plan: PublishPlan,
  results: readonly { operationId: string; status: string; remoteId?: string }[],
): RemoteGroup[] {
  const resultById = new Map(results.map((result) => [result.operationId, result]));
  const groupByKey = new Map(plan.groups.map((group) => [group.key, group]));
  const groups = new Map<string, RemoteGroup>();
  for (const operation of plan.operations) {
    const definition = groupByKey.get(operation.groupKey);
    if (!definition) continue;
    let group = groups.get(operation.groupKey);
    if (!group) {
      group = {
        key: operation.groupKey,
        targetId: operation.targetId,
        deviceClass: operation.deviceClass,
        displayType: operation.displayType,
        storeLocale: operation.storeLocale,
        remoteGroupId: definition.remoteGroupId ?? null,
        screenshots: [],
      };
      groups.set(operation.groupKey, group);
    }
    if (operation.action === 'delete') continue;
    const result = resultById.get(operation.id);
    if (result?.status === 'failed') continue;
    const remoteId =
      result?.remoteId ??
      operation.remoteId ??
      (operation.action === 'unchanged' ? undefined : undefined);
    if (!remoteId) continue;
    group.screenshots.push({
      id: remoteId,
      order: operation.order,
      checksum: operation.file?.sha256 ?? operation.remoteChecksum ?? null,
      width: operation.file?.width ?? null,
      height: operation.file?.height ?? null,
      fileName: operation.file?.path.split('/').pop() ?? null,
      state: 'COMPLETE',
    });
  }
  return [...groups.values()].map((group) => ({
    ...group,
    screenshots: group.screenshots.sort((a, b) => a.order - b.order),
  }));
}
