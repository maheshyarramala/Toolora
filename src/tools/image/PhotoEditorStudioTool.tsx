import {
  Canvas,
  Circle,
  FabricImage,
  IText,
  Line,
  PencilBrush,
  Rect,
  filters,
  type FabricObject,
} from 'fabric';
import {
  Circle as CircleIcon,
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  Layers3,
  Minus,
  MoveDown,
  MoveUp,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { downloadBlob, generateOutputFilename, readFileAsDataUrl } from '../../services/fileService';
import { loadImageSource } from '../../services/image/imageLoader';
import { DEFAULT_IMAGE_FILTERS, type ImageFilterConfig } from '../../services/image/imageFilters';
import {
  MAX_PHOTO_EDITOR_OBJECTS,
  PHOTO_CANVAS_PRESETS,
  applyPhotoEditorFiltersInWorker,
  exportPhotoEditorCanvas,
  parsePhotoEditorProject,
  serializePhotoEditorProject,
  validatePhotoEditorDimensions,
} from '../../services/image/photoEditorService';
import {
  getSupportedExportFormats,
  RASTER_ONLY_SINGLE_VALIDATION,
  type SupportedExportMime,
} from '../../services/image/imageValidation';
import { validateFiles } from '../../services/fileValidationService';
import type { ToolDefinition } from '../../types/tool';

type EditorMode = 'select' | 'draw';

interface FilterValues {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  sharpen: number;
}

interface HistoryObjectState {
  object: FabricObject;
  values: Record<string, unknown>;
  text?: string;
  filters?: FabricImage['filters'];
  filterSignature?: string;
}

interface HistoryEntry {
  width: number;
  height: number;
  backgroundColor: string;
  objects: HistoryObjectState[];
}

interface LayerItem {
  index: number;
  label: string;
  visible: boolean;
  active: boolean;
}

const INITIAL_WIDTH = 1080;
const INITIAL_HEIGHT = 1080;
const MAX_HISTORY_STEPS = 40;
const DEFAULT_FILTERS: FilterValues = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  blur: 0,
  sharpen: 0,
};

const FILTER_CONTROLS: Array<{
  key: keyof FilterValues;
  label: string;
  min: number;
  max: number;
}> = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'hue', label: 'Hue', min: -180, max: 180 },
  { key: 'blur', label: 'Blur', min: 0, max: 20 },
  { key: 'sharpen', label: 'Sharpen', min: 0, max: 100 },
];

const SUPPORTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp'];
const PHOTO_UPLOAD_VALIDATION = {
  ...RASTER_ONLY_SINGLE_VALIDATION,
  minFiles: 1,
  maxFiles: 20,
  maxTotalSizeBytes: 80 * 1024 * 1024,
};

function objectLabel(object: FabricObject, index: number): string {
  if (object instanceof FabricImage) return `Image ${index + 1}`;
  if (object instanceof IText) {
    const text = object.text.trim().replace(/\s+/g, ' ');
    return text ? `Text: ${text.slice(0, 28)}` : 'Text';
  }
  if (object.type === 'path') return `Drawing ${index + 1}`;
  return `${object.type} ${index + 1}`;
}

function captureObjectState(object: FabricObject): HistoryObjectState {
  const values: Record<string, unknown> = {};
  for (const property of [
    'left',
    'top',
    'width',
    'height',
    'scaleX',
    'scaleY',
    'angle',
    'opacity',
    'visible',
    'selectable',
    'flipX',
    'flipY',
    'fill',
    'stroke',
    'strokeWidth',
    'rx',
    'ry',
  ]) {
    values[property] = object.get(property);
  }
  return {
    object,
    values,
    ...(object instanceof IText ? { text: object.text } : {}),
    ...(object instanceof FabricImage ? { filters: [...object.filters] } : {}),
    ...(object instanceof FabricImage
      ? { filterSignature: JSON.stringify(object.filters.map((filter) => filter.toObject())) }
      : {}),
  };
}

function filtersForValues(values: FilterValues) {
  const result: FabricImage['filters'] = [];
  if (values.brightness !== 0) result.push(new filters.Brightness({ brightness: values.brightness / 100 }));
  if (values.contrast !== 0) result.push(new filters.Contrast({ contrast: values.contrast / 100 }));
  if (values.saturation !== 0) result.push(new filters.Saturation({ saturation: values.saturation / 100 }));
  if (values.hue !== 0) result.push(new filters.HueRotation({ rotation: values.hue / 360 }));
  if (values.blur > 0) result.push(new filters.Blur({ blur: values.blur / 200 }));
  if (values.sharpen > 0) {
    const amount = (values.sharpen / 100) * 0.8;
    result.push(new filters.Convolute({
      matrix: [0, -amount, 0, -amount, 1 + (amount * 4), -amount, 0, -amount, 0],
    }));
  }
  return result;
}

