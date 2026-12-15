import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { esquemaTema } from "@/lib/validacao/esquemas";
import { RegistrarServiceWorker } from "@/components/layout/registrar-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Integra Logística", template: "%s · Integra Logística" },
  description: "Plataforma integrada de gestão, ferramentas e aprendizagem em logística.",
  applicationName: "Integra Logística",
};

export const viewport: Viewport = {
  themeColor: "#0b2545",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const temaCookie = (await cookies()).get("tema")?.value;
  const tema = esquemaTema.safeParse(temaCookie).success ? temaCookie : "automatico";
  return (
    <html lang="pt-BR" data-tema={tema}>
      <body className="min-h-dvh">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
