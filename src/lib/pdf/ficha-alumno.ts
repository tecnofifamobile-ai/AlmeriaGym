import type {
  ExpedienteGimnastaDTO,
  FichaAlumnoExportable,
  ObservacionParaPdf,
} from "@/types/expediente";

/** No volcar el DTO completo: este contrato también protege las descargas básicas. */
export function seleccionarFichaPdf(
  dto: ExpedienteGimnastaDTO,
  emitido: string,
  internas = false,
  observaciones: ObservacionParaPdf[] = dto.observaciones,
): FichaAlumnoExportable {
  const a = dto.alumno;
  return {
    emitido,
    alumno: {
      nombre: a.nombre,
      apellidos: a.apellidos,
      fecha_nacimiento: a.fecha_nacimiento,
      genero: a.genero,
      rol_preferido: a.rol_preferido,
      activo: a.activo,
      en_prueba: a.en_prueba,
      matricula_realizada: a.matricula_realizada,
      telefono: a.telefono,
      telefono_secundario: a.telefono_secundario,
      fecha_inactivacion: a.fecha_inactivacion,
    },
    grupos: dto.grupos.map(
      ({ nombre, padre, sede, entrenador, estado, horarios }) => ({
        nombre,
        padre,
        sede,
        entrenador,
        estado,
        horarios: horarios.map(({ dia, inicio, fin }) => ({
          dia,
          inicio,
          fin,
        })),
      }),
    ),
    conjuntos: dto.conjuntos.map(
      ({ codigo, categoria, modalidad, via, temporada, rol, companeros }) => ({
        codigo,
        categoria,
        modalidad,
        via,
        temporada,
        rol,
        companeros: companeros.map((p) => p.nombre),
      }),
    ),
    notas: internas
      ? {
          generales: a.notas?.trim() || null,
          observaciones: observaciones
            .filter((o) => !o.anulada && !!o.contenido.trim())
            .map((o) => ({
              contenido: o.contenido,
              autor: o.autor_nombre,
              fecha: o.created_at,
              actualizada: o.version > 1 ? o.updated_at : null,
            })),
        }
      : null,
  };
}

export function nombreArchivoFicha(nombre: string, apellidos: string): string {
  const slug =
    `${nombre}-${apellidos}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "alumno";
  return `Ficha-${slug}.pdf`;
}
