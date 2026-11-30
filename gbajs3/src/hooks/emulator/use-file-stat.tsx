import { useCallback, useSyncExternalStore } from 'react';

import { useEmulatorContext } from '../context.tsx';

const listeners = new Set<() => void>();

const subscribe = (callback: () => void) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};

const trigger = () => {
  listeners.forEach((cb) => {
    cb();
  });
};

type FilePath = string | null | undefined;

export const useFileStat = (path?: FilePath | (() => FilePath)) => {
  const { emulator } = useEmulatorContext();
  const getSnapshot = useCallback(() => {
    const filePath = typeof path === 'function' ? path() : path;

    if (!filePath) return undefined;
    if (!emulator) return undefined;

    try {
      return emulator.getStat(filePath).mtime.getTime();
    } catch {
      return null;
    }
  }, [path, emulator]);

  const modifiedTime = useSyncExternalStore(subscribe, getSnapshot);

  return { modifiedTime, trigger };
};
