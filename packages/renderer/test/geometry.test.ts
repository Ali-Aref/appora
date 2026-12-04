import { describe, expect, it } from 'vitest';
import { fitImage, intersectRect, panoramaOffset } from '../src/geometry';

describe('fitImage', () => {
  it('covers a wider target by cropping the source vertically', () => {
    const fit = fitImage(1000, 2000, 1000, 1000, 'cover');
    expect(fit.dw).toBe(1000);
    expect(fit.dh).toBe(2000);
    expect(fit.dy).toBe(-500);
  });

  it('contains a wider target without cropping', () => {
    const fit = fitImage(1000, 2000, 1000, 1000, 'contain');
    expect(fit.dw).toBe(500);
    expect(fit.dh).toBe(1000);
    expect(fit.dx).toBe(250);
  });

  it('stretches for fill', () => {
    const fit = fitImage(1000, 2000, 1000, 1000, 'fill');
    expect(fit).toMatchObject({ dx: 0, dy: 0, dw: 1000, dh: 1000 });
  });

  it('honours a normalised crop window', () => {
    const fit = fitImage(1000, 1000, 500, 500, 'fill', {
      x: 0.1,
      y: 0.2,
      width: 0.5,
      height: 0.4,
    });
    expect(fit.sx).toBe(100);
    expect(fit.sy).toBe(200);
    expect(fit.sw).toBe(500);
    expect(fit.sh).toBe(400);
  });

  it('rejects invalid source dimensions', () => {
    expect(() => fitImage(0, 100, 100, 100, 'cover')).toThrowError(/must be positive/);
  });
});

describe('panoramaOffset', () => {
  it('is zero for a normal artboard', () => {
    expect(panoramaOffset({})).toBe(0);
  });

  it('subtracts the slice origin for panorama slices', () => {
    expect(panoramaOffset({ panorama: { sliceIndex: 2, sliceWidth: 1290 } })).toBe(-2580);
  });
});

describe('intersectRect', () => {
  it('returns the shared rectangle', () => {
    expect(
      intersectRect(
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 50, y: 40, width: 100, height: 20 },
      ),
    ).toEqual({ x: 50, y: 40, width: 50, height: 20 });
  });

  it('returns null when rectangles only touch', () => {
    expect(
      intersectRect(
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 100, y: 0, width: 100, height: 100 },
      ),
    ).toBeNull();
  });
});
