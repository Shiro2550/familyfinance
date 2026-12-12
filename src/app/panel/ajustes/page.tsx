import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { LanguagePicker } from "@/components/language-picker";
import { Badge, Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { getT } from "@/i18n/server";
import { getPendingCounts } from "@/services/pending";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.settings.title} · FamilyFinance` };
}

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const { t } = await getT();
  const m = user.membership;
  const active = m?.status === "ACTIVE";
  const pending = active && m ? await getPendingCounts(m.family.id, user.id, m.role) : null;

  const links = active
    ? [
        { href: "/panel/categorias", title: t.settings.categories, hint: t.settings.categoriesHint, count: 0 },
        { href: "/panel/solicitudes", title: t.settings.requests, hint: t.settings.requestsHint, count: pending?.deletions ?? 0 },
        { href: "/panel/privacidad", title: t.settings.privacy, hint: t.settings.privacyHint, count: pending?.permissions ?? 0 },
        { href: "/panel/familia", title: t.settings.family, hint: t.settings.familyHint, count: 0 },
        ...(m?.role === "PARENT"
          ? [{ href: "/panel/historial", title: t.settings.history, hint: t.settings.historyHint, count: 0 }]
          : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-zinc-900">{t.settings.title}</h1>
      <p className="mt-1 text-zinc-600">{t.settings.intro}</p>

      {links.length > 0 && (
        <section aria-labelledby="family-settings" className="mt-6">
          <h2 id="family-settings" className="mb-2 text-sm font-medium text-zinc-500">
            {t.settings.familySection} · {m?.family.name}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex h-full items-start justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-zinc-900">{l.title} →</span>
                    <span className="mt-0.5 block text-sm text-zinc-500">{l.hint}</span>
                  </span>
                  {l.count > 0 && <Badge tone="amber">{t.settings.pendingCount(l.count)}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <LanguagePicker />
        </Card>
        <Card>
          <h2 className="text-sm font-medium text-zinc-800">{t.settings.account}</h2>
          <p className="mt-1.5 font-medium text-zinc-900">{user.name}</p>
          <p className="text-sm text-zinc-500">{user.email}</p>
          <form action={logout} className="mt-3">
            <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100">
              {t.nav.logout}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
