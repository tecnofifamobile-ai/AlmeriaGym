"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { ControlModificacionesRepository as Controles } from "@/repositories/ControlModificacionesRepository";
import {
  compararControles,
  referenciaPagoValida,
} from "@/lib/modificaciones/control";
import { fechaLocalClub } from "@/lib/grupos/cambiosHorario";
import type { VistaControlModificaciones } from "@/types/controlModificaciones";

const entrada = z.object({
  grupo: z.uuid(),
  base: z.uuid().nullable(),
  fecha: z.iso.date(),
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});
async function autenticar() {
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user || user.is_anonymous)
    throw new Error("Inicia sesión con una cuenta del club.");
}
function errorUsuario(error: unknown, operacion = "guardar") {
  const mensaje =
    error instanceof Error
      ? error.message
      : ((error as { message?: string })?.message ?? "");
  if (
    /^(La referencia ha cambiado|Los antecedentes han cambiado|Ya hay un control posterior aplicado|Inicia sesión|No hay modificaciones|No existe la referencia)/.test(
      mensaje,
    )
  )
    return mensaje;
  Sentry.captureException(error, {
    tags: { modulo: "control_modificaciones" },
  });
  return `No se pudo ${operacion} el control. Inténtalo de nuevo.`;
}

/** Lee solo al abrir la exportación; no prepara ni aplica ningún control. */
export async function consultarControl(datos: {
  grupo: string;
  fecha: string;
  mes: string;
}): Promise<{ datos: VistaControlModificaciones } | { error: string }> {
  const validacion = entrada.omit({ base: true }).safeParse(datos);
  if (!validacion.success)
    return { error: "Revisa el mes y la fecha de corte." };
  const { grupo, fecha, mes } = validacion.data;
  if (
    fecha > fechaLocalClub() ||
    fecha < "2026-09-16" ||
    mes < "2026-09" ||
    mes > "2027-06"
  )
    return {
      error: "Elige una fecha ya transcurrida y un mes de esta temporada.",
    };
  try {
    await autenticar();
    const [base, controles] = await Promise.all([
      Controles.ultimaReferencia(grupo),
      Controles.listar(grupo),
    ]);
    const { instantanea: calculada, categorias } = await Controles.contexto(
      grupo,
      fecha,
      mes,
      false,
      base?.tipo === "base",
    );
    if (!calculada || !categorias.some((c) => c.id === grupo))
      return { error: "Selecciona una categoría válida." };
    const instantanea = base
      ? await Controles.incorporarAntecedentes(base, calculada)
      : calculada;
    if (base && fecha < base.datos.fecha)
      return {
        error: `La fecha debe ser igual o posterior al ${base.datos.fecha}.`,
      };
    const inicial = base
      ? null
      : (await Controles.contexto(grupo, "2026-09-16", "2026-10", true))
          .instantanea;
    return {
      datos: {
        base: base
          ? {
              id: base.id,
              referencia: base.referencia,
              fecha: base.datos.fecha,
            }
          : null,
        cambios: base
          ? compararControles(base.datos, instantanea).map((c) => ({
              id: c.id,
              nombre: c.nombre,
              tipo: c.tipo,
              anterior: c.anterior ? { ...c.anterior, telefono: "" } : null,
              actual: c.actual ? { ...c.actual, telefono: "" } : null,
            }))
          : [],
        avisos: [
          ...new Set([...instantanea.avisos, ...(inicial?.avisos ?? [])]),
        ],
        inicial:
          inicial?.filas
            .filter((f) => f.activo)
            .map(({ id, nombre, grupos, minutos, precio, prueba }) => ({
              id,
              nombre,
              grupos,
              minutos,
              precio,
              prueba,
            })) ?? null,
        guardados: controles
          .filter((c) => c.base_id)
          .map((c) => ({
            id: c.id,
            referencia: c.referencia,
            fecha: c.datos.fecha,
            estado: c.estado,
            descargable:
              c.estado === "aplicado" ||
              (c.datos.revisionTarifas === 1 &&
                c.datos.revisionBajas === 1 &&
                referenciaPagoValida(c.datos, c.base_id ?? undefined)),
            aplicable:
              c.estado === "borrador" &&
              c.datos.revisionTarifas === 1 &&
              c.datos.revisionBajas === 1 &&
              referenciaPagoValida(c.datos, c.base_id ?? undefined) &&
              c.base_id === base?.id,
          })),
      },
    };
  } catch (error) {
    return { error: errorUsuario(error, "cargar") };
  }
}
export async function prepararControl(datos: z.infer<typeof entrada>) {
  const validacion = entrada.safeParse(datos);
  if (!validacion.success)
    return { error: "Revisa el grupo, la fecha y el mes." };
  try {
    await autenticar();
    const { grupo, base, fecha, mes } = validacion.data;
    if (
      fecha > fechaLocalClub() ||
      fecha < "2026-09-16" ||
      mes < "2026-09" ||
      mes > "2027-06"
    )
      return {
        error:
          "Selecciona una fecha de la temporada ya transcurrida y un mes entre septiembre y junio.",
      };
    if (!base && (fecha !== "2026-09-16" || mes !== "2026-10"))
      return {
        error:
          "La referencia inicial corresponde al combinado septiembre/octubre de 2026.",
      };
    const anterior = base ? await Controles.obtener(base) : null;
    if (
      base &&
      (!anterior ||
        anterior.grupo_id !== grupo ||
        anterior.estado !== "aplicado")
    )
      throw new Error("No existe la referencia aplicada de este grupo.");
    if (anterior && fecha < anterior.datos.fecha)
      return {
        error:
          "La fecha de corte debe ser igual o posterior a la referencia aplicada.",
      };
    const { instantanea: calculada, categorias } = await Controles.contexto(
      grupo,
      fecha,
      mes,
      !base,
      anterior?.tipo === "base",
    );
    if (!calculada || !categorias.some((g) => g.id === grupo))
      return { error: "Selecciona una categoría válida." };
    const instantanea = anterior
      ? await Controles.incorporarAntecedentes(anterior, calculada)
      : calculada;
    if (anterior && !compararControles(anterior.datos, instantanea).length)
      throw new Error(
        "No hay modificaciones desde el último control aplicado.",
      );
    const id = await Controles.guardar(
      grupo,
      base,
      base
        ? `Modificaciones ${mes} · ${fecha}`
        : "Combinado septiembre/octubre 2026 (base reconstruida)",
      instantanea,
    );
    revalidatePath("/grupos/[id]/modificaciones", "page");
    return { id };
  } catch (error) {
    return { error: errorUsuario(error) };
  }
}
export async function confirmarControl(id: string) {
  if (!z.uuid().safeParse(id).success)
    return { error: "El control no es válido." };
  try {
    await autenticar();
    const control = await Controles.obtener(id);
    if (
      control?.estado === "borrador" &&
      (control.datos.revisionTarifas !== 1 ||
        control.datos.revisionBajas !== 1 ||
        !referenciaPagoValida(control.datos, control.base_id ?? undefined))
    )
      return {
        error:
          "Prepara un control nuevo con los importes del pago anterior antes de confirmarlo.",
      };
    await Controles.confirmar(id);
    revalidatePath("/grupos/[id]/modificaciones", "page");
    return { ok: true };
  } catch (error) {
    return { error: errorUsuario(error) };
  }
}
