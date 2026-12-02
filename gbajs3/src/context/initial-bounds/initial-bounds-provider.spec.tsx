import {
  act,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import { useState, type ContextType, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InitialBoundsProvider } from './initial-bounds-provider.tsx';
import * as contextHooks from '../../hooks/context.tsx';
import { LayoutContext } from '../layout/layout-context.tsx';

import type { LayoutType } from '../layout/layout-context.tsx';

type LayoutContextValue = NonNullable<ContextType<typeof LayoutContext>>;

const LayoutTypeProvider = ({ children }: { children: ReactNode }) => {
  const [layoutType, setLayoutType] = useState<LayoutType>('portrait');
  const value: LayoutContextValue = {
    layouts: {},
    layoutType,
    getLayout: () => undefined,
    clearLayouts: () => {
      /* empty */
    },
    setLayout: () => {
      /* empty */
    },
    setLayouts: () => {
      /* empty */
    }
  };

  return (
    <LayoutContext.Provider value={value}>
      <button
        onClick={() => {
          setLayoutType('portrait');
        }}
      >
        Portrait
      </button>
      <button
        onClick={() => {
          setLayoutType('landscape');
        }}
      >
        Landscape
      </button>
      {children}
    </LayoutContext.Provider>
  );
};

describe('<InitialBoundsProvider />', () => {
  afterEach(() => vi.unstubAllGlobals());

  const BoundsConsumer = () => {
    const { initialBounds, setInitialBound, clearInitialBounds } =
      contextHooks.useInitialBoundsContext();

    return (
      <>
        <button
          onClick={() => {
            setInitialBound('controlPanel', new DOMRect(10, 20, 30, 40));
          }}
        >
          Capture portrait bounds
        </button>
        <button
          onClick={() => {
            setInitialBound('controlPanel', new DOMRect(50, 60, 70, 80));
          }}
        >
          Capture landscape bounds
        </button>
        <button onClick={clearInitialBounds}>Clear</button>
        <span>Screen width: {initialBounds?.screen?.width}</span>
        <output>{initialBounds?.controlPanel?.x ?? 'unavailable'}</output>
      </>
    );
  };

  it('keeps bounds isolated by layout mode', () => {
    render(
      <LayoutTypeProvider>
        <InitialBoundsProvider>
          <BoundsConsumer />
        </InitialBoundsProvider>
      </LayoutTypeProvider>
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Capture portrait bounds' })
    );
    expect(screen.getByRole('status')).toHaveTextContent('10');

    fireEvent.click(screen.getByRole('button', { name: 'Landscape' }));
    expect(screen.getByRole('status')).toHaveTextContent('unavailable');

    fireEvent.click(
      screen.getByRole('button', { name: 'Capture landscape bounds' })
    );
    expect(screen.getByRole('status')).toHaveTextContent('50');

    fireEvent.click(screen.getByRole('button', { name: 'Portrait' }));
    expect(screen.getByRole('status')).toHaveTextContent('10');
  });

  it('updates the default and invalidates panel measurements on a same-layout root resize', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    const surface = vi
      .spyOn(root, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 360, 800));
    let resize: () => void;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(update: () => void) {
          resize = update;
        }
        observe = observe;
        disconnect = disconnect;
      }
    );
    const { unmount } = render(
      <LayoutTypeProvider>
        <InitialBoundsProvider>
          <BoundsConsumer />
        </InitialBoundsProvider>
      </LayoutTypeProvider>,
      { container: root }
    );
    expect(observe).toHaveBeenCalledWith(root);
    expect(screen.getByText('Screen width: 360')).toBeInTheDocument();
    const capture = screen.getByRole('button', {
      name: 'Capture portrait bounds'
    });
    fireEvent.click(capture);
    surface.mockReturnValue(new DOMRect(0, 0, 400, 800));
    act(() => {
      resize();
    });
    expect(screen.getByText('Screen width: 400')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('unavailable');
    fireEvent.click(capture);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('status')).toHaveTextContent('unavailable');
    expect(screen.getByText('Screen width: 400')).toBeInTheDocument();
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
