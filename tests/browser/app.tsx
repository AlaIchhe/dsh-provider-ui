import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createDocumentPortal } from '@deepseek-ai/dsh-client-ui-renderer/src/client/document-portal.tsx';
import {
  Button, ComposerQuotaPill, Modal, ModelList, PopoverItem, SettingsPage, SettingsRow,
  SettingsTabs, Switch, Tag, UiProvider, overlayRegistrySize,
} from 'dsh-provider-ui';

const DocumentPortal = createDocumentPortal(document);
let cachedViewport = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
const subscribeViewport = (listener: () => void) => {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
};
const getViewportSnapshot = () => {
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  if (cachedViewport.width !== width || cachedViewport.height !== height) {
    cachedViewport = { width, height };
  }
  return cachedViewport;
};
function BrowserHarness() {
  const viewport = useSyncExternalStore(subscribeViewport, getViewportSnapshot, getViewportSnapshot);
  const [enabled, setEnabled] = useState(false);
  const [modal, setModal] = useState(false);
  useLayoutEffect(() => {
    const group = document.querySelector('[role=tablist]')!;
    Object.assign(window, { firstPaint: {
      placed: group.getAttribute('data-has-highlight'),
      animated: group.hasAttribute('data-pill-animated'),
      duration: getComputedStyle(group, '::before').transitionDuration,
      moved: document.querySelector('[role=switch]')!.hasAttribute('data-moved'),
    } });
  }, []);
  return (
    <UiProvider portal={DocumentPortal} viewport={viewport} messages={{ close: 'Close' }}>
      <main id="shell" style={{ width: 680, margin: 24, overflowY: 'auto' }}>
        <SettingsPage title="Provider Settings">
          <SettingsTabs tabs={[
            { id: 'general', label: 'General', keepMounted: true, content: <div>
              <SettingsRow id="first" title="Enable" aside={<Tag id="sample-tag" tone="brand">Beta</Tag>} control={<Switch checked={enabled} onChange={setEnabled} aria-label="Enable provider" />} />
              <SettingsRow id="second" title="Account" control={<Button id="open-modal" onClick={() => setModal(true)}>Open modal</Button>} />
              <SettingsRow id="sub" title="Endpoint" sub disabled note="Enable first" control={<Button>Edit</Button>} />
            </div> },
            { id: 'models', label: 'Models', content: (
              <ModelList
                models={[{ id: 'm1', name: 'Model One', tags: [{ label: 'Flagship', tone: 'warn' }] }]}
                enabledIds={['m1']}
                onToggle={() => undefined}
                onRefresh={() => undefined}
              />
            ) },
            { id: 'quota', label: 'Quota', content: 'Quota content' },
            { id: 'advanced', label: 'Advanced', content: 'Advanced content' },
          ]} />
        </SettingsPage>
      </main>
      <div style={{ position: 'fixed', bottom: 24, right: 28 }}>
        <ComposerQuotaPill label="Quota 62%" title="Quota details" percent={62}>
          <PopoverItem>Actual popover content</PopoverItem>
        </ComposerQuotaPill>
      </div>
      <Modal open={modal} onOpenChange={setModal} title="Live modal">
        <button type="button" id="modal-first">First action</button>
        <button type="button" id="modal-last">Last action</button>
      </Modal>
    </UiProvider>
  );
}
const root = createRoot(document.getElementById('app')!);
root.render(<BrowserHarness />);
Object.assign(window, { unmount: () => root.unmount(), overlayRegistrySize });
