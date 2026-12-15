import { useRef } from 'react';
import type React from 'react';
import { useStableScrollerGutter } from '../../core/scroller-gutter.js';
import { UiRoot, useUi } from '../../context/index.js';

export type SettingsPageVariant = 'section' | 'embedded' | 'card';

export interface SettingsPageProps {
  readonly title?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly actions?: React.ReactNode;
  readonly children?: React.ReactNode;
  readonly readOnly?: boolean;
  readonly variant?: SettingsPageVariant;
  readonly className?: string;
}

function SettingsPageBody({
  title,
  description,
  actions,
  children,
  readOnly = false,
  variant,
  className,
}: SettingsPageProps) {
  const ui = useUi();
  const pageRef = useRef<HTMLDivElement | null>(null);
  useStableScrollerGutter(pageRef, true);

  const resolvedVariant: SettingsPageVariant = variant ?? (ui.embedded ? 'embedded' : 'section');
  const hasHeader = title !== undefined || description !== undefined || actions !== undefined;

  return (
    <div
      ref={pageRef}
      className={className ? `dp2-settings-page ${className}` : 'dp2-settings-page'}
      data-variant={resolvedVariant}
      data-embedded={ui.embedded ? 'true' : 'false'}
      data-readonly={readOnly ? 'true' : undefined}
    >
      {hasHeader ? (
        <header className="dp2-settings-header">
          <div className="dp2-settings-header-text">
            {title !== undefined ? (
              <div role="heading" aria-level={2} className="dp2-settings-title">
                {title}
              </div>
            ) : null}
            {description !== undefined ? <p className="dp2-settings-description">{description}</p> : null}
          </div>
          {actions !== undefined ? <div className="dp2-settings-header-actions">{actions}</div> : null}
        </header>
      ) : null}
      <fieldset className="dp2-settings-fieldset" disabled={readOnly}>
        <div className="dp2-settings-content">{children}</div>
      </fieldset>
    </div>
  );
}

export function SettingsPage(props: SettingsPageProps) {
  return (
    <UiRoot className="dp2-settings-root">
      <SettingsPageBody {...props} />
    </UiRoot>
  );
}
