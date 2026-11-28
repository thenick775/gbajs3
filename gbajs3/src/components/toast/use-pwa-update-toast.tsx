import {
  Button,
  CircularProgress,
  IconButton,
  useMediaQuery
} from '@mui/material';
import { styled, useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import toast, { useToasterStore } from 'react-hot-toast';
import { BiX } from 'react-icons/bi';
// eslint-disable-next-line import/no-unresolved -- provided at build time.
import { useRegisterSW } from 'virtual:pwa-register/react';

import { useModalContext } from '../../hooks/context.tsx';

const updateToastId = 'pwa-update';

const UpdateToast = styled('div')<{ $hidden: boolean }>`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: stretch;
  width: fit-content;
  max-width: calc(100vw - 1.5rem);
  height: 3rem;
  margin-top: env(safe-area-inset-top);
  color: ${({ theme }) => theme.modalTextPrimary};
  background: ${({ theme }) => theme.modalSurfaceElevated};
  border: 1px solid ${({ theme }) => theme.modalBorder};
  border-radius: 999px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 24%);
  overflow: hidden;
  opacity: ${({ $hidden }) => ($hidden ? 0 : 1)};
  pointer-events: ${({ $hidden }) => ($hidden ? 'none' : 'auto')};
  transform: translateY(${({ $hidden }) => ($hidden ? '-0.5rem' : '0')});
  transition:
    opacity 160ms ease,
    transform 180ms ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const UpdateTitle = styled('strong')`
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 0 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
`;

const DismissButton = styled(IconButton)`
  flex: 0 0 auto;
  width: 3rem;
  height: auto;
  border-left: 1px solid ${({ theme }) => theme.modalBorder};
  border-radius: 0;
`;

const ReloadButton = styled(Button)`
  flex: 0 0 auto;
  min-height: 0;
  padding: 0 1rem;
  color: ${({ theme }) => theme.gbaThemeBlue};
  border-left: 1px solid ${({ theme }) => theme.modalBorder};
  border-radius: 0;

  &:hover {
    color: ${({ theme }) => theme.pureWhite};
    background: ${({ theme }) => theme.modalHoverSurface};
  }
`;

const ReloadingIndicator = styled('div')`
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 4.75rem;
  border-left: 1px solid ${({ theme }) => theme.modalBorder};
`;

type UpdateState = 'ready' | 'reloading' | 'failed';

export const usePwaUpdateToast = () => {
  const theme = useTheme();
  const isLargerThanPhone = useMediaQuery(theme.isLargerThanPhone);
  const { isModalOpen } = useModalContext();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW();
  const [updateState, setUpdateState] = useState<UpdateState>('ready');
  const { toasts } = useToasterStore();
  const hasVisibleAppToast = toasts.some(
    (toast) => toast.id !== updateToastId && toast.visible
  );

  useEffect(() => {
    if (!needRefresh) {
      toast.dismiss(updateToastId);
      return;
    }

    const isReloading = updateState === 'reloading';
    const hasFailed = updateState === 'failed';
    const dismiss = () => {
      setNeedRefresh(false);
      toast.dismiss(updateToastId);
    };
    const reload = () => {
      setUpdateState('reloading');
      void updateServiceWorker(true).catch(() => {
        setUpdateState('failed');
      });
    };

    toast.custom(
      (notification) => (
        <UpdateToast
          $hidden={!notification.visible || hasVisibleAppToast || isModalOpen}
        >
          <UpdateTitle>
            {isReloading
              ? 'Reloading update'
              : hasFailed
                ? 'Update failed'
                : 'Update ready'}
          </UpdateTitle>
          {isReloading ? (
            <ReloadingIndicator>
              <CircularProgress color="inherit" size={20} />
            </ReloadingIndicator>
          ) : (
            <ReloadButton size="small" onClick={reload}>
              {hasFailed ? 'Try again' : 'Reload'}
            </ReloadButton>
          )}
          {!isReloading && (
            <DismissButton
              aria-label="Dismiss update notification"
              size="small"
              onClick={dismiss}
            >
              <BiX />
            </DismissButton>
          )}
        </UpdateToast>
      ),
      {
        duration: Infinity,
        id: updateToastId,
        position: isLargerThanPhone ? 'top-right' : 'top-center'
      }
    );
  }, [
    isLargerThanPhone,
    hasVisibleAppToast,
    isModalOpen,
    needRefresh,
    setNeedRefresh,
    updateServiceWorker,
    updateState
  ]);
};
