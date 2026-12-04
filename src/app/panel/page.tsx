import type { Metadata } from "next";
import { logout } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Panel · FamilyFinance" };

export default async function PanelPage() {
  const user = await getCurrentUser();
  const family = user.membership?.family;

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <p className="font-semibold text-zinc-900">
            Family<span className="text-emerald-600">Finance</span>
          </p>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-600">{user.name}</span>
            <form action={logout}>
              <button className="rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100">
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold text-zinc-900">Hola, {user.name.split(" ")[0]}</h1>

        {family ? (
          <p className="mt-2 text-zinc-600">
            Familia: <strong>{family.name}</strong> ·{" "}
            {user.membership?.role === "PARENT" ? "Padre/Madre" : "Miembro"}
          </p>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-6">
            <h2 className="font-medium text-zinc-900">Todavía no perteneces a una familia</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Pronto podrás crear tu familia o unirte con un código de invitación.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
