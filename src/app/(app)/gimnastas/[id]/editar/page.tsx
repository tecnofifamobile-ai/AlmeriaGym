import { notFound } from "next/navigation";
import { z } from "zod";
import type { Route } from "next";
import { origenExpediente } from "@/lib/expediente";

import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { GimnastaNombre } from "@/components/gimnastas/GimnastaNombre";
import { GimnastaForm } from "@/components/gimnastas/GimnastaForm";
import { actualizarGimnastaAction } from "@/app/(app)/gimnastas/actions";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ origen?: string }>;
}

export default async function EditarGimnastaPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const ficha =
    `/gimnastas/${id}?origen=${encodeURIComponent(origenExpediente(query.origen))}` as Route;
  const gimnasta = await GimnastaRepository.buscarPorId(id);

  if (!gimnasta) notFound();
  // Los documentos históricos se conservan en servidor; no forman parte del formulario.
  const editable = { ...gimnasta, dni_nie_pasaporte: null, fecha_caducidad_documento: null };

  const actionConId = actualizarGimnastaAction.bind(null, id);

  return (
    <div className="app-form-width space-y-6">
      <PageHeader
        eyebrow="Ficha de gimnasta"
        title="Editar gimnasta"
        description={
          <span className="inline-flex items-center">
            <GimnastaNombre
              nombre={gimnasta.nombre}
              apellidos={gimnasta.apellidos}
              urlFoto={gimnasta.urlFoto}
              urlFotoFull={gimnasta.urlFotoFull}
              size="sm"
              formato="nombre-apellidos"
              textoClassName="text-base font-medium text-slate-700"
            />
          </span>
        }
        icon="user"
        backHref={ficha}
        backLabel="Volver a la ficha"
      />

      <div className="surface-card p-5 sm:p-7">
        <GimnastaForm
          action={actionConId}
          gimnasta={editable}
          successHref={ficha}
          cancelHref={ficha}
        />
      </div>
    </div>
  );
}
