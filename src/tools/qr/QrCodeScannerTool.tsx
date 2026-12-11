import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  classifyDecodedPayload,
  decodeQrFromImageData,
  decodeQrFromImageFile,
} from '../../services/qr/qrBarcodeService';
import type { ToolWorkspaceProps } from '../../types/tool';

type ScanTab = 'image' | 'camera';
type FacingMode = 'environment' | 'user';

function mapCameraError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera access was denied by your browser or operating system. You can grant permission in browser settings or use the Upload Image tab instead.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No camera was detected on this device. Use the Upload Image tab to decode a QR code from a photo or screenshot.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'The camera is currently in use by another application or tab. Close the other app and try again.';
    }
    if (name === 'OverconstrainedError') {
      return 'The requested camera lens is unavailable on this device. Try switching between Rear and Front camera.';
    }
  }
  return err instanceof Error
    ? err.message
    : 'Unable to start the local camera. You can still decode QR codes using the Upload Image tab.';
}

export const QrCodeScannerTool: React.FC<ToolWorkspaceProps> = ({ tool }) => {
  const [activeTab, setActiveTab] = useState<ScanTab>('image');
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');

  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [scanSourceLabel, setScanSourceLabel] = useState<string>('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  // Guarantee camera tracks are released on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Run local video-frame QR decoding loop strictly while cameraActive is true
  useEffect(() => {
    if (!cameraActive) return;
    let active = true;
    const scanCanvas = document.createElement('canvas');

    const loop = () => {
      if (!active || !streamRef.current) return;
      const video = videoRef.current;

      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
        const width = Math.max(1, Math.round(video.videoWidth * scale));
        const height = Math.max(1, Math.round(video.videoHeight * scale));

        if (scanCanvas.width !== width || scanCanvas.height !== height) {
          scanCanvas.width = width;
          scanCanvas.height = height;
        }

        const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const found = decodeQrFromImageData(imageData.data, width, height);
          if (found) {
            active = false;
            setDecodedText(found);
            setScanSourceLabel('Local Camera Frame');
            setStatusError(null);
            stopCamera();
            return;
          }
        }
      }

      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      scanCanvas.width = 0;
      scanCanvas.height = 0;
    };
  }, [cameraActive, stopCamera]);

  const startCamera = useCallback(
    async (requestedFacing: FacingMode = facingMode) => {
      stopCamera();
      setStatusError(null);
      setDecodedText(null);

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setStatusError(
          'Live camera scanning requires a secure HTTPS context (or localhost). Please use the Upload Image tab instead.',
        );
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setStatusError(
          'Your browser does not support camera capture via MediaDevices. Use the Upload Image tab to decode QR codes locally.',
        );
        return;
      }

      setCameraStarting(true);
      try {
        // Strictly request video only — never audio/microphone
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: requestedFacing } },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch {
            // Autoplay may resolve asynchronously in some browsers/environments
          }
        }
        setCameraActive(true);
        setCameraStarting(false);
      } catch (err) {
        stopCamera();
        setStatusError(mapCameraError(err));
      }
    },
    [facingMode, stopCamera],
  );

  const handleTabChange = (next: ScanTab) => {
    if (next !== 'camera') {
      stopCamera();
    }
    setActiveTab(next);
    setStatusError(null);
  };

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setIsReadingFile(true);
    setStatusError(null);
    setDecodedText(null);
    try {
      const result = await decodeQrFromImageFile(file);
      if (result.ok && result.value) {
        setDecodedText(result.value);
        setScanSourceLabel(`Uploaded Image: ${file.name}`);
      } else {
        setStatusError(result.error ?? 'No QR code detected in the uploaded image.');
      }
    } finally {
      setIsReadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCopyResult = async () => {
    if (!decodedText) return;
    try {
      await navigator.clipboard.writeText(decodedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleReset = () => {
    stopCamera();
    setDecodedText(null);
    setScanSourceLabel('');
    setStatusError(null);
  };

  const classification = decodedText ? classifyDecodedPayload(decodedText) : null;

  return (
    <ToolWorkspace tool={tool} onReset={handleReset}>
      <div className="space-y-6">
        {/* Privacy banner */}
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          <p>
            <strong>100% Local Scanning:</strong> Uploaded images and live camera frames are
            decoded purely in your browser using JavaScript. Camera access is never started
            automatically, microphone access is never requested, and scanned links are never opened
            without your click.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="QR scan mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'image'}
            onClick={() => handleTabChange('image')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
              activeTab === 'image'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload QR Image
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'camera'}
            onClick={() => handleTabChange('camera')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
              activeTab === 'camera'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Live Camera Scan
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            {activeTab === 'image' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  void handleImageFile(dropped);
                }}
                className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/20'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <Upload className="w-9 h-9 mx-auto text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Drop a QR code image here or browse from your device
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Supports PNG, JPG, WebP, and GIF up to 15 MB. Verified by file signature locally.
                </p>
                <div className="mt-4">
                  <input
                    ref={fileInputRef}
                    id="qr-image-upload"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleImageFile(e.target.files?.[0])}
                    className="sr-only"
                  />
                  <label
                    htmlFor="qr-image-upload"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {isReadingFile ? 'Decoding Image...' : 'Select QR Image'}
                  </label>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Local Camera Scanner
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Click Start Camera to grant temporary video-only access. Camera stops
                      immediately once a QR code is decoded or when you leave this page.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!cameraActive ? (
                    <button
                      type="button"
                      disabled={cameraStarting}
                      onClick={() => void startCamera(facingMode)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {cameraStarting ? 'Starting Camera...' : 'Start Camera'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-4 py-2 transition-colors"
                    >
                      <CameraOff className="w-3.5 h-3.5" />
                      Stop Camera
                    </button>
                  )}

                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setFacingMode('environment');
                        if (cameraActive) void startCamera('environment');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                        facingMode === 'environment'
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Rear Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFacingMode('user');
                        if (cameraActive) void startCamera('user');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                        facingMode === 'user'
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Front Camera
                    </button>
                  </div>
                </div>

                <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-200 dark:border-slate-800">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                  />
                  {!cameraActive && (
                    <div className="text-center p-6 space-y-2">
                      <Camera className="w-8 h-8 mx-auto text-slate-500" />
                      <p className="text-xs text-slate-400">
                        Camera is currently off. Click <strong>Start Camera</strong> above to begin
                        scanning.
                      </p>
                    </div>
                  )}
                  {cameraActive && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <div className="w-48 h-48 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {statusError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusError}</span>
              </div>
            )}
          </div>

          {/* Decoded Output Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Decoded Output
                </h3>
                {classification && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      classification.kind === 'unsafe-scheme'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                    }`}
                  >
                    {classification.label}
                  </span>
                )}
              </div>

              {decodedText ? (
                <div className="space-y-3">
                  {scanSourceLabel && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{scanSourceLabel}</p>
                  )}

                  <pre className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs font-mono text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-all max-h-60 overflow-y-auto">
                    {decodedText}
                  </pre>

                  {classification?.warning && (
                    <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{classification.warning}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyResult}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied!' : 'Copy Content'}
                    </button>

                    {classification?.safeHref && (
                      <a
                        href={classification.safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3.5 py-2 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Verified Link
                      </a>
                    )}

                    {activeTab === 'camera' && (
                      <button
                        type="button"
                        onClick={() => void startCamera(facingMode)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3.5 py-2 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Scan Again
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Decoded text or URL content will appear here safely as plain text.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
};

export default QrCodeScannerTool;
