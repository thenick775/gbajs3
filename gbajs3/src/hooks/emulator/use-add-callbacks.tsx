import { useLocalStorage } from '@uidotdev/usehooks';
import { useCallback, useId } from 'react';
import toast from 'react-hot-toast';

import { emulatorSettingsLocalStorageKey } from '../../context/emulator/consts.ts';
import { useEmulatorContext } from '../context.tsx';
import { useFileStat } from './use-file-stat.tsx';
import { notifyLocalRomsChanged } from './use-local-rom-count.tsx';

import type { EmulatorSettings } from '../../components/modals/emulator-settings.tsx';

export type CoreCallbackOptions = {
  saveFileSystemOnInGameSave: boolean;
  autoSaveStateLoadNotificationEnabled: boolean;
  autoSaveStateCaptureNotificationEnabled: boolean;
  fileSystemNotificationsEnabled: boolean;
};

type SyncActionIfEnabledProps = {
  withToast?: boolean;
};

// return a function or null based on a condition, null clears the callback in
// question, undefined allows for partial updates if desired in the future
const optionalFunc = (condition: boolean, func: () => void) =>
  condition ? func : null;

export const useAddCallbacks = () => {
  const { emulator } = useEmulatorContext();
  const [emulatorSettings] = useLocalStorage<EmulatorSettings | undefined>(
    emulatorSettingsLocalStorageKey
  );
  const autoSaveStatePath = emulator?.getCurrentAutoSaveStatePath();
  const { trigger } = useFileStat(autoSaveStatePath);
  const savedFileSystemToastId = useId();
  const autoSaveStateLoadedToastId = useId();
  const autoSaveStateCapturedToastId = useId();
  const saveFileSystemOnCreateUpdateDelete =
    emulatorSettings?.saveFileSystemOnCreateUpdateDelete;
  const fileSystemNotificationsEnabled =
    emulatorSettings?.fileSystemNotificationsEnabled;

  const syncActionIfEnabled = useCallback(
    async ({ withToast = true }: SyncActionIfEnabledProps = {}) => {
      if (saveFileSystemOnCreateUpdateDelete) {
        await emulator?.fsSync();
        if (fileSystemNotificationsEnabled && withToast)
          toast.success('Saved File System', { id: savedFileSystemToastId });
      }
      notifyLocalRomsChanged();
    },
    [
      saveFileSystemOnCreateUpdateDelete,
      fileSystemNotificationsEnabled,
      emulator,
      savedFileSystemToastId
    ]
  );

  const addCallbacks = useCallback(
    (options: CoreCallbackOptions) =>
      emulator?.addCoreCallbacks({
        saveDataUpdatedCallback: optionalFunc(
          options.saveFileSystemOnInGameSave,
          async () => {
            await emulator.fsSync();
            if (options.fileSystemNotificationsEnabled)
              toast.success('Saved File System', {
                id: savedFileSystemToastId
              });
          }
        ),
        autoSaveStateLoadedCallback: optionalFunc(
          options.autoSaveStateLoadNotificationEnabled,
          () =>
            toast.success('Auto save state loaded', {
              id: autoSaveStateLoadedToastId
            })
        ),
        autoSaveStateCapturedCallback: optionalFunc(
          options.autoSaveStateCaptureNotificationEnabled,
          () => {
            toast.success('Auto save state captured', {
              id: autoSaveStateCapturedToastId
            });
            trigger();
          }
        )
      }),
    [
      autoSaveStateCapturedToastId,
      autoSaveStateLoadedToastId,
      emulator,
      savedFileSystemToastId,
      trigger
    ]
  );

  return {
    addCallbacks,
    syncActionIfEnabled
  };
};
