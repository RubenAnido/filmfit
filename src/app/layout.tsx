import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FilmFit",
  description: "Planes de cine a partir de tus huecos libres",
  // Mientras solo exista DEV, que los buscadores no la muestren. Revisar al publicar PRO.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
