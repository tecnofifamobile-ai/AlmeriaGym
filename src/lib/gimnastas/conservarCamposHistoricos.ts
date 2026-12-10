import type { Gimnasta } from "@/types/gimnasta";

/** Un campo retirado de la interfaz no equivale a una orden de borrarlo. */
export function conservarCamposHistoricos(form: FormData, actual: Gimnasta) {
  return {
    ...(!form.has("telefono_secundario") ? { telefono_secundario: actual.telefono_secundario } : {}),
    ...(!form.has("dni_nie_pasaporte") ? { dni_nie_pasaporte: actual.dni_nie_pasaporte } : {}),
    ...(!form.has("fecha_caducidad_documento") ? { fecha_caducidad_documento: actual.fecha_caducidad_documento } : {}),
  };
}
