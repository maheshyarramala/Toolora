import { Eye, EyeOff, ArrowUp, ArrowDown, Copy, Lock, LockOpen, Trash2, Layers } from 'lucide-react';
import type { MemeDocumentState } from '../../../services/image/memeMakerTypes';
import type { MemeHitTargetKind } from '../../../services/image/memeRenderer';

export type MemeLayerAction = 'toggle-visible' | 'toggle-lock' | 'move-up' | 'move-down' | 'duplicate' | 'delete';

interface MemeLayersPanelProps {
  doc: MemeDocumentState;
  selectedTarget: { kind: MemeHitTargetKind; id: string } | null;
  onSelect: (target: { kind: MemeHitTargetKind; id: string }) => void;
  onAction: (kind: MemeHitTargetKind, id: string, action: MemeLayerAction) => void;
}

export function MemeLayersPanel({ doc, selectedTarget, onSelect, onAction }: MemeLayersPanelProps) {
  const rows: Array<{ kind: MemeHitTargetKind; id: string; label: string; hidden?: boolean; locked?: boolean }> = [
    ...doc.badges.map((item) => ({ kind: 'badge' as const, id: item.id, label: item.text || 'Badge', hidden: item.hidden, locked: item.locked })),
    ...doc.textLayers.map((item) => ({ kind: 'text' as const, id: item.id, label: item.text || 'Text', hidden: item.hidden, locked: item.locked })),
    ...doc.stickers.map((item) => ({ kind: 'sticker' as const, id: item.id, label: item.kind === 'image' ? item.content || 'Image sticker' : item.content || 'Sticker', hidden: item.hidden, locked: item.locked })),
    ...(doc.logo.imageDataUrl ? [{ kind: 'logo' as const, id: 'logo', label: doc.logo.fileName || 'Brand logo', hidden: doc.logo.hidden, locked: doc.logo.locked }] : []),
  ].reverse();

  if (rows.length === 0) {
    return <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-slate-500"><Layers className="h-8 w-8 opacity-40" /><p>No layers yet.</p><p className="text-xs">Add text, stickers, badges or a logo to manage them here.</p></div>;
  }

  return <div className="space-y-3">
    <div><h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Layer Manager</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Select a layer, change its visibility or lock it to prevent accidental dragging. Reorder controls work within each layer type.</p></div>
    <div className="space-y-2">
      {rows.map((row) => {
        const selected = selectedTarget?.kind === row.kind && selectedTarget.id === row.id;
        return <div key={row.kind + ':' + row.id} className={`rounded-lg border p-2 ${selected ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30' : 'border-slate-200 dark:border-slate-700'}`}>
          <button type="button" onClick={() => onSelect({ kind: row.kind, id: row.id })} className="block w-full truncate text-left text-xs font-semibold text-slate-800 dark:text-slate-100" title={row.label}>{row.kind.toUpperCase()} · {row.label}</button>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => onAction(row.kind,row.id,'toggle-visible')} aria-label={`${row.hidden ? 'Show' : 'Hide'} ${row.label}`} title={row.hidden ? 'Show layer' : 'Hide layer'} className="rounded border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">{row.hidden ? <EyeOff className="h-3.5 w-3.5"/> : <Eye className="h-3.5 w-3.5"/>}</button>
            <button type="button" onClick={() => onAction(row.kind,row.id,'toggle-lock')} aria-label={`${row.locked ? 'Unlock' : 'Lock'} ${row.label}`} title={row.locked ? 'Unlock layer' : 'Lock layer'} className="rounded border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">{row.locked ? <Lock className="h-3.5 w-3.5"/> : <LockOpen className="h-3.5 w-3.5"/>}</button>
            {row.kind !== 'logo' && <button type="button" onClick={() => onAction(row.kind,row.id,'move-up')} aria-label={`Move ${row.label} up`} title="Move up" className="rounded border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"><ArrowUp className="h-3.5 w-3.5"/></button>}
            {row.kind !== 'logo' && <button type="button" onClick={() => onAction(row.kind,row.id,'move-down')} aria-label={`Move ${row.label} down`} title="Move down" className="rounded border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"><ArrowDown className="h-3.5 w-3.5"/></button>}
            {row.kind !== 'logo' && <button type="button" onClick={() => onAction(row.kind,row.id,'duplicate')} aria-label={`Duplicate ${row.label}`} title="Duplicate" className="rounded border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"><Copy className="h-3.5 w-3.5"/></button>}
            <button type="button" onClick={() => onAction(row.kind,row.id,'delete')} aria-label={`Delete ${row.label}`} title="Delete" className="rounded border border-red-200 p-1.5 text-red-600 dark:border-red-900 dark:text-red-400"><Trash2 className="h-3.5 w-3.5"/></button>
            {row.hidden && <span className="ml-auto text-[10px] text-amber-600">Hidden</span>}
            {row.locked && <span className="ml-auto text-[10px] text-blue-600">Locked</span>}
          </div>
        </div>;
      })}
    </div>
  </div>;
}
