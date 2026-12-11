import { Eraser, Info, PenTool, Type, Upload } from 'lucide-react';
import {
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { FileUploader, ToolWorkspace } from '../../components/engine';
import { PdfOutputPreview } from '../../components/pdf/PdfOutputPreview';
import { PdfPageCanvas } from '../../components/pdf/PdfPageCanvas';
import { useProcessingLifecycle } from '../../hooks/useProcessingLifecycle';
import { useSinglePdfSource } from '../../hooks/useSinglePdfSource';
import {
  createBlobOutput,
  generateOutputFilename,
  readFileAsArrayBuffer,
  readFileAsDataUrl,
} from '../../services/fileService';
import { validateFiles } from '../../services/fileValidationService';
import { signPdfDocument } from '../../services/pdf/pdfManipulationService';
import {
  SIGNATURE_IMAGE_VALIDATION,
  SINGLE_PDF_VALIDATION,
} from '../../services/pdf/pdfValidationPreset';
import type { ToolDefinition } from '../../types/tool';

type SignatureMode = 'draw' | 'type' | 'upload';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function renderTypedSignatureToDataUrl(text: string, colorHex: string): string | null {
  const clean = text.trim();
  if (!clean) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = colorHex;
  ctx.font = 'italic 68px "Brush Script MT", "Segoe Script", "Apple Chancery", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, canvas.width / 2, canvas.height / 2, canvas.width - 40);
  return canvas.toDataURL('image/png');
}

export default function PdfSignerTool({ tool }: { tool: ToolDefinition }) {
  const [mode, setMode] = useState<SignatureMode>('draw');
  const [inkColor, setInkColor] = useState('#1e3a8a');
  const [typedName, setTypedName] = useState('');
  const [sigPreviewUrl, setSigPreviewUrl] = useState<string | null>(null);
  const [sigBytes, setSigBytes] = useState<Uint8Array | null>(null);
  const [sigMime, setSigMime] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [targetPage, setTargetPage] = useState(1);
  const [xPercent, setXPercent] = useState(60);
  const [yPercent, setYPercent] = useState(78);
  const [widthPercent, setWidthPercent] = useState(28);
  const [outputBytes, setOutputBytes] = useState<Uint8Array | null>(null);

  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const hasStrokesRef = useRef(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const lifecycle = useProcessingLifecycle({
    validation: SINGLE_PDF_VALIDATION,
    multiple: false,
  });

  const activeFile = lifecycle.files[0];
  const pdfSource = useSinglePdfSource(activeFile);

  const safeTargetPage = Math.max(1, Math.min(Math.max(1, pdfSource.pageCount), targetPage));

  const updateTypedSignature = (nextText: string, nextColor: string) => {
    const dataUrl = renderTypedSignatureToDataUrl(nextText, nextColor);
    if (!dataUrl) {
      setSigPreviewUrl(null);
      setSigBytes(null);
      return;
    }
    setSigPreviewUrl(dataUrl);
    setSigBytes(dataUrlToUint8Array(dataUrl));
    setSigMime('image/png');
  };

  const getCanvasPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(event.pointerId);
    const pt = getCanvasPoint(event);
    isDrawingRef.current = true;
    hasStrokesRef.current = true;

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(event);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = drawCanvasRef.current;
    if (!canvas || !hasStrokesRef.current) return;
    const dataUrl = canvas.toDataURL('image/png');
    setSigPreviewUrl(dataUrl);
    setSigBytes(dataUrlToUint8Array(dataUrl));
    setSigMime('image/png');
  };

  const handleClearDraw = () => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    hasStrokesRef.current = false;
    setSigPreviewUrl(null);
    setSigBytes(null);
  };

  const handleUploadSignature = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    const check = await validateFiles([file], [], SIGNATURE_IMAGE_VALIDATION);
    const accepted = check.accepted[0];
    if (!accepted) {
      setUploadError(check.errors[0]?.message ?? 'Please upload a valid PNG or JPEG image.');
      return;
    }

    const [buffer, dataUrl] = await Promise.all([
      readFileAsArrayBuffer(file),
      readFileAsDataUrl(file),
    ]);
    const mime: 'image/png' | 'image/jpeg' =
      accepted.detectedFormat === 'JPEG' || file.type === 'image/jpeg'
        ? 'image/jpeg'
        : 'image/png';
    setSigBytes(new Uint8Array(buffer));
    setSigMime(mime);
    setSigPreviewUrl(dataUrl);
  };

  const handleOverlayClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const clickY = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    setXPercent(Math.max(0, Math.min(100 - widthPercent, Math.round(clickX - widthPercent / 2))));
    setYPercent(Math.max(0, Math.min(92, Math.round(clickY - 4))));
  };

  const handleSign = () => {
    if (!pdfSource.bytes || !activeFile || !sigBytes) return;
    const sourceBytes = pdfSource.bytes;
    const baseName = activeFile.name;
    const signatureImageBytes = sigBytes;
    const signatureMimeType = sigMime;

    void lifecycle.startProcessing(async ({ reportProgress, signal }) => {
      const signed = await signPdfDocument(
        sourceBytes,
        {
          signatureImageBytes,
          signatureMimeType,
          pageNumber: safeTargetPage,
          xRatio: xPercent / 100,
          yRatio: yPercent / 100,
          widthRatio: widthPercent / 100,
        },
        reportProgress,
        signal,
      );
      setOutputBytes(signed.bytes);
      return [
        createBlobOutput(new Uint8Array(signed.bytes), {
          label: 'Signed PDF',
          fileName: generateOutputFilename(baseName, 'signed', '.pdf'),
          mimeType: 'application/pdf',
          kind: 'file',
          metadata: {
            'Signed page': safeTargetPage,
            'Total pages': signed.pageCount,
          },
        }),
      ];
    });
  };

  const handleReset = () => {
    lifecycle.resetWorkspace();
    handleClearDraw();
    setTypedName('');
    setUploadError(null);
    setOutputBytes(null);
    setTargetPage(1);
    setXPercent(60);
    setYPercent(78);
    setWidthPercent(28);
  };

  const inputPanel = (
    <div className="space-y-5">
      <FileUploader
        files={lifecycle.files}
        onFilesSelected={(incoming) => {
          setOutputBytes(null);
          setTargetPage(1);
          void lifecycle.addFiles(incoming);
        }}
        onRemoveFile={(id) => {
          lifecycle.removeFile(id);
          setOutputBytes(null);
        }}
        onClearAll={handleReset}
        validationRules={SINGLE_PDF_VALIDATION}
        validationErrors={lifecycle.validationErrors}
        validationWarnings={lifecycle.validationWarnings}
        multiple={false}
        isValidating={lifecycle.status === 'validating'}
        title="Select a PDF document to sign"
      />

      {/* Explicit Legal Distinction Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        <p>
          <strong>Visual electronic signature only:</strong> This tool embeds your drawn, typed, or uploaded signature image directly onto the PDF page locally in your browser. It does not generate a certificate-authority (PKI) cryptographic digital signature.
        </p>
      </div>

      {pdfSource.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {pdfSource.error}
        </div>
      )}

      {/* Interactive Page Placement Preview */}
      {pdfSource.bytes && pdfSource.pageCount > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                Signature Placement Preview (Page {safeTargetPage} of {pdfSource.pageCount})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click anywhere on the page to position your signature, or fine-tune with the sliders.
              </p>
            </div>
            {pdfSource.pageCount > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="signer-page-select" className="font-semibold text-slate-600 dark:text-slate-400">
                  Page
                </label>
                <select
                  id="signer-page-select"
                  value={safeTargetPage}
                  onChange={(e) => setTargetPage(Number.parseInt(e.target.value, 10))}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {Array.from({ length: pdfSource.pageCount }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Page {i + 1}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <PdfPageCanvas
            pdfBytes={pdfSource.bytes}
            pageNumber={safeTargetPage}
            fitMode="width"
            maxWidthPx={680}
            overlay={
              <div
                onClick={handleOverlayClick}
                role="button"
                tabIndex={0}
                aria-label="Click on page to place signature"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') setXPercent((v) => Math.max(0, v - 2));
                  if (e.key === 'ArrowRight') setXPercent((v) => Math.min(95, v + 2));
                  if (e.key === 'ArrowUp') setYPercent((v) => Math.max(0, v - 2));
                  if (e.key === 'ArrowDown') setYPercent((v) => Math.min(95, v + 2));
                }}
                className="relative h-full w-full cursor-crosshair"
              >
                {sigPreviewUrl && (
                  <div
                    className="pointer-events-none absolute rounded border-2 border-dashed border-indigo-600 bg-indigo-50/20 p-0.5"
                    style={{
                      left: `${xPercent}%`,
                      top: `${yPercent}%`,
                      width: `${widthPercent}%`,
                    }}
                  >
                    <img
                      src={sigPreviewUrl}
                      alt="Signature placement preview"
                      className="block h-auto w-full object-contain"
                    />
                  </div>
                )}
              </div>
            }
          />
        </div>
      )}

      {outputBytes && lifecycle.outputs.length > 0 && (
        <PdfOutputPreview
          bytes={outputBytes}
          pageCount={pdfSource.pageCount}
          title="Signed PDF Output Preview"
        />
      )}
    </div>
  );

  const configPanel = (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
          Create Signature
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Draw with mouse or touch, type your name, or upload a signature image.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Signature input method">
        {[
          { id: 'draw' as const, label: 'Draw', icon: PenTool },
          { id: 'type' as const, label: 'Type', icon: Type },
          { id: 'upload' as const, label: 'Upload', icon: Upload },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => {
                setMode(tab.id);
                setUploadError(null);
                if (tab.id === 'type') {
                  updateTypedSignature(typedName, inkColor);
                }
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                mode === tab.id
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {mode === 'draw' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="draw-ink-color" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ink color
            </label>
            <div className="flex items-center gap-2">
              <input
                id="draw-ink-color"
                type="color"
                value={inkColor}
                onChange={(e) => setInkColor(e.target.value)}
                className="h-7 w-9 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={handleClearDraw}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
          </div>

          <canvas
            ref={drawCanvasRef}
            width={520}
            height={170}
            aria-label="Signature drawing pad"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="h-32 w-full touch-none rounded-lg border border-slate-300 bg-white dark:border-slate-700"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Draw directly inside the white pad above using your mouse, stylus, or finger.
          </p>
        </div>
      )}

      {mode === 'type' && (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="typed-signature-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Type your signature
            </label>
            <input
              id="typed-signature-input"
              type="text"
              value={typedName}
              onChange={(e) => {
                setTypedName(e.target.value);
                updateTypedSignature(e.target.value, inkColor);
              }}
              placeholder="Alex Morgan"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center justify-between">
            <label htmlFor="typed-ink-color" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ink color
            </label>
            <input
              id="typed-ink-color"
              type="color"
              value={inkColor}
              onChange={(e) => {
                setInkColor(e.target.value);
                updateTypedSignature(typedName, e.target.value);
              }}
              className="h-7 w-9 cursor-pointer rounded border border-slate-300 dark:border-slate-700"
            />
          </div>
          {sigPreviewUrl && (
            <div className="rounded-lg border border-slate-200 bg-white p-2">
              <img src={sigPreviewUrl} alt="Typed signature preview" className="mx-auto h-14 object-contain" />
            </div>
          )}
        </div>
      )}

      {mode === 'upload' && (
        <div className="space-y-2.5">
          <input
            ref={uploadInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
            onChange={(e) => void handleUploadSignature(e)}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Choose PNG or JPEG Signature
          </button>
          {uploadError && (
            <p role="alert" className="text-xs text-rose-700 dark:text-rose-400">
              {uploadError}
            </p>
          )}
          {sigPreviewUrl && (
            <div className="rounded-lg border border-slate-200 bg-white p-2">
              <img src={sigPreviewUrl} alt="Uploaded signature preview" className="mx-auto h-16 object-contain" />
            </div>
          )}
        </div>
      )}

      {/* Placement & Size Sliders */}
      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Position &amp; Size
        </p>
        <div>
          <label htmlFor="sig-x" className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span>Horizontal position</span>
            <span>{xPercent}%</span>
          </label>
          <input
            id="sig-x"
            type="range"
            min={0}
            max={90}
            value={xPercent}
            onChange={(e) => setXPercent(Number.parseInt(e.target.value, 10))}
            className="mt-1 w-full accent-indigo-600"
          />
        </div>
        <div>
          <label htmlFor="sig-y" className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span>Vertical position</span>
            <span>{yPercent}%</span>
          </label>
          <input
            id="sig-y"
            type="range"
            min={0}
            max={92}
            value={yPercent}
            onChange={(e) => setYPercent(Number.parseInt(e.target.value, 10))}
            className="mt-1 w-full accent-indigo-600"
          />
        </div>
        <div>
          <label htmlFor="sig-width" className="flex justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
            <span>Signature width</span>
            <span>{widthPercent}%</span>
          </label>
          <input
            id="sig-width"
            type="range"
            min={10}
            max={65}
            value={widthPercent}
            onChange={(e) => setWidthPercent(Number.parseInt(e.target.value, 10))}
            className="mt-1 w-full accent-indigo-600"
          />
        </div>
      </div>
    </div>
  );

  return (
    <ToolWorkspace
      tool={tool}
      inputPanel={inputPanel}
      configPanel={configPanel}
      status={lifecycle.status}
      progress={lifecycle.progress}
      error={lifecycle.error}
      outputs={lifecycle.outputs}
      primaryActionLabel="Sign & Export PDF"
      primaryActionDisabled={!pdfSource.bytes || !sigBytes}
      supportsCancel
      supportsZipDownload={false}
      onPrimaryAction={handleSign}
      onCancel={lifecycle.cancelProcessing}
      onRetry={handleSign}
      onReset={handleReset}
      onRemoveOutput={lifecycle.removeOutput}
    />
  );
}
