import { Box } from '@mui/material';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { SlideElementKind } from '../types/slideInteraction';
import type { SlideCorner } from '../utils/slideElementBounds';

type Rect = { x: number; y: number; w: number; h: number };

type Props = {
  kind: SlideElementKind;
  id: string;
  rect: Rect;
  onMove: (_event: ReactPointerEvent<Element>, _kind: SlideElementKind, _id: string, _rect: Rect) => void;
  onResize: (
    _event: ReactPointerEvent<Element>,
    _corner: SlideCorner,
    _kind: SlideElementKind,
    _id: string,
    _rect: Rect,
  ) => void;
};

const CORNERS: SlideCorner[] = ['tl', 'tr', 'bl', 'br'];

const CORNER_SX: Record<SlideCorner, object> = {
  tl: { left: 0, top: 0, transform: 'translate(-50%, -50%)', cursor: 'nwse-resize' },
  tr: { right: 0, top: 0, transform: 'translate(50%, -50%)', cursor: 'nesw-resize' },
  bl: { left: 0, bottom: 0, transform: 'translate(-50%, 50%)', cursor: 'nesw-resize' },
  br: { right: 0, bottom: 0, transform: 'translate(50%, 50%)', cursor: 'nwse-resize' },
};

export function SlideCornerHandles({ kind, id, rect, onMove, onResize }: Props) {
  return CORNERS.map((corner) => (
    <Box
      key={corner}
      data-slide-corner={corner}
      onPointerDown={(event) => {
        event.stopPropagation();
        if (event.shiftKey) {
          onMove(event, kind, id, rect);
        } else {
          onResize(event, corner, kind, id, rect);
        }
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      sx={{
        position: 'absolute',
        width: 5,
        height: 5,
        bgcolor: 'text.primary',
        zIndex: 2,
        touchAction: 'none',
        ...CORNER_SX[corner],
      }}
    />
  ));
}
