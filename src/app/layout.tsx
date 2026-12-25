import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FilmFit",
  description: "Planes de cine a partir de tus huecos libres",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
