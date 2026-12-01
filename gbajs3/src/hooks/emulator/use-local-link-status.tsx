import { useSyncExternalStore } from 'react';

import { useEmulatorContext } from '../context.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';
import type { LinkLocalStatus } from '@thenick775/mgba-wasm';

const listeners = new Set<() => void>();
let snapshot: LinkLocalStatus | undefined;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = (emulator: GBAEmulator | null) => {
  const nextSnapshot = emulator?.getLocalLinkStatus();
  if (
    snapshot?.running !== nextSnapshot?.running ||
    snapshot?.activePlayer !== nextSnapshot?.activePlayer
  ) {
    snapshot = nextSnapshot;
  }

  return snapshot;
};

export const notifyLocalLinkStatusChanged = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

export const useLocalLinkStatus = () => {
  const { emulator } = useEmulatorContext();
  return useSyncExternalStore(subscribe, () => getSnapshot(emulator));
};
