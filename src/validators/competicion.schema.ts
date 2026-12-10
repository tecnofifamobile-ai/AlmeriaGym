import { z } from "zod";

const fechaRegex = /^\d{4}-\d{2}-\d{2}$/;

export const competicionSchema = z
  .object({
    nombre: z
      .string()
      .min(1, "El nombre del evento es obligatorio.")
      .max(200, "Máximo 200 caracteres."),
    fecha_inicio: z.string().regex(fechaRegex, "Fecha de inicio inválida (YYYY-MM-DD)."),
    fecha_fin: z
      .string()
      .regex(fechaRegex, "Fecha de fin inválida (YYYY-MM-DD).")
      .nullable()
      .optional(),
    nivel: z.enum(["base", "absoluto", "mixto"], {
      message: "Selecciona el nivel de la competición.",
    }),
    es_pico_forma: z.boolean().optional().default(false),
    notas: z.string().max(500, "Máximo 500 caracteres.").nullable().optional(),
    organizador: z
      .string()
      .min(1, "El organizador es obligatorio.")
      .max(200, "Máximo 200 caracteres."),
    importancia: z.enum(["baja", "media", "alta"], {
      message: "Selecciona la importancia.",
    }),
  })
  .refine(
    (data) => !data.fecha_fin || data.fecha_fin >= data.fecha_inicio,
    { message: "La fecha de fin no puede ser anterior a la de inicio.", path: ["fecha_fin"] },
  );

export type CompeticionFormValues = z.infer<typeof competicionSchema>;
