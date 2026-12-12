import { logout } from "@/app/actions/auth";
import { PanelNav, PendingProvider } from "@/components/panel-nav";
import { getCurrentUser } from "@/lib/dal";
import { getT } from "@/i18n/server";
import { getPendingCounts } from "@/services/pending";

// Ancho de la app: ocupa toda la pantalla con márgenes cómodos, con un
// tope alto (1800 px) para que en monitores muy anchos no quede estirada.
const CONTAINER = "mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:px-8";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const user = await getCurrentUser();
  const { t } = await getT();
  const m = user.membership;
  const activeMember = m?.status === "ACTIVE";
  const pending =
    activeMember && m
      ? await getPendingCounts(m.family.id, user.id, m.role)
      : null;
  const pendingTotal = (pending?.deletions ?? 0) + (pending?.permissions ?? 0);

  return (
    <PendingProvider initial={pendingTotal} enabled={activeMember}>
      <div className="flex flex-1 flex-col bg-zinc-50">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
          <div className={`${CONTAINER} flex items-center gap-3 py-3 sm:gap-6`}>
            <p className="shrink-0 font-semibold text-zinc-900">
              Family<span className="text-emerald-600">Finance</span>
            </p>
            <PanelNav member={activeMember} place="top" />
            <div className="ml-auto flex shrink-0 items-center gap-3 text-sm md:ml-0">
              <span className="hidden max-w-40 truncate text-zinc-600 xl:inline">
                {user.name}
              </span>
              <form action={logout}>
                <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100">
                  {t.nav.logout}
                </button>
              </form>
            </div>
          </div>
        </header>
        {/* En el celular deja sitio para la barra de abajo. */}
        <main className={`${CONTAINER} flex-1 pb-24 pt-6 md:pb-8 lg:py-8`}>
          {children}
        </main>
        <PanelNav member={activeMember} place="bottom" />
      </div>
    </PendingProvider>
  );
}
