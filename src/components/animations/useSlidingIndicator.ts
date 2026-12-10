"use client";

import { useEffect, useRef } from "react";

/** Measures the selected item without a React render on resize or scroll. */
export function useSlidingIndicator(value: string, selector: string, containerSelector: string) {
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const placedRef = useRef(false);

  useEffect(() => {
    const indicator = indicatorRef.current;
    const container = indicator?.closest<HTMLElement>(containerSelector);
    if (!indicator || !container) return;
    let frame = 0;
    const position = () => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target) { indicator.style.opacity = "0"; return; }
      const box = target.getBoundingClientRect();
      const parent = container.getBoundingClientRect();
      if (!placedRef.current) indicator.style.transition = "none";
      indicator.style.width = `${box.width}px`;
      indicator.style.height = `${box.height}px`;
      indicator.style.transform = `translate(${box.left - parent.left - container.clientLeft + container.scrollLeft}px, ${box.top - parent.top - container.clientTop + container.scrollTop}px)`;
      indicator.style.opacity = "1";
      placedRef.current = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { indicator.style.transition = ""; });
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(container);
    for (const child of container.children) if (child !== indicator) observer.observe(child);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value, selector, containerSelector]);

  return indicatorRef;
}
