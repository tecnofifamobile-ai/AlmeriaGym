import { z } from "zod";

export const gimnastaSchema = z.object({
  nombre: z
    .string()
    .min(1, "El nombre es obligatorio.")
    .max(100, "Máximo 100 caracteres."),
  apellidos: z
    .string()
    .min(1, "Los apellidos son obligatorios.")
    .max(150, "Máximo 150 caracteres."),
  fecha_nacimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)."),
  genero: z.enum(["M", "F"], { message: "Selecciona un género." }),
  rol_preferido: z.enum(["portor", "medio", "agil"]).nullable().optional(),
  matricula_realizada: z.boolean().default(false),
  telefono: z
    .string()
    .max(20, "Máximo 20 caracteres.")
    .nullable()
    .optional(),
  telefono_secundario: z
    .string()
    .trim()
    .max(20, "Máximo 20 caracteres en el teléfono secundario.")
    .regex(/^\+?[\d ()-]+$/, "Introduce un único teléfono secundario válido.")
    .refine(value => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 15; }, "El teléfono secundario debe tener entre 7 y 15 dígitos.")
    .nullable()
    .optional(),
  dni_nie_pasaporte: z
    .string()
    .max(50, "Máximo 50 caracteres.")
    .nullable()
    .optional(),
  fecha_caducidad_documento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido.")
    .nullable()
    .optional()
    .or(z.literal("")),
  en_prueba: z.boolean().optional().default(false),
  max_dias_prueba: z.number().int().min(1).max(30).optional().default(2),
  activo: z.boolean().optional().default(true),
  notas: z.string().max(1000, "Máximo 1000 caracteres.").nullable().optional(),
});

export type GimnastaFormValues = z.infer<typeof gimnastaSchema>;
