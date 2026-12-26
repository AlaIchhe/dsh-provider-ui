import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type OptimisticCommitResult = boolean | void;

export interface UseOptimisticSettingsOptions<T extends object> {
  /** Latest confirmed source state from the Host / store / RPC. */
  readonly source: T;
  /**
   * Optional monotonic revision from the Host (e.g. `props.form.state.revision`).
   * When it advances, settled optimistic overrides are reconciled against the fresh source.
   */
  readonly revision?: number | string;
  /**
   * Persist one partial patch (alongside the merged optimistic snapshot).
   * Return `false` or throw to reject the write and roll back only the affected fields.
   * Directly compatible with DSH `props.form.mutate(...)` (`Promise<boolean>`).
   */
  readonly onCommit: (
    patch: Partial<T>,
    nextValue: T,
  ) => OptimisticCommitResult | Promise<OptimisticCommitResult>;
  /** Optional custom field equality comparator (defaults to `Object.is` + JSON fallback). */
  readonly isFieldEqual?: (a: unknown, b: unknown) => boolean;
  /** Optional error message used when `onCommit` resolves to `false`. */
  readonly rejectedMessage?: string;
}

export interface OptimisticSettingsState<T extends object> {
  /** Optimistic view: confirmed `source` overlaid with in-flight or awaiting-confirmation writes. */
  readonly value: T;
  /** True while at least one write is in flight or queued. */
  readonly pending: boolean;
  /** Fields currently in flight or queued. */
  readonly pendingKeys: ReadonlySet<keyof T>;
  /** Most recent rejection/error per field. */
  readonly errors: Readonly<Partial<Record<keyof T, unknown>>>;
  /** Convenience check: whether `key` currently has an in-flight or queued write. */
  readonly isPending: (key: keyof T) => boolean;
  /** Convenience getter: most recent error for `key`, if any. */
  readonly errorOf: (key: keyof T) => unknown;
  /** Apply a partial patch optimistically and enqueue its persistence in gesture order. */
  readonly update: (patch: Partial<T>) => Promise<boolean>;
  /** Apply a single field change optimistically and enqueue its persistence. */
  readonly setField: <K extends keyof T>(key: K, value: T[K]) => Promise<boolean>;
  /** Retry the most recent failed patch touching `key` (or all failed patches when omitted). */
  readonly retry: (key?: keyof T) => Promise<boolean>;
  /** Clear recorded error for `key` (or all fields when omitted). */
  readonly clearError: (key?: keyof T) => void;
}

interface OverlayEntry<V> {
  readonly value: V;
  readonly generation: number;
  readonly settled: boolean;
  readonly baseValue: unknown;
  readonly settledRevision: number | string | undefined;
}

interface QueuedJob<T extends object> {
  readonly keys: Array<keyof T>;
  readonly keySig: string;
  patch: Partial<T>;
  generation: number;
  readonly resolvers: Array<(accepted: boolean) => void>;
}

function defaultFieldEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function isEntryReconciled<T extends object>(
  entry: OverlayEntry<unknown>,
  confirmed: T[keyof T],
  revision: number | string | undefined,
  isFieldEqual: (a: unknown, b: unknown) => boolean,
): boolean {
  if (!entry.settled) return false;
  if (isFieldEqual(confirmed, entry.value)) return true;
  if (revision !== undefined && entry.settledRevision !== undefined && revision !== entry.settledRevision) {
    return true;
  }
  return !isFieldEqual(confirmed, entry.baseValue);
}

function buildView<T extends object>(
  source: T,
  overlay: ReadonlyMap<keyof T, OverlayEntry<unknown>>,
): T {
  if (overlay.size === 0) return source;
  const next = { ...source };
  for (const [key, entry] of overlay) {
    next[key] = entry.value as T[keyof T];
  }
  return next;
}

function collectPendingKeys<T extends object>(
  active: QueuedJob<T> | null,
  queue: readonly QueuedJob<T>[],
): ReadonlySet<keyof T> {
  const keys = new Set<keyof T>();
  if (active) {
    for (const k of active.keys) keys.add(k);
  }
  for (const job of queue) {
    for (const k of job.keys) keys.add(k);
  }
  return keys;
}

