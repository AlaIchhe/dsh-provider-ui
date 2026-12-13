import { useMemo, useState } from 'react';
import type React from 'react';
import type { ModelListItem } from '../types.js';
import { Button, Switch, Tag, TextInput } from './Primitives.js';

export interface ModelListProps {
  readonly items: readonly ModelListItem[];
  readonly onToggle: (id: string, nextEnabled: boolean) => void;
  readonly disabled?: boolean;
  readonly hint?: React.ReactNode;
  readonly emptyText?: React.ReactNode;
  readonly noMatchText?: React.ReactNode;
  readonly clearSearchLabel?: React.ReactNode;
  readonly searchPlaceholder?: string;
  /** Auto-enable search box when item count exceeds this threshold. Set false to force off, true to force on. */
  readonly searchable?: boolean;
  readonly searchThreshold?: number;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly refreshingLabel?: React.ReactNode;
  /** Invoked with the currently visible (filtered) item IDs. */
  readonly onSelectAll?: (visibleIds: readonly string[]) => void;
  /** Invoked with the currently visible (filtered) item IDs. */
  readonly onSelectNone?: (visibleIds: readonly string[]) => void;
  readonly selectAllLabel?: React.ReactNode;
  readonly selectNoneLabel?: React.ReactNode;
  readonly switchAriaSuffix?: string;
  readonly warning?: React.ReactNode;
  /** Override internal scroll container height (`'none'` disables inner scrolling). */
  readonly maxHeight?: number | string | 'none';
  readonly className?: string;
}

export function ModelList({
  items,
  onToggle,
  disabled = false,
  hint,
  emptyText,
  noMatchText = 'No matching models.',
  clearSearchLabel = 'Clear',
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
  maxHeight,
  className,
}: ModelListProps) {
  const [query, setQuery] = useState('');

  const showSearch = searchable ?? items.length > searchThreshold;
  const trimmed = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!trimmed) return items;
    return items.filter((item) => {
      const hay = [
        item.id,
        item.name,
        item.description ?? '',
        item.group ?? '',
        ...(item.badges?.map((b) => b.label) ?? []),
        ...(item.meta ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(trimmed);
    });
  }, [items, trimmed]);

  const visibleIds = useMemo(() => filtered.map((item) => item.id), [filtered]);

  const grouped = useMemo(() => {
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
  const scrollStyle: React.CSSProperties | undefined =
    maxHeight === 'none'
      ? { maxHeight: 'none', overflowY: 'visible' }
      : maxHeight !== undefined
        ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight }
        : undefined;

  return (
    <div className={className ? `dpui-model-list ${className}` : 'dpui-model-list'}>
      {hasToolbar ? (
        <div className="dpui-row-between">
          {hint ? <span className="dpui-muted">{hint}</span> : <span />}
          <div className="dpui-row">
            {onSelectAll ? (
              <Button
                disabled={disabled || filtered.length === 0}
                onClick={() => onSelectAll(visibleIds)}
              >
                {selectAllLabel}
              </Button>
            ) : null}
            {onSelectNone ? (
              <Button
                disabled={disabled || filtered.length === 0}
                onClick={() => onSelectNone(visibleIds)}
              >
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

      {items.length === 0 ? (
        <p className="dpui-muted" role="status">
          {emptyText ?? 'No models available.'}
        </p>
      ) : filtered.length === 0 ? (
        <div className="dpui-model-empty" role="status">
          <p className="dpui-muted">{noMatchText}</p>
          {trimmed ? (
            <Button size="sm" onClick={() => setQuery('')}>
              {clearSearchLabel}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="dpui-model-scroll" style={scrollStyle}>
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
                        {item.badges?.map((badge, idx) => (
                          <Tag key={`${badge.label}-${idx}`} tone={badge.tone ?? 'ok'}>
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
                    <Switch
                      checked={item.enabled}
                      disabled={rowDisabled}
                      aria-label={switchAriaSuffix ? `${item.name} ${switchAriaSuffix}` : item.name}
                      onChange={(nextEnabled) => onToggle(item.id, nextEnabled)}
                    />
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {warning ? (
        <p className="dpui-field-desc" data-warn="true" role="status">
          {warning}
        </p>
      ) : null}
    </div>
  );
}
