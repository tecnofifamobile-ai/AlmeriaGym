
import { GimnastaForm } from "@/components/gimnastas/GimnastaForm";
import { crearGimnastaAction } from "@/app/(app)/gimnastas/actions";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

export default function NuevoGimnastaPage() {
  return (
    <div className="app-form-width space-y-6">
      <PageHeader eyebrow="Gimnastas" title="Nuevo gimnasta" description="Completa los datos personales, deportivos y de contacto." icon="user" backHref="/gimnastas" />

      <div className="surface-card animate-panel-in p-5 sm:p-7">
        <GimnastaForm action={crearGimnastaAction} />
      </div>
    </div>
  );
}
