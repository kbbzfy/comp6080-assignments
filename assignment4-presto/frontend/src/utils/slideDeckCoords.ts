import type { PointerEvent as ReactPointerEvent } from 'react';
import { clampPercent } from './slideElementBounds';

export function pointerToSlidePercent(
  deck: HTMLElement | null,
  event: PointerEvent | ReactPointerEvent<Element>,
) {
  if (!deck) {
    return { px: 0, py: 0 };
  }
  const rect = deck.getBoundingClientRect();
  return {
    px: clampPercent(((event.clientX - rect.left) / rect.width) * 100),
    py: clampPercent(((event.clientY - rect.top) / rect.height) * 100),
  };
}
