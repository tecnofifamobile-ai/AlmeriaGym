"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  type PointerEvent,
  type MouseEvent,
  type KeyboardEvent,
  type FocusEvent,
} from "react";
import { glassRefractionMap } from "./glassRefraction";

type Geometry = { x: number; width: number };
const tabsOf = (control: HTMLElement) =>
  Array.from(control.querySelectorAll<HTMLButtonElement>("button[role=tab]"));
const geometryOf = (tab: HTMLElement): Geometry => ({
  x: tab.offsetLeft - 4,
  width: tab.offsetWidth + 8,
});

/** One frame clock moves both the surface and its refraction map. No React render per move. */
export function useLiquidLens(
  value: string,
  optionsKey: string,
  commit: (index: number) => void,
) {
  const controlRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);
  const displacementRef = useRef<SVGFEDisplacementMapElement>(null);
  const current = useRef<Geometry>({ x: 0, width: 0 });
  const optics = useRef({
    padding: 0,
    lensWidth: 1,
    controlWidth: 1,
    controlHeight: 48,
  });
  const pressure = useRef(0);
  const pressureTarget = useRef(0);
  const pressureFrame = useRef(0);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pressedAt = useRef(0);
  const releaseAfter = useRef(0);
  const previousValue = useRef(value);
  const manualCommit = useRef(false);
  const frame = useRef(0);
  const refresh = useRef<(() => void) | null>(null);
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    x: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const suppressClickUntil = useRef(0);

  const paint = useCallback((geometry: Geometry) => {
    current.current = geometry;
    const control = controlRef.current;
    if (!control) return;
    const p = pressure.current;
    const extraWidth = Math.min(12, geometry.width * 0.1) * p;
    const x = geometry.x - extraWidth / 2;
    const width = geometry.width + extraWidth;
    const { padding, lensWidth, controlWidth, controlHeight } = optics.current;
    control.style.setProperty("--glass-x", `${x}px`);
    control.style.setProperty("--glass-y", `${-4 * p}px`);
    control.style.setProperty("--glass-width", `${width}px`);
    control.style.setProperty("--glass-height", `${controlHeight + 8 * p}px`);
    control.style.setProperty("--glass-press", String(p));
    // The single text plane stays still. Only the local optical field moves.
    const ratio = width / lensWidth;
    // Keep the optical slope bounded while settling between unequal tab widths.
    displacementRef.current?.setAttribute(
      "scale",
      String(((6 + 4 * p) * Math.min(1, ratio)) / controlWidth),
    );
    mapRef.current?.setAttribute(
      "x",
      String((x - padding * ratio) / controlWidth),
    );
    mapRef.current?.setAttribute(
      "width",
      String(((2 * padding + lensWidth) * ratio) / controlWidth),
    );
    mapRef.current?.setAttribute("y", String((-4 * p) / controlHeight));
    mapRef.current?.setAttribute("height", String(1 + (8 * p) / controlHeight));
  }, []);

  const setPressed = useCallback(
    (active: boolean, immediate = false) => {
      const target = active ? 1 : 0;
      if (pressureTarget.current === target && !immediate) return;
      pressureTarget.current = target;
      clearTimeout(releaseTimer.current);
      if (active || immediate) cancelAnimationFrame(pressureFrame.current);
      if (active) pressedAt.current = performance.now();
      controlRef.current?.toggleAttribute("data-pressed", active);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        pressure.current = 0;
        paint(current.current);
        return;
      }
      const animate = () => {
        cancelAnimationFrame(pressureFrame.current);
        const from = pressure.current;
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(
            1,
            Math.max(0, (now - start) / (active ? 140 : 220)),
          );
          pressure.current = from + (target - from) * (1 - (1 - progress) ** 3);
          paint(current.current);
          if (progress < 1) pressureFrame.current = requestAnimationFrame(tick);
        };
        pressureFrame.current = requestAnimationFrame(tick);
      };
      // A quick tap still gets a visible pulse; the actual selection is immediate.
      const delay =
        active || immediate
          ? 0
          : Math.max(
              0,
              160 - (performance.now() - pressedAt.current),
              releaseAfter.current - performance.now(),
            );
      if (delay) releaseTimer.current = setTimeout(animate, delay);
      else animate();
    },
    [paint],
  );

  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(pressureFrame.current);
      clearTimeout(releaseTimer.current);
    },
    [],
  );

  const settle = useCallback(
    (target: Geometry) => {
      cancelAnimationFrame(frame.current);
      const from = current.current;
      if (
        (Math.abs(from.x - target.x) < 0.1 &&
          Math.abs(from.width - target.width) < 0.1) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        paint(target);
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / 340));
        const ease = 1 - (1 - progress) ** 3;
        paint({
          x: from.x + (target.x - from.x) * ease,
          width: from.width + (target.width - from.width) * ease,
        });
        if (progress < 1) frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [paint],
  );

  useLayoutEffect(() => {
    const control = controlRef.current;
    if (!control) return;
    if (
      previousValue.current !== value &&
      control.dataset.lensReady &&
      !manualCommit.current
    ) {
      // Click, keyboard and controlled updates share the same autonomous glide.
      // Keep refraction expanded until arrival, then release it gently.
      releaseAfter.current = performance.now() + 340;
      setPressed(true);
      setPressed(false);
    }
    previousValue.current = value;
    manualCommit.current = false;
    drag.current = null;
    delete control.dataset.dragging;
    const layout = () => {
      const tabs = tabsOf(control);
      const selected = tabs.find(
        (tab) => tab.getAttribute("aria-selected") === "true",
      );
      if (!selected || !control.clientWidth) return null;
      tabs.forEach((tab, index) => {
        const copy = control.querySelector<HTMLElement>(
          `[data-glass-copy="${index}"]`,
        );
        if (copy) {
          copy.style.left = `${tab.offsetLeft}px`;
          copy.style.top = `${tab.offsetTop}px`;
          copy.style.width = `${tab.offsetWidth}px`;
          copy.style.height = `${tab.offsetHeight}px`;
        }
      });
      const geometry = geometryOf(selected);
      const lensWidth = Math.min(1024, Math.max(1, Math.round(geometry.width)));
      const padding = Math.min(4096, Math.ceil(control.clientWidth * 2));
      optics.current = {
        padding,
        lensWidth,
        controlWidth: control.clientWidth,
        controlHeight: control.clientHeight,
      };
      const map = glassRefractionMap(lensWidth, control.clientHeight, padding);
      mapRef.current?.setAttribute("height", "1");
      if (map) mapRef.current?.setAttribute("href", map);
      const scroll = control.parentElement;
      control.toggleAttribute(
        "data-native-scroll",
        Boolean(scroll && scroll.scrollWidth > scroll.clientWidth + 1),
      );
      return geometry;
    };
    const measure = () => {
      if (drag.current) return;
      const geometry = layout();
      if (!geometry) return;
      if (control.dataset.lensReady) settle(geometry);
      else paint(geometry);
      control.dataset.lensReady = "true";
    };
    refresh.current = () => {
      const geometry = layout();
      if (geometry && !control.dataset.lensReady) {
        paint(geometry);
        control.dataset.lensReady = "true";
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(control);
    tabsOf(control).forEach((tab) => observer.observe(tab));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      refresh.current = null;
    };
  }, [value, optionsKey, paint, settle, setPressed]);

  const reset = (immediate = false) => {
    drag.current = null;
    setPressed(false, immediate);
    const control = controlRef.current;
    if (!control) return;
    delete control.dataset.dragging;
    const selected = tabsOf(control).find(
      (tab) => tab.getAttribute("aria-selected") === "true",
    );
    if (selected) settle(geometryOf(selected));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    refresh.current?.();
    const control = event.currentTarget;
    const tab = (event.target as Element).closest<HTMLButtonElement>(
      "button[role=tab]",
    );
    if (!tab || tab.disabled) return;
    const selected = tab.getAttribute("aria-selected") === "true";
    // Overflowing rails keep native horizontal scroll on unselected options.
    if (!selected && control.hasAttribute("data-native-scroll")) return;
    cancelAnimationFrame(frame.current);
    const origin = selected ? current.current : geometryOf(tab);
    // Do not teleport to an inactive tab on pointer-down. If this becomes a
    // drag, pointer-move follows the finger; a click glides after selection.
    releaseAfter.current = 0;
    manualCommit.current = false;
    setPressed(true);
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: origin.x,
      width: origin.width,
      moved: false,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.moved) {
      if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) {
        reset(true);
        return;
      }
      if (Math.abs(dx) < 5) return;
      gesture.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
    }
    event.preventDefault();
    paint({
      x: Math.max(
        0,
        Math.min(
          event.currentTarget.clientWidth - gesture.width,
          gesture.x + dx,
        ),
      ),
      width: gesture.width,
    });
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (!gesture.moved) {
      reset();
      return;
    }
    const control = event.currentTarget;
    const tabs = tabsOf(control);
    const centre = current.current.x + current.current.width / 2;
    const closest = tabs.reduce(
      (best, tab, index) =>
        Math.abs(tab.offsetLeft + tab.offsetWidth / 2 - centre) <
        Math.abs(tabs[best].offsetLeft + tabs[best].offsetWidth / 2 - centre)
          ? index
          : best,
      0,
    );
    suppressClickUntil.current = performance.now() + 350;
    reset();
    if (control.hasPointerCapture(event.pointerId))
      control.releasePointerCapture(event.pointerId);
    tabs[closest]?.focus({ preventScroll: true });
    if (tabs[closest]?.getAttribute("aria-selected") !== "true") {
      manualCommit.current = true;
      commit(closest);
    }
  };
  return {
    controlRef,
    mapRef,
    displacementRef,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: () => reset(true),
      onKeyDownCapture: (event: KeyboardEvent<HTMLDivElement>) => {
        if (
          [" ", "Enter", "ArrowLeft", "ArrowRight", "Home", "End"].includes(
            event.key,
          )
        ) {
          manualCommit.current = false;
          setPressed(true);
        }
      },
      onKeyUpCapture: () => setPressed(false),
      onBlurCapture: (event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) reset(true);
      },
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
        // Ignore the label's implicit touch-capture transfer to the rail.
        if (event.target === event.currentTarget) reset();
      },
      onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
        if (
          event.detail > 0 &&
          performance.now() < suppressClickUntil.current
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
  };
}
