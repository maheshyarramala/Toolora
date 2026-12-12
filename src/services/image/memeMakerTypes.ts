export type MemeSocialSizeId =
  | 'ig-square'
  | 'ig-portrait'
  | 'ig-story'
  | 'fb-post'
  | 'yt-thumb'
  | 'original';

export interface MemeSocialSizePreset {
  id: MemeSocialSizeId;
  label: string;
  platform: string;
  width: number;
  height: number;
}

/**
 * Builds an export canvas matching the first uploaded photo's aspect ratio.
 * Small sources are scaled up to a 1080px long edge; very large sources are
 * capped at 2048px to keep browser memory and export times reasonable.
 */
export function getOriginalMemeCanvasDimensions(
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return null;
  }

  const longEdge = Math.max(sourceWidth, sourceHeight);
  const scale = longEdge < 1080 ? 1080 / longEdge : Math.min(1, 2048 / longEdge);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

export const MEME_SOCIAL_SIZES: readonly MemeSocialSizePreset[] = [
  { id: 'ig-square', label: 'Instagram Square', platform: 'Instagram / FB', width: 1080, height: 1080 },
  { id: 'ig-portrait', label: 'Instagram Portrait (4:5)', platform: 'Instagram', width: 1080, height: 1350 },
  { id: 'ig-story', label: 'Story / Reel (9:16)', platform: 'IG / FB Story', width: 1080, height: 1920 },
  { id: 'fb-post', label: 'Facebook Feed', platform: 'Facebook', width: 1200, height: 630 },
  { id: 'yt-thumb', label: 'Widescreen / Thumb (16:9)', platform: 'YouTube / FB', width: 1280, height: 720 },
];

export type CollageLayoutId =
  | 'single'
  | 'split-v'
  | 'split-h'
  | 'strip-3'
  | 'hero-2-bottom'
  | 'hero-2-right'
  | 'grid-2x2'
  | 'grid-3x2';

export interface CollageSlotRect {
  /** Normalized 0..1 coordinates within the photo area */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollageLayoutDefinition {
  id: CollageLayoutId;
  label: string;
  slots: readonly CollageSlotRect[];
}

export const COLLAGE_LAYOUTS: readonly CollageLayoutDefinition[] = [
  {
    id: 'single',
    label: '1 Photo (Full)',
    slots: [{ x: 0, y: 0, w: 1, h: 1 }],
  },
  {
    id: 'split-v',
    label: '2 Side-by-Side',
    slots: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
  },
  {
    id: 'split-h',
    label: '2 Stacked',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 },
    ],
  },
  {
    id: 'strip-3',
    label: '3 Vertical Strip',
    slots: [
      { x: 0, y: 0, w: 1, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 1, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 1, h: 1 / 3 },
    ],
  },
  {
    id: 'hero-2-bottom',
    label: 'Hero + 2 Bottom',
    slots: [
      { x: 0, y: 0, w: 1, h: 0.58 },
      { x: 0, y: 0.58, w: 0.5, h: 0.42 },
      { x: 0.5, y: 0.58, w: 0.5, h: 0.42 },
    ],
  },
  {
    id: 'hero-2-right',
    label: 'Hero + 2 Right',
    slots: [
      { x: 0, y: 0, w: 0.58, h: 1 },
      { x: 0.58, y: 0, w: 0.42, h: 0.5 },
      { x: 0.58, y: 0.5, w: 0.42, h: 0.5 },
    ],
  },
  {
    id: 'grid-2x2',
    label: '4 Grid (2×2)',
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: 'grid-3x2',
    label: '6 Grid (3×2)',
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 0, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
    ],
  },
];

export interface MemePhotoSlotState {
  mediaType?: 'image' | 'video';
  imageDataUrl: string | null;
  videoObjectUrl?: string | null;
  videoDuration?: number;
  muted?: boolean;
  fileName?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  zoom: number; // 1..3
  rotation?: number; // degrees, normalized to 0..359
  flipX?: boolean;
  flipY?: boolean;
  panX: number; // -100..100
  panY: number; // -100..100
  fit: 'cover' | 'contain';
  brightness: number; // -50..50
  contrast: number; // -50..50
  placeholderColor: string;
  placeholderLabel: string;
  hidden?: boolean;
  locked?: boolean;
}

export interface MemeTextLayer {
  id: string;
  text: string;
  /** Normalized 0..1 center X and center Y on canvas */
  x: number;
  y: number;
  /** Normalized 0.15..0.98 max box width */
  maxWidth: number;
  fontFamily: string;
  fontSize: number; // px on 1080-scale canvas
  rotation?: number; // degrees, clockwise
  fontWeight: '400' | '600' | '700' | '800';
  italic: boolean;
  align: 'left' | 'center' | 'right';
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadowEnabled: boolean;
  backgroundColor: string; // 'transparent' or hex
  backgroundPadding: number;
  backgroundRadius: number;
  lineHeight: number; // 1.1..2.0 (Telugu benefits from 1.35+)
  uppercase: boolean;
  /** Optional accent color used for `**highlighted**` keywords inside text */
  highlightColor?: string;
  /** Optional Video Mode timing (seconds) so captions appear at exact moments */
  startSec?: number;
  endSec?: number;
  hidden?: boolean;
  locked?: boolean;
}

