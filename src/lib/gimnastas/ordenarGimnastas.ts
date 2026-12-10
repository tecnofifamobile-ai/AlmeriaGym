import { compararNumero, compararTexto, type DireccionOrden } from "@/lib/ordenacion";
import { calcularEdad } from "@/lib/validacion";
import type { GimnastaResumen, RolAcro } from "@/types/gimnasta";

export type CampoOrdenGimnasta = "nombre" | "edad" | "genero" | "rol" | "estado" | "matricula";

const ORDEN_ROL: Record<RolAcro, number> = {
  agil: 1,
  medio: 2,
  portor: 3,
};

export function ordenarGimnastas(
  gimnastas: GimnastaResumen[],
  campo: CampoOrdenGimnasta,
  dir: DireccionOrden,
  anioCompeticion: number,
): GimnastaResumen[] {
  const copia = [...gimnastas];

  copia.sort((a, b) => {
    switch (campo) {
      case "nombre": {
        const ta = `${a.apellidos} ${a.nombre}`;
        const tb = `${b.apellidos} ${b.nombre}`;
        return compararTexto(ta, tb, dir);
      }
      case "edad":
        return compararNumero(
          calcularEdad(a.fecha_nacimiento, anioCompeticion),
          calcularEdad(b.fecha_nacimiento, anioCompeticion),
          dir,
        );
      case "genero":
        return compararTexto(a.genero, b.genero, dir);
      case "rol": {
        const ra = a.rol_preferido ? ORDEN_ROL[a.rol_preferido] : 99;
        const rb = b.rol_preferido ? ORDEN_ROL[b.rol_preferido] : 99;
        return compararNumero(ra, rb, dir);
      }
      case "estado":
        return compararNumero(a.activo ? 1 : 0, b.activo ? 1 : 0, dir);
      case "matricula":
        return compararNumero(a.matricula_realizada ? 1 : 0, b.matricula_realizada ? 1 : 0, dir);
      default:
        return 0;
    }
  });

  return copia;
}

export function parseCampoOrdenGimnasta(valor?: string | null): CampoOrdenGimnasta {
  const campos: CampoOrdenGimnasta[] = ["nombre", "edad", "genero", "rol", "estado", "matricula"];
  return campos.includes(valor as CampoOrdenGimnasta)
    ? (valor as CampoOrdenGimnasta)
    : "nombre";
}
