"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Clock3, Filter, Truck } from "lucide-react";
import type { Trip } from "@/lib/types";
import { firstTripsByDriver, uniqueSorted } from "@/lib/analytics";
import type { ShiftGroup } from "@/lib/analytics";
import { formatDateBR, formatNumber, pad2 } from "@/lib/format";

type Props = { trips: Trip[] };

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

const SHIFT_OPTIONS: { value: ShiftGroup; label: string }[] = [
  { value: "06h", label: "06h · 06X12 + 12X18" },
  { value: "18h", label: "18h · 18X00 + 00X06" },
];

export default function FirstTripCard({ trips }: Props) {
  const todayKey = useMemo(() => localDateKey(new Date()), []);
  const [date, setDate] = useState(todayKey);
  const [shift, setShift] = useState("");
  const [letra, setLetra] = useState("");

  const allRows = useMemo(() => firstTripsByDriver(trips), [trips]);
  const dates = useMemo(
    () => uniqueSorted([...allRows.map((row) => row.shiftDate), todayKey]),
    [allRows, todayKey],
  );
  const letras = useMemo(() => uniqueSorted(allRows.map((row) => row.letra)), [allRows]);
  const shiftOptions = useMemo(() => {
    const present = new Set(allRows.map((row) => row.shiftGroup));
    return SHIFT_OPTIONS.filter((option) => present.has(option.value));
  }, [allRows]);

  const effectiveDate = date;
  const effectiveShift = shiftOptions.some((option) => option.value === shift) ? shift : "";
  const effectiveLetra = letras.includes(letra) ? letra : "";

  const rows = useMemo(
    () =>
      allRows.filter((row) => {
        if (effectiveDate && row.shiftDate !== effectiveDate) return false;
        if (effectiveLetra && row.letra !== effectiveLetra) return false;
        if (effectiveShift && row.shiftGroup !== effectiveShift) return false;
        return true;
      }),
    [allRows, effectiveDate, effectiveShift, effectiveLetra],
  );

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Clock3 size={16} />
          </span>
          <div>
            <h2 className="panel-title">Primeira e Última Viagem por Motorista</h2>
            <p className="panel-subtitle">
              1ª saída após o início do turno e última entrega até 18h (06X12 + 12X18) ou antes das
              06h do dia seguinte (18X00 + 00X06)
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
          {formatNumber(rows.length)} {rows.length === 1 ? "registro" : "registros"}
        </span>
      </div>

      <div className="grid gap-2 border-b border-slate-100 px-5 py-3 sm:grid-cols-3">
        <label className="block">
          <span className="field-label">Data</span>
          <select
            className="field h-8 text-xs"
            value={effectiveDate}
            onChange={(event) => setDate(event.target.value)}
            aria-label="Data das viagens"
          >
            <option value="">Todas as datas</option>
            {dates
              .slice()
              .reverse()
              .map((item) => (
                <option key={item} value={item}>
                  {formatDateBR(item)}
                </option>
              ))}
          </select>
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

      {rows.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 text-slate-400">
          <Filter size={20} />
          <p className="text-xs">Nenhuma viagem para os filtros selecionados.</p>
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-left text-xs">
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
          </table>
        </div>
      )}
    </section>
  );
}
