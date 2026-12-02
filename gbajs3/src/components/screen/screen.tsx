import { useTheme, styled } from '@mui/material/styles';
import { Rnd, type Props as RndProps } from 'react-rnd';
import { BeatLoader } from 'react-spinners';

import {
  useDragContext,
  useEmulatorContext,
  useInitialBoundsContext,
  useLayoutContext,
  useResizeContext
} from '../../hooks/context.tsx';
import { GripperHandle } from '../shared/gripper-handle.tsx';

type ScreenWrapperProps = RndProps & { $areItemsDraggable: boolean };

const RenderCanvas = styled('canvas')`
  background-color: ${({ theme }) => theme.pureBlack};
  image-rendering: -webkit-optimize-contrast;
  image-rendering: -moz-crisp-edges;
  image-rendering: -o-crisp-edges;
  width: 100%;
  height: 100%;
  display: block;
  margin: 0 auto;
  max-height: 100%;
  max-width: 100%;
  object-fit: contain;
  image-rendering: pixelated;
`;

const ScreenWrapper = styled(Rnd, {
  shouldForwardProp: (propName) => propName !== '$areItemsDraggable'
})<ScreenWrapperProps>`
  background-color: ${({ theme }) => theme.pureBlack};
  overflow: visible;

  &::after {
    content: '';
    position: absolute;
    top: -2px;
    left: -2px;
    right: -2px;
    bottom: -2px;
    margin: 2px;
    pointer-events: none;
    border: 2px dashed ${({ theme }) => theme.gbaThemeBlue};
    visibility: ${({ $areItemsDraggable }) =>
      $areItemsDraggable ? 'visible' : 'hidden'};
  }
`;

const LoadingCoreBadge = styled('div')`
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  pointer-events: none;
  z-index: 3;
  opacity: 0;
  animation: emulator-loading-badge-fade-in 120ms ease forwards;
  animation-delay: 150ms;

  @keyframes emulator-loading-badge-fade-in {
    to {
      opacity: 1;
    }
  }
`;

export const Screen = () => {
  const theme = useTheme();
  const { emulator, canvas, setCanvas } = useEmulatorContext();
  const { areItemsDraggable } = useDragContext();
  const { areItemsResizable } = useResizeContext();
  const { getLayout, setLayout } = useLayoutContext();
  const { initialBounds } = useInitialBoundsContext();
  const screenLayout = getLayout('screen');
  const bounds = initialBounds?.screen;
  if (!bounds) return null;

  return (
    <ScreenWrapper
      data-testid="screen-wrapper"
      disableDragging={!areItemsDraggable}
      enableResizing={areItemsResizable}
      resizeHandleComponent={{
        topRight: <GripperHandle variation="topRight" />,
        bottomRight: <GripperHandle variation="bottomRight" />,
        bottomLeft: <GripperHandle variation="bottomLeft" />,
        topLeft: <GripperHandle variation="topLeft" />
      }}
      resizeHandleStyles={{
        topRight: { marginTop: '15px', marginRight: '15px' },
        bottomRight: { marginBottom: '15px', marginRight: '15px' },
        bottomLeft: { marginBottom: '15px', marginLeft: '15px' },
        topLeft: { marginTop: '15px', marginLeft: '15px' }
      }}
      position={screenLayout?.position ?? { x: bounds.x, y: bounds.y }}
      size={
        screenLayout?.size ?? { width: bounds.width, height: bounds.height }
      }
      onDragStop={(_, data) => {
        setLayout('screen', { position: { x: data.x, y: data.y } });
      }}
      onResizeStop={(_1, _2, ref, _3, position) => {
        setLayout('screen', {
          size: { width: ref.clientWidth, height: ref.clientHeight },
          position: { ...position }
        });
      }}
      $areItemsDraggable={areItemsDraggable}
    >
      <RenderCanvas
        data-testid="screen-wrapper:render-canvas"
        ref={setCanvas}
      />
      {!!canvas && !emulator && (
        <LoadingCoreBadge aria-label="Emulator loading">
          <BeatLoader color={theme.gbaThemeBlue} margin={3} size={7} />
        </LoadingCoreBadge>
      )}
    </ScreenWrapper>
  );
};
