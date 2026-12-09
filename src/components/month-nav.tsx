import Link from "next/link";
import { formatMonth, shiftMonth } from "@/lib/money";

/** Navegación ← Mes → que conserva el resto de parámetros de la URL. */
export function MonthNav({ month, href }: { month: string; href: (month: string) => string }) {
  return (
    <div className="flex items-center gap-1">
      <Link
        href={href(shiftMonth(month, -1))}
        aria-label="Mes anterior"
        className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200"
      >
        ←
      </Link>
      <p className="min-w-40 text-center font-medium text-zinc-900">{formatMonth(month)}</p>
      <Link
        href={href(shiftMonth(month, 1))}
        aria-label="Mes siguiente"
        className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200"
      >
        →
      </Link>
    </div>
  );
}
