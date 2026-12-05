import { linearGradient, type BrandTokens } from '@appora/design-document';

export type BuiltinBrandKit = {
  id: string;
  name: string;
  description: string;
  builtin: true;
  tokens: BrandTokens;
};

const typography = {
  display: { family: 'Inter', weight: 700, size: 112, lineHeight: 1.04 },
  heading: { family: 'Inter', weight: 700, size: 78, lineHeight: 1.08 },
  body: { family: 'Inter', weight: 400, size: 40, lineHeight: 1.35 },
  label: { family: 'Inter', weight: 600, size: 26, lineHeight: 1.2 },
} as const;

function makeTokens(input: {
  background: [string, string, string];
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
}): BrandTokens {
  const [from, via, to] = input.background;
  return {
    colors: {
      background: from,
      surface: input.surface,
      text: input.text,
      muted: input.muted,
      accent: input.accent,
      accent2: input.accent2,
    },
    typography: structuredClone(typography),
    radius: { card: 32, pill: 999, device: 92 },
    gradients: {
      background: linearGradient(
        [0, 0],
        [0.9, 1],
        [
          { offset: 0, color: from },
          { offset: 0.55, color: via },
          { offset: 1, color: to },
        ],
      ),
      accentGlow: linearGradient(
        [0, 0],
        [1, 1],
        [
          { offset: 0, color: input.accent },
          { offset: 1, color: input.accent2 },
        ],
      ),
    },
    styles: {
      default: {
        background: from,
        surface: input.surface,
        text: input.text,
        accent: input.accent,
      },
    },
  };
}

export const BUILTIN_BRAND_KITS: readonly BuiltinBrandKit[] = [
  {
    id: 'brand_builtin_midnight',
    name: 'Midnight',
    description: 'Deep navy with electric indigo and cyan accents.',
    builtin: true,
    tokens: makeTokens({
      background: ['#070B1A', '#101A3D', '#312E81'],
      surface: '#111827',
      text: '#F8FAFC',
      muted: '#94A3B8',
      accent: '#6366F1',
      accent2: '#22D3EE',
    }),
  },
  {
    id: 'brand_builtin_paper',
    name: 'Paper',
    description: 'Warm neutral light theme with an editorial orange accent.',
    builtin: true,
    tokens: makeTokens({
      background: ['#FAFAF9', '#F5F5F4', '#E7E5E4'],
      surface: '#FFFFFF',
      text: '#1C1917',
      muted: '#57534E',
      accent: '#EA580C',
      accent2: '#0D9488',
    }),
  },
  {
    id: 'brand_builtin_forest',
    name: 'Forest',
    description: 'Calm botanical greens with a warm highlight.',
    builtin: true,
    tokens: makeTokens({
      background: ['#052E1B', '#064E3B', '#065F46'],
      surface: '#064E3B',
      text: '#ECFDF5',
      muted: '#A7F3D0',
      accent: '#22C55E',
      accent2: '#FACC15',
    }),
  },
  {
    id: 'brand_builtin_sunset',
    name: 'Sunset',
    description: 'Fiery orange and magenta for bold launch campaigns.',
    builtin: true,
    tokens: makeTokens({
      background: ['#1F0A0A', '#3B0D0D', '#7F1D1D'],
      surface: '#3B0D0D',
      text: '#FFF7ED',
      muted: '#FDBA74',
      accent: '#F97316',
      accent2: '#EC4899',
    }),
  },
  {
    id: 'brand_builtin_ocean',
    name: 'Ocean',
    description: 'Airy blue palette for calm productivity products.',
    builtin: true,
    tokens: makeTokens({
      background: ['#041C2C', '#0C4A6E', '#075985'],
      surface: '#0C4A6E',
      text: '#F0F9FF',
      muted: '#7DD3FC',
      accent: '#0EA5E9',
      accent2: '#A78BFA',
    }),
  },
];

const BY_ID = new Map(BUILTIN_BRAND_KITS.map((kit) => [kit.id, kit]));

export function getBuiltinBrandKit(id: string): BuiltinBrandKit | undefined {
  return BY_ID.get(id);
}
