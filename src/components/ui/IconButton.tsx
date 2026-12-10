import type { ButtonHTMLAttributes } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/AppIcon";
import styles from "./IconButton.module.css";
import { GlassButton } from "./glass-button";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: AppIconName;
  label: string;
}

export function IconButton({ icon, label, className = "", type = "button", ...props }: Props) {
  return (
    <GlassButton size="icon" type={type} title={label} aria-label={label} {...props} className={`${styles.button} ${className}`}>
      <AppIcon name={icon} className="h-5 w-5 shrink-0" />
    </GlassButton>
  );
}
