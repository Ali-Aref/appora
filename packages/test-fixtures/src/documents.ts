import {
  SCHEMA_VERSION,
  linearGradient,
  makeShape,
  makeText,
  parseDesignDocument,
  radialGradient,
  solid,
  type DesignDocument,
  type DeviceLayer,
  type GroupLayer,
  type ImageLayer,
} from '@appora/design-document';

const artboard = (
  id: string,
  name: string,
  width: number,
  height: number,
  background: DesignDocument['artboards'][number]['background'],
  layers: DesignDocument['artboards'][number]['layers'],
  panorama?: { sliceIndex: number; sliceWidth: number },
) => ({ id, name, width, height, background, layers, guides: [], ...(panorama ? { panorama } : {}) });

const device = (
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  deviceId: string,
  captureAssetId: string,
  options: Partial<Omit<DeviceLayer, 'id' | 'name' | 'type' | 'transform' | 'width' | 'deviceId' | 'captureAssetId' | 'deviceVersion'>> = {},
): DeviceLayer => ({
  id,
  name,
  type: 'device',
  visible: true,
  locked: false,
  opacity: 1,
  panorama: false,
  transform: { x, y, rotation: 0, scaleX: 1, scaleY: 1 },
  deviceId,
  deviceVersion: 1,
  captureAssetId,
  width,
  orientation: 'portrait',
  fit: 'cover',
  showShadow: true,
  ...options,
});

const image = (
  id: string,
  name: string,
  assetId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<Omit<ImageLayer, 'id' | 'name' | 'type' | 'transform' | 'width' | 'height' | 'assetId'>> = {},
): ImageLayer => ({
  id,
  name,
  type: 'image',
  visible: true,
  locked: false,
  opacity: 1,
  panorama: false,
  transform: { x, y, rotation: 0, scaleX: 1, scaleY: 1 },
  assetId,
  width,
  height,
  fit: 'cover',
  radius: 0,
  mask: 'none',
  ...options,
});

const phoneDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_phone',
  revision: 1,
  name: 'Phone · fitness store screenshot',
  artboards: [
    artboard(
      'ab_phone',
      'iPhone 6.7"',
      1290,
      2796,
      linearGradient(
        [0, 0],
        [0.85, 1],
        [
          { offset: 0, color: '#070B18' },
          { offset: 0.55, color: '#101A36' },
          { offset: 1, color: '#1C1440' },
        ],
      ),
      [
        makeText('text_kicker', 'Kicker', {
          text: 'APPORA FITNESS',
          width: 500,
          height: 40,
          fontSize: 26,
          fontWeight: 600,
          letterSpacing: 5,
          color: 'rgba(255,255,255,0.62)',
          transform: { x: 96, y: 96, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_badge', 'AI badge', {
          shape: 'rect',
          width: 286,
          height: 64,
          radius: 32,
          fill: solid('rgba(99,102,241,0.22)'),
          transform: { x: 96, y: 170, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_badge', 'Badge label', {
          text: 'NEW · AI COACH',
          width: 240,
          height: 36,
          fontSize: 24,
          fontWeight: 600,
          color: '#C7D2FE',
          transform: { x: 128, y: 184, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_headline', 'Headline', {
          text: 'Train smarter.\nRecover faster.',
          width: 1098,
          height: 300,
          fontSize: 112,
          fontWeight: 700,
          lineHeight: 1.04,
          letterSpacing: -3,
          color: '#FFFFFF',
          transform: { x: 96, y: 280, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_subhead', 'Subheadline', {
          text: 'Personalized coaching that adapts to your training, sleep and recovery every single day.',
          width: 900,
          height: 150,
          fontSize: 38,
          fontWeight: 400,
          lineHeight: 1.35,
          color: '#C7D2E5',
          transform: { x: 96, y: 640, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_glow', 'Background glow', {
          shape: 'ellipse',
          width: 1800,
          height: 1800,
          fill: radialGradient(
            [0.5, 0.5],
            0.5,
            [
              { offset: 0, color: 'rgba(79,70,229,0.42)' },
              { offset: 0.55, color: 'rgba(79,70,229,0.12)' },
              { offset: 1, color: 'rgba(79,70,229,0)' },
            ],
          ),
          transform: { x: -250, y: 1050, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        image('image_orb', 'Decorative orb', 'decor-orb-2048', 810, 1680, 760, 760, {
          mask: 'circle',
          opacity: 0.5,
        }),
        device('device_phone', 'Phone frame', 185, 850, 920, 'phone-pro-67', 'capture-phone-dashboard'),
        makeText('text_footer', 'Footer', {
          text: 'Available on iOS and Android',
          width: 700,
          height: 40,
          fontSize: 28,
          fontWeight: 500,
          color: 'rgba(255,255,255,0.6)',
          transform: { x: 96, y: 2640, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
      ],
    ),
  ],
  sharedLayers: [],
  tokens: {
    colors: { accent: '#6366F1', background: '#070B18', ink: '#FFFFFF' },
    typography: {
      display: { family: 'Inter', weight: 700, size: 112, lineHeight: 1.04 },
      body: { family: 'Inter', weight: 400, size: 38, lineHeight: 1.35 },
    },
    radius: { card: 32, pill: 999 },
  },
  captureSlots: [
    {
      id: 'slot_dashboard',
      name: 'Dashboard',
      description: 'Primary app screen shown inside the phone frame',
      assetIds: ['capture-phone-dashboard'],
      platform: 'ios',
      deviceId: 'phone-pro-67',
    },
  ],
  strings: [],
  variants: [],
  metadata: {
    fixture: true,
    description: 'Representative phone export fixture used for renderer parity tests.',
  },
};

const tabletDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_tablet',
  revision: 1,
  name: 'Tablet · productivity store screenshot',
  artboards: [
    artboard(
      'ab_tablet',
      'iPad 12.9"',
      2048,
      2732,
      linearGradient(
        [0, 0],
        [1, 1],
        [
          { offset: 0, color: '#0F172A' },
          { offset: 1, color: '#312E81' },
        ],
      ),
      [
        makeText('text_tablet_kicker', 'Kicker', {
          text: 'APPORA WORKSPACE',
          width: 900,
          height: 50,
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: 6,
          color: 'rgba(255,255,255,0.6)',
          transform: { x: 140, y: 150, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_tablet_headline', 'Headline', {
          text: 'Plan the work.\nShip with clarity.',
          width: 1768,
          height: 360,
          fontSize: 138,
          fontWeight: 700,
          lineHeight: 1.02,
          letterSpacing: -4,
          color: '#FFFFFF',
          transform: { x: 140, y: 260, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_tablet_subhead', 'Subheadline', {
          text: 'A calm, focused workspace for teams who care about the details.',
          width: 1400,
          height: 110,
          fontSize: 44,
          fontWeight: 400,
          lineHeight: 1.35,
          color: '#C7D2FE',
          transform: { x: 140, y: 680, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_tablet_glow', 'Background glow', {
          shape: 'ellipse',
          width: 2300,
          height: 2300,
          fill: radialGradient(
            [0.5, 0.5],
            0.5,
            [
              { offset: 0, color: 'rgba(56,189,248,0.28)' },
              { offset: 1, color: 'rgba(56,189,248,0)' },
            ],
          ),
          transform: { x: 150, y: 1200, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        device('device_tablet', 'Tablet frame', 330, 980, 1380, 'tablet-pro-129', 'capture-tablet-dashboard'),
        makeText('text_tablet_footer', 'Footer', {
          text: 'Built for iPad · Available everywhere',
          width: 1000,
          height: 50,
          fontSize: 32,
          fontWeight: 500,
          color: 'rgba(255,255,255,0.58)',
          transform: { x: 140, y: 2580, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
      ],
    ),
  ],
  sharedLayers: [],
  tokens: { colors: {}, typography: {}, radius: {} },
  captureSlots: [
    {
      id: 'slot_tablet_dashboard',
      name: 'Tablet dashboard',
      assetIds: ['capture-tablet-dashboard'],
      platform: 'ios',
      deviceId: 'tablet-pro-129',
    },
  ],
  strings: [],
  variants: [],
  metadata: { fixture: true, description: 'Tablet export fixture.' },
};

const panoramaGroup: GroupLayer = {
  id: 'group_panorama_canvas',
  name: 'Panorama canvas',
  type: 'group',
  visible: true,
  locked: false,
  opacity: 1,
  panorama: true,
  transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
  width: 2580,
  height: 2796,
  clip: false,
  children: [
    makeShape('shape_panorama_bg', 'Panorama background', {
      shape: 'rect',
      width: 2580,
      height: 2796,
      fill: linearGradient(
        [0, 0],
        [1, 0.6],
        [
          { offset: 0, color: '#0B1020' },
          { offset: 0.45, color: '#1E1B4B' },
          { offset: 1, color: '#064E3B' },
        ],
      ),
    }),
    makeShape('shape_panorama_orbit', 'Orbit', {
      shape: 'ellipse',
      width: 1500,
      height: 1500,
      fill: radialGradient(
        [0.5, 0.5],
        0.5,
        [
          { offset: 0, color: 'rgba(129,140,248,0.62)' },
          { offset: 0.62, color: 'rgba(79,70,229,0.18)' },
          { offset: 1, color: 'rgba(79,70,229,0)' },
        ],
      ),
      transform: { x: 760, y: 460, rotation: 0, scaleX: 1, scaleY: 1 },
    }),
    makeShape('shape_panorama_band', 'Diagonal band', {
      shape: 'rect',
      width: 760,
      height: 760,
      radius: 90,
      fill: solid('rgba(255,255,255,0.08)'),
      transform: { x: 1040, y: 1620, rotation: 34, scaleX: 1, scaleY: 1 },
    }),
    image('image_panorama_orb', 'Panorama orb', 'decor-orb-2048', 1860, 180, 1120, 1120, {
      mask: 'circle',
      opacity: 0.55,
    }),
  ],
};

const panoramaDevice: GroupLayer = {
  id: 'group_panorama_device',
  name: 'Panorama device',
  type: 'group',
  visible: true,
  locked: false,
  opacity: 1,
  panorama: true,
  transform: { x: 960, y: 960, rotation: 0, scaleX: 1, scaleY: 1 },
  width: 1000,
  height: 2200,
  clip: false,
  children: [
    device('device_panorama_phone', 'Crossing phone', 0, 0, 1000, 'phone-pro-67', 'capture-phone-dashboard'),
  ],
};

const panoramaDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_panorama',
  revision: 1,
  name: 'Panorama · two-slice continuity',
  artboards: [
    artboard(
      'ab_panorama_0',
      'Panorama slice 1',
      1290,
      2796,
      solid('#0B1020'),
      [
        makeText('text_panorama_0', 'Slice copy', {
          text: 'One continuous\nstory.',
          width: 860,
          height: 300,
          fontSize: 104,
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: -2,
          color: '#FFFFFF',
          transform: { x: 96, y: 220, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
      ],
      { sliceIndex: 0, sliceWidth: 1290 },
    ),
    artboard(
      'ab_panorama_1',
      'Panorama slice 2',
      1290,
      2796,
      solid('#0B1020'),
      [
        makeText('text_panorama_1', 'Slice copy 2', {
          text: 'Every pixel\nlines up.',
          width: 900,
          height: 300,
          fontSize: 104,
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: -2,
          color: '#FFFFFF',
          transform: { x: 96, y: 2300, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
      ],
      { sliceIndex: 1, sliceWidth: 1290 },
    ),
  ],
  sharedLayers: [panoramaGroup, panoramaDevice],
  tokens: { colors: {}, typography: {}, radius: {} },
  captureSlots: [
    {
      id: 'slot_panorama',
      name: 'Panorama dashboard',
      assetIds: ['capture-phone-dashboard'],
      platform: 'ios',
      deviceId: 'phone-pro-67',
    },
  ],
  strings: [],
  variants: [],
  metadata: { fixture: true, description: 'Two adjacent artboards sharing one panorama coordinate space.' },
};

const rtlDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_rtl',
  revision: 1,
  name: 'RTL · Persian, Arabic and Pashto',
  artboards: [
    artboard(
      'ab_rtl',
      'RTL 6.7"',
      1290,
      2796,
      linearGradient(
        [0, 0],
        [1, 1],
        [
          { offset: 0, color: '#052E2B' },
          { offset: 0.55, color: '#0F766E' },
          { offset: 1, color: '#134E4A' },
        ],
      ),
      [
        makeText('text_rtl_kicker', 'Kicker', {
          text: 'APPORA FINANCE',
          width: 600,
          height: 40,
          fontSize: 26,
          fontWeight: 600,
          letterSpacing: 5,
          color: 'rgba(255,255,255,0.68)',
          transform: { x: 96, y: 96, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_rtl_headline', 'Persian headline', {
          text: 'درآمد خود را\nهوشمندانه مدیریت کنید',
          width: 1098,
          height: 360,
          fontFamily: 'Noto Sans Arabic',
          fontWeight: 700,
          fontSize: 104,
          lineHeight: 1.42,
          letterSpacing: 0,
          color: '#FFFFFF',
          align: 'right',
          direction: 'rtl',
          transform: { x: 96, y: 260, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_rtl_arabic', 'Arabic subheadline', {
          text: 'تطبيقك المالي في مكان واحد، بأمان ووضوح.',
          width: 1000,
          height: 90,
          fontFamily: 'Noto Sans Arabic',
          fontWeight: 400,
          fontSize: 46,
          lineHeight: 1.5,
          color: '#CCFBF1',
          align: 'right',
          direction: 'rtl',
          transform: { x: 194, y: 680, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_rtl_pashto', 'Pashto line', {
          text: 'د خپل کار حسابونه په اسانه وساتئ',
          width: 1000,
          height: 80,
          fontFamily: 'Noto Sans Arabic',
          fontWeight: 600,
          fontSize: 42,
          lineHeight: 1.5,
          color: '#99F6E4',
          align: 'right',
          direction: 'rtl',
          transform: { x: 194, y: 790, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_rtl_mixed', 'Mixed direction numbers', {
          text: '۲۰۲۶ · ۴۹٬۹۰۰ تومان',
          width: 700,
          height: 80,
          fontFamily: 'Noto Sans Arabic',
          fontWeight: 600,
          fontSize: 50,
          lineHeight: 1.4,
          color: '#FFFFFF',
          align: 'right',
          direction: 'rtl',
          transform: { x: 494, y: 900, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_rtl_latin', 'Latin suffix', {
          text: 'Version 2.0 — built for 2026',
          width: 700,
          height: 60,
          fontSize: 32,
          fontWeight: 500,
          color: 'rgba(255,255,255,0.6)',
          align: 'left',
          direction: 'ltr',
          transform: { x: 96, y: 1010, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        device('device_rtl', 'Phone frame', 200, 1160, 890, 'phone-pro-67', 'capture-phone-activity'),
      ],
    ),
  ],
  sharedLayers: [],
  tokens: { colors: {}, typography: {}, radius: {} },
  captureSlots: [],
  strings: [
    { id: 'str_headline', value: 'درآمد خود را هوشمندانه مدیریت کنید', locale: 'fa-IR', direction: 'rtl' },
  ],
  variants: [],
  metadata: { fixture: true, description: 'Arabic-script shaping, bidi and clipping fixture.' },
};

const featureDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_feature_matrix',
  revision: 1,
  name: 'Feature matrix · shapes, masks, gradients, text',
  artboards: [
    artboard(
      'ab_features',
      'Feature matrix',
      1600,
      2000,
      solid('#0A0A0B'),
      [
        makeShape('shape_solid', 'Solid card', {
          shape: 'rect',
          width: 420,
          height: 240,
          radius: 24,
          fill: solid('#4F46E5'),
          shadow: { color: 'rgba(79,70,229,0.5)', blur: 60, offsetX: 0, offsetY: 24 },
          transform: { x: 80, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_linear', 'Linear gradient card', {
          shape: 'rect',
          width: 420,
          height: 240,
          radius: 24,
          fill: linearGradient(
            [0, 0],
            [1, 1],
            [
              { offset: 0, color: '#22D3EE' },
              { offset: 1, color: '#8B5CF6' },
            ],
          ),
          transform: { x: 540, y: 80, rotation: 8, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_radial', 'Radial gradient card', {
          shape: 'ellipse',
          width: 420,
          height: 240,
          fill: radialGradient(
            [0.35, 0.3],
            0.7,
            [
              { offset: 0, color: '#FDE68A' },
              { offset: 0.55, color: '#F97316' },
              { offset: 1, color: '#7C2D12' },
            ],
          ),
          transform: { x: 1000, y: 80, rotation: -6, scaleX: 1, scaleY: 1 },
        }),
        makeShape('shape_stroke', 'Outlined panel', {
          shape: 'rect',
          width: 880,
          height: 160,
          radius: 20,
          fill: solid('rgba(255,255,255,0.04)'),
          stroke: { color: '#22D3EE', width: 4 },
          transform: { x: 80, y: 390, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        image('image_crop', 'Cropped decorative image', 'decor-orb-2048', 1000, 390, 420, 300, {
          radius: 32,
          crop: { x: 0.08, y: 0.12, width: 0.7, height: 0.62 },
        }),
        makeText('text_long', 'Wrapped paragraph', {
          text: 'Long headlines need predictable wrapping, clear line height and an explicit overflow policy. This paragraph is intentionally long so the fixture exercises multiple wrapped lines inside a fixed box in both browser and worker rendering.',
          width: 880,
          height: 300,
          fontSize: 40,
          fontWeight: 500,
          lineHeight: 1.45,
          color: '#E4E4E7',
          align: 'left',
          overflow: 'clip',
          transform: { x: 80, y: 620, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_feature_rtl', 'RTL paragraph', {
          text: 'النص العربي الطويل يجب أن يلتف بشكل صحيح داخل مساحة محددة مع الحفاظ على ترتيب الحروف والأرقام ١٢٣٤٥.',
          width: 500,
          height: 260,
          fontFamily: 'Noto Sans Arabic',
          fontWeight: 400,
          fontSize: 36,
          lineHeight: 1.6,
          color: '#CCFBF1',
          align: 'right',
          direction: 'rtl',
          overflow: 'clip',
          transform: { x: 1000, y: 740, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        {
          id: 'group_badge',
          name: 'Rotated group',
          type: 'group',
          visible: true,
          locked: false,
          opacity: 1,
          panorama: false,
          transform: { x: 80, y: 980, rotation: -4, scaleX: 1, scaleY: 1 },
          width: 620,
          height: 200,
          clip: false,
          children: [
            makeShape('shape_group_bg', 'Group background', {
              shape: 'rect',
              width: 620,
              height: 200,
              radius: 28,
              fill: solid('rgba(244,63,94,0.22)'),
              stroke: { color: 'rgba(244,63,94,0.7)', width: 3 },
            }),
            makeText('text_group_label', 'Group label', {
              text: 'Grouped & rotated',
              width: 540,
              height: 60,
              fontSize: 42,
              fontWeight: 600,
              color: '#FECDD3',
              align: 'center',
              transform: { x: 40, y: 70, rotation: 0, scaleX: 1, scaleY: 1 },
            }),
          ],
        },
        image('image_circle', 'Circular image mask', 'capture-phone-dashboard', 800, 980, 420, 420, {
          mask: 'circle',
          fit: 'cover',
        }),
        device('device_feature', 'Small device', 1180, 1040, 340, 'phone-pro-67', 'capture-phone-dashboard'),
        makeShape('shape_ellipse', 'Translucent ellipse', {
          shape: 'ellipse',
          width: 520,
          height: 320,
          fill: solid('rgba(34,211,238,0.35)'),
          transform: { x: 780, y: 1480, rotation: 18, scaleX: 1, scaleY: 1 },
        }),
        image('image_large', 'Large decorative image', 'decor-orb-2048', 80, 1260, 600, 600, {
          radius: 48,
        }),
        makeText('text_clamped', 'Clamped two-line text', {
          text: 'This text is deliberately restricted to two lines so truncation is visible rather than silent.',
          width: 700,
          height: 140,
          fontSize: 36,
          fontWeight: 500,
          lineHeight: 1.4,
          color: '#F4F4F5',
          maxLines: 2,
          overflow: 'clip',
          transform: { x: 800, y: 1540, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_bottom', 'Footer', {
          text: 'Feature matrix · renderer parity fixture',
          width: 900,
          height: 50,
          fontSize: 28,
          fontWeight: 400,
          color: 'rgba(255,255,255,0.45)',
          transform: { x: 80, y: 1900, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
      ],
    ),
  ],
  sharedLayers: [],
  tokens: { colors: {}, typography: {}, radius: {} },
  captureSlots: [],
  strings: [],
  variants: [],
  metadata: { fixture: true, description: 'Exercises every supported layer type and transform.' },
};

const benchmarkDocument: DesignDocument = {
  schemaVersion: SCHEMA_VERSION,
  id: 'fixture_benchmark',
  revision: 1,
  name: 'Benchmark · 4096 square',
  artboards: [
    artboard(
      'ab_benchmark',
      'Large artboard',
      4096,
      4096,
      linearGradient(
        [0, 0],
        [1, 1],
        [
          { offset: 0, color: '#0F172A' },
          { offset: 1, color: '#4C1D95' },
        ],
      ),
      [
        image('image_benchmark_bg', 'Large decorative background', 'decor-orb-2048', 0, 0, 4096, 4096, {
          fit: 'cover',
          opacity: 0.6,
        }),
        makeShape('shape_benchmark_glow', 'Large glow', {
          shape: 'ellipse',
          width: 3000,
          height: 3000,
          fill: radialGradient(
            [0.5, 0.5],
            0.5,
            [
              { offset: 0, color: 'rgba(34,211,238,0.45)' },
              { offset: 1, color: 'rgba(34,211,238,0)' },
            ],
          ),
          transform: { x: 500, y: 400, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        makeText('text_benchmark', 'Benchmark headline', {
          text: 'Large output.\nStable render.',
          width: 3000,
          height: 800,
          fontSize: 260,
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: -8,
          color: '#FFFFFF',
          transform: { x: 220, y: 220, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
        device('device_benchmark', 'Large device', 1100, 1500, 1900, 'tablet-pro-129', 'capture-tablet-dashboard'),
      ],
    ),
  ],
  sharedLayers: [],
  tokens: { colors: {}, typography: {}, radius: {} },
  captureSlots: [],
  strings: [],
  variants: [],
  metadata: { fixture: true, description: 'Resource benchmark; not part of the default golden suite.' },
};

export type FixtureDefinition = {
  id: string;
  title: string;
  description: string;
  document: DesignDocument;
  defaultArtboardIndex: number;
  assetIds: string[];
};

function define(
  id: string,
  title: string,
  description: string,
  document: DesignDocument,
  assetIds: string[],
): FixtureDefinition {
  return {
    id,
    title,
    description,
    document: parseDesignDocument(document),
    defaultArtboardIndex: 0,
    assetIds,
  };
}

export const fixtures: readonly FixtureDefinition[] = [
  define(
    'phone',
    'Phone · fitness',
    '1290 × 2796 iPhone store screenshot with text, gradients, a capture and a device mask.',
    phoneDocument,
    ['capture-phone-dashboard', 'decor-orb-2048'],
  ),
  define(
    'tablet',
    'Tablet · productivity',
    '2048 × 2732 tablet store screenshot.',
    tabletDocument,
    ['capture-tablet-dashboard'],
  ),
  define(
    'panorama',
    'Panorama · two slices',
    'Two adjacent 1290 × 2796 artboards sharing one panorama coordinate space.',
    panoramaDocument,
    ['capture-phone-dashboard', 'decor-orb-2048'],
  ),
  define(
    'rtl',
    'RTL · Arabic script',
    'Persian, Arabic, Pashto and mixed-direction numbers at full export size.',
    rtlDocument,
    ['capture-phone-activity'],
  ),
  define(
    'feature-matrix',
    'Feature matrix',
    'Every supported layer type: gradients, masks, groups, clipping and wrapping.',
    featureDocument,
    ['capture-phone-dashboard', 'decor-orb-2048'],
  ),
  define(
    'benchmark',
    'Benchmark · 4096²',
    'Large output used only for resource measurements.',
    benchmarkDocument,
    ['capture-tablet-dashboard', 'decor-orb-2048'],
  ),
];

export const fixtureById = new Map(fixtures.map((fixture) => [fixture.id, fixture]));

export function getFixture(id: string): FixtureDefinition {
  const fixture = fixtureById.get(id);
  if (!fixture) {
    throw new Error(`Unknown fixture "${id}". Known fixtures: ${fixtures.map((item) => item.id).join(', ')}`);
  }
  return fixture;
}

/** Fixtures included in golden-image regression tests. */
export const goldenFixtureIds = ['phone', 'tablet', 'panorama', 'rtl', 'feature-matrix'] as const;
