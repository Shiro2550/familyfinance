"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, createContext, use, useEffect, useState } from "react";
import { useT } from "@/i18n/client";

// Menú principal:
// - Pantallas medianas y grandes: enlaces en la cabecera + engranaje de Ajustes.
// - Celular: barra fija abajo con iconos (Inicio, Movimientos, Calendario,
//   Reportes, Ajustes), como una app.
// Categorías, Solicitudes, Privacidad, Mi familia e Historial están dentro de
// Ajustes; el engranaje muestra cuántas cosas hay pendientes.

type Item = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  match: string[];
};

/** Páginas que se abren desde Ajustes (el engranaje se marca como activo). */
const SETTINGS_PATHS = [
  "/panel/ajustes",
  "/panel/categorias",
  "/panel/solicitudes",
  "/panel/privacidad",
  "/panel/familia",
  "/panel/historial",
];

function isActive(pathname: string, item: Item) {
  return item.match.some((p) =>
    p === "/panel" ? pathname === "/panel" : pathname.startsWith(p),
  );
}

const PendingContext = createContext(0);

/**
 * Número de solicitudes por decidir (engranaje de Ajustes). El layout lo
 * calcula al entrar, pero no se vuelve a renderizar al navegar, así que aquí
 * se pide de nuevo a /api/pending al cambiar de página, cada minuto y al
 * volver a la pestaña. Así aparece aunque la solicitud la haga otra persona.
 */
export function PendingProvider({
  initial,
  enabled,
  children,
}: {
  initial: number;
  enabled: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [count, setCount] = useState(initial);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/pending", { cache: "no-store" });
        if (res.ok && alive)
          setCount(((await res.json()) as { total: number }).total);
      } catch {
        // Sin conexión: se queda el último número conocido.
      }
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled, pathname]);

  return <PendingContext value={count}>{children}</PendingContext>;
}

/**
 * place "top": enlaces de la cabecera (≥ 768 px).
 * place "bottom": barra inferior del celular. Va fuera de la cabecera: el
 * backdrop-blur de la cabecera haría que "fixed" se colocara dentro de ella.
 */
export function PanelNav({
  member,
  place,
}: {
  member: boolean;
  place: "top" | "bottom";
}) {
  const pathname = usePathname();
  const pending = use(PendingContext);
  const t = useT();
  const main: Item[] = member
    ? [
        { href: "/panel", label: t.nav.home, icon: "home", match: ["/panel"] },
        {
          href: "/panel/movimientos",
          label: t.nav.movements,
          icon: "list",
          match: ["/panel/movimientos"],
        },
        {
          href: "/panel/calendario",
          label: t.nav.calendar,
          icon: "calendar",
          match: ["/panel/calendario"],
        },
        {
          href: "/panel/reportes",
          label: t.nav.reports,
          icon: "chart",
          match: ["/panel/reportes"],
        },
      ]
    : [{ href: "/panel", label: t.nav.home, icon: "home", match: ["/panel"] }];
  const gear: Item = {
    href: "/panel/ajustes",
    label: t.nav.settings,
    icon: "cog",
    match: SETTINGS_PATHS,
  };

  if (place === "top") {
    return (
      <nav
        aria-label={t.nav.main}
        className="hidden flex-1 items-center gap-0.5 md:flex"
      >
        {main.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            aria-current={isActive(pathname, i) ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              isActive(pathname, i)
                ? "bg-emerald-50 text-emerald-800"
                : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {i.label}
          </Link>
        ))}
        <Link
          href={gear.href}
          aria-current={isActive(pathname, gear) ? "page" : undefined}
          title={gear.label}
          className={`ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
            isActive(pathname, gear)
              ? "bg-emerald-50 text-emerald-800"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <Icon name="cog" className="size-5" />
          <span className="hidden lg:inline">{gear.label}</span>
          <Count n={pending} label={t.common.pending} />
        </Link>
      </nav>
    );
  }

  return (
    <nav
      aria-label={t.nav.main}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="flex">
        {[...main, gear].map((i) => {
          const active = isActive(pathname, i);
          return (
            <li key={i.href} className="min-w-0 flex-1">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 px-1 pb-1.5 pt-2 text-[11px] font-medium leading-tight ${
                  active ? "text-emerald-700" : "text-zinc-500"
                }`}
              >
                <Icon name={i.icon} className="size-6" />
                <span className="max-w-full truncate">{i.label}</span>
                {i.icon === "cog" && pending > 0 && (
                  <span className="absolute left-1/2 top-1 ml-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white">
                    {pending}
                    <span className="sr-only"> {t.common.pending}</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  if (!n) return null;
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">
      {n}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

// Iconos de contorno (Heroicons, licencia MIT).
const ICONS = {
  home: "m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25",
  list: "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
  calendar:
    "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5",
  chart:
    "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z",
  cog: "M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
};

function Icon({
  name,
  className,
}: {
  name: keyof typeof ICONS;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}
