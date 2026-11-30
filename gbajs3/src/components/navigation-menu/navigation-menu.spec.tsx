import { fireEvent, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { act } from 'react';
import * as toast from 'react-hot-toast';
import { describe, expect, it, vi } from 'vitest';

import { NavigationMenuWidth } from './consts.tsx';
import { NavigationMenu } from './navigation-menu.tsx';
import { renderWithContext } from '../../../test/render-with-context.tsx';
import { GbaDarkTheme } from '../../context/theme/theme.tsx';
import * as contextHooks from '../../hooks/context.tsx';
import {
  notifyLocalLinkStatusChanged,
  useLocalLinkStatus
} from '../../hooks/emulator/use-local-link-status.tsx';
import { notifyLocalRomsChanged } from '../../hooks/emulator/use-local-rom-count.tsx';
import * as quickReloadHooks from '../../hooks/emulator/use-quick-reload.tsx';
import * as stopLocalLinkSessionHooks from '../../hooks/emulator/use-stop-local-link-session.tsx';
import * as logoutHooks from '../../hooks/use-logout.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';
import type {
  UseMutateFunction,
  UseMutationResult
} from '@tanstack/react-query';
import type { LinkPlayer } from '@thenick775/mgba-wasm';

const FileSystemChangeTrigger = () => {
  return (
    <button onClick={notifyLocalRomsChanged}>Trigger file system change</button>
  );
};

const LocalLinkPlayerStatus = () => {
  const status = useLocalLinkStatus();
  return <span data-testid="local-link-player">{status?.activePlayer}</span>;
};

describe('<NavigationMenu />', () => {
  it('renders menu button and closed menu by default on mobile', () => {
    renderWithContext(<NavigationMenu />);

    expect(screen.getByRole('list', { name: 'Menu' })).toBeInTheDocument();
    expect(screen.getByLabelText('Menu Toggle')).toBeInTheDocument();
    expect(screen.queryByLabelText('Menu Dismiss')).not.toBeVisible();
    // renders default mounted menu items
    expect(screen.getAllByRole('listitem')).toHaveLength(16);
    expect(screen.getByTestId('menu-wrapper')).toHaveStyle({
      left: '-255px'
    });
  });

  it('renders menu button and open menu by default on desktop', () => {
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

    renderWithContext(<NavigationMenu />);

    expect(screen.getByRole('list', { name: 'Menu' })).toBeInTheDocument();
    expect(screen.getByLabelText('Menu Toggle')).toBeInTheDocument();
    expect(screen.queryByLabelText('Menu Dismiss')).not.toBeVisible();
    // renders default mounted menu items
    expect(screen.getAllByRole('listitem')).toHaveLength(16);
    expect(screen.getByTestId('menu-wrapper')).toHaveStyle({
      left: 0
    });
  });

  it('renders menu and dismiss buttons when opened', async () => {
    renderWithContext(<NavigationMenu />);

    await userEvent.click(screen.getByLabelText('Menu Toggle'));

    expect(screen.getByRole('list', { name: 'Menu' })).toBeInTheDocument();
    expect(screen.getByLabelText('Menu Toggle')).toBeInTheDocument();
    expect(screen.getByLabelText('Menu Dismiss')).toBeVisible();
    // renders default mounted menu items
    expect(screen.getAllByRole('listitem')).toHaveLength(16);
  });

  it('toggles menu with button', async () => {
    renderWithContext(<NavigationMenu />);

    expect(screen.getByTestId('menu-wrapper')).toHaveStyle(
      `left: -${NavigationMenuWidth + 5}px`
    );
    expect(screen.getByLabelText('Menu Toggle')).toHaveStyle('left: -5px');
    expect(screen.queryByLabelText('Menu Dismiss')).not.toBeVisible();

    await userEvent.click(screen.getByLabelText('Menu Toggle'));

    expect(screen.getByTestId('menu-wrapper')).toHaveStyle(`left: 0`);
    expect(screen.getByLabelText('Menu Toggle')).toHaveStyle(
      `left: ${NavigationMenuWidth - 50}px`
    );
    expect(screen.getByLabelText('Menu Dismiss')).toBeVisible();
  });

  it('dismisses menu with overlay', async () => {
    renderWithContext(<NavigationMenu />);

    await userEvent.click(screen.getByLabelText('Menu Toggle'));

    expect(screen.getByTestId('menu-wrapper')).toHaveStyle(`left: 0`);
    expect(screen.getByLabelText('Menu Toggle')).toHaveStyle(
      `left: ${NavigationMenuWidth - 50}px`
    );
    expect(screen.getByLabelText('Menu Dismiss')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Menu Dismiss'));

    expect(screen.getByTestId('menu-wrapper')).toHaveStyle(
      `left: -${NavigationMenuWidth + 5}px`
    );
    expect(screen.getByLabelText('Menu Toggle')).toHaveStyle('left: -5px');
    expect(screen.queryByLabelText('Menu Dismiss')).not.toBeVisible();
  });

  describe('menu nodes', () => {
    it.each([
      ['About', { type: 'about' }],
      ['Controls', { type: 'controls' }],
      ['Emulator Settings', { type: 'emulatorSettings' }],
      ['Legal', { type: 'legal' }],
      ['Login', { type: 'login' }]
    ])('%s opens modal on click', async (title, expected) => {
      const openModalSpy = vi.fn();
      const { useModalContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...original(),
        openModal: openModalSpy
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText(title);

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(openModalSpy).toHaveBeenCalledExactlyOnceWith(expected);
    });

    it.each([
      ['Upload Files', { type: 'uploadFiles' }],
      ['File System', { type: 'fileSystem' }],
      ['Import/Export', { type: 'importExport' }],
      ['Homebrew Library', { type: 'homebrewLibrary' }]
    ])(
      '%s opens modal on click when emulator is ready',
      async (title, expected) => {
        const openModalSpy = vi.fn();
        const {
          useModalContext: originalModal,
          useEmulatorContext: originalEmulator
        } = await vi.importActual<typeof contextHooks>(
          '../../hooks/context.tsx'
        );

        vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
          ...originalModal(),
          openModal: openModalSpy
        }));

        vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
          ...originalEmulator(),
          emulator: {
            getCurrentAutoSaveStatePath: () => null,
            getCurrentGameName: () => undefined,
            getLocalLinkStatus: () => ({ running: false }),
            listRoms: () => ['some_rom.gba']
          } as GBAEmulator
        }));

        renderWithContext(<NavigationMenu />);

        const menuNode = screen.getByText(title);

        expect(menuNode).toBeInTheDocument();

        await userEvent.click(menuNode);

        expect(openModalSpy).toHaveBeenCalledExactlyOnceWith(expected);
      }
    );

    it('Cloud Sync opens modal when emulator is ready and google client id is configured', async () => {
      const openModalSpy = vi.fn();
      const {
        useModalContext: originalModal,
        useEmulatorContext: originalEmulator
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...originalModal(),
        openModal: openModalSpy
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator
      }));

      renderWithContext(<NavigationMenu />);

      await userEvent.click(screen.getByText('Cloud Sync'));

      expect(openModalSpy).toHaveBeenCalledExactlyOnceWith({
        type: 'cloudSync'
      });
    });

    it('Cloud Sync is disabled when google client id is not configured', async () => {
      vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
      const openModalSpy = vi.fn();
      const {
        useModalContext: originalModal,
        useEmulatorContext: originalEmulator
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...originalModal(),
        openModal: openModalSpy
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator
      }));

      renderWithContext(<NavigationMenu />);

      expect(screen.getByRole('button', { name: 'Cloud Sync' })).toBeDisabled();
      expect(openModalSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['Download Save', { type: 'downloadSave' }],
      ['Manage Save States', { type: 'saveStates' }],
      ['Manage Cheats', { type: 'cheats' }]
    ])(
      '%s opens modal on click with running emulator',
      async (title, expected) => {
        const openModalSpy = vi.fn();
        const {
          useModalContext: originalModal,
          useRunningContext: originalRunning
        } = await vi.importActual<typeof contextHooks>(
          '../../hooks/context.tsx'
        );

        vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
          ...originalModal(),
          openModal: openModalSpy
        }));

        vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
          ...originalRunning(),
          isRunning: true
        }));

        renderWithContext(<NavigationMenu />);

        const menuNode = screen.getByText(title);

        expect(menuNode).toBeInTheDocument();

        await userEvent.click(menuNode);

        expect(openModalSpy).toHaveBeenCalledExactlyOnceWith(expected);
      }
    );

    it('Load Local Rom opens modal on click when local roms are present', async () => {
      const openModalSpy = vi.fn();
      const { useModalContext: original } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');
      const { useEmulatorContext: originalEmulator } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...original(),
        openModal: openModalSpy
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentGameName: () => '/some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Load Local Rom');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(openModalSpy).toHaveBeenCalledExactlyOnceWith({
        type: 'loadLocalRom'
      });
    });

    it('Load Local Rom renders as disabled', async () => {
      const { useRunningContext: originalRunning } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: false
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByRole('button', { name: 'Load Local Rom' });

      expect(menuNode).toBeInTheDocument();
      expect(menuNode).toBeDisabled();
    });

    it('updates Load Local Rom when the file system changes', async () => {
      const roms: string[] = [];
      const { useEmulatorContext: originalEmulator } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => roms
        } as GBAEmulator
      }));

      renderWithContext(
        <>
          <NavigationMenu />
          <FileSystemChangeTrigger />
        </>
      );

      const loadLocalRom = screen.getByRole('button', {
        name: 'Load Local Rom'
      });
      expect(loadLocalRom).toBeDisabled();

      roms.push('some_rom.gba');
      await userEvent.click(screen.getByText('Trigger file system change'));
      expect(loadLocalRom).toBeEnabled();

      roms.pop();
      await userEvent.click(screen.getByText('Trigger file system change'));
      expect(loadLocalRom).toBeDisabled();
    });

    it('Local Link Cable opens modal when local ROMs are present', async () => {
      const openModalSpy = vi.fn();
      const {
        useModalContext: originalModal,
        useEmulatorContext: originalEmulator
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
        ...originalModal(),
        openModal: openModalSpy
      }));

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator
      }));

      renderWithContext(<NavigationMenu />);

      await userEvent.click(screen.getByText('Local Link Cable'));

      expect(openModalSpy).toHaveBeenCalledExactlyOnceWith({
        type: 'localLink'
      });
    });

    it.each<[LinkPlayer, LinkPlayer]>([
      [1, 2],
      [2, 1]
    ])(
      'Switch Player changes the active local-link player from %s -> %s',
      async (activePlayer, nextPlayer) => {
        const localLink = { activePlayer };
        const setLocalLinkActivePlayerSpy: (player: LinkPlayer) => void = vi.fn(
          (player) => {
            localLink.activePlayer = player;
          }
        );
        const toastSuccessSpy = vi.spyOn(toast.default, 'success');
        const { useEmulatorContext: originalEmulator } = await vi.importActual<
          typeof contextHooks
        >('../../hooks/context.tsx');
        const { useRunningContext: originalRunning } = await vi.importActual<
          typeof contextHooks
        >('../../hooks/context.tsx');

        const emulator = {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          listRoms: () => ['some_rom.gba'],
          getLocalLinkStatus: () => ({
            activePlayer: localLink.activePlayer,
            running: true
          }),
          setLocalLinkActivePlayer: setLocalLinkActivePlayerSpy
        } as GBAEmulator;

        vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
          ...originalEmulator(),
          emulator
        }));

        vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
          ...originalRunning(),
          isRunning: true
        }));

        renderWithContext(
          <>
            <NavigationMenu />
            <LocalLinkPlayerStatus />
          </>
        );

        await userEvent.click(screen.getByText('Switch Player'));

        expect(setLocalLinkActivePlayerSpy).toHaveBeenCalledExactlyOnceWith(
          nextPlayer
        );
        expect(screen.getByTestId('local-link-player')).toHaveTextContent(
          String(nextPlayer)
        );
        expect(toastSuccessSpy).toHaveBeenCalledExactlyOnceWith(
          `Switched to player ${nextPlayer}`,
          { id: expect.any(String) }
        );
      }
    );

    it('updates local-link actions after the session starts', () => {
      let isLocalLinkRunning = false;
      const emulator = {
        getCurrentAutoSaveStatePath: () => null,
        getCurrentGameName: () => undefined,
        getLocalLinkStatus: () => ({
          activePlayer: 1,
          running: isLocalLinkRunning
        }),
        listRoms: () => ['some_rom.gba']
      } as GBAEmulator;

      vi.spyOn(contextHooks, 'useEmulatorContext').mockReturnValue({
        emulator
      } as ReturnType<typeof contextHooks.useEmulatorContext>);
      vi.spyOn(contextHooks, 'useRunningContext').mockReturnValue({
        isRunning: true
      } as ReturnType<typeof contextHooks.useRunningContext>);

      renderWithContext(<NavigationMenu />);

      expect(
        screen.getByRole('button', { name: 'Switch Player' })
      ).toBeDisabled();
      expect(
        screen.getByRole('button', { name: 'Stop Local Link' })
      ).toBeDisabled();

      isLocalLinkRunning = true;
      act(() => {
        notifyLocalLinkStatusChanged(emulator);
      });

      expect(
        screen.getByRole('button', { name: 'Switch Player' })
      ).toBeEnabled();
      expect(
        screen.getByRole('button', { name: 'Stop Local Link' })
      ).toBeEnabled();
    });

    it('Stop Local Link stops the active session', async () => {
      const stopLocalLinkSessionSpy = vi.fn();
      const { useEmulatorContext: originalEmulator } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');
      const { useRunningContext: originalRunning } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');
      const toastSuccessSpy = vi.spyOn(toast.default, 'success');

      vi.spyOn(
        stopLocalLinkSessionHooks,
        'useStopLocalLinkSession'
      ).mockReturnValue(stopLocalLinkSessionSpy);

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          getCurrentAutoSaveStatePath: () => null,
          getCurrentGameName: () => undefined,
          listRoms: () => ['some_rom.gba'],
          getLocalLinkStatus: () => ({ activePlayer: 1, running: true })
        } as GBAEmulator
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      renderWithContext(<NavigationMenu />);

      await userEvent.click(screen.getByText('Stop Local Link'));

      expect(stopLocalLinkSessionSpy).toHaveBeenCalledOnce();
      expect(toastSuccessSpy).toHaveBeenCalledExactlyOnceWith(
        'Local link stopped',
        { id: expect.any(String) }
      );
    });

    it.each(['Upload Files', 'File System', 'Import/Export'])(
      '%s renders as disabled while emulator is loading',
      (title) => {
        renderWithContext(<NavigationMenu />);

        expect(screen.getByRole('button', { name: title })).toBeDisabled();
      }
    );

    it('Quick Reload calls hook on click when running', async () => {
      const quickReloadSpy: () => void = vi.fn();
      const { useRunningContext: originalRunning } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      vi.spyOn(quickReloadHooks, 'useQuickReload').mockImplementation(() => ({
        quickReload: quickReloadSpy,
        isQuickReloadAvailable: true
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Quick Reload');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(quickReloadSpy).toHaveBeenCalledOnce();
    });

    it('Quick Reload renders as disabled', async () => {
      const { useRunningContext: originalRunning } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: false
      }));

      vi.spyOn(quickReloadHooks, 'useQuickReload').mockImplementation(() => ({
        quickReload: vi.fn(),
        isQuickReloadAvailable: false
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByRole('button', { name: 'Quick Reload' });

      expect(menuNode).toBeDisabled();
    });

    it('Screenshot calls emulator screenshot and toasts on success', async () => {
      const screenshotSpy: (fileName: string) => boolean = vi.fn(() => true);
      const {
        useEmulatorContext: originalEmulator,
        useRunningContext: originalRunning
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          screenshot: screenshotSpy,
          getCurrentGameName: () => '/some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator,
        canvas: {} as HTMLCanvasElement
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      const toastSuccessSpy = vi.spyOn(toast.default, 'success');

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Screenshot');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(screenshotSpy).toHaveBeenCalledOnce();
      expect(toastSuccessSpy).toHaveBeenCalledExactlyOnceWith(
        'Screenshot saved successfully',
        {
          id: expect.any(String)
        }
      );
    });

    it('Screenshot calls emulator screenshot and toasts on failure', async () => {
      const {
        useEmulatorContext: originalEmulator,
        useRunningContext: originalRunning
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        emulator: {
          screenshot: () => false,
          getCurrentGameName: () => '/some_rom.gba',
          getCurrentAutoSaveStatePath: () => null,
          getLocalLinkStatus: () => ({ running: false }),
          listRoms: () => ['some_rom.gba']
        } as GBAEmulator,
        canvas: {} as HTMLCanvasElement
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Screenshot');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Screenshot has failed',
        {
          id: expect.any(String)
        }
      );
    });

    it('Full Screen requests canvas full screen on click when running', async () => {
      const requestFullScreenSpy: () => Promise<void> = vi.fn(() =>
        Promise.resolve(undefined)
      );
      const {
        useEmulatorContext: originalEmulator,
        useRunningContext: originalRunning
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        canvas: {
          requestFullscreen: requestFullScreenSpy
        } as HTMLCanvasElement
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Full Screen');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(requestFullScreenSpy).toHaveBeenCalledOnce();
    });

    it('Full Screen toasts on exception', async () => {
      const requestFullScreenSpy: () => Promise<void> = vi.fn(() =>
        Promise.reject(new Error(''))
      );
      const {
        useEmulatorContext: originalEmulator,
        useRunningContext: originalRunning
      } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
        ...originalEmulator(),
        canvas: {
          requestFullscreen: requestFullScreenSpy
        } as HTMLCanvasElement
      }));

      vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
        ...originalRunning(),
        isRunning: true
      }));

      const toastErrorSpy = vi.spyOn(toast.default, 'error');

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Full Screen');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(toastErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'Full screen request has failed',
        {
          id: expect.any(String)
        }
      );
    });

    it('Logout fires logout request with authentication', async () => {
      const executeLogoutSpy = vi.fn();
      const { useAuthContext: originalAuth } = await vi.importActual<
        typeof contextHooks
      >('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useAuthContext').mockImplementation(() => ({
        ...originalAuth(),
        isAuthenticated: () => true
      }));

      vi.spyOn(logoutHooks, 'useLogout').mockReturnValue({
        isPending: false,
        error: null,
        mutate: executeLogoutSpy as UseMutateFunction<void>
      } as UseMutationResult<void, Error, void>);

      renderWithContext(<NavigationMenu />);

      const menuNode = screen.getByText('Logout');

      expect(menuNode).toBeInTheDocument();

      await userEvent.click(menuNode);

      expect(executeLogoutSpy).toHaveBeenCalledOnce();
    });

    it('Profile is disabled when API location is not configured', () => {
      vi.stubEnv('VITE_GBA_SERVER_LOCATION', '');

      renderWithContext(<NavigationMenu />);

      expect(screen.getByRole('button', { name: 'Profile' })).toBeDisabled();
    });

    it.each([
      ['Load Save (Server)', { type: 'loadSave' }],
      ['Load Rom (Server)', { type: 'loadRom' }]
    ])(
      '%s opens modal on click with authentication',
      async (title, expected) => {
        const openModalSpy = vi.fn();
        const {
          useModalContext: originalModal,
          useAuthContext: originalAuth,
          useEmulatorContext: originalEmulator
        } = await vi.importActual<typeof contextHooks>(
          '../../hooks/context.tsx'
        );

        vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
          ...originalModal(),
          openModal: openModalSpy
        }));

        vi.spyOn(contextHooks, 'useAuthContext').mockImplementation(() => ({
          ...originalAuth(),
          isAuthenticated: () => true
        }));

        vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
          ...originalEmulator(),
          emulator: {
            getCurrentAutoSaveStatePath: () => null,
            getCurrentGameName: () => undefined,
            getLocalLinkStatus: () => ({ running: false }),
            listRoms: () => ['some_rom.gba']
          } as GBAEmulator
        }));

        renderWithContext(<NavigationMenu />);

        await userEvent.click(screen.getByRole('button', { name: 'Profile' }));

        const menuNode = screen.getByText(title);

        expect(menuNode).toBeInTheDocument();

        await userEvent.click(menuNode);

        expect(openModalSpy).toHaveBeenCalledExactlyOnceWith(expected);
      }
    );

    it.each(['Load Save (Server)', 'Load Rom (Server)'])(
      '%s renders as disabled while emulator is loading',
      async (title) => {
        const { useAuthContext: originalAuth } = await vi.importActual<
          typeof contextHooks
        >('../../hooks/context.tsx');

        vi.spyOn(contextHooks, 'useAuthContext').mockImplementation(() => ({
          ...originalAuth(),
          isAuthenticated: () => true
        }));

        renderWithContext(<NavigationMenu />);

        await userEvent.click(screen.getByRole('button', { name: 'Profile' }));

        expect(screen.getByRole('button', { name: title })).toBeDisabled();
      }
    );

    it.each([
      ['Send Save to Server', { type: 'uploadSaveToServer' }],
      ['Send Rom to Server', { type: 'uploadRomToServer' }]
    ])(
      '%s opens modal on click with authentication and running emulator',
      async (title, expected) => {
        const openModalSpy = vi.fn();
        const {
          useModalContext: originalModal,
          useAuthContext: originalAuth,
          useRunningContext: originalRunning
        } = await vi.importActual<typeof contextHooks>(
          '../../hooks/context.tsx'
        );

        vi.spyOn(contextHooks, 'useModalContext').mockImplementation(() => ({
          ...originalModal(),
          openModal: openModalSpy
        }));

        vi.spyOn(contextHooks, 'useAuthContext').mockImplementation(() => ({
          ...originalAuth(),
          isAuthenticated: () => true
        }));

        vi.spyOn(contextHooks, 'useRunningContext').mockImplementation(() => ({
          ...originalRunning(),
          isRunning: true
        }));

        renderWithContext(<NavigationMenu />);

        const menuNode = screen.getByText(title);

        expect(menuNode).toBeInTheDocument();

        await userEvent.click(menuNode);

        expect(openModalSpy).toHaveBeenCalledExactlyOnceWith(expected);
      }
    );
  });

  describe('menu button', () => {
    const initialPos = {
      clientX: 0,
      clientY: 0
    };
    const movements = [
      { clientX: 0, clientY: 220 },
      { clientX: 0, clientY: 120 }
    ];

    it('sets layout on drag', async () => {
      const setLayoutSpy = vi.fn();
      const { useLayoutContext: originalLayout, useDragContext: originalDrag } =
        await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

      vi.spyOn(contextHooks, 'useDragContext').mockImplementation(() => ({
        ...originalDrag(),
        areItemsDraggable: true
      }));

      vi.spyOn(contextHooks, 'useLayoutContext').mockImplementation(() => ({
        ...originalLayout(),
        setLayout: setLayoutSpy
      }));

      renderWithContext(<NavigationMenu />);

      const menuToggle = screen.getByLabelText('Menu Toggle');
      const menuButtonParent = screen.getByTestId('menu-wrapper');
      // not my favorite approach here, but works for this case
      Object.defineProperties(menuButtonParent, {
        clientHeight: { value: 1000 }
      });

      fireEvent.mouseDown(menuToggle, initialPos);
      fireEvent.mouseMove(document, movements[0]);
      fireEvent.mouseUp(document, movements[1]);

      expect(setLayoutSpy).toHaveBeenCalledExactlyOnceWith('menuButton', {
        position: {
          x: movements[1].clientX,
          y: movements[1].clientY
        },
        standalone: true
      });
    });

    it('renders with existing layout', () => {
      localStorage.setItem(
        'componentLayoutsV2',
        `{
          "menuButton": {
            "portrait": {
              "position": { "x": 0, "y": 200 },
              "orientation": "UNKNOWN",
              "isLargerThanPhone": false
            } 
          }
        }`
      );

      renderWithContext(<NavigationMenu />);

      expect(screen.getByLabelText('Menu Toggle')).toHaveStyle({
        transform: 'translate(0px,200px)'
      });
    });
  });
});
