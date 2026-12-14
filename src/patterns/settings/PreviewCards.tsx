import type React from 'react';

export interface PreviewCardOption<T extends string = string> {
  readonly value: T;
  readonly label: React.ReactNode;
  readonly content: React.ReactNode;
  readonly disabled?: boolean;
}

export interface PreviewCardsProps<T extends string = string> {
  readonly options: readonly PreviewCardOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function PreviewCards<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className,
}: PreviewCardsProps<T>) {
  return (
    <div className={className ? `dp2-preview-cards ${className}` : 'dp2-preview-cards'} role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            className="dp2-preview-card"
            aria-pressed={active}
            aria-label={typeof option.label === 'string' ? option.label : undefined}
            data-active={active ? 'true' : undefined}
            disabled={disabled || option.disabled}
            onClick={() => {
              if (!active && !disabled && !option.disabled) onChange(option.value);
            }}
          >
            <span className="dp2-preview-card-label">{option.label}</span>
            <span className="dp2-preview-card-content">{option.content}</span>
          </button>
        );
      })}
    </div>
  );
}

