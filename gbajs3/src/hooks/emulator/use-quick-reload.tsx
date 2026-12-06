import { useLocalStorage } from '@uidotdev/usehooks';

import { emulatorGameNameLocalStorageKey } from '../../context/emulator/consts.ts';
import { useEmulatorContext, useRunningContext } from '../context.tsx';
import { useRunGame } from './use-run-game.tsx';

export const useQuickReload = () => {
  const runGame = useRunGame();
  const { isRunning, setIsRunning } = useRunningContext();
  const { emulator } = useEmulatorContext();
  const [storedGameName] = useLocalStorage<string | undefined>(
    emulatorGameNameLocalStorageKey
  );

  const gameName = emulator?.getCurrentGameName() ?? storedGameName;
  const isQuickReloadAvailable = !!emulator && (isRunning || !!gameName);

  const quickReload = () => {
    if (isRunning) emulator?.quickReload();
    else if (gameName) setIsRunning(runGame(gameName));
  };

  return { quickReload, isQuickReloadAvailable };
};
