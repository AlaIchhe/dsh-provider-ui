export type Tone = 'default' | 'brand' | 'ok' | 'warn' | 'error' | 'idle';

export interface UiMessages {
  readonly showSecret: string;
  readonly hideSecret: string;
  readonly copy: string;
  readonly copied: string;
  readonly copyFailed: string;
  readonly confirm: string;
  readonly close: string;
  readonly save: string;
  readonly discard: string;
  readonly saving: string;
  readonly unsavedChanges: string;
  readonly refresh: string;
  readonly refreshing: string;
  readonly retry: string;
  readonly searchModels: string;
  readonly noModels: string;
  readonly noMatches: string;
  readonly clear: string;
  readonly enableAll: string;
  readonly disableAll: string;
  readonly enabled: string;
  readonly stale: string;
  readonly unavailable: string;
  readonly disabled: string;
}

export const DEFAULT_UI_MESSAGES: UiMessages = {
  showSecret: 'Show',
  hideSecret: 'Hide',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  confirm: 'Confirm',
  close: 'Close',
  save: 'Save',
  discard: 'Discard',
  saving: 'Saving…',
  unsavedChanges: 'Unsaved changes',
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  retry: 'Retry',
  searchModels: 'Filter models…',
  noModels: 'No models available',
  noMatches: 'No matching models',
  clear: 'Clear',
  enableAll: 'Enable all',
  disableAll: 'Disable all',
  enabled: 'Enabled',
  stale: 'Stale',
  unavailable: 'Unavailable',
  disabled: 'Disabled',
};
