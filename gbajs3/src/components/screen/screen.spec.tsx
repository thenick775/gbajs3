import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Screen } from './screen.tsx';
import { renderWithContext } from '../../../test/render-with-context.tsx';
import { GbaDarkTheme } from '../../context/theme/theme.tsx';
import * as contextHooks from '../../hooks/context.tsx';
import { NavigationMenuWidth } from '../navigation-menu/consts.tsx';

vi.mock('../../hooks/use-emulator.tsx', () => ({
  useEmulator: () => null
}));

describe('<Screen />', () => {
  afterEach(() => vi.unstubAllGlobals());
  const initialPos = {
    clientX: 0,
    clientY: 0
  };
  const movements = [
    { clientX: 200, clientY: 220 },
    { clientX: 150, clientY: 120 }
  ];

  it('sets context canvas when rendered', async () => {
    const setCanvasSpy = vi.fn();
    const { useEmulatorContext: originalEmulator } = await vi.importActual<
      typeof contextHooks
    >('../../hooks/context.tsx');

    vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
      ...originalEmulator(),
      setCanvas: setCanvasSpy
    }));

    renderWithContext(<Screen />);

    const canvas = screen.getByTestId('screen-wrapper:render-canvas');

    expect(setCanvasSpy).toHaveBeenCalledExactlyOnceWith(canvas);
  });

  it('renders a loading indicator while canvas exists and emulator is unavailable', async () => {
    const { useEmulatorContext: originalEmulator } = await vi.importActual<
      typeof contextHooks
    >('../../hooks/context.tsx');

    vi.spyOn(contextHooks, 'useEmulatorContext').mockImplementation(() => ({
      ...originalEmulator(),
      emulator: null,
      canvas: {} as HTMLCanvasElement
    }));

    renderWithContext(<Screen />);

    expect(screen.getByLabelText('Emulator loading')).toBeInTheDocument();
  });

  it('does not capture screen bounds when rendered', async () => {
    const setInitialBoundSpy = vi.fn();

    const { useInitialBoundsContext: originalBounds } = await vi.importActual<
      typeof contextHooks
    >('../../hooks/context.tsx');

    vi.spyOn(contextHooks, 'useInitialBoundsContext').mockImplementation(
      () => ({
        ...originalBounds(),
        setInitialBound: setInitialBoundSpy
      })
    );

    renderWithContext(<Screen />);

    expect(setInitialBoundSpy).not.toHaveBeenCalled();
  });

  it('renders with default mobile position and size', () => {
    renderWithContext(<Screen />);

    const screenWrapper = screen.getByTestId('screen-wrapper');

    expect(screenWrapper).toHaveStyle({
      width: '1024px',
      height: `${(1024 * 2) / 3}px`,
      transform: `translate(0px,0px)`
    });
    expect(screenWrapper).toMatchSnapshot();
  });

  it('renders with default desktop position and size', () => {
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

    renderWithContext(<Screen />);

    const screenWrapper = screen.getByTestId('screen-wrapper');

    expect(screenWrapper).toHaveStyle({
      height: '652.8px',
      // See: https://github.com/bokuweb/react-rnd/issues/846, in jsdom react-rnd is rendering with
      // 2x transform values after the first render in test only, actual browser render is correct
      transform: `translate(${(NavigationMenuWidth + 10) * 2}px,${15 * 2}px)`
    });

    expect(screenWrapper).toMatchSnapshot();
  });

  it('restores the saved screen after a layout roundtrip without writing geometry', () => {
    const saved = {
      size: { width: 250, height: 180 },
      position: { x: 10, y: 20 }
    };
    localStorage.setItem(
      'componentLayoutsV2',
      JSON.stringify({ screen: { portrait: saved } })
    );
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const landscape = window.matchMedia(GbaDarkTheme.isMobileLandscape);
    const change = new EventTarget();
    let matches = false;
    const portrait = window.matchMedia(GbaDarkTheme.isLargerThanPhone);
    Object.defineProperty(landscape, 'matches', { get: () => matches });
    landscape.addEventListener = change.addEventListener.bind(change);
    landscape.removeEventListener = change.removeEventListener.bind(change);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === GbaDarkTheme.isMobileLandscape ? landscape : portrait
    );
    vi.stubGlobal('innerWidth', 844);
    vi.stubGlobal('innerHeight', 390);
    renderWithContext(<Screen />);
    const wrapper = screen.getByTestId('screen-wrapper');
    // react-rnd adds a jsdom-only offset equal to the initial position.
    const savedTransform = 'translate(20px,40px)';
    expect(wrapper).toHaveStyle({
      width: '250px',
      height: '180px',
      transform: savedTransform
    });
    const rotate = () => {
      act(() => {
        matches = !matches;
        change.dispatchEvent(new Event('change'));
      });
    };
    rotate();
    expect(wrapper).toHaveStyle({
      width: '585px',
      height: '390px',
      transform: 'translate(139px,20px)'
    });
    rotate();
    expect(wrapper).toHaveStyle({
      width: '250px',
      height: '180px',
      transform: savedTransform
    });
    expect(
      write.mock.calls.filter(([key]) => key === 'componentLayoutsV2')
    ).toHaveLength(0);
  });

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

    renderWithContext(<Screen />);

    // simulate mouse events on wrapper
    fireEvent.mouseDown(screen.getByTestId('screen-wrapper'), initialPos);
    fireEvent.mouseMove(document, movements[0]);

    expect(setLayoutSpy).not.toHaveBeenCalled();

    fireEvent.mouseUp(document, movements[1]);

    expect(setLayoutSpy).toHaveBeenCalledExactlyOnceWith('screen', {
      position: {
        x: movements[1].clientX,
        y: movements[1].clientY
      }
    });
  });

  it('sets layout on resize', async () => {
    const setLayoutSpy = vi.fn();
    const {
      useLayoutContext: originalLayout,
      useResizeContext: originalResize
    } = await vi.importActual<typeof contextHooks>('../../hooks/context.tsx');

    vi.spyOn(contextHooks, 'useResizeContext').mockImplementation(() => ({
      ...originalResize(),
      areItemsResizable: true
    }));

    vi.spyOn(contextHooks, 'useLayoutContext').mockImplementation(() => ({
      ...originalLayout(),
      setLayout: setLayoutSpy
    }));

    renderWithContext(<Screen />);

    expect(screen.getAllByTestId('gripper-handle')).toHaveLength(4);

    // simulate mouse events on a resize handle
    fireEvent.mouseDown(screen.getAllByTestId('gripper-handle')[0], initialPos);
    fireEvent.mouseMove(document, movements[0]);

    expect(setLayoutSpy).not.toHaveBeenCalled();

    fireEvent.mouseUp(document, movements[1]);

    expect(setLayoutSpy).toHaveBeenCalledExactlyOnceWith('screen', {
      position: {
        x: expect.anything(),
        y: expect.anything()
      },
      size: {
        height: expect.anything(),
        width: expect.anything()
      }
    });
  });
});
