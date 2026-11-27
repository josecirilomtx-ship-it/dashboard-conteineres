"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Table2,
} from "lucide-react";
import type { Trip } from "@/lib/types";
import { isLate } from "@/lib/analytics";
import { formatDateBR, formatDuration, formatNumber } from "@/lib/format";

type Props = { trips: Trip[] };

type SortKey =
  | "dataKey"
  | "letra"
  | "turno"
  | "motorista"
  | "cntr"
  | "cavalo"
  | "carreta"
  | "material"
  | "local"
  | "status"
  | "saida"
  | "retorno"
  | "tempoMedioMin"
  | "tempoPrevistoMin"
  | "ocorrencia";

type Column = {
  key: SortKey;
  label: string;
  render: (trip: Trip) => React.ReactNode;
};

const COLUMNS: Column[] = [
  { key: "dataKey", label: "Data", render: (trip) => formatDateBR(trip.dataKey) },
  { key: "letra", label: "Letra", render: (trip) => trip.letra || "—" },
  { key: "turno", label: "Turno", render: (trip) => trip.turno || "—" },
  { key: "motorista", label: "Motorista", render: (trip) => trip.motorista || "—" },
  { key: "cntr", label: "Nº Cntr", render: (trip) => trip.cntr || "—" },
  { key: "cavalo", label: "Cavalo", render: (trip) => trip.cavalo || "—" },
  { key: "carreta", label: "Carreta", render: (trip) => trip.carreta || "—" },
  { key: "material", label: "Material", render: (trip) => trip.material || "—" },
  { key: "local", label: "Local", render: (trip) => trip.local || "—" },
  {
    key: "status",
    label: "Status",
    render: (trip) => {
      const normalized = trip.status.toLocaleUpperCase("pt-BR");
      const tone = normalized.includes("FORA")
        ? "bg-rose-50 text-rose-700"
        : normalized.includes("DENTRO")
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-600";
      return (
        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>
          {trip.status || "—"}
        </span>
      );
    },
  },
  { key: "saida", label: "Saída", render: (trip) => trip.saida || "—" },
  { key: "retorno", label: "Retorno", render: (trip) => trip.retorno || "—" },
  {
    key: "tempoMedioMin",
    label: "Tempo Médio",
    render: (trip) => (
      <span className={isLate(trip) ? "font-semibold text-rose-600" : ""}>
        {formatDuration(trip.tempoMedioMin)}
      </span>
    ),
  },
  { key: "tempoPrevistoMin", label: "Tempo Previsto", render: (trip) => formatDuration(trip.tempoPrevistoMin) },
  {
    key: "ocorrencia",
    label: "Ocorrência",
    render: (trip) =>
      trip.ocorrencia ? (
        <span className="block max-w-[220px] truncate font-medium text-amber-700" title={trip.ocorrencia}>
          {trip.ocorrencia}
        </span>
      ) : (
        <span className="text-slate-300">—</span>
      ),
  },
];

const NUMERIC_KEYS: SortKey[] = ["tempoMedioMin", "tempoPrevistoMin"];

export default function TripsTable({ trips }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "dataKey", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const tableRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [trips, sort.key, sort.dir, pageSize]);

  const sorted = useMemo(() => {
    const copy = [...trips];
    const numeric = NUMERIC_KEYS.includes(sort.key);

    copy.sort((a, b) => {
      let result: number;
      if (numeric) {
        const aValue = a[sort.key] as number | null;
        const bValue = b[sort.key] as number | null;
        result = (aValue ?? -1) - (bValue ?? -1);
      } else {
        const aValue = String(a[sort.key] ?? "");
        const bValue = String(b[sort.key] ?? "");
        result = aValue.localeCompare(bValue, "pt-BR", { numeric: true });
      }
      if (result === 0) result = a.row - b.row;
      return sort.dir === "asc" ? result : -result;
    });

    return copy;
  }, [trips, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const visible = sorted.slice(start, start + pageSize);

  const toggleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "dataKey" ? "desc" : "asc" },
    );
  };

  return (
    <section ref={tableRef} className="panel overflow-hidden">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Table2 size={16} />
          </span>
          <div>
            <h2 className="panel-title">Tabela Analítica de Viagens</h2>
            <p className="panel-subtitle">Clique nos cabeçalhos para ordenar · linhas com ocorrência ou atraso destacadas</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-200" /> Ocorrência
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-200" /> Atraso
          </span>
          <ClearFiltersButton
            onClear={() => {
              setSort({ key: "dataKey", dir: "desc" });
              setPage(1);
            }}
            title="Limpar filtros da Tabela Analítica"
          />
          <PngExportButton getNode={() => tableRef.current} name="tabela-analitica-de-viagens" />
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-slate-400">
          Nenhuma viagem encontrada para os filtros selecionados
        </div>
      ) : (
        <>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1400px] whitespace-nowrap border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 text-[10px] uppercase tracking-wide text-slate-500">
                  {COLUMNS.map((column) => {
                    const active = sort.key === column.key;
                    const Icon = active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
                    return (
                      <th key={column.key} className="whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-semibold">
                        <button
                          type="button"
                          className={`inline-flex items-center gap-1 transition hover:text-indigo-600 ${active ? "text-indigo-600" : ""}`}
                          onClick={() => toggleSort(column.key)}
                        >
                          {column.label}
                          <Icon size={12} className={active ? "opacity-100" : "opacity-40"} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((trip) => {
                  const hasOccurrence = trip.ocorrencia.trim().length > 0;
                  const late = isLate(trip);
                  const rowTone = hasOccurrence
                    ? "bg-amber-50/60"
                    : late
                      ? "bg-rose-50/50"
                      : "bg-white hover:bg-slate-50/70";
                  const borderTone = hasOccurrence ? "border-amber-400" : late ? "border-rose-400" : "border-transparent";

                  return (
                    <tr key={trip.id} className={`transition-colors ${rowTone}`}>
                      {COLUMNS.map((column, columnIndex) => (
                        <td
                          key={column.key}
                          className={`whitespace-nowrap px-3 py-2.5 text-slate-700 ${
                            columnIndex === 0 ? `border-l-2 ${borderTone} font-medium text-slate-900` : ""
                          }`}
                        >
                          {column.render(trip)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">
              Mostrando <span className="font-semibold text-slate-700">{formatNumber(start + 1)}</span>–
              <span className="font-semibold text-slate-700">{formatNumber(Math.min(start + pageSize, sorted.length))}</span>{" "}
              de <span className="font-semibold text-slate-700">{formatNumber(sorted.length)}</span> viagens
            </p>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-500">
                Por página
                <select
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-indigo-400"
                  value={pageSize}
                  onChange={(event) => setPageSize(Number(event.target.value))}
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="btn-soft h-8 px-2"
                disabled={currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                aria-label="Página anterior"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="min-w-[86px] text-center text-xs font-medium text-slate-600">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                className="btn-soft h-8 px-2"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Próxima página"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
