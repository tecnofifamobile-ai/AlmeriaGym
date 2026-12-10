import { z } from "zod";

export const observacionSchema = z
  .object({
    operacion: z.enum(["crear", "corregir", "anular"]),
    gimnasta: z.uuid(),
    contenido: z.string().trim().max(5000),
    firma: z.string().trim().min(2, "Indica tu nombre de firma.").max(80),
    observacion: z.uuid().optional(),
    version: z.coerce.number().int().positive().optional(),
    motivo: z.string().trim().max(1000).optional(),
  })
  .superRefine((datos, ctx) => {
    if (datos.operacion !== "anular" && !datos.contenido)
      ctx.addIssue({
        code: "custom",
        message: "Escribe una observación.",
        path: ["contenido"],
      });
    if (datos.operacion === "anular" && !datos.motivo)
      ctx.addIssue({
        code: "custom",
        message: "Indica el motivo de anulación.",
        path: ["motivo"],
      });
    if (datos.operacion !== "crear" && (!datos.observacion || !datos.version))
      ctx.addIssue({
        code: "custom",
        message: "Falta la versión de la anotación. Vuelve a abrirla.",
        path: ["version"],
      });
    if (
      datos.operacion === "crear" &&
      (datos.observacion || datos.version || datos.motivo)
    )
      ctx.addIssue({
        code: "custom",
        message: "La nueva anotación contiene datos de otra operación.",
      });
    if (datos.operacion !== "anular" && datos.motivo)
      ctx.addIssue({
        code: "custom",
        message: "El motivo solo se admite al anular.",
      });
  });
