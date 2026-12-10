import type { AppIconName } from "@/components/ui/AppIcon";
import { AppIcon } from "@/components/ui/AppIcon";
import { BackLink } from "@/components/ui/BackLink";

interface Props {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  icon?: AppIconName;
  actions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}

export function PageHeader({ eyebrow, title, description, icon, actions, backHref, backLabel }: Props) {
  return (
    <header>
      {backHref ? <BackLink href={backHref} label={backLabel} /> : null}
      <div className="page-heading">
        <div className="min-w-0">
          {eyebrow ? (
            <div className="page-eyebrow">
              {icon ? <AppIcon name={icon} className="h-4 w-4" strokeWidth={2.25} /> : null}
              <span>{eyebrow}</span>
            </div>
          ) : null}
          <h1 className="page-title">{title}</h1>
          {description ? <div className="page-description">{description}</div> : null}
        </div>
        {actions ? <div className="page-actions">{actions}</div> : null}
      </div>
    </header>
  );
}
