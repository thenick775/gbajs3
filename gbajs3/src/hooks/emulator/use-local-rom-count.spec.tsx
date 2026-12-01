import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  notifyLocalRomsChanged,
  useLocalRomCount
} from './use-local-rom-count.tsx';
import { renderHookWithContext } from '../../../test/render-hook-with-context.tsx';
import * as contextHooks from '../context.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';

describe('useLocalRomCount', () => {
  it('updates after a local ROM notification', () => {
    const roms = { value: [] as string[] };
    const listRoms: () => string[] = vi.fn(() => roms.value);

    vi.spyOn(contextHooks, 'useEmulatorContext').mockReturnValue({
      emulator: { listRoms } as GBAEmulator
    } as ReturnType<typeof contextHooks.useEmulatorContext>);

    const { result } = renderHookWithContext(() => useLocalRomCount());
    expect(result.current).toBe(0);

    roms.value = ['some_rom.gba'];
    act(() => {
      notifyLocalRomsChanged();
    });

    expect(result.current).toBe(1);
  });
});
