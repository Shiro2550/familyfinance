import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { HTML_LANG } from "@/i18n/config";
import { I18nProvider } from "@/i18n/client";
import { getMessages } from "@/i18n";
import { getLocale } from "@/i18n/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = getMessages(await getLocale());
  return {
    title: "FamilyFinance",
    description: t.common.description,
    // iPhone: al agregarla a inicio se abre como app, con este nombre bajo el ícono.
    appleWebApp: { capable: true, title: "FamilyFinance", statusBarStyle: "default" },
  };
}

// Color de la barra del navegador / de estado (blanco, como la cabecera).
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={HTML_LANG[locale]}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
