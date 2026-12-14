import type React from 'react';
import { useUi } from '../../context/index.js';
import { Button } from '../../primitives/basic/index.js';

export interface DirtyBarProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly dirty: boolean;
  readonly saving?: boolean;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
  readonly saveLabel?: React.ReactNode;
  readonly discardLabel?: React.ReactNode;
  readonly savingLabel?: React.ReactNode;
  readonly disabled?: boolean;
}

export function DirtyBar({
  dirty,
  saving = false,
  onSave,
  onDiscard,
  saveLabel,
  discardLabel,
  savingLabel,
  disabled = false,
  className,
  children,
  ...rest
}: DirtyBarProps) {
  const { messages } = useUi();
  if (!dirty) return null;

  const resolvedSave = saveLabel ?? messages.save;
  const resolvedDiscard = discardLabel ?? messages.discard;
  const resolvedSaving = savingLabel ?? messages.saving;

  return (
    <div
      className={className ? `dp2-dirty-bar ${className}` : 'dp2-dirty-bar'}
      role="region"
      aria-live="polite"
      {...rest}
    >
      <span className="dp2-dirty-message">
        {children ?? (saving ? resolvedSaving : messages.unsavedChanges)}
      </span>
      <div className="dp2-dirty-actions">
        <Button variant="ghost" disabled={disabled || saving} onClick={onDiscard}>
          {resolvedDiscard}
        </Button>
        <Button variant="primary" loading={saving} disabled={disabled} onClick={onSave}>
          {saving ? resolvedSaving : resolvedSave}
        </Button>
      </div>
    </div>
  );
}
