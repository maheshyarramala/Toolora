# Toolora Deployment Guide (Cloudflare Pages & GitHub)

## 1. GitHub Repository Setup

Recommended repository name: `toolora-online-tools`

Recommended branching strategy:
- `main`: Production-ready, verified releases only.
- `develop`: Active integration branch.
- `feature/phase-X-*`: Feature branches per development phase.

Never commit `.env` files, API secrets, or credentials.

## 2. Cloudflare Pages Configuration

Toolora builds into a pure static bundle compatible with Cloudflare Pages' free tier:

- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node.js version:** `20` (or higher)
- **SPA Routing Fallback:** Handled automatically by `public/_redirects` (`/* /index.html 200`), which Vite copies into `dist/_redirects`.
- **Expected free domain format:** `https://toolora-online-tools.pages.dev` (depends on project name availability).

No paid Cloudflare Workers, KV, R2, or external databases are required.

## 3. Production Smoke-Test Checklist

Before announcing a live deployment, verify:
- [ ] Homepage (`/`) loads with crisp typography, zero broken assets, and zero console errors.
- [ ] Direct URL navigation works on refresh for `/tools`, `/categories`, `/tools/pdf`, `/tools/design`, `/tools/qr`, `/tools/media`, `/tools/security`, `/tools/productivity`, `/tools/pdf-merger`, `/tools/color-picker`, `/tools/qr-code-scanner`, `/tools/audio-converter`, `/tools/video-to-gif`, `/tools/password-generator`, `/tools/file-signature-inspector`, `/tools/daily-planner`, `/about`, `/privacy`, `/terms`, `/contact`, and `/faq`, and `/tools/sha-hash-generator` redirects cleanly to `/tools/hash-generator`.
- [ ] Global search (`Ctrl/Cmd + K`) and hero search return instant suggestions.
- [ ] Light, Dark, and System themes switch cleanly with readable contrast.
- [ ] Mobile navigation menu opens and closes cleanly without horizontal overflow.
- [ ] `robots.txt` and `sitemap.xml` resolve cleanly at the site root.
- [ ] **Phase 8 Design Suite:** Spot-check Color Picker, Palette Generator (PNG/SVG/CSS export), Gradient Generator, and WCAG Contrast Checker.
- [ ] **Phase 8 QR & Barcode Suite (HTTPS Live Hardware Verification):** Verify QR Code Generator PNG/SVG downloads, Barcode Generator EAN-13 validation & SVG/PNG exports, and manually test **QR Code Scanner** (`/tools/qr-code-scanner`) over HTTPS on desktop and mobile browsers (confirm camera never auto-starts, requests video-only permission, decodes a live QR code, stops the camera indicator LED immediately on stop/decode/navigation, and never auto-opens decoded URLs).
- [ ] **Phase 8 Productivity Suite:** Spot-check Unit Converter, Currency Calculator manual rate notice, Stopwatch CSV export, Calendar Generator print/SVG export, World Clock timezones, and Daily Planner session-only default + opt-in browser save & Clear button.
- [ ] **Phase 9 Media Suite (Real-Browser Codec Verification):** Manually test on Chrome, Firefox, and Safari/Edge with real MP3/WAV audio and short MP4/WebM videos: verify Audio Converter WAV + browser-supported MediaRecorder export, Audio Trimmer waveform & segment preview, Video Trimmer real-time re-encode with audio preservation & cancel cleanup, Video to GIF Web Worker GIF89a output playback, and Video Compressor honest measured size delta.
- [ ] **Phase 9 Security Suite (HTTPS Web Crypto Verification):** Verify Password Generator & Secure Random Generator output with zero `localStorage` writes, File Type & Signature Inspector detecting a renamed file extension, File Checksum Calculator SHA-256 verification against a known reference hash, and Text Encoding / Decoding round-trips.
