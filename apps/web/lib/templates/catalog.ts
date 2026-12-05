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

export const BUILTIN_TEMPLATES: readonly BuiltinTemplateDefinition[] = DEFINITIONS.map(
  (definition) => ({
    ...definition,
    version: 1,
    status: 'published',
    license: 'original',
    document: buildDocument(definition),
  }),
);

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
