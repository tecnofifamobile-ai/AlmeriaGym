import type { ButtonHTMLAttributes, Ref } from "react";

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "default" | "sm" | "lg" | "icon";
  tone?: "neutral" | "primary" | "danger";
  contentClassName?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Jahed's Glass Button: original rim, sheen and shadow, with native button semantics.
 * The registry CSS is loaded once, rather than inserting a style tag per button. */
export function GlassButton({
  children,
  className = "",
  contentClassName = "",
  size = "default",
  tone = "neutral",
  type = "button",
  ref,
  ...props
}: GlassButtonProps) {
  return (
    <span
      className={`glass-button-wrap ${className}`}
      data-tone={tone}
      data-size={size}
    >
      <button {...props} ref={ref} type={type} className="glass-button">
        <span className={`glass-button-text ${contentClassName}`}>
          {children}
        </span>
      </button>
      <span className="glass-button-shadow" aria-hidden="true" />
    </span>
  );
}

export default GlassButton;
