import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSettingsDraftOptions<T> {
  readonly source: T;
  readonly onSave: (draft: T) => void | Promise<void>;
  readonly isEqual?: (a: T, b: T) => boolean;
}

export interface SettingsDraftState<T> {
  readonly draft: T;
  readonly dirty: boolean;
  readonly saving: boolean;
  readonly error: unknown;
  readonly setDraft: (next: T | ((prev: T) => T)) => void;
  readonly patch: (partial: Partial<T>) => void;
  readonly save: () => Promise<boolean>;
  readonly discard: () => void;
}

function defaultEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Race-safe settings draft manager that consolidates dirty tracking,
 * remote source synchronization, discard, and async save deduplication.
 */
export function useSettingsDraft<T>({
  source,
  onSave,
  isEqual = defaultEqual,
}: UseSettingsDraftOptions<T>): SettingsDraftState<T> {
  const [draft, setDraftState] = useState<T>(source);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const dirty = !isEqual(draft, source);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const saveTokenRef = useRef(0);

  useEffect(() => {
    if (!dirtyRef.current) {
      setDraftState(source);
    }
  }, [source]);

  const setDraft = useCallback((next: T | ((prev: T) => T)) => {
    setError(null);
    setDraftState(next);
  }, []);

  const patch = useCallback((partial: Partial<T>) => {
    setError(null);
    setDraftState((prev) => ({ ...prev, ...partial }));
  }, []);

  const discard = useCallback(() => {
    setError(null);
    setDraftState(source);
  }, [source]);

  const save = useCallback(async (): Promise<boolean> => {
    const token = ++saveTokenRef.current;
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      if (saveTokenRef.current === token) {
        setSaving(false);
      }
      return true;
    } catch (err) {
      if (saveTokenRef.current === token) {
        setError(err);
        setSaving(false);
      }
      return false;
    }
  }, [draft, onSave]);

  return {
    draft,
    dirty,
    saving,
    error,
    setDraft,
    patch,
    save,
    discard,
  };
}
