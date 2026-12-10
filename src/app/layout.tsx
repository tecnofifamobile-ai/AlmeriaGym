import type { Metadata, Viewport } from "next";
import "./globals.css";

// Supabase esta alojado en eu-west-2. Ejecutar las funciones en Londres evita
// un salto intercontinental en cada lectura y escritura del servidor.
export const preferredRegion = "lhr1";

export const metadata: Metadata = {
  title: "AcroStella",
  description: "Planificador de temporada para gimnasia acrobática del CD Stella Maris.",
  icons: {
    icon: [
      {url:"/brand/favicon-v3-32.png",sizes:"32x32",type:"image/png"},
      {url:"/brand/favicon-v3-64.png",sizes:"64x64",type:"image/png"},
    ],
    apple: { url: "/pwa-apple-v3.png", sizes: "180x180", type: "image/png" },
  },
  appleWebApp: { capable: true, title: "AcroStella", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f2f3f7",
  viewportFit: "cover",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className="antialiased"
    >
      <body className="bg-background text-foreground">
        <div className="app-top-inset" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
