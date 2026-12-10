import type { ComponentProps, ReactNode } from "react";
import { LiquidSwitch } from "@/components/ui/LiquidSwitch";

type Props = ComponentProps<typeof LiquidSwitch> & {
  label: ReactNode;
  description?: ReactNode;
};

/** One labelled settings row; the underlying checkbox keeps native form semantics. */
export function SettingsSwitch({ label, description, className = "", ...props }: Props) {
  return (
    <label className={`settings-switch-row ${className}`}>
      <span className="settings-switch-copy">
        <span className="settings-switch-title">{label}</span>
        {description ? <span className="settings-switch-description">{description}</span> : null}
      </span>
      <LiquidSwitch aria-label={typeof label === "string" ? label : undefined} {...props} />
    </label>
  );
}
