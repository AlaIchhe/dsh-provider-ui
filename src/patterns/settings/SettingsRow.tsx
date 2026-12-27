import { useId } from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import { connectControl, join } from '../../primitives/basic/utils.js';

export interface SettingsRowProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  readonly title: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly control?: React.ReactNode;
  readonly aside?: React.ReactNode;
  readonly lead?: React.ReactNode;
  readonly children?: React.ReactNode;
  readonly note?: React.ReactNode;
  /** Tone for `note`: `'muted'` (default), `'accent'`, `'warn'`, or `'error'`. */
  readonly noteTone?: 'muted' | 'accent' | 'warn' | 'error';
  /** Marks an in-flight optimistic write for this row without locking unrelated rows. */
  readonly busy?: boolean;
  /** Inline error shown below this row when an optimistic write is rejected or fails. */
  readonly error?: React.ReactNode;
  /** Optional inline retry action paired with `error`. */
  readonly onRetry?: () => void;
  /** Custom label for the inline retry button (defaults to `UiMessages.retry`). */
  readonly retryLabel?: React.ReactNode;
  readonly sub?: boolean;
  readonly nested?: boolean;
  readonly disabled?: boolean;
  readonly layout?: 'inline' | 'block';
  /** Hint for narrow-container wrapping (`wide` gives segmented/input controls more room). */
  readonly controlWidth?: 'compact' | 'wide';
}

export function SettingsRow({
  title,
  description,
  control,
  aside,
  lead,
  children,
  note,
  noteTone = 'muted',
  busy = false,
  error,
  onRetry,
  retryLabel,
  sub = false,
  nested = false,
  disabled = false,
  layout = 'inline',
  controlWidth = 'compact',
  className,
  ...rest
}: SettingsRowProps) {
  const { messages } = useUi();
  const content = control ?? children;
  const hasError = error !== undefined && error !== null && error !== false;
  const id = useId(), titleId = `${id}-title`, descriptionId = `${id}-description`;
  const noteId = `${id}-note`, errorId = `${id}-error`;
  const invalid = hasError || noteTone === 'error';
  const controlContent = connectControl(content, {
    labelledBy: titleId,
    describedBy: join(description !== undefined && descriptionId, note !== undefined && noteId, hasError && errorId),
    invalid, disabled,
  });
  return (
    <div
      className={join('dp2-settings-row', className)}
      data-layout={layout}
      data-control-width={controlWidth}
      data-sub={sub ? 'true' : undefined}
      data-nested={nested ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      data-busy={busy ? 'true' : undefined}
      data-error={hasError ? 'true' : undefined}
      {...rest}
    >
      <div className="dp2-settings-row-text">
        <div className="dp2-settings-row-head">
          <div className="dp2-settings-row-title-wrap">
            {lead !== undefined ? <div className="dp2-settings-row-lead">{lead}</div> : null}
            <div id={titleId} className="dp2-settings-row-title">{title}</div>
          </div>
          {aside !== undefined ? <div className="dp2-settings-row-aside">{aside}</div> : null}
        </div>
        {description !== undefined ? <div id={descriptionId} className="dp2-settings-row-description">{description}</div> : null}
        {note !== undefined ? (
          <div id={noteId} className="dp2-settings-row-note" data-tone={noteTone}>
            {note}
          </div>
        ) : null}
        {hasError ? (
          <div id={errorId} className="dp2-settings-row-error" role="alert">
            <span className="dp2-settings-row-error-text">{error}</span>
            {onRetry ? (
              <button
                type="button"
                className="dp2-settings-row-retry"
                disabled={disabled || busy}
                onClick={onRetry}
              >
                {retryLabel ?? messages.retry}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {content !== undefined ? (
        <div className="dp2-settings-row-control" aria-busy={busy || undefined} inert={disabled || undefined}>
          {controlContent}
        </div>
      ) : null}
    </div>
  );
}
