import {
  SCHEMA_VERSION,
  createLocalizationConfig,
  linearGradient,
  makeShape,
  makeText,
  radialGradient,
  solid,
  type Artboard,
  type BrandTokens,
  type DesignDocument,
  type DeviceLayer,
  type Layer,
} from '@appora/design-document';
import type { TemplateCategory, TemplateStyle } from '@appora/contracts';

/**
 * Built-in template sets. They are code-defined and versioned, so a published
 * version can never be mutated by a user. Instantiation always deep-clones the
 * document and generates fresh, workspace-owned sample captures.
 */

export type BuiltinTemplatePalette = {
  backgroundFrom: string;
  backgroundVia: string;
  backgroundTo: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
};

export type BuiltinTemplateScreen = {
  headline: string;
  body: string;
};

export type BuiltinTemplateDefinition = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  style: TemplateStyle;
  tags: string[];
  platforms: ('ios' | 'android' | 'universal')[];
  deviceFamilies: ('phone' | 'tablet')[];
  version: number;
  status: 'published' | 'draft';
  license: 'original';
  palette: BuiltinTemplatePalette;
  screens: BuiltinTemplateScreen[];
  document: DesignDocument;
};

type DefinitionInput = Omit<
  BuiltinTemplateDefinition,
  'document' | 'status' | 'version' | 'license'
>;

const WIDTH = 1290;
const HEIGHT = 2796;

export function templateCaptureAssetId(slug: string, screen: number): string {
  return `tpl_asset_${slug}_${screen + 1}`;
}

export function isTemplateCaptureAssetId(assetId: string): boolean {
  return assetId.startsWith('tpl_asset_');
}

function platformForSlot(platforms: DefinitionInput['platforms']) {
  if (platforms.includes('universal')) return 'universal' as const;
  if (platforms.includes('ios') && platforms.includes('android')) return 'universal' as const;
  if (platforms.includes('ios')) return 'ios' as const;
  if (platforms.includes('android')) return 'android' as const;
  return 'universal' as const;
}

function tokensFor(palette: BuiltinTemplatePalette): BrandTokens {
  return {
    colors: {
      background: palette.backgroundFrom,
      surface: palette.surface,
      text: palette.text,
      muted: palette.muted,
      accent: palette.accent,
      accent2: palette.accent2,
    },
    typography: {
      display: { family: 'Inter', weight: 700, size: 112, lineHeight: 1.04 },
      heading: { family: 'Inter', weight: 700, size: 78, lineHeight: 1.08 },
      body: { family: 'Inter', weight: 400, size: 40, lineHeight: 1.35 },
      label: { family: 'Inter', weight: 600, size: 26, lineHeight: 1.2 },
    },
    radius: { card: 40, pill: 999, device: 92 },
    gradients: {
      background: linearGradient(
        [0, 0],
        [0.9, 1],
        [
          { offset: 0, color: palette.backgroundFrom },
          { offset: 0.55, color: palette.backgroundVia },
          { offset: 1, color: palette.backgroundTo },
        ],
      ),
      accentGlow: radialGradient([0.5, 0.5], 0.5, [
        { offset: 0, color: palette.accent },
        { offset: 0.55, color: palette.accent2 },
        { offset: 1, color: 'rgba(0,0,0,0)' },
      ]),
    },
    styles: {
      default: {
        background: palette.backgroundFrom,
        surface: palette.surface,
        text: palette.text,
        accent: palette.accent,
      },
    },
  };
}

function buildArtboard(
  definition: DefinitionInput,
  index: number,
  screen: BuiltinTemplateScreen,
): Artboard {
  const { palette } = definition;
  const artboardId = `ab_${definition.slug}_${index + 1}`;
  const assetId = templateCaptureAssetId(definition.slug, index);
  const deviceWidths = [860, 780, 900, 820, 760, 880];
  const deviceY = [1260, 1380, 1220, 1320, 1420, 1180];
  const width = deviceWidths[index % deviceWidths.length]!;
  const y = deviceY[index % deviceY.length]!;
  const headlineSize = screen.headline.includes('\n') ? 104 : 112;
  const headlineLines = screen.headline.split('\n').length;
  const bodyY = 300 + Math.ceil(headlineLines * headlineSize * 1.04) + 42;

  const badge = makeShape(`shape_badge_${index}`, 'Brand badge', {
    width: 330,
    height: 68,
    radius: 34,
    fill: solid(palette.accent),
    opacity: 0.2,
    transform: { x: 96, y: 116, rotation: 0, scaleX: 1, scaleY: 1 },
    bindings: { fill: 'accent', radius: 'pill' },
  });

  const glow = makeShape(`shape_glow_${index}`, 'Ambient glow', {
    width: 1100,
    height: 1100,
    shape: 'ellipse',
    fill: radialGradient([0.5, 0.5], 0.5, [
      { offset: 0, color: palette.accent },
      { offset: 0.55, color: palette.accent2 },
      { offset: 1, color: 'rgba(0,0,0,0)' },
    ]),
    opacity: index % 2 === 0 ? 0.16 : 0.12,
    transform: {
      x: index % 2 === 0 ? 380 : -220,
      y: index % 2 === 0 ? -260 : 1900,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
    },
    bindings: { fill: 'accentGlow' },
  });

  const surfaceCard = makeShape(`shape_card_${index}`, 'Surface panel', {
    width: 1098,
    height: 300,
    radius: 40,
    fill: solid(palette.surface),
    opacity: 0.55,
    transform: { x: 96, y: HEIGHT - 420, rotation: 0, scaleX: 1, scaleY: 1 },
    bindings: { fill: 'surface', radius: 'card' },
  });

  const device: DeviceLayer = {
    id: `device_${definition.slug}_${index}`,
    name: 'App screen',
    type: 'device',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: {
      x: (WIDTH - width) / 2 + (index === 2 ? 70 : index === 4 ? -60 : 0),
      y,
      rotation: index === 2 ? -3 : index === 4 ? 2.5 : 0,
      scaleX: 1,
      scaleY: 1,
    },
    layout: { horizontal: 'center', vertical: 'top' },
    deviceId: 'phone-pro-67',
    deviceVersion: 1,
    presetId: 'iphone-67',
    captureAssetId: assetId,
    width,
    orientation: 'portrait',
    fit: 'cover',
    showShadow: true,
  };

  return {
    id: artboardId,
    name: `Screen ${index + 1}`,
    width: WIDTH,
    height: HEIGHT,
    background: linearGradient(
      [0, 0],
      [0.9, 1],
      [
        { offset: 0, color: palette.backgroundFrom },
        { offset: 0.55, color: palette.backgroundVia },
        { offset: 1, color: palette.backgroundTo },
      ],
    ),
    backgroundToken: 'background',
    guides: [],
    devicePresetId: 'iphone-67',
    layers: [
      glow,
      surfaceCard,
      badge,
      makeText(`text_badge_${index}`, 'Badge label', {
        text: definition.name.toUpperCase(),
        width: 310,
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: 3,
        lineHeight: 1.2,
        color: palette.accent,
        align: 'center',
        transform: { x: 108, y: 138, rotation: 0, scaleX: 1, scaleY: 1 },
        bindings: { color: 'accent', typography: 'label' },
      }),
      makeText(`text_headline_${index}`, 'Headline', {
        text: screen.headline,
        width: 1098,
        fontSize: headlineSize,
        fontWeight: 700,
        lineHeight: 1.04,
        letterSpacing: -3,
        color: palette.text,
        align: 'left',
        transform: { x: 96, y: 300, rotation: 0, scaleX: 1, scaleY: 1 },
        bindings: { color: 'text', typography: 'display' },
      }),
      makeText(`text_body_${index}`, 'Body copy', {
        text: screen.body,
        width: 980,
        fontSize: 40,
        fontWeight: 400,
        lineHeight: 1.35,
        letterSpacing: 0,
        color: palette.muted,
        align: 'left',
        transform: { x: 96, y: bodyY, rotation: 0, scaleX: 1, scaleY: 1 },
        bindings: { color: 'muted', typography: 'body' },
      }),
      device,
    ],
  };
}

