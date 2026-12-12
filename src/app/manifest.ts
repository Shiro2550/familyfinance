import type { MetadataRoute } from "next";

// Manifiesto PWA: permite "instalar" FamilyFinance en la pantalla de inicio
// del celular (Android: «Instalar app»; iPhone: Compartir → «Agregar a inicio»).
// Se abre a pantalla completa, sin la barra del navegador. No funciona sin
// conexión: los datos siempre vienen del servidor.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/panel",
    name: "FamilyFinance",
    short_name: "FamilyFinance",
    description: "Contabilidad familiar: ingresos, gastos y reportes de la familia.",
    lang: "es",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // Pantalla de carga verde con el logo; la barra de estado, blanca como la cabecera.
    background_color: "#029964",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
