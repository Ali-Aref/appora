import type { HeadlineCandidate, HeadlineRequest } from './schemas';

const toneOpeners: Record<HeadlineRequest['tone'], string[]> = {
  confident: ['Finally,', 'Meet', 'The smarter way to', 'Do more with', 'Take control of'],
  friendly: ['Say hello to', 'A simpler way to', 'Made for', 'Everyday', 'Your new'],
  premium: ['Elevated', 'Effortless', 'Quietly powerful', 'Refined', 'Designed for'],
  playful: ['Big fun with', 'Less busywork, more', 'The fun way to', 'Snap into', 'Hello,'],
  practical: ['All your', 'One place for', 'Faster', 'Simple', 'Built for'],
  calm: ['A calmer way to', 'Less noise, more', 'Gentle', 'Peaceful', 'Unhurried'],
};

const categoryNouns: Record<string, string> = {
  finance: 'money',
  productivity: 'focus',
  health: 'wellbeing',
  social: 'connection',
  travel: 'exploration',
  education: 'learning',
  commerce: 'shopping',
  utilities: 'everyday tasks',
  creator: 'creation',
  lifestyle: 'daily life',
};

function cleanFeature(feature: string): string {
  return feature
    .replace(/^[-*\s]+/, '')
    .replace(/[.!]+$/, '')
    .trim()
    .replace(/^([a-z])/, (letter) => letter.toUpperCase());
}

function shortFeature(feature: string): string {
  const cleaned = cleanFeature(feature);
  const firstClause = cleaned.split(/[,;:–—]|\s(?:and|with|for|that|so)\s/i)[0] ?? cleaned;
  return firstClause.split(/\s+/).slice(0, 5).join(' ');
}

export function suggestHeadlines(input: HeadlineRequest): HeadlineCandidate[] {
  const openers = toneOpeners[input.tone];
  const features = input.features.map(shortFeature).filter(Boolean);
  const noun = categoryNouns[input.category?.toLowerCase() ?? ''] ?? 'work';
  const candidates: HeadlineCandidate[] = [];
  const seen = new Set<string>();
  const push = (text: string, rationale: string, confidence: number) => {
    const normalized = text.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!normalized || seen.has(normalized.toLowerCase())) return;
    seen.add(normalized.toLowerCase());
    candidates.push({
      id: `headline_${candidates.length + 1}`,
      text: normalized,
      rationale,
      confidence: Math.max(0, Math.min(1, confidence)),
    });
  };

  for (const feature of features) {
    push(
      `${openers[0]} ${feature.toLowerCase()}`,
      `Leads with the concrete benefit "${feature}".`,
      0.86,
    );
    push(
      `${feature}, without the busywork`,
      'Contrasts the benefit with the friction it removes.',
      0.81,
    );
    push(
      `${noun[0]?.toUpperCase()}${noun.slice(1)} that feels ${input.tone}`,
      'Uses the requested tone and category.',
      0.7,
    );
    push(
      `${feature}: ${input.appName}`,
      'Pairs the feature with the product name for recall.',
      0.74,
    );
    if (candidates.length >= input.count) break;
  }

  const fallback = [
    `${openers[1] ?? 'Meet'} ${input.appName}`,
    `${openers[2] ?? 'A better way'} ${noun}`,
    `${input.appName}, built for ${features[0]?.toLowerCase() ?? noun}`,
    `${openers[3] ?? 'Do more'} with ${features[0]?.toLowerCase() ?? noun}`,
  ];
  for (const text of fallback) {
    if (candidates.length >= input.count) break;
    push(
      text,
      'Fallback option using the app name and category. Keep it if it matches real behaviour.',
      0.62,
    );
  }

  return candidates.slice(0, input.count);
}
