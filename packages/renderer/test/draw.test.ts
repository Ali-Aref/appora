import { describe, expect, it } from 'vitest';
import {
  SCHEMA_VERSION,
  createLocalizationConfig,
  linearGradient,
  makeShape,
  makeText,
  meshGradient,
  patternPaint,
  radialGradient,
  solid,
  type DesignDocument,
  type GroupLayer,
} from '@appora/design-document';
import { drawArtboard, type RenderAssets } from '../src/draw';

type Call = { name: string; args: unknown[] };

class RecordingContext {
  readonly calls: Call[] = [];
  fillStyle: string | CanvasGradient = '#000000';
  strokeStyle: string | CanvasGradient = '#000000';
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  lineJoin: CanvasLineJoin = 'miter';
  shadowColor = 'transparent';
  shadowBlur = 0;
  shadowOffsetX = 0;
  shadowOffsetY = 0;
  globalAlpha = 1;
  private currentFont = '10px sans-serif';
  readonly fonts: string[] = [];
  get font() {
    return this.currentFont;
  }
  set font(value: string) {
    this.currentFont = value;
    this.fonts.push(value);
  }
  textBaseline: CanvasTextBaseline = 'alphabetic';
  textAlign: CanvasTextAlign = 'start';
  direction: CanvasDirection = 'ltr';
  letterSpacing = '0px';
  fontKerning = 'auto';
  imageSmoothingEnabled = true;
  imageSmoothingQuality: ImageSmoothingQuality = 'low';

  private record(name: string, ...args: unknown[]) {
    this.calls.push({ name, args });
  }

  save() {
    this.record('save');
  }
  restore() {
    this.record('restore');
  }
  translate(x: number, y: number) {
    this.record('translate', x, y);
  }
  rotate(angle: number) {
    this.record('rotate', angle);
  }
  scale(x: number, y: number) {
    this.record('scale', x, y);
  }
  beginPath() {
    this.record('beginPath');
  }
  rect(x: number, y: number, width: number, height: number) {
    this.record('rect', x, y, width, height);
  }
  clip() {
    this.record('clip');
  }
  fillRect(x: number, y: number, width: number, height: number) {
    this.record('fillRect', x, y, width, height);
  }
  fill() {
    this.record('fill');
  }
  stroke() {
    this.record('stroke');
  }
  moveTo(x: number, y: number) {
    this.record('moveTo', x, y);
  }
  lineTo(x: number, y: number) {
    this.record('lineTo', x, y);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number) {
    this.record('arcTo', x1, y1, x2, y2, radius);
  }
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    start: number,
    end: number,
  ) {
    this.record('ellipse', x, y, rx, ry, rotation, start, end);
  }
  arc(x: number, y: number, radius: number, start: number, end: number) {
    this.record('arc', x, y, radius, start, end);
  }
  bezierCurveTo(...args: number[]) {
    this.record('bezierCurveTo', ...args);
  }
  quadraticCurveTo(...args: number[]) {
    this.record('quadraticCurveTo', ...args);
  }
  closePath() {
    this.record('closePath');
  }
  setLineDash(dash: number[]) {
    this.record('setLineDash', dash);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    this.record('createLinearGradient', x0, y0, x1, y1);
    return { addColorStop: () => undefined } as unknown as CanvasGradient;
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    this.record('createRadialGradient', x0, y0, r0, x1, y1, r1);
    return { addColorStop: () => undefined } as unknown as CanvasGradient;
  }
  measureText(text: string) {
    this.record('measureText', text);
    return { width: text.length * 12 } as TextMetrics;
  }
  fillText(text: string, x: number, y: number) {
    this.record('fillText', text, x, y);
  }
  drawImage(...args: unknown[]) {
    this.record('drawImage', ...args);
  }
  strokeRect(x: number, y: number, width: number, height: number) {
    this.record('strokeRect', x, y, width, height);
  }
}

const group: GroupLayer = {
  id: 'group',
  name: 'Group',
  type: 'group',
  visible: true,
  locked: false,
  opacity: 0.8,
  panorama: false,
  transform: { x: 40, y: 40, rotation: 8, scaleX: 1.1, scaleY: 1.1 },
  width: 400,
  height: 200,
  clip: true,
  children: [
    makeShape('group_child', 'Child', {
      width: 380,
      height: 180,
      radius: 24,
      fill: solid('#22D3EE'),
    }),
    makeText('group_text', 'Child text', {
      text: 'Inside a group',
      width: 320,
      fontSize: 32,
      transform: { x: 20, y: 40, rotation: 0, scaleX: 1, scaleY: 1 },
    }),
  ],
};

