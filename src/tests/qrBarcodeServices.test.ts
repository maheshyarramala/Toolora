import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import {
  buildEmailQrPayload,
  buildPhoneQrPayload,
  buildSmsQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  classifyDecodedPayload,
  computeGs1CheckDigit,
  decodeQrFromImageData,
  escapeWifiQrField,
  generateQrSvgString,
  validateBarcodeInput,
} from '../services/qr/qrBarcodeService';

/**
 * Renders a real QRCode bit matrix into an RGBA pixel buffer (with quiet margin)
 * so jsQR can genuinely decode the generated QR modules in Node/JSDOM without mocking.
 */
function renderQrMatrixToRgba(
  payload: string,
  scale = 4,
  margin = 4,
): { data: Uint8ClampedArray; width: number; height: number } {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const totalModules = size + margin * 2;
  const width = totalModules * scale;
  const height = totalModules * scale;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const my = Math.floor(y / scale) - margin;
    for (let x = 0; x < width; x += 1) {
      const mx = Math.floor(x / scale) - margin;
      const isDark =
        mx >= 0 && my >= 0 && mx < size && my < size && Boolean(qr.modules.get(my, mx));
      const idx = (y * width + x) * 4;
      const color = isDark ? 0 : 255;
      data[idx] = color;
      data[idx + 1] = color;
      data[idx + 2] = color;
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

describe('Phase 8 QR & Barcode Services', () => {
  it('builds valid Email, Phone, and SMS QR payloads and rejects malformed inputs', () => {
    const email = buildEmailQrPayload({
      to: 'team@toolora.app',
      subject: 'Hello',
      body: 'Test body',
    });
    expect(email.valid).toBe(true);
    expect(email.payload).toBe('mailto:team@toolora.app?subject=Hello&body=Test+body');
    expect(buildEmailQrPayload({ to: 'invalid-email' }).valid).toBe(false);

    const phone = buildPhoneQrPayload('+1 (415) 555-0199');
    expect(phone.valid).toBe(true);
    expect(phone.payload).toBe('tel:+14155550199');
    expect(buildPhoneQrPayload('abc').valid).toBe(false);

    const sms = buildSmsQrPayload({ phone: '+44 7700 900123', message: 'Hi there' });
    expect(sms.valid).toBe(true);
    expect(sms.payload).toBe('SMSTO:+447700900123:Hi there');
  });

  it('escapes Wi-Fi QR special characters accurately and validates required credentials', () => {
    expect(escapeWifiQrField('Cafe;Guest:2026\\Net,"OK"')).toBe(
      'Cafe\\;Guest\\:2026\\\\Net\\,\\"OK\\"',
    );

    const wpa = buildWifiQrPayload({
      ssid: 'Office;Main',
      security: 'WPA',
      password: 'P@ss:word\\1',
      hidden: true,
    });
    expect(wpa.valid).toBe(true);
    expect(wpa.payload).toBe('WIFI:T:WPA;S:Office\\;Main;P:P@ss\\:word\\\\1;H:true;;');

    const openNet = buildWifiQrPayload({
      ssid: 'PublicLobby',
      security: 'nopass',
      password: '',
      hidden: false,
    });
    expect(openNet.valid).toBe(true);
    expect(openNet.payload).toBe('WIFI:T:nopass;S:PublicLobby;;');

    expect(
      buildWifiQrPayload({ ssid: '', security: 'WPA', password: 'secret', hidden: false }).valid,
    ).toBe(false);
    expect(
      buildWifiQrPayload({ ssid: 'Home', security: 'WPA', password: '', hidden: false }).valid,
    ).toBe(false);
  });

  it('builds standards-compliant vCard 3.0 QR payloads with escaped delimiters', () => {
    const vc = buildVCardQrPayload({
      firstName: 'Maya',
      lastName: 'Lin',
      organization: 'Toolora; Studio, Inc.',
      title: 'Lead Designer',
      phone: '+14155550199',
      email: 'maya@example.com',
      website: 'https://toolora.app',
      address: '100 Market St, SF',
      note: 'Line 1\nLine 2',
    });
    expect(vc.valid).toBe(true);
    expect(vc.payload).toContain('BEGIN:VCARD');
    expect(vc.payload).toContain('VERSION:3.0');
    expect(vc.payload).toContain('FN:Maya Lin');
    expect(vc.payload).toContain('ORG:Toolora\\; Studio\\, Inc.');
    expect(vc.payload).toContain('NOTE:Line 1\\nLine 2');
    expect(vc.payload).toContain('END:VCARD');

    expect(
      buildVCardQrPayload({
        firstName: '',
        lastName: '',
        organization: '',
        title: '',
        phone: '',
        email: '',
        website: '',
        address: '',
        note: '',
      }).valid,
    ).toBe(false);
  });

  it('generates real QR SVG and performs an authentic QR encode -> jsQR decode round-trip', async () => {
    const payload = 'https://toolora.app/tools/qr-code-generator?ref=phase8';
    const svg = await generateQrSvgString(payload);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');

    const buffer = renderQrMatrixToRgba(payload);
    const decoded = decodeQrFromImageData(buffer.data, buffer.width, buffer.height);
    expect(decoded).toBe(payload);
  });

  it('classifies decoded QR payloads safely and flags executable URI schemes', () => {
    const safeUrl = classifyDecodedPayload('https://example.com/docs');
    expect(safeUrl.kind).toBe('url');
    expect(safeUrl.safeHref).toBe('https://example.com/docs');

    const xss = classifyDecodedPayload('javascript:alert(document.cookie)');
    expect(xss.kind).toBe('unsafe-scheme');
    expect(xss.safeHref).toBeUndefined();

    expect(classifyDecodedPayload('WIFI:T:WPA;S:MyNet;P:12345678;;').kind).toBe('wifi');
    expect(classifyDecodedPayload('BEGIN:VCARD\nVERSION:3.0\nEND:VCARD').kind).toBe('vcard');
    expect(classifyDecodedPayload('Hello Toolora').kind).toBe('text');
  });

  it('computes exact GS1 Mod-10 check digits and validates all 6 barcode formats', () => {
    expect(computeGs1CheckDigit('400638133393')).toBe(1);
    expect(computeGs1CheckDigit('03600029145')).toBe(2);
    expect(computeGs1CheckDigit('9638507')).toBe(4);

    // EAN-13 auto-completion and invalid check digit rejection
    const eanAuto = validateBarcodeInput('EAN13', '400638133393');
    expect(eanAuto.valid).toBe(true);
    expect(eanAuto.normalizedValue).toBe('4006381333931');
    expect(eanAuto.autoCompletedCheckDigit).toBe(true);

    const eanBad = validateBarcodeInput('EAN13', '4006381333939');
    expect(eanBad.valid).toBe(false);
    expect(eanBad.error).toContain('expected 1');

    // UPC-A, EAN-8, ITF-14, Code 39, Code 128
    expect(validateBarcodeInput('UPC', '036000291452').valid).toBe(true);
    expect(validateBarcodeInput('EAN8', '9638507').normalizedValue).toBe('96385074');
    expect(validateBarcodeInput('ITF14', '10012345678902').valid).toBe(true);
    expect(validateBarcodeInput('CODE39', 'item-42a').normalizedValue).toBe('ITEM-42A');
    expect(validateBarcodeInput('CODE39', 'INVALID@CHAR').valid).toBe(false);
    expect(validateBarcodeInput('CODE128', 'TOOLORA-2026').valid).toBe(true);
  });
});
