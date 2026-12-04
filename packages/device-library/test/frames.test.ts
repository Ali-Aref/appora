import { describe, expect, it } from 'vitest';
import {
  DeviceFrameError,
  getDeviceFrame,
  listDeviceFrames,
  resolveDeviceGeometry,
} from '../src';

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
    const frame = { ...getDeviceFrame('phone-pro-67')!, supportedOrientations: ['portrait'] as const };
    expect(() => resolveDeviceGeometry(frame as never, 'landscape')).toThrowError(DeviceFrameError);
  });
});
