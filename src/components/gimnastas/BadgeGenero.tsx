import type { Genero } from "@/types/gimnasta";

const etiquetas: Record<Genero, string> = { M: "Masculino", F: "Femenino" };
const estilos: Record<Genero, string> = {
  M: "bg-blue-50 text-blue-700 border-blue-200",
  F: "bg-pink-50 text-pink-700 border-pink-200",
};

export function BadgeGenero({ genero }: { genero: Genero }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${estilos[genero]}`}
    >
      {etiquetas[genero]}
    </span>
  );
}
