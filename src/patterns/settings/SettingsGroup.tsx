import type React from 'react';

export interface SettingsGroupProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  readonly title: React.ReactNode;
  readonly children?: React.ReactNode;
}

export function SettingsGroup({ title, children, className, ...rest }: SettingsGroupProps) {
  return (
    <section className={className ? `dp2-settings-group ${className}` : 'dp2-settings-group'} {...rest}>
      <div role="heading" aria-level={3} className="dp2-settings-group-title">
        {title}
      </div>
      <div className="dp2-settings-group-content">{children}</div>
    </section>
  );
}

