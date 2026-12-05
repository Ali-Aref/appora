import {
  SCHEMA_VERSION,
  createLocalizationConfig,
  linearGradient,
  makeShape,
  makeText,
  solid,
} from '../src';

/** Minimal representative document used only to test the schema itself. */
export const phoneFixture = {
  schemaVersion: SCHEMA_VERSION,
  id: 'doc_phone_fixture',
  revision: 3,
  name: 'Phone fixture',
  artboards: [
    {
      id: 'ab_phone',
      name: 'Phone screenshot',
      width: 1290,
      height: 2796,
      background: linearGradient(
        [0, 0],
        [1, 1],
        [
          { offset: 0, color: '#101828' },
          { offset: 1, color: '#1D2939' },
        ],
      ),
      guides: [],
      layers: [
        makeShape('shape_card', 'Card', {
          type: 'shape',
          shape: 'rect',
          width: 500,
          height: 300,
          x: 0,
          y: 0,
          transform: { x: 100, y: 200, rotation: 4, scaleX: 1, scaleY: 1 },
          fill: solid('#FFFFFF'),
          radius: 24,
        } as never),
        makeText('text_headline', 'Headline', {
          text: 'Track every workout',
          width: 900,
          height: 300,
          fontSize: 96,
          transform: { x: 100, y: 300, rotation: 0, scaleX: 1, scaleY: 1 },
        }),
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
