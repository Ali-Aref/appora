import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  derivePalette,
  detectSensitiveInformation,
  generateDecorativeBackground,
  localAiProvider,
  proposeTemplateAlternative,
  suggestHeadlines,
  translateStrings,
  type PaletteColor,
} from '../src';
import { createEmptyDocument, makeText, SCHEMA_VERSION } from '@appora/design-document';

const colors: PaletteColor[] = [
  { hex: '#0B1020', weight: 0.5 },
  { hex: '#6366F1', weight: 0.3 },
  { hex: '#22D3EE', weight: 0.2 },
];

describe('AI core helpers', () => {
  it('derives an accessible palette with five roles', () => {
    const palette = derivePalette(colors);
    expect(palette.background).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.text).toMatch(/^#[0-9A-F]{6}$/);
    expect(contrastRatio(palette.text, palette.background)).toBeGreaterThan(4.5);
  });

  it('suggests concise, distinct headlines without inventing features', () => {
    const suggestions = suggestHeadlines({
      workspaceId: 'ws_test',
      appName: 'Ledger',
      category: 'finance',
      tone: 'confident',
      features: ['Track every expense', 'Save smarter'],
      count: 5,
      locale: 'en-US',
    });
    expect(suggestions).toHaveLength(5);
    expect(new Set(suggestions.map((entry) => entry.text)).size).toBe(5);
    for (const suggestion of suggestions) {
      expect(suggestion.text.length).toBeLessThanOrEqual(140);
      expect(suggestion.text).not.toMatch(/#1|rating|million users/i);
    }
  });

  it('preserves reviewed translations and stable keys', () => {
    const translations = translateStrings({
      workspaceId: 'ws_test',
      sourceLocale: 'en-US',
      targetLocale: 'de-DE',
      strings: [
        { key: 'dashboard.title', text: 'Track every expense', status: 'missing' },
        { key: 'dashboard.reviewed', text: 'Welcome', status: 'reviewed' },
      ],
      glossary: [],
      preserveReviewed: true,
    });
    expect(translations[0]).toMatchObject({ key: 'dashboard.title', status: 'draft' });
    expect(translations[0]?.text).toContain('Ausgaben');
    expect(translations[1]).toMatchObject({ preserved: true, status: 'reviewed', text: 'Welcome' });
  });

  it('detects advisory sensitive values without echoing the full secret', () => {
    const findings = detectSensitiveInformation(
      'Contact ali@example.com or use sk-1234567890abcdefghijkl and card 4242 4242 4242 4242.',
    );
    expect(findings.some((finding) => finding.kind === 'email')).toBe(true);
    expect(findings.some((finding) => finding.kind === 'secret')).toBe(true);
    expect(findings.some((finding) => finding.kind === 'card')).toBe(true);
    for (const finding of findings) {
      expect(finding.preview).not.toContain('@example.com');
      expect(finding.preview).not.toContain('4242 4242 4242 4242');
    }
  });

  it('reuses real captures in template alternatives and labels provenance', () => {
    const document = createEmptyDocument('Ledger');
    document.tokens.colors = { accent: '#6366F1', background: '#0B1020' };
    document.artboards[0]!.layers.push(
      makeText('headline', 'Headline', { text: 'Track every expense', width: 800 }),
      {
        id: 'device',
        name: 'Phone',
        type: 'device',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        transform: { x: 100, y: 900, rotation: 0, scaleX: 1, scaleY: 1 },
        deviceId: 'phone-pro-67',
        deviceVersion: 1,
        captureAssetId: 'capture_dashboard',
        width: 700,
        orientation: 'portrait',
        fit: 'cover',
        showShadow: true,
        redactions: [],
      },
    );
    document.captureSlots.push({
      id: 'slot',
      artboardId: document.artboards[0]!.id,
      name: 'Dashboard',
      assetIds: ['capture_dashboard'],
      platform: 'universal',
    });
    const proposal = proposeTemplateAlternative(document, {
      workspaceId: 'ws_test',
      documentId: document.id,
      artboardId: document.artboards[0]!.id,
      style: 'bold',
      headline: 'Your money, clearly',
    });
    expect(proposal.document.schemaVersion).toBe(SCHEMA_VERSION);
    expect(proposal.document.artboards).toHaveLength(2);
    const alternative = proposal.document.artboards[1]!;
    expect(alternative.background.type).toBe('mesh-gradient');
    expect(alternative.backgroundProvenance?.source).toBe('ai');
    const device = alternative.layers.find((layer) => layer.type === 'device');
    expect(device).toMatchObject({ captureAssetId: 'capture_dashboard' });
    expect(proposal.document.captureSlots.some((slot) => slot.artboardId === alternative.id)).toBe(
      true,
    );
    // Applying the proposal must not share layer IDs with the original artboard.
    const originalIds = new Set(document.artboards[0]!.layers.map((layer) => layer.id));
    expect(alternative.layers.every((layer) => !originalIds.has(layer.id))).toBe(true);
  });

  it('generates deterministic decorative backgrounds', () => {
    const first = generateDecorativeBackground({
      workspaceId: 'ws_test',
      style: 'mesh',
      colors,
      seed: 42,
    });
    const second = generateDecorativeBackground({
      workspaceId: 'ws_test',
      style: 'mesh',
      colors,
      seed: 42,
    });
    expect(first).toEqual(second);
    expect(first.type).toBe('mesh-gradient');
  });

  it('runs through the provider adapter interface', async () => {
    const result = await localAiProvider.run({
      feature: 'palette',
      input: { workspaceId: 'ws_test', colors, category: 'finance' },
    });
    expect(result.provider).toBe('appora-local');
    expect(result.result.feature).toBe('palette');
  });
});
