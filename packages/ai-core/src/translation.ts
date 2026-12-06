import type {
  GlossaryEntry,
  TranslationCandidate,
  TranslationRequest,
  TranslationStringInput,
} from './schemas';

type Dictionary = Record<string, string>;

const phraseBooks: Record<string, Dictionary> = {
  de: {
    'track every expense': 'Alle Ausgaben im Blick',
    'track your spending': 'Behalte deine Ausgaben im Blick',
    'banking without the noise': 'Banking ohne Ablenkung',
    'see where your money goes': 'Sieh, wohin dein Geld fließt',
    'save smarter': 'Cleverer sparen',
    'your money, clearly': 'Dein Geld, klar organisiert',
    'plan ahead': 'Vorausschauend planen',
    'stay in control': 'Behalte die Kontrolle',
    'built for focus': 'Für Fokus gemacht',
    'one place for everything': 'Alles an einem Ort',
    'get started': 'Loslegen',
    welcome: 'Willkommen',
  },
  fr: {
    'track every expense': 'Suivez chaque dépense',
    'track your spending': 'Suivez vos dépenses',
    'banking without the noise': 'La banque sans le bruit',
    'see where your money goes': 'Voyez où va votre argent',
    'save smarter': 'Épargnez plus intelligemment',
    'your money, clearly': 'Votre argent, en clair',
    'plan ahead': 'Anticipez',
    'stay in control': 'Gardez le contrôle',
    'built for focus': 'Conçu pour la concentration',
    'one place for everything': 'Tout au même endroit',
    'get started': 'Commencer',
    welcome: 'Bienvenue',
  },
  es: {
    'track every expense': 'Controla cada gasto',
    'track your spending': 'Controla tus gastos',
    'banking without the noise': 'Banca sin ruido',
    'see where your money goes': 'Mira a dónde va tu dinero',
    'save smarter': 'Ahorra con inteligencia',
    'your money, clearly': 'Tu dinero, claro',
    'plan ahead': 'Planifica con antelación',
    'stay in control': 'Mantén el control',
    'built for focus': 'Hecho para concentrarte',
    'one place for everything': 'Todo en un solo lugar',
    'get started': 'Empezar',
    welcome: 'Bienvenido',
  },
  fa: {
    'track every expense': 'همه هزینه‌ها را پیگیری کنید',
    'track your spending': 'هزینه‌هایت را پیگیری کن',
    'banking without the noise': 'بانکداری بدون شلوغی',
    'see where your money goes': 'ببین پولت کجا می‌رود',
    'save smarter': 'هوشمندانه‌تر پس‌انداز کن',
    'your money, clearly': 'پول تو، شفاف',
    'plan ahead': 'از قبل برنامه‌ریزی کن',
    'stay in control': 'کنترل را در دست بگیر',
    'built for focus': 'برای تمرکز ساخته شده',
    'one place for everything': 'همه چیز در یک جا',
    'get started': 'شروع کنید',
    welcome: 'خوش آمدید',
  },
  ar: {
    'track every expense': 'تابع كل مصروف',
    'track your spending': 'تابع إنفاقك',
    'banking without the noise': 'مصرفية بلا ضوضاء',
    'see where your money goes': 'اعرف أين يذهب مالك',
    'save smarter': 'ادّخر بذكاء',
    'your money, clearly': 'مالك بوضوح',
    'plan ahead': 'خطط مسبقًا',
    'stay in control': 'ابقَ مسيطرًا',
    'built for focus': 'مصمم للتركيز',
    'one place for everything': 'كل شيء في مكان واحد',
    'get started': 'ابدأ',
    welcome: 'مرحبًا',
  },
};

