import type { Metadata } from "next";
import Link from "next/link";
import { CreateFamilyForm, JoinFamilyForm } from "@/components/family-forms";
import { Badge, Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Panel · FamilyFinance" };

export default async function PanelPage() {
  const user = await getCurrentUser();
  const m = user.membership;
  const firstName = user.name.split(" ")[0];

  // Sin familia: crear una o unirse con un código.
  if (!m) {
    return (
      <>
        <h1 className="text-2xl font-semibold text-zinc-900">Hola, {firstName}</h1>
        <p className="mt-1 text-zinc-600">Para empezar, crea tu familia o únete a una con un código.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card>
            <h2 className="font-semibold text-zinc-900">Crear una familia</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-600">Serás el padre o madre administrador e invitarás al resto.</p>
            <CreateFamilyForm />
          </Card>
          <Card>
            <h2 className="font-semibold text-zinc-900">Unirme con un código</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-600">
              Usa el código que te envió un familiar. Debe ser para tu correo ({user.email}).
            </p>
            <JoinFamilyForm />
          </Card>
        </div>
      </>
    );
  }

  if (m.status !== "ACTIVE") {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-zinc-900">Tu acceso está desactivado</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Un padre o madre de la familia <strong>{m.family.name}</strong> desactivó tu cuenta en la familia. Pídele que
          la reactive.
        </p>
      </Card>
    );
  }

  const [activeMembers, pendingInvites] = await Promise.all([
    prisma.familyMember.count({ where: { familyId: m.family.id, status: "ACTIVE" } }),
    m.role === "PARENT"
      ? prisma.invitation.count({ where: { familyId: m.family.id, status: "PENDING", expiresAt: { gt: new Date() } } })
      : Promise.resolve(0),
  ]);

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">Hola, {firstName}</h1>
      <p className="mt-1 flex items-center gap-2 text-zinc-600">
        {m.family.name}
        <Badge tone={m.role === "PARENT" ? "emerald" : "zinc"}>{m.role === "PARENT" ? "Padre/Madre" : "Miembro"}</Badge>
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-zinc-500">Integrantes activos</p>
          <p className="mt-1 text-3xl font-semibold text-zinc-900">{activeMembers}</p>
        </Card>
        {m.role === "PARENT" && (
          <Card>
            <p className="text-sm text-zinc-500">Invitaciones pendientes</p>
            <p className="mt-1 text-3xl font-semibold text-zinc-900">{pendingInvites}</p>
          </Card>
        )}
        <Card className="flex flex-col justify-between">
          <p className="text-sm text-zinc-500">Gestiona tu familia</p>
          <Link href="/panel/familia" className="mt-2 text-sm font-medium text-emerald-700 hover:underline">
            Ver integrantes →
          </Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <QuickLink href="/panel/movimientos/nuevo?tipo=gasto" title="Registrar un gasto" hint="Solo tuyo o de la familia" />
        <QuickLink href="/panel/movimientos/nuevo?tipo=ingreso" title="Registrar un ingreso" hint="Salario, negocio, regalos…" />
        <QuickLink href="/panel/movimientos" title="Ver movimientos" hint="Por mes, tipo y alcance" />
      </div>

      <Card className="mt-4 border-dashed">
        <p className="text-sm text-zinc-600">Próximamente: balance familiar, calendario y reportes.</p>
      </Card>
    </>
  );
}

function QuickLink({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
    >
      <p className="font-medium text-zinc-900">{title} →</p>
      <p className="mt-0.5 text-sm text-zinc-500">{hint}</p>
    </Link>
  );
}
