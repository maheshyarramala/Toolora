import { useState } from 'react';
import { Bookmark, Clock3, Film, FolderOpen, LayoutGrid, Search, Star, Trash2 } from 'lucide-react';
import {
  COLLAGE_LAYOUTS,
  MEME_SOCIAL_SIZES,
  type CollageLayoutId,
  type MemeDocumentState,
  type MemeSocialSizeId,
  type MemeTemplateCategory,
  type MemeTemplatePreset,
} from '../../../services/image/memeMakerTypes';
import { MEME_TEMPLATES } from '../../../services/image/memeTemplates';
import type { SavedMemeTemplateSummary } from '../../../services/image/memeStorage';

interface MemeTemplatesPanelProps {
  mode: 'photo' | 'video';
  doc: MemeDocumentState;
  savedTemplates: SavedMemeTemplateSummary[];
  onApplyTemplate: (preset: MemeTemplatePreset) => void;
  onChangeSize: (sizeId: MemeSocialSizeId) => void;
  onChangeLayout: (layoutId: CollageLayoutId) => void;
  onUpdateDocument: (patch: Partial<MemeDocumentState>, commitHistory?: boolean) => void;
  onSaveCustomTemplate: (name: string) => void;
  onLoadCustomTemplate: (id: string) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | MemeTemplateCategory; label: string }> = [
  { id: 'all', label: `All (${MEME_TEMPLATES.length})` },
  { id: 'video', label: 'Video' },
  { id: 'meme', label: 'Memes' },
  { id: 'news', label: 'News' },
  { id: 'info', label: 'Info' },
];

