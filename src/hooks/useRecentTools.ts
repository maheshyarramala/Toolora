import { useCallback, useEffect, useState } from 'react';
import { getToolById } from '../registry/toolRegistry';
import type { ToolDefinition } from '../types/tool';
import {
  clearRecentToolIds,
  readRecentToolIds,
  RECENT_TOOLS_STORAGE_KEY,
  recordRecentToolId,
} from '../utils/storage';

const RECENT_TOOLS_EVENT = 'toolora:recent-tools-updated';

export function useRecentTools() {
  const [recentIds, setRecentIds] = useState<string[]>(() => readRecentToolIds());

  useEffect(() => {
    const sync = () => {
      setRecentIds(readRecentToolIds());
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === RECENT_TOOLS_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener(RECENT_TOOLS_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(RECENT_TOOLS_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const addRecentTool = useCallback((toolId: string) => {
    const updated = recordRecentToolId(toolId);
    setRecentIds(updated);
    window.dispatchEvent(new Event(RECENT_TOOLS_EVENT));
  }, []);

  const clearRecentTools = useCallback(() => {
    clearRecentToolIds();
    setRecentIds([]);
    window.dispatchEvent(new Event(RECENT_TOOLS_EVENT));
  }, []);

  const recentTools: ToolDefinition[] = recentIds
    .map((id) => getToolById(id))
    .filter((tool): tool is ToolDefinition => Boolean(tool && tool.status === 'available'));

  return {
    recentIds,
    recentTools,
    addRecentTool,
    clearRecentTools,
  };
}
