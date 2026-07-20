import type { SlideCorner } from '../utils/slideElementBounds';

export type SlideElementKind = 'text' | 'image' | 'video' | 'code';

export type SelectedSlideElement = { kind: SlideElementKind; id: string };

export type SlideElementDragSession =
  | {
      mode: 'move';
      kind: SlideElementKind;
      id: string;
      startMx: number;
      startMy: number;
      origX: number;
      origY: number;
      w: number;
      h: number;
    }
  | {
      mode: 'resize';
      corner: SlideCorner;
      kind: SlideElementKind;
      id: string;
      startX: number;
      startY: number;
      startW: number;
      startH: number;
    };
