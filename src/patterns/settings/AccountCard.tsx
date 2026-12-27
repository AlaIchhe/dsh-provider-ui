import { useId, type HTMLAttributes, type ReactNode } from 'react';

export interface AccountCardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  readonly title: ReactNode;
  readonly avatar?: ReactNode;
  readonly badge?: ReactNode;
  readonly subtitle?: ReactNode;
  readonly status?: ReactNode;
  readonly actions?: ReactNode;
  readonly footer?: ReactNode;
}

/** Presentation only: the caller owns identity, localized state and actions. */
export function AccountCard({
  title, avatar, badge, subtitle, status, actions, footer, children, className, ...rest
}: AccountCardProps) {
  const titleId = useId();
  return (
    <article className={className ? `dp2-account ${className}` : 'dp2-account'}
      aria-labelledby={rest['aria-label'] === undefined ? titleId : undefined} {...rest}>
      <div className="dp2-account-head">
        <div className="dp2-account-identity">
          {avatar != null && avatar !== false && <div className="dp2-account-avatar" aria-hidden="true">{avatar}</div>}
          <div className="dp2-account-info">
            <div className="dp2-account-line">
              <strong id={titleId} className="dp2-account-title">{title}</strong>
              {badge}
            </div>
            {subtitle != null && <div className="dp2-account-subtitle"
              title={typeof subtitle === 'string' ? subtitle : undefined}>{subtitle}</div>}
          </div>
        </div>
        {status != null && status !== false && <div className="dp2-account-status">{status}</div>}
        {actions != null && actions !== false && <div className="dp2-account-actions">{actions}</div>}
      </div>
      {children}
      {footer != null && footer !== false && <div className="dp2-account-footer">{footer}</div>}
    </article>
  );
}
