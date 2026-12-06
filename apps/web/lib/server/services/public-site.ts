import 'server-only';
import type { DesignDocument } from '@appora/design-document';
import {
  deviceFrameStyleLabel,
  listDeviceFrames,
  listDevicePresets,
  listFrameStyles,
  getDeviceFrame,
  presetCaptureSize,
  type DeviceFrame,
  type DevicePreset,
} from '@appora/device-library';
import { storeTargetsForPreset } from '@appora/store-specs';
import { getPlatformTemplateDetail, listPublishedPlatformTemplates } from './platform-templates';
import { getPublishedDeviceMetadata } from './device-admin';
import {
  getBuiltinTemplate,
  listBuiltinTemplates,
  templatePreviewAssetUrls,
  type BuiltinTemplateDefinition,
} from '../../templates/catalog';

export type PublicTemplateSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  style: string;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  screenCount: number;
  version: number;
  license: string;
  origin: 'built-in' | 'platform';
  cover: {
    background: string;
    surface: string;
    accent: string;
    accent2: string;
    text: string;
  };
};

export type PublicTemplateDetail = PublicTemplateSummary & {
  document: DesignDocument;
  preview: Record<string, string>;
};

function coverFromDocument(document: DesignDocument) {
  const colors = document.tokens.colors;
  return {
    background: colors.background ?? '#0B1020',
    surface: colors.surface ?? colors.background ?? '#111827',
    accent: colors.accent ?? '#6366F1',
    accent2: colors.accent2 ?? colors.accent ?? '#22D3EE',
    text: colors.text ?? '#FFFFFF',
  };
}

function builtinSummary(template: BuiltinTemplateDefinition): PublicTemplateSummary {
  return {
    id: template.id,
    slug: template.slug,
    name: template.name,
    description: template.description,
    category: template.category,
    style: template.style,
    tags: template.tags,
    platforms: template.platforms,
    deviceFamilies: template.deviceFamilies,
    screenCount: template.document.artboards.length,
    version: template.version,
    license: template.license,
    origin: 'built-in',
    cover: coverFromDocument(template.document),
  };
}

export async function listPublicTemplates(): Promise<PublicTemplateSummary[]> {
  const builtins = listBuiltinTemplates().map(builtinSummary);
  const platform = (await listPublishedPlatformTemplates()).map((template) => ({
    id: template.id,
    slug: template.slug,
    name: template.name,
    description: template.description,
    category: template.category,
    style: template.style,
    tags: template.tags,
    platforms: template.platforms,
    deviceFamilies: template.deviceFamilies,
    screenCount: template.screenCount,
    version: template.currentVersion,
    license: template.license,
    origin: 'platform' as const,
    cover: template.cover,
  }));
  return [...builtins, ...platform];
}

export async function getPublicTemplate(idOrSlug: string): Promise<PublicTemplateDetail | null> {
  const builtin =
    getBuiltinTemplate(idOrSlug) ??
    listBuiltinTemplates().find((template) => template.slug === idOrSlug);
  if (builtin) {
    return {
      ...builtinSummary(builtin),
      document: structuredClone(builtin.document),
      preview: templatePreviewAssetUrls(builtin),
    };
  }
  const platform = await getPlatformTemplateDetail(idOrSlug);
  if (!platform) return null;
  return {
    id: platform.id,
    slug: platform.slug,
    name: platform.name,
    description: platform.description,
    category: platform.category,
    style: platform.style,
    tags: platform.tags,
    platforms: platform.platforms,
    deviceFamilies: platform.deviceFamilies,
    screenCount: platform.screenCount,
    version: platform.currentVersion,
    license: platform.license,
    origin: 'platform',
    cover: platform.cover,
    document: structuredClone(platform.document),
    preview: platform.preview,
  };
}

export type PublicDeviceSummary = {
  frameId: string;
  name: string;
  version: number;
  platform: string;
  family: string;
  style: string;
  styleLabel: string;
  screen: { width: number; height: number };
  body: { width: number; height: number };
  licensing: DeviceFrame['licensing'];
  notes: string;
  presets: PublicPresetSummary[];
  metadataVersion: number | null;
};

export type PublicPresetSummary = {
  id: string;
  name: string;
  platform: string;
  family: string;
  capture: { width: number; height: number };
  storeKeys: string[];
  storeTargets: string[];
};

function presetSummary(preset: DevicePreset): PublicPresetSummary {
  return {
    id: preset.id,
    name: preset.name,
    platform: preset.platform,
    family: preset.family,
    capture: presetCaptureSize(preset, 'portrait'),
    storeKeys: [preset.storeKey],
    storeTargets: storeTargetsForPreset(preset.id).map((target) => target.id),
  };
}

export async function listPublicDevices(): Promise<PublicDeviceSummary[]> {
  const metadata = await getPublishedDeviceMetadata();
  const presets = listDevicePresets();
  return listDeviceFrames({ style: 'realistic' }).map((frame) => {
    const override = metadata.get(frame.id);
    return {
      frameId: frame.id,
      name: override?.metadata.name ?? frame.name,
      version: frame.version,
      platform: frame.platform,
      family: frame.family,
      style: frame.style,
      styleLabel: deviceFrameStyleLabel(frame.style),
      screen: { width: frame.screen.width, height: frame.screen.height },
      body: { width: frame.body.width, height: frame.body.height },
      licensing:
        (override?.metadata.licensing as DeviceFrame['licensing'] | undefined) ?? frame.licensing,
      notes: override?.metadata.notes ?? 'Original vector geometry authored for Appora.',
      presets: presets.filter((preset) => preset.frameId === frame.id).map(presetSummary),
      metadataVersion: override?.version ?? null,
    };
  });
}

export async function getPublicDevice(
  id: string,
): Promise<
  | (PublicDeviceSummary & { styles: { id: string; name: string; style: string; label: string }[] })
  | null
> {
  const devices = await listPublicDevices();
  const device = devices.find((entry) => entry.frameId === id);
  if (!device) return null;
  const base = getDeviceFrame(id);
  if (!base) return null;
  const styles = listFrameStyles(id).map((frame) => ({
    id: frame.id,
    name: frame.name,
    style: frame.style,
    label: deviceFrameStyleLabel(frame.style),
  }));
  return { ...device, styles };
}
