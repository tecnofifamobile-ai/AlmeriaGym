import Link from "next/link";
import type { Route } from "next";
import { AppIcon } from "@/components/ui/AppIcon";

export function BackLink({ href, label = "Volver" }: { href: string; label?: string }) {
  return (
    <Link href={href as Route} className="page-back">
      <AppIcon name="chevron-left" className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}
