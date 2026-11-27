"use client";

import { useMemo, useRef, useState } from "react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import { Clock3, Timer } from "lucide-react";
import type { Trip } from "@/lib/types";
import {
  averageDeliveryGaps,
  driverKeyOf,
  shiftStartDateOf,
  uniqueSorted,
} from "@/lib/analytics";
import { formatDateBR, formatDecimal, formatNumber } from "@/lib/format";

type Props = { trips: Trip[] };

export default function DeliveryGapCard({ trips }: Props) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [turno, setTurno] = useState("");
  const [motorista, setMotorista] = useState("");
  const [letra, setLetra] = useState("");

  const dates = useMemo(
    () =>
      uniqueSorted(
        trips
          .map((trip) => shiftStartDateOf(trip))
          .filter((value): value is string => Boolean(value)),
      ),
    [trips],
  );
  const turnos = useMemo(
    () => uniqueSorted(trips.map((trip) => trip.turno)),
    [trips],
  );
  const letras = useMemo(
    () => uniqueSorted(trips.map((trip) => trip.letra)),
    [trips],
  );
  const motoristas = useMemo(() => {
    const options = new Map<string, string>();
    averageDeliveryGaps(trips).forEach((row) => {
      const value = driverKeyOf(row);
      if (!options.has(value)) {
        options.set(value, row.codMotorista ? `${row.motorista} · ${row.codMotorista}` : row.motorista);
      }
    });
    return Array.from(options, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label, "pt-BR"),
    );
  }, [trips]);

  const effectiveTurno = turnos.includes(turno) ? turno : "";
  const effectiveLetra = letras.includes(letra) ? letra : "";
  const effectiveMotorista = motoristas.some((option) => option.value === motorista) ? motorista : "";

  const handleStartDate = (value: string) => {
    setStartDate(value);
    if (value && endDate && value > endDate) setEndDate(value);
  };
  const handleEndDate = (value: string) => {
    setEndDate(value);
    if (value && startDate && value < startDate) setStartDate(value);
  };

  const clearLocalFilters = () => {
    setStartDate("");
    setEndDate("");
    setTurno("");
    setMotorista("");
    setLetra("");
  };

  const selectedTrips = useMemo(
    () =>
      trips.filter((trip) => {
        const shiftDate = shiftStartDateOf(trip);
        if (startDate && (!shiftDate || shiftDate < startDate)) return false;
        if (endDate && (!shiftDate || shiftDate > endDate)) return false;
        if (effectiveTurno && trip.turno.trim() !== effectiveTurno) return false;
        if (effectiveMotorista && driverKeyOf(trip) !== effectiveMotorista) return false;
        if (effectiveLetra && trip.letra.trim() !== effectiveLetra) return false;
        return true;
      }),
    [trips, startDate, endDate, effectiveTurno, effectiveMotorista, effectiveLetra],
  );

  const rows = useMemo(() => averageDeliveryGaps(selectedTrips), [selectedTrips]);
  const maxGap = Math.max(...rows.map((row) => row.averageGap ?? 0), 1);
  const consideredGaps = rows.reduce((sum, row) => sum + row.gaps, 0);
  const totalGap = rows.reduce((sum, row) => sum + row.totalGap, 0);
  const overallAverage = consideredGaps > 0 ? totalGap / consideredGaps : null;
  const cardRef = useRef<HTMLElement | null>(null);

  return (
    <section ref={cardRef} className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Timer size={16} />
          </span>
          <div>
            <h2 className="panel-title">Intervalo Médio entre Entregas</h2>
            <p className="panel-subtitle">
              Permanência no terminal (retorno → próxima saída) por motorista e turno · intervalos zerados ou em branco ignorados
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {formatNumber(rows.length)} {rows.length === 1 ? "motorista" : "motoristas"}
          </span>
          <ClearFiltersButton onClear={clearLocalFilters} title="Limpar filtros de Intervalo entre Entregas" />
          <PngExportButton getNode={() => cardRef.current} name="intervalo-medio-entre-entregas" />
        </div>
      </div>

      <div className="border-b border-slate-100 px-5 py-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="field-label">Data do turno (de)</span>
            <input
              type="date"
              className="field h-8 text-xs"
              value={startDate}
              min={dates[0] || undefined}
              max={dates[dates.length - 1] || undefined}
              onChange={(event) => handleStartDate(event.target.value)}
              aria-label="Data inicial do turno"
            />
          </label>
          <label className="block">
            <span className="field-label">Data do turno (até)</span>
            <input
              type="date"
              className="field h-8 text-xs"
              value={endDate}
              min={startDate || dates[0] || undefined}
              max={dates[dates.length - 1] || undefined}
              onChange={(event) => handleEndDate(event.target.value)}
              aria-label="Data final do turno"
            />
          </label>
          <label className="block">
            <span className="field-label">Turno</span>
            <select
              className="field h-8 text-xs"
              value={effectiveTurno}
              onChange={(event) => setTurno(event.target.value)}
              aria-label="Turno do intervalo médio"
            >
              <option value="">Todos os turnos</option>
              {turnos.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Motorista</span>
            <select
              className="field h-8 text-xs"
              value={effectiveMotorista}
              onChange={(event) => setMotorista(event.target.value)}
              aria-label="Motorista do intervalo médio"
            >
              <option value="">Todos os motoristas</option>
              {motoristas.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Letra</span>
            <select
              className="field h-8 text-xs"
              value={effectiveLetra}
              onChange={(event) => setLetra(event.target.value)}
              aria-label="Letra do intervalo médio"
            >
              <option value="">Todas as letras</option>
              {letras.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        {(startDate || endDate) && (
          <p className="mt-2 text-[11px] text-slate-400">
            Turnos iniciados entre {startDate ? formatDateBR(startDate) : "o início"} e{" "}
            {endDate ? formatDateBR(endDate) : "o fim"}
          </p>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <div className="max-h-[420px] overflow-y-auto">
          <table className="w-full min-w-[560px] whitespace-nowrap text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-2.5 font-semibold">Turno</th>
              <th className="px-3 py-2.5 font-semibold">Motorista</th>
              <th className="px-3 py-2.5 font-semibold">Letra</th>
              <th className="px-5 py-2.5 text-right font-semibold">Intervalo médio (min)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="h-40 text-center text-sm text-slate-400">
                  Sem dados para os filtros selecionados
                </td>
              </tr>
            )}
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
          <tfoot className="sticky bottom-0 z-10 border-t border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
            <tr>
              <td className="px-5 py-2.5" colSpan={3}>
                Média geral
              </td>
              <td className="px-5 py-2.5 text-right tabular-nums">
                {overallAverage === null ? "—" : formatDecimal(overallAverage, 0)}
                <p className="mt-0.5 text-[10px] font-normal text-slate-400">
                  {formatNumber(consideredGaps)} {consideredGaps === 1 ? "intervalo" : "intervalos"} considerados
                </p>
              </td>
            </tr>
          </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
