import { logout } from "@/app/actions/auth";
import { NavLink } from "@/components/nav-link";
import { getCurrentUser } from "@/lib/dal";
import { getPendingCounts } from "@/services/pending";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const user = await getCurrentUser();
  const activeMember = user.membership?.status === "ACTIVE";
  const pending = activeMember && user.membership ? await getPendingCounts(user.membership.family.id, user.id, user.membership.role) : null;

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <p className="font-semibold text-zinc-900">
              Family<span className="text-emerald-600">Finance</span>
            </p>
            {activeMember && (
              <nav className="flex flex-wrap gap-1" aria-label="Principal">
                <NavLink href="/panel">Inicio</NavLink>
                <NavLink href="/panel/movimientos">Movimientos</NavLink>
                <NavLink href="/panel/calendario">Calendario</NavLink>
                <NavLink href="/panel/reportes">Reportes</NavLink>
                <NavLink href="/panel/categorias">Categorías</NavLink>
                <NavLink href="/panel/solicitudes">
                  Solicitudes
                  <Count n={pending?.deletions} />
                </NavLink>
                <NavLink href="/panel/privacidad">
                  Privacidad
                  <Count n={pending?.permissions} />
                </NavLink>
                <NavLink href="/panel/familia">Mi familia</NavLink>
                {user.membership?.role === "PARENT" && <NavLink href="/panel/historial">Historial</NavLink>}
              </nav>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-zinc-600 sm:inline">{user.name}</span>
            <form action={logout}>
              <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100">
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}

function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">
      {n}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}
