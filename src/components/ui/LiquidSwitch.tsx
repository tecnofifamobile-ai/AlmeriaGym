"use client";

import { useRef, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role">;

/** Native checkbox semantics preserve form values, labels and validation. */
export function LiquidSwitch({ className = "", ...props }: Props) {
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    initial: boolean;
    offset: number;
    moved: boolean;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const reset = (input: HTMLInputElement) => {
    drag.current = null;
    const wrapper = input.parentElement;
    if (!wrapper) return;
    delete wrapper.dataset.dragging;
    wrapper.style.removeProperty("--switch-x");
  };
  return (
    <span className={`liquid-switch ${className}`}>
      <input
        {...props}
        type="checkbox"
        role="switch"
        className="liquid-switch-input"
        onPointerDown={(event) => {
          props.onPointerDown?.(event);
          if (
            event.defaultPrevented ||
            props.disabled ||
            props.readOnly ||
            !event.isPrimary ||
            event.button !== 0
          )
            return;
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            initial: event.currentTarget.checked,
            offset: event.currentTarget.checked ? 22 : 0,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          props.onPointerMove?.(event);
          const current = drag.current;
          if (
            event.defaultPrevented ||
            !current ||
            current.id !== event.pointerId
          )
            return;
          const dx = event.clientX - current.x;
          const dy = event.clientY - current.y;
          if (!current.moved) {
            if (Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)) {
              reset(event.currentTarget);
              return;
            }
            if (Math.abs(dx) < 5) return;
            current.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          event.preventDefault();
          current.offset = Math.max(
            0,
            Math.min(22, (current.initial ? 22 : 0) + dx),
          );
          const wrapper = event.currentTarget.parentElement;
          if (wrapper) {
            wrapper.dataset.dragging = "true";
            wrapper.style.setProperty("--switch-x", `${current.offset}px`);
          }
        }}
        onPointerUp={(event) => {
          props.onPointerUp?.(event);
          const current = drag.current;
          if (!current || current.id !== event.pointerId) return;
          const input = event.currentTarget;
          const moved = current.moved;
          const checked = current.offset >= 11;
          reset(input);
          if (input.hasPointerCapture(event.pointerId))
            input.releasePointerCapture(event.pointerId);
          if (moved && !event.defaultPrevented) {
            suppressClickUntil.current = performance.now() + 350;
            // Use native activation so React, labels, forms and controlled values agree.
            if (checked !== input.checked) input.click();
          }
        }}
        onPointerCancel={(event) => {
          props.onPointerCancel?.(event);
          reset(event.currentTarget);
        }}
        onLostPointerCapture={(event) => {
          props.onLostPointerCapture?.(event);
          reset(event.currentTarget);
        }}
        onClickCapture={(event) => {
          if (
            event.detail > 0 &&
            performance.now() < suppressClickUntil.current
          ) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          props.onClickCapture?.(event);
        }}
      />
      <span
        aria-hidden="true"
        className="liquid-switch-track liquid-glass-control"
      >
        <span className="liquid-switch-thumb" />
      </span>
    </span>
  );
}
