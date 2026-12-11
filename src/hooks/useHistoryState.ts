import { useCallback, useState } from 'react';

interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function useHistoryState<T>(initialValue: T, maxHistory = 40) {
  const [stack, setStack] = useState<HistoryStack<T>>({
    past: [],
    present: initialValue,
    future: [],
  });

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setStack((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev.present) : next;
        const past = [...prev.past.slice(-(maxHistory - 1)), prev.present];
        return { past, present: resolved, future: [] };
      });
    },
    [maxHistory],
  );

  const undo = useCallback(() => {
    setStack((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setStack((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  const reset = useCallback(
    (value: T = initialValue) => {
      setStack({ past: [], present: value, future: [] });
    },
    [initialValue],
  );

  return {
    state: stack.present,
    set,
    undo,
    redo,
    reset,
    canUndo: stack.past.length > 0,
    canRedo: stack.future.length > 0,
  };
}
