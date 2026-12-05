import { describe, expect, it } from 'vitest';
import {
  CAPTURE_ASPECT_TOLERANCE,
  DeviceFrameError,
  checkCaptureAspect,
  checkPresetCapture,
  deviceScreenAspect,
  getDeviceFrame,
  getDevicePreset,
  listDeviceFrames,
  listDevicePresets,
  listFrameStyles,
  presetCaptureSize,
  presetForFrame,
  resolveDeviceGeometry,
} from '../src';
import { DEVICE_FRAME_STYLES } from '../src/types';

describe('device library', () => {
  it('pins versions and resolves known frames', () => {
    const frame = getDeviceFrame('phone-pro-67', 1);
    expect(frame?.screen.width).toBe(1179);
    expect(getDeviceFrame('phone-pro-67', 99)).toBeUndefined();
  });

  it('ships original-vector licensing metadata for every frame', () => {
    for (const frame of listDeviceFrames()) {
      expect(frame.licensing.kind).toBe('original-vector');
      expect(frame.licensing.note.length).toBeGreaterThan(10);
      expect(frame.licensing.license.length).toBeGreaterThan(5);
      expect(frame.licensing.attributionRequired).toBe(false);
    }
  });

  it('returns a screen rect fully inside the body', () => {
    for (const frame of listDeviceFrames()) {
      const geometry = resolveDeviceGeometry(frame);
      expect(geometry.screen.x).toBeGreaterThanOrEqual(0);
      expect(geometry.screen.y).toBeGreaterThanOrEqual(0);
      expect(geometry.screen.x + geometry.screen.width).toBeLessThanOrEqual(geometry.body.width);
      expect(geometry.screen.y + geometry.screen.height).toBeLessThanOrEqual(geometry.body.height);
    }
  });

  it('rotates the geometry for landscape without changing area', () => {
    const frame = getDeviceFrame('phone-pro-67')!;
    const portrait = resolveDeviceGeometry(frame, 'portrait');
    const landscape = resolveDeviceGeometry(frame, 'landscape');
    expect(landscape.body.width).toBe(portrait.body.height);
    expect(landscape.body.height).toBe(portrait.body.width);
    expect(landscape.screen.width).toBe(portrait.screen.height);
    expect(landscape.screen.height).toBe(portrait.screen.width);
  });

  it('rejects an unsupported orientation', () => {
    const frame = {
      ...getDeviceFrame('phone-pro-67')!,
      supportedOrientations: ['portrait'] as const,
    };
    expect(() => resolveDeviceGeometry(frame as never, 'landscape')).toThrowError(DeviceFrameError);
  });

  it('covers iPhone, Android phone, iPad and Android tablet with every style', () => {
    for (const family of ['phone', 'tablet'] as const) {
      for (const platform of ['ios', 'android'] as const) {
        for (const style of DEVICE_FRAME_STYLES) {
          expect(
            listDeviceFrames({ family, platform, style }).length,
            `${platform} ${family} ${style}`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps the screen mask identical across frame styles', () => {
    const base = getDeviceFrame('phone-pro-67')!;
    for (const style of DEVICE_FRAME_STYLES) {
      const frame = listFrameStyles('phone-pro-67').find((item) => item.style === style)!;
      expect(frame.screen).toEqual(base.screen);
      const geometry = resolveDeviceGeometry(frame);
      expect(geometry.screen.width).toBe(base.screenRect.width);
      expect(geometry.screen.height).toBe(base.screenRect.height);
    }
  });

  it('makes frameless geometry body equal the screen', () => {
    const frame = getDeviceFrame('phone-pro-67-frameless')!;
    const geometry = resolveDeviceGeometry(frame);
    expect(geometry.style).toBe('frameless');
    expect(geometry.body.width).toBe(geometry.screen.width);
    expect(geometry.body.height).toBe(geometry.screen.height);
    expect(geometry.cutout).toBeUndefined();
    expect(geometry.buttons).toHaveLength(0);
  });

  it('maps presets to frames and preserves portrait/landscape capture sizes', () => {
    const preset = getDevicePreset('iphone-67')!;
    expect(preset.frameId).toBe('phone-pro-67');
    expect(presetForFrame('phone-pro-67-clay')?.id).toBe('iphone-67');
    expect(presetCaptureSize(preset)).toEqual({ width: 1290, height: 2796 });
    expect(presetCaptureSize(preset, 'landscape')).toEqual({ width: 2796, height: 1290 });
    expect(listDevicePresets({ family: 'tablet' })).toHaveLength(3);
  });

  it('validates capture aspect ratios with an explicit result', () => {
    expect(deviceScreenAspect(getDeviceFrame('phone-pro-67')!)).toBeCloseTo(1179 / 2556, 4);
    const good = checkCaptureAspect('phone-pro-67', 'portrait', 1290, 2796);
    expect(good.ok).toBe(true);
    expect(good.tolerance).toBe(CAPTURE_ASPECT_TOLERANCE);

    const bad = checkCaptureAspect('phone-pro-67', 'portrait', 2048, 2732);
    expect(bad.ok).toBe(false);
    expect(bad.message).toMatch(/does not match/);

    const landscape = checkCaptureAspect('phone-pro-67', 'landscape', 2796, 1290);
    expect(landscape.ok).toBe(true);

    expect(checkPresetCapture('android-phone', 'portrait', 1080, 2400).ok).toBe(true);
    expect(checkPresetCapture('missing', 'portrait', 100, 100).ok).toBe(false);
  });
});