function workerFilters(imageFilters: FabricImage['filters']): {
  config: ImageFilterConfig;
  remaining: FabricImage['filters'];
} {
  const config = { ...DEFAULT_IMAGE_FILTERS };
  const remaining: FabricImage['filters'] = [];
  for (const filter of imageFilters) {
    if (filter instanceof filters.Brightness) config.brightness = Math.round(filter.brightness * 100);
    else if (filter instanceof filters.Contrast) config.contrast = Math.round(filter.contrast * 100);
    else if (filter instanceof filters.Saturation) config.saturation = Math.round(filter.saturation * 100);
    else if (filter instanceof filters.Blur) config.blur = Math.round(filter.blur * 200);
    else if (filter instanceof filters.Convolute) {
      config.sharpen = Math.round(Math.max(0, Math.min(1, ((filter.matrix[4] - 1) / 3.2))) * 100);
    } else {
      remaining.push(filter);
    }
  }
  return { config, remaining };
}

export default function PhotoEditorStudioTool({ tool }: { tool: ToolDefinition }) {
  const canvasElementRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<Canvas | null>(null);
  const backgroundColorRef = useRef('transparent');
  const historyRef = useRef<HistoryEntry[]>([]);
  const historyIndexRef = useRef(-1);
  const restoringHistoryRef = useRef(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const [canvasReady, setCanvasReady] = useState(false);
  const [mode, setMode] = useState<EditorMode>('select');
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [historyPosition, setHistoryPosition] = useState({ index: -1, length: 0 });
  const [backgroundColor, setBackgroundColor] = useState('transparent');
  const [canvasWidth, setCanvasWidth] = useState(INITIAL_WIDTH);
  const [canvasHeight, setCanvasHeight] = useState(INITIAL_HEIGHT);
  const [customWidth, setCustomWidth] = useState(INITIAL_WIDTH);
  const [customHeight, setCustomHeight] = useState(INITIAL_HEIGHT);
  const [cropBounds, setCropBounds] = useState({ x: 0, y: 0, width: 900, height: 900 });
  const [textValue, setTextValue] = useState('Your text');
  const [shapeColor, setShapeColor] = useState('#4f46e5');
  const [strokeWidth, setStrokeWidth] = useState(6);
  const shapeColorRef = useRef(shapeColor);
  const strokeWidthRef = useRef(strokeWidth);
  const [filterValues, setFilterValues] = useState<FilterValues>(DEFAULT_FILTERS);
  const [exportMime, setExportMime] = useState<SupportedExportMime>('image/png');
  const [exportQuality, setExportQuality] = useState(92);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workerNotice, setWorkerNotice] = useState('');
  const formats = useMemo(() => getSupportedExportFormats(), []);
  const supportedFormats = formats.filter(
    (format) => format.supportedByBrowser && ['image/png', 'image/jpeg', 'image/webp'].includes(format.mime),
  );
  const selectedFormat = supportedFormats.find((format) => format.mime === exportMime) ?? supportedFormats[0];
  const selectedImage = selectedObject instanceof FabricImage ? selectedObject : null;
  const selectedText = selectedObject instanceof IText ? selectedObject : null;
  const canUndo = historyPosition.index > 0;
  const canRedo = historyPosition.index >= 0 && historyPosition.index < historyPosition.length - 1;

  const refreshCanvasState = useCallback((target = canvasRef.current) => {
    if (!target) return;
    const objects = target.getObjects();
    const active = target.getActiveObject() ?? null;
    setSelectedObject(active);
    setLayers(
      objects.map((object, index) => ({
        index,
        label: objectLabel(object, index),
        visible: object.visible,
        active: object === active,
      })).reverse(),
    );
    if (active instanceof FabricImage) {
      const currentFilters = active.filters;
      const values = { ...DEFAULT_FILTERS };
      for (const filter of currentFilters) {
        if (filter instanceof filters.Brightness) values.brightness = Math.round(filter.brightness * 100);
        else if (filter instanceof filters.Contrast) values.contrast = Math.round(filter.contrast * 100);
        else if (filter instanceof filters.Saturation) values.saturation = Math.round(filter.saturation * 100);
        else if (filter instanceof filters.HueRotation) values.hue = Math.round(filter.rotation * 360);
        else if (filter instanceof filters.Blur) values.blur = Math.round(filter.blur * 200);
        else if (filter instanceof filters.Convolute) values.sharpen = 50;
      }
      setFilterValues(values);
    } else {
      setFilterValues(DEFAULT_FILTERS);
    }
  }, []);

  const captureHistory = useCallback((target = canvasRef.current) => {
    if (!target || restoringHistoryRef.current) return;
    const entry: HistoryEntry = {
      width: target.width,
      height: target.height,
      backgroundColor: backgroundColorRef.current,
      objects: target.getObjects().map(captureObjectState),
    };
    const history = historyRef.current.slice(0, historyIndexRef.current + 1);
    const last = history.at(-1);
    if (
      last
      && last.width === entry.width
      && last.height === entry.height
      && last.backgroundColor === entry.backgroundColor
      && last.objects.length === entry.objects.length
      && last.objects.every((item, index) => {
        const next = entry.objects[index];
        return item.object === next.object
          && JSON.stringify(item.values) === JSON.stringify(next.values)
          && item.text === next.text
          && item.filterSignature === next.filterSignature;
      })
    ) return;
    history.push(entry);
    if (history.length > MAX_HISTORY_STEPS) history.shift();
    historyRef.current = history;
    historyIndexRef.current = history.length - 1;
    setHistoryPosition({ index: historyIndexRef.current, length: history.length });
    refreshCanvasState(target);
  }, [refreshCanvasState]);

  useEffect(() => {
    const element = canvasElementRef.current;
    if (!element) return;
    const canvas = new Canvas(element, {
      width: INITIAL_WIDTH,
      height: INITIAL_HEIGHT,
      backgroundColor: 'transparent',
      preserveObjectStacking: true,
      enableRetinaScaling: false,
      selection: true,
    });
    const brush = new PencilBrush(canvas);
    brush.color = shapeColorRef.current;
    brush.width = strokeWidthRef.current;
    canvas.freeDrawingBrush = brush;
    canvasRef.current = canvas;
    historyRef.current = [];
    historyIndexRef.current = -1;

    const changed = () => {
      captureHistory(canvas);
      refreshCanvasState(canvas);
    };
    const selectionChanged = () => refreshCanvasState(canvas);
    canvas.on('object:added', changed);
    canvas.on('object:removed', changed);
    canvas.on('object:modified', changed);
    canvas.on('path:created', changed);
    canvas.on('selection:created', selectionChanged);
    canvas.on('selection:updated', selectionChanged);
    canvas.on('selection:cleared', selectionChanged);
    canvas.on('after:render', () => setCanvasReady(true));
    captureHistory(canvas);
    canvas.requestRenderAll();

    return () => {
      canvas.off();
      canvasRef.current = null;
      void canvas.dispose();
    };
  }, [captureHistory, refreshCanvasState]);

  useEffect(() => {
    shapeColorRef.current = shapeColor;
    strokeWidthRef.current = strokeWidth;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.isDrawingMode = mode === 'draw';
    const brush = canvas.freeDrawingBrush;
    if (brush instanceof PencilBrush) {
      brush.color = shapeColor;
      brush.width = strokeWidth;
    }
  }, [mode, shapeColor, strokeWidth]);

  const importImages = useCallback(async (incoming: File[]) => {
    if (!incoming.length) return;
    setError(null);
    const validation = await validateFiles(incoming, [], PHOTO_UPLOAD_VALIDATION);
    if (validation.accepted.length === 0) {
      setError(validation.errors.map((item) => item.message).join(' '));
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.getObjects().length + validation.accepted.length > MAX_PHOTO_EDITOR_OBJECTS) {
      setError(`The project may contain up to ${MAX_PHOTO_EDITOR_OBJECTS} layers.`);
      return;
    }

    setIsLoading(true);
    try {
      for (const item of validation.accepted) {
        const file = item.file;
        if (!SUPPORTED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
          throw new Error('Use PNG, JPEG, WebP, AVIF, GIF, or BMP images. SVG is not supported in the editor.');
        }
        const decoded = await loadImageSource(file);
        decoded.dispose();
        const dataUrl = await readFileAsDataUrl(file);
        const image = await FabricImage.fromURL(dataUrl, {}, {
          originX: 'center',
          originY: 'center',
        });
        const maxWidth = canvas.width * 0.82;
        const maxHeight = canvas.height * 0.82;
        const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
        image.set({
          left: canvas.width / 2,
          top: canvas.height / 2,
          scaleX: scale,
          scaleY: scale,
          cornerStyle: 'circle',
        });
        canvas.add(image);
        canvas.setActiveObject(image);
      }
      canvas.requestRenderAll();
      captureHistory(canvas);
      refreshCanvasState(canvas);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to open the selected image.');
    } finally {
      setIsLoading(false);
    }
  }, [captureHistory, refreshCanvasState]);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.items ?? [])
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter((file): file is File => Boolean(file));
      if (files.length) {
        event.preventDefault();
        void importImages(files);
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [importImages]);

  const restoreHistory = async (targetIndex: number) => {
    const canvas = canvasRef.current;
    const entry = historyRef.current[targetIndex];
    if (!canvas || !entry || targetIndex < 0 || targetIndex >= historyRef.current.length) return;
    restoringHistoryRef.current = true;
    try {
      const currentObjects = canvas.getObjects();
      if (currentObjects.length) canvas.remove(...currentObjects);
      canvas.setDimensions({ width: entry.width, height: entry.height });
      canvas.backgroundColor = entry.backgroundColor;
      for (const item of entry.objects) {
        for (const [key, value] of Object.entries(item.values)) item.object.set(key, value);
        if (item.text !== undefined && item.object instanceof IText) {
          item.object.set('text', item.text);
          item.object.initDimensions();
        }
        if (item.filters && item.object instanceof FabricImage) {
          item.object.filters = [...item.filters];
          item.object.applyFilters();
        }
        item.object.setCoords();
        canvas.add(item.object);
      }
      canvas.requestRenderAll();
      historyIndexRef.current = targetIndex;
      setHistoryPosition({ index: targetIndex, length: historyRef.current.length });
      setCanvasWidth(entry.width);
      setCanvasHeight(entry.height);
      setCustomWidth(entry.width);
      setCustomHeight(entry.height);
      setBackgroundColor(entry.backgroundColor);
      backgroundColorRef.current = entry.backgroundColor;
      canvas.discardActiveObject();
      refreshCanvasState(canvas);
    } finally {
      restoringHistoryRef.current = false;
    }
  };

  const addObject = (object: FabricObject) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.getObjects().length >= MAX_PHOTO_EDITOR_OBJECTS) {
      setError(`The project may contain up to ${MAX_PHOTO_EDITOR_OBJECTS} layers.`);
      return;
    }
    canvas.add(object);
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    captureHistory(canvas);
    refreshCanvasState(canvas);
  };

  const addText = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const text = new IText(textValue.trim() || 'Your text', {
      left: canvas.width / 2,
      top: canvas.height / 2,
      originX: 'center',
      originY: 'center',
      fill: shapeColor,
      fontFamily: 'Arial',
      fontSize: Math.max(12, Math.round(canvas.width / 18)),
    });
    addObject(text);
  };

  const addRectangle = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    addObject(new Rect({
      left: canvas.width / 2 - 100,
      top: canvas.height / 2 - 70,
      width: 200,
      height: 140,
      fill: `${shapeColor}33`,
      stroke: shapeColor,
      strokeWidth,
    }));
  };

  const addCircle = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    addObject(new Circle({
      left: canvas.width / 2 - 70,
      top: canvas.height / 2 - 70,
      radius: 70,
      fill: `${shapeColor}33`,
      stroke: shapeColor,
      strokeWidth,
    }));
  };

  const addLine = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    addObject(new Line(
      [canvas.width * 0.3, canvas.height / 2, canvas.width * 0.7, canvas.height / 2],
      { stroke: shapeColor, strokeWidth, selectable: true },
    ));
  };

  const addWatermark = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    addObject(new IText('© Your Name', {
      left: canvas.width * 0.72,
      top: canvas.height * 0.9,
      originX: 'center',
      originY: 'center',
      fill: shapeColor,
      opacity: 0.38,
      fontFamily: 'Arial',
      fontSize: Math.max(18, Math.round(canvas.width / 30)),
    }));
  };

  const setToolMode = (nextMode: EditorMode) => {
    setMode(nextMode);
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    }
  };

  const updateImageFilters = (key: keyof FilterValues, value: number) => {
    const canvas = canvasRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !(active instanceof FabricImage)) return;
    const next = { ...filterValues, [key]: value };
    active.filters = filtersForValues(next);
    active.applyFilters();
    canvas.requestRenderAll();
    setFilterValues(next);
    captureHistory(canvas);
  };

  const changeCanvasDimensions = (width: number, height: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const validation = validatePhotoEditorDimensions(width, height);
    if (!validation.valid) {
      setError(validation.error ?? 'Canvas dimensions are invalid.');
      return;
    }
    canvas.setDimensions({ width: Math.round(width), height: Math.round(height) });
    canvas.requestRenderAll();
    setCanvasWidth(Math.round(width));
    setCanvasHeight(Math.round(height));
    setCustomWidth(Math.round(width));
    setCustomHeight(Math.round(height));
    setCropBounds((previous) => ({
      ...previous,
      width: Math.min(previous.width, Math.round(width)),
      height: Math.min(previous.height, Math.round(height)),
    }));
    setError(null);
    captureHistory(canvas);
  };

  const applyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.round(cropBounds.x)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.round(cropBounds.y)));
    const width = Math.max(1, Math.min(canvas.width - x, Math.round(cropBounds.width)));
    const height = Math.max(1, Math.min(canvas.height - y, Math.round(cropBounds.height)));
    for (const object of canvas.getObjects()) {
      object.set({
        left: (object.left ?? 0) - x,
        top: (object.top ?? 0) - y,
      });
      object.setCoords();
    }
    changeCanvasDimensions(width, height);
    setCropBounds({ x: 0, y: 0, width, height });
    captureHistory(canvas);
  };

  const changeBackground = (color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBackgroundColor(color);
    backgroundColorRef.current = color;
    canvas.backgroundColor = color;
    canvas.requestRenderAll();
    captureHistory(canvas);
  };

  const updateSelected = (property: string, value: unknown) => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedObject) return;
    selectedObject.set(property, value);
    if (selectedObject instanceof IText && property === 'text') selectedObject.initDimensions();
    selectedObject.setCoords();
    canvas.requestRenderAll();
    refreshCanvasState(canvas);
    captureHistory(canvas);
  };

  const rotateSelected = (degrees: number) => {
    if (!selectedObject) return;
    updateSelected('angle', (selectedObject.angle + degrees + 360) % 360);
  };

  const flipSelected = (axis: 'flipX' | 'flipY') => {
    if (!selectedObject) return;
    updateSelected(axis, !selectedObject[axis]);
  };

  const moveLayer = (index: number, delta: number) => {
    const canvas = canvasRef.current;
    const object = canvas?.getObjects()[index];
    if (!canvas || !object) return;
    const nextIndex = Math.max(0, Math.min(canvas.getObjects().length - 1, index + delta));
    canvas.moveObjectTo(object, nextIndex);
    canvas.requestRenderAll();
    captureHistory(canvas);
    refreshCanvasState(canvas);
  };

  const deleteSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedObject) return;
    canvas.remove(selectedObject);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    captureHistory(canvas);
    refreshCanvasState(canvas);
  };

  const toggleLayerVisibility = (index: number) => {
    const canvas = canvasRef.current;
    const object = canvas?.getObjects()[index];
    if (!canvas || !object) return;
    object.set('visible', !object.visible);
    canvas.requestRenderAll();
    captureHistory(canvas);
    refreshCanvasState(canvas);
  };

  const saveProject = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const project = serializePhotoEditorProject(canvas, backgroundColor);
      downloadBlob(new Blob([project], { type: 'application/json;charset=utf-8' }), 'toolora-photo-project.json');
      setError(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this project.');
    }
  };

  const openProject = async (file?: File) => {
    if (!file) return;
    setIsLoading(true);
    setError(null);
    try {
      const project = parsePhotoEditorProject(await file.text());
      const canvas = canvasRef.current;
      if (!canvas) return;
      restoringHistoryRef.current = true;
      const currentObjects = canvas.getObjects();
      if (currentObjects.length) canvas.remove(...currentObjects);
      canvas.setDimensions({ width: project.width, height: project.height });
      canvas.backgroundColor = project.backgroundColor;
      await canvas.loadFromJSON(project.scene);
      canvas.requestRenderAll();
      setCanvasWidth(project.width);
      setCanvasHeight(project.height);
      setCustomWidth(project.width);
      setCustomHeight(project.height);
      setBackgroundColor(project.backgroundColor);
      backgroundColorRef.current = project.backgroundColor;
      historyRef.current = [];
      historyIndexRef.current = -1;
      restoringHistoryRef.current = false;
      captureHistory(canvas);
      refreshCanvasState(canvas);
    } catch (loadError) {
      restoringHistoryRef.current = false;
      setError(loadError instanceof Error ? loadError.message : 'Unable to open the project file.');
    } finally {
      setIsLoading(false);
    }
  };

  const exportImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsExporting(true);
    setError(null);
    setWorkerNotice('');
    const restoredImages: Array<{
      image: FabricImage;
      element: ReturnType<FabricImage['getElement']>;
      filters: FabricImage['filters'];
      filteredCanvas: HTMLCanvasElement;
    }> = [];
    let usedFallback = false;
    try {
      for (const object of canvas.getObjects()) {
        if (!(object instanceof FabricImage)) continue;
        const { config, remaining } = workerFilters(object.filters);
        const hasPixelFilters = config.brightness !== 0
          || config.contrast !== 0
          || config.saturation !== 0
          || config.blur !== 0
          || config.sharpen !== 0;
        if (!hasPixelFilters) continue;
        const bitmap = await applyPhotoEditorFiltersInWorker(object.getElement(), config);
        if (!bitmap) {
          usedFallback = true;
          continue;
        }
        const filteredCanvas = document.createElement('canvas');
        filteredCanvas.width = bitmap.width;
        filteredCanvas.height = bitmap.height;
        const context = filteredCanvas.getContext('2d');
        if (!context) {
          bitmap.close();
          throw new Error('Could not prepare the worker-filtered image for export.');
        }
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        restoredImages.push({
          image: object,
          element: object.getElement(),
          filters: [...object.filters],
          filteredCanvas,
        });
        object.setElement(filteredCanvas);
        object.filters = remaining;
        object.applyFilters();
      }
      const exported = await exportPhotoEditorCanvas(canvas, exportMime, exportQuality / 100);
      downloadBlob(
        exported.blob,
        generateOutputFilename('toolora-photo-editor', 'edited', exported.extension),
      );
      if (usedFallback) {
        setWorkerNotice('This browser does not support OffscreenCanvas workers; Fabric used its local canvas filter backend for affected layers.');
      }
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Could not export this image.');
    } finally {
      for (const item of restoredImages.reverse()) {
        item.image.setElement(item.element);
        item.image.filters = item.filters;
        item.image.applyFilters();
        item.filteredCanvas.width = 0;
        item.filteredCanvas.height = 0;
      }
      canvas.requestRenderAll();
      setIsExporting(false);
    }
  };

  const applyPreset = (presetId: string) => {
    const preset = PHOTO_CANVAS_PRESETS.find((item) => item.id === presetId);
    if (preset) changeCanvasDimensions(preset.width, preset.height);
  };

  const onDropFiles = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    void importImages(Array.from(event.dataTransfer.files));
  };

  const imageLayerCount = layers.filter((layer) => layer.label.startsWith('Image ')).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/30">
        <h2 className="font-semibold text-slate-950 dark:text-white">{tool.name}</h2>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          A local, layered photo editor. Your images and project remain on this device. Paste or drop screenshots directly into the canvas workspace.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!canUndo} onClick={() => void restoreHistory(historyIndexRef.current - 1)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><Undo2 className="h-4 w-4" aria-hidden="true" /> Undo</button>
          <button type="button" disabled={!canRedo} onClick={() => void restoreHistory(historyIndexRef.current + 1)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><Redo2 className="h-4 w-4" aria-hidden="true" /> Redo</button>
          <button type="button" onClick={() => imageInputRef.current?.click()} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold dark:border-slate-700"><ImagePlus className="h-4 w-4" aria-hidden="true" /> Add image</button>
          <button type="button" onClick={saveProject} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold dark:border-slate-700"><Save className="h-4 w-4" aria-hidden="true" /> Save project</button>
          <button type="button" onClick={() => projectInputRef.current?.click()} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold dark:border-slate-700"><Upload className="h-4 w-4" aria-hidden="true" /> Open project</button>
          <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp" multiple className="sr-only" aria-label="Add image layers" onChange={(event) => { void importImages(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
          <input ref={projectInputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Open photo editor project" onChange={(event) => { void openProject(event.target.files?.[0]); event.target.value = ''; }} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Export format" value={exportMime} onChange={(event) => setExportMime(event.target.value as SupportedExportMime)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950">
            {supportedFormats.map((format) => <option key={format.mime} value={format.mime}>{format.label}</option>)}
          </select>
          {selectedFormat?.supportsQuality && <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">Quality <input aria-label="Export quality" type="number" min="50" max="100" value={exportQuality} onChange={(event) => setExportQuality(Math.max(50, Math.min(100, Number(event.target.value) || 50)))} className="w-14 rounded border border-slate-300 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-950" /></label>}
          <button type="button" disabled={!canvasReady || isExporting} onClick={() => void exportImage()} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white disabled:opacity-50"><Download className="h-4 w-4" aria-hidden="true" /> {isExporting ? 'Exporting…' : 'Export image'}</button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {workerNotice && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{workerNotice}</p>}
      {isLoading && <p role="status" className="text-sm text-slate-500">Loading local image or project…</p>}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(150px,190px)_minmax(0,1fr)_minmax(250px,320px)]">
        <aside aria-label="Photo editor tools" className="space-y-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Pencil className="h-4 w-4" aria-hidden="true" /> Tools</h3>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" aria-pressed={mode === 'select'} onClick={() => setToolMode('select')} className="min-h-9 rounded-lg border border-slate-300 px-2 text-xs aria-pressed:bg-indigo-100 dark:border-slate-700">Select</button>
              <button type="button" aria-pressed={mode === 'draw'} onClick={() => setToolMode('draw')} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-xs aria-pressed:bg-indigo-100 dark:border-slate-700"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Draw</button>
              <button type="button" onClick={addText} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><Type className="h-3.5 w-3.5" aria-hidden="true" /> Text</button>
              <button type="button" onClick={addRectangle} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><Square className="h-3.5 w-3.5" aria-hidden="true" /> Shape</button>
              <button type="button" onClick={addCircle} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><CircleIcon className="h-3.5 w-3.5" aria-hidden="true" /> Circle</button>
              <button type="button" onClick={addLine} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><Minus className="h-3.5 w-3.5" aria-hidden="true" /> Line</button>
              <button type="button" onClick={addWatermark} className="col-span-2 min-h-9 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700">Add watermark text</button>
            </div>
          </section>
          <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Style</h3>
            <label className="block text-xs">New text<input aria-label="New text content" value={textValue} onChange={(event) => setTextValue(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="flex items-center justify-between gap-2 text-xs">Color <input type="color" aria-label="Shape and text color" value={shapeColor} onChange={(event) => setShapeColor(event.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" /></label>
            <label className="block text-xs">Stroke / brush size<input type="range" min="1" max="40" value={strokeWidth} onChange={(event) => setStrokeWidth(Number(event.target.value))} className="mt-1 w-full accent-indigo-600" /></label>
            {mode === 'draw' && <p className="text-[11px] text-slate-500">Draw with a finger, stylus, or mouse.</p>}
          </section>
        </aside>

        <main className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <label className="text-xs font-semibold">Canvas preset<select aria-label="Canvas preset" defaultValue="square" onChange={(event) => applyPreset(event.target.value)} className="ml-2 min-h-8 max-w-36 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950">{PHOTO_CANVAS_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}<option value="custom">Custom</option></select></label>
            <label className="text-xs">W <input aria-label="Canvas width" type="number" min="1" max="8192" value={customWidth} onChange={(event) => setCustomWidth(Number(event.target.value))} className="w-20 rounded border border-slate-300 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-xs">H <input aria-label="Canvas height" type="number" min="1" max="8192" value={customHeight} onChange={(event) => setCustomHeight(Number(event.target.value))} className="w-20 rounded border border-slate-300 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-950" /></label>
            <button type="button" onClick={() => changeCanvasDimensions(customWidth, customHeight)} className="min-h-8 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700">Resize canvas</button>
            <label className="ml-auto flex items-center gap-1 text-xs">Background <input type="color" aria-label="Canvas background color" value={backgroundColor === 'transparent' ? '#ffffff' : backgroundColor} onChange={(event) => changeBackground(event.target.value)} className="h-8 w-9 cursor-pointer rounded border-0 bg-transparent" /></label>
            <button type="button" onClick={() => changeBackground('transparent')} className="min-h-8 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700">Transparent</button>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <Crop className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span className="text-xs font-semibold">Crop canvas</span>
            {(['x', 'y', 'width', 'height'] as const).map((field) => <label key={field} className="text-[11px] capitalize">{field}<input aria-label={`Crop ${field}`} type="number" min="0" max={field === 'width' ? canvasWidth : field === 'height' ? canvasHeight : undefined} value={cropBounds[field]} onChange={(event) => setCropBounds((previous) => ({ ...previous, [field]: Number(event.target.value) }))} className="ml-1 w-16 rounded border border-slate-300 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-950" /></label>)}
            <button type="button" onClick={applyCrop} className="min-h-8 rounded-lg bg-slate-800 px-2.5 text-xs font-semibold text-white">Apply crop</button>
            <span className="text-[10px] text-slate-500">Cropping hides artwork beyond the new canvas edges.</span>
          </div>

          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDropFiles}
            className="flex min-h-[420px] max-h-[72vh] items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:18px_18px] p-3 dark:border-slate-800 dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)]"
          >
            <div className="max-w-full overflow-auto shadow-xl">
              <canvas ref={canvasElementRef} aria-label="Photo editor canvas" className="max-h-[68vh] max-w-full" />
            </div>
            {!layers.length && !isLoading && (
              <div className="pointer-events-none absolute rounded-xl bg-white/90 p-5 text-center text-sm text-slate-600 shadow dark:bg-slate-900/90 dark:text-slate-300">
                <Upload className="mx-auto mb-2 h-6 w-6 text-indigo-600" aria-hidden="true" />
                Drop images or screenshots here, paste from clipboard, or use Add image.
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>{canvasWidth} × {canvasHeight} px · {layers.length} layers ({imageLayerCount} images)</span>
            <span>Drag objects on canvas to position them; use the right panel to edit layers.</span>
          </div>
        </main>

        <aside aria-label="Layer and object properties" className="space-y-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Layers3 className="h-4 w-4" aria-hidden="true" /> Layers</h3>
            {!layers.length && <p className="text-xs text-slate-500">Add images, text, shapes, or drawings to start a project.</p>}
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {layers.map((layer) => (
                <div key={layer.index} className={`flex items-center gap-1 rounded-lg border p-1.5 ${layer.active ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800'}`}>
                  <button type="button" onClick={() => { const canvas = canvasRef.current; const object = canvas?.getObjects()[layer.index]; if (canvas && object) { canvas.setActiveObject(object); canvas.requestRenderAll(); refreshCanvasState(canvas); } }} className="min-w-0 flex-1 truncate text-left text-xs">{layer.label}</button>
                  <button type="button" aria-label={`Move ${layer.label} up`} onClick={() => moveLayer(layer.index, 1)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><MoveUp className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  <button type="button" aria-label={`Move ${layer.label} down`} onClick={() => moveLayer(layer.index, -1)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><MoveDown className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  <button type="button" aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.label}`} onClick={() => toggleLayerVisibility(layer.index)} className="rounded px-1 text-[10px] text-slate-500">{layer.visible ? 'On' : 'Off'}</button>
                </div>
              ))}
            </div>
            {selectedObject && <button type="button" onClick={deleteSelected} className="mt-2 inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-200 px-2.5 text-xs text-rose-700 dark:border-rose-900 dark:text-rose-300"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete selected</button>}
          </section>

          <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Selected layer</h3>
            {!selectedObject && <p className="text-xs text-slate-500">Select a canvas object or layer to edit its properties.</p>}
            {selectedText && <label className="block text-xs">Text<input aria-label="Selected text" value={selectedText.text} onChange={(event) => updateSelected('text', event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" /></label>}
            {selectedObject && (
              <>
                <label className="block text-xs">Opacity<input aria-label="Layer opacity" type="range" min="0" max="100" value={Math.round(selectedObject.opacity * 100)} onChange={(event) => updateSelected('opacity', Number(event.target.value) / 100)} className="mt-1 w-full accent-indigo-600" /></label>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => rotateSelected(-90)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> -90°</button>
                  <button type="button" onClick={() => rotateSelected(90)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 px-2 text-xs dark:border-slate-700"><RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> +90°</button>
                  <button type="button" onClick={() => flipSelected('flipX')} className="rounded-lg border border-slate-300 p-2 dark:border-slate-700" aria-label="Flip horizontal"><FlipHorizontal className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  <button type="button" onClick={() => flipSelected('flipY')} className="rounded-lg border border-slate-300 p-2 dark:border-slate-700" aria-label="Flip vertical"><FlipVertical className="h-3.5 w-3.5" aria-hidden="true" /></button>
                </div>
              </>
            )}
          </section>

          {selectedImage && (
            <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Image adjustments</h3>
              {FILTER_CONTROLS.map((control) => <label key={control.key} className="block text-[11px] text-slate-600 dark:text-slate-300">{control.label}<span className="float-right font-mono">{filterValues[control.key]}</span><input aria-label={control.label} type="range" min={control.min} max={control.max} value={filterValues[control.key]} onChange={(event) => updateImageFilters(control.key, Number(event.target.value))} className="mt-0.5 w-full accent-indigo-600" /></label>)}
            </section>
          )}

          <p className="border-t border-slate-200 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800">
            Filtered image layers are processed in an OffscreenCanvas worker for export when available; Fabric uses its local canvas filter backend otherwise. Very large projects may use significant device memory.
          </p>
        </aside>
      </div>
    </div>
  );
}
