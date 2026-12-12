import { useRef } from 'react';
import {
  ArrowLeftRight,
  FlipHorizontal,
  FlipVertical,
  Film,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MemePhotoSlotState } from '../../../services/image/memeMakerTypes';

interface MemePhotosPanelProps {
  mode: 'photo' | 'video';
  slots: MemePhotoSlotState[];
  isUploading: boolean;
  onUploadSingleSlot: (slotIndex: number, file: File) => void;
  onUploadMultipleSlots: (files: FileList) => void;
  onUpdateSlot: (slotIndex: number, patch: Partial<MemePhotoSlotState>, commitHistory?: boolean) => void;
  onClearSlot: (slotIndex: number) => void;
  onSwapSlots: (indexA: number, indexB: number) => void;
}

const ACCEPT_MEDIA =
  'image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm,video/quicktime,video/ogg';

export function MemePhotosPanel({
  mode,
  slots,
  isUploading,
  onUploadSingleSlot,
  onUploadMultipleSlots,
  onUpdateSlot,
  onClearSlot,
  onSwapSlots,
}: MemePhotosPanelProps) {
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const filledCount = slots.filter((s) => Boolean(s.imageDataUrl || s.videoObjectUrl)).length;

  return (
    <div className="space-y-4">
      {/* Batch multi-media upload */}
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/40">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'video' ? 'Collage Media' : 'Collage Photos'} ({filledCount}/{slots.length})
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {mode === 'video'
                ? `Upload MP4/WebM/MOV video clips or photos into 1–${slots.length} slots.`
                : `Select 1–${slots.length} photos (or drop a video clip to switch to Video Mode).`}
            </p>
          </div>
          <button
            type="button"
            disabled={isUploading}
            onClick={() => batchInputRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isUploading ? 'Loading…' : mode === 'video' ? 'Add Media' : 'Add Photos'}</span>
          </button>
          <input
            ref={batchInputRef}
            type="file"
            accept={ACCEPT_MEDIA}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadMultipleSlots(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>

      {/* Per-slot controls */}
      <div className="space-y-3">
        {slots.map((slot, idx) => {
          const isVideo = slot.mediaType === 'video' && Boolean(slot.videoObjectUrl);
          const hasMedia = Boolean(slot.imageDataUrl || slot.videoObjectUrl);
          return (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2.5">
                {/* Thumbnail */}
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                  {slot.imageDataUrl ? (
                    <img
                      src={slot.imageDataUrl}
                      alt={slot.placeholderLabel}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      {isVideo ? <Film className="h-5 w-5 text-rose-500" /> : <ImagePlus className="h-5 w-5" />}
                    </div>
                  )}
                  {isVideo && (
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-rose-600 px-1 text-[8px] font-bold text-white">
                      VID
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Slot {idx + 1}: {slot.fileName ?? slot.placeholderLabel}
                    </span>
                    {isVideo && typeof slot.videoDuration === 'number' && (
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-rose-600 dark:text-rose-400">
                        {slot.videoDuration.toFixed(1)}s
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                      <Upload className="h-3 w-3" />
                      <span>{hasMedia ? 'Replace' : 'Photo / Video'}</span>
                      <input
                        type="file"
                        accept={ACCEPT_MEDIA}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onUploadSingleSlot(idx, file);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>

                    {isVideo && (
                      <button
                        type="button"
                        onClick={() => onUpdateSlot(idx, { muted: !slot.muted }, true)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {slot.muted ? <VolumeX className="h-3 w-3 text-red-500" /> : <Volume2 className="h-3 w-3" />}
                        <span>{slot.muted ? 'Muted' : 'Audio'}</span>
                      </button>
                    )}

                    {slots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onSwapSlots(idx, (idx + 1) % slots.length)}
                        title={`Swap with Slot ${((idx + 1) % slots.length) + 1}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        <span>Swap</span>
                      </button>
                    )}

                    {hasMedia && (
                      <button
                        type="button"
                        onClick={() => onClearSlot(idx)}
                        aria-label={`Clear slot ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {hasMedia && (
                <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex rounded-md border border-slate-200 p-0.5 dark:border-slate-700">
                      {(['cover', 'contain'] as const).map((fitMode) => (
                        <button
                          key={fitMode}
                          type="button"
                          onClick={() => onUpdateSlot(idx, { fit: fitMode }, true)}
                          className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${
                            slot.fit === fitMode
                              ? 'bg-slate-900 text-white dark:bg-blue-600'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {fitMode === 'cover' ? 'Fill (Cover)' : 'Fit Inside'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSlot(
                          idx,
                          { zoom: 1, rotation: 0, flipX: false, flipY: false, panX: 0, panY: 0, brightness: 0, contrast: 0, fit: 'cover' },
                          true,
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateSlot(idx, { rotation: (((slot.rotation ?? 0) + 270) % 360) }, true)}
                      aria-label={`Rotate slot ${idx + 1} left`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" /> Rotate left
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSlot(idx, { rotation: (((slot.rotation ?? 0) + 90) % 360) }, true)}
                      aria-label={`Rotate slot ${idx + 1} right`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RotateCw className="h-3 w-3" /> Rotate right
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(slot.flipX)}
                      onClick={() => onUpdateSlot(idx, { flipX: !slot.flipX }, true)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${slot.flipX ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}
                    >
                      <FlipHorizontal className="h-3 w-3" /> Flip H
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(slot.flipY)}
                      onClick={() => onUpdateSlot(idx, { flipY: !slot.flipY }, true)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${slot.flipY ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}
                    >
                      <FlipVertical className="h-3 w-3" /> Flip V
                    </button>
                    <span className="px-1 text-[10px] text-slate-500">{((slot.rotation ?? 0) % 360)}°</span>
                  </div>

                  <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11px] leading-relaxed text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                    <strong>Adjust directly on the canvas:</strong> drag the photo with one finger (or mouse) to reposition it. Pinch with two fingers to resize the photo inside its frame. No zoom or pan sliders needed.
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-0.5 text-[11px]">
                      <span className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Brightness</span>
                        <span className="font-mono tabular-nums">
                          {slot.brightness > 0 ? `+${slot.brightness}` : slot.brightness}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={slot.brightness}
                        onChange={(e) => onUpdateSlot(idx, { brightness: Number(e.target.value) }, false)}
                        onMouseUp={() => onUpdateSlot(idx, {}, true)}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <label className="block space-y-0.5 text-[11px]">
                    <span className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Contrast</span>
                      <span className="font-mono tabular-nums">
                        {slot.contrast > 0 ? `+${slot.contrast}` : slot.contrast}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={slot.contrast}
                      onChange={(e) => onUpdateSlot(idx, { contrast: Number(e.target.value) }, false)}
                      onMouseUp={() => onUpdateSlot(idx, {}, true)}
                      className="w-full accent-blue-600"
                    />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
