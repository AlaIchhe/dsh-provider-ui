import React from 'react';
import type { ModelListItem } from '../types.js';
import { Button, Tag, TextInput } from './Primitives.js';

export interface ModelListProps {
  readonly items: readonly ModelListItem[];
  readonly onToggle: (id: string, nextEnabled: boolean) => void;
  readonly disabled?: boolean;
  readonly hint?: React.ReactNode;
  readonly emptyText?: React.ReactNode;
  readonly searchPlaceholder?: string;
  /** Auto-enable search box when item count exceeds this threshold. Set false to force off, true to force on. */
  readonly searchable?: boolean;
  readonly searchThreshold?: number;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly refreshingLabel?: React.ReactNode;
  readonly onSelectAll?: () => void;
  readonly onSelectNone?: () => void;
  readonly selectAllLabel?: React.ReactNode;
  readonly selectNoneLabel?: React.ReactNode;
  readonly switchAriaSuffix?: string;
  readonly warning?: React.ReactNode;
}

export function ModelList({
  items,
  onToggle,
  disabled = false,
  hint,
  emptyText,
  searchPlaceholder = 'Search models…',
  searchable,
  searchThreshold = 8,
  onRefresh,
  refreshing = false,
  refreshLabel = 'Refresh',
  refreshingLabel = 'Refreshing…',
  onSelectAll,
  onSelectNone,
  selectAllLabel = 'All',
  selectNoneLabel = 'None',
  switchAriaSuffix = '',
  warning,
}: ModelListProps) {
  const [query, setQuery] = React.useState('');

  const showSearch = searchable ?? items.length > searchThreshold;
  const trimmed = query.trim().toLowerCase();

  const filtered = React.useMemo(() => {
    if (!trimmed) return items;
    return items.filter((item) => {
      const hay = [item.id, item.name, item.description ?? '', item.group ?? '']
        .join(' ')
        .toLowerCase();
      return hay.includes(trimmed);
    });
  }, [items, trimmed]);

  const grouped = React.useMemo(() => {
    const hasGroups = filtered.some((item) => Boolean(item.group));
    if (!hasGroups) {
      return [{ group: '', rows: filtered }];
    }
    const order: string[] = [];
    const map = new Map<string, ModelListItem[]>();
    for (const item of filtered) {
      const key = item.group ?? '';
      let list = map.get(key);
      if (!list) {
        list = [];
        map.set(key, list);
        order.push(key);
      }
      list.push(item);
    }
    return order.map((group) => ({ group, rows: map.get(group)! }));
  }, [filtered]);

  const hasToolbar = Boolean(hint || onRefresh || onSelectAll || onSelectNone);

  return (
    <div className="dpui-model-list">
      {hasToolbar ? (
        <div className="dpui-row-between">
          {hint ? <span className="dpui-muted">{hint}</span> : <span />}
          <div className="dpui-row">
            {onSelectAll ? (
              <Button disabled={disabled || items.length === 0} onClick={onSelectAll}>
                {selectAllLabel}
              </Button>
            ) : null}
            {onSelectNone ? (
              <Button disabled={disabled || items.length === 0} onClick={onSelectNone}>
                {selectNoneLabel}
              </Button>
            ) : null}
            {onRefresh ? (
              <Button disabled={refreshing} onClick={onRefresh}>
                {refreshing ? refreshingLabel : refreshLabel}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showSearch ? (
        <TextInput
          type="search"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      ) : null}

      {filtered.length === 0 ? (
        <p className="dpui-muted" role="status">
          {emptyText ?? 'No models available.'}
        </p>
      ) : (
        <div className="dpui-model-scroll">
          {grouped.map((section) => (
            <section key={section.group || '_default'} className="dpui-model-group">
              {section.group ? (
                <div className="dpui-model-group-head">
                  <span>{section.group}</span>
                  <span className="dpui-muted">{section.rows.length}</span>
                </div>
              ) : null}
              {section.rows.map((item) => {
                const rowDisabled = disabled || item.disabled === true;
                return (
                  <div
                    key={item.id}
                    className="dpui-model-row"
                    data-enabled={item.enabled ? 'true' : 'false'}
                    title={item.title ?? item.id}
                  >
                    <div className="dpui-model-info">
                      <div className="dpui-row">
                        <span className="dpui-model-name">{item.name}</span>
                        {item.badges?.map((badge) => (
                          <Tag key={badge.label} tone={badge.tone ?? 'ok'}>
                            {badge.label}
                          </Tag>
                        ))}
                      </div>
                      {item.description ? (
                        <span className="dpui-field-desc">{item.description}</span>
                      ) : null}
                      {item.meta && item.meta.length > 0 ? (
                        <div className="dpui-model-meta">
                          {item.meta.map((m, idx) => (
                            <span key={`${m}-${idx}`}>{m}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      className="dpui-switch"
                      aria-checked={item.enabled}
                      aria-label={switchAriaSuffix ? `${item.name} ${switchAriaSuffix}` : item.name}
                      disabled={rowDisabled}
                      onClick={() => {
                        if (!rowDisabled) onToggle(item.id, !item.enabled);
                      }}
                    >
                      <span className="dpui-switch-thumb" />
                    </button>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {warning ? (
        <p className="dpui-field-desc" role="status" style={{ color: 'var(--dsw-alias-state-warn-primary, #d99b28)' }}>
          {warning}
        </p>
      ) : null}
    </div>
  );
}
