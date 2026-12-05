import { getDeviceFrame } from './frames';
import type { DeviceFamily, DeviceOrientation, DevicePlatform, DevicePreset } from './types';

/**
 * Store presets describe what the capture/output must satisfy. They are
 * intentionally not the same object as a visual frame: a preset can survive a
 * frame restyle, and a frame can be used by more than one preset.
 */
const presets: DevicePreset[] = [
  {
    id: 'iphone-67',
    name: 'iPhone 6.7"',
    platform: 'ios',
    family: 'phone',
    frameId: 'phone-pro-67',
    capture: { width: 1290, height: 2796 },
    storeKey: 'APP_IPHONE_67',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
  {
    id: 'iphone-61',
    name: 'iPhone 6.1"',
    platform: 'ios',
    family: 'phone',
    frameId: 'phone-standard-61',
    capture: { width: 1179, height: 2556 },
    storeKey: 'APP_IPHONE_61',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
  {
    id: 'android-phone',
    name: 'Android phone',
    platform: 'android',
    family: 'phone',
    frameId: 'android-phone-68',
    capture: { width: 1080, height: 2400 },
    storeKey: 'PLAY_PHONE',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
  {
    id: 'ipad-129',
    name: 'iPad Pro 12.9"',
    platform: 'ios',
    family: 'tablet',
    frameId: 'tablet-pro-129',
    capture: { width: 2048, height: 2732 },
    storeKey: 'APP_IPAD_PRO_3GEN_129',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
  {
    id: 'ipad-11',
    name: 'iPad Air 11"',
    platform: 'ios',
    family: 'tablet',
    frameId: 'tablet-air-11',
    capture: { width: 1668, height: 2388 },
    storeKey: 'APP_IPAD_PRO_129',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
  {
    id: 'android-tablet',
    name: 'Android tablet',
    platform: 'android',
    family: 'tablet',
    frameId: 'android-tablet-11',
    capture: { width: 1600, height: 2560 },
    storeKey: 'PLAY_TABLET',
    defaultOrientation: 'portrait',
    supportedOrientations: ['portrait', 'landscape'],
  },
];

export function listDevicePresets(filter?: {
  platform?: DevicePlatform;
  family?: DeviceFamily;
}): readonly DevicePreset[] {
  if (!filter) return presets;
  return presets.filter(
    (preset) =>
      (filter.platform === undefined || preset.platform === filter.platform) &&
      (filter.family === undefined || preset.family === filter.family),
  );
}

export function getDevicePreset(id: string): DevicePreset | undefined {
  return presets.find((preset) => preset.id === id);
}

export function presetForFrame(frameId: string): DevicePreset | undefined {
  const baseId = frameId.replace(/-(minimal|clay|frameless)$/, '');
  return presets.find((preset) => preset.frameId === baseId);
}

export function presetForDevice(
  platform: DevicePlatform,
  family: DeviceFamily,
): DevicePreset | undefined {
  return presets.find((preset) => preset.platform === platform && preset.family === family);
}

/** Capture size for the preset in the requested orientation. */
export function presetCaptureSize(
  preset: DevicePreset,
  orientation: DeviceOrientation = 'portrait',
): { width: number; height: number } {
  return orientation === 'portrait'
    ? { ...preset.capture }
    : { width: preset.capture.height, height: preset.capture.width };
}

export function presetFrame(preset: DevicePreset) {
  return getDeviceFrame(preset.frameId);
}
