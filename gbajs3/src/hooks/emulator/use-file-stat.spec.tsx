import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderHookWithContext } from '../../../test/render-hook-with-context.tsx';
import * as contextHooks from '../context.tsx';
import { useFileStat } from './use-file-stat.tsx';

import type { GBAEmulator } from '../../emulator/mgba/mgba-emulator.tsx';

describe('useFileStat', () => {
  it('reads a file path that becomes available after trigger', () => {
    const file = { path: null as string | null };
    const getStat: (path: string) => FS.Stats = vi.fn(() => ({
      dev: 0,
      ino: 0,
      mode: 0,
      nlink: 0,
      uid: 0,
      gid: 0,
      rdev: 0,
      size: 0,
      blksize: 0,
      blocks: 0,
      atime: new Date(1),
      mtime: new Date(1),
      ctime: new Date(1)
    }));

    vi.spyOn(contextHooks, 'useEmulatorContext').mockReturnValue({
      emulator: { getStat } as GBAEmulator
    } as ReturnType<typeof contextHooks.useEmulatorContext>);

    const { result } = renderHookWithContext(() =>
      useFileStat(() => file.path)
    );

    expect(result.current.modifiedTime).toBeUndefined();

    file.path = '/autosaves/rom0_auto.ss';
    act(() => {
      result.current.trigger();
    });

    expect(result.current.modifiedTime).toBe(1);
    expect(getStat).toHaveBeenCalledWith(file.path);
  });
});
