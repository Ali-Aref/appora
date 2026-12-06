import {
  createArtboard,
  createEmptyDocument,
  solid,
  type DeviceLayer,
} from '@appora/design-document';
import {
  getDeviceFrame,
  resolveDeviceGeometry,
  type DeviceFrameStyle,
} from '@appora/device-library';

const PREVIEW_ASSET_ID = 'device_preview_capture';

function placeholderCapture(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1179" height="2556" viewBox="0 0 1179 2556">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#101827"/><stop offset="0.55" stop-color="#172554"/><stop offset="1" stop-color="#0e7490"/>
  </linearGradient></defs>
  <rect width="1179" height="2556" fill="url(#g)"/>
  <circle cx="930" cy="380" r="330" fill="#22d3ee" opacity="0.24"/>
  <rect x="96" y="150" width="420" height="54" rx="27" fill="white" opacity="0.85"/>
  <rect x="96" y="250" width="700" height="30" rx="15" fill="white" opacity="0.4"/>
  <rect x="96" y="520" width="987" height="360" rx="48" fill="white" opacity="0.12"/>
  <rect x="96" y="940" width="987" height="360" rx="48" fill="white" opacity="0.09"/>
  <rect x="96" y="1360" width="987" height="360" rx="48" fill="white" opacity="0.07"/>
  <rect x="96" y="1880" width="987" height="420" rx="56" fill="white" opacity="0.1"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * A real shared-renderer document for the public device reference. It uses the
 * same device layer and frame geometry as the studio, so the public page cannot
 * drift from exported artwork.
 */
export function devicePreviewDocument(frameId: string, style?: DeviceFrameStyle) {
  const resolvedId = style && style !== 'realistic' ? `${frameId}-${style}` : frameId;
  const frame = getDeviceFrame(resolvedId);
  if (!frame) return null;
  const geometry = resolveDeviceGeometry(frame, 'portrait');
  const width = Math.round(geometry.body.width + 96);
  const height = Math.round(geometry.body.height + 96);
  const document = createEmptyDocument(frame.name);
  const artboard = createArtboard({
    name: frame.name,
    width,
    height,
    background: solid('#0B1020'),
  });
  const device: DeviceLayer = {
    id: 'device_preview',
    name: 'Device preview',
    type: 'device',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 48, y: 48, rotation: 0, scaleX: 1, scaleY: 1 },
    deviceId: frame.id,
    deviceVersion: frame.version,
    captureAssetId: PREVIEW_ASSET_ID,
    width: Math.round(geometry.body.width),
    orientation: 'portrait',
    fit: 'cover',
    showShadow: true,
  };
  artboard.layers = [device];
  document.artboards = [artboard];
  document.captureSlots = [
    {
      id: 'slot_preview',
      artboardId: artboard.id,
      name: 'Preview capture',
      description: 'Illustrative capture for the public device reference.',
      assetIds: [PREVIEW_ASSET_ID],
      family: frame.family,
      platform: frame.platform,
      required: false,
    },
  ];
  return {
    document,
    assets: [
      {
        id: PREVIEW_ASSET_ID,
        originalName: 'preview.png',
        width: 1179,
        height: 2556,
        contentUrl: placeholderCapture(),
        thumbnailUrl: placeholderCapture(),
      },
    ],
    width,
    height,
  };
}
