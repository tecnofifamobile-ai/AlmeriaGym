import { GimnastaAvatar } from "./GimnastaAvatar";
import { EnlaceFichaAlumno } from "./EnlaceFichaAlumno";

interface Props {
  gimnastaId?: string;
  nombre: string;
  apellidos: string;
  urlFoto?: string | null;
  urlFotoFull?: string | null;
  size?: "sm" | "md" | "lg";
  formato?: "apellidos-nombre" | "nombre-apellidos";
  className?: string;
  textoClassName?: string;
}

export function GimnastaNombre({
  gimnastaId,
  nombre,
  apellidos,
  urlFoto,
  urlFotoFull,
  size = "sm",
  formato = "apellidos-nombre",
  className = "",
  textoClassName = "",
}: Props) {
  const texto =
    formato === "apellidos-nombre"
      ? `${apellidos}, ${nombre}`
      : `${nombre} ${apellidos}`;

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <GimnastaAvatar
        nombre={nombre}
        apellidos={apellidos}
        urlFoto={urlFoto}
        urlFotoFull={urlFotoFull}
        size={size}
      />
      {gimnastaId ? <EnlaceFichaAlumno id={gimnastaId} className={textoClassName}>{texto}</EnlaceFichaAlumno> : <span className={textoClassName}>{texto}</span>}
    </span>
  );
}
