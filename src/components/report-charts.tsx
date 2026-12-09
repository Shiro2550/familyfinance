"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/money";

// Paleta categórica validada (daltonismo y contraste): azul = ingresos,
// naranja = gastos. Como el naranja queda bajo 3:1 sobre blanco, la tabla
// de datos acompaña siempre al gráfico.
export const INCOME_COLOR = "#257de0";
export const EXPENSE_COLOR = "#f47230";

export type TrendPoint = { label: string; income: number; expense: number };

const compact = new Intl.NumberFormat("es-PA", {
  style: "currency",
  currency: "USD",
  currencyDisplay: "narrowSymbol",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-72 w-full" role="img" aria-label="Gráfico de barras de ingresos y gastos por mes">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#e4e4e7" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d4d4d8" }} tick={{ fill: "#52525b", fontSize: 12 }} />
          <YAxis
            tickFormatter={(v: number) => compact.format(v / 100)}
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: "#52525b", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "#f4f4f5" }}
            formatter={(v) => formatCents(Number(v))}
            contentStyle={{ borderRadius: 8, borderColor: "#e4e4e7", fontSize: 13, color: "#18181b" }}
            itemStyle={{ color: "#18181b" }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="circle"
            iconSize={9}
            itemSorter={null}
            formatter={(value) => <span style={{ color: "#3f3f46", fontSize: 13 }}>{value}</span>}
          />
          <Bar dataKey="income" name="Ingresos" fill={INCOME_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" name="Gastos" fill={EXPENSE_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
