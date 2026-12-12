import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  Pencil,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import {
  BLEND_MODES,
  FONT_FAMILIES,
  type BlendModeValue,
  type LayerSummary,
  type ShapeKind,
} from './types';

interface SelectedObjectProps {
  isText: boolean;
  isShape: boolean;
  isImage: boolean;
  isAdjustment: boolean;
  isGroup: boolean;
  textContent: string;
  fontFamily: string;
  fontSize: number;
  fontBold: boolean;
  fontItalic: boolean;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  blendMode: BlendModeValue;
}

interface PhotoEditorLayersPanelProps {
  layers: LayerSummary[];
  newText: string;
  onChangeNewText: (value: string) => void;
  shapeKind: ShapeKind;
  onChangeShapeKind: (kind: ShapeKind) => void;
  onAddText: () => void;
  onAddShape: () => void;
  onAddAdjustmentLayer: () => void;
  onSelectLayer: (index: number, multiToggle: boolean) => void;
  onToggleVisibility: (index: number) => void;
  onToggleLock: (index: number) => void;
  onRenameLayer: (index: number, name: string) => void;
  onDuplicateLayer: (index: number) => void;
  onDeleteLayer: (index: number) => void;
  onMoveLayer: (fromIndex: number, toIndex: number) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  canGroupSelected: boolean;
  canUngroupSelected: boolean;
  selectedProps: SelectedObjectProps | null;
  onChangeOpacity: (opacity: number) => void;
  onChangeBlendMode: (mode: BlendModeValue) => void;
  onChangeTextStyle: (patch: Partial<{
    text: string;
    fontFamily: string;
    fontSize: number;
    fontBold: boolean;
    fontItalic: boolean;
    fill: string;
    stroke: string;
    strokeWidth: number;
  }>) => void;
  onChangeShapeStyle: (patch: Partial<{
    fill: string;
    stroke: string;
    strokeWidth: number;
  }>) => void;
  brushColor: string;
  brushSize: number;
  onChangeBrushColor: (color: string) => void;
  onChangeBrushSize: (size: number) => void;
  isBrushActive: boolean;
}

