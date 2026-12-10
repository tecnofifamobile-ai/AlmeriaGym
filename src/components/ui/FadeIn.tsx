"use client";

interface Props {
  children: React.ReactNode;
  className?: string;
  /** Cambia al alternar vistas para relanzar la animación. */
  animationKey?: string | number;
}

export function FadeIn({ children, className = "", animationKey }: Props) {
  return (
    <div key={animationKey} className={`animate-panel-in ${className}`}>
      {children}
    </div>
  );
}
