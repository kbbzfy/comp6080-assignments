export type SlideCorner = 'tl' | 'tr' | 'bl' | 'br';

const MIN_SIZE_PCT = 1;

export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Clamp rectangle so all corners stay inside 0–100% and size ≥ min. */
export function clampRectToSlide(x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  let nw = Math.max(MIN_SIZE_PCT, w);
  let nh = Math.max(MIN_SIZE_PCT, h);
  let nx = clampPercent(x);
  let ny = clampPercent(y);
  if (nx + nw > 100) {
    nx = Math.max(0, 100 - nw);
  }
  if (ny + nh > 100) {
    ny = Math.max(0, 100 - nh);
  }
  nx = clampPercent(nx);
  ny = clampPercent(ny);
  if (nx + nw > 100) nw = 100 - nx;
  if (ny + nh > 100) nh = 100 - ny;
  nw = Math.max(MIN_SIZE_PCT, nw);
  nh = Math.max(MIN_SIZE_PCT, nh);
  return { x: nx, y: ny, w: nw, h: nh };
}

/**
 * Resize from a corner; mouse (mx, my) is in slide percent space.
 * Opposite corner stays fixed (standard behavior).
 */
export function resizeFromCorner(
  corner: SlideCorner,
  x: number,
  y: number,
  w: number,
  h: number,
  mx: number,
  my: number,
): { x: number; y: number; w: number; h: number } {
  const right = x + w;
  const bottom = y + h;
  const cmx = clampPercent(mx);
  const cmy = clampPercent(my);

  let nx = x;
  let ny = y;
  let nw = w;
  let nh = h;

  switch (corner) {
  case 'br': {
    nx = x;
    ny = y;
    nw = cmx - x;
    nh = cmy - y;
    break;
  }
  case 'bl': {
    nx = cmx;
    ny = y;
    nw = right - cmx;
    nh = cmy - y;
    break;
  }
  case 'tr': {
    nx = x;
    ny = cmy;
    nw = cmx - x;
    nh = bottom - cmy;
    break;
  }
  case 'tl': {
    nx = cmx;
    ny = cmy;
    nw = right - cmx;
    nh = bottom - cmy;
    break;
  }
  }

  return clampRectToSlide(nx, ny, nw, nh);
}

/** Translate by delta (percent); width/height unchanged → aspect ratio preserved. */
export function translateInSlide(
  x: number,
  y: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
): { x: number; y: number; w: number; h: number } {
  return clampRectToSlide(x + dx, y + dy, w, h);
}
