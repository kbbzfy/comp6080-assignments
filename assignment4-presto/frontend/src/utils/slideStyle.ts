import type { BackgroundStyle } from '../types/presentation';

export function resolveSlideBackground(
  slideBackground?: BackgroundStyle,
  defaultBackground?: BackgroundStyle,
): BackgroundStyle {
  if (slideBackground) return slideBackground;
  if (defaultBackground) return defaultBackground;
  return {
    type: 'solid',
    color: '#ffffff',
  };
}

export function backgroundToSx(background: BackgroundStyle) {
  if (background.type === 'solid') {
    return { bgcolor: background.color || '#ffffff' };
  }
  if (background.type === 'gradient') {
    return {
      backgroundImage: `linear-gradient(${background.direction}, ${background.colorA}, ${background.colorB})`,
    };
  }
  return {
    backgroundImage: `url(${background.url})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

