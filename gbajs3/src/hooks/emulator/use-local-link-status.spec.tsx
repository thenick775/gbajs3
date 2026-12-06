import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderHookWithContext } from '../../../test/render-hook-with-context.tsx';
import * as contextHooks from '../context.tsx';
import {
  notifyLocalLinkStatusChanged,
  useLocalLinkStatus
} from './use-local-link-status.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';
import type { LinkLocalStatus } from '@thenick775/mgba-wasm';

describe('useLocalLinkStatus', () => {
  it('updates after a status notification', () => {
    const status = { value: { running: false } as LinkLocalStatus };
    const getLocalLinkStatus: () => LinkLocalStatus = vi.fn(() => status.value);

    vi.spyOn(contextHooks, 'useEmulatorContext').mockReturnValue({
      emulator: { getLocalLinkStatus } as GBAEmulator
    } as ReturnType<typeof contextHooks.useEmulatorContext>);

    const { result } = renderHookWithContext(() => useLocalLinkStatus());
    expect(result.current).toEqual({ running: false });

    status.value = { activePlayer: 1, running: true };
    act(() => {
      notifyLocalLinkStatusChanged();
    });

    expect(result.current).toEqual({ activePlayer: 1, running: true });
  });
});
