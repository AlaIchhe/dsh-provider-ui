import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import {
  acquireModal,
  acquirePopover,
  inPageRect,
  inPageViewport,
  isTopModal,
  pageViewport,
  pageZoomFactor,
  resolveOverlayPosition,
  type OverlayAlign,
  type OverlayPosition,
  type OverlaySide,
} from '../../core/overlay/index.js';
import { motionMs } from '../../core/motion.js';
import { UiRoot, useUi } from '../../context/index.js';

function focusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => !node.closest('[inert]') && !node.hidden);
}

const DEFAULT_POPOVER_WIDTH = 280;
const DEFAULT_POPOVER_HEIGHT = 160;

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref && 'current' in ref) {
    (ref as React.MutableRefObject<T | null>).current = value;
  }
}

function restoreFocus(
  openerRef: React.RefObject<HTMLElement | null>,
  isOpenRef: React.RefObject<boolean>,
) {
  queueMicrotask(() => {
    if (isOpenRef.current) return;
    const target = openerRef.current;
    if (target && target.isConnected) {
      target.focus();
    }
  });
}

function useRestoreOnExternalClose(
  open: boolean,
  openRef: React.RefObject<boolean>,
  handledCloseRef: React.RefObject<boolean>,
  openerRef: React.RefObject<HTMLElement | null>,
  panelRef: React.RefObject<HTMLDivElement | null>,
) {
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (open && active && active !== document.body) openerRef.current = active as HTMLElement;
  }, [open, openerRef]);
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    if (wasOpen.current && !open && !handledCloseRef.current &&
      (!active || active === document.body || !active.isConnected || panelRef.current?.contains(active))) {
      restoreFocus(openerRef, openRef);
    }
    wasOpen.current = open;
    handledCloseRef.current = false;
  }, [open, openRef, handledCloseRef, openerRef, panelRef]);
}

function useAnimatedPresence(open: boolean, ref: React.RefObject<HTMLElement | null>) {
  const [present, setPresent] = useState(open);
  const [visible, setVisible] = useState(open);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  if (open && !present) {
    setPresent(true);
  }
  if (!open && visible) {
    setVisible(false);
  }

  useEffect(
    () => () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (open) {
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        timer.current = undefined;
      }
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) setVisible(true);
      });
      return () => {
        cancelled = true;
      };
    }
    if (!present) return;
    const node = ref.current;
    const duration = node ? motionMs(node, 'exit') : 0;
    if (duration <= 0) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) setPresent(false);
      });
      return () => {
        cancelled = true;
      };
    }
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setPresent(false);
    }, duration);
    return () => {
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        timer.current = undefined;
      }
    };
  }, [open, present, ref]);

  return { present: open || present, visible: open && visible };
}

function canOpen(element: HTMLElement | null): boolean {
  return element !== null && !element.closest('[inert]');
}

function overlayStyle(position: OverlayPosition | null, visible: boolean): CSSProperties {
  return {
    ...(position
      ? {
          left: `${position.left}px`,
          top: `${position.top}px`,
          maxHeight: `${position.maxHeight}px`,
          transformOrigin: position.transformOrigin,
        }
      : {}),
    ...(visible ? {} : { pointerEvents: 'none' }),
  };
}

export interface PopoverProps {
  readonly trigger: ReactElement<Record<string, unknown>>;
  readonly title: ReactNode;
  readonly children?: ReactNode;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly closeLabel?: string;
  /** Whether to render the header close button. Escape and outside click still close the popover. */
  readonly showClose?: boolean;
  /** Optional control rendered on the right side of the header, before the close button. */
  readonly headerAction?: ReactNode;
  readonly className?: string;
  readonly side?: OverlaySide;
  readonly align?: OverlayAlign;
}

