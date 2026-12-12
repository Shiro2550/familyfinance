import type { Metadata } from "next";
import { deleteCategory, deletePaymentMethod } from "@/app/actions/categories";
import {
  CreateCategoryForm,
  CreatePaymentMethodForm,
  RenameItem,
} from "@/components/category-forms";
import { InlineAction } from "@/components/family-forms";
import { Badge, Card } from "@/components/ui";
import { canManage, toTree } from "@/lib/catalog-rules";
import { requireActiveMemberPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { usableWhere } from "@/services/catalog";
import { getVisibleWhere } from "@/services/transactions";
import { BackToSettings } from "@/components/back-to-settings";
import { compareNames } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { catName, pmName } from "@/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.cat.metaTitle} · FamilyFinance` };
}

type Item = {
  id: string;
  name: string;
  ownerUserId: string | null;
  count: number;
};

export default async function CategoriesPage() {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const isParent = membership.role === "PARENT";
  const me = { userId: user.id, role: membership.role };
  const visible = await getVisibleWhere(familyId, user.id);
  const { t, locale } = await getT();

  const [categories, methods] = await Promise.all([
    prisma.category.findMany({
      where: usableWhere(familyId, user.id),
      select: {
        id: true,
        name: true,
        systemKey: true,
        type: true,
        parentId: true,
        ownerUserId: true,
        _count: { select: { transactions: { where: visible } } },
      },
    }),
    prisma.paymentMethod.findMany({
      where: usableWhere(familyId, user.id),
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        systemKey: true,
        ownerUserId: true,
        _count: { select: { transactions: { where: visible } } },
      },
    }),
  ]);

  const flat = categories.map((c) => ({
    ...c,
    name: catName(c, t),
    count: c._count.transactions,
  }));
  const sections = [
    { type: "EXPENSE" as const, title: t.common.expenses, dot: "bg-red-500" },
    { type: "INCOME" as const, title: t.common.incomes, dot: "bg-emerald-500" },
  ].map((s) => ({
    ...s,
    tree: toTree(
      flat.filter((c) => c.type === s.type),
      locale,
    ),
  }));

  const groupOptions = flat
    .filter((c) => c.parentId === null)
    .sort((a, b) => compareNames(a.name, b.name, locale))
    .map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      personal: c.ownerUserId !== null,
    }));

  const actions = (item: Item, kind: "category" | "method") =>
    canManage(item, me) && (
      <div className="flex shrink-0 items-start gap-1">
        <RenameItem id={item.id} name={item.name} kind={kind} />
        <InlineAction
          action={kind === "category" ? deleteCategory : deletePaymentMethod}
          fields={{ id: item.id }}
          label={t.common.delete}
          variant="danger"
          confirm={t.cat.confirmDelete(item.name)}
        />
      </div>
    );

  const meta = (item: Item) => (
    <span className="flex items-center gap-2 text-xs text-zinc-500">
      {item.ownerUserId && <Badge tone="sky">{t.cat.onlyMe}</Badge>}
      {t.common.movements(item.count)}
    </span>
  );

  return (
    <>
      <BackToSettings />
      <h1 className="text-2xl font-semibold text-zinc-900">{t.cat.title}</h1>
      <p className="mt-1 max-w-3xl text-zinc-600">
        {t.cat.intro1}
        {isParent ? "" : t.cat.intro1Member}
        {t.cat.intro2} <strong className="font-medium">{t.cat.onlyMe}</strong>{" "}
        {t.cat.intro3} <em>{t.cat.example}</em>
        {t.cat.intro4}
      </p>

      <Card className="mt-6">
        <h2 className="mb-3 font-semibold text-zinc-900">
          {t.cat.newCategory}
        </h2>
        <CreateCategoryForm canFamily={isParent} groups={groupOptions} />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {sections.map((s) => (
          <Card key={s.type} className="overflow-hidden p-0">
            <h2 className="flex items-center gap-2 px-5 pt-5 font-semibold text-zinc-900">
              <span className={`size-2.5 rounded-full ${s.dot}`} aria-hidden />
              {s.title}
            </h2>
            <ul className="mt-3 divide-y divide-zinc-100">
              {s.tree.map((g) => (
                <li key={g.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900">
                        {g.name}
                      </p>
                      {meta(g)}
                    </div>
                    {actions(g, "category")}
                  </div>
                  {g.children.length > 0 && (
                    <ul className="mb-2 ml-5 border-l border-zinc-200">
                      {g.children.map((c) => (
                        <li
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5 pl-4 pr-5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm text-zinc-800">{c.name}</p>
                            {meta(c)}
                          </div>
                          {actions(c, "category")}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}

        <Card className="overflow-hidden p-0 lg:col-span-2 2xl:col-span-1">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">
            {t.cat.paymentMethods}
          </h2>
          <p className="px-5 text-xs text-zinc-500">{t.cat.pmHint}</p>
          <ul className="mt-3 divide-y divide-zinc-100">
            {methods
              .map((m) => ({ ...m, name: pmName(m, t) }))
              .sort((a, b) => compareNames(a.name, b.name, locale))
              .map((m) => {
                const item = { ...m, count: m._count.transactions };
                return (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900">
                        {item.name}
                      </p>
                      {meta(item)}
                    </div>
                    {actions(item, "method")}
                  </li>
                );
              })}
          </ul>
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">
              {t.cat.newPm}
            </h3>
            <CreatePaymentMethodForm canFamily={isParent} />
          </div>
        </Card>
      </div>
    </>
  );
}
