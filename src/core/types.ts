export type Tone = 'default' | 'brand' | 'ok' | 'warn' | 'error' | 'idle';

export interface UiMessages {
  readonly showSecret: string;
  readonly hideSecret: string;
  readonly copy: string;
  readonly copied: string;
  readonly copyFailed: string;
  readonly confirm: string;
  readonly close: string;
  readonly dismiss: string;
  readonly save: string;
  readonly discard: string;
  readonly saving: string;
  readonly unsavedChanges: string;
  readonly refresh: string;
  readonly refreshing: string;
  readonly retry: string;
  readonly settings: string;
  readonly searchModels: string;
  readonly noModels: string;
  readonly noMatches: string;
  readonly clear: string;
  readonly enableAll: string;
  readonly disableAll: string;
  readonly enabled: string;
  readonly enabledOnly: string;
  readonly matched: string;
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
  dismiss: 'Dismiss',
  save: 'Save',
  discard: 'Discard',
  saving: 'Saving…',
  unsavedChanges: 'Unsaved changes',
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  retry: 'Retry',
  settings: 'Settings',
  searchModels: 'Filter models…',
  noModels: 'No models available',
  noMatches: 'No matching models',
  clear: 'Clear',
  enableAll: 'Enable all',
  disableAll: 'Disable all',
  enabled: 'Enabled',
  enabledOnly: 'Enabled only',
  matched: 'Matched',
  stale: 'Stale',
  unavailable: 'Unavailable',
  disabled: 'Disabled',
};

export const ZH_CN_UI_MESSAGES: UiMessages = {
  showSecret: '显示',
  hideSecret: '隐藏',
  copy: '复制',
  copied: '已复制',
  copyFailed: '复制失败',
  confirm: '确认',
  close: '关闭',
  dismiss: '关闭',
  save: '保存',
  discard: '放弃',
  saving: '保存中…',
  unsavedChanges: '有未保存的更改',
  refresh: '刷新',
  refreshing: '刷新中…',
  retry: '重试',
  settings: '设置',
  searchModels: '筛选模型…',
  noModels: '暂无可用模型',
  noMatches: '无匹配模型',
  clear: '清空',
  enableAll: '全部启用',
  disableAll: '全部禁用',
  enabled: '已启用',
  enabledOnly: '仅看已启用',
  matched: '匹配',
  stale: '数据可能已过期',
  unavailable: '暂不可用',
  disabled: '已禁用',
};

/** Resolve the built-in default UI message bundle for a BCP-47 locale tag (`zh*` -> Simplified Chinese, else English). */
export function resolveUiMessages(locale?: string): UiMessages {
  if (typeof locale === 'string' && /^zh(?:$|[-_])/i.test(locale.trim())) {
    return ZH_CN_UI_MESSAGES;
  }
  return DEFAULT_UI_MESSAGES;
}

/** Read the host document's `<html lang>` attribute when running in a browser. */
export function detectDocumentLocale(doc?: Document): string | undefined {
  const lang = doc?.documentElement?.lang?.trim();
  return lang ? lang : undefined;
}
