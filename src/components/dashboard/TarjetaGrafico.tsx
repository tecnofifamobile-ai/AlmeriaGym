import {
  GraficoDonut,
  LeyendaDonut,
  type SegmentoDonut,
} from "@/components/dashboard/GraficoDonut";

interface Props {
  titulo: string;
  segmentos: SegmentoDonut[];
  etiquetaCentro?: string;
  subetiquetaCentro?: string;
  tamanoDonut?: number;
}

export function TarjetaGrafico({
  titulo,
  segmentos,
  etiquetaCentro,
  subetiquetaCentro,
  tamanoDonut = 220,
}: Props) {
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden surface-card p-5 sm:p-6">
      <h3 className="card-title">{titulo}</h3>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-6 py-5 sm:gap-8 sm:py-6">
        <GraficoDonut
          segmentos={segmentos}
          tamano={tamanoDonut}
          etiquetaCentro={etiquetaCentro}
          subetiquetaCentro={subetiquetaCentro}
        />
        <LeyendaDonut
          segmentos={segmentos}
          horizontal={segmentos.length <= 2}
        />
      </div>
    </div>
  );
}
