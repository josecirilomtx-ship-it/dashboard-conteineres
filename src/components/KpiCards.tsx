"use client";

import { useRef } from "react";
import { AlertTriangle, CalendarDays, Container, Route, Timer } from "lucide-react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import { toPngFileName } from "@/lib/exportReport";
import type { CountPoint, MaterialCount } from "@/lib/analytics";
import type { Kpis } from "@/lib/types";
import { formatDecimal, formatDuration, formatNumber, formatPercent } from "@/lib/format";

type Props = {
  kpis: Kpis;
  occurrenceTop: CountPoint[];
  materialCounts: MaterialCount[];
  locationPercentages: CountPoint[];
  shiftTotals: CountPoint[];
};

type Tone = "indigo" | "sky" | "violet" | "emerald" | "amber" | "rose";

const TONE_CLASSES: Record<Tone, { icon: string; bar: string }> = {
  indigo: { icon: "bg-indigo-50 text-indigo-600", bar: "from-indigo-500 to-sky-400" },
  sky: { icon: "bg-sky-50 text-sky-600", bar: "from-sky-500 to-cyan-400" },
  violet: { icon: "bg-violet-50 text-violet-600", bar: "from-violet-500 to-fuchsia-400" },
  emerald: { icon: "bg-emerald-50 text-emerald-600", bar: "from-emerald-500 to-teal-400" },
  amber: { icon: "bg-amber-50 text-amber-600", bar: "from-amber-500 to-orange-400" },
  rose: { icon: "bg-rose-50 text-rose-600", bar: "from-rose-500 to-pink-400" },
};

function MiniList({
  title,
  items,
  badgeClass,
  ordered = true,
  total,
  formatValue = formatNumber,
}: {
  title: string;
  items: { label: string; value: number }[];
  badgeClass: string;
  ordered?: boolean;
  total?: number;
  formatValue?: (value: number) => string;
}) {
  if (items.length === 0) return null;

  return (
    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{title}</p>
      {items.map((item, index) => (
        <div key={item.label} className="flex items-center gap-2 text-[11px]">
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold ${badgeClass}`}
          >
            {ordered ? index + 1 : "•"}
          </span>
          <span className="min-w-0 flex-1 break-words leading-tight text-slate-600" title={item.label}>
            {item.label}
          </span>
          <span className="flex shrink-0 flex-col items-end">
            <span className="font-semibold tabular-nums text-slate-800">{formatValue(item.value)}</span>
            {total !== undefined && total > 0 && (
              <span className="text-[9px] tabular-nums text-slate-400">
                {formatPercent((item.value / total) * 100, 1)}
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function KpiCards({
  kpis,
  occurrenceTop,
  materialCounts,
  locationPercentages,
  shiftTotals,
}: Props) {
  const complianceTone: Tone =
    kpis.compliancePct === null || kpis.compliancePct >= 95
      ? "emerald"
      : kpis.compliancePct >= 80
        ? "amber"
        : "rose";
  const sectionRef = useRef<HTMLElement | null>(null);

  const cards: { label: string; value: string; hint: string; icon: typeof Route; tone: Tone }[] = [
    {
      label: "Total de Viagens",
      value: formatNumber(kpis.total),
      hint: `${formatNumber(kpis.activeDays)} ${kpis.activeDays === 1 ? "dia ativo" : "dias ativos"} no período`,
      icon: Route,
      tone: "indigo",
    },
    {
      label: "Contêineres Entregues",
      value: formatNumber(kpis.containers),
      hint: "Números Cntr distintos movimentados",
      icon: Container,
      tone: "sky",
    },
    {
      label: "Média Diária de Viagens",
      value: formatDecimal(kpis.avgDaily, 1),
      hint: "viagens por dia com operação",
      icon: CalendarDays,
      tone: "violet",
    },
    {
      label: "Cumprimento de Prazo",
      value: kpis.compliancePct === null ? "—" : formatPercent(kpis.compliancePct),
      hint: `Médio ${formatDuration(kpis.avgActual)} · previsto ${formatDuration(kpis.avgPlanned)}`,
      icon: Timer,
      tone: complianceTone,
    },
    {
      label: "Ocorrências",
      value: formatNumber(kpis.occurrences),
      hint: `${formatPercent(kpis.occurrencesPct)} das viagens filtradas`,
      icon: AlertTriangle,
      tone: "amber",
    },
  ];

  return (
    <section ref={sectionRef} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {cards.map(({ label, value, hint, icon: Icon, tone }) => {
        const classes = TONE_CLASSES[tone];
        const cardKey = toPngFileName(label);
        return (
          <article key={label} data-png-card={cardKey} className="panel relative overflow-hidden p-5">
            <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${classes.bar}`} />
            <div className="flex items-start justify-between gap-2">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${classes.icon}`}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <div className="flex items-center gap-1.5">
                <ClearFiltersButton title={`Limpar filtros de ${label}`} />
                <PngExportButton
                  getNode={() =>
                    sectionRef.current?.querySelector<HTMLElement>(`[data-png-card="${cardKey}"]`) ?? null
                  }
                  name={label}
                />
              </div>
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
            <p className="mt-1.5 text-[11px] leading-4 text-slate-500">{hint}</p>
            {label === "Total de Viagens" && (
              <MiniList
                title="Por local"
                items={locationPercentages.map((item) => ({ label: item.name, value: item.value }))}
                badgeClass="bg-indigo-50 text-indigo-600"
                ordered={false}
                formatValue={(value) => formatPercent(value, 1)}
              />
            )}
            {label === "Contêineres Entregues" && (
              <MiniList
                title="Por material"
                items={materialCounts.map((item) => ({ label: item.label, value: item.containers }))}
                badgeClass="bg-sky-50 text-sky-600"
                ordered={false}
                total={kpis.containers}
              />
            )}
            {label === "Média Diária de Viagens" && (
              <MiniList
                title="Entregas por turno"
                items={shiftTotals.map((item) => ({ label: item.name, value: item.value }))}
                badgeClass="bg-violet-50 text-violet-600"
                ordered={false}
              />
            )}
            {label === "Ocorrências" && (
              <MiniList
                title="Top 5 motivos"
                items={occurrenceTop.map((item) => ({ label: item.name, value: item.value }))}
                badgeClass="bg-rose-50 text-rose-600"
              />
            )}
          </article>
        );
      })}
    </section>
  );
}
