"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { FestivoRepository } from "@/repositories/FestivoRepository";

const esquemaFestivo = z.object({
  fecha: z.iso.date(),
  nombre: z.string().trim().min(1).max(80),
  activo: z.boolean(),
});

export async function guardarFestivoAction(datos: {
  fecha: string;
  nombre: string;
  activo: boolean;
}) {
  const validacion = esquemaFestivo.safeParse(datos);
  if (!validacion.success)
    return {
      ok: false as const,
      error: "Revisa la fecha y el nombre del festivo (máximo 80 caracteres).",
    };
  try {
    const { fecha, nombre, activo } = validacion.data;
    await FestivoRepository.guardar(fecha, nombre, activo);
    revalidatePath("/configuracion");
    revalidatePath("/asistencia");
    return { ok: true as const };
  } catch {
    return {
      ok: false as const,
      error:
        "No se pudo guardar el festivo. Comprueba tu sesión e inténtalo de nuevo.",
    };
  }
}