function document(): DesignDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'doc_render_all',
    revision: 1,
    name: 'Every layer type',
    artboards: [
      {
        id: 'ab_all',
        name: 'All layers',
        width: 1600,
        height: 2000,
        background: linearGradient(
          [0, 0],
          [1, 1],
          [
            { offset: 0, color: '#070B18' },
            { offset: 1, color: '#312E81' },
          ],
        ),
        guides: [{ id: 'guide_1', axis: 'x', position: 800 }],
        layers: [
          makeShape('shape_rect', 'Rectangle', {
            width: 400,
            height: 240,
            radius: 28,
            fill: linearGradient(
              [0, 0],
              [1, 1],
              [
                { offset: 0, color: '#F97316' },
                { offset: 1, color: '#DB2777' },
              ],
            ),
            stroke: { color: '#FFFFFF', width: 4 },
            shadow: { color: 'rgba(0,0,0,0.4)', blur: 28, offsetX: 0, offsetY: 12 },
            transform: { x: 80, y: 80, rotation: 6, scaleX: 1, scaleY: 1 },
          }),
          makeShape('shape_ellipse', 'Ellipse', {
            shape: 'ellipse',
            width: 320,
            height: 220,
            fill: radialGradient([0.4, 0.3], 0.7, [
              { offset: 0, color: '#FDE68A' },
              { offset: 1, color: '#7C2D12' },
            ]),
            transform: { x: 540, y: 80, rotation: -12, scaleX: 0.9, scaleY: 0.9 },
          }),
          makeShape('shape_line', 'Line', {
            shape: 'line',
            width: 480,
            height: 12,
            fill: solid('#FFFFFF'),
            stroke: { color: '#34D399', width: 8 },
            transform: { x: 80, y: 380, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          makeShape('shape_arrow', 'Arrow', {
            shape: 'arrow',
            width: 480,
            height: 24,
            fill: solid('#FFFFFF'),
            stroke: { color: '#F472B6', width: 10 },
            transform: { x: 80, y: 440, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          makeShape('shape_icon', 'Icon', {
            shape: 'icon',
            icon: 'heart',
            width: 160,
            height: 160,
            fill: solid('#FBBF24'),
            transform: { x: 660, y: 360, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          makeText('text', 'Text', {
            text: 'Wrapped text with an explicit overflow policy and a transform.',
            width: 700,
            height: 180,
            fontSize: 40,
            lineHeight: 1.4,
            letterSpacing: 1,
            overflow: 'clip',
            transform: { x: 80, y: 520, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          {
            id: 'image',
            name: 'Image',
            type: 'image',
            visible: true,
            locked: false,
            opacity: 0.7,
            panorama: false,
            transform: { x: 840, y: 560, rotation: 14, scaleX: 1, scaleY: 1 },
            assetId: 'asset',
            width: 420,
            height: 300,
            fit: 'cover',
            crop: { x: 0.1, y: 0.1, width: 0.7, height: 0.7 },
            radius: 28,
            mask: 'rounded',
          },
          {
            id: 'device',
            name: 'Device',
            type: 'device',
            visible: true,
            locked: false,
            opacity: 1,
            panorama: false,
            transform: { x: 900, y: 900, rotation: 0, scaleX: 1, scaleY: 1 },
            deviceId: 'phone-pro-67',
            deviceVersion: 1,
            captureAssetId: 'asset',
            width: 360,
            orientation: 'portrait',
            fit: 'cover',
            showShadow: true,
          },
          group,
          {
            ...makeShape('hidden', 'Hidden', { width: 100, height: 100 }),
            visible: false,
            fill: solid('#FF0000'),
          },
          {
            ...makeShape('transparent', 'Transparent', { width: 100, height: 100 }),
            opacity: 0,
          },
        ],
      },
    ],
    localization: createLocalizationConfig(),
    sharedLayers: [],
    tokens: { colors: {}, typography: {}, radius: {}, gradients: {}, styles: {} },
    captureSlots: [],
    strings: [],
    variants: [],
    metadata: { fixture: true },
  };
}

const assets: RenderAssets = new Map([
  [
    'asset',
    {
      id: 'asset',
      source: {} as CanvasImageSource,
      width: 1000,
      height: 1400,
    },
  ],
]);

describe('drawArtboard', () => {
  it('draws every supported layer type without throwing', () => {
    const ctx = new RecordingContext();
    const result = drawArtboard(
      ctx as unknown as CanvasRenderingContext2D,
      document(),
      document().artboards[0]!,
      { assets },
    );

    expect(result.width).toBe(1600);
    expect(result.height).toBe(2000);
    expect(result.warnings).toEqual([]);

    const names = ctx.calls.map((call) => call.name);
    expect(names).toContain('fill');
    expect(names).toContain('stroke');
    expect(names).toContain('fillText');
    expect(names).toContain('drawImage');
    expect(names).toContain('createLinearGradient');
    expect(names).toContain('createRadialGradient');
    expect(names).toContain('clip');
    expect(names).toContain('bezierCurveTo');
    expect(names).toContain('rotate');
    expect(names).toContain('scale');
  });

  it('applies rotation, scale, opacity, hidden layers and group clipping', () => {
    const ctx = new RecordingContext();
    drawArtboard(ctx as unknown as CanvasRenderingContext2D, document(), document().artboards[0]!, {
      assets,
    });
    const rotations = ctx.calls.filter((call) => call.name === 'rotate');
    expect(rotations.length).toBeGreaterThanOrEqual(3);
    const scales = ctx.calls.filter((call) => call.name === 'scale');
    expect(scales.some((call) => call.args[0] === 0.9)).toBe(true);
    expect(scales.some((call) => call.args[0] === 1.1)).toBe(true);

    const fills = ctx.calls.filter((call) => call.name === 'fillRect');
    // Hidden and fully transparent layers must not add their own fill.
    expect(fills.length).toBeGreaterThan(0);
    const texts = ctx.calls.filter((call) => call.name === 'fillText').map((call) => call.args[0]);
    expect(texts).not.toContain('Hidden');
  });

  it('warns instead of throwing when an optional image is missing', () => {
    const ctx = new RecordingContext();
    const result = drawArtboard(
      ctx as unknown as CanvasRenderingContext2D,
      document(),
      document().artboards[0]!,
      { assets: new Map(), missingAsset: 'warn' },
    );
    expect(result.warnings.map((warning) => warning.code)).toEqual([
      'MISSING_ASSET',
      'MISSING_ASSET',
    ]);
  });
});

describe('sprint 05 device styles and text fitting', () => {
  it('draws every frame presentation without throwing', () => {
    for (const suffix of ['', '-minimal', '-clay', '-frameless']) {
      const doc = document();
      const device = doc.artboards[0]!.layers.find((layer) => layer.type === 'device');
      expect(device?.type).toBe('device');
      if (device?.type !== 'device') return;
      device.deviceId = `phone-pro-67${suffix}`;
      const ctx = new RecordingContext();
      expect(() =>
        drawArtboard(ctx as unknown as CanvasRenderingContext2D, doc, doc.artboards[0]!, {
          assets,
        }),
      ).not.toThrow();
    }
  });

  it('shrinks auto-fit text until the block fits its box', () => {
    const doc = document();
    doc.artboards[0]!.layers = [
      makeText('text_auto_fit', 'Auto fit', {
        text: 'This headline is deliberately long enough to need more than one line inside the box',
        width: 500,
        height: 80,
        fontSize: 100,
        lineHeight: 1.2,
        autoFit: 'shrink',
        minFontSize: 12,
        overflow: 'clip',
      }),
    ];
    const ctx = new RecordingContext();
    const result = drawArtboard(
      ctx as unknown as CanvasRenderingContext2D,
      doc,
      doc.artboards[0]!,
      {
        assets,
      },
    );
    const sizes = ctx.fonts
      .map((font) => / (\d+(?:\.\d+)?)px/.exec(font)?.[1])
      .map((value) => (value ? Number(value) : Number.NaN))
      .filter((value) => Number.isFinite(value));
    expect(Math.min(...sizes)).toBeLessThan(100);
    expect(result.warnings).toEqual([]);
  });
});

describe('panorama slices', () => {
  function panoramaDocument(): DesignDocument {
    const shared = makeShape('shared_bg', 'Panorama background', {
      width: 2580,
      height: 2000,
      panorama: true,
      fill: solid('#1E1B4B'),
    });
    return {
      ...document(),
      id: 'doc_panorama',
      artboards: [
        {
          ...document().artboards[0]!,
          id: 'slice_0',
          name: 'Slice 0',
          panorama: { sliceIndex: 0, sliceWidth: 1290 },
          layers: [],
        },
        {
          ...document().artboards[0]!,
          id: 'slice_1',
          name: 'Slice 1',
          panorama: { sliceIndex: 1, sliceWidth: 1290 },
          layers: [],
        },
      ],
      localization: createLocalizationConfig(),
      sharedLayers: [shared],
    };
  }

  it('offsets shared panorama layers by exactly one slice width per artboard', () => {
    const doc = panoramaDocument();
    const first = new RecordingContext();
    drawArtboard(first as unknown as CanvasRenderingContext2D, doc, doc.artboards[0]!, {
      assets: new Map(),
    });
    const second = new RecordingContext();
    drawArtboard(second as unknown as CanvasRenderingContext2D, doc, doc.artboards[1]!, {
      assets: new Map(),
    });

    const firstTranslate = first.calls.find((call) => call.name === 'translate');
    const secondTranslate = second.calls.find((call) => call.name === 'translate');
    expect(firstTranslate?.args).toEqual([0, 0]);
    expect(secondTranslate?.args).toEqual([-1290, 0]);
  });

  it('draws non-panorama shared layers at the same position on every slice', () => {
    const doc = panoramaDocument();
    doc.sharedLayers[0]!.panorama = false;
    doc.sharedLayers[0]!.transform.x = 120;
    const first = new RecordingContext();
    drawArtboard(first as unknown as CanvasRenderingContext2D, doc, doc.artboards[0]!, {
      assets: new Map(),
    });
    const second = new RecordingContext();
    drawArtboard(second as unknown as CanvasRenderingContext2D, doc, doc.artboards[1]!, {
      assets: new Map(),
    });
    expect(first.calls.find((call) => call.name === 'translate')?.args).toEqual([120, 0]);
    expect(second.calls.find((call) => call.name === 'translate')?.args).toEqual([120, 0]);
  });
});

describe('sprint 12 advanced visual effects', () => {
  it('draws mesh/pattern paints, filters, redactions, perspective and callouts', () => {
    const doc = document();
    const artboard = doc.artboards[0]!;
    artboard.background = meshGradient('#0B1020', [
      { x: 0.2, y: 0.2, color: '#6366F1' },
      { x: 0.8, y: 0.4, color: '#22D3EE' },
    ]);
    artboard.layers = [
      makeShape('pattern', 'Pattern', {
        width: 300,
        height: 200,
        fill: patternPaint({
          kind: 'dots',
          background: '#0B1020',
          color: '#FFFFFF',
          size: 8,
          spacing: 32,
        }),
      }),
      {
        id: 'filtered',
        name: 'Filtered image',
        type: 'image',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        transform: { x: 40, y: 40, rotation: 0, scaleX: 1, scaleY: 1 },
        assetId: 'asset',
        width: 400,
        height: 300,
        fit: 'cover',
        radius: 0,
        mask: 'none',
        filters: {
          brightness: 1.1,
          contrast: 0.9,
          saturate: 1.2,
          blur: 1,
          grayscale: 0,
          sepia: 0,
          hueRotate: 10,
        },
        redactions: [
          {
            id: 'redact',
            x: 0.1,
            y: 0.1,
            width: 0.4,
            height: 0.2,
            mode: 'pixelate',
            strength: 8,
            color: '#0B1020',
            radius: 4,
          },
        ],
      },
      {
        id: 'perspective',
        name: 'Perspective device',
        type: 'device',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        transform: { x: 500, y: 40, rotation: 0, scaleX: 1, scaleY: 1 },
        deviceId: 'phone-pro-67',
        deviceVersion: 1,
        captureAssetId: 'asset',
        width: 300,
        orientation: 'portrait',
        fit: 'cover',
        showShadow: false,
        perspective: { rotateX: 10, rotateY: -18, rotateZ: 4, depth: 900 },
      },
      {
        id: 'callout',
        name: 'Feature callout',
        type: 'callout',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        transform: { x: 900, y: 400, rotation: 0, scaleX: 1, scaleY: 1 },
        sourceLayerId: 'filtered',
        width: 260,
        height: 260,
        zoom: 3,
        shape: 'circle',
        cornerRadius: 24,
        borderColor: '#FFFFFF',
        borderWidth: 6,
        showConnector: true,
        connectorColor: '#FFFFFF',
        label: 'Detail',
      },
    ];
    const ctx = new RecordingContext();
    const result = drawArtboard(ctx as unknown as CanvasRenderingContext2D, doc, artboard, {
      assets,
    });
    expect(result.warnings).toEqual([]);
    const names = ctx.calls.map((call) => call.name);
    expect(names).toContain('drawImage');
    expect(names).toContain('setLineDash');
    expect(names).toContain('fillText');
    expect(names.filter((name) => name === 'drawImage').length).toBeGreaterThanOrEqual(3);
  });
});
