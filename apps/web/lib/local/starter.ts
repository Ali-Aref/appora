'use client';

import {
  SCHEMA_VERSION,
  createId,
  linearGradient,
  makeShape,
  makeText,
  solid,
  type DesignDocument,
} from '@appora/design-document';
import type { LocalAssetRecord, LocalProjectRecord } from './db';

const FALLBACK_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function fallbackBlob(): Blob {
  const binary = atob(FALLBACK_PNG_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: 'image/png' });
}

async function generateStarterCapture(): Promise<{ blob: Blob; width: number; height: number }> {
  if (typeof document === 'undefined') {
    return { blob: fallbackBlob(), width: 1, height: 1 };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1179;
  canvas.height = 2556;
  const context = canvas.getContext('2d');
  if (!context) return { blob: fallbackBlob(), width: 1, height: 1 };
  const gradient = context.createLinearGradient(0, 0, 1179, 2556);
  gradient.addColorStop(0, '#0f172a');
  gradient.addColorStop(0.6, '#1e1b4b');
  gradient.addColorStop(1, '#4338ca');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1179, 2556);
  context.fillStyle = 'rgba(129, 140, 248, 0.35)';
  context.beginPath();
  context.arc(900, 380, 330, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = '600 64px Inter, sans-serif';
  context.fillText('Local-only capture', 96, 420);
  context.fillStyle = 'rgba(226, 232, 240, 0.8)';
  context.font = '400 38px Inter, sans-serif';
  context.fillText('This screenshot never leaves this browser.', 96, 500);
  context.fillStyle = 'rgba(15, 23, 42, 0.72)';
  context.fillRect(96, 780, 987, 1500);
  context.fillStyle = 'rgba(148, 163, 184, 0.85)';
  context.font = '500 34px Inter, sans-serif';
  context.fillText('Replace this sample with your own capture', 150, 900);
  for (let index = 0; index < 7; index += 1) {
    context.fillStyle = 'rgba(148, 163, 184, 0.28)';
    context.fillRect(150, 1020 + index * 150, 879, 100);
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), 'image/png'),
  );
  return blob
    ? { blob, width: canvas.width, height: canvas.height }
    : { blob: fallbackBlob(), width: 1, height: 1 };
}

function createLocalDocument(name: string, captureAssetId: string): DesignDocument {
  const width = 1290;
  const height = 2796;
  const artboardId = createId('ab');
  return {
    schemaVersion: SCHEMA_VERSION,
    id: createId('doc'),
    revision: 0,
    name,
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
        layers: [
          makeShape('layer_decor_orb', 'Ambient orb', {
            width: 980,
            height: 980,
            fill: solid('#312E81'),
            transform: { x: 620, y: -400, rotation: 0, scaleX: 1, scaleY: 1 },
            opacity: 0.55,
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
          }),
          makeText('layer_subtitle', 'Subtitle', {
            stringId: 'starter-subtitle',
            text: 'A local-only project. Captures, documents and exports stay in this browser.',
            width: 930,
            fontSize: 40,
            fontWeight: 400,
            lineHeight: 1.4,
            color: '#C7D2FE',
            align: 'left',
            transform: { x: 96, y: 600, rotation: 0, scaleX: 1, scaleY: 1 },
          }),
          {
            id: 'layer_phone',
            name: 'Phone frame',
            type: 'device',
            visible: true,
            locked: false,
            opacity: 1,
            panorama: false,
            transform: { x: (width - 760) / 2, y: 1010, rotation: 0, scaleX: 1, scaleY: 1 },
            deviceId: 'phone-pro-67',
            deviceVersion: 1,
            captureAssetId,
            width: 760,
            orientation: 'portrait',
            fit: 'cover',
            showShadow: true,
          },
        ],
      },
    ],
    sharedLayers: [],
    tokens: { colors: {}, typography: {}, radius: {}, gradients: {}, styles: {} },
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
        description: 'Local starter capture.',
        assetIds: [captureAssetId],
        platform: 'universal',
        semanticKey: 'dashboard',
        family: 'phone',
      },
    ],
    strings: [],
    variants: [],
    metadata: { fixture: false, description: 'Local-only starter project.' },
  };
}

export async function createLocalProjectFiles(name: string): Promise<{
  project: LocalProjectRecord;
  assets: LocalAssetRecord[];
}> {
  const capture = await generateStarterCapture();
  const assetId = createId('ast');
  const now = new Date().toISOString();
  const projectId = createId('loc');
  return {
    project: {
      id: projectId,
      name: name.trim() || 'Untitled local project',
      createdAt: now,
      updatedAt: now,
      releaseVersion: '1.0',
      notes: 'Local-only project. Nothing is uploaded.',
      document: createLocalDocument(name.trim() || 'Local project', assetId),
    },
    assets: [
      {
        id: assetId,
        projectId,
        originalName: 'local-starter.png',
        mimeType: 'image/png',
        width: capture.width,
        height: capture.height,
        byteSize: capture.blob.size,
        blob: capture.blob,
        createdAt: now,
      },
    ],
  };
}
