import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';

import { InitialBoundsContext } from './initial-bounds-context.tsx';
import { NavigationMenuWidth } from '../../components/navigation-menu/consts.tsx';
import { useLayoutContext } from '../../hooks/context.tsx';

import type { InitialBounds } from './initial-bounds-context.tsx';
import type { LayoutType } from '../layout/layout-context.tsx';

type InitialBoundsProviderProps = {
  children: ReactNode;
};

const readSurface = () =>
  document.getElementById('root')?.getBoundingClientRect() ?? {
    width: window.innerWidth,
    height: window.innerHeight
  };

const defaultScreen = (layout: LayoutType, width: number, height: number) => {
  if (layout === 'landscape') {
    const screenWidth = height * 1.5;
    return new DOMRect(
      Math.floor((width - screenWidth) / 2),
      0,
      screenWidth,
      height
    );
  }
  if (layout === 'desktop') {
    const screenHeight = height * 0.85;
    const screenWidth = Math.max(
      0,
      Math.min(width - NavigationMenuWidth - 35, screenHeight * 1.5)
    );
    return new DOMRect(NavigationMenuWidth + 10, 15, screenWidth, screenHeight);
  }
  return new DOMRect(0, 0, width, (width * 2) / 3);
};

export const InitialBoundsProvider = ({
  children
}: InitialBoundsProviderProps) => {
  const [initialBoundsByMode, setInitialBoundsByMode] = useState<
    Partial<Record<LayoutType, InitialBounds>>
  >();
  const { layoutType } = useLayoutContext();
  const [{ width, height }, setSurface] = useState(readSurface);
  const surfaceRef = useRef({ width, height });

  useEffect(() => {
    const update = () => {
      const next = readSurface();
      const previous = surfaceRef.current;
      if (previous.width === next.width && previous.height === next.height)
        return;

      surfaceRef.current = next;
      setSurface(next);
      setInitialBoundsByMode(undefined);
    };
    const root = document.getElementById('root');
    const observer =
      root && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(update)
        : undefined;
    if (observer && root) observer.observe(root);
    if (!observer) window.addEventListener('resize', update);
    update();
    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', update);
    };
  }, []);
  const screen = useMemo(
    () => defaultScreen(layoutType, width, height),
    [layoutType, width, height]
  );
  const setInitialBound = useCallback(
    (key: string, bounds?: DOMRect) => {
      setInitialBoundsByMode((previous) => ({
        ...previous,
        [layoutType]: { ...previous?.[layoutType], [key]: bounds }
      }));
    },
    [layoutType]
  );

  const clearInitialBounds = useCallback(() => {
    setInitialBoundsByMode(undefined);
  }, []);

  return (
    <InitialBoundsContext.Provider
      value={{
        initialBounds: { ...initialBoundsByMode?.[layoutType], screen },
        setInitialBound,
        clearInitialBounds
      }}
    >
      {children}
    </InitialBoundsContext.Provider>
  );
};
