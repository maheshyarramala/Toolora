import { Download, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  BusinessDisclaimerBanner,
  LogoUploadControl,
} from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import type {
  BusinessCardData,
  BusinessCardFontId,
  BusinessCardTemplateId,
} from '../../services/business/businessDocTypes';
import { generateBusinessCardPdf } from '../../services/business/businessPdfService';
import { downloadBlob, sanitizeFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

// Standard US/International 3.5" x 2" business card at 300 DPI
const CARD_W = 1050;
const CARD_H = 600;

const FONT_STACKS: Record<BusinessCardFontId, string> = {
  sans: '"Inter", "Segoe UI", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", "Courier New", monospace',
};

const TEMPLATE_PRESETS: Record<
  BusinessCardTemplateId,
  {
    label: string;
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
  }
> = {
  'modern-stripe': {
    label: 'Modern Stripe',
    primaryColor: '#4338ca',
    accentColor: '#0ea5e9',
    backgroundColor: '#ffffff',
    textColor: '#0f172a',
  },
  'executive-dark': {
    label: 'Executive Dark',
    primaryColor: '#0f172a',
    accentColor: '#f59e0b',
    backgroundColor: '#0f172a',
    textColor: '#f8fafc',
  },
  'minimal-editorial': {
    label: 'Minimal Editorial',
    primaryColor: '#1e293b',
    accentColor: '#10b981',
    backgroundColor: '#f8fafc',
    textColor: '#0f172a',
  },
};

function createEmptyCard(): BusinessCardData {
  return {
    template: 'modern-stripe',
    font: 'sans',
    ...TEMPLATE_PRESETS['modern-stripe'],
    fullName: '',
    designation: '',
    businessName: '',
    tagline: '',
    email: '',
    phone: '',
    website: '',
    address: '',
  };
}

function createSampleCard(): BusinessCardData {
  return {
    template: 'modern-stripe',
    font: 'sans',
    ...TEMPLATE_PRESETS['modern-stripe'],
    fullName: 'Priya Nair',
    designation: 'Principal Product Designer',
    businessName: 'Loomcraft Digital Studio',
    tagline: 'Thoughtful digital products & design systems',
    email: 'priya@loomcraft.example',
    phone: '+91 98450 12345',
    website: 'loomcraft.example',
    address: 'Bengaluru, India',
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderCardSideToCanvas(
  card: BusinessCardData,
  side: 'front' | 'back',
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  const fontFamily = FONT_STACKS[card.font];
  const logoImg = card.logoDataUrl ? await loadImageElement(card.logoDataUrl) : null;

  // Base fill
  ctx.fillStyle = side === 'front' ? card.backgroundColor : card.primaryColor;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  if (side === 'front') {
    if (card.template === 'modern-stripe') {
      ctx.fillStyle = card.primaryColor;
      ctx.fillRect(0, 0, 36, CARD_H);
      ctx.fillStyle = card.accentColor;
      ctx.fillRect(36, 0, 10, CARD_H);
    } else if (card.template === 'executive-dark') {
      ctx.fillStyle = card.accentColor;
      ctx.fillRect(0, CARD_H - 18, CARD_W, 18);
      ctx.fillRect(72, 232, 96, 6);
    } else {
      ctx.strokeStyle = card.accentColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(28, 28, CARD_W - 56, CARD_H - 56);
    }

    const padX = card.template === 'modern-stripe' ? 92 : 76;
    let topY = 128;

    if (logoImg) {
      const scale = Math.min(180 / logoImg.width, 84 / logoImg.height, 1);
      const w = logoImg.width * scale;
      const h = logoImg.height * scale;
      ctx.drawImage(logoImg, CARD_W - padX - w, 64, w, h);
    }

    ctx.fillStyle = card.textColor;
    ctx.font = `700 48px ${fontFamily}`;
    ctx.fillText(card.fullName || 'Your Name', padX, topY);
    topY += 44;

    ctx.fillStyle = card.accentColor;
    ctx.font = `600 26px ${fontFamily}`;
    ctx.fillText(card.designation || 'Job Title / Designation', padX, topY);
    topY += 48;

    ctx.fillStyle = card.textColor;
    ctx.globalAlpha = 0.85;
    ctx.font = `600 24px ${fontFamily}`;
    ctx.fillText(card.businessName || 'Business Name', padX, topY);
    ctx.globalAlpha = 1;

    const details = [
      card.email ? `Email: ${card.email}` : '',
      card.phone ? `Phone: ${card.phone}` : '',
      card.website ? `Web: ${card.website}` : '',
      card.address ? `Address: ${card.address}` : '',
    ].filter(Boolean);

    let detailY = 368;
    ctx.fillStyle = card.textColor;
    ctx.globalAlpha = 0.88;
    ctx.font = `400 22px ${fontFamily}`;
    for (const line of details) {
      ctx.fillText(line, padX, detailY);
      detailY += 38;
    }
    ctx.globalAlpha = 1;
  } else {
    // Back side
    ctx.fillStyle = card.accentColor;
    ctx.fillRect(0, 0, CARD_W, 14);
    ctx.fillRect(0, CARD_H - 14, CARD_W, 14);

    let centerY = CARD_H / 2 - 20;
    if (logoImg) {
      const scale = Math.min(220 / logoImg.width, 110 / logoImg.height, 1);
      const w = logoImg.width * scale;
      const h = logoImg.height * scale;
      ctx.drawImage(logoImg, (CARD_W - w) / 2, 130, w, h);
      centerY = 320;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 46px ${fontFamily}`;
    ctx.fillText(card.businessName || 'Business Name', CARD_W / 2, centerY);

    if (card.tagline.trim()) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `400 24px ${fontFamily}`;
      ctx.fillText(card.tagline, CARD_W / 2, centerY + 48);
    }

    if (card.website.trim()) {
      ctx.fillStyle = card.accentColor;
      ctx.font = `600 24px ${fontFamily}`;
      ctx.fillText(card.website, CARD_W / 2, CARD_H - 76);
    }
    ctx.textAlign = 'left';
  }

  return canvas;
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Failed to encode PNG image.'));
        return;
      }
      const buf = await blob.arrayBuffer();
      resolve(new Uint8Array(buf));
    }, 'image/png');
  });
}

export default function BusinessCardMakerTool({ tool }: { tool: ToolDefinition }) {
  const [card, setCard] = useState<BusinessCardData>(() => createSampleCard());
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [busyExport, setBusyExport] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const applyTemplate = (template: BusinessCardTemplateId) => {
    const preset = TEMPLATE_PRESETS[template];
    setCard({
      ...card,
      template,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
    });
  };

  const handleExportPng = async (side: 'front' | 'back') => {
    setBusyExport(true);
    setErrorMessage(null);
    try {
      const canvas = await renderCardSideToCanvas(card, side);
      const bytes = await canvasToPngBytes(canvas);
      const blob = new Blob([bytes.slice().buffer], { type: 'image/png' });
      const stem = sanitizeFilename(card.fullName || card.businessName || 'business-card', 'business-card');
      downloadBlob(blob, `${stem}-${side}-300dpi.png`);
      setStatusMessage(`Exported ${side} PNG (${CARD_W}×${CARD_H} px, 300 DPI).`);
    } catch {
      setErrorMessage('Unable to render PNG business card in this browser.');
    } finally {
      setBusyExport(false);
    }
  };

  const handleExportPdf = async () => {
    setBusyExport(true);
    setErrorMessage(null);
    try {
      const frontCanvas = await renderCardSideToCanvas(card, 'front');
      const backCanvas = await renderCardSideToCanvas(card, 'back');
      const [frontBytes, backBytes] = await Promise.all([
        canvasToPngBytes(frontCanvas),
        canvasToPngBytes(backCanvas),
      ]);
      const pdfBytes = await generateBusinessCardPdf(frontBytes, backBytes);
      const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
      const stem = sanitizeFilename(card.fullName || card.businessName || 'business-card', 'business-card');
      downloadBlob(blob, `${stem}-3.5x2in.pdf`);
      setStatusMessage('Exported 2-page print-ready PDF (3.5" × 2" front + back).');
    } catch {
      setErrorMessage('Unable to generate Business Card PDF.');
    } finally {
      setBusyExport(false);
    }
  };

  const previewFontStyle = { fontFamily: FONT_STACKS[card.font] };

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-5">
        <BusinessDisclaimerBanner text='Standard 3.5" × 2" (1050×600 px at 300 DPI) print-ready business cards rendered locally using HTML5 Canvas and PDF export.' />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCard(createSampleCard());
                setStatusMessage(null);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Load Example
            </button>
            <button
              type="button"
              onClick={() => {
                setCard(createEmptyCard());
                setStatusMessage(null);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyExport}
              onClick={() => void handleExportPng('front')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Front PNG
            </button>
            <button
              type="button"
              disabled={busyExport}
              onClick={() => void handleExportPng('back')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Back PNG
            </button>
            <button
              type="button"
              disabled={busyExport}
              onClick={() => void handleExportPdf()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {busyExport ? 'Exporting…' : 'Export Front + Back PDF'}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-4 lg:col-span-6">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Template & Styling
                </h2>
                <LogoUploadControl
                  logoDataUrl={card.logoDataUrl}
                  onLogoChange={(logoDataUrl) => setCard({ ...card, logoDataUrl })}
                  onError={setErrorMessage}
                  label="Upload Logo"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TEMPLATE_PRESETS) as BusinessCardTemplateId[]).map((tplId) => (
                  <button
                    key={tplId}
                    type="button"
                    onClick={() => applyTemplate(tplId)}
                    className={`min-h-[38px] rounded-lg border px-2 text-xs font-semibold transition ${
                      card.template === tplId
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {TEMPLATE_PRESETS[tplId].label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="bc-font" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Font
                  </label>
                  <select
                    id="bc-font"
                    value={card.font}
                    onChange={(e) => setCard({ ...card, font: e.target.value as BusinessCardFontId })}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="sans">Sans</option>
                    <option value="serif">Serif</option>
                    <option value="mono">Mono</option>
                  </select>
                </div>
                {(
                  [
                    ['Primary', 'primaryColor'],
                    ['Accent', 'accentColor'],
                    ['Background', 'backgroundColor'],
                    ['Text', 'textColor'],
                  ] as const
                ).map(([label, key]) => (
                  <div key={key}>
                    <label htmlFor={`bc-${key}`} className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {label}
                    </label>
                    <input
                      id={`bc-${key}`}
                      type="color"
                      value={card[key]}
                      onChange={(e) => setCard({ ...card, [key]: e.target.value })}
                      className="mt-1 h-[36px] w-full cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Card Details
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    ['Full Name', 'fullName', 'Priya Nair'],
                    ['Designation / Role', 'designation', 'Product Designer'],
                    ['Business Name', 'businessName', 'Loomcraft Studio'],
                    ['Tagline (Back)', 'tagline', 'Design & engineering studio'],
                    ['Email', 'email', 'hello@example.com'],
                    ['Phone', 'phone', '+1 555 0100'],
                    ['Website', 'website', 'example.com'],
                    ['Address / City', 'address', 'Austin, TX'],
                  ] as const
                ).map(([label, field, placeholder]) => (
                  <div key={field}>
                    <label htmlFor={`bc-${field}`} className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {label}
                    </label>
                    <input
                      id={`bc-${field}`}
                      type="text"
                      value={card[field]}
                      onChange={(e) => setCard({ ...card, [field]: e.target.value })}
                      placeholder={placeholder}
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Live Card Preview (3.5&quot; × 2&quot;)
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                  {(['front', 'back'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setActiveSide(side)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition ${
                        activeSide === side
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {side}
                    </button>
                  ))}
                </div>
              </div>

              {activeSide === 'front' ? (
                <div
                  data-testid="business-card-front-preview"
                  style={{
                    ...previewFontStyle,
                    backgroundColor: card.backgroundColor,
                    color: card.textColor,
                  }}
                  className="relative mx-auto flex aspect-[3.5/2] w-full max-w-[490px] flex-col justify-between overflow-hidden rounded-xl border border-slate-200 p-6 shadow-md"
                >
                  {card.template === 'modern-stripe' && (
                    <>
                      <div
                        className="absolute inset-y-0 left-0 w-4"
                        style={{ backgroundColor: card.primaryColor }}
                      />
                      <div
                        className="absolute inset-y-0 left-4 w-1.5"
                        style={{ backgroundColor: card.accentColor }}
                      />
                    </>
                  )}
                  {card.template === 'executive-dark' && (
                    <div
                      className="absolute inset-x-0 bottom-0 h-2"
                      style={{ backgroundColor: card.accentColor }}
                    />
                  )}
                  {card.template === 'minimal-editorial' && (
                    <div
                      className="pointer-events-none absolute inset-2.5 rounded-lg border-2"
                      style={{ borderColor: card.accentColor }}
                    />
                  )}

                  <div className={`flex items-start justify-between gap-3 ${card.template === 'modern-stripe' ? 'pl-5' : ''}`}>
                    <div>
                      <p className="text-xl font-bold leading-tight">
                        {card.fullName || 'Your Name'}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold" style={{ color: card.accentColor }}>
                        {card.designation || 'Job Title / Designation'}
                      </p>
                      <p className="mt-2 text-xs font-semibold opacity-85">
                        {card.businessName || 'Business Name'}
                      </p>
                    </div>
                    {card.logoDataUrl && (
                      <img
                        src={card.logoDataUrl}
                        alt="Card logo"
                        className="max-h-10 max-w-[90px] object-contain"
                      />
                    )}
                  </div>

                  <div className={`space-y-0.5 text-[11px] opacity-85 ${card.template === 'modern-stripe' ? 'pl-5' : ''}`}>
                    {card.email && <p>{card.email}</p>}
                    {card.phone && <p>{card.phone}</p>}
                    {card.website && <p>{card.website}</p>}
                    {card.address && <p>{card.address}</p>}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="business-card-back-preview"
                  style={{
                    ...previewFontStyle,
                    backgroundColor: card.primaryColor,
                    color: '#ffffff',
                  }}
                  className="relative mx-auto flex aspect-[3.5/2] w-full max-w-[490px] flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 p-6 text-center shadow-md"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-1.5"
                    style={{ backgroundColor: card.accentColor }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 h-1.5"
                    style={{ backgroundColor: card.accentColor }}
                  />
                  {card.logoDataUrl && (
                    <img
                      src={card.logoDataUrl}
                      alt="Card logo back"
                      className="mb-3 max-h-12 max-w-[110px] object-contain"
                    />
                  )}
                  <p className="text-xl font-bold">{card.businessName || 'Business Name'}</p>
                  {card.tagline && <p className="mt-1 text-xs opacity-85">{card.tagline}</p>}
                  {card.website && (
                    <p className="mt-4 text-xs font-semibold" style={{ color: card.accentColor }}>
                      {card.website}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
