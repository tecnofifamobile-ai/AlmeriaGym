
import { FormadorConjunto } from "@/components/conjuntos/FormadorConjunto";
import { anioEdadCompeticion } from "@/lib/temporada";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

export default async function NuevoConjuntoPage() {
  const temporada = await ReferenciaRepository.temporadaActiva();

  if (!temporada) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        No hay una temporada activa configurada. Revisa la tabla{" "}
        <code>temporadas</code> en Supabase.
      </div>
    );
  }

  const [gimnastas, categorias, modalidades, asignados] = await Promise.all([
    GimnastaRepository.listar({ activo: true }),
    ReferenciaRepository.categorias(),
    ReferenciaRepository.modalidades(),
    ConjuntoRepository.gimnastasAsignados(temporada.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Composición deportiva" title="Nuevo conjunto" description={`Edad deportiva de referencia: ${anioEdadCompeticion(temporada)}`} icon="layers" backHref="/conjuntos" />

      <FormadorConjunto
        gimnastas={gimnastas.map((g) => ({
          id: g.id,
          nombre: g.nombre,
          apellidos: g.apellidos,
          fecha_nacimiento: g.fecha_nacimiento,
          genero: g.genero,
          rol_preferido: g.rol_preferido,
          urlFoto: g.urlFoto,
          urlFotoFull: g.urlFotoFull,
        }))}
        categorias={categorias}
        modalidades={modalidades}
        anioCompeticion={anioEdadCompeticion(temporada)}
        gimnastasAsignados={asignados}
      />
    </div>
  );
}
