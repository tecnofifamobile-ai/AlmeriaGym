import type {
  InstantaneaControl,
  ModificacionControl,
  SituacionControl,
} from "@/lib/modificaciones/control";

export type ControlModificaciones = {
  id: string;
  grupo_id: string;
  base_id: string | null;
  tipo: "base" | "modificaciones";
  estado: "borrador" | "aplicado";
  referencia: string;
  datos: InstantaneaControl;
  created_at: string;
  aplicado_at: string | null;
};

export type VistaControlModificaciones = {
  base: { id: string; referencia: string; fecha: string } | null;
  cambios: Omit<ModificacionControl, "telefono">[];
  avisos: string[];
  inicial:
    | Pick<
        SituacionControl,
        "id" | "nombre" | "grupos" | "minutos" | "precio" | "prueba"
      >[]
    | null;
  guardados: {
    id: string;
    referencia: string;
    fecha: string;
    estado: "borrador" | "aplicado";
    descargable: boolean;
    aplicable: boolean;
  }[];
};
