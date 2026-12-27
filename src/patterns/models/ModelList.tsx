import { useMemo, useRef, useState } from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import type { Tone } from '../../core/types.js';
import { Button, Chip, Switch, Tag, TextInput } from '../../primitives/basic/index.js';

export interface ModelTagSpec {
  readonly label: string;
  readonly tone?: Tone;
}

export interface ModelItem {
  readonly id: string;
  readonly name: string;
  readonly description?: React.ReactNode;
  readonly group?: string;
  readonly tags?: readonly (string | ModelTagSpec)[];
  readonly meta?: React.ReactNode;
  readonly disabled?: boolean;
}

export interface ModelListProps {
  readonly models: readonly ModelItem[];
  readonly enabledIds: ReadonlySet<string> | readonly string[];
  readonly onToggle: (id: string, enabled: boolean) => void;
  readonly onBatchToggle?: (ids: readonly string[], enabled: boolean) => void;
  readonly search?: string;
  readonly onSearchChange?: (query: string) => void;
  readonly searchable?: boolean;
  readonly searchPlaceholder?: string;
  readonly collapsibleGroups?: boolean;
  readonly defaultCollapsedGroups?: readonly string[];
  /** Show skeleton placeholder rows while initial models are loading (also used when `models` is empty and `refreshing` is true). */
  readonly loading?: boolean;
  /** Show an "Enabled only" filter chip in the toolbar. */
  readonly showEnabledFilter?: boolean;
  readonly enabledOnlyLabel?: React.ReactNode;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly refreshingLabel?: React.ReactNode;
  readonly enableAllLabel?: React.ReactNode;
  readonly disableAllLabel?: React.ReactNode;
  readonly clearLabel?: string;
  readonly emptyState?: React.ReactNode;
  readonly noMatchesState?: React.ReactNode;
  readonly renderActions?: (model: ModelItem, enabled: boolean) => React.ReactNode;
  readonly className?: string;
}

interface ModelGroupBucket {
  readonly key: string;
  readonly label?: string;
  readonly items: ModelItem[];
}

function toSet(input: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return input instanceof Set ? input : new Set(input);
}

function matchesQuery(model: ModelItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (model.id.toLowerCase().includes(q)) return true;
  if (model.name.toLowerCase().includes(q)) return true;
  if (model.group && model.group.toLowerCase().includes(q)) return true;
  if (typeof model.description === 'string' && model.description.toLowerCase().includes(q)) return true;
  if (model.tags) {
    for (const tag of model.tags) {
      const label = typeof tag === 'string' ? tag : tag.label;
      if (label.toLowerCase().includes(q)) return true;
    }
  }
  return false;
}

