"use client";

import { useMemo, useRef } from "react";
import { Timer } from "lucide-react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import type { Trip } from "@/lib/types";
import { averageTimeByMaterial } from "@/lib/analytics";
import { formatDuration, formatNumber } from "@/lib/format";

type Props = { trips: Trip[] };

export default function MaterialTimeCard({ trips }: Props) {
  const materials = useMemo(() => averageTimeByMaterial(trips), [trips]);
  const max = Math.max(...materials.map((item) => item.averageMin ?? 0), 1);
  const cardRef = useRef<HTMLElement | null>(null);

  return (
    <section ref={cardRef} className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Timer size={16} />
          </span>
          <div>
            <h2 className="panel-title">Tempo Médio de Entrega por Material</h2>
            <p className="panel-subtitle">
              Média da coluna Tempo Médio · Calcário, Calcítico, Dolomítico, Alumínio e Dunito
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {materials.length} {materials.length === 1 ? "material" : "materiais"}
          </span>
          <ClearFiltersButton title="Limpar filtros de Tempo Médio por Material" />
          <PngExportButton getNode={() => cardRef.current} name="tempo-medio-por-material" />
        </div>
      </div>

      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
        {materials.map((item, index) => (
          <div key={item.key} className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
              <span className="text-[10px] font-medium text-slate-400">#{index + 1}</span>
            </div>
            <p className="mt-2 text-xl font-semibold leading-tight tracking-tight text-slate-900 tabular-nums">
              {formatDuration(item.averageMin)}
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all"
                style={{ width: `${item.averageMin === null ? 0 : Math.max(3, (item.averageMin / max) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">
              {formatNumber(item.trips)} {item.trips === 1 ? "viagem" : "viagens"}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
