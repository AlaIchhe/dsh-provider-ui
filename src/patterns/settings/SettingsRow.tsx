import type React from 'react';

export interface SettingsRowProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  readonly title: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly control?: React.ReactNode;
  readonly aside?: React.ReactNode;
  readonly lead?: React.ReactNode;
  readonly children?: React.ReactNode;
  readonly note?: React.ReactNode;
  /** Tone for `note`: `'muted'` (default), `'accent'` (ownership/availability status), or `'warn'`. */
  readonly noteTone?: 'muted' | 'accent' | 'warn';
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
  sub = false,
  nested = false,
  disabled = false,
  layout = 'inline',
  controlWidth = 'compact',
  className,
  ...rest
}: SettingsRowProps) {
  const content = control ?? children;
  const classes = ['dp2-settings-row', className].filter(Boolean).join(' ');
  return (
    <div
      className={classes}
      data-layout={layout}
      data-control-width={controlWidth}
      data-sub={sub ? 'true' : undefined}
      data-nested={nested ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      {...rest}
    >
      <div className="dp2-settings-row-text">
        <div className="dp2-settings-row-head">
          <div className="dp2-settings-row-title-wrap">
            {lead !== undefined ? <div className="dp2-settings-row-lead">{lead}</div> : null}
            <div className="dp2-settings-row-title">{title}</div>
          </div>
          {aside !== undefined ? <div className="dp2-settings-row-aside">{aside}</div> : null}
        </div>
        {description !== undefined ? <div className="dp2-settings-row-description">{description}</div> : null}
        {note !== undefined ? (
          <div className="dp2-settings-row-note" data-tone={noteTone}>
            {note}
          </div>
        ) : null}
      </div>
      {content !== undefined ? <div className="dp2-settings-row-control">{content}</div> : null}
    </div>
  );
}
