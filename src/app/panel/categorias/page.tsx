import type { Metadata } from "next";
import { deleteCategory } from "@/app/actions/categories";
import { CreateCategoryForm, RenameCategory } from "@/components/category-forms";
import { InlineAction } from "@/components/family-forms";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { visibleTransactionsWhere } from "@/services/transactions";

export const metadata: Metadata = { title: "Categorías · FamilyFinance" };

export default async function CategoriesPage() {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const isParent = membership.role === "PARENT";

  const categories = await prisma.category.findMany({
    where: { familyId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, type: true, _count: { select: { transactions: { where: visibleTransactionsWhere(familyId, user.id) } } } },
  });

  const groups = [
    { type: "EXPENSE" as const, title: "Gastos", items: categories.filter((c) => c.type === "EXPENSE") },
    { type: "INCOME" as const, title: "Ingresos", items: categories.filter((c) => c.type === "INCOME") },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">Categorías</h1>
      <p className="mt-1 text-zinc-600">
        {isParent ? "Organiza los movimientos de la familia." : "Solo un padre o madre puede modificar las categorías."}
      </p>

      {isParent && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold text-zinc-900">Nueva categoría</h2>
          <CreateCategoryForm />
        </Card>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {groups.map((g) => (
          <Card key={g.type} className="overflow-hidden p-0">
            <h2 className="flex items-center gap-2 px-5 pt-5 font-semibold text-zinc-900">
              <span className={`size-2.5 rounded-full ${g.type === "INCOME" ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
              {g.title} ({g.items.length})
            </h2>
            <ul className="mt-3 divide-y divide-zinc-100">
              {g.items.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-zinc-900">{c.name}</p>
                    <p className="text-xs text-zinc-500">
                      {c._count.transactions === 1 ? "1 movimiento" : `${c._count.transactions} movimientos`}
                    </p>
                  </div>
                  {isParent && (
                    <div className="flex items-start gap-1">
                      <RenameCategory categoryId={c.id} name={c.name} />
                      <InlineAction
                        action={deleteCategory}
                        fields={{ categoryId: c.id }}
                        label="Borrar"
                        variant="danger"
                        confirm={`¿Borrar la categoría "${c.name}"?`}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
