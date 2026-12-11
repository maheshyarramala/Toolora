import { describe, expect, it } from 'vitest';
import {
  buildBorderRadiusCss,
  buildBoxShadowCss,
  buildGradientCss,
  buildGradientSvg,
  buildPaletteSvg,
  compositeOver,
  evaluateWcagContrast,
  formatHslString,
  formatRgbString,
  generateHarmonyPalette,
  generateTintShadeScale,
  hslaToRgba,
  hsvaToRgba,
  parseColorString,
  relativeLuminance,
  rgbaToCmyk,
  rgbaToHex,
  rgbaToHsla,
  rgbaToHsva,
  simplifyFourCornerValues,
  suggestAccessibleForeground,
} from '../services/design/colorService';

describe('Phase 8 Design & Color Science Service', () => {
  it('parses 3/4/6/8-digit HEX, rgb/rgba, hsl/hsla, and hsv strings and rejects invalid syntax', () => {
    expect(parseColorString('#36f')).toEqual({ r: 51, g: 102, b: 255, a: 1 });
    expect(parseColorString('#0F172A')).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(parseColorString('#FF000080')?.a).toBeCloseTo(128 / 255, 2);
    expect(parseColorString('rgb(37, 99, 235)')).toEqual({ r: 37, g: 99, b: 235, a: 1 });
    expect(parseColorString('rgba(255, 0, 128, 0.5)')).toEqual({ r: 255, g: 0, b: 128, a: 0.5 });

    // Out-of-range RGB values clamp safely per CSS spec
    expect(parseColorString('rgb(300, 0, 0)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });

    const fromHsl = parseColorString('hsl(240, 100%, 50%)');
    expect(fromHsl).toEqual({ r: 0, g: 0, b: 255, a: 1 });

    const fromHsv = parseColorString('hsv(120, 100%, 100%)');
    expect(fromHsv).toEqual({ r: 0, g: 255, b: 0, a: 1 });

    expect(parseColorString('not-a-color')).toBeNull();
    expect(parseColorString('#12345')).toBeNull();
    expect(parseColorString('rgb(a, b, c)')).toBeNull();
  });

  it('round-trips RGBA <-> HEX <-> HSLA <-> HSVA and computes approximate CMYK', () => {
    const sample = { r: 37, g: 99, b: 235, a: 1 };
    expect(rgbaToHex(sample)).toBe('#2563EB');
    expect(formatRgbString(sample)).toBe('rgb(37, 99, 235)');
    expect(formatHslString(sample)).toMatch(/^hsl\(\d+, \d+%, \d+%\)$/);

    const hsl = rgbaToHsla(sample);
    const backFromHsl = hslaToRgba(hsl);
    expect(Math.abs(backFromHsl.r - sample.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsl.g - sample.g)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsl.b - sample.b)).toBeLessThanOrEqual(2);

    const hsv = rgbaToHsva(sample);
    const backFromHsv = hsvaToRgba(hsv);
    expect(Math.abs(backFromHsv.r - sample.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsv.g - sample.g)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsv.b - sample.b)).toBeLessThanOrEqual(2);

    const cmykPureCyan = rgbaToCmyk({ r: 0, g: 255, b: 255, a: 1 });
    expect(cmykPureCyan).toEqual({ c: 100, m: 0, y: 0, k: 0 });
  });

  it('computes exact WCAG 2.1 relative luminance, contrast ratios, compositing, and accessible suggestions', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(relativeLuminance(black)).toBeCloseTo(0, 6);
    expect(relativeLuminance(white)).toBeCloseTo(1, 6);

    const bw = evaluateWcagContrast(black, white);
    expect(bw.ratio).toBeCloseTo(21, 2);
    expect(bw.aaNormal).toBe(true);
    expect(bw.aaaNormal).toBe(true);
    expect(bw.aaLarge).toBe(true);
    expect(bw.uiComponent).toBe(true);

    const pale = { r: 160, g: 160, b: 160, a: 1 };
    const failEval = evaluateWcagContrast(pale, white);
    expect(failEval.aaNormal).toBe(false);

    const suggested = suggestAccessibleForeground(pale, white, 4.5);
    expect(evaluateWcagContrast(suggested, white).ratio).toBeGreaterThanOrEqual(4.5);

    const composited = compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, white);
    expect(composited.r).toBeGreaterThanOrEqual(127);
    expect(composited.r).toBeLessThanOrEqual(128);
  });

  it('generates 11-step tint/shade ramps and all 6 color harmonies', () => {
    const scale = generateTintShadeScale({ r: 37, g: 99, b: 235, a: 1 });
    expect(scale).toHaveLength(11);
    expect(scale[0].step).toBe(50);
    expect(scale[10].step).toBe(950);

    const rules = [
      'complementary',
      'analogous',
      'triadic',
      'split-complementary',
      'tetradic',
      'monochrome',
    ] as const;

    for (const rule of rules) {
      const palette = generateHarmonyPalette('#2563EB', rule);
      expect(palette).toHaveLength(5);
      expect(palette.every((hex) => /^#[0-9A-F]{6}$/.test(hex))).toBe(true);
    }
  });

  it('produces clean CSS for gradients, box-shadows, and border-radius shorthands plus sanitized SVG exports', () => {
    const gradCss = buildGradientCss({
      type: 'linear',
      angle: 135,
      stops: [
        { id: '1', color: '#2563EB', position: 0 },
        { id: '2', color: '#06B6D4', position: 100 },
      ],
    });
    expect(gradCss).toBe('linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)');

    const gradSvg = buildGradientSvg({
      type: 'linear',
      angle: 90,
      stops: [
        { id: '1', color: '#2563EB', position: 0 },
        { id: '2', color: '#10B981', position: 100 },
      ],
      width: 800,
      height: 400,
    });
    expect(gradSvg).toContain('<svg');
    expect(gradSvg).toContain('linearGradient');
    expect(gradSvg).not.toContain('<script');

    const paletteSvg = buildPaletteSvg([
      { name: 'Primary', hex: '#2563EB' },
      { name: '<script>alert(1)</script>', hex: 'javascript:alert(1)' },
    ]);
    expect(paletteSvg).toContain('#2563EB');
    expect(paletteSvg).not.toContain('<script>');
    expect(paletteSvg).toContain('&lt;script&gt;');

    const shadowCss = buildBoxShadowCss([
      { id: 's1', offsetX: 0, offsetY: 8, blur: 24, spread: -4, color: '#0F172A', opacity: 0.2, inset: false, enabled: true },
      { id: 's2', offsetX: 0, offsetY: 1, blur: 2, spread: 0, color: '#0F172A', opacity: 0.1, inset: true, enabled: true },
      { id: 's3', offsetX: 10, offsetY: 10, blur: 10, spread: 0, color: '#000000', opacity: 0.5, inset: false, enabled: false },
    ]);
    expect(shadowCss).toContain('0px 8px 24px -4px rgba(15, 23, 42, 0.2)');
    expect(shadowCss).toContain('inset 0px 1px 2px 0px rgba(15, 23, 42, 0.1)');
    expect(shadowCss).not.toContain('10px 10px');

    expect(simplifyFourCornerValues(16, 16, 16, 16, 'px')).toBe('16px');
    expect(simplifyFourCornerValues(16, 8, 16, 8, 'px')).toBe('16px 8px');
    expect(simplifyFourCornerValues(16, 8, 4, 8, 'px')).toBe('16px 8px 4px');
    expect(
      buildBorderRadiusCss({
        unit: '%',
        elliptical: true,
        tl: 30,
        tr: 70,
        br: 70,
        bl: 30,
        tlV: 30,
        trV: 30,
        brV: 70,
        blV: 70,
      }),
    ).toBe('30% 70% 70% 30% / 30% 30% 70% 70%');
  });
});
