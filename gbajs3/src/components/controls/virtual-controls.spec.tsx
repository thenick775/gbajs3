import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { act } from 'react';
import * as toast from 'react-hot-toast';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveStateSlotsLocalStorageKey } from './consts.tsx';
import { VirtualControls } from './virtual-controls.tsx';
import { renderWithContext } from '../../../test/render-with-context.tsx';
import { GbaDarkTheme } from '../../context/theme/theme.tsx';
import * as contextHooks from '../../hooks/context.tsx';
import * as addCallbackHooks from '../../hooks/emulator/use-add-callbacks.tsx';
import { notifyLocalLinkStatusChanged } from '../../hooks/emulator/use-local-link-status.tsx';
import * as quickReloadHooks from '../../hooks/emulator/use-quick-reload.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';
import type { LinkPlayer } from '@thenick775/mgba-wasm';

describe('<VirtualControls />', () => {
  beforeEach(async () => {
    const { useInitialBoundsContext: original } = await vi.importActual<
      typeof contextHooks
    >('../../hooks/context.tsx');

    vi.spyOn(contextHooks, 'useInitialBoundsContext').mockImplementation(
      () => ({
        ...original(),
        initialBounds: {
          controlPanel: { left: 0, bottom: 0 } as DOMRect,
          screen: { left: 0, bottom: 0 } as DOMRect
        }
      })
    );
  });

  it('renders opad and default virtual controls on mobile', () => {
    renderWithContext(<VirtualControls />);

    expect(screen.getByLabelText('A Button')).toBeVisible();
    expect(screen.getByLabelText('B Button')).toBeVisible();
    expect(screen.getByLabelText('Start Button')).toBeVisible();
    expect(screen.getByLabelText('Select Button')).toBeVisible();
    expect(screen.getByLabelText('L Button')).toBeVisible();
    expect(screen.getByLabelText('R Button')).toBeVisible();
    expect(screen.getByLabelText('O-Pad')).toBeVisible();
  });

  it('renders no virtual controls by default on desktop', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === GbaDarkTheme.isLargerThanPhone,
      media: '',
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList test double type
      addListener: () => {
        /* empty */
      },
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList test double type
      removeListener: () => {
        /* empty */
      },
      onchange: () => {
        /* empty */
      },
      addEventListener: () => {
        /* empty */
      },
      removeEventListener: () => {
        /* empty */
      },
      dispatchEvent: () => true
    }));

    renderWithContext(<VirtualControls />);

    expect(screen.queryByLabelText('A Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('B Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Start Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Select Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('L Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('R Button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('O-Pad')).not.toBeInTheDocument();
  });

  describe('Additional Controls', () => {
    it('renders no additional controls by default on desktop', () => {
      vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        matches: query === GbaDarkTheme.isLargerThanPhone,
        media: '',
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList test double type
        addListener: () => {
          /* empty */
        },
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList test double type
        removeListener: () => {
          /* empty */
        },
        onchange: () => {
          /* empty */
        },
        addEventListener: () => {
          /* empty */
        },
        removeEventListener: () => {
          /* empty */
        },
        dispatchEvent: () => true
      }));

      renderWithContext(<VirtualControls />);

      expect(
        screen.queryByLabelText('Quickreload Button')
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText('Uploadsave Button')
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText('Loadstate Button')
      ).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText('Savestate Buttonn')
      ).not.toBeInTheDocument();
    });

    it('renders utility virtual controls as disabled while emulator is loading', () => {
      renderWithContext(<VirtualControls />);

      expect(screen.getByLabelText('Quickreload Button')).toBeDisabled();
      expect(screen.getByLabelText('Uploadsave Button')).toBeDisabled();
      expect(screen.getByLabelText('Loadstate Button')).toBeDisabled();
      expect(screen.getByLabelText('Savestate Button')).toBeDisabled();
    });

    it('quick reloads game', async () => {
      const quickReloadSpy: () => void = vi.fn();
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          getCurrentGameName: () => 'some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      vi.spyOn(quickReloadHooks, 'useQuickReload').mockImplementation(() => ({
        quickReload: quickReloadSpy,
        isQuickReloadAvailable: true
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Quickreload Button'));

      expect(quickReloadSpy).toHaveBeenCalledOnce();
      expect(toastErrorSpy).not.toHaveBeenCalled();
    });

    it('quick reload renders error toast', async () => {
      const quickReloadSpy: () => void = vi.fn();
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          getCurrentGameName: () => undefined,
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      vi.spyOn(quickReloadHooks, 'useQuickReload').mockImplementation(() => ({
        quickReload: quickReloadSpy,
        isQuickReloadAvailable: false
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Quickreload Button'));

      expect(quickReloadSpy).toHaveBeenCalledOnce();
      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Load a game to quick reload',
        { id: expect.any(String) }
      );
    });

    it('upload save opens modal if authenticated and running a game', async () => {
      const openModalSpy = vi.fn();
      const {
        useAuthContext: originalAuth,
        useEmulatorContext: originalEmulator,
        useModalContext: originalContext,
        useRunningContext: originalRunning
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useAuthContext').mockImplementation(() => ({
        ...originalAuth(),
        isAuthenticated: () => true
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => 'some_rom.gba',
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...originalContext(),
        openModal: openModalSpy
      }));

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Uploadsave Button'));

      expect(openModalSpy).toHaveBeenCalledExactlyOnceWith({
        type: 'uploadSaveToServer'
      });
    });

    it('upload save renders error toast', async () => {
      const openModalSpy = vi.fn();

      const {
        useModalContext: original,
        useEmulatorContext: originalEmulator
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...original(),
        openModal: openModalSpy
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Uploadsave Button'));

      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Please log in and load a game',
        { id: expect.any(String) }
      );
      expect(openModalSpy).not.toHaveBeenCalled();
    });

    it('loads save state', async () => {
      const loadSaveStateSpy: (slot: number) => boolean = vi.fn(() => true);
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          loadSaveState: loadSaveStateSpy,
          getCurrentGameName: () => 'some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      const toastSuccessSpy = vi.spyOn(toast.default, 'success');

      localStorage.setItem(saveStateSlotsLocalStorageKey, '{"some_rom.gba":2}');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Loadstate Button'));

      expect(loadSaveStateSpy).toHaveBeenCalledExactlyOnceWith(2);
      expect(toastSuccessSpy).toHaveBeenCalledExactlyOnceWith(
        'Loaded slot: 2',
        {
          id: expect.any(String)
        }
      );
    });

    it('load save state renders error toast', async () => {
      const loadSaveStateSpy: (slot: number) => boolean = vi.fn(() => false);
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          loadSaveState: loadSaveStateSpy,
          getCurrentGameName: () => 'some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Loadstate Button'));

      expect(loadSaveStateSpy).toHaveBeenCalledExactlyOnceWith(0);
      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Failed to load slot: 0',
        {
          id: expect.any(String)
        }
      );
    });

    it('load save state renders no game toast', async () => {
      const loadSaveStateSpy: (slot: number) => boolean = vi.fn(() => false);
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          loadSaveState: loadSaveStateSpy,
          getCurrentGameName: () => undefined,
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Loadstate Button'));

      expect(loadSaveStateSpy).not.toHaveBeenCalled();
      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Load a game to load state slots',
        {
          id: expect.any(String)
        }
      );
    });

    it('creates save state', async () => {
      const createSaveStateSpy: (slot: number) => boolean = vi.fn(() => true);
      const syncActionIfEnabledSpy = vi.fn();
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');
      const { useAddCallbacks: originalCallbacks } = await vi.importActual<
        typeof addCallbackHooks
      >('../../hooks/emulator/use-add-callbacks.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          createSaveState: createSaveStateSpy,
          getCurrentGameName: () => 'some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      vi.spyOn(addCallbackHooks, 'useAddCallbacks').mockImplementation(() => ({
        ...originalCallbacks(),
        syncActionIfEnabled: syncActionIfEnabledSpy
      }));

      const toastSuccessSpy = vi.spyOn(toast.default, 'success');

      localStorage.setItem(saveStateSlotsLocalStorageKey, '{"some_rom.gba":2}');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Savestate Button'));

      expect(createSaveStateSpy).toHaveBeenCalledExactlyOnceWith(2);
      expect(syncActionIfEnabledSpy).toHaveBeenCalledOnce();
      expect(toastSuccessSpy).toHaveBeenCalledExactlyOnceWith('Saved slot: 2', {
        id: expect.any(String)
      });
    });

    it('create save state renders error toast', async () => {
      const createSaveStateSpy: (slot: number) => boolean = vi.fn(() => false);
      const syncActionIfEnabledSpy = vi.fn();
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');
      const { useAddCallbacks: originalCallbacks } = await vi.importActual<
        typeof addCallbackHooks
      >('../../hooks/emulator/use-add-callbacks.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          createSaveState: createSaveStateSpy,
          getCurrentGameName: () => 'some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      vi.spyOn(addCallbackHooks, 'useAddCallbacks').mockImplementation(() => ({
        ...originalCallbacks(),
        syncActionIfEnabled: syncActionIfEnabledSpy
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Savestate Button'));

      expect(createSaveStateSpy).toHaveBeenCalledExactlyOnceWith(0);
      expect(syncActionIfEnabledSpy).not.toHaveBeenCalled();
      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Failed to save slot: 0',
        {
          id: expect.any(String)
        }
      );
    });

    it('create save state renders no game toast', async () => {
      const createSaveStateSpy: (slot: number) => boolean = vi.fn(() => false);
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator: {
          createSaveState: createSaveStateSpy,
          getCurrentGameName: () => undefined,
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false })
        } as GBAEmulator
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<VirtualControls />);

      await userEvent.click(screen.getByLabelText('Savestate Button'));

      expect(createSaveStateSpy).not.toHaveBeenCalled();
      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Load a game to save state slots',
        {
          id: expect.any(String)
        }
      );
    });

    it.each<[LinkPlayer, string, LinkPlayer]>([
      [1, 'P1', 2],
      [2, 'P2', 1]
    ])(
      'switches the active local-link player from %s -> %s',
      async (activePlayer, displayedPlayer, nextPlayer) => {
        const localLink = { activePlayer };
        const setLocalLinkActivePlayerSpy: (player: LinkPlayer) => void = vi.fn(
          (player) => {
            localLink.activePlayer = player;
          }
        );
        const { useEmulatorContext: original } = await vi.importActual<
          typeof contextHooks
        >('../../hooks/context.tsx');

        const emulator = {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => 'some_rom.gba',
          getLocalLinkStatus: () => ({
            activePlayer: localLink.activePlayer,
            running: true
          }),
          setLocalLinkActivePlayer: setLocalLinkActivePlayerSpy
        } as GBAEmulator;

        vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
          ...original(),
          emulator
        }));

        renderWithContext(<VirtualControls />);

        expect(
          screen.getByLabelText('Toggle Local-link-player')
        ).toHaveTextContent(displayedPlayer);

        await userEvent.click(
          screen.getByLabelText('Toggle Local-link-player')
        );

        expect(setLocalLinkActivePlayerSpy).toHaveBeenCalledExactlyOnceWith(
          nextPlayer
        );
        expect(
          screen.getByLabelText('Toggle Local-link-player')
        ).toHaveTextContent(`P${nextPlayer}`);
      }
    );

    it('updates the active player after a local-link status change', async () => {
      let activePlayer: LinkPlayer = 1;
      const setLocalLinkActivePlayerSpy: (player: LinkPlayer) => void = vi.fn();
      const emulator = {
        getCurrentAutoSaveStatePath: () => null,
        getCurrentGameName: () => 'some_rom.gba',
        getLocalLinkStatus: () => ({ activePlayer, running: true }),
        setLocalLinkActivePlayer: setLocalLinkActivePlayerSpy
      } as GBAEmulator;
      const { useEmulatorContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...original(),
        emulator
      }));

      renderWithContext(<VirtualControls />);

      activePlayer = 2;
      act(() => {
        notifyLocalLinkStatusChanged(emulator);
      });

      expect(
        screen.getByLabelText('Toggle Local-link-player')
      ).toHaveTextContent('P2');

      await userEvent.click(
        screen.getByLabelText('Toggle Local-link-player')
      );

      expect(setLocalLinkActivePlayerSpy).toHaveBeenCalledExactlyOnceWith(1);
    });
  });
});