export function MemeTemplatesPanel({
  mode,
  doc,
  savedTemplates,
  onApplyTemplate,
  onChangeSize,
  onChangeLayout,
  onUpdateDocument,
  onSaveCustomTemplate,
  onLoadCustomTemplate,
  onDeleteCustomTemplate,
}: MemeTemplatesPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | MemeTemplateCategory>(
    mode === 'video' ? 'video' : 'all',
  );
  const [customName, setCustomName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | 'English' | 'Telugu' | 'Bilingual'>('all');
  const [showFavorites, setShowFavorites] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('toolora_meme_template_favorites_v1') || '[]') as string[]; }
    catch { return []; }
  });
  const [recent, setRecent] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('toolora_meme_template_recent_v1') || '[]') as string[]; }
    catch { return []; }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      try { localStorage.setItem('toolora_meme_template_favorites_v1', JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
      return next;
    });
  };

  const applyPreset = (preset: MemeTemplatePreset) => {
    setRecent((current) => {
      const next = [preset.id, ...current.filter((id) => id !== preset.id)].slice(0, 12);
      try { localStorage.setItem('toolora_meme_template_recent_v1', JSON.stringify(next)); } catch { /* local storage may be unavailable */ }
      return next;
    });
    onApplyTemplate(preset);
  };

  const query = searchQuery.trim().toLocaleLowerCase();
  const visibleTemplates = MEME_TEMPLATES
    .filter((preset) => categoryFilter === 'all' || preset.category === categoryFilter)
    .filter((preset) => languageFilter === 'all' || preset.language === languageFilter)
    .filter((preset) => !showFavorites || favorites.includes(preset.id))
    .filter((preset) => !query || [preset.name, preset.description, preset.id, preset.category, preset.language].some((value) => value.toLocaleLowerCase().includes(query)))
    .filter((preset) => !showRecent || recent.includes(preset.id))
    .sort((a, b) => showRecent ? recent.indexOf(a.id) - recent.indexOf(b.id) : 0);

  return (
    <div className="space-y-5">
      {/* 1. Ready-to-Use Templates */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Templates (Photo &amp; Video)
          </h3>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">Preserves media</span>
        </div>

        <label className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search templates, topics or keywords..."
            aria-label="Search meme templates"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <select aria-label="Template language" value={languageFilter} onChange={(event) => setLanguageFilter(event.target.value as typeof languageFilter)} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="all">All languages</option>
            <option value="Telugu">Telugu</option>
            <option value="English">English</option>
            <option value="Bilingual">Bilingual</option>
          </select>
          <button type="button" aria-pressed={showFavorites} onClick={() => { setShowFavorites((value) => !value); setShowRecent(false); }} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] ${showFavorites ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>
            <Star className="h-3 w-3" /> Favorites
          </button>
          <button type="button" aria-pressed={showRecent} onClick={() => { setShowRecent((value) => !value); setShowFavorites(false); }} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] ${showRecent ? 'border-blue-400 bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>
            <Clock3 className="h-3 w-3" /> Recent
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-0.5">
          {visibleTemplates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No templates match these filters. Try another search or clear a filter.
            </div>
          ) : visibleTemplates.map((preset) => {
            const isSelected = doc.templateId === preset.id;
            const isFavorite = favorites.includes(preset.id);
            return (
              <div key={preset.id} className={`flex items-stretch gap-1 rounded-lg border p-1 transition-colors ${
                isSelected ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30' : 'border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-900'
              }`}>
                <button type="button" onClick={() => applyPreset(preset)} aria-label={`Apply template ${preset.name}`} className="group flex min-w-0 flex-1 items-start gap-2.5 rounded-md p-1.5 text-left">
                  <span className="mt-0.5 h-8 w-2 shrink-0 rounded-full" style={{ backgroundColor: preset.accentPreview }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {preset.isVideoRecommended && <Film className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />}
                        <span className="truncate">{preset.name}</span>
                      </span>
                      <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{preset.language}</span>
                    </span>
                    <span className="mt-0.5 block line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{preset.description}</span>
                  </span>
                </button>
                <button type="button" onClick={() => toggleFavorite(preset.id)} aria-label={isFavorite ? `Remove ${preset.name} from favorites` : `Add ${preset.name} to favorites`} aria-pressed={isFavorite} className="self-start rounded-md p-2 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30">
                  <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Social Size Presets */}
      <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Facebook &amp; Instagram Size
        </h3>
        <div className="grid grid-cols-1 gap-1.5">
          {MEME_SOCIAL_SIZES.map((preset) => {
            const active = doc.sizeId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeSize(preset.id)}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 text-blue-900 dark:border-blue-500 dark:bg-blue-950/30 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="font-medium">{preset.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {preset.width}×{preset.height}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Collage Grid Layout */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <LayoutGrid className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Collage Grid Layout
          </h3>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {COLLAGE_LAYOUTS.map((layout) => {
            const active = doc.layoutId === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                title={layout.label}
                aria-label={layout.label}
                onClick={() => onChangeLayout(layout.id)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <svg viewBox="0 0 36 36" className="h-7 w-7" aria-hidden="true">
                  {layout.slots.map((slot, idx) => (
                    <rect
                      key={idx}
                      x={slot.x * 34 + 1.5}
                      y={slot.y * 34 + 1.5}
                      width={Math.max(2, slot.w * 34 - 1)}
                      height={Math.max(2, slot.h * 34 - 1)}
                      rx={1.5}
                      className={
                        active
                          ? 'fill-blue-500/30 stroke-blue-600 dark:stroke-blue-400'
                          : 'fill-slate-200/80 stroke-slate-400 dark:fill-slate-700 dark:stroke-slate-500'
                      }
                      strokeWidth={1.2}
                    />
                  ))}
                </svg>
                <span className="w-full truncate text-center text-[10px] font-medium">
                  {layout.slots.length}P
                </span>
              </button>
            );
          })}
        </div>

        {/* Collage Geometry Sliders */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <label className="space-y-1 text-xs">
            <span className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Top Header Space</span>
              <span className="font-mono tabular-nums">{Math.round(doc.photoAreaTop * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={40}
              value={Math.round(doc.photoAreaTop * 100)}
              onChange={(e) => onUpdateDocument({ photoAreaTop: Number(e.target.value) / 100 }, false)}
              onMouseUp={() => onUpdateDocument({}, true)}
              onTouchEnd={() => onUpdateDocument({}, true)}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Photo Bottom</span>
              <span className="font-mono tabular-nums">{Math.round(doc.photoAreaBottom * 100)}%</span>
            </span>
            <input
              type="range"
              min={40}
              max={100}
              value={Math.round(doc.photoAreaBottom * 100)}
              onChange={(e) => onUpdateDocument({ photoAreaBottom: Number(e.target.value) / 100 }, false)}
              onMouseUp={() => onUpdateDocument({}, true)}
              onTouchEnd={() => onUpdateDocument({}, true)}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Grid Gap</span>
              <span className="font-mono tabular-nums">{doc.collageGap}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={32}
              value={doc.collageGap}
              onChange={(e) => onUpdateDocument({ collageGap: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateDocument({}, true)}
              onTouchEnd={() => onUpdateDocument({}, true)}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Corner Radius</span>
              <span className="font-mono tabular-nums">{doc.slotRadius}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={40}
              value={doc.slotRadius}
              onChange={(e) => onUpdateDocument({ slotRadius: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateDocument({}, true)}
              onTouchEnd={() => onUpdateDocument({}, true)}
              className="w-full accent-blue-600"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>Canvas Background</span>
            <input
              type="color"
              value={doc.backgroundColor}
              onChange={(e) => onUpdateDocument({ backgroundColor: e.target.value }, true)}
              className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Outer Pad</span>
            <input
              type="number"
              min={0}
              max={64}
              value={doc.collagePadding}
              onChange={(e) =>
                onUpdateDocument({ collagePadding: Math.max(0, Math.min(64, Number(e.target.value) || 0)) }, true)
              }
              className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
        </div>
      </section>

      {/* 4. Save & Reuse Local Custom Templates */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <Bookmark className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            My Saved Templates (Local)
          </h3>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="e.g. Telugu News Daily..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => {
              onSaveCustomTemplate(customName || 'My Custom Template');
              setCustomName('');
            }}
            className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Save
          </button>
        </div>

        {savedTemplates.length > 0 && (
          <div className="space-y-1.5">
            {savedTemplates.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700/80 dark:bg-slate-800/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-800 dark:text-slate-100">{item.name}</div>
                  <div className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                    {item.width}×{item.height} · {item.layoutId}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onLoadCustomTemplate(item.id)}
                    aria-label={`Open ${item.name}`}
                    className="rounded p-1.5 text-slate-600 hover:bg-white hover:text-blue-600 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomTemplate(item.id)}
                    aria-label={`Delete ${item.name}`}
                    className="rounded p-1.5 text-slate-500 hover:bg-white hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
