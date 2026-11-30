import { useCallback, useSyncExternalStore } from 'react';

import { useEmulatorContext } from '../context.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';
import type { LinkLocalStatus } from '@thenick775/mgba-wasm';

type LocalLinkStatusStore = {
  listeners: Set<() => void>;
  snapshot: LinkLocalStatus;
};

const stores = new WeakMap<GBAEmulator, LocalLinkStatusStore>();

const getStore = (emulator: GBAEmulator) => {
  let store = stores.get(emulator);

  if (!store) {
    store = {
      listeners: new Set(),
      snapshot: emulator.getLocalLinkStatus()
    };
    stores.set(emulator, store);
  }

  return store;
};

export const notifyLocalLinkStatusChanged = (emulator: GBAEmulator) => {
  const store = stores.get(emulator);
  if (!store) return;

  store.snapshot = emulator.getLocalLinkStatus();
  store.listeners.forEach((listener) => {
    listener();
  });
};

export const useLocalLinkStatus = () => {
  const { emulator } = useEmulatorContext();
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!emulator) return () => undefined;

      const store = getStore(emulator);
      store.listeners.add(listener);
      return () => store.listeners.delete(listener);
    },
    [emulator]
  );
  const getSnapshot = useCallback(
    () => (emulator ? getStore(emulator).snapshot : undefined),
    [emulator]
  );

  return useSyncExternalStore(subscribe, getSnapshot);
};