export const PhotoEditorLayersPanel: React.FC<PhotoEditorLayersPanelProps> = ({
  layers,
  newText,
  onChangeNewText,
  shapeKind,
  onChangeShapeKind,
  onAddText,
  onAddShape,
  onAddAdjustmentLayer,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
  onRenameLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayer,
  onGroupSelected,
  onUngroupSelected,
  canGroupSelected,
  canUngroupSelected,
  selectedProps,
  onChangeOpacity,
  onChangeBlendMode,
  onChangeTextStyle,
  onChangeShapeStyle,
  brushColor,
  brushSize,
  onChangeBrushColor,
  onChangeBrushSize,
  isBrushActive,
}) => {
  const [renamingIndex, setRenamingIndex] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState<number | null>(null);
  const [dragFromIndex, setDragFromIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const commitRename = () => {
    if (renamingIndex !== null) {
      onRenameLayer(renamingIndex, renameDraft);
      setRenamingIndex(null);
      setRenameDraft('');
    }
  };

  // Display top-most layer first (standard studio layer stack order)
  const displayLayers = [...layers].reverse();

  return (
    <div className="flex flex-col gap-3">
      {/* Quick Add Layer Bar */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-2 flex items-center gap-1.5">
          <input
            type="text"
            aria-label="New text content"
            value={newText}
            onChange={(event) => onChangeNewText(event.target.value)}
            placeholder="Text layer content..."
            className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onAddText}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            Text
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Shape type"
            value={shapeKind}
            onChange={(event) => onChangeShapeKind(event.target.value as ShapeKind)}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="rect">Rectangle</option>
            <option value="rounded">Rounded Rect</option>
            <option value="circle">Circle</option>
            <option value="line">Line</option>
          </select>
          <button
            type="button"
            onClick={onAddShape}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            Shape
          </button>
          <button
            type="button"
            onClick={onAddAdjustmentLayer}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Adjustment
          </button>
        </div>
      </div>

      {/* Freehand Brush Options when active */}
      {isBrushActive && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5 dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Freehand Brush</span>
            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">{brushSize}px</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Brush color"
              value={brushColor}
              onChange={(event) => onChangeBrushColor(event.target.value)}
              className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
            />
            <input
              type="range"
              aria-label="Brush size"
              min={1}
              max={80}
              value={brushSize}
              onChange={(event) => onChangeBrushSize(Number(event.target.value))}
              className="flex-1 accent-blue-600"
            />
          </div>
        </div>
      )}

      {/* Selected Layer Blend & Opacity */}
      {selectedProps && (
        <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Blend mode</span>
              <select
                aria-label="Layer blend mode"
                value={selectedProps.blendMode}
                onChange={(event) => onChangeBlendMode(event.target.value as BlendModeValue)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {BLEND_MODES.map((mode) => (
                  <option key={mode.value} value={mode.value}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Opacity</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                  {Math.round(selectedProps.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Layer opacity"
                min={0}
                max={100}
                value={Math.round(selectedProps.opacity * 100)}
                onChange={(event) => onChangeOpacity(Number(event.target.value) / 100)}
                className="mt-1 accent-blue-600"
              />
            </label>
          </div>

          {/* Text properties */}
          {selectedProps.isText && (
            <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
              <input
                type="text"
                aria-label="Selected text content"
                value={selectedProps.textContent}
                onChange={(event) => onChangeTextStyle({ text: event.target.value })}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Font family"
                  value={selectedProps.fontFamily}
                  onChange={(event) => onChangeTextStyle({ fontFamily: event.target.value })}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {FONT_FAMILIES.map((family) => (
                    <option key={family} value={family}>
                      {family}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Font size"
                  min={8}
                  max={280}
                  value={selectedProps.fontSize}
                  onChange={(event) => onChangeTextStyle({ fontSize: Math.max(8, Number(event.target.value) || 24) })}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={selectedProps.fontBold}
                  onClick={() => onChangeTextStyle({ fontBold: !selectedProps.fontBold })}
                  className={`rounded border px-2 py-1 text-xs font-bold ${
                    selectedProps.fontBold
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  aria-pressed={selectedProps.fontItalic}
                  onClick={() => onChangeTextStyle({ fontItalic: !selectedProps.fontItalic })}
                  className={`rounded border px-2 py-1 text-xs italic ${
                    selectedProps.fontItalic
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  I
                </button>
                <label className="ml-auto flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Fill
                  <input
                    type="color"
                    aria-label="Text color"
                    value={selectedProps.fillColor}
                    onChange={(event) => onChangeTextStyle({ fill: event.target.value })}
                    className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Stroke
                  <input
                    type="color"
                    aria-label="Text stroke color"
                    value={selectedProps.strokeColor}
                    onChange={(event) => onChangeTextStyle({ stroke: event.target.value })}
                    className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Shape properties */}
          {selectedProps.isShape && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
              <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                Fill
                <input
                  type="color"
                  aria-label="Shape fill color"
                  value={selectedProps.fillColor}
                  onChange={(event) => onChangeShapeStyle({ fill: event.target.value })}
                  className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                Stroke
                <input
                  type="color"
                  aria-label="Shape stroke color"
                  value={selectedProps.strokeColor}
                  onChange={(event) => onChangeShapeStyle({ stroke: event.target.value })}
                  className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
                />
              </label>
              <label className="ml-auto flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                Width
                <input
                  type="number"
                  aria-label="Stroke width"
                  min={0}
                  max={60}
                  value={selectedProps.strokeWidth}
                  onChange={(event) => onChangeShapeStyle({ strokeWidth: Math.max(0, Number(event.target.value) || 0) })}
                  className="w-14 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-xs tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Group / Ungroup Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Layers ({layers.length})
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canGroupSelected}
            onClick={onGroupSelected}
            title="Group multi-selected layers"
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FolderPlus className="h-3 w-3" aria-hidden="true" />
            Group
          </button>
          <button
            type="button"
            disabled={!canUngroupSelected}
            onClick={onUngroupSelected}
            title="Ungroup active group"
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Ungroup className="h-3 w-3" aria-hidden="true" />
            Ungroup
          </button>
        </div>
      </div>

      {/* Drag-and-Drop Layer Stack */}
      {displayLayers.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No layers yet. Import an image, add text, draw a shape, or create an adjustment layer.
        </p>
      ) : (
        <ul aria-label="Layer stack" className="flex max-h-80 flex-col gap-1 overflow-y-auto pr-0.5">
          {displayLayers.map((layer) => {
            const isRenaming = renamingIndex === layer.index;
            const isConfirmingDelete = confirmDeleteIndex === layer.index;
            const isDragTarget = dragOverIndex === layer.index && dragFromIndex !== layer.index;

            return (
              <li
                key={layer.id}
                draggable={!isRenaming}
                onDragStart={() => setDragFromIndex(layer.index)}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOverIndex(layer.index);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragFromIndex !== null && dragFromIndex !== layer.index) {
                    onMoveLayer(dragFromIndex, layer.index);
                  }
                  setDragFromIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragFromIndex(null);
                  setDragOverIndex(null);
                }}
                className={`rounded-lg border px-2 py-1.5 transition-colors ${
                  isDragTarget
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/50'
                    : layer.active
                      ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40'
                      : layer.multiSelected
                        ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-700 dark:bg-indigo-950/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="cursor-grab text-slate-400 hover:text-slate-600 dark:text-slate-500"
                    title="Drag to reorder layer"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>

                  <input
                    type="checkbox"
                    aria-label={`Select ${layer.label} for grouping`}
                    checked={layer.multiSelected}
                    onChange={() => onSelectLayer(layer.index, true)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-600 dark:border-slate-700"
                  />

                  {/* Layer Thumbnail */}
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-900">
                    {layer.thumbnailUrl ? (
                      <img
                        src={layer.thumbnailUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : layer.layerKind === 'adjustment' ? (
                      <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    ) : layer.isImage ? (
                      <ImageIcon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    ) : layer.isGroup ? (
                      <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    ) : (
                      <Square className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    )}
                  </div>

                  {/* Layer Name */}
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label="Rename layer"
                          value={renameDraft}
                          autoFocus
                          onChange={(event) => setRenameDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') commitRename();
                            if (event.key === 'Escape') setRenamingIndex(null);
                          }}
                          className="w-full rounded border border-blue-500 bg-white px-1.5 py-0.5 text-xs text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          aria-label="Confirm rename"
                          onClick={commitRename}
                          className="rounded bg-blue-600 p-0.5 text-white"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(event) => onSelectLayer(layer.index, event.shiftKey || event.metaKey || event.ctrlKey)}
                        onDoubleClick={() => {
                          setRenamingIndex(layer.index);
                          setRenameDraft(layer.label);
                        }}
                        className="block w-full truncate text-left text-xs font-medium text-slate-800 dark:text-slate-100"
                      >
                        {layer.label}
                      </button>
                    )}
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{Math.round(layer.opacity * 100)}%</span>
                      {layer.hasMask && (
                        <span>{layer.maskEnabled ? '· Mask on' : '· Mask off'}</span>
                      )}
                      {layer.layerKind === 'adjustment' && <span>· Adjust</span>}
                    </div>
                  </div>

                  {/* Action icons */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${layer.label} up`}
                      title="Move layer up"
                      disabled={layer.index >= layers.length - 1}
                      onClick={() => onMoveLayer(layer.index, layer.index + 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${layer.label} down`}
                      title="Move layer down"
                      disabled={layer.index <= 0}
                      onClick={() => onMoveLayer(layer.index, layer.index - 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Rename ${layer.label}`}
                      title="Rename layer"
                      onClick={() => {
                        setRenamingIndex(layer.index);
                        setRenameDraft(layer.label);
                      }}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={() => onToggleVisibility(layer.index)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      {layer.visible ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      aria-label={layer.locked ? `Unlock ${layer.label}` : `Lock ${layer.label}`}
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      onClick={() => onToggleLock(layer.index)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      {layer.locked ? <Lock className="h-3 w-3 text-amber-600" aria-hidden="true" /> : <Unlock className="h-3 w-3" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate ${layer.label}`}
                      title="Duplicate layer"
                      onClick={() => onDuplicateLayer(layer.index)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${layer.label}`}
                      title="Delete layer"
                      onClick={() => setConfirmDeleteIndex(isConfirmingDelete ? null : layer.index)}
                      className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isConfirmingDelete && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] dark:border-red-900/60 dark:bg-red-950/40">
                    <span className="text-red-700 dark:text-red-300">Delete layer?</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteIndex(null);
                          onDeleteLayer(layer.index);
                        }}
                        className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteIndex(null)}
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
