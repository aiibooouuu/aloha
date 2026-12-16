import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing,
  type SharedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { CITY_CONFIG } from '../CityConfig';
import type { WorldPoint } from '../CityCoordinates';
import { clampOffset, clampScale, getBaseView } from '../CityViewport';

export type CityCameraApi = {
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  scale: SharedValue<number>;
  size: { width: number; height: number };
  zoomBy: (factor: number) => void;
  fitCity: () => void;
  centerOn: (point: WorldPoint, zoom?: number) => void;
};

export const CityCameraContext = createContext<CityCameraApi | null>(null);

export function useCityCameraContext(): CityCameraApi {
  const ctx = useContext(CityCameraContext);
  if (!ctx) throw new Error('useCityCameraContext must be used inside <CityCamera>.');
  return ctx;
}

const MIN: number = CITY_CONFIG.minZoom;
const MAX: number = CITY_CONFIG.maxZoom;

export function useCityCamera() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const sizeRef = useRef(size);

  // Camera pose (applied on top of the fit-to-viewport base view).
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue<number>(CITY_CONFIG.initialZoom);

  // Viewport info for worklets.
  const vw = useSharedValue(0);
  const vh = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);

  // Gesture start values.
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const pinchS = useSharedValue(1);
  const pinchX = useSharedValue(0);
  const pinchY = useSharedValue(0);
  const pinchFX = useSharedValue(0);
  const pinchFY = useSharedValue(0);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width === 0 || height === 0) return;
      const base = getBaseView(width, height);
      const first = sizeRef.current.width === 0;

      vw.value = width;
      vh.value = height;
      cw.value = base.contentW * base.scale;
      ch.value = base.contentH * base.scale;
      sizeRef.current = { width, height };
      setSize({ width, height });

      // Only position the camera on first layout; never reset it afterwards.
      if (first) {
        const s = CITY_CONFIG.initialZoom;
        scale.value = s;
        tx.value = (width / 2) * (1 - s);
        ty.value = (height / 2) * (1 - s);
      }
    },
    [ch, cw, scale, tx, ty, vh, vw],
  );

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .maxPointers(1)
      .minDistance(4)
      .onStart(() => {
        panX.value = tx.value;
        panY.value = ty.value;
      })
      .onUpdate((e) => {
        tx.value = clampOffset(panX.value + e.translationX, scale.value, vw.value, cw.value);
        ty.value = clampOffset(panY.value + e.translationY, scale.value, vh.value, ch.value);
      });

    const pinch = Gesture.Pinch()
      .onStart((e) => {
        pinchS.value = scale.value;
        pinchX.value = tx.value;
        pinchY.value = ty.value;
        pinchFX.value = e.focalX;
        pinchFY.value = e.focalY;
      })
      .onUpdate((e) => {
        const next = clampScale(pinchS.value * e.scale, MIN, MAX);
        const k = next / pinchS.value;
        const nx = e.focalX - (pinchFX.value - pinchX.value) * k;
        const ny = e.focalY - (pinchFY.value - pinchY.value) * k;
        scale.value = next;
        tx.value = clampOffset(nx, next, vw.value, cw.value);
        ty.value = clampOffset(ny, next, vh.value, ch.value);
      });

    return Gesture.Simultaneous(pan, pinch);
  }, [ch, cw, panX, panY, pinchFX, pinchFY, pinchS, pinchX, pinchY, scale, tx, ty, vh, vw]);

  const animate = useCallback((v: SharedValue<number>, to: number) => {
    v.value = withTiming(to, {
      duration: CITY_CONFIG.cameraAnimationDuration,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      const { width, height } = sizeRef.current;
      if (!width) return;
      const s = clampScale(scale.value * factor, MIN, MAX);
      const k = s / scale.value;
      const nx = width / 2 - (width / 2 - tx.value) * k;
      const ny = height / 2 - (height / 2 - ty.value) * k;
      animate(scale, s);
      animate(tx, clampOffset(nx, s, vw.value, cw.value));
      animate(ty, clampOffset(ny, s, vh.value, ch.value));
    },
    [animate, ch, cw, scale, tx, ty, vh, vw],
  );

  const fitCity = useCallback(() => {
    const { width, height } = sizeRef.current;
    if (!width) return;
    const s = CITY_CONFIG.initialZoom;
    animate(scale, s);
    animate(tx, (width / 2) * (1 - s));
    animate(ty, (height / 2) * (1 - s));
  }, [animate, scale, tx, ty]);

  /** Centre a world-space point in the viewport (landmarks, Blobtars, Find Me). */
  const centerOn = useCallback(
    (point: WorldPoint, zoom?: number) => {
      const { width, height } = sizeRef.current;
      if (!width) return;
      const base = getBaseView(width, height);
      const s = clampScale(zoom ?? scale.value, MIN, MAX);
      const bx = point.x * base.scale + base.tx;
      const by = point.y * base.scale + base.ty;
      animate(scale, s);
      animate(tx, clampOffset(width / 2 - s * bx, s, vw.value, cw.value));
      animate(ty, clampOffset(height / 2 - s * by, s, vh.value, ch.value));
    },
    [animate, ch, cw, scale, tx, ty, vh, vw],
  );

  const api = useMemo<CityCameraApi>(
    () => ({ tx, ty, scale, size, zoomBy, fitCity, centerOn }),
    [tx, ty, scale, size, zoomBy, fitCity, centerOn],
  );

  return { api, gesture, onLayout, zoomIn: () => zoomBy(1.25), zoomOut: () => zoomBy(1 / 1.25), fitCity };
}