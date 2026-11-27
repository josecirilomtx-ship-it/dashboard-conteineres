"use client";

import { useMemo, useRef, useState } from "react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import { CalendarDays, Clock3, Filter, Truck } from "lucide-react";
import type { Trip } from "@/lib/types";
import {
  averageClockTime,
  driverKeyOf,
  firstTripsByDriver,
  uniqueSorted,
} from "@/lib/analytics";
import type { ShiftGroup } from "@/lib/analytics";
import { formatDateBR, formatNumber } from "@/lib/format";

type Props = { trips: Trip[] };

const SHIFT_OPTIONS: { value: ShiftGroup; label: string }[] = [
  { value: "06h", label: "06h · 06X12 + 12X18" },
  { value: "18h", label: "18h · 18X00 + 00X06" },
];

export default function FirstTripCard({ trips }: Props) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [shift, setShift] = useState("");
  const [motorista, setMotorista] = useState("");
  const [letra, setLetra] = useState("");

  const allRows = useMemo(() => firstTripsByDriver(trips), [trips]);
  const dates = useMemo(
    () => uniqueSorted(allRows.map((row) => row.shiftDate)),
    [allRows],
  );
  const letras = useMemo(
    () => uniqueSorted(allRows.map((row) => row.letra)),
    [allRows],
  );
  const motoristas = useMemo(() => {
    const options = new Map<string, string>();
    allRows.forEach((row) => {
      const value = driverKeyOf(row);
      if (!options.has(value)) {
        options.set(value, row.codMotorista ? `${row.motorista} · ${row.codMotorista}` : row.motorista);
      }
    });
    return Array.from(options, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label, "pt-BR"),
    );
  }, [allRows]);
  const shiftOptions = useMemo(() => {
    const present = new Set(allRows.map((row) => row.shiftGroup));
    return SHIFT_OPTIONS.filter((option) => present.has(option.value));
  }, [allRows]);

  const effectiveShift = shiftOptions.some((option) => option.value === shift) ? shift : "";
  const effectiveMotorista = motoristas.some((option) => option.value === motorista) ? motorista : "";
  const effectiveLetra = letras.includes(letra) ? letra : "";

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
    setShift("");
    setMotorista("");
    setLetra("");
  };

  const rows = useMemo(
    () =>
      allRows.filter((row) => {
        if (startDate && row.shiftDate < startDate) return false;
        if (endDate && row.shiftDate > endDate) return false;
        if (effectiveMotorista && driverKeyOf(row) !== effectiveMotorista) return false;
        if (effectiveLetra && row.letra !== effectiveLetra) return false;
        if (effectiveShift && row.shiftGroup !== effectiveShift) return false;
        return true;
      }),
    [allRows, startDate, endDate, effectiveMotorista, effectiveLetra, effectiveShift],
  );

  const averageSaida = useMemo(() => averageClockTime(rows.map((row) => row.time)), [rows]);
  const averageEntrega = useMemo(
    () => averageClockTime(rows.map((row) => row.deliveryTime)),
    [rows],
  );
  const cardRef = useRef<HTMLElement | null>(null);

  return (
    <section ref={cardRef} className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Clock3 size={16} />
          </span>
          <div>
            <h2 className="panel-title">Primeira e Última Viagem por Motorista</h2>
            <p className="panel-subtitle">
              1ª saída após o início do turno e última entrega até 18h (06X12 + 12X18) ou antes das
              06h do dia seguinte (18X00 + 00X06) · médias no rodapé ignoram horários em branco
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {formatNumber(rows.length)} {rows.length === 1 ? "registro" : "registros"}
          </span>
          <ClearFiltersButton
            onClear={clearLocalFilters}
            title="Limpar filtros de Primeira e Última Viagem"
          />
          <PngExportButton getNode={() => cardRef.current} name="primeira-e-ultima-viagem" />
        </div>
      </div>

      <div className="grid gap-3 border-b border-slate-100 px-5 py-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className="field-label">Data (de)</span>
          <input
            type="date"
            className="field h-8 text-xs"
            value={startDate}
            min={dates[0] || undefined}
            max={dates[dates.length - 1] || undefined}
            onChange={(event) => handleStartDate(event.target.value)}
            aria-label="Data inicial das viagens"
          />
        </label>
        <label className="block">
          <span className="field-label">Data (até)</span>
          <input
            type="date"
            className="field h-8 text-xs"
            value={endDate}
            min={startDate || dates[0] || undefined}
            max={dates[dates.length - 1] || undefined}
            onChange={(event) => handleEndDate(event.target.value)}
            aria-label="Data final das viagens"
          />
        </label>
        <label className="block">
          <span className="field-label">Turno</span>
          <select
            className="field h-8 text-xs"
            value={effectiveShift}
            onChange={(event) => setShift(event.target.value)}
            aria-label="Turno das viagens"
          >
            <option value="">Todos os turnos</option>
            {shiftOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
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
            aria-label="Motorista das viagens"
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
            aria-label="Letra das viagens"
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

      <div className="w-full overflow-x-auto">
        <div className="max-h-[420px] overflow-y-auto">
          <table className="w-full min-w-[760px] whitespace-nowrap text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-2.5 font-semibold">Motorista</th>
              <th className="px-3 py-2.5 font-semibold">Letra</th>
              <th className="px-3 py-2.5 font-semibold">Turno</th>
              <th className="px-3 py-2.5 font-semibold">Data</th>
              <th className="px-3 py-2.5 font-semibold">1ª saída</th>
              <th className="px-3 py-2.5 font-semibold">Última entrega</th>
              <th className="px-3 py-2.5 font-semibold">Cavalo</th>
              <th className="px-5 py-2.5 text-right font-semibold">Viagens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="h-40 text-center text-sm text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Filter size={20} />
                    <p className="text-xs">Nenhuma viagem para os filtros selecionados.</p>
                  </div>
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.key} className="transition hover:bg-slate-50/80">
                <td className="px-5 py-2.5">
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
                <td className="px-3 py-2.5">
                  <span className="inline-flex rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    {row.shiftGroup}
                  </span>
                  <p className="mt-0.5 text-[10px] text-slate-400">{row.turno || "—"}</p>
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <CalendarDays size={12} className="text-slate-400" />
                    {formatDateBR(row.shiftDate)}
                  </span>
                  {row.windowEndDate !== row.shiftDate && (
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      até {formatDateBR(row.windowEndDate)}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-indigo-700">
                    <Clock3 size={12} />
                    {row.time || "—"}
                  </span>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {row.tripDate !== row.shiftDate ? `${formatDateBR(row.tripDate)} · ` : ""}
                    {row.minutesFromStart} min após início
                  </p>
                </td>
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-violet-700">
                    <Clock3 size={12} />
                    {row.deliveryTime || "—"}
                  </span>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {row.deliveryDate !== row.shiftDate
                      ? `${formatDateBR(row.deliveryDate)} · `
                      : ""}
                    {row.deliveryMinutesFromStart} min após início
                  </p>
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Truck size={12} className="text-slate-400" />
                    {row.cavalo || "—"}
                  </span>
                </td>
                <td className="px-5 py-2.5 text-right tabular-nums text-slate-600">
                  {formatNumber(row.trips)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 z-10 border-t border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
            <tr>
              <td className="px-5 py-2.5" colSpan={4}>
                Hora média · {formatNumber(rows.length)}{" "}
                {rows.length === 1 ? "registro" : "registros"}
              </td>
              <td className="px-3 py-2.5 tabular-nums text-indigo-700">{averageSaida ?? "—"}</td>
              <td className="px-3 py-2.5 tabular-nums text-violet-700">{averageEntrega ?? "—"}</td>
              <td className="px-3 py-2.5" />
              <td className="px-5 py-2.5 text-right tabular-nums">
                {formatNumber(rows.reduce((sum, row) => sum + row.trips, 0))}
              </td>
            </tr>
          </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
