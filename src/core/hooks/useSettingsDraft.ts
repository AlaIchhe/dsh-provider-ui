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

  const mountedRef = useRef(true);
  const draftRef = useRef(draft);
  const onSaveRef = useRef(onSave);
  const isEqualRef = useRef(isEqual);
  const prevSourceRef = useRef(source);
  const saveTokenRef = useRef(0);
  const inFlightRef = useRef<{ snapshot: T; promise: Promise<boolean> } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    draftRef.current = draft;
    onSaveRef.current = onSave;
    isEqualRef.current = isEqual;
  }, [draft, isEqual, onSave]);

  useEffect(() => {
    const prevSource = prevSourceRef.current;
    prevSourceRef.current = source;
    if (!Object.is(prevSource, source)) {
      setDraftState((current) => {
        if (isEqualRef.current(current, prevSource)) {
          draftRef.current = source;
          return source;
        }
        return current;
      });
    }
  }, [source]);

  const setDraft = useCallback((next: T | ((prev: T) => T)) => {
    setError(null);
    const resolved = typeof next === 'function' ? (next as (p: T) => T)(draftRef.current) : next;
    draftRef.current = resolved;
    setDraftState(resolved);
  }, []);

  const patch = useCallback((partial: Partial<T>) => {
    setError(null);
    const resolved = { ...draftRef.current, ...partial };
    draftRef.current = resolved;
    setDraftState(resolved);
  }, []);

  const discard = useCallback(() => {
    setError(null);
    draftRef.current = source;
    setDraftState(source);
  }, [source]);

  const save = useCallback((): Promise<boolean> => {
    const snapshot = draftRef.current;
    const active = inFlightRef.current;
    if (active && isEqualRef.current(active.snapshot, snapshot)) {
      return active.promise;
    }

    const token = ++saveTokenRef.current;
    const run = async (): Promise<boolean> => {
      if (active) {
        await active.promise.catch(() => false);
      }
      if (mountedRef.current) {
        setSaving(true);
        setError(null);
      }
      try {
        await onSaveRef.current(snapshot);
        if (mountedRef.current && saveTokenRef.current === token) {
          setSaving(false);
        }
        return true;
      } catch (err) {
        if (mountedRef.current && saveTokenRef.current === token) {
          setError(err);
          setSaving(false);
        }
        return false;
      } finally {
        if (inFlightRef.current?.promise === promise) {
          inFlightRef.current = null;
        }
      }
    };

    const promise = run();
    inFlightRef.current = { snapshot, promise };
    return promise;
  }, []);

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
