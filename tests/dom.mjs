import { Window } from 'happy-dom';
import { act } from 'react';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let cachedReactDom;

export async function withDom(fn, options = {}) {
  const win = new Window({
    url: 'https://dsh.local/',
    width: options.width ?? 1024,
    height: options.height ?? 768,
  });

  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    HTMLElement: globalThis.HTMLElement,
    HTMLInputElement: globalThis.HTMLInputElement,
    HTMLTextAreaElement: globalThis.HTMLTextAreaElement,
    HTMLSelectElement: globalThis.HTMLSelectElement,
    Element: globalThis.Element,
    Node: globalThis.Node,
    Event: globalThis.Event,
    MouseEvent: globalThis.MouseEvent,
    PointerEvent: globalThis.PointerEvent,
    KeyboardEvent: globalThis.KeyboardEvent,
    CompositionEvent: globalThis.CompositionEvent,
    getComputedStyle: globalThis.getComputedStyle,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };

  Object.assign(globalThis, {
    window: win,
    document: win.document,
    HTMLElement: win.HTMLElement,
    HTMLInputElement: win.HTMLInputElement,
    HTMLTextAreaElement: win.HTMLTextAreaElement,
    HTMLSelectElement: win.HTMLSelectElement,
    Element: win.Element,
    Node: win.Node,
    Event: win.Event,
    MouseEvent: win.MouseEvent,
    PointerEvent: win.PointerEvent ?? win.MouseEvent,
    KeyboardEvent: win.KeyboardEvent,
    CompositionEvent: win.CompositionEvent ?? win.Event,
    getComputedStyle: win.getComputedStyle.bind(win),
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
  });

  Object.defineProperty(globalThis, 'navigator', {
    value: win.navigator,
    configurable: true,
    writable: true,
  });

  if (!cachedReactDom) {
    const [reactDom, reactDomClient] = await Promise.all([
      import('react-dom'),
      import('react-dom/client'),
    ]);
    cachedReactDom = {
      createPortal: reactDom.createPortal,
      createRoot: reactDomClient.createRoot,
    };
  }

  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  const root = cachedReactDom.createRoot(container);

  try {
    return await fn({
      win,
      document: win.document,
      container,
      root,
      createPortal: cachedReactDom.createPortal,
    });
  } finally {
    await act(async () => {
      root.unmount();
    });
    win.close();
    for (const [key, value] of Object.entries(prev)) {
      if (key === 'navigator') {
        Object.defineProperty(globalThis, 'navigator', {
          value,
          configurable: true,
          writable: true,
        });
      } else if (value === undefined) {
        delete globalThis[key];
      } else {
        globalThis[key] = value;
      }
    }
  }
}
