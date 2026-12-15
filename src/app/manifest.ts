import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Integra Logística",
    short_name: "Integra",
    description: "Gestão logística, ferramentas técnicas e aprendizagem em uma só plataforma.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6fa",
    theme_color: "#0b2545",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-192-mascara.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icones/icone-512-mascara.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
