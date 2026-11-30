import { useCallback, useSyncExternalStore } from 'react';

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
  const getSnapshot = useCallback(
    () => emulator?.listRoms().length ?? 0,
    [emulator]
  );

  return useSyncExternalStore(subscribe, getSnapshot);
};
