interface Props {
  size?: "sm" | "md" | "lg" | "header";
  className?: string;
}

const TAMANOS = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-20 w-20",
  header: "h-14 w-14",
} as const;

export function LogoClub({ size = "sm", className = "" }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/acrostella-mark-192.png"
      alt="AcroStella · CD Stella Maris"
      className={`${TAMANOS[size]} shrink-0 object-contain ${className}`}
    />
  );
}
