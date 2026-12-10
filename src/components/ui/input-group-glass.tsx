import type { InputHTMLAttributes } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/AppIcon";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: AppIconName;
  variant?: "frost" | "tint" | "smoke" | "crystal" | "depth";
  containerClassName?: string;
};

/** Input Group Glass anatomy from ai2: glass shell, optional addon, native input.
 * Uses AcroStella tokens and existing icons, with a 44 px touch target. */
export function GlassInputGroup({
  label,
  icon,
  variant = "frost",
  containerClassName = "",
  className = "",
  ...props
}: Props) {
  return (
    <div
      className={`glass-input-group ${containerClassName}`}
      data-glass-variant={variant}
    >
      {icon ? (
        <AppIcon name={icon} className="glass-input-addon h-4 w-4" />
      ) : null}
      <input
        {...props}
        aria-label={props["aria-label"] ?? label}
        className={`glass-input ${className}`}
      />
    </div>
  );
}
