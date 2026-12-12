import Link from "next/link";
import { shiftMonth } from "@/lib/money";
import { formatMonth } from "@/i18n/format";
import { getT } from "@/i18n/server";

/** Navegación ← Mes → que conserva el resto de parámetros de la URL. */
export async function MonthNav({ month, href }: { month: string; href: (month: string) => string }) {
  const { t, locale } = await getT();
  return (
    <div className="flex items-center gap-1">
      <Link
        href={href(shiftMonth(month, -1))}
        aria-label={t.common.prevMonth}
        className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200"
      >
        ←
      </Link>
      <p className="min-w-40 text-center font-medium text-zinc-900">{formatMonth(month, locale)}</p>
      <Link
        href={href(shiftMonth(month, 1))}
        aria-label={t.common.nextMonth}
        className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200"
      >
        →
      </Link>
    </div>
  );
}
