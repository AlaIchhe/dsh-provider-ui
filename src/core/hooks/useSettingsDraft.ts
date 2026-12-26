import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSettingsDraftOptions<T> {
  readonly source: T;
  /** Keep this callback stable per target to deduplicate saves across renders. */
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
  const prevSourceRef = useRef(source);
  const inFlightRef = useRef<{
    snapshot: T;
    target: typeof onSave;
    promise: Promise<boolean>;
  } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    const prevSource = prevSourceRef.current;
    prevSourceRef.current = source;
    if (!Object.is(prevSource, source)) {
      setDraftState((current) => isEqual(current, prevSource) ? source : current);
    }
  }, [isEqual, source]);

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
    if (active && active.target === onSave && isEqual(active.snapshot, snapshot)) {
      return active.promise;
    }

    setSaving(true);
    setError(null);
    const run = async () => {
      if (active) await active.promise;
      await onSave(snapshot);
    };

    // Promise handlers run after registration, even when onSave throws synchronously.
    const finish = (ok: boolean, failure: unknown) => {
      if (inFlightRef.current?.promise === promise) {
        inFlightRef.current = null;
        if (mountedRef.current) {
          setSaving(false);
          if (!ok) setError(failure);
        }
      }
      return ok;
    };
    const promise: Promise<boolean> = run().then(() => finish(true, null), (err) => finish(false, err));
    inFlightRef.current = { snapshot, target: onSave, promise };
    return promise;
  }, [isEqual, onSave]);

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
