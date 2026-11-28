import { useTheme } from '@mui/material/styles';
import { Toaster } from 'react-hot-toast';

import { usePwaUpdateToast } from './use-pwa-update-toast.tsx';

export const ToasterWithDefaults = () => {
  const theme = useTheme();
  usePwaUpdateToast();

  return (
    <Toaster
      toastOptions={{
        success: {
          duration: 1000
        },
        error: {
          duration: 1500
        },
        style: {
          background: theme.darkCharcoal,
          color: theme.pureWhite
        }
      }}
    />
  );
};
