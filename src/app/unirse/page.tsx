import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JoinFamilyForm } from "@/components/family-forms";
import { getCurrentUser, getSessionUserId } from "@/lib/dal";

export const metadata: Metadata = { title: "Unirse a una familia · FamilyFinance" };

// Página a la que lleva el enlace del correo de invitación.
export default async function JoinPage({ searchParams }: PageProps<"/unirse">) {
  const params = await searchParams;
  const code = typeof params.codigo === "string" ? params.codigo.slice(0, 20) : "";
  const back = `/unirse${code ? `?codigo=${encodeURIComponent(code)}` : ""}`;

  const userId = await getSessionUserId();
  const user = userId ? await getCurrentUser() : null;
  if (user?.membership) redirect("/panel");

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-8 text-center text-2xl font-semibold tracking-tight text-zinc-900">
          Family<span className="text-emerald-600">Finance</span>
        </p>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-zinc-900">Te invitaron a una familia</h1>
          {user ? (
            <>
              <p className="mb-4 mt-1 text-sm text-zinc-600">
                Confirma el código para unirte con tu cuenta <strong>{user.email}</strong>.
              </p>
              <JoinFamilyForm defaultCode={code} />
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-zinc-600">
                Para aceptar, inicia sesión o crea una cuenta <strong>con el mismo correo</strong> al que llegó la
                invitación.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Link
                  href={`/registro?next=${encodeURIComponent(back)}`}
                  className="rounded-lg bg-emerald-600 px-4 py-2.5 text-center font-medium text-white hover:bg-emerald-700"
                >
                  Crear cuenta
                </Link>
                <Link
                  href={`/login?next=${encodeURIComponent(back)}`}
                  className="rounded-lg border border-zinc-300 px-4 py-2.5 text-center font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Ya tengo cuenta
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