export function ModelList({
  models,
  enabledIds,
  onToggle,
  onBatchToggle,
  search: controlledSearch,
  onSearchChange,
  searchable = true,
  searchPlaceholder,
  collapsibleGroups = true,
  defaultCollapsedGroups = [],
  loading = false,
  showEnabledFilter = false,
  enabledOnlyLabel,
  onRefresh,
  refreshing = false,
  refreshLabel,
  refreshingLabel,
  enableAllLabel,
  disableAllLabel,
  clearLabel,
  emptyState,
  noMatchesState,
  renderActions,
  className,
}: ModelListProps) {
  const { messages } = useUi();
  const searchRef = useRef<HTMLInputElement>(null);
  const [internalSearch, setInternalSearch] = useState('');
  const [enabledOnly, setEnabledOnly] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(defaultCollapsedGroups));

  const query = controlledSearch ?? internalSearch;
  const setQuery = (next: string) => {
    if (controlledSearch === undefined) setInternalSearch(next);
    onSearchChange?.(next);
  };
  const clearQuery = () => {
    setQuery('');
    searchRef.current?.focus();
  };

  const enabledSet = useMemo(() => toSet(enabledIds), [enabledIds]);
  const hasQuery = query.trim().length > 0;
  const isFiltering = hasQuery || enabledOnly;
  const showSkeleton = models.length === 0 && (loading || refreshing);

  const filtered = useMemo(
    () =>
      models.filter(
        (model) => (!enabledOnly || enabledSet.has(model.id)) && matchesQuery(model, query),
      ),
    [enabledOnly, enabledSet, models, query],
  );

  const buckets = useMemo<readonly ModelGroupBucket[]>(() => {
    const map = new Map<string, ModelGroupBucket>();
    for (const model of filtered) {
      const groupName = model.group?.trim() || '';
      const key = groupName || '__ungrouped__';
      const existing = map.get(key);
      if (existing) {
        existing.items.push(model);
      } else {
        map.set(key, { key, label: groupName || undefined, items: [model] });
      }
    }
    return Array.from(map.values());
  }, [filtered]);

  const totalEnabled = useMemo(
    () => models.reduce((count, model) => count + (enabledSet.has(model.id) ? 1 : 0), 0),
    [enabledSet, models],
  );

  const actionableFiltered = useMemo(
    () => filtered.filter((model) => !model.disabled),
    [filtered],
  );
  const enableItems = actionableFiltered.filter((model) => !enabledSet.has(model.id));
  const disableItems = actionableFiltered.filter((model) => enabledSet.has(model.id));
  const scopeCount = isFiltering ? ` (${actionableFiltered.length})` : '';

  const toggleGroup = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const showToolbar = searchable || onRefresh || onBatchToggle || models.length > 0;

  return (
    <div className={className ? `dp2-model-list ${className}` : 'dp2-model-list'}>
      {showToolbar ? (
        <div className="dp2-model-toolbar">
          {searchable ? (
            <div className="dp2-model-search">
              <TextInput
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && query.length > 0) {
                    event.preventDefault();
                    clearQuery();
                  }
                }}
                placeholder={searchPlaceholder ?? messages.searchModels}
                aria-label={searchPlaceholder ?? messages.searchModels}
              />
              {query.length > 0 ? (
                <button
                  type="button"
                  className="dp2-model-search-clear"
                  aria-label={clearLabel ?? messages.clear}
                  onClick={clearQuery}
                >
                  {clearLabel ?? messages.clear}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="dp2-model-toolbar-actions">
            <span className="dp2-model-count" aria-live="polite">
              {isFiltering
                ? `${messages.matched} ${filtered.length}/${models.length} · ${messages.enabled} ${totalEnabled}/${models.length}`
                : `${messages.enabled} ${totalEnabled}/${models.length}`}
            </span>
            {showEnabledFilter && models.length > 0 ? (
              <Chip
                className="dp2-model-enabled-filter"
                active={enabledOnly}
                onClick={() => setEnabledOnly((prev) => !prev)}
              >
                {enabledOnlyLabel ?? messages.enabledOnly}
              </Chip>
            ) : null}
            {onBatchToggle && actionableFiltered.length > 0 ? (
              <>
                <Button
                  size="sm"
                  variant="subtle"
                  disabled={!enableItems.length}
                  onClick={() => onBatchToggle(enableItems.map((model) => model.id), true)}
                >
                  {enableAllLabel ?? `${messages.enableAll}${scopeCount}`}
                </Button>
                <Button
                  size="sm"
                  variant="subtle"
                  disabled={!disableItems.length}
                  onClick={() => onBatchToggle(disableItems.map((model) => model.id), false)}
                >
                  {disableAllLabel ?? `${messages.disableAll}${scopeCount}`}
                </Button>
              </>
            ) : null}
            {onRefresh ? (
              <Button size="sm" variant="default" loading={refreshing} onClick={onRefresh}>
                {refreshing ? refreshingLabel ?? messages.refreshing : refreshLabel ?? messages.refresh}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showSkeleton ? (
        <div className="dp2-model-skeleton" role="status" aria-busy="true" aria-label={messages.refreshing}>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="dp2-model-skeleton-row">
              <div className="dp2-model-skeleton-lines">
                <span className="dp2-model-skeleton-title" />
                <span className="dp2-model-skeleton-desc" />
              </div>
              <span className="dp2-model-skeleton-switch" />
            </div>
          ))}
        </div>
      ) : models.length === 0 ? (
        <div className="dp2-model-empty">{emptyState ?? messages.noModels}</div>
      ) : filtered.length === 0 ? (
        <div className="dp2-model-empty">
          <span>{noMatchesState ?? messages.noMatches}</span>
          <Button size="sm" variant="subtle" onClick={() => { clearQuery(); setEnabledOnly(false); }}>
            {clearLabel ?? messages.clear}
          </Button>
        </div>
      ) : (
        <div className="dp2-model-groups">
          {buckets.map((bucket) => {
            const isCollapsed =
              !isFiltering && bucket.label !== undefined && collapsibleGroups && collapsed.has(bucket.key);
            const groupEnabled = bucket.items.reduce(
              (count, model) => count + (enabledSet.has(model.id) ? 1 : 0),
              0,
            );

            return (
              <section key={bucket.key} className="dp2-model-group" data-collapsed={isCollapsed ? 'true' : undefined}>
                {bucket.label !== undefined ? (
                  collapsibleGroups ? (
                    <button
                      type="button"
                      className="dp2-model-group-head dp2-model-group-toggle"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleGroup(bucket.key)}
                    >
                      <span className="dp2-model-group-chevron" aria-hidden="true">
                        {isCollapsed ? '▸' : '▾'}
                      </span>
                      <span className="dp2-model-group-label">{bucket.label}</span>
                      <span className="dp2-model-group-count">
                        {groupEnabled}/{bucket.items.length}
                      </span>
                    </button>
                  ) : (
                    <div className="dp2-model-group-head">
                      <span className="dp2-model-group-label">{bucket.label}</span>
                      <span className="dp2-model-group-count">
                        {groupEnabled}/{bucket.items.length}
                      </span>
                    </div>
                  )
                ) : null}

                {!isCollapsed ? (
                  <div className="dp2-model-items" role="list">
                    {bucket.items.map((model) => {
                      const enabled = enabledSet.has(model.id);
                      return (
                        <div
                          key={model.id}
                          className="dp2-model-row"
                          role="listitem"
                          data-enabled={enabled ? 'true' : 'false'}
                          data-disabled={model.disabled ? 'true' : undefined}
                        >
                          <div className="dp2-model-row-info">
                            <div className="dp2-model-row-title-line">
                              <span className="dp2-model-row-name" title={model.name}>
                                {model.name}
                              </span>
                              {model.tags?.map((tag, idx) => {
                                const spec = typeof tag === 'string' ? { label: tag } : tag;
                                return (
                                  <Tag key={`${spec.label}-${idx}`} tone={spec.tone}>
                                    {spec.label}
                                  </Tag>
                                );
                              })}
                            </div>
                            {model.description !== undefined ? (
                              <div className="dp2-model-row-desc">{model.description}</div>
                            ) : null}
                            {model.meta !== undefined ? (
                              <div className="dp2-model-row-meta">{model.meta}</div>
                            ) : null}
                          </div>

                          <div className="dp2-model-row-trailing">
                            {renderActions ? (
                              <div className="dp2-model-row-actions">{renderActions(model, enabled)}</div>
                            ) : null}
                            <Switch
                              checked={enabled}
                              disabled={model.disabled}
                              aria-label={model.name}
                              onChange={(next) => onToggle(model.id, next)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