/**
 * Optimistic immediate-save settings manager aligned with native DSH preferences:
 * - Renders changes immediately without a Save button.
 * - Serializes writes in gesture order and coalesces rapid queued edits to the same key set.
 * - Preserves settled optimistic values until confirmed source/revision catches up (no snap-back flicker).
 * - Rolls back only failed fields while keeping unrelated edits intact, with per-field errors and retry.
 */
export function useOptimisticSettings<T extends object>({
  source,
  revision,
  onCommit,
  isFieldEqual = defaultFieldEqual,
  rejectedMessage = 'Settings update was rejected',
}: UseOptimisticSettingsOptions<T>): OptimisticSettingsState<T> {
  const sourceRef = useRef(source);
  const revisionRef = useRef(revision);
  const onCommitRef = useRef(onCommit);
  const isFieldEqualRef = useRef(isFieldEqual);
  const rejectedMessageRef = useRef(rejectedMessage);

  const mountedRef = useRef(true);
  const generationRef = useRef(0);
  const runningRef = useRef(false);
  const activeJobRef = useRef<QueuedJob<T> | null>(null);
  const queueRef = useRef<QueuedJob<T>[]>([]);
  const overlayRef = useRef<Map<keyof T, OverlayEntry<unknown>>>(new Map());
  const errorsRef = useRef<Partial<Record<keyof T, unknown>>>({});
  const failedPatchesRef = useRef<Map<keyof T, Partial<T>>>(new Map());

  const [overlay, setOverlay] = useState<ReadonlyMap<keyof T, OverlayEntry<unknown>>>(() => new Map());
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<keyof T>>(() => new Set());
  const [errors, setErrors] = useState<Readonly<Partial<Record<keyof T, unknown>>>>(
    () => ({}) as Partial<Record<keyof T, unknown>>,
  );

  const pruneOverlay = useCallback(() => {
    for (const [key, entry] of overlayRef.current) {
      if (isEntryReconciled(entry, sourceRef.current[key], revisionRef.current, isFieldEqualRef.current)) {
        overlayRef.current.delete(key);
      }
    }
  }, []);

  const syncState = useCallback(() => {
    if (!mountedRef.current) return;
    pruneOverlay();
    setOverlay(new Map(overlayRef.current));
    setPendingKeys(collectPendingKeys(activeJobRef.current, queueRef.current));
    setErrors({ ...errorsRef.current });
  }, [pruneOverlay]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    sourceRef.current = source;
    revisionRef.current = revision;
    onCommitRef.current = onCommit;
    isFieldEqualRef.current = isFieldEqual;
    rejectedMessageRef.current = rejectedMessage;
    pruneOverlay();
  }, [isFieldEqual, onCommit, pruneOverlay, rejectedMessage, revision, source]);

  const drain = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const job = queueRef.current.shift()!;
        activeJobRef.current = job;
        syncState();

        const nextValue = buildView(sourceRef.current, overlayRef.current);
        let accepted = false;
        let caughtError: unknown;
        try {
          const result = await onCommitRef.current(job.patch, nextValue);
          accepted = result !== false;
          if (!accepted) {
            caughtError = new Error(rejectedMessageRef.current);
          }
        } catch (err) {
          accepted = false;
          caughtError = err;
        }

        activeJobRef.current = null;

        for (const key of job.keys) {
          const entry = overlayRef.current.get(key);
          if (!entry || entry.generation !== job.generation) {
            // A newer optimistic edit superseded this write while it was in flight.
            continue;
          }
          if (accepted) {
            if (isFieldEqualRef.current(sourceRef.current[key], entry.value)) {
              overlayRef.current.delete(key);
            } else {
              overlayRef.current.set(key, {
                ...entry,
                settled: true,
                settledRevision: revisionRef.current,
              });
            }
          } else {
            overlayRef.current.delete(key);
            errorsRef.current = { ...errorsRef.current, [key]: caughtError };
            failedPatchesRef.current.set(key, job.patch);
          }
        }

        syncState();
        for (const resolve of job.resolvers) resolve(accepted);
      }
    } finally {
      runningRef.current = false;
      activeJobRef.current = null;
    }
  }, [syncState]);

  const update = useCallback(
    (patch: Partial<T>): Promise<boolean> => {
      const keys = Object.keys(patch) as Array<keyof T>;
      if (keys.length === 0) return Promise.resolve(true);

      pruneOverlay();
      const currentView = buildView(sourceRef.current, overlayRef.current);
      const hasChangeOrError = keys.some(
        (key) =>
          !isFieldEqualRef.current(currentView[key], patch[key]) ||
          errorsRef.current[key] !== undefined,
      );
      if (!hasChangeOrError) return Promise.resolve(true);

      const generation = ++generationRef.current;
      const nextErrors = { ...errorsRef.current };
      for (const key of keys) {
        delete nextErrors[key];
        failedPatchesRef.current.delete(key);
        const existing = overlayRef.current.get(key);
        overlayRef.current.set(key, {
          value: patch[key],
          generation,
          settled: false,
          baseValue: existing ? existing.baseValue : sourceRef.current[key],
          settledRevision: undefined,
        });
      }
      errorsRef.current = nextErrors;

      const keySig = keys.map(String).toSorted().join('\u0000');

      return new Promise<boolean>((resolve) => {
        const tail = queueRef.current[queueRef.current.length - 1];
        if (tail && tail.keySig === keySig) {
          tail.patch = { ...tail.patch, ...patch };
          tail.generation = generation;
          tail.resolvers.push(resolve);
        } else {
          queueRef.current.push({
            keys,
            keySig,
            patch: { ...patch },
            generation,
            resolvers: [resolve],
          });
        }
        syncState();
        void drain();
      });
    },
    [drain, pruneOverlay, syncState],
  );

  const setField = useCallback(
    <K extends keyof T>(key: K, fieldValue: T[K]): Promise<boolean> => {
      const patch = { [key]: fieldValue } as unknown as Partial<T>;
      return update(patch);
    },
    [update],
  );

  const retry = useCallback(
    async (key?: keyof T): Promise<boolean> => {
      if (key !== undefined) {
        const failed = failedPatchesRef.current.get(key);
        if (!failed) return true;
        return update(failed);
      }
      const uniquePatches = Array.from(new Set(failedPatchesRef.current.values()));
      if (uniquePatches.length === 0) return true;
      let allOk = true;
      for (const patch of uniquePatches) {
        const ok = await update(patch);
        if (!ok) allOk = false;
      }
      return allOk;
    },
    [update],
  );

  const clearError = useCallback(
    (key?: keyof T) => {
      if (key !== undefined) {
        if (errorsRef.current[key] === undefined && !failedPatchesRef.current.has(key)) return;
        const nextErrors = { ...errorsRef.current };
        delete nextErrors[key];
        errorsRef.current = nextErrors;
        failedPatchesRef.current.delete(key);
      } else {
        if (Object.keys(errorsRef.current).length === 0 && failedPatchesRef.current.size === 0) return;
        errorsRef.current = {};
        failedPatchesRef.current.clear();
      }
      syncState();
    },
    [syncState],
  );

  // Retire confirmed entries from render state as well as the queue's mutable map.
  // Otherwise a later external reset to baseValue would resurrect a settled edit.
  let remaining: Map<keyof T, OverlayEntry<unknown>> | undefined;
  for (const [key, entry] of overlay) {
    if (isEntryReconciled(entry, source[key], revision, isFieldEqual)) {
      remaining ??= new Map(overlay);
      remaining.delete(key);
    }
  }
  if (remaining) setOverlay(remaining);
  const value = useMemo(() => buildView(source, overlay), [source, overlay]);

  const isPending = useCallback((key: keyof T) => pendingKeys.has(key), [pendingKeys]);
  const errorOf = useCallback((key: keyof T) => errors[key], [errors]);

  return {
    value,
    pending: pendingKeys.size > 0,
    pendingKeys,
    errors,
    isPending,
    errorOf,
    update,
    setField,
    retry,
    clearError,
  };
}