const wordBooks: Record<string, Dictionary> = {
  de: {
    the: 'die',
    your: 'dein',
    you: 'du',
    money: 'Geld',
    expense: 'Ausgabe',
    expenses: 'Ausgaben',
    spending: 'Ausgaben',
    bank: 'Bank',
    banking: 'Banking',
    save: 'sparen',
    plan: 'planen',
    control: 'Kontrolle',
    focus: 'Fokus',
    app: 'App',
    and: 'und',
    with: 'mit',
    for: 'für',
    everything: 'alles',
    today: 'heute',
    welcome: 'willkommen',
    start: 'starten',
  },
  fr: {
    the: 'le',
    your: 'votre',
    you: 'vous',
    money: 'argent',
    expense: 'dépense',
    expenses: 'dépenses',
    spending: 'dépenses',
    bank: 'banque',
    banking: 'banque',
    save: 'épargner',
    plan: 'planifier',
    control: 'contrôle',
    focus: 'concentration',
    app: 'application',
    and: 'et',
    with: 'avec',
    for: 'pour',
    everything: 'tout',
    today: "aujourd'hui",
    welcome: 'bienvenue',
    start: 'commencer',
  },
  es: {
    the: 'el',
    your: 'tu',
    you: 'tú',
    money: 'dinero',
    expense: 'gasto',
    expenses: 'gastos',
    spending: 'gastos',
    bank: 'banco',
    banking: 'banca',
    save: 'ahorrar',
    plan: 'planificar',
    control: 'control',
    focus: 'concentración',
    app: 'aplicación',
    and: 'y',
    with: 'con',
    for: 'para',
    everything: 'todo',
    today: 'hoy',
    welcome: 'bienvenido',
    start: 'empezar',
  },
  fa: {
    the: '',
    your: 'تو',
    you: 'شما',
    money: 'پول',
    expense: 'هزینه',
    expenses: 'هزینه‌ها',
    spending: 'هزینه',
    bank: 'بانک',
    banking: 'بانکداری',
    save: 'پس‌انداز',
    plan: 'برنامه',
    control: 'کنترل',
    focus: 'تمرکز',
    app: 'اپلیکیشن',
    and: 'و',
    with: 'با',
    for: 'برای',
    everything: 'همه چیز',
    today: 'امروز',
    welcome: 'خوش آمدید',
    start: 'شروع',
  },
  ar: {
    the: '',
    your: 'الخاص بك',
    you: 'أنت',
    money: 'المال',
    expense: 'المصروف',
    expenses: 'المصروفات',
    spending: 'الإنفاق',
    bank: 'البنك',
    banking: 'المصرفية',
    save: 'ادخار',
    plan: 'خطة',
    control: 'التحكم',
    focus: 'التركيز',
    app: 'التطبيق',
    and: 'و',
    with: 'مع',
    for: 'لـ',
    everything: 'كل شيء',
    today: 'اليوم',
    welcome: 'مرحبًا',
    start: 'ابدأ',
  },
};

const languageNames: Record<string, string> = {
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  fa: 'Persian',
  ar: 'Arabic',
  pt: 'Portuguese',
  it: 'Italian',
  nl: 'Dutch',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
};

export function languageOf(locale: string): string {
  return locale.split('-')[0]?.toLowerCase() ?? locale.toLowerCase();
}

export function localeDirection(locale: string): 'ltr' | 'rtl' {
  return ['ar', 'fa', 'he', 'ps', 'ur', 'yi', 'dv', 'ku'].includes(languageOf(locale))
    ? 'rtl'
    : 'ltr';
}

function applyGlossary(
  text: string,
  targetLocale: string,
  glossary: readonly GlossaryEntry[],
): string {
  let next = text;
  for (const entry of glossary) {
    const translated =
      entry.translations[targetLocale] ?? entry.translations[languageOf(targetLocale)];
    if (!translated) continue;
    next = next.replace(new RegExp(escapeRegExp(entry.term), 'gi'), translated);
  }
  return next;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function preserveCase(source: string, translated: string): string {
  if (!source || !translated) return translated;
  if (source === source.toUpperCase()) return translated.toUpperCase();
  if (source[0] === source[0]?.toUpperCase()) {
    return `${translated[0]?.toUpperCase() ?? ''}${translated.slice(1)}`;
  }
  return translated;
}

export function translateText(
  source: string,
  targetLocale: string,
  glossary: readonly GlossaryEntry[] = [],
): { text: string; confidence: number } {
  const language = languageOf(targetLocale);
  const phraseBook = phraseBooks[language] ?? {};
  const wordBook = wordBooks[language] ?? {};
  const normalized = source.trim();
  if (!normalized) return { text: source, confidence: 1 };

  const exact = phraseBook[normalized.toLowerCase().replace(/[.!?]+$/, '')];
  if (exact) {
    const punctuation = normalized.match(/[.!?]+$/)?.[0] ?? '';
    return {
      text: `${applyGlossary(exact, targetLocale, glossary)}${punctuation}`,
      confidence: 0.94,
    };
  }

  const protectedText = applyGlossary(source, targetLocale, glossary);
  if (protectedText !== source) {
    return { text: protectedText, confidence: 0.9 };
  }

  if (!phraseBooks[language] && !wordBooks[language]) {
    // Unknown locale: keep source text, mark low confidence for human review.
    return { text: source, confidence: 0.2 };
  }

  let replaced = 0;
  let total = 0;
  const translated = protectedText.replace(/[\p{L}\p{N}']+/gu, (word) => {
    total += 1;
    const hit = wordBook[word.toLowerCase()];
    if (!hit) return word;
    replaced += 1;
    return preserveCase(word, hit);
  });
  const confidence = total === 0 ? 0.4 : Math.max(0.25, Math.min(0.85, replaced / total));
  return {
    text:
      translated === source ? `${source} · ${languageNames[language] ?? targetLocale}` : translated,
    confidence,
  };
}

export function translateStrings(input: TranslationRequest): TranslationCandidate[] {
  return input.strings.map((entry: TranslationStringInput) => {
    if (input.preserveReviewed && entry.status === 'reviewed') {
      return {
        key: entry.key,
        text: entry.text,
        status: 'reviewed' as const,
        confidence: 1,
        preserved: true,
      };
    }
    const translated = translateText(entry.text, input.targetLocale, input.glossary);
    return {
      key: entry.key,
      text: translated.text,
      status: 'draft' as const,
      confidence: translated.confidence,
      preserved: false,
    };
  });
}
