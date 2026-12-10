import type { RolAcro } from "@/types/gimnasta";

const etiquetas: Record<RolAcro, string> = {
  portor: "Portor",
  medio: "Medio",
  agil: "Ágil",
};

const estilos: Record<RolAcro, string> = {
  portor: "bg-amber-50 text-amber-700 border-amber-200",
  medio: "bg-violet-50 text-violet-700 border-violet-200",
  agil: "bg-cyan-50 text-cyan-800 border-cyan-200",
};

export function BadgeRol({ rol }: { rol: RolAcro }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${estilos[rol]}`}
    >
      {etiquetas[rol]}
    </span>
  );
}
