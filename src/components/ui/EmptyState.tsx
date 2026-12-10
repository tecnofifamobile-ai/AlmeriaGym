import type { AppIconName } from "@/components/ui/AppIcon";
import { AppIcon } from "@/components/ui/AppIcon";

interface Props {
  icon?: AppIconName;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon = "sparkles", title, description, action }: Props) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon"><AppIcon name={icon} className="h-6 w-6" /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
