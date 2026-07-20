import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { SlideCornerHandles } from '../components/SlideCornerHandles';
import type { Slide } from '../types/presentation';
import type { SelectedSlideElement, SlideElementDragSession, SlideElementKind } from '../types/slideInteraction';
import { pointerToSlidePercent } from '../utils/slideDeckCoords';
import { resizeFromCorner, translateInSlide, type SlideCorner } from '../utils/slideElementBounds';

export type { SelectedSlideElement, SlideElementKind } from '../types/slideInteraction';

type DragBoundsPreview = { kind: SlideElementKind; id: string; x: number; y: number; w: number; h: number };

type Params = {
  updateCurrentSlide: (_updater: (_slide: Slide) => Slide) => Promise<void>;
  showError: (_message: string) => void;
  presentationId: string | undefined;
  slideNumber: number;
};

export function useSlideElementTransform({
  updateCurrentSlide,
  showError,
  presentationId,
  slideNumber,
}: Params) {
  const slideDeckRef = useRef<HTMLDivElement | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const dragSessionRef = useRef<SlideElementDragSession | null>(null);
  const [selectedElement, setSelectedElement] = useState<SelectedSlideElement | null>(null);
  const [dragPreview, setDragPreview] = useState<DragBoundsPreview | null>(null);

  useEffect(() => {
    /* Slide / deck context changed: drop selection so handles do not point at wrong slide. */
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset when route slide changes
    setSelectedElement(null);
    setDragPreview(null);
  }, [presentationId, slideNumber]);

  const commitElementBounds = async (
    kind: SlideElementKind,
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    try {
      await updateCurrentSlide((slide) => ({
        ...slide,
        elements: slide.elements.map((element) => {
          if (element.id !== id || element.type !== kind) return element;
          return { ...element, x, y, width: w, height: h };
        }),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update element position/size.';
      showError(message);
    }
  };

  const beginMove = (
    event: ReactPointerEvent<Element>,
    kind: SlideElementKind,
    id: string,
    rect: { x: number; y: number; w: number; h: number },
  ) => {
    event.preventDefault();
    const { px: startMx, py: startMy } = pointerToSlidePercent(slideDeckRef.current, event);
    dragSessionRef.current = {
      mode: 'move',
      kind,
      id,
      startMx,
      startMy,
      origX: rect.x,
      origY: rect.y,
      w: rect.w,
      h: rect.h,
    };
    setDragPreview({ kind, id, ...rect });
    const onMove = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || session.mode !== 'move') return;
      const { px: mx, py: my } = pointerToSlidePercent(slideDeckRef.current, ev);
      const next = translateInSlide(session.origX, session.origY, session.w, session.h, mx - session.startMx, my - session.startMy);
      setDragPreview({ kind: session.kind, id: session.id, ...next });
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const session = dragSessionRef.current;
      dragSessionRef.current = null;
      if (!session || session.mode !== 'move') return;
      const { px: mx, py: my } = pointerToSlidePercent(slideDeckRef.current, ev);
      const next = translateInSlide(session.origX, session.origY, session.w, session.h, mx - session.startMx, my - session.startMy);
      setDragPreview(null);
      void commitElementBounds(session.kind, session.id, next.x, next.y, next.w, next.h);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const beginResize = (
    event: ReactPointerEvent<Element>,
    corner: SlideCorner,
    kind: SlideElementKind,
    id: string,
    rect: { x: number; y: number; w: number; h: number },
  ) => {
    event.preventDefault();
    dragSessionRef.current = {
      mode: 'resize',
      corner,
      kind,
      id,
      startX: rect.x,
      startY: rect.y,
      startW: rect.w,
      startH: rect.h,
    };
    setDragPreview({ kind, id, ...rect });
    const onMove = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || session.mode !== 'resize') return;
      const { px: mx, py: my } = pointerToSlidePercent(slideDeckRef.current, ev);
      const next = resizeFromCorner(session.corner, session.startX, session.startY, session.startW, session.startH, mx, my);
      setDragPreview({ kind: session.kind, id: session.id, ...next });
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const session = dragSessionRef.current;
      dragSessionRef.current = null;
      if (!session || session.mode !== 'resize') return;
      const { px: mx, py: my } = pointerToSlidePercent(slideDeckRef.current, ev);
      const next = resizeFromCorner(session.corner, session.startX, session.startY, session.startW, session.startH, mx, my);
      setDragPreview(null);
      void commitElementBounds(session.kind, session.id, next.x, next.y, next.w, next.h);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const scheduleSelectElement = (kind: SlideElementKind, id: string) => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => {
      setSelectedElement({ kind, id });
      clickTimerRef.current = null;
    }, 260);
  };

  const cancelScheduledClickAndOpen = () => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
  };

  const clearSelectionIfElementRemoved = (id: string) => {
    setSelectedElement((prev) => (prev?.id === id ? null : prev));
  };

  const mergeElementBounds = (
    kind: SlideElementKind,
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    if (dragPreview && dragPreview.kind === kind && dragPreview.id === id) {
      return { x: dragPreview.x, y: dragPreview.y, w: dragPreview.w, h: dragPreview.h };
    }
    return { x, y, w, h };
  };

  const renderResizeHandles = (kind: SlideElementKind, id: string, rect: { x: number; y: number; w: number; h: number }) => (
    <SlideCornerHandles kind={kind} id={id} rect={rect} onMove={beginMove} onResize={beginResize} />
  );

  return {
    slideDeckRef,
    selectedElement,
    setSelectedElement,
    mergeElementBounds,
    renderResizeHandles,
    scheduleSelectElement,
    cancelScheduledClickAndOpen,
    clearSelectionIfElementRemoved,
    beginMove,
  };
}
