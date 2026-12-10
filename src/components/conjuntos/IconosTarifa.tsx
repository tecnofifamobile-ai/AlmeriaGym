interface IconoProps {
  size?: number;
  className?: string;
  /** En botones de lista: iguala el peso visual del icono con el PDF. */
  igualarPdf?: boolean;
}

function IconoTarifa({
  src,
  size,
  escala,
  className = "",
}: {
  src: string;
  size: number;
  escala: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        className="max-h-full max-w-full object-contain"
        style={escala !== 1 ? { transform: `scale(${escala})` } : undefined}
      />
    </span>
  );
}

export function IconoExcel({ size = 20, className = "", igualarPdf = false }: IconoProps) {
  return (
    <IconoTarifa
      src="/icons/icono-excel.png"
      size={size}
      escala={igualarPdf ? 1.28 : 1}
      className={className}
    />
  );
}

export function IconoPdf({ size = 20, className = "" }: IconoProps) {
  return (
    <IconoTarifa
      src="/icons/icono-pdf.png"
      size={size}
      escala={1}
      className={className}
    />
  );
}
