import {
  SCHEMA_VERSION,
  createId,
  linearGradient,
  makeShape,
  makeText,
  radialGradient,
  solid,
  type DesignDocument,
} from '@appora/design-document';

/**
 * One editable starter layout used for every new project. It is deliberately a
 * normal design document (not a fixture shortcut) so the editor, persistence and
 * export code all exercise the production path. The starter capture is clearly
 * labelled demo content and is replaced by the first real upload.
 */
export function createStarterDocument(input: {
  name: string;
  captureAssetId: string;
  documentId?: string;
}): DesignDocument {
  const width = 1290;
  const height = 2796;
  const deviceWidth = 760;
  const phoneFrameId = 'phone-pro-67';
  const artboardId = createId('ab');

  return {
    schemaVersion: SCHEMA_VERSION,
    id: input.documentId ?? createId('doc'),
    revision: 0,
    name: input.name,
    artboards: [
      {
        id: artboardId,
        name: 'Screenshot 1',
        width,
        height,
        background: linearGradient(
          [0, 0],
          [1, 1],
          [
            { offset: 0, color: '#070B1A' },
            { offset: 0.55, color: '#101A3D' },
            { offset: 1, color: '#312E81' },
          ],
        ),
        guides: [],
        backgroundToken: 'background',
        layers: [
          makeShape('layer_decor_orb', 'Ambient orb', {
            width: 980,
            height: 980,
            fill: radialGradient([0.5, 0.5], 0.5, [
              { offset: 0, color: 'rgba(99, 102, 241, 0.38)' },
              { offset: 0.62, color: 'rgba(56, 189, 248, 0.12)' },
              { offset: 1, color: 'rgba(7, 11, 26, 0)' },
            ]),
            transform: { x: 600, y: -420, rotation: 0, scaleX: 1, scaleY: 1 },
            opacity: 0.9,
            bindings: { fill: 'accentGlow' },
          }),
          makeShape('layer_badge', 'Starter badge', {
            width: 330,
            height: 74,
            radius: 37,
            fill: solid('rgba(255, 255, 255, 0.12)'),
            stroke: { color: 'rgba(255, 255, 255, 0.22)', width: 2 },
            transform: { x: 96, y: 120, rotation: 0, scaleX: 1, scaleY: 1 },
            bindings: { fill: 'accent', radius: 'pill' },
          }),
          makeText('layer_badge_text', 'Badge text', {
            stringId: 'starter-badge',
            text: 'STARTER LAYOUT',
            width: 300,
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: 4,
            color: '#E0E7FF',
            align: 'center',
            transform: { x: 111, y: 143, rotation: 0, scaleX: 1, scaleY: 1 },
            bindings: { color: 'muted', typography: 'label' },
          }),
          makeText('layer_headline', 'Headline', {
            stringId: 'starter-headline',
            text: 'Your app,\nbeautifully presented.',
            width: 1098,
            fontSize: 116,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: -3,
            color: '#FFFFFF',
            align: 'left',
            transform: { x: 96, y: 300, rotation: 0, scaleX: 1, scaleY: 1 },
            bindings: { color: 'text', typography: 'display' },
          }),
          makeText('layer_subtitle', 'Subtitle', {
            stringId: 'starter-subtitle',
            text: 'This is a real, editable starter project. Replace the sample capture, change the copy and make the design yours.',
            width: 930,
            fontSize: 40,
            fontWeight: 400,
            lineHeight: 1.4,
            letterSpacing: 0,
            color: '#C7D2FE',
            align: 'left',
            transform: { x: 96, y: 600, rotation: 0, scaleX: 1, scaleY: 1 },
            bindings: { color: 'muted', typography: 'body' },
          }),
          {
            id: 'layer_phone',
            name: 'Phone frame',
            type: 'device',
            visible: true,
            locked: false,
            opacity: 1,
            panorama: false,
            transform: { x: (width - deviceWidth) / 2, y: 1010, rotation: 0, scaleX: 1, scaleY: 1 },
            deviceId: phoneFrameId,
            deviceVersion: 1,
            captureAssetId: input.captureAssetId,
            width: deviceWidth,
            orientation: 'portrait',
            fit: 'cover',
            showShadow: true,
          },
        ],
      },
    ],
    sharedLayers: [],
    tokens: {
      colors: {
        background: '#070B1A',
        accent: '#6366F1',
        text: '#FFFFFF',
      },
      typography: {},
      radius: {},
      gradients: {},
      styles: {},
    },
    localization: {
      sourceLocale: 'en-US',
      locales: [
        {
          id: 'en-US',
          name: 'English',
          nativeName: 'English',
          direction: 'ltr',
          enabled: true,
          mirrorLayout: false,
          storeLocales: { 'apple-app-store': 'en-US', 'google-play': 'en-US' },
        },
      ],
      glossary: [],
      fallback: 'source',
    },
    captureSlots: [
      {
        id: 'slot_dashboard',
        artboardId,
        name: 'Dashboard',
        description: 'Primary dashboard capture used by the starter phone frame.',
        assetIds: [input.captureAssetId],
        platform: 'universal',
        semanticKey: 'dashboard',
      },
    ],
    strings: [],
    variants: [],
    metadata: {
      fixture: false,
      description: 'Editable starter layout created with the project.',
    },
  };
}
