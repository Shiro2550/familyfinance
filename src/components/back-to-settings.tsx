import Link from "next/link";
import { getT } from "@/i18n/server";

/** Enlace «← Ajustes» para las páginas que se abren desde Ajustes. */
export async function BackToSettings() {
  const { t } = await getT();
  return (
    <Link href="/panel/ajustes" className="mb-2 inline-block text-sm font-medium text-emerald-700 hover:underline">
      {t.settings.back}
    </Link>
  );
}
