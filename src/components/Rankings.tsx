"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Truck, Trophy, Users } from "lucide-react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import type { Trip } from "@/lib/types";
import { buildRanking, type RankItem } from "@/lib/analytics";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";

type Props = { trips: Trip[] };

const DEFAULT_LIMIT = 8;

function badgeClass(index: number): string {
  if (index === 0) return "bg-amber-100 text-amber-700";
  if (index === 1) return "bg-slate-200 text-slate-600";
  if (index === 2) return "bg-orange-100 text-orange-700";
  return "bg-slate-100 text-slate-500";
}

function RankingPanel({
  title,
  subtitle,
  icon: Icon,
  items,
  showWorkload = false,
  pngName,
}: {
  title: string;
  subtitle: string;
  icon: typeof Users;
  items: RankItem[];
  showWorkload?: boolean;
  pngName: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const visible = expanded ? items : items.slice(0, DEFAULT_LIMIT);
  const max = items[0]?.trips ?? 1;

  return (
    <section ref={cardRef} className="panel flex flex-col">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Icon size={16} />
          </span>
          <div>
            <h2 className="panel-title">{title}</h2>
            <p className="panel-subtitle">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {formatNumber(items.length)} {items.length === 1 ? "participante" : "participantes"}
          </span>
          <ClearFiltersButton onClear={() => setExpanded(false)} title={`Limpar filtros de ${title}`} />
          <PngExportButton getNode={() => cardRef.current} name={pngName} />
        </div>
      </div>

      <div className="flex-1 px-3 py-2">
        {visible.length === 0 ? (
          <div className="flex min-h-[220px] items-center justify-center text-sm text-slate-400">
            Sem dados para os filtros selecionados
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {visible.map((item, index) => (
              <div key={item.key} className="flex items-center gap-3 px-2 py-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums ${badgeClass(index)}`}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="break-words text-[13px] font-medium leading-tight text-slate-800" title={item.label}>
                      {item.label}
                    </p>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-900">
                      {formatNumber(item.trips)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all"
                      style={{ width: `${Math.max(4, (item.trips / max) * 100)}%` }}
                    />
                  </div>
                  {showWorkload && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                      <span>
                        Trabalhado{" "}
                        <strong className="font-semibold text-slate-700">
                          {formatDuration(item.workedMinutes)}
                        </strong>
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>
                        Parado{" "}
                        <strong className="font-semibold text-slate-700">
                          {formatDuration(item.idleMinutes)}
                        </strong>
                      </span>
                    </div>
                  )}
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span className="break-words">
                      {formatPercent(item.share, 1)} das viagens
                      {item.extra ? ` · Cod. ${item.extra}` : ""}
                    </span>
                    {item.occurrences > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-600">
                        <AlertTriangle size={11} />
                        {item.occurrences}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {items.length > DEFAULT_LIMIT && (
        <div className="border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? "Mostrar menos" : `Ver todos os ${formatNumber(items.length)}`}
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      )}
    </section>
  );
}

export default function Rankings({ trips }: Props) {
  const drivers = useMemo(
    () => buildRanking(trips, (trip) => trip.motorista, (trip) => trip.codMotorista),
    [trips],
  );
  const horses = useMemo(() => buildRanking(trips, (trip) => trip.cavalo), [trips]);

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
          <Trophy size={16} />
        </span>
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">Rankings de Produtividade</h2>
          <p className="text-xs text-slate-500">Participação, volume de viagens e ocorrências por participante</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <RankingPanel
          title="Entregas por Motorista"
          subtitle="Agrupado por motorista e código"
          icon={Users}
          items={drivers}
          pngName="entregas-por-motorista"
        />
        <RankingPanel
          title="Entregas por Cavalo"
          subtitle="Agrupado pela placa do cavalo"
          icon={Truck}
          items={horses}
          showWorkload
          pngName="entregas-por-cavalo"
        />
      </div>
    </section>
  );
}
