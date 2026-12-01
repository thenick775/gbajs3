import { useSyncExternalStore } from 'react';

import { useEmulatorContext } from '../context.tsx';

const listeners = new Set<() => void>();

const subscribe = (callback: () => void) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};

export const notifyLocalRomsChanged = () => {
  listeners.forEach((callback) => {
    callback();
  });
};

export const useLocalRomCount = () => {
  const { emulator } = useEmulatorContext();
  return useSyncExternalStore(
    subscribe,
    () => emulator?.listRoms().length ?? 0
  );
};
