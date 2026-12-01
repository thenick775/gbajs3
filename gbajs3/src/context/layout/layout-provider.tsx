import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useLocalStorage, useOrientation } from '@uidotdev/usehooks';
import { type ReactNode } from 'react';

import { LayoutContext } from './layout-context.tsx';

import type { Layout, Layouts } from './layout-context.tsx';

type LayoutProviderProps = {
  children: ReactNode;
};

const layoutLocalStorageKey = 'componentLayoutsV2';

export const LayoutProvider = ({ children }: LayoutProviderProps) => {
  const [layouts, setLayouts] = useLocalStorage<Layouts>(
    layoutLocalStorageKey,
    {}
  );
  const theme = useTheme();
  const isLargerThanPhone = useMediaQuery(theme.isLargerThanPhone);
  const isMobileLandscape = useMediaQuery(theme.isMobileLandscape);
  const orientation = useOrientation();

  const clearLayouts = () => {
    setLayouts({});
  };

  const layoutType =
    isLargerThanPhone && !isMobileLandscape
      ? 'desktop'
      : orientation.type.startsWith('landscape')
        ? 'landscape'
        : 'portrait';

  const setLayout = (layoutKey: string, layout: Layout) => {
      setLayouts((prevState) => {
        return {
          ...prevState,
          [layoutKey]: {
            ...prevState[layoutKey],
            [layoutType]: {
              ...prevState[layoutKey]?.[layoutType],
              ...layout
            }
          }
        };
      });
  };

  const getLayout = (layoutKey: string) => layouts[layoutKey]?.[layoutType];

  return (
    <LayoutContext.Provider
      value={{
        layouts,
        getLayout,
        clearLayouts,
        setLayout,
        setLayouts
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};
