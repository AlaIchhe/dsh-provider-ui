import { createContext, useContext, useEffect, useInsertionEffect, useMemo, useState } from 'react';
import type React from 'react';
import {
  DEFAULT_UI_MESSAGES,
  PROVIDER_UI_STYLE_VERSION,
  mountProviderUiStyles,
  type OverlayViewport,
  type UiMessages,
} from '../core/index.js';

export type UiThemeMode = 'light' | 'dark';

export interface UiPortalProps {
  readonly children?: React.ReactNode;
  readonly onKeyDown?: (event: KeyboardEvent) => void;
  readonly onKeyDownCapture?: (event: KeyboardEvent) => void;
}

export type UiPortalComponent = React.ComponentType<UiPortalProps>;

export interface UiContextValue {
  readonly portal?: UiPortalComponent;
  readonly viewport?: OverlayViewport;
  readonly theme?: UiThemeMode;
  readonly isMobile: boolean;
  readonly embedded: boolean;
  readonly close?: () => void;
  readonly messages: UiMessages;
}

export interface UiProviderProps {
  readonly portal?: UiPortalComponent;
  readonly viewport?: OverlayViewport;
  readonly theme?: UiThemeMode;
  readonly isMobile?: boolean;
  readonly embedded?: boolean;
  readonly close?: () => void;
  readonly messages?: Partial<UiMessages>;
  readonly children?: React.ReactNode;
}

const defaultContext: UiContextValue = {
  isMobile: false,
  embedded: false,
  messages: DEFAULT_UI_MESSAGES,
};

const UiContext = createContext<UiContextValue>(defaultContext);

export function useUi(): UiContextValue {
  return useContext(UiContext);
}

export function UiProvider({
  portal,
  viewport,
  theme,
  isMobile,
  embedded,
  close,
  messages,
  children,
}: UiProviderProps) {
  const parent = useContext(UiContext);
  const mergedMessages = useMemo<UiMessages>(
    () => (messages ? { ...parent.messages, ...messages } : parent.messages),
    [messages, parent.messages],
  );
  const value = useMemo<UiContextValue>(
    () => ({
      portal: portal ?? parent.portal,
      viewport: viewport ?? parent.viewport,
      theme: theme ?? parent.theme,
      isMobile: isMobile ?? parent.isMobile,
      embedded: embedded ?? parent.embedded,
      close: close ?? parent.close,
      messages: mergedMessages,
    }),
    [close, embedded, isMobile, mergedMessages, parent, portal, theme, viewport],
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

function detectDocumentTheme(doc: Document | undefined): UiThemeMode | undefined {
  if (!doc) return undefined;
  const root = doc.documentElement;
  const body = doc.body;
  if (
    root?.hasAttribute('data-ds-dark-theme') ||
    body?.hasAttribute('data-ds-dark-theme') ||
    root?.classList.contains('dark') ||
    body?.classList.contains('dark')
  ) {
    return 'dark';
  }
  return undefined;
}

export interface UiRootProps extends React.ComponentPropsWithRef<'div'> {
  /** Override theme mode for this subtree. */
  readonly theme?: UiThemeMode;
  /** Render with `display: contents` (useful inside DocumentPortal). */
  readonly contents?: boolean;
}

/**
 * Style scope root (`data-dpui="v2"`). Auto-mounts the versioned `@layer dpui`
 * stylesheet with document-scoped reference counting and propagates resolved
 * light/dark theme surface tokens.
 */
export function UiRoot({
  theme: themeProp,
  contents = false,
  className,
  style,
  ref,
  children,
  ...rest
}: UiRootProps) {
  const ui = useUi();
  const [detectedTheme, setDetectedTheme] = useState<UiThemeMode | undefined>(() =>
    typeof document === 'undefined' ? undefined : detectDocumentTheme(document),
  );

  useInsertionEffect(() => mountProviderUiStyles(), []);
  useEffect(() => {
    const sync = () => setDetectedTheme(detectDocumentTheme(document));
    sync();
    const observer = new window.MutationObserver(sync);
    for (const root of [document.documentElement, document.body]) {
      observer.observe(root, { attributeFilter: ['class', 'data-ds-dark-theme'] });
    }
    return () => observer.disconnect();
  }, []);

  const docTheme: UiThemeMode = detectedTheme ?? 'light';
  const explicitTheme = themeProp ?? ui.theme;
  const resolvedTheme = explicitTheme ?? detectedTheme;
  const forcedTheme = explicitTheme && explicitTheme !== docTheme ? explicitTheme : undefined;
  const mergedStyle = contents ? { display: 'contents', ...style } : style;

  return (
    <div
      {...rest}
      ref={ref}
      className={className ? `dp2-root ${className}` : 'dp2-root'}
      data-dpui={PROVIDER_UI_STYLE_VERSION}
      data-dpui-theme={resolvedTheme}
      data-dpui-theme-force={forcedTheme}
      style={mergedStyle}
    >
      {children}
    </div>
  );
}
