"use client";

import { useTransition } from "react";

import { eliminarConjuntoAction } from "@/app/(app)/conjuntos/actions";
import { GlassButton } from "@/components/ui/glass-button";
import { AppIcon } from "@/components/ui/AppIcon";

export function BotonEliminarConjunto({
  id,
  nombre,
}: {
  id: string;
  nombre: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleEliminar() {
    if (!confirm(`¿Eliminar el conjunto "${nombre}"?`)) return;
    startTransition(async () => {
      const res = await eliminarConjuntoAction(id);
      if (res.error) alert(res.error);
    });
  }

  return (
    <GlassButton
      size="icon"
      className="table-icon-button"
      tone="danger"
      type="button"
      onClick={handleEliminar}
      disabled={pending}
      aria-label={`Eliminar conjunto ${nombre}`}
      title={`Eliminar ${nombre}`}
    >
      <AppIcon name="trash" className="h-[18px] w-[18px]" strokeWidth={1.5} />
    </GlassButton>
  );
}