function buildDocument(definition: DefinitionInput): DesignDocument {
  const tokens = tokensFor(definition.palette);
  const artboards = definition.screens.map((screen, index) =>
    buildArtboard(definition, index, screen),
  );
  return {
    schemaVersion: SCHEMA_VERSION,
    id: `doc_builtin_${definition.slug}`,
    revision: 1,
    name: definition.name,
    artboards,
    localization: createLocalizationConfig(),
    sharedLayers: [],
    tokens,
    captureSlots: artboards.map((artboard, index) => ({
      id: `slot_${definition.slug}_${index + 1}`,
      artboardId: artboard.id,
      name: `Screen ${index + 1} capture`,
      description: `Replace with the real app capture for ${definition.name} screen ${index + 1}.`,
      assetIds: [templateCaptureAssetId(definition.slug, index)],
      platform: platformForSlot(definition.platforms),
      family: 'phone' as const,
      semanticKey: `screen-${index + 1}`,
      required: true,
    })),
    strings: [],
    variants: [],
    metadata: {
      fixture: false,
      description: definition.description,
    },
  };
}

const DEFINITIONS: DefinitionInput[] = [
  {
    id: 'tpl_builtin_ledger',
    slug: 'ledger',
    name: 'Ledger Finance',
    description:
      'A confident dark finance set with crisp balance cards, calm gradients and six editable screens.',
    category: 'finance',
    style: 'dark',
    tags: ['finance', 'banking', 'dark', 'gradient'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#060B1C',
      backgroundVia: '#0C1A3A',
      backgroundTo: '#123B5C',
      surface: '#13294A',
      text: '#F8FAFC',
      muted: '#A5C3E8',
      accent: '#38BDF8',
      accent2: '#6366F1',
    },
    screens: [
      {
        headline: 'Money, finally\nin focus.',
        body: 'Balances, budgets and every account in one calm overview.',
      },
      {
        headline: 'Know where\nit all goes.',
        body: 'Automatic categories turn spending into a clear monthly story.',
      },
      {
        headline: 'Save without\nthe guesswork.',
        body: 'Goals that adjust to your real income and habits.',
      },
      {
        headline: 'Invest with\na steady hand.',
        body: 'Simple portfolios with transparent fees and risk levels.',
      },
      {
        headline: 'Split bills,\nstay friends.',
        body: 'Shared expenses settle instantly with a single tap.',
      },
      {
        headline: 'Your money,\nprivate by design.',
        body: 'Local-first security with biometric protection built in.',
      },
    ],
  },
  {
    id: 'tpl_builtin_flow',
    slug: 'flow',
    name: 'Flow Productivity',
    description:
      'A focused light productivity set for task apps, planners and calm daily planning.',
    category: 'productivity',
    style: 'light',
    tags: ['productivity', 'tasks', 'light', 'minimal'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#F8FAFC',
      backgroundVia: '#EEF4FF',
      backgroundTo: '#DDE9FF',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#475569',
      accent: '#2563EB',
      accent2: '#F59E0B',
    },
    screens: [
      {
        headline: 'Make space\nfor deep work.',
        body: 'A daily plan that protects your focus and hides the noise.',
      },
      {
        headline: 'Every task,\nright on time.',
        body: 'Smart scheduling adapts when the day changes.',
      },
      {
        headline: 'Fewer tabs.\nMore progress.',
        body: 'Notes, tasks and calendar together in one workspace.',
      },
      {
        headline: 'Quiet focus\nby default.',
        body: 'Notifications wait until you are ready for them.',
      },
      {
        headline: 'See the week,\nnot the chaos.',
        body: 'A calm timeline that shows what actually matters.',
      },
      {
        headline: 'Finish what\nyou started.',
        body: 'Gentle momentum, streaks and honest weekly reviews.',
      },
    ],
  },
  {
    id: 'tpl_builtin_pulse',
    slug: 'pulse',
    name: 'Pulse Health',
    description: 'A vital, energetic health and fitness set with bold type and dynamic gradients.',
    category: 'health',
    style: 'bold',
    tags: ['health', 'fitness', 'bold', 'energy'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#160B12',
      backgroundVia: '#3B0D28',
      backgroundTo: '#7A1348',
      surface: '#4A1236',
      text: '#FFF7FB',
      muted: '#FFB8D6',
      accent: '#FB7185',
      accent2: '#F59E0B',
    },
    screens: [
      {
        headline: 'Train for\nyour real life.',
        body: 'Workouts that fit the time you actually have.',
      },
      {
        headline: 'Recovery is\npart of the plan.',
        body: 'Sleep, strain and readiness in one clear score.',
      },
      { headline: 'Strength you\ncan measure.', body: 'Simple progress charts without the noise.' },
      { headline: 'Move more,\nsit less.', body: 'Gentle nudges that respect your focus.' },
      {
        headline: 'Food without\nthe guilt.',
        body: 'Flexible nutrition guidance built around your week.',
      },
      {
        headline: 'Your health,\nyour data.',
        body: 'Export everything. Nothing is sold or shared.',
      },
    ],
  },
  {
    id: 'tpl_builtin_orbit',
    slug: 'orbit',
    name: 'Orbit Social',
    description: 'A playful social set for communities, messaging and creator apps.',
    category: 'social',
    style: 'playful',
    tags: ['social', 'community', 'playful', 'messaging'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#1B1035',
      backgroundVia: '#3B1D67',
      backgroundTo: '#7C3AED',
      surface: '#40206E',
      text: '#FDF4FF',
      muted: '#D8B4FE',
      accent: '#F472B6',
      accent2: '#22D3EE',
    },
    screens: [
      {
        headline: 'Find your\npeople faster.',
        body: 'Small communities built around what you love.',
      },
      {
        headline: 'Conversations\nthat stay human.',
        body: 'Reactions, threads and quiet hours for calmer chat.',
      },
      {
        headline: 'Share the\nwhole story.',
        body: 'Photos, voice notes and live moments in one place.',
      },
      {
        headline: 'Create without\nthe pressure.',
        body: 'Drafts, scheduled posts and supportive feedback.',
      },
      {
        headline: 'Your circle,\nyour rules.',
        body: 'Granular privacy controls that are easy to understand.',
      },
      {
        headline: 'Less scrolling.\nMore belonging.',
        body: 'A feed ranked by people, not outrage.',
      },
    ],
  },
  {
    id: 'tpl_builtin_atlas',
    slug: 'atlas',
    name: 'Atlas Travel',
    description: 'An editorial travel set with warm horizons for trip planning and local guides.',
    category: 'travel',
    style: 'editorial',
    tags: ['travel', 'editorial', 'warm', 'guides'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#1C1208',
      backgroundVia: '#4A2A12',
      backgroundTo: '#B45309',
      surface: '#5B3416',
      text: '#FFFBF5',
      muted: '#FED7AA',
      accent: '#FBBF24',
      accent2: '#34D399',
    },
    screens: [
      {
        headline: 'Go somewhere\nworth remembering.',
        body: 'Handpicked places, routes and local rituals.',
      },
      {
        headline: 'Plan less.\nWander more.',
        body: 'A flexible itinerary that survives real travel days.',
      },
      {
        headline: 'Eat where\nthe locals eat.',
        body: 'Neighbourhood guides written by people who live there.',
      },
      {
        headline: 'Offline maps,\nzero panic.',
        body: 'Navigate confidently even without a signal.',
      },
      {
        headline: 'One trip,\nall the details.',
        body: 'Bookings, notes and photos in a single timeline.',
      },
      {
        headline: 'Bring the\nstories home.',
        body: 'Turn your camera roll into a beautiful trip journal.',
      },
    ],
  },
  {
    id: 'tpl_builtin_lesson',
    slug: 'lesson',
    name: 'Lesson Learn',
    description: 'A friendly education set for courses, language learning and study tools.',
    category: 'education',
    style: 'gradient',
    tags: ['education', 'learning', 'gradient', 'study'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#071A16',
      backgroundVia: '#0D3B2E',
      backgroundTo: '#0F766E',
      surface: '#115E52',
      text: '#F0FDFA',
      muted: '#99F6E4',
      accent: '#2DD4BF',
      accent2: '#A3E635',
    },
    screens: [
      { headline: 'Learn in\nsmall wins.', body: 'Five-minute lessons that fit between meetings.' },
      {
        headline: 'Practice that\nactually sticks.',
        body: 'Spaced repetition without the flashcard fatigue.',
      },
      {
        headline: 'Speak a new\nlanguage sooner.',
        body: 'Real conversations from the very first week.',
      },
      { headline: 'Your progress,\nmade visible.', body: 'Skills, streaks and honest milestones.' },
      {
        headline: 'Study with\nthe right focus.',
        body: 'Timers, playlists and a distraction-free mode.',
      },
      {
        headline: 'Curiosity\nis a habit.',
        body: 'A daily discovery feed tailored to what you love.',
      },
    ],
  },
  {
    id: 'tpl_builtin_market',
    slug: 'market',
    name: 'Market Commerce',
    description: 'A bold commerce set for storefronts, drops and product launches.',
    category: 'commerce',
    style: 'bold',
    tags: ['commerce', 'store', 'shopping', 'bold'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#0A0A0A',
      backgroundVia: '#1F1F1F',
      backgroundTo: '#3F3F46',
      surface: '#27272A',
      text: '#FAFAFA',
      muted: '#D4D4D8',
      accent: '#F97316',
      accent2: '#FACC15',
    },
    screens: [
      {
        headline: 'The drop\nstarts here.',
        body: 'Limited releases, fair queues and no refresh anxiety.',
      },
      { headline: 'Shop the\nwhole look.', body: 'Outfit bundles and instant stock updates.' },
      { headline: 'Checkout in\none breath.', body: 'Saved payments and honest delivery windows.' },
      { headline: 'Track every\nparcel.', body: 'Live delivery status without the guesswork.' },
      { headline: 'Returns that\ndon’t hurt.', body: 'One tap, printed label, no support queue.' },
      { headline: 'Made by\npeople you trust.', body: 'Independent makers with real stories.' },
    ],
  },
  {
    id: 'tpl_builtin_pocket',
    slug: 'pocket',
    name: 'Pocket Utilities',
    description: 'A quiet utility set for weather, scanning, files and everyday tools.',
    category: 'utilities',
    style: 'minimal',
    tags: ['utilities', 'minimal', 'weather', 'tools'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#0C1222',
      backgroundVia: '#172554',
      backgroundTo: '#1E3A8A',
      surface: '#1E293B',
      text: '#F1F5F9',
      muted: '#CBD5E1',
      accent: '#60A5FA',
      accent2: '#C084FC',
    },
    screens: [
      {
        headline: 'The forecast,\nwithout the fog.',
        body: 'Hour-by-hour weather with a human summary.',
      },
      {
        headline: 'Scan anything\nin one tap.',
        body: 'Documents, receipts and whiteboards, cleaned up instantly.',
      },
      {
        headline: 'Every file,\nfindable.',
        body: 'Automatic tags and full-text search across your cloud.',
      },
      {
        headline: 'Measure once.\nRemember forever.',
        body: 'AR measuring with a tidy project history.',
      },
      {
        headline: 'Quiet tools\nfor loud days.',
        body: 'Offline-first utilities that open before you do.',
      },
      {
        headline: 'One home for\nsmall things.',
        body: 'Passwords, notes and quick actions in a single place.',
      },
    ],
  },
  {
    id: 'tpl_builtin_studio',
    slug: 'studio',
    name: 'Studio Creator',
    description: 'A polished creator set for portfolio, video and audience products.',
    category: 'creator',
    style: 'dark',
    tags: ['creator', 'portfolio', 'video', 'dark'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#0B0616',
      backgroundVia: '#24124A',
      backgroundTo: '#4C1D95',
      surface: '#2E1065',
      text: '#FAF5FF',
      muted: '#E9D5FF',
      accent: '#C084FC',
      accent2: '#FB7185',
    },
    screens: [
      {
        headline: 'Publish like\na studio.',
        body: 'A portfolio that keeps up with your best work.',
      },
      {
        headline: 'Edit faster,\nstress less.',
        body: 'Timeline tools designed for solo creators.',
      },
      {
        headline: 'Your audience,\nnot the algorithm.',
        body: 'Own the relationship with your subscribers.',
      },
      {
        headline: 'Every format,\none workflow.',
        body: 'Long video, shorts and audio from the same project.',
      },
      { headline: 'Look back.\nPlan forward.', body: 'Honest analytics without vanity metrics.' },
      { headline: 'Create on\nyour terms.', body: 'A calm workspace that gets out of the way.' },
    ],
  },
  {
    id: 'tpl_builtin_habit',
    slug: 'habit',
    name: 'Habit Lifestyle',
    description: 'A warm lifestyle set for habits, journaling and mindful routines.',
    category: 'lifestyle',
    style: 'minimal',
    tags: ['lifestyle', 'habits', 'wellness', 'warm'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#1A120F',
      backgroundVia: '#3B221B',
      backgroundTo: '#7C2D12',
      surface: '#52261B',
      text: '#FFF7ED',
      muted: '#FED7AA',
      accent: '#FB923C',
      accent2: '#FACC15',
    },
    screens: [
      { headline: 'Small habits,\nlong change.', body: 'Gentle routines that survive busy weeks.' },
      { headline: 'A journal\nthat listens.', body: 'Daily prompts and private reflections.' },
      {
        headline: 'Protect your\nquiet hours.',
        body: 'Bedtime rituals and a calmer notification rhythm.',
      },
      { headline: 'Notice what\nis working.', body: 'Weekly reflections without guilt.' },
      { headline: 'One thing\nat a time.', body: 'A single focus for today, not an endless list.' },
      { headline: 'Grow without\nthe urgency.', body: 'Progress that feels human.' },
    ],
  },
  {
    id: 'tpl_builtin_cart',
    slug: 'cart',
    name: 'Cart Grocery',
    description: 'A fresh grocery set for delivery, meal planning and local markets.',
    category: 'lifestyle',
    style: 'light',
    tags: ['grocery', 'delivery', 'meal-planning', 'fresh'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#F7FEE7',
      backgroundVia: '#ECFCCB',
      backgroundTo: '#D9F99D',
      surface: '#FFFFFF',
      text: '#1A2E05',
      muted: '#3F6212',
      accent: '#65A30D',
      accent2: '#F59E0B',
    },
    screens: [
      {
        headline: 'Dinner solved\nby Thursday.',
        body: 'Meal plans built around what is already in the fridge.',
      },
      {
        headline: 'Fresh from\naround the corner.',
        body: 'Local markets delivered in under an hour.',
      },
      { headline: 'Shop once.\nEat well all week.', body: 'Smart lists that reuse ingredients.' },
      {
        headline: 'Know what\nyou’re buying.',
        body: 'Origin, season and allergen details on every item.',
      },
      { headline: 'Waste less,\nsave more.', body: 'Portion-aware recipes and expiry reminders.' },
      { headline: 'Good food,\nzero fuss.', body: 'A calm checkout and honest substitutions.' },
    ],
  },
  {
    id: 'tpl_builtin_tempo',
    slug: 'tempo',
    name: 'Tempo Music',
    description: 'A vivid music set for streaming, practice and live audio products.',
    category: 'creator',
    style: 'gradient',
    tags: ['music', 'audio', 'gradient', 'streaming'],
    platforms: ['ios', 'android'],
    deviceFamilies: ['phone'],
    palette: {
      backgroundFrom: '#12051F',
      backgroundVia: '#3B0764',
      backgroundTo: '#9D174D',
      surface: '#4A044E',
      text: '#FDF2F8',
      muted: '#F9A8D4',
      accent: '#F472B6',
      accent2: '#38BDF8',
    },
    screens: [
      {
        headline: 'Hear the\nwhole record.',
        body: 'Lossless audio and artists’ notes in one place.',
      },
      { headline: 'Practice with\na real band.', body: 'Slow down, loop and isolate every part.' },
      {
        headline: 'Live shows,\ncloser than ever.',
        body: 'Soundboard audio from the room where it happened.',
      },
      { headline: 'Your library,\nyour order.', body: 'No recommendations hijacking the queue.' },
      { headline: 'Discover by\nmood, not chart.', body: 'Editorial playlists from real people.' },
      {
        headline: 'Support the\nartists you love.',
        body: 'Transparent payouts and direct subscriptions.',
      },
    ],
  },
  {
    id: 'tpl_builtin_nest',
    slug: 'nest',
    name: 'Nest Home',
    description: 'A calm smart-home set for devices, energy and family routines.',
    category: 'utilities',
    style: 'dark',
    tags: ['home', 'smart-home', 'energy', 'family'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#08131A',
      backgroundVia: '#0F2A33',
      backgroundTo: '#115E59',
      surface: '#134E4A',
      text: '#F0FDFA',
      muted: '#99F6E4',
      accent: '#2DD4BF',
      accent2: '#FBBF24',
    },
    screens: [
      {
        headline: 'A home that\nknows the rhythm.',
        body: 'Lights, climate and energy in one calm view.',
      },
      {
        headline: 'Cut the bill,\nkeep the comfort.',
        body: 'Plain-language energy insights and automations.',
      },
      { headline: 'Everyone in\nsync.', body: 'Family routines that work without reminders.' },
      { headline: 'Secure by\ndefault.', body: 'Local control and clear privacy boundaries.' },
      { headline: 'Away for\nthe weekend?', body: 'One tap starts the away routine.' },
      { headline: 'Your home,\nnot a hub.', body: 'Works with the devices you already own.' },
    ],
  },
  {
    id: 'tpl_builtin_civic',
    slug: 'civic',
    name: 'Civic Local',
    description: 'An accessible civic set for local services, news and community action.',
    category: 'social',
    style: 'editorial',
    tags: ['civic', 'local', 'accessibility', 'community'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    palette: {
      backgroundFrom: '#F8FAFC',
      backgroundVia: '#E2E8F0',
      backgroundTo: '#CBD5E1',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#334155',
      accent: '#0F766E',
      accent2: '#B91C1C',
    },
    screens: [
      {
        headline: 'Local news,\nwithout the noise.',
        body: 'Reporting from your street, not a distant feed.',
      },
      {
        headline: 'Report it.\nFix it together.',
        body: 'Potholes, lights and bins with real status updates.',
      },
      {
        headline: 'Every meeting,\nin plain language.',
        body: 'Council decisions explained without jargon.',
      },
      { headline: 'Know your\nneighbourhood.', body: 'Services, schools and green spaces nearby.' },
      {
        headline: 'Show up for\nthe things you love.',
        body: 'Volunteer shifts and community events.',
      },
      {
        headline: 'Accessible to\neveryone.',
        body: 'High contrast, large type and screen-reader support.',
      },
    ],
  },
];

type VariantSeed = {
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  style: TemplateStyle;
  tags: string[];
  platforms: ('ios' | 'android' | 'universal')[];
  deviceFamilies: ('phone' | 'tablet')[];
  baseSlug: string;
  accent: string;
  accent2: string;
  screens: [string, string][];
};

/**
 * Additional production sets. Each seed reuses one reviewed layout system but
 * supplies its own name, palette accents and screen copy, so the catalogue
 * reaches its Sprint 10 target without duplicating an identical document.
 */
const VARIANT_SEEDS: VariantSeed[] = [
  {
    slug: 'aurora',
    name: 'Aurora Finance',
    description: 'A luminous dark finance set for modern banking and investment apps.',
    category: 'finance',
    style: 'gradient',
    tags: ['finance', 'banking', 'aurora', 'gradient'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'ledger',
    accent: '#22D3EE',
    accent2: '#A78BFA',
    screens: [
      ['Every account,\none calm view.', 'Balances and budgets in a single glanceable overview.'],
      [
        'Spend with\nfull context.',
        'Categories and trends explain the month without spreadsheets.',
      ],
      ['Goals that\nstay realistic.', 'Flexible targets based on your actual income.'],
      ['Private by\ndefault.', 'Local-first protection with biometric unlock.'],
    ],
  },
  {
    slug: 'ember',
    name: 'Ember Fitness',
    description: 'A high-energy fitness set with warm gradients for training and recovery apps.',
    category: 'health',
    style: 'bold',
    tags: ['health', 'fitness', 'training', 'warm'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'pulse',
    accent: '#F97316',
    accent2: '#FACC15',
    screens: [
      ['Built for\nyour pace.', 'Workouts that flex around a busy week.'],
      ['Recover with\nintent.', 'Sleep and readiness guidance in one score.'],
      ['Strength in\nevery rep.', 'Progress charts that stay readable.'],
      ['Fuel the\nnext session.', 'Simple nutrition targets without guilt.'],
    ],
  },
  {
    slug: 'slate',
    name: 'Slate Planner',
    description: 'A quiet, minimal planning set for task managers and weekly reviews.',
    category: 'productivity',
    style: 'minimal',
    tags: ['productivity', 'planning', 'minimal', 'focus'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'flow',
    accent: '#64748B',
    accent2: '#0EA5E9',
    screens: [
      ['A plan you\ncan keep.', 'Fewer commitments, clearly ordered.'],
      ['Today,\nnot everything.', 'One list for now and a calm archive for later.'],
      ['Review the\nweek honestly.', 'Spot what moved and what got stuck.'],
      ['Space to\nthink.', 'Focus mode hides the noise you opted out of.'],
    ],
  },
  {
    slug: 'bloom',
    name: 'Bloom Journal',
    description: 'A warm journaling set for reflection, moods and gentle habit building.',
    category: 'lifestyle',
    style: 'light',
    tags: ['journal', 'wellbeing', 'light', 'habits'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'habit',
    accent: '#EC4899',
    accent2: '#F59E0B',
    screens: [
      ['Notice how\nthe day felt.', 'One prompt and a private moment to reflect.'],
      ['Small habits,\nreal momentum.', 'Streaks that forgive a missed day.'],
      ['Patterns,\nnot judgement.', 'See what actually helps over time.'],
      ['Your words\nstay yours.', 'Encrypted entries with no social feed.'],
    ],
  },
  {
    slug: 'canvas',
    name: 'Canvas Studio',
    description: 'An editorial creator set for portfolios, moodboards and visual journals.',
    category: 'creator',
    style: 'editorial',
    tags: ['creator', 'portfolio', 'editorial', 'visual'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'studio',
    accent: '#8B5CF6',
    accent2: '#F472B6',
    screens: [
      ['Make room\nfor the work.', 'A portfolio that feels like a gallery.'],
      ['Collect what\ninspires you.', 'Moodboards with crisp, original layouts.'],
      ['Share a\nsingle link.', 'Fast pages, sharp images, no clutter.'],
      ['Your craft,\nfront and centre.', 'Typography that lets the work speak.'],
    ],
  },
  {
    slug: 'compass',
    name: 'Compass Travel',
    description: 'An airy travel set for itineraries, city guides and trip planning.',
    category: 'travel',
    style: 'light',
    tags: ['travel', 'itinerary', 'guides', 'light'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'atlas',
    accent: '#0EA5E9',
    accent2: '#22C55E',
    screens: [
      ['Go further\nwith a plan.', 'Flights, stays and days in one timeline.'],
      ['Find the\nlocal route.', 'Curated walks from people who live there.'],
      ['Pack lighter,\nsee more.', 'Smart lists based on weather and length.'],
      ['Offline when\nit matters.', 'Maps and bookings ready without signal.'],
    ],
  },
  {
    slug: 'forge',
    name: 'Forge Commerce',
    description: 'A bold commerce set for storefronts, drops and product launches.',
    category: 'commerce',
    style: 'bold',
    tags: ['commerce', 'storefront', 'launch', 'bold'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'market',
    accent: '#EF4444',
    accent2: '#F59E0B',
    screens: [
      ['Launch with\nconfidence.', 'A storefront ready for the first drop.'],
      ['Every product,\nclear as day.', 'Rich pages with honest stock and shipping.'],
      ['Checkout in\nseconds.', 'Saved details and instant confirmation.'],
      ['Know what\nsells.', 'Simple insights for a small team.'],
    ],
  },
  {
    slug: 'signal',
    name: 'Signal Chat',
    description: 'A playful community set for group chat, clubs and creator spaces.',
    category: 'social',
    style: 'playful',
    tags: ['social', 'community', 'chat', 'playful'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'orbit',
    accent: '#06B6D4',
    accent2: '#A3E635',
    screens: [
      ['Conversations\nwith context.', 'Threads that keep the good parts together.'],
      ['Your people,\nyour rules.', 'Small groups with clear boundaries.'],
      ['Drop in,\ncatch up fast.', 'A digest of what you actually missed.'],
      ['Kind by\ndefault.', 'Moderation tools that protect the room.'],
    ],
  },
  {
    slug: 'scholar',
    name: 'Scholar Notes',
    description: 'A focused study set for notes, flashcards and exam preparation.',
    category: 'education',
    style: 'minimal',
    tags: ['education', 'notes', 'study', 'minimal'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'lesson',
    accent: '#4F46E5',
    accent2: '#14B8A6',
    screens: [
      ['Study with\na system.', 'Notes, cards and recall in one place.'],
      ['Remember\nwhat matters.', 'Spaced review that respects your time.'],
      ['Find the\ngap early.', 'Practice tests surface weak topics.'],
      ['Works offline\nat the library.', 'Everything syncs when you reconnect.'],
    ],
  },
  {
    slug: 'tide',
    name: 'Tide Sleep',
    description: 'A calm sleep and recovery set with deep gradients for wind-down routines.',
    category: 'health',
    style: 'dark',
    tags: ['sleep', 'recovery', 'calm', 'dark'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'pulse',
    accent: '#6366F1',
    accent2: '#22D3EE',
    screens: [
      ['Wind down,\nnot out.', 'A bedtime routine that actually ends.'],
      ['Track the\nquiet hours.', 'Sleep and recovery without a scoreboard.'],
      ['Wake with\na gentle cue.', 'Smarter alarms for a softer morning.'],
      ['Rest is\nproductive.', 'Weekly guidance that adjusts to you.'],
    ],
  },
  {
    slug: 'ledgerlite',
    name: 'Ledger Lite',
    description: 'A bright, simple finance set for personal budgeting and shared expenses.',
    category: 'finance',
    style: 'light',
    tags: ['finance', 'budget', 'simple', 'light'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'ledger',
    accent: '#14B8A6',
    accent2: '#F59E0B',
    screens: [
      ['A budget\nthat fits.', 'Start with what you already spend.'],
      ['Split without\nthe awkward.', 'Shared bills settled in one tap.'],
      ['See the\nwhole month.', 'One clear number, no spreadsheet.'],
      ['Save a little\nmore often.', 'Micro-goals that add up quietly.'],
    ],
  },
  {
    slug: 'pixel',
    name: 'Pixel Play',
    description: 'A bright, playful creator set for games, streams and fan communities.',
    category: 'creator',
    style: 'playful',
    tags: ['creator', 'gaming', 'stream', 'playful'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'orbit',
    accent: '#D946EF',
    accent2: '#FACC15',
    screens: [
      ['Play together,\nnot alone.', 'Find a crew for the next session.'],
      ['Your highlights,\nkept sharp.', 'Clips and moments that stay organised.'],
      ['Build the\nfan layer.', 'Community spaces owned by the creator.'],
      ['Go live in\ntwo taps.', 'Stream tools that stay out of the way.'],
    ],
  },
  {
    slug: 'atlasmaps',
    name: 'Atlas Maps',
    description: 'A practical map set for navigation, saved places and local discovery.',
    category: 'travel',
    style: 'minimal',
    tags: ['maps', 'navigation', 'travel', 'minimal'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'atlas',
    accent: '#16A34A',
    accent2: '#38BDF8',
    screens: [
      ['A map that\nstays clear.', 'Routes, places and labels without clutter.'],
      ['Save the\nspots you love.', 'Private lists for the next visit.'],
      ['Compare the\nroutes.', 'Time, tolls and distance side by side.'],
      ['Keep moving\noffline.', 'Downloads that respect storage limits.'],
    ],
  },
  {
    slug: 'mesa',
    name: 'Mesa Meals',
    description: 'A warm recipe and meal-planning set for home cooks and families.',
    category: 'lifestyle',
    style: 'editorial',
    tags: ['food', 'recipes', 'meal-plan', 'editorial'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'pocket',
    accent: '#D97706',
    accent2: '#DC2626',
    screens: [
      ['Dinner without\nthe scramble.', 'A week of meals planned in minutes.'],
      ['Cook from\nwhat you have.', 'Recipes matched to the pantry.'],
      ['One list,\nwhole shop.', 'Ingredients merged by aisle.'],
      ['Make it\nyour own.', 'Swap any meal and keep the plan.'],
    ],
  },
  {
    slug: 'orbit teams',
    name: 'Orbit Teams',
    description: 'A dark team workspace set for projects, docs and lightweight planning.',
    category: 'productivity',
    style: 'dark',
    tags: ['teams', 'projects', 'dark', 'workspace'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'flow',
    accent: '#7C3AED',
    accent2: '#06B6D4',
    screens: [
      ['Work in\nthe open.', 'Projects, docs and decisions together.'],
      ['A weekly\nrhythm.', 'Light planning without ceremony.'],
      ['Fewer status\nmeetings.', 'Updates that answer the obvious question.'],
      ['Async by\ndefault.', 'Context travels with the work.'],
    ],
  },
  {
    slug: 'pulserun',
    name: 'Pulse Run',
    description: 'An energetic running set with gradient pacing for training plans.',
    category: 'health',
    style: 'gradient',
    tags: ['running', 'training', 'gradient', 'fitness'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'pulse',
    accent: '#10B981',
    accent2: '#F97316',
    screens: [
      ['Run your\nown race.', 'A plan that starts where you are.'],
      ['Pace,\nnot pressure.', 'Live guidance without shouting.'],
      ['See the\nprogress.', 'Weekly distance and effort in context.'],
      ['Recover\nproperly.', 'Rest days built into the schedule.'],
    ],
  },
  {
    slug: 'beacon',
    name: 'Beacon News',
    description: 'An accessible civic news set for local reporting and public information.',
    category: 'social',
    style: 'editorial',
    tags: ['news', 'local', 'accessibility', 'editorial'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'civic',
    accent: '#B91C1C',
    accent2: '#1D4ED8',
    screens: [
      ['Local news,\nreal context.', 'Reporting from the street, not a feed.'],
      ['Follow the\ndecision.', 'Council votes explained in plain language.'],
      ['Know what\nchanges.', 'Service updates that affect your day.'],
      ['Readable for\neveryone.', 'High contrast and honest type sizes.'],
    ],
  },
  {
    slug: 'vault',
    name: 'Vault Passwords',
    description: 'A dark security set for password managers, keys and private notes.',
    category: 'utilities',
    style: 'dark',
    tags: ['security', 'passwords', 'privacy', 'dark'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'nest',
    accent: '#0F766E',
    accent2: '#A3E635',
    screens: [
      ['One vault,\nzero chaos.', 'Passwords arranged by what they protect.'],
      ['Fill faster,\nstay safe.', 'Autofill that never guesses.'],
      ['Share without\nexposing.', 'Time-limited access to a single item.'],
      ['Audit your\nown accounts.', 'See weak and repeated secrets.'],
    ],
  },
  {
    slug: 'sprout',
    name: 'Sprout Garden',
    description: 'A light, practical garden set for plant care and seasonal planning.',
    category: 'lifestyle',
    style: 'light',
    tags: ['garden', 'plants', 'seasonal', 'light'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'habit',
    accent: '#65A30D',
    accent2: '#F59E0B',
    screens: [
      ['Grow with\na little help.', 'Care reminders for every plant.'],
      ['Know your\nseason.', 'Sowing and pruning at the right time.'],
      ['Spot trouble\nearly.', 'Photos and notes beside each plant.'],
      ['A garden\nthat fits.', 'Plans for a balcony or a backyard.'],
    ],
  },
  {
    slug: 'circuit',
    name: 'Circuit Dev',
    description: 'A dark developer utilities set for snippets, incidents and deployments.',
    category: 'utilities',
    style: 'dark',
    tags: ['developer', 'snippets', 'incidents', 'dark'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'tempo',
    accent: '#0891B2',
    accent2: '#8B5CF6',
    screens: [
      ['Ship without\nthe scramble.', 'A calm view of deploys and incidents.'],
      ['Keep the\ncontext.', 'Snippets, logs and decisions in one place.'],
      ['Catch it\nearly.', 'Alerts that say what changed.'],
      ['On-call,\nnot on edge.', 'Runbooks linked to the exact service.'],
    ],
  },
  {
    slug: 'muse',
    name: 'Muse Music',
    description: 'A gradient music set for playlists, discovery and artist tools.',
    category: 'creator',
    style: 'gradient',
    tags: ['music', 'playlists', 'creator', 'gradient'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'studio',
    accent: '#DB2777',
    accent2: '#7C3AED',
    screens: [
      ['Sound with\nroom to breathe.', 'A player that keeps artwork first.'],
      ['Find the\nnext favourite.', 'Recommendations with a reason.'],
      ['Build a set\nthat flows.', 'Ordered playlists with quiet transitions.'],
      ['Release it\nyour way.', 'Artist pages and direct links.'],
    ],
  },
  {
    slug: 'frame',
    name: 'Frame Gallery',
    description: 'A minimal gallery set for photographers and visual archives.',
    category: 'creator',
    style: 'minimal',
    tags: ['photography', 'gallery', 'archive', 'minimal'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'studio',
    accent: '#334155',
    accent2: '#F59E0B',
    screens: [
      ['Let the work\ntake the frame.', 'A gallery built around the image.'],
      ['Find any\nshot fast.', 'Search by place, date and camera.'],
      ['Curate a\nquiet series.', 'Albums without a social feed.'],
      ['Deliver to\nclients.', 'Private links with clear permissions.'],
    ],
  },
  {
    slug: 'bazaar',
    name: 'Market Bazaar',
    description: 'A playful marketplace set for independent sellers and local goods.',
    category: 'commerce',
    style: 'playful',
    tags: ['marketplace', 'sellers', 'local', 'playful'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'cart',
    accent: '#EA580C',
    accent2: '#22C55E',
    screens: [
      ['Shop small,\nfind plenty.', 'Independent sellers in one market.'],
      ['Every stall\nhas a story.', 'Meet the maker behind the product.'],
      ['Basket that\nmakes sense.', 'Grouped by seller, shipped together.'],
      ['Pay without\nthe runaround.', 'One checkout across the market.'],
    ],
  },
  {
    slug: 'learnpath',
    name: 'Learn Path',
    description: 'A bold learning set for courses, skills and guided practice.',
    category: 'education',
    style: 'bold',
    tags: ['learning', 'courses', 'skills', 'bold'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'lesson',
    accent: '#2563EB',
    accent2: '#F59E0B',
    screens: [
      ['Learn the\nnext thing.', 'Short paths with a visible finish.'],
      ['Practice,\nnot scroll.', 'Exercises that check understanding.'],
      ['Keep the\nstreak honest.', 'Progress based on completed work.'],
      ['Ask for\nhelp early.', 'A tutor or community at the right moment.'],
    ],
  },
  {
    slug: 'coast',
    name: 'Coast Stays',
    description: 'An editorial travel set for coastal stays, bookings and local guides.',
    category: 'travel',
    style: 'editorial',
    tags: ['stays', 'coast', 'booking', 'editorial'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'atlas',
    accent: '#0891B2',
    accent2: '#F59E0B',
    screens: [
      ['Stay where\nthe view is.', 'Coastal places with real photography.'],
      ['Book with\nno surprises.', 'Clear prices, dates and cancellation.'],
      ['Ask a\nlocal.', 'Host tips for the quiet parts of town.'],
      ['Plan around\nthe tide.', 'Weather and daylight in the itinerary.'],
    ],
  },
  {
    slug: 'loop',
    name: 'Loop Habits',
    description: 'A light habit set for routines, reminders and weekly reflection.',
    category: 'productivity',
    style: 'light',
    tags: ['habits', 'routines', 'reminders', 'light'],
    platforms: ['universal'],
    deviceFamilies: ['phone'],
    baseSlug: 'habit',
    accent: '#059669',
    accent2: '#0284C7',
    screens: [
      ['Build a loop\nworth keeping.', 'Habits tied to a real daily cue.'],
      ['Miss a day,\nnot the point.', 'Flexible streaks that recover.'],
      ['See the\npattern.', 'A weekly view without judgement.'],
      ['Remind me\nat the right time.', 'Quiet cues that respect focus.'],
    ],
  },
  {
    slug: 'createflow',
    name: 'Create Flow',
    description: 'A dark creator workflow set for drafts, publishing and feedback.',
    category: 'creator',
    style: 'dark',
    tags: ['creator', 'workflow', 'drafts', 'dark'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'tempo',
    accent: '#C026D3',
    accent2: '#0EA5E9',
    screens: [
      ['From draft\nto done.', 'A pipeline that keeps the thread.'],
      ['Collect feedback\nwithout chaos.', 'One place for notes and versions.'],
      ['Publish on\nyour schedule.', 'Queue ideas instead of rushing them.'],
      ['Keep the\narchive alive.', 'Every version stays findable.'],
    ],
  },
  {
    slug: 'nova',
    name: 'Nova Weather',
    description: 'A gradient weather utilities set for forecasts and daily planning.',
    category: 'utilities',
    style: 'gradient',
    tags: ['weather', 'forecast', 'utilities', 'gradient'],
    platforms: ['universal'],
    deviceFamilies: ['phone', 'tablet'],
    baseSlug: 'nest',
    accent: '#3B82F6',
    accent2: '#FACC15',
    screens: [
      ['The day,\nat a glance.', 'Weather that answers what to wear.'],
      ['Rain where\nit matters.', 'Minute-level alerts for your route.'],
      ['Plan around\nthe wind.', 'Hourly detail without the noise.'],
      ['Works in\nthe wild.', 'Offline forecasts for the last trip.'],
    ],
  },
];

function buildVariantDefinitions(): DefinitionInput[] {
  const bySlug = new Map(DEFINITIONS.map((definition) => [definition.slug, definition]));
  return VARIANT_SEEDS.map((seed) => {
    const base = bySlug.get(seed.baseSlug);
    if (!base) throw new Error(`Unknown template variant base: ${seed.baseSlug}`);
    return {
      id: `tpl_builtin_${seed.slug.replace(/\s+/g, '-')}`,
      slug: seed.slug.replace(/\s+/g, '-'),
      name: seed.name,
      description: seed.description,
      category: seed.category,
      style: seed.style,
      tags: seed.tags,
      platforms: seed.platforms,
      deviceFamilies: seed.deviceFamilies,
      palette: { ...base.palette, accent: seed.accent, accent2: seed.accent2 },
      screens: seed.screens.map(([headline, body]) => ({ headline, body })),
    };
  });
}

const VARIANT_DEFINITIONS = buildVariantDefinitions();

export const BUILTIN_TEMPLATES: readonly BuiltinTemplateDefinition[] = [
  ...DEFINITIONS,
  ...VARIANT_DEFINITIONS,
].map((definition) => ({
  ...definition,
  version: 1,
  status: 'published',
  license: 'original',
  document: buildDocument(definition),
}));

const BY_ID = new Map(BUILTIN_TEMPLATES.map((template) => [template.id, template]));

export function getBuiltinTemplate(id: string): BuiltinTemplateDefinition | undefined {
  return BY_ID.get(id);
}

export function listBuiltinTemplates(): readonly BuiltinTemplateDefinition[] {
  return BUILTIN_TEMPLATES;
}

export function relatedBuiltinTemplates(
  template: BuiltinTemplateDefinition,
  limit = 3,
): BuiltinTemplateDefinition[] {
  return BUILTIN_TEMPLATES.filter((candidate) => candidate.id !== template.id)
    .map((candidate) => ({
      candidate,
      score:
        (candidate.category === template.category ? 2 : 0) +
        candidate.tags.filter((tag) => template.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Deterministic synthetic app capture used by gallery previews and by
 * `createTemplateCapture` on instantiation. It looks like a real product UI
 * without bundling any third-party screenshot.
 */
export function templateCaptureSvg(
  template: Pick<BuiltinTemplateDefinition, 'slug' | 'palette' | 'name'>,
  screenIndex: number,
): string {
  const { palette } = template;
  const seed = hashString(`${template.slug}:${screenIndex}`);
  const width = 1179;
  const height = 2556;
  const bars = [0.42, 0.66, 0.54, 0.82, 0.6, 0.74, 0.48];
  const barWidth = 96;
  const barGap = 34;
  const chartX = 120;
  const chartY = 1560;
  const maxBar = 460;
  const cards = [0, 1, 2].map((card) => {
    const cardY = 760 + card * 220;
    return `<rect x="96" y="${cardY}" width="987" height="180" rx="36" fill="${palette.surface}" opacity="0.9"/>
    <circle cx="${170 + ((seed + card * 17) % 40)}" cy="${cardY + 90}" r="42" fill="${palette.accent}" opacity="0.9"/>
    <rect x="240" y="${cardY + 52}" width="${360 + ((seed + card * 31) % 220)}" height="26" rx="13" fill="${palette.text}" opacity="0.82"/>
    <rect x="240" y="${cardY + 100}" width="${250 + ((seed + card * 13) % 180)}" height="18" rx="9" fill="${palette.muted}" opacity="0.62"/>
    <rect x="900" y="${cardY + 66}" width="120" height="48" rx="24" fill="${palette.accent2}" opacity="0.8"/>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="${palette.backgroundFrom}"/>
      <stop offset="0.55" stop-color="${palette.backgroundVia}"/>
      <stop offset="1" stop-color="${palette.backgroundTo}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.75" cy="0.12" r="0.6">
      <stop offset="0" stop-color="${palette.accent}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${palette.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  <rect x="60" y="90" width="${width - 120}" height="120" rx="60" fill="${palette.surface}" opacity="0.55"/>
  <circle cx="150" cy="150" r="26" fill="${palette.accent}"/>
  <rect x="206" y="132" width="330" height="34" rx="17" fill="${palette.text}" opacity="0.9"/>
  <rect x="${width - 300}" y="132" width="150" height="34" rx="17" fill="${palette.accent2}" opacity="0.7"/>
  <text x="96" y="400" font-family="Inter, sans-serif" font-size="92" font-weight="700" fill="${palette.text}">${escapeXml(
    template.name,
  )}</text>
  <text x="96" y="486" font-family="Inter, sans-serif" font-size="42" font-weight="400" fill="${palette.muted}">Screen ${
    screenIndex + 1
  }</text>
  ${cards.join('\n')}
  <rect x="96" y="1450" width="987" height="620" rx="48" fill="${palette.surface}" opacity="0.72"/>
  <text x="140" y="1530" font-family="Inter, sans-serif" font-size="32" font-weight="600" fill="${palette.muted}">WEEKLY OVERVIEW</text>
  ${bars
    .map(
      (value, index) =>
        `<rect x="${chartX + index * (barWidth + barGap)}" y="${
          chartY + maxBar - Math.round(value * maxBar)
        }" width="${barWidth}" height="${Math.round(value * maxBar)}" rx="28" fill="${
          index % 2 === 0 ? palette.accent : palette.accent2
        }" opacity="0.9"/>`,
    )
    .join('\n')}
  <rect x="96" y="2200" width="987" height="180" rx="44" fill="${palette.accent}" opacity="0.18"/>
  <rect x="150" y="2250" width="720" height="30" rx="15" fill="${palette.text}" opacity="0.75"/>
  <rect x="150" y="2304" width="500" height="22" rx="11" fill="${palette.muted}" opacity="0.55"/>
  <circle cx="1000" cy="2290" r="48" fill="${palette.accent}"/>
  <rect x="96" y="2440" width="987" height="76" rx="38" fill="${palette.surface}" opacity="0.85"/>
  <circle cx="250" cy="2478" r="18" fill="${palette.accent}"/>
  <circle cx="520" cy="2478" r="18" fill="${palette.muted}" opacity="0.5"/>
  <circle cx="790" cy="2478" r="18" fill="${palette.muted}" opacity="0.5"/>
  <circle cx="1040" cy="2478" r="18" fill="${palette.muted}" opacity="0.5"/>
</svg>`;
}

/** Data URLs for renderer previews, keyed by the document's placeholder asset IDs. */
export function templatePreviewAssetUrls(
  template: BuiltinTemplateDefinition,
): Record<string, string> {
  const urls: Record<string, string> = {};
  template.screens.forEach((_screen, index) => {
    const svg = templateCaptureSvg(template, index);
    urls[templateCaptureAssetId(template.slug, index)] =
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  return urls;
}

/** Collects hand-authored layer IDs so template validation can catch duplicates. */
export function collectTemplateLayerIds(document: DesignDocument): string[] {
  const ids: string[] = [];
  const walk = (layers: Layer[]) => {
    for (const layer of layers) {
      ids.push(layer.id);
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(document.sharedLayers);
  document.artboards.forEach((artboard) => walk(artboard.layers));
  return ids;
}
