# Browser support

## Supported

| Browser                             | Desktop | Mobile-sized viewport | Notes                                            |
| ----------------------------------- | ------- | --------------------- | ------------------------------------------------ |
| Chrome (current and previous major) | Yes     | Preview/export        | Primary reference                                |
| Edge (current)                      | Yes     | Preview/export        | Chromium engine                                  |
| Firefox (current)                   | Yes     | Preview/export        | Canvas filters and fonts checked                 |
| Safari (current, macOS/iOS)         | Yes     | Preview/export        | ZIP download may open a new tab; allow downloads |

The public site, auth, dashboard, admin console, validation tools and exports are responsive.
The precise editor is designed for desktop-sized windows; at narrow widths the left rail and
inspector are hidden and the canvas plus export remain usable.

## Runtime detection

`components/browser-support-notice.tsx` checks `createImageBitmap`, IndexedDB, Canvas 2D and
canvas filters, then shows a visible warning in the studio with the missing capability. It never
claims full support for a browser that lacks a required primitive.

## Known differences

- Safari may require a user gesture for large ZIP downloads and can show a download prompt.
- Firefox font metrics can differ by a fraction of a pixel; exports remain dimension-exact and
  parity tests compare the shared renderer, not OS text rasterisation.
- Canvas `filter` support is required for image filters. If unavailable, the studio warns and
  filters may be ignored in preview; exported output is validated by the worker.
- Mobile browsers can evict IndexedDB under storage pressure. Local-only mode warns about this
  and portable bundles are the recovery path.
- No desktop application install matrix is supported; Appora is a web product.

## Test matrix before release

Run the critical path (sign-in, template instantiate, edit text, upload capture, preview, export,
local-only export) at 1440×900 and 390×844 in Chrome, Firefox, Edge and Safari. Record failures
and any accepted limitation in the release ticket.
