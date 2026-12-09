"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { NavLink } from "@/components/nav-link";

export type NavItem = { href: string; label: string; count?: number };

function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">
      {n}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}

/**
 * Menú principal adaptable:
 * - Pantallas grandes (≥1280 px): todos los enlaces en una fila.
 * - Pantallas pequeñas: botón «Menú» que despliega los enlaces en cuadrícula.
 */
export function PanelNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  // Se cierra solo al cambiar de página (no hace falta un efecto).
  const open = openAt === pathname;
  const pendingTotal = items.reduce((s, i) => s + (i.count ?? 0), 0);
  const current = items.find((i) => (i.href === "/panel" ? pathname === "/panel" : pathname.startsWith(i.href)));

  return (
    <>
      <nav aria-label="Principal" className="hidden flex-1 items-center gap-0.5 xl:flex">
        {items.map((i) => (
          <NavLink key={i.href} href={i.href}>
            {i.label}
            <Count n={i.count} />
          </NavLink>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 justify-end xl:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpenAt(open ? null : pathname)}
          className="flex min-w-0 items-center gap-2 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100"
        >
          <span aria-hidden className="text-base leading-none">
            {open ? "✕" : "☰"}
          </span>
          <span className="max-w-24 truncate sm:max-w-none">{current?.label ?? "Menú"}</span>
          <Count n={pendingTotal} />
        </button>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Principal"
          className="order-last grid w-full grid-cols-2 gap-1 border-t border-zinc-100 pt-2 sm:grid-cols-3 md:grid-cols-5 xl:hidden"
        >
          {items.map((i) => (
            <NavLink key={i.href} href={i.href}>
              {i.label}
              <Count n={i.count} />
            </NavLink>
          ))}
        </nav>
      )}
    </>
  );
}
