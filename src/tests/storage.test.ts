import { describe, expect, it } from 'vitest';
import {
  clearRecentToolIds,
  MAX_RECENT_TOOLS,
  readRecentToolIds,
  readStoredTheme,
  recordRecentToolId,
  writeStoredTheme,
} from '../utils/storage';

describe('Local Storage Utilities', () => {
  it('defaults theme preference to system and persists explicit selections', () => {
    expect(readStoredTheme()).toBe('system');

    writeStoredTheme('dark');
    expect(readStoredTheme()).toBe('dark');

    writeStoredTheme('light');
    expect(readStoredTheme()).toBe('light');
  });

  it('records, deduplicates, orders, caps, and clears recently viewed tool IDs', () => {
    expect(readRecentToolIds()).toEqual([]);

    recordRecentToolId('pdf-merger');
    recordRecentToolId('json-formatter');
    recordRecentToolId('pdf-merger');

    expect(readRecentToolIds()).toEqual(['pdf-merger', 'json-formatter']);

    for (let i = 0; i < 15; i += 1) {
      recordRecentToolId(`tool-${i}`);
    }
    expect(readRecentToolIds()).toHaveLength(MAX_RECENT_TOOLS);

    clearRecentToolIds();
    expect(readRecentToolIds()).toEqual([]);
  });
});
