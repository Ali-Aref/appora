#!/usr/bin/env tsx
/**
 * Generates deterministic, synthetic app captures and decorative imagery for
 * renderer fixtures. No customer data or third-party imagery is used.
 *
 * Output: packages/test-fixtures/assets/*.png (committed golden inputs).
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'assets');

type CapturePalette = {
  background: [string, string];
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
};

const palettes: Record<'baseline' | 'alt', CapturePalette> = {
  baseline: {
    background: ['#0B1220', '#111C33'],
    surface: '#F8FAFC',
    ink: '#0F172A',
    muted: '#CBD5E1',
    accent: '#6366F1',
    accentSoft: '#E0E7FF',
  },
  alt: {
    background: ['#F8FAFC', '#EEF2FF'],
    surface: '#FFFFFF',
    ink: '#111827',
    muted: '#D1D5DB',
    accent: '#0EA5E9',
    accentSoft: '#E0F2FE',
  },
};

function rounded(x: number, y: number, w: number, h: number, r: number, fill: string, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra} />`;
}

function barChart(x: number, y: number, w: number, h: number, accent: string, muted: string) {
  const heights = [0.35, 0.55, 0.42, 0.78, 0.62, 0.9, 0.7];
  const gap = w / heights.length;
  return heights
    .map((value, index) => {
      const barH = h * value;
      const barW = gap * 0.48;
      const bx = x + gap * index + (gap - barW) / 2;
      const fill = index === heights.length - 2 ? accent : muted;
      return rounded(bx, y + h - barH, barW, barH, barW / 2, fill);
    })
    .join('');
}

function appCaptureSvg(width: number, height: number, palette: CapturePalette, variant: 'dashboard' | 'activity') {
  const pad = Math.round(width * 0.055);
  const headerTop = Math.round(height * 0.052);
  const cardW = width - pad * 2;
  const cardRadius = Math.round(width * 0.038);
  const titleY = headerTop + Math.round(width * 0.12);
  const accent = palette.accent;
  const muted = palette.muted;

  const statusBar = `
    <text x="${pad}" y="${headerTop + 14}" fill="${palette.ink}" font-family="Arial" font-size="${Math.round(width * 0.026)}" font-weight="700" opacity="0.72">9:41</text>
    <rect x="${width - pad - Math.round(width * 0.11)}" y="${headerTop}" width="${Math.round(width * 0.11)}" height="${Math.round(width * 0.022)}" rx="${Math.round(width * 0.011)}" fill="${palette.ink}" opacity="0.18" />
  `;

  const header = `
    <text x="${pad}" y="${titleY}" fill="${palette.ink}" font-family="Arial" font-size="${Math.round(width * 0.068)}" font-weight="700">Good morning</text>
    <text x="${pad}" y="${titleY + Math.round(width * 0.05)}" fill="${palette.ink}" font-family="Arial" font-size="${Math.round(width * 0.031)}" opacity="0.52">Here is your performance today</text>
    <circle cx="${width - pad - Math.round(width * 0.055)}" cy="${titleY - Math.round(width * 0.012)}" r="${Math.round(width * 0.048)}" fill="${accent}" opacity="0.16" />
    <circle cx="${width - pad - Math.round(width * 0.038)}" cy="${titleY - Math.round(width * 0.03)}" r="${Math.round(width * 0.026)}" fill="${accent}" />
  `;

  const heroTop = titleY + Math.round(width * 0.09);
  const heroH = Math.round(width * 0.44);
  const hero = `
    <defs>
      <linearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${accent}" />
        <stop offset="100%" stop-color="#8B5CF6" />
      </linearGradient>
    </defs>
    ${rounded(pad, heroTop, cardW, heroH, cardRadius, 'url(#heroGradient)')}
    <text x="${pad + Math.round(width * 0.045)}" y="${heroTop + Math.round(width * 0.062)}" fill="#FFFFFF" opacity="0.7" font-family="Arial" font-size="${Math.round(width * 0.027)}">TODAY'S SCORE</text>
    <text x="${pad + Math.round(width * 0.045)}" y="${heroTop + Math.round(width * 0.15)}" fill="#FFFFFF" font-family="Arial" font-size="${Math.round(width * 0.128)}" font-weight="700">92</text>
    <text x="${pad + Math.round(width * 0.185)}" y="${heroTop + Math.round(width * 0.148)}" fill="#FFFFFF" opacity="0.72" font-family="Arial" font-size="${Math.round(width * 0.028)}">+8.4%</text>
    <rect x="${pad + Math.round(width * 0.045)}" y="${heroTop + heroH - Math.round(width * 0.085)}" width="${cardW * 0.62}" height="${Math.round(width * 0.014)}" rx="${Math.round(width * 0.007)}" fill="#FFFFFF" opacity="0.22" />
    <rect x="${pad + Math.round(width * 0.045)}" y="${heroTop + heroH - Math.round(width * 0.085)}" width="${cardW * 0.4}" height="${Math.round(width * 0.014)}" rx="${Math.round(width * 0.007)}" fill="#FFFFFF" opacity="0.8" />
  `;

  const chartTop = heroTop + heroH + Math.round(width * 0.05);
  const chartH = Math.round(width * 0.4);
  const chart = `
    ${rounded(pad, chartTop, cardW, chartH, cardRadius, palette.surface)}
    <text x="${pad + Math.round(width * 0.038)}" y="${chartTop + Math.round(width * 0.055)}" fill="${palette.ink}" font-family="Arial" font-size="${Math.round(width * 0.031)}" font-weight="700">Weekly activity</text>
    <rect x="${pad + cardW - Math.round(width * 0.158)}" y="${chartTop + Math.round(width * 0.028)}" width="${Math.round(width * 0.12)}" height="${Math.round(width * 0.042)}" rx="${Math.round(width * 0.021)}" fill="${palette.accentSoft}" />
    ${barChart(
      pad + Math.round(width * 0.038),
      chartTop + Math.round(width * 0.1),
      cardW - Math.round(width * 0.076),
      chartH - Math.round(width * 0.16),
      accent,
      muted,
    )}
  `;

  const listTop = chartTop + chartH + Math.round(width * 0.045);
  const rowH = Math.round(width * 0.115);
  const rows = [0, 1, 2]
    .map((index) => {
      const y = listTop + index * (rowH + Math.round(width * 0.028));
      const dot = index === 0 ? accent : index === 1 ? '#F59E0B' : '#10B981';
      return `
        ${rounded(pad, y, cardW, rowH, Math.round(width * 0.032), palette.surface)}
        <circle cx="${pad + Math.round(width * 0.052)}" cy="${y + rowH / 2}" r="${Math.round(width * 0.034)}" fill="${dot}" opacity="0.16" />
        <circle cx="${pad + Math.round(width * 0.052)}" cy="${y + rowH / 2}" r="${Math.round(width * 0.017)}" fill="${dot}" />
        <rect x="${pad + Math.round(width * 0.102)}" y="${y + rowH * 0.3}" width="${Math.round(cardW * 0.38)}" height="${Math.round(width * 0.018)}" rx="${Math.round(width * 0.009)}" fill="${palette.ink}" opacity="0.82" />
        <rect x="${pad + Math.round(width * 0.102)}" y="${y + rowH * 0.58}" width="${Math.round(cardW * 0.25)}" height="${Math.round(width * 0.013)}" rx="${Math.round(width * 0.0065)}" fill="${palette.ink}" opacity="0.28" />
        <rect x="${pad + cardW - Math.round(width * 0.09)}" y="${y + rowH * 0.38}" width="${Math.round(width * 0.045)}" height="${Math.round(width * 0.023)}" rx="${Math.round(width * 0.0115)}" fill="${palette.accentSoft}" />
      `;
    })
    .join('');

  const navTop = height - Math.round(height * 0.105);
  const nav = `
    ${rounded(0, navTop, width, height - navTop, 0, palette.surface)}
    <line x1="0" y1="${navTop}" x2="${width}" y2="${navTop}" stroke="${palette.ink}" stroke-opacity="0.08" stroke-width="2" />
    ${[0.2, 0.4, 0.6, 0.8]
      .map((fraction, index) => {
        const cx = width * fraction;
        const cy = navTop + (height - navTop) / 2;
        const r = Math.round(width * 0.022);
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${index === 0 ? accent : palette.ink}" opacity="${index === 0 ? 0.9 : 0.22}" />`;
      })
      .join('')}
  `;

  const activityHero =
    variant === 'activity'
      ? `${rounded(pad, chartTop, cardW, Math.round(width * 0.46), cardRadius, palette.accentSoft)}
         <circle cx="${width / 2}" cy="${chartTop + Math.round(width * 0.19)}" r="${Math.round(width * 0.112)}" fill="none" stroke="${accent}" stroke-width="${Math.round(width * 0.02)}" opacity="0.45" />
         <circle cx="${width / 2}" cy="${chartTop + Math.round(width * 0.19)}" r="${Math.round(width * 0.075)}" fill="none" stroke="${accent}" stroke-width="${Math.round(width * 0.026)}" stroke-dasharray="${Math.round(width * 0.31)} ${Math.round(width * 0.16)}" stroke-linecap="round" />`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${palette.background[0]}" />
        <stop offset="100%" stop-color="${palette.background[1]}" />
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)" />
    ${statusBar}
    ${header}
    ${hero}
    ${variant === 'dashboard' ? chart : activityHero}
    ${rows}
    ${nav}
  </svg>`;
}

function decorativeSvg(size: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <radialGradient id="g1" cx="35%" cy="28%" r="70%">
        <stop offset="0%" stop-color="#818CF8" />
        <stop offset="42%" stop-color="#4F46E5" />
        <stop offset="100%" stop-color="#1E1B4B" />
      </radialGradient>
      <linearGradient id="g2" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.65" />
        <stop offset="100%" stop-color="#A78BFA" stop-opacity="0" />
      </linearGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="${size * 0.035}" /></filter>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#g1)" />
    <circle cx="${size * 0.72}" cy="${size * 0.24}" r="${size * 0.26}" fill="url(#g2)" filter="url(#blur)" />
    <circle cx="${size * 0.22}" cy="${size * 0.76}" r="${size * 0.18}" fill="#F0ABFC" opacity="0.3" filter="url(#blur)" />
    <path d="M0 ${size * 0.78} Q ${size * 0.28} ${size * 0.6} ${size * 0.55} ${size * 0.8} T ${size} ${size * 0.72} V ${size} H 0 Z" fill="#0F172A" opacity="0.5" />
    <g opacity="0.14" fill="#FFFFFF">
      ${Array.from({ length: 18 }, (_, index) => {
        const x = (index * 173) % size;
        const y = (index * 311) % size;
        return `<circle cx="${x}" cy="${y}" r="${size * 0.006}" />`;
      }).join('')}
    </g>
  </svg>`;
}

async function render(svg: string, file: string, width: number, height: number) {
  await sharp(Buffer.from(svg))
    .resize(width, height)
    .png({ compressionLevel: 9, palette: false })
    .toFile(join(outDir, file));
  console.info(`[fixtures] ${file} (${width}x${height})`);
}

await mkdir(outDir, { recursive: true });

const phoneWidth = 1179;
const phoneHeight = 2556;
const tabletWidth = 2048;
const tabletHeight = 2732;

await render(
  appCaptureSvg(phoneWidth, phoneHeight, palettes.baseline, 'dashboard'),
  'capture-phone-dashboard.png',
  phoneWidth,
  phoneHeight,
);
await render(
  appCaptureSvg(phoneWidth, phoneHeight, palettes.alt, 'activity'),
  'capture-phone-activity.png',
  phoneWidth,
  phoneHeight,
);
await render(
  appCaptureSvg(tabletWidth, tabletHeight, palettes.baseline, 'dashboard'),
  'capture-tablet-dashboard.png',
  tabletWidth,
  tabletHeight,
);
await render(decorativeSvg(2048), 'decor-orb-2048.png', 2048, 2048);

console.info('[fixtures] done');
