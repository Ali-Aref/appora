import type { Artboard, IconName, Layer } from '@appora/design-document';
import {
  createId,
  linearGradient,
  makeShape,
  makeText,
  radialGradient,
  solid,
} from '@appora/design-document';
import { makeIconLayer } from '@appora/editor-core';

export type NewLayerKind =
  'text' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'icon' | 'image' | 'device';

type CreateLayerOptions = {
  assetId?: string;
  captureAssetId?: string;
  deviceId?: string;
  icon?: IconName;
  index?: number;
};

export function createLayer(
  kind: NewLayerKind,
  artboard: Artboard | undefined,
  options: CreateLayerOptions = {},
): Layer {
  const width = artboard?.width ?? 1290;
  const height = artboard?.height ?? 2796;
  const cascade = 48 + ((options.index ?? 0) % 6) * 18;
  const base = {
    transform: {
      x: Math.round(width / 2 - 260 + cascade),
      y: Math.round(height / 2 - 180 + cascade),
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
    },
  };

  switch (kind) {
    case 'text':
      return makeText(createId('layer'), 'Text', {
        text: 'Your headline',
        width: Math.round(width * 0.66),
        height: 160,
        fontSize: Math.round(width * 0.07),
        fontWeight: 700,
        lineHeight: 1.1,
        color: '#FFFFFF',
        ...base,
      });
    case 'rect':
      return makeShape(createId('layer'), 'Rectangle', {
        width: 520,
        height: 320,
        radius: 28,
        fill: linearGradient(
          [0, 0],
          [1, 1],
          [
            { offset: 0, color: '#6366F1' },
            { offset: 1, color: '#22D3EE' },
          ],
        ),
        ...base,
      });
    case 'ellipse':
      return makeShape(createId('layer'), 'Ellipse', {
        shape: 'ellipse',
        width: 420,
        height: 420,
        fill: radialGradient([0.5, 0.5], 0.5, [
          { offset: 0, color: 'rgba(99,102,241,0.75)' },
          { offset: 1, color: 'rgba(34,211,238,0.05)' },
        ]),
        ...base,
      });
    case 'line':
      return makeShape(createId('layer'), 'Line', {
        shape: 'line',
        width: 620,
        height: 12,
        fill: solid('#FFFFFF'),
        stroke: { color: '#FFFFFF', width: 8 },
        ...base,
      });
    case 'arrow':
      return makeShape(createId('layer'), 'Arrow', {
        shape: 'arrow',
        width: 620,
        height: 24,
        fill: solid('#FFFFFF'),
        stroke: { color: '#FFFFFF', width: 10 },
        ...base,
      });
    case 'icon':
      return makeIconLayer(createId('layer'), 'Icon', options.icon ?? 'sparkles', {
        width: 180,
        height: 180,
        fill: solid('#FFFFFF'),
        ...base,
      });
    case 'image':
      return {
        id: createId('layer'),
        name: 'Image',
        type: 'image',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        width: 480,
        height: 480,
        assetId: options.assetId ?? 'decor-orb-2048',
        fit: 'cover',
        radius: 32,
        mask: 'none',
        ...base,
      };
    case 'device':
      return {
        id: createId('layer'),
        name: 'Phone frame',
        type: 'device',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        width: 760,
        deviceId: options.deviceId ?? 'phone-pro-67',
        deviceVersion: 1,
        captureAssetId: options.captureAssetId ?? options.assetId ?? 'capture-phone-dashboard',
        orientation: 'portrait',
        fit: 'cover',
        showShadow: true,
        transform: {
          x: Math.round(width / 2 - 380),
          y: Math.round(height / 2 - 500),
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
        },
      };
  }
}
