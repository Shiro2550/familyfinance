import { logout } from "@/app/actions/auth";
import { type NavItem, PanelNav } from "@/components/panel-nav";
import { getCurrentUser } from "@/lib/dal";
import { getPendingCounts } from "@/services/pending";

// Ancho de la app: ocupa toda la pantalla con márgenes cómodos, con un
// tope alto (1800 px) para que en monitores muy anchos no quede estirada.
const CONTAINER = "mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-8";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const user = await getCurrentUser();
  const m = user.membership;
  const activeMember = m?.status === "ACTIVE";
  const pending = activeMember && m ? await getPendingCounts(m.family.id, user.id, m.role) : null;

  const items: NavItem[] = [
    { href: "/panel", label: "Inicio" },
    { href: "/panel/movimientos", label: "Movimientos" },
    { href: "/panel/calendario", label: "Calendario" },
    { href: "/panel/reportes", label: "Reportes" },
    { href: "/panel/categorias", label: "Categorías" },
    { href: "/panel/solicitudes", label: "Solicitudes", count: pending?.deletions },
    { href: "/panel/privacidad", label: "Privacidad", count: pending?.permissions },
    { href: "/panel/familia", label: "Mi familia" },
    ...(m?.role === "PARENT" ? [{ href: "/panel/historial", label: "Historial" }] : []),
  ];

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className={`${CONTAINER} flex flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:gap-x-6`}>
          <p className="shrink-0 font-semibold text-zinc-900">
            Family<span className="text-emerald-600">Finance</span>
          </p>
          {activeMember ? <PanelNav items={items} /> : <div className="flex-1" />}
          <div className="flex shrink-0 items-center gap-3 text-sm">
            <span className="hidden max-w-40 truncate text-zinc-600 md:inline">{user.name}</span>
            <form action={logout}>
              <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100">Salir</button>
            </form>
          </div>
        </div>
      </header>
      <main className={`${CONTAINER} flex-1 py-6 lg:py-8`}>{children}</main>
    </div>
  );
}
