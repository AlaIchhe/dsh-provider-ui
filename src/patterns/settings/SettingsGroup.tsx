import type React from 'react';

export interface SettingsGroupProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  readonly title: React.ReactNode;
  readonly children?: React.ReactNode;
}

export function SettingsGroup({ title, children, className, ...rest }: SettingsGroupProps) {
  return (
    <section className={className ? `dp2-settings-group ${className}` : 'dp2-settings-group'} {...rest}>
      <h3 className="dp2-settings-group-title">{title}</h3>
      <div className="dp2-settings-group-content">{children}</div>
    </section>
  );
}

