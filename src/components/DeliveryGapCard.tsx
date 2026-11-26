"use client";

import { useMemo, useState } from "react";
import { Clock3, Timer } from "lucide-react";
import type { Trip } from "@/lib/types";
import { averageDeliveryGaps, shiftStartDateOf, uniqueSorted } from "@/lib/analytics";
import { formatDateBR, formatDecimal, formatNumber } from "@/lib/format";

type Props = { trips: Trip[] };

export default function DeliveryGapCard({ trips }: Props) {
  const [date, setDate] = useState("");

  const dates = useMemo(
    () =>
      uniqueSorted(
        trips
          .map((trip) => shiftStartDateOf(trip))
          .filter((value): value is string => Boolean(value)),
      ).reverse(),
    [trips],
  );
  const effectiveDate = dates.includes(date) ? date : "";
  const selectedTrips = useMemo(
    () => (effectiveDate ? trips.filter((trip) => shiftStartDateOf(trip) === effectiveDate) : trips),
    [trips, effectiveDate],
  );
  const rows = useMemo(() => averageDeliveryGaps(selectedTrips), [selectedTrips]);
  const maxGap = Math.max(...rows.map((row) => row.averageGap ?? 0), 1);

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Timer size={16} />
          </span>
          <div>
            <h2 className="panel-title">Intervalo Médio entre Entregas</h2>
            <p className="panel-subtitle">
              Permanência no terminal (retorno → próxima saída) por motorista e turno · viagens ordenadas por data e horário
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
          {formatNumber(rows.length)} {rows.length === 1 ? "motorista" : "motoristas"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3">
        <label className="block w-48">
          <span className="field-label">Data do turno</span>
          <select
            className="field h-8 text-xs"
            value={effectiveDate}
            onChange={(event) => setDate(event.target.value)}
            aria-label="Data do intervalo médio"
          >
            <option value="">Todas as datas</option>
            {dates.map((item) => (
              <option key={item} value={item}>
                {formatDateBR(item)}
              </option>
            ))}
          </select>
        </label>
        {effectiveDate && (
          <p className="pb-1 text-[11px] text-slate-400">
            Turnos iniciados em {formatDateBR(effectiveDate)}
          </p>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-sm text-slate-400">
          Sem dados para os filtros selecionados
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Turno</th>
                <th className="px-3 py-2.5 font-semibold">Motorista</th>
                <th className="px-3 py-2.5 font-semibold">Letra</th>
                <th className="px-5 py-2.5 text-right font-semibold">Intervalo médio (min)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.key} className="transition hover:bg-slate-50/80">
                  <td className="px-5 py-2.5">
                    <span className="inline-flex rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {row.turno}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-slate-800">{row.motorista}</p>
                    {row.codMotorista && (
                      <p className="text-[10px] text-slate-400">Cód. {row.codMotorista}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {row.letra || "—"}
                    </span>
                  </td>
                  <td
                    className="px-5 py-2.5 text-right"
                    title={`${formatNumber(row.gaps)} ${row.gaps === 1 ? "intervalo" : "intervalos"} · ${formatNumber(row.trips)} ${row.trips === 1 ? "viagem" : "viagens"}`}
                  >
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-slate-900">
                      <Clock3 size={12} className="text-slate-400" />
                      {row.averageGap === null ? "—" : formatDecimal(row.averageGap, 0)}
                    </span>
                    <div className="ml-auto mt-1 h-1 w-16 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500"
                        style={{
                          width: `${row.averageGap === null ? 0 : Math.max(3, (row.averageGap / maxGap) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatNumber(row.trips)} {row.trips === 1 ? "viagem" : "viagens"} · {formatNumber(row.gaps)} {row.gaps === 1 ? "intervalo" : "intervalos"}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
