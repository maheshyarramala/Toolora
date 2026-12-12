export type ChartKind = 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'histogram';

export interface ChartDatum {
  label: string;
  value: number;
  xValue?: number;
}

export interface ChartOptions {
  kind: ChartKind;
  title?: string;
  xLabel?: string;
  yLabel?: string;
  width?: number;
  height?: number;
  bins?: number;
}

const PALETTE = [
  '#4f46e5',
  '#0891b2',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#2563eb',
  '#0d9488',
  '#ca8a04',
  '#dc2626',
];

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildHistogramBins(values: number[], binCount: number): ChartDatum[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const safeBins = Math.max(2, Math.min(20, Math.round(binCount)));
  if (min === max) {
    return [{ label: `${min.toFixed(1)}`, value: values.length }];
  }
  const step = (max - min) / safeBins;
  const counts = new Array<number>(safeBins).fill(0);
  for (const val of values) {
    const idx = Math.min(safeBins - 1, Math.floor((val - min) / step));
    counts[idx] += 1;
  }
  return counts.map((count, i) => ({
    label: `${(min + i * step).toFixed(1)}–${(min + (i + 1) * step).toFixed(1)}`,
    value: count,
  }));
}

export function buildChartSvg(rawData: ChartDatum[], options: ChartOptions): string {
  const width = options.width ?? 760;
  const height = options.height ?? 420;
  const pad = { top: 48, right: 32, bottom: 70, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const data =
    options.kind === 'histogram'
      ? buildHistogramBins(rawData.map((d) => d.value).filter(Number.isFinite), options.bins ?? 8)
      : rawData.slice(0, 40);

  const titleMarkup = options.title
    ? `<text x="${width / 2}" y="26" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#0f172a">${escapeXml(options.title)}</text>`
    : '';

  if (data.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ffffff"/>${titleMarkup}<text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" fill="#64748b">No numeric data available for this chart.</text></svg>`;
  }

  // Pie & Donut charts
  if (options.kind === 'pie' || options.kind === 'donut') {
    const positive = data.filter((d) => d.value > 0);
    const total = positive.reduce((s, d) => s + d.value, 0) || 1;
    const cx = Math.round(width * 0.36);
    const cy = Math.round(height * 0.54);
    const radius = Math.min(plotW * 0.34, plotH * 0.44);
    const innerR = options.kind === 'donut' ? radius * 0.52 : 0;
    let angle = -Math.PI / 2;
    const slices: string[] = [];
    const legend: string[] = [];

    positive.slice(0, 12).forEach((item, idx) => {
      const frac = item.value / total;
      const sweep = frac * Math.PI * 2;
      const endAngle = angle + sweep;
      const largeArc = sweep > Math.PI ? 1 : 0;
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);
      const color = PALETTE[idx % PALETTE.length];

      if (positive.length === 1) {
        slices.push(`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}"/>`);
      } else if (innerR > 0) {
        const ix1 = cx + innerR * Math.cos(endAngle);
        const iy1 = cy + innerR * Math.sin(endAngle);
        const ix2 = cx + innerR * Math.cos(angle);
        const iy2 = cy + innerR * Math.sin(angle);
        slices.push(
          `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${ix1.toFixed(1)} ${iy1.toFixed(1)} A ${innerR.toFixed(1)} ${innerR.toFixed(1)} 0 ${largeArc} 0 ${ix2.toFixed(1)} ${iy2.toFixed(1)} Z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>`,
        );
      } else {
        slices.push(
          `<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>`,
        );
      }

      const ly = pad.top + 16 + idx * 24;
      const lx = Math.round(width * 0.68);
      legend.push(
        `<rect x="${lx}" y="${ly - 10}" width="12" height="12" rx="2" fill="${color}"/><text x="${lx + 18}" y="${ly}" font-family="Inter, Arial, sans-serif" font-size="11" fill="#334155">${escapeXml(item.label.slice(0, 18))} (${(frac * 100).toFixed(1)}%)</text>`,
      );
      angle = endAngle;
    });

    const centerText =
      options.kind === 'donut'
        ? `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">${total.toLocaleString()}</text>`
        : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ffffff"/>${titleMarkup}${slices.join('')}${centerText}${legend.join('')}</svg>`;
  }

  // Cartesian axes
  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const minVal = Math.min(0, ...data.map((d) => d.value));
  const rangeY = Math.max(1e-6, maxVal - minVal);
  const toY = (v: number) => pad.top + plotH - ((v - minVal) / rangeY) * plotH;

  const gridLines: string[] = [];
  for (let t = 0; t <= 4; t += 1) {
    const val = minVal + (rangeY * t) / 4;
    const y = toY(val);
    gridLines.push(
      `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3"/><text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="10" fill="#64748b">${Number(val.toFixed(1)).toLocaleString()}</text>`,
    );
  }

  const axisMarkup = `
    <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
    <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
    ${options.xLabel ? `<text x="${pad.left + plotW / 2}" y="${height - 12}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#475569">${escapeXml(options.xLabel)}</text>` : ''}
    ${options.yLabel ? `<text x="16" y="${pad.top + plotH / 2}" text-anchor="middle" transform="rotate(-90 16 ${pad.top + plotH / 2})" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#475569">${escapeXml(options.yLabel)}</text>` : ''}
  `;

  let seriesMarkup = '';

  if (options.kind === 'bar' || options.kind === 'histogram') {
    const gap = options.kind === 'histogram' ? 2 : 8;
    const barW = Math.max(6, (plotW - gap * data.length) / data.length);
    const zeroY = toY(0);
    seriesMarkup = data
      .map((item, idx) => {
        const x = pad.left + idx * (barW + gap) + gap / 2;
        const y = toY(Math.max(0, item.value));
        const h = Math.max(1, Math.abs(toY(item.value) - zeroY));
        const color = options.kind === 'histogram' ? '#4f46e5' : PALETTE[idx % PALETTE.length];
        const showLabel = data.length <= 16 || idx % Math.ceil(data.length / 12) === 0;
        const label = showLabel
          ? `<text x="${(x + barW / 2).toFixed(1)}" y="${pad.top + plotH + 16}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="#475569">${escapeXml(item.label.slice(0, 10))}</text>`
          : '';
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${color}"/><title>${escapeXml(item.label)}: ${item.value}</title>${label}`;
      })
      .join('');
  } else if (options.kind === 'line' || options.kind === 'area') {
    const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;
    const pts = data.map((item, idx) => ({
      x: pad.left + idx * stepX,
      y: toY(item.value),
      item,
    }));
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      options.kind === 'area'
        ? `<path d="${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z" fill="#4f46e5" fill-opacity="0.18"/>`
        : '';
    const dots = pts
      .map(
        (p, idx) =>
          `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="#4f46e5" stroke="#ffffff" stroke-width="1.5"/>${data.length <= 14 || idx % Math.ceil(data.length / 10) === 0 ? `<text x="${p.x.toFixed(1)}" y="${pad.top + plotH + 16}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="#475569">${escapeXml(p.item.label.slice(0, 10))}</text>` : ''}`,
      )
      .join('');
    seriesMarkup = `${areaPath}<path d="${linePath}" fill="none" stroke="#4f46e5" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}`;
  } else if (options.kind === 'scatter') {
    const xs = data.map((d, i) => (Number.isFinite(d.xValue) ? (d.xValue as number) : i));
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const rangeX = Math.max(1e-6, maxX - minX);
    seriesMarkup = data
      .map((item, idx) => {
        const xv = xs[idx];
        const x = pad.left + ((xv - minX) / rangeX) * plotW;
        const y = toY(item.value);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#0891b2" fill-opacity="0.78" stroke="#ffffff" stroke-width="1"/>`;
      })
      .join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ffffff"/>${titleMarkup}${gridLines.join('')}${axisMarkup}${seriesMarkup}</svg>`;
}

export async function exportSvgToPngBlob(svgMarkup: string, width = 760, height = 420): Promise<Blob> {
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not rasterize chart SVG to PNG.'));
    img.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('PNG chart export returned empty output.');
  return blob;
}
