import { CITY_CONFIG } from './CityConfig';
import { getCityWorldBounds } from './CityCoordinates';

/** Size of the padded city in world units. */
export function getContentSize() {
  const bounds = getCityWorldBounds();
  const pad = CITY_CONFIG.padding;
  return { bounds, pad, width: bounds.width + pad * 2, height: bounds.height + pad * 2 };
}

/**
 * Base transform that fits the whole city into a viewport:
 * screen = world * scale + (tx, ty). The camera is applied on top of this.
 */
export function getBaseView(viewW: number, viewH: number) {
  const c = getContentSize();
  const scale = Math.min(viewW / c.width, viewH / c.height) || 1;
  return {
    scale,
    tx: (viewW - c.width * scale) / 2 + c.pad * scale - c.bounds.minX * scale,
    ty: (viewH - c.height * scale) / 2 + c.pad * scale - c.bounds.minY * scale,
    contentW: c.width,
    contentH: c.height,
  };
}

export function clampScale(s: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, s));
}

/**
 * Keeps the camera translation within reasonable bounds.
 * Camera maths: screen = t + s * basePoint, zoom is about the origin, so the
 * "centred" translation for scale s is v/2 * (1 - s).
 * t = translation, s = scale, v = viewport size, c = fitted content size (px at scale 1).
 */
export function clampOffset(t: number, s: number, v: number, c: number): number {
  'worklet';
  const centre = (v / 2) * (1 - s);
  const limit = Math.max(0, (c * s - v) / 2) + v * 0.3;
  const d = Math.min(limit, Math.max(-limit, t - centre));
  return centre + d;
}