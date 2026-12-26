import type React from 'react';

export const join = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

export function toAriaLabel(label: React.ReactNode, fallback: string): string {
  return typeof label === 'string' && label.length > 0 ? label : fallback;
}
