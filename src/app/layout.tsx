import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Gestão de Entregas | Dashboard Operacional",
  description:
    "Painel operacional de entregas de contêineres com indicadores, rankings e análise de viagens a partir de planilhas Excel.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
