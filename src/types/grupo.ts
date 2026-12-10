import type { GimnastaConFoto } from "./gimnasta";
export type Grupo = any;
export type GrupoInsert = any;
export type GrupoUpdate = any;

export type GrupoGimnasta = any;
export type GrupoGimnastaInsert = any;
export type GrupoGimnastaUpdate = any;

export interface GrupoGimnastaDetalle extends GrupoGimnasta {
  gimnasta: GimnastaConFoto;
}

export interface GrupoConGimnastas extends Grupo {
  gimnastas: GrupoGimnastaDetalle[];
}
