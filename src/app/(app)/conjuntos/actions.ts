"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";

import { ordenarMiembrosPorRol } from "@/lib/conjuntos/ordenarMiembros";
import { codigoModalidad } from "@/lib/conjuntos/referenciaConjunto";
import { ConjuntoRepository } from "@/repositories/ConjuntoRepository";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";
import { ReferenciaRepository } from "@/repositories/ReferenciaRepository";
import { validarConjunto, type GimnastaEnConjunto } from "@/lib/validacion";
import { anioEdadCompeticion } from "@/lib/temporada";
import type { RolAcro } from "@/lib/dominio";

export type GuardarConjuntoInput = {
  via: "base" | "absoluto";
  categoriaId: string;
  modalidadId: string;
  miembros: Array<{ gimnastaId: string; rol: RolAcro | null }>;
};

export type GuardarConjuntoResult = {
  ok: boolean;
  errores?: string[];
  error?: string;
};

export async function guardarConjuntoAction(
  input: GuardarConjuntoInput,
): Promise<GuardarConjuntoResult> {
  try {
    const temporada = await ReferenciaRepository.temporadaActiva();
    if (!temporada) {
      return { ok: false, error: "No hay una temporada activa configurada." };
    }

    const [categorias, modalidades] = await Promise.all([
      ReferenciaRepository.categorias(),
      ReferenciaRepository.modalidades(),
    ]);

    const categoria = categorias.find((c) => c.id === input.categoriaId);
    const modalidad = modalidades.find((m) => m.id === input.modalidadId);

    if (!categoria || !modalidad) {
      return { ok: false, error: "Categoría o modalidad no válidas." };
    }

    // No confiamos en los datos del cliente: recargamos los gimnastas de la BD.
    const gimnastasEnConjunto: GimnastaEnConjunto[] = [];
    for (const miembro of input.miembros) {
      const g = await GimnastaRepository.buscarPorId(miembro.gimnastaId);
      if (!g) {
        return { ok: false, error: "Uno de los gimnastas no existe." };
      }
      gimnastasEnConjunto.push({
        id: g.id,
        nombre: g.nombre,
        fecha_nacimiento: g.fecha_nacimiento,
        genero: g.genero,
        rol: miembro.rol,
      });
    }

    // Re-validación en servidor (fuente de verdad para la regla de guardado).
    const resultado = validarConjunto(
      gimnastasEnConjunto,
      categoria,
      modalidad,
      anioEdadCompeticion(temporada),
    );

    if (!resultado.valido) {
      return { ok: false, errores: resultado.errores };
    }

    const miembrosOrdenados = ordenarMiembrosPorRol(input.miembros);

    await ConjuntoRepository.crear({
      // El usuario no elige identificadores. Postgres asigna el número único.
      nombre: `${modalidad.nombre} · ${categoria.nombre}`,
      prefijo: codigoModalidad(modalidad, gimnastasEnConjunto.map(g => g.genero)),
      temporada_id: temporada.id,
      via: input.via,
      categoria_id: categoria.id,
      modalidad_id: modalidad.id,
      valido: true,
      errores_validacion: [],
      miembros: miembrosOrdenados.map((m, i) => ({
        gimnasta_id: m.gimnastaId,
        rol: m.rol,
        posicion: i + 1,
      })),
    });

    revalidatePath("/conjuntos");
    return { ok: true };
  } catch (error) {
    Sentry.captureException(error);
    return {
      ok: false,
      error: "Error al guardar el conjunto. Inténtalo de nuevo.",
    };
  }
}

export async function eliminarConjuntoAction(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await ConjuntoRepository.eliminar(id);
    revalidatePath("/conjuntos");
    return { ok: true };
  } catch (error) {
    Sentry.captureException(error);
    return { ok: false, error: "Error al eliminar el conjunto." };
  }
}
