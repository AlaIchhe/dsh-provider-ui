import type { DshConfigPageForm, DshJsonValue, DshSettingsPathOp } from './types.js';

export interface DshFormCommitOptions {
  /** Optional leading path segments prepended to each patch key. */
  readonly prefix?: readonly string[];
}

/**
 * Convert a shallow partial settings patch into DSH `SettingsPathOp[]`.
 * Keys with value `undefined` emit `{ op: 'unset' }`; all other keys emit `{ op: 'set' }`.
 */
export function toDshSettingsPathOps<T extends object>(
  patch: Partial<T>,
  options: DshFormCommitOptions = {},
): DshSettingsPathOp[] {
  const prefix = options.prefix ?? [];
  const ops: DshSettingsPathOp[] = [];
  for (const [key, value] of Object.entries(patch)) {
    const path = [...prefix, key];
    if (value === undefined) {
      ops.push({ op: 'unset', path });
    } else {
      ops.push({ op: 'set', path, value: value as DshJsonValue });
    }
  }
  return ops;
}

/**
 * Persist a partial settings patch through a DSH `ConfigPageForm` using its current revision.
 * Pairs directly with `useOptimisticSettings({ onCommit })`.
 * Returns `false` when the form is absent, read-only, or rejects the write (e.g. revision conflict).
 */
export async function commitDshConfigForm<T extends object>(
  form: DshConfigPageForm<T> | undefined,
  patch: Partial<T>,
  options?: DshFormCommitOptions,
): Promise<boolean> {
  if (!form || !form.state.writable) return false;
  const ops = toDshSettingsPathOps(patch, options);
  if (ops.length === 0) return true;
  return form.mutate(ops, form.state.revision);
}
