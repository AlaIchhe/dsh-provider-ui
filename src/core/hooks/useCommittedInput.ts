import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export interface UseCommittedInputOptions {
  readonly value: string;
  readonly onCommit: (value: string) => void;
  readonly debounceMs?: number;
  /** Trim leading and trailing whitespace before committing (useful for URLs and API keys). */
  readonly trim?: boolean;
}

export interface CommittedInputBindings {
  readonly value: string;
  readonly dirty: boolean;
  readonly composing: boolean;
  readonly commitNow: () => void;
  readonly revert: () => void;
  readonly inputProps: {
    readonly value: string;
    readonly onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    readonly onCompositionStart: () => void;
    readonly onCompositionEnd: (event: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    readonly onBlur: () => void;
    readonly onKeyDown: (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  };
}

/**
 * IME-safe input state manager.
 * - Never interrupts an active CJK composition when external `value` updates.
 * - Optional debounced commit while typing, immediate commit on Enter/blur.
 * - Escape reverts to the pre-edit value and cancels any pending debounce.
 */
export function useCommittedInput({
  value,
  onCommit,
  debounceMs = 0,
  trim = false,
}: UseCommittedInputOptions): CommittedInputBindings {
  const [draft, setDraft] = useState(value);
  const [composing, setComposing] = useState(false);
  const composingRef = useRef(false);
  const editedRef = useRef(false);
  const beforeEditRef = useRef(value);
  const draftRef = useRef(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  // Sync external updates only when not composing and not holding an uncommitted local edit
  useEffect(() => {
    if (!composingRef.current && !editedRef.current) {
      draftRef.current = value;
      beforeEditRef.current = value;
      setDraft(value);
    }
  }, [value]);

  const flush = useCallback(
    (nextValue: string) => {
      clearTimer();
      editedRef.current = false;
      const normalized = trim ? nextValue.trim() : nextValue;
      draftRef.current = normalized;
      beforeEditRef.current = normalized;
      if (normalized !== nextValue) {
        setDraft(normalized);
      }
      if (normalized !== value) {
        onCommit(normalized);
      }
    },
    [clearTimer, onCommit, trim, value],
  );

  const schedule = useCallback(
    (nextValue: string) => {
      if (debounceMs <= 0) return;
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (!composingRef.current) {
          flush(nextValue);
        }
      }, debounceMs);
    },
    [clearTimer, debounceMs, flush],
  );

  const commitNow = useCallback(() => {
    if (composingRef.current) return;
    flush(draftRef.current);
  }, [flush]);

  const revert = useCallback(() => {
    clearTimer();
    editedRef.current = false;
    const base = beforeEditRef.current;
    draftRef.current = base;
    setDraft(base);
  }, [clearTimer]);

  const onChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value;
      if (!editedRef.current) {
        beforeEditRef.current = value;
        editedRef.current = true;
      }
      draftRef.current = next;
      setDraft(next);
      if (!composingRef.current) {
        schedule(next);
      }
    },
    [schedule, value],
  );

  const onCompositionStart = useCallback(() => {
    composingRef.current = true;
    setComposing(true);
    clearTimer();
  }, [clearTimer]);

  const onCompositionEnd = useCallback(
    (event: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      composingRef.current = false;
      setComposing(false);
      const next = event.currentTarget.value;
      draftRef.current = next;
      setDraft(next);
      schedule(next);
    },
    [schedule],
  );

  const onBlur = useCallback(() => {
    if (!composingRef.current && editedRef.current) {
      flush(draftRef.current);
    }
  }, [flush]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (composingRef.current || event.nativeEvent.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        revert();
      } else if (event.key === 'Enter' && event.currentTarget.tagName === 'INPUT') {
        flush(draftRef.current);
      }
    },
    [flush, revert],
  );

  return {
    value: draft,
    dirty: draft !== value,
    composing,
    commitNow,
    revert,
    inputProps: {
      value: draft,
      onChange,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
      onKeyDown,
    },
  };
}