export interface MemeBadgeLayer {
  id: string;
  text: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  fontFamily: string;
  fontSize: number;
  textColor: string;
  backgroundColor: string;
  borderRadius: number;
  paddingX: number;
  paddingY: number;
  accentStripeColor?: string;
  hidden?: boolean;
  locked?: boolean;
}

export interface MemeStickerLayer {
  id: string;
  kind: 'emoji' | 'circle' | 'arrow' | 'image';
  content: string; // emoji char or label
  imageDataUrl?: string;
  stickerBorder?: boolean;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  size: number; // px
  color: string;
  rotation: number; // degrees
  hidden?: boolean;
  locked?: boolean;
}

export type GradientOverlayPreset =
  | 'none'
  | 'bottom-dark'
  | 'top-dark'
  | 'top-bottom'
  | 'full-tint'
  | 'brand-bottom';

export type LogoCornerPreset =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center'
  | 'custom';

export type LogoBackdropStyle = 'none' | 'circle-light' | 'circle-dark' | 'pill-light' | 'pill-dark';

export interface MemeLogoConfig {
  imageDataUrl: string | null;
  fileName?: string;
  position: LogoCornerPreset;
  customX: number; // 0..1 when position === 'custom'
  customY: number; // 0..1 when position === 'custom'
  sizePercent: number; // 5..35 of canvas min side
  opacity: number; // 0.1..1
  marginPx: number;
  backdrop: LogoBackdropStyle;
  hidden?: boolean;
  locked?: boolean;
}

export interface MemeFooterBarConfig {
  enabled: boolean;
  pageName: string;
  handle: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  platforms: Array<'instagram' | 'facebook' | 'youtube' | 'x'>;
  heightPx: number;
}

export interface MemeBrandKit {
  pageName: string;
  handle: string;
  accentColor: string;
  footerBgColor: string;
  footerTextColor: string;
  defaultTeluguFont: string;
  defaultEnglishFont: string;
  logo: MemeLogoConfig;
  platforms: Array<'instagram' | 'facebook' | 'youtube' | 'x'>;
}

export interface MemeNewsTickerConfig {
  enabled: boolean;
  label: string;
  text: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  speedPxPerSec: number;
  heightPx: number;
}

export interface MemeVideoSettings {
  durationSec: number; // 2..60
  trimStartSec: number;
  trimEndSec: number;
  fps: 24 | 30;
  keepVideoAudio: boolean;
  bgAudioUrl: string | null;
  bgAudioName?: string;
  bgAudioVolume: number; // 0..1
}

export type MemeDrawingKind = 'pen' | 'arrow' | 'circle' | 'rectangle' | 'highlight';

export interface MemeDrawingPoint {
  x: number;
  y: number;
}

export interface MemeDrawingLayer {
  id: string;
  kind: MemeDrawingKind;
  points: MemeDrawingPoint[];
  color: string;
  width: number;
}

export type MemePrivacyMaskMode = 'blur' | 'pixelate';

export interface MemePrivacyMask {
  id: string;
  mode: MemePrivacyMaskMode;
  /** Normalized top-left position and size on the canvas. */
  x: number;
  y: number;
  w: number;
  h: number;
  intensity: number; // 1..5
}

export interface MemeDocumentState {
  templateId: string;
  sizeId: MemeSocialSizeId;
  width: number;
  height: number;
  backgroundColor: string;
  layoutId: CollageLayoutId;
  photoAreaTop: number; // normalized 0..0.4 (allows top caption bar)
  photoAreaBottom: number; // normalized 0.6..1 (allows bottom news/caption bar)
  collageGap: number; // px
  collagePadding: number; // px
  slotRadius: number; // px
  slots: MemePhotoSlotState[];
  gradientPreset: GradientOverlayPreset;
  gradientColor: string;
  gradientOpacity: number; // 0..1
  textLayers: MemeTextLayer[];
  badges: MemeBadgeLayer[];
  stickers: MemeStickerLayer[];
  /** Optional for backward compatibility with saved templates created before drawing tools. */
  drawings?: MemeDrawingLayer[];
  /** Optional privacy masks for old saved templates. */
  privacyMasks?: MemePrivacyMask[];
  logo: MemeLogoConfig;
  footerBar: MemeFooterBarConfig;
  newsTicker?: MemeNewsTickerConfig;
  videoSettings?: MemeVideoSettings;
}

export type MemeTemplateCategory = 'meme' | 'news' | 'info' | 'video';

export interface MemeTemplatePreset {
  id: string;
  name: string;
  language: 'English' | 'Telugu' | 'Bilingual';
  category: MemeTemplateCategory;
  description: string;
  accentPreview: string;
  isVideoRecommended?: boolean;
  createState: () => MemeDocumentState;
}