export function Popover({
  trigger,
  title,
  children,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  closeLabel,
  showClose = true,
  headerAction,
  className,
  side = 'above',
  align = 'end',
}: PopoverProps) {
  const ui = useUi();
  const resolvedCloseLabel = closeLabel ?? ui.messages.close;
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const handledCloseRef = useRef(false);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const [position, setPosition] = useState<OverlayPosition | null>(null);
  const { present, visible } = useAnimatedPresence(open, panelRef);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useRestoreOnExternalClose(open, openRef, handledCloseRef, openerRef, panelRef);
  const instanceId = useId();
  const id = `dp2-popover-${instanceId}`;
  const titleId = `${id}-title`;
  const hasStringTitle = typeof title === 'string' && title.trim().length > 0;
  const releaseRef = useRef<(() => void) | null>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      if (next && !canOpen(triggerRef.current)) return;
      if (next) openerRef.current = triggerRef.current;
      else handledCloseRef.current = true;
      openRef.current = next;
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const measure = useCallback(() => {
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel || typeof window === 'undefined') return;
    const factor = pageZoomFactor(anchor.ownerDocument);
    const anchorRect = inPageRect(anchor.getBoundingClientRect(), factor);
    const viewport = ui.viewport
      ? inPageViewport(ui.viewport, factor)
      : pageViewport(window, factor);
    setPosition(
      resolveOverlayPosition(
        anchorRect,
        {
          width: panel.offsetWidth || DEFAULT_POPOVER_WIDTH,
          height: panel.offsetHeight || DEFAULT_POPOVER_HEIGHT,
        },
        viewport,
        { side, align },
      ),
    );
  }, [align, side, ui.viewport]);

  useLayoutEffect(() => {
    if (!present) return;
    measure();
    const panel = panelRef.current;
    const anchor = triggerRef.current;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (observer) {
      if (panel) observer.observe(panel);
      if (anchor) observer.observe(anchor);
    }
    const onReposition = () => measure();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [measure, present]);

  useEffect(() => {
    if (!present || !open) return;
    releaseRef.current?.();
    releaseRef.current = acquirePopover(id, () => setOpen(false));
    return () => {
      releaseRef.current?.();
      releaseRef.current = null;
    };
  }, [id, open, present, setOpen]);

  const handleEscape = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      restoreFocus(openerRef, openRef);
    },
    [setOpen],
  );

  useEffect(() => {
    if (!present || !open || !visible || typeof document === 'undefined') return;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }
  }, [open, present, visible]);

  useEffect(() => {
    if (!present || !open || typeof document === 'undefined') return;
    const onPointerDown = (event: Event) => {
      const target = event.target as Node | null;
      if (!target || triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    if (!ui.portal) {
      document.addEventListener('keydown', handleEscape, true);
    }
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      if (!ui.portal) {
        document.removeEventListener('keydown', handleEscape, true);
      }
    };
  }, [handleEscape, open, present, setOpen, ui.portal]);

  const handlePanelKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return;
    const panel = panelRef.current;
    if (!panel) return;
    // Do not hijack arrow/Home/End keys while the user is typing in an input inside the popover.
    const active = panel.ownerDocument.activeElement as HTMLElement | null;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
      return;
    }
    const items = Array.from(
      panel.querySelectorAll<HTMLButtonElement>(
        '.dp2-popover-item:not(:disabled), button[role="menuitem"]:not(:disabled), button[role="menuitemradio"]:not(:disabled), button[role="switch"]:not(:disabled)',
      ),
    ).filter((node) => !node.closest('[inert]') && !node.hidden);
    if (items.length === 0) return;
    event.preventDefault();
    const currentIndex = active ? items.indexOf(active as HTMLButtonElement) : -1;
    let nextIndex = 0;
    if (key === 'Home') {
      nextIndex = 0;
    } else if (key === 'End') {
      nextIndex = items.length - 1;
    } else if (key === 'ArrowDown') {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    } else if (key === 'ArrowUp') {
      nextIndex = currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;
    }
    items[nextIndex]?.focus();
  }, []);

  const existingRef = (trigger.props as { ref?: React.Ref<HTMLElement> }).ref;
  const existingOnClick = (trigger.props as { onClick?: (event: React.MouseEvent) => void }).onClick;

  const setTriggerNode = useCallback(
    (value: HTMLElement | null) => {
      triggerRef.current = value;
      assignRef(existingRef, value);
    },
    [existingRef],
  );

  const triggerWithHandlers = React.cloneElement(trigger, {
    ref: setTriggerNode,
    'aria-haspopup': 'dialog',
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    onClick: (event: React.MouseEvent) => {
      existingOnClick?.(event);
      if (!event.defaultPrevented) setOpen(!open);
    },
  });

  const panel = present ? (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={panelRef}
      className={className ? `dp2-popover ${className}` : 'dp2-popover'}
      data-open={visible ? 'true' : 'false'}
      data-placement={position?.side ?? side}
      role="dialog"
      aria-label={hasStringTitle ? (title as string) : undefined}
      aria-labelledby={hasStringTitle ? undefined : titleId}
      style={overlayStyle(position, visible)}
      tabIndex={-1}
      onKeyDown={handlePanelKeyDown}
    >
      <div className="dp2-overlay-head">
        <strong
          id={titleId}
          className="dp2-overlay-title"
          title={hasStringTitle ? (title as string) : undefined}
        >
          {title}
        </strong>
        {headerAction !== undefined || showClose ? (
          <div className="dp2-overlay-actions">
            {headerAction}
            {showClose ? (
              <button
                type="button"
                className="dp2-overlay-close"
                aria-label={resolvedCloseLabel}
                onClick={() => {
                  setOpen(false);
                  restoreFocus(openerRef, openRef);
                }}
              >
                {resolvedCloseLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="dp2-overlay-body">{children}</div>
    </div>
  ) : null;

  const Portal = ui.portal;
  const renderedPanel = panel ? (
    Portal ? (
      <Portal onKeyDownCapture={handleEscape}>
        <UiRoot contents>{panel}</UiRoot>
      </Portal>
    ) : (
      panel
    )
  ) : null;

  return (
    <>
      {triggerWithHandlers}
      {renderedPanel}
    </>
  );
}

export interface PopoverItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly icon?: ReactNode;
  readonly description?: ReactNode;
}

export function PopoverItem({
  icon,
  description,
  className,
  children,
  type = 'button',
  ...props
}: PopoverItemProps) {
  return (
    <button
      {...props}
      type={type}
      className={className ? `dp2-popover-item ${className}` : 'dp2-popover-item'}
    >
      {icon ? (
        <span className="dp2-popover-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="dp2-popover-item-text">
        <span className="dp2-popover-item-label">{children}</span>
        {description !== undefined ? (
          <span className="dp2-popover-item-desc">{description}</span>
        ) : null}
      </span>
    </button>
  );
}

export function PopoverDivider({ className }: { readonly className?: string }) {
  return <hr className={className ? `dp2-popover-divider ${className}` : 'dp2-popover-divider'} />;
}

export type ModalSize = 'sm' | 'md' | 'lg';

export interface ModalProps {
  readonly open: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly title: ReactNode;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly size?: ModalSize;
  readonly closeLabel?: string;
  /** Whether to render the header close button. Escape and scrim click still close the modal. */
  readonly showClose?: boolean;
  /** Optional control rendered on the right side of the header, before the close button. */
  readonly headerAction?: ReactNode;
  readonly className?: string;
}

export function Modal({
  open,
  onOpenChange,
  title,
  children,
  footer,
  size = 'md',
  closeLabel,
  showClose = true,
  headerAction,
  className,
}: ModalProps) {
  const ui = useUi();
  const resolvedCloseLabel = closeLabel ?? ui.messages.close;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const handledCloseRef = useRef(false);
  const { present, visible } = useAnimatedPresence(open, panelRef);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useRestoreOnExternalClose(open, openRef, handledCloseRef, openerRef, panelRef);
  const instanceId = useId();
  const id = `dp2-modal-${instanceId}`;
  const titleId = `${id}-title`;
  const hasStringTitle = typeof title === 'string' && title.trim().length > 0;
  const releaseRef = useRef<(() => void) | null>(null);

  const requestClose = useCallback(() => {
    handledCloseRef.current = true;
    openRef.current = false;
    onOpenChange?.(false);
    restoreFocus(openerRef, openRef);
  }, [onOpenChange]);

  useEffect(() => {
    if (!present || !open) return;
    releaseRef.current?.();
    releaseRef.current = acquireModal(id, requestClose);
    return () => {
      releaseRef.current?.();
      releaseRef.current = null;
    };
  }, [id, open, present, requestClose]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!isTopModal(id)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const nodes = focusables(panelRef.current);
      if (nodes.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [id, requestClose],
  );

  useEffect(() => {
    if (!present || !open || !visible || typeof document === 'undefined') return;
    const panel = panelRef.current;
    if (!panel || panel.contains(document.activeElement)) return;
    const first = focusables(panel)[0];
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const target = first ?? panel;
      if (target.isConnected) target.focus();
    });
    return () => {
      cancelled = true;
    };
  }, [open, present, visible]);

  useEffect(() => {
    if (!present || !open || typeof document === 'undefined') return;
    if (!ui.portal) {
      document.addEventListener('keydown', handleKeyDown, true);
    }
    return () => {
      if (!ui.portal) {
        document.removeEventListener('keydown', handleKeyDown, true);
      }
    };
  }, [handleKeyDown, open, present, ui.portal]);

  const panel = present ? (
    <div
      className="dp2-modal-scrim"
      data-open={visible ? 'true' : 'false'}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && isTopModal(id)) {
          requestClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className={className ? `dp2-modal ${className}` : 'dp2-modal'}
        data-size={size}
        role="dialog"
        aria-modal="true"
        aria-label={hasStringTitle ? (title as string) : undefined}
        aria-labelledby={hasStringTitle ? undefined : titleId}
        tabIndex={-1}
      >
        <div className="dp2-overlay-head">
          <strong id={titleId} className="dp2-overlay-title">{title}</strong>
          {headerAction !== undefined || showClose ? (
            <div className="dp2-overlay-actions">
              {headerAction}
              {showClose ? (
                <button
                  type="button"
                  className="dp2-overlay-close"
                  aria-label={resolvedCloseLabel}
                  onClick={requestClose}
                >
                  {resolvedCloseLabel}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="dp2-overlay-body">{children}</div>
        {footer !== undefined ? <div className="dp2-overlay-foot">{footer}</div> : null}
      </div>
    </div>
  ) : null;

  const Portal = ui.portal;
  if (!panel) return null;
  return Portal ? (
    <Portal onKeyDownCapture={handleKeyDown}>
      <UiRoot contents>{panel}</UiRoot>
    </Portal>
  ) : (
    panel
  );
}

export type { OverlayAlign, OverlaySide };
