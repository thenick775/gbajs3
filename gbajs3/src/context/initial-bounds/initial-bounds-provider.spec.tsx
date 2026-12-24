import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderHookWithContext } from '../../../test/render-hook-with-context.tsx';
import {
  useInitialBoundsContext,
  useLayoutContext
} from '../../hooks/context.tsx';
import { GbaDarkTheme } from '../theme/theme.tsx';

import type { LayoutType } from '../layout/layout-context.tsx';

type MediaQueryChangeListener = NonNullable<MediaQueryList['onchange']>;

const mockLayout = (initialLayout: LayoutType) => {
  const state = {
    layout: initialLayout,
    legacyListeners: new Set<MediaQueryChangeListener>(),
    eventListeners: new Set<EventListener>()
  };

  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    get matches() {
      return (
        (query === GbaDarkTheme.isLargerThanPhone &&
          state.layout === 'desktop') ||
        (query === GbaDarkTheme.isMobileLandscape &&
          state.layout === 'landscape')
      );
    },
    media: query,
    onchange: null,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList type
    addListener: (listener: MediaQueryChangeListener | null) => {
      if (listener) state.legacyListeners.add(listener);
    },
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- required by the MediaQueryList type
    removeListener: (listener: MediaQueryChangeListener | null) => {
      if (listener) state.legacyListeners.delete(listener);
    },
    addEventListener: (
      _event: string,
      listener: EventListenerOrEventListenerObject | null
    ) => {
      if (typeof listener === 'function') state.eventListeners.add(listener);
    },
    removeEventListener: (
      _event: string,
      listener: EventListenerOrEventListenerObject | null
    ) => {
      if (typeof listener === 'function') state.eventListeners.delete(listener);
    },
    dispatchEvent: () => true
  }));

  return (nextLayout: LayoutType) => {
    state.layout = nextLayout;
    state.legacyListeners.forEach((listener) => {
      listener.call(window.matchMedia(''), {} as MediaQueryListEvent);
    });
    state.eventListeners.forEach((listener) => {
      listener({} as Event);
    });
  };
};

describe('<InitialBoundsProvider />', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('saves and clears initial bounds', () => {
    const { result } = renderHookWithContext(() => useInitialBoundsContext());
    const bounds = new DOMRect(10, 20, 30, 40);

    act(() => {
      result.current.setInitialBound('controlPanel', bounds);
    });

    expect(result.current.initialBounds?.controlPanel).toBe(bounds);

    act(() => {
      result.current.clearInitialBounds();
    });

    expect(result.current.initialBounds?.controlPanel).toBeUndefined();
  });

  it('keeps bounds separate for each real layout mode', () => {
    const setLayout = mockLayout('portrait');
    const { result } = renderHookWithContext(() => ({
      initialBounds: useInitialBoundsContext(),
      layout: useLayoutContext()
    }));

    act(() => {
      result.current.initialBounds.setInitialBound(
        'controlPanel',
        new DOMRect(10, 20, 30, 40)
      );
    });
    expect(result.current.initialBounds.initialBounds?.controlPanel?.x).toBe(10);

    act(() => {
      setLayout('landscape');
    });
    expect(result.current.layout.layoutType).toBe('landscape');
    expect(
      result.current.initialBounds.initialBounds?.controlPanel
    ).toBeUndefined();

    act(() => {
      result.current.initialBounds.setInitialBound(
        'controlPanel',
        new DOMRect(50, 20, 30, 40)
      );
    });
    expect(result.current.initialBounds.initialBounds?.controlPanel?.x).toBe(50);

    act(() => {
      setLayout('portrait');
    });
    expect(result.current.layout.layoutType).toBe('portrait');
    expect(result.current.initialBounds.initialBounds?.controlPanel?.x).toBe(10);
  });

  it('updates the surface and invalidates saved bounds after a root resize', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    vi.spyOn(root, 'getBoundingClientRect')
      .mockReturnValueOnce(new DOMRect(0, 0, 360, 800))
      .mockReturnValueOnce(new DOMRect(0, 0, 360, 800))
      .mockReturnValue(new DOMRect(0, 0, 400, 800));
    const observer = {
      resize: () => {
        /* empty */
      }
    };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          observer.resize = callback;
        }
        observe() {
          /* empty */
        }
        disconnect() {
          /* empty */
        }
      }
    );

    const { result, unmount } = renderHookWithContext(
      () => useInitialBoundsContext(),
      { container: root }
    );
    expect(result.current.initialBounds?.screen?.width).toBe(360);

    act(() => {
      result.current.setInitialBound(
        'controlPanel',
        new DOMRect(10, 20, 30, 40)
      );
    });
    act(observer.resize);

    expect(result.current.initialBounds?.screen?.width).toBe(400);
    expect(result.current.initialBounds?.controlPanel).toBeUndefined();

    unmount();
    root.remove();
  });
});
