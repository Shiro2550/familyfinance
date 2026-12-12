"use client";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import esLocale from "@fullcalendar/core/locales/es";
import zhLocale from "@fullcalendar/core/locales/zh-cn";
import type { DatesSetArg, EventClickArg, EventContentArg } from "@fullcalendar/core";
import type { DateClickArg } from "@fullcalendar/interaction";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatCents } from "@/lib/money";
import { formatDayTitle } from "@/i18n/format";
import { useLocale, useT } from "@/i18n/client";

// FullCalendar trae el inglés por defecto (locale "en").
const FC_LOCALES = { es: esLocale, en: "en", zh: zhLocale } as const;

export type CalendarItem = {
  id: string;
  date: string; // YYYY-MM-DD
  type: "INCOME" | "EXPENSE";
  scope: "INDIVIDUAL" | "SHARED";
  cents: number;
  label: string;
  category: string | null;
  editable: boolean;
};

function localMonth(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function localDay(d: Date) {
  return `${localMonth(d)}-${String(d.getDate()).padStart(2, "0")}`;
}

export function FinanceCalendar({ month, today, items }: { month: string; today: string; items: CalendarItem[] }) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const [selected, setSelected] = useState<string>(today.startsWith(month) ? today : `${month}-01`);

  const events = useMemo(
    () =>
      items.map((i) => ({
        id: i.id,
        start: i.date,
        allDay: true,
        title: `${i.type === "INCOME" ? "+" : "−"}${formatCents(i.cents)} ${i.label}`,
        // Colores directos para que el texto se lea bien sobre el fondo claro.
        backgroundColor: i.type === "INCOME" ? "#d1fae5" : "#fee2e2",
        borderColor: i.type === "INCOME" ? "#10b981" : "#f87171",
        textColor: i.type === "INCOME" ? "#065f46" : "#991b1b",
        classNames: [
          "ff-event",
          i.type === "INCOME" ? "ff-income" : "ff-expense",
          i.scope === "SHARED" ? "ff-shared" : "ff-private",
        ],
        extendedProps: { date: i.date },
      })),
    [items],
  );

  const dayItems = items.filter((i) => i.date === selected);
  const dayIncome = dayItems.filter((i) => i.type === "INCOME").reduce((s, i) => s + i.cents, 0);
  const dayExpense = dayItems.filter((i) => i.type === "EXPENSE").reduce((s, i) => s + i.cents, 0);

  function onDatesSet(arg: DatesSetArg) {
    // currentStart es el día 1 del mes mostrado.
    const shown = localMonth(arg.view.currentStart);
    if (shown !== month) {
      setSelected(today.startsWith(shown) ? today : `${shown}-01`);
      router.replace(`/panel/calendario?mes=${shown}`, { scroll: false });
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="ff-calendar rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm sm:p-4">
        <FullCalendar
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          initialDate={`${month}-01`}
          locale={FC_LOCALES[locale]}
          firstDay={1}
          height="auto"
          fixedWeekCount={false}
          dayMaxEvents={3}
          headerToolbar={{ left: "title", center: "", right: "today prev,next" }}
          buttonText={{ today: t.cal.today }}
          events={events}
          datesSet={onDatesSet}
          dateClick={(arg: DateClickArg) => setSelected(localDay(arg.date))}
          eventClick={(arg: EventClickArg) => setSelected(arg.event.extendedProps.date as string)}
          eventContent={(arg: EventContentArg) => <span className="truncate px-1">{arg.event.title}</span>}
          dayCellClassNames={(arg) => (localDay(arg.date) === selected ? ["ff-selected"] : [])}
        />
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-500" aria-hidden /> {t.common.income}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-red-500" aria-hidden /> {t.common.expense}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-dashed border-zinc-500" aria-hidden /> {t.cal.legendShared}
          </span>
        </p>
      </div>

      <aside className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm" aria-live="polite">
        <h2 className="font-semibold text-zinc-900">{formatDayTitle(selected, locale)}</h2>
        {dayItems.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600">{t.cal.noneThisDay}</p>
        ) : (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-zinc-500">{t.common.incomes}</dt>
                <dd className="font-semibold tabular-nums text-emerald-700">{formatCents(dayIncome)}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">{t.common.expenses}</dt>
                <dd className="font-semibold tabular-nums text-red-700">{formatCents(dayExpense)}</dd>
              </div>
            </dl>
            <ul className="mt-3 divide-y divide-zinc-100 border-t border-zinc-100">
              {dayItems.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{i.label}</p>
                    <p className="text-xs text-zinc-500">
                      {i.category && i.category !== i.label ? `${i.category} · ` : ""}
                      {i.scope === "SHARED" ? t.common.shared : t.common.private}
                      {i.editable && (
                        <>
                          {" · "}
                          <Link href={`/panel/movimientos/${i.id}/editar`} className="text-emerald-700 hover:underline">
                            {t.common.edit}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-sm font-semibold tabular-nums ${i.type === "INCOME" ? "text-emerald-700" : "text-red-700"}`}
                  >
                    {i.type === "INCOME" ? "+" : "−"}
                    {formatCents(i.cents)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link
          href={`/panel/movimientos/nuevo?fecha=${selected}`}
          className="mt-4 block rounded-lg border border-zinc-300 px-3 py-2 text-center text-sm font-medium text-zinc-800 hover:bg-zinc-50"
        >
          {t.cal.addThisDay}
        </Link>
      </aside>
    </div>
  );
}
