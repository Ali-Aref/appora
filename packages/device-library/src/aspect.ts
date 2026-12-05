import { deviceScreenAspect, getDeviceFrame } from './frames';
import { getDevicePreset } from './presets';
import type { CaptureAspectCheck, DeviceOrientation } from './types';

/** Default relative tolerance: ~1.5% keeps 1179×2556 and 1290×2796 compatible. */
export const CAPTURE_ASPECT_TOLERANCE = 0.015;

export function captureAspect(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return Number.NaN;
  }
  return width / height;
}

/**
 * Validates a capture against the frame's screen mask. A capture with the
 * wrong aspect is not silently cropped into a misleading device screenshot;
 * the caller receives an explicit, user-facing message instead.
 */
export function checkCaptureAspect(
  frameId: string,
  orientation: DeviceOrientation,
  captureWidth: number,
  captureHeight: number,
  tolerance = CAPTURE_ASPECT_TOLERANCE,
): CaptureAspectCheck {
  const frame = getDeviceFrame(frameId);
  const actual = captureAspect(captureWidth, captureHeight);
  if (!frame) {
    return {
      ok: false,
      frameId,
      orientation,
      expected: Number.NaN,
      actual,
      tolerance,
      message: `Unknown device frame "${frameId}".`,
    };
  }
  const expected = deviceScreenAspect(frame, orientation);
  const ok =
    Number.isFinite(actual) &&
    Math.abs(actual - expected) <= tolerance * Math.max(expected, actual);
  return {
    ok,
    frameId,
    orientation,
    expected,
    actual,
    tolerance,
    message: ok
      ? `${captureWidth} × ${captureHeight} matches the ${orientation} screen.`
      : `${captureWidth} × ${captureHeight} does not match the ${orientation} screen aspect (expected ${expected.toFixed(3)}, got ${Number.isFinite(actual) ? actual.toFixed(3) : 'invalid'}).`,
  };
}

/** Validates a capture against a store preset in the requested orientation. */
export function checkPresetCapture(
  presetId: string,
  orientation: DeviceOrientation,
  captureWidth: number,
  captureHeight: number,
  tolerance = CAPTURE_ASPECT_TOLERANCE,
): CaptureAspectCheck {
  const preset = getDevicePreset(presetId);
  if (!preset) {
    return {
      ok: false,
      frameId: presetId,
      orientation,
      expected: Number.NaN,
      actual: captureAspect(captureWidth, captureHeight),
      tolerance,
      message: `Unknown device preset "${presetId}".`,
    };
  }
  return checkCaptureAspect(preset.frameId, orientation, captureWidth, captureHeight, tolerance);
}
