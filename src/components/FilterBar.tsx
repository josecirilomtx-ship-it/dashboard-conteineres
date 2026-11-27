"use client";

import { CalendarDays, ChevronDown, Filter, Layers3, RotateCcw, Search } from "lucide-react";
import type { FilterState } from "@/lib/types";
import { currentMonthStartKey, formatNumber, pad2, shiftDaysKey, todayKey } from "@/lib/format";

type Props = {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  options: {
    turnos: string[];
    letras: string[];
    statuses: string[];
    locais: string[];
    sheets: string[];
  };
  activeSheet: string;
  onSheetChange: (sheet: string) => void;
  bounds: { min: string; max: string };
  resultCount: number;
  totalCount: number;
  onClear: () => void;
  /** Oculta o cabeçalho quando o filtro é exibido dentro de um modal. */
  hideHeader?: boolean;
};

const MONTHS = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
];

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

type SelectFieldProps = {
  label: string;
  value: string;
  options: string[];
  placeholder?: string;
  onChange: (value: string) => void;
};

function SelectField({ label, value, options, placeholder = "Todos", onChange }: SelectFieldProps) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <span className="relative block">
        <select className="field appearance-none pr-9" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
      </span>
    </label>
  );
}

export default function FilterBar({
  filters,
  onChange,
  options,
  activeSheet,
  onSheetChange,
  bounds,
  resultCount,
  totalCount,
  onClear,
  hideHeader = false,
}: Props) {
  const set = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const activeCount = Object.values(filters).filter((value) => value.trim().length > 0).length;

  const years: string[] = [];
  if (bounds.min && bounds.max) {
    const firstYear = Number(bounds.min.slice(0, 4));
    const lastYear = Number(bounds.max.slice(0, 4));
    if (Number.isFinite(firstYear) && Number.isFinite(lastYear)) {
      for (let year = firstYear; year <= lastYear; year += 1) years.push(String(year));
    }
  }

  let selectedYear = "";
  let selectedMonth = "";
  if (filters.start && filters.end) {
    const startYear = filters.start.slice(0, 4);
    const startMonth = filters.start.slice(5, 7);
    const isFullYear =
      filters.start === `${startYear}-01-01` && filters.end === `${startYear}-12-31`;
    const isFullMonth =
      filters.end.startsWith(`${startYear}-${startMonth}-`) &&
      filters.start === `${startYear}-${startMonth}-01` &&
      Number(filters.end.slice(8, 10)) === lastDayOfMonth(Number(startYear), Number(startMonth));

    if (isFullYear) {
      selectedYear = startYear;
    } else if (isFullMonth) {
      selectedYear = startYear;
      selectedMonth = startMonth;
    }
  }

  const applyPeriod = (year: string, month: string) => {
    if (!year && !month) return { start: "", end: "" };

    const fallbackYear =
      filters.start.slice(0, 4) || years[years.length - 1] || String(new Date().getFullYear());
    const resolvedYear = year || fallbackYear;

    if (month) {
      const lastDay = pad2(lastDayOfMonth(Number(resolvedYear), Number(month)));
      return { start: `${resolvedYear}-${month}-01`, end: `${resolvedYear}-${month}-${lastDay}` };
    }

    return { start: `${resolvedYear}-01-01`, end: `${resolvedYear}-12-31` };
  };

  const setPeriod = (year: string, month: string) => {
    onChange({ ...filters, ...applyPeriod(year, month) });
  };

  return (
    <section className="panel">
      {!hideHeader && (
        <div className="panel-header">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Filter size={16} />
            </span>
            <div>
              <h2 className="panel-title">Filtros globais</h2>
              <p className="panel-subtitle">Todos os indicadores, gráficos e rankings são atualizados juntos.</p>
            </div>
            {activeCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                {activeCount} ativo{activeCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <button type="button" className="btn-soft py-1.5 text-xs" onClick={onClear}>
            <RotateCcw size={14} />
            Limpar filtros
          </button>
        </div>
      )}

      <div className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
          <div className="w-full sm:col-span-2 lg:w-[22rem] lg:max-w-full">
            <span className="field-label">Período de data</span>
            <div className="grid grid-cols-2 gap-2">
              <label className="relative block">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input
                  type="date"
                  className="field pl-9 text-xs"
                  value={filters.start}
                  min={bounds.min || undefined}
                  max={bounds.max || undefined}
                  onChange={(event) => set("start", event.target.value)}
                  aria-label="Data inicial"
                />
              </label>
              <input
                type="date"
                className="field text-xs"
                value={filters.end}
                min={filters.start || bounds.min || undefined}
                max={bounds.max || undefined}
                onChange={(event) => set("end", event.target.value)}
                aria-label="Data final"
              />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <select
                className="field h-8 text-xs"
                value={selectedMonth}
                onChange={(event) => setPeriod(selectedYear, event.target.value)}
                aria-label="Mês"
                title="Filtrar por mês"
              >
                <option value="">Todos os meses</option>
                {MONTHS.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
              <select
                className="field h-8 text-xs"
                value={selectedYear}
                onChange={(event) => setPeriod(event.target.value, selectedMonth)}
                aria-label="Ano"
                title="Filtrar por ano"
              >
                <option value="">Todos os anos</option>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="btn-chip" onClick={() => onChange({ ...filters, start: todayKey(), end: todayKey() })}>
                Hoje
              </button>
              <button type="button" className="btn-chip" onClick={() => onChange({ ...filters, start: shiftDaysKey(-6), end: todayKey() })}>
                Últimos 7 dias
              </button>
              <button type="button" className="btn-chip" onClick={() => onChange({ ...filters, start: currentMonthStartKey(), end: todayKey() })}>
                Mês atual
              </button>
              <button type="button" className="btn-chip" onClick={() => onChange({ ...filters, start: "", end: "" })}>
                Todo o período
              </button>
            </div>
          </div>

          <div className="w-full lg:w-[9rem]">
            <SelectField label="Turno" value={filters.turno} options={options.turnos} onChange={(value) => set("turno", value)} />
          </div>
          <div className="w-full lg:w-[9rem]">
            <SelectField label="Letra" value={filters.letra} options={options.letras} onChange={(value) => set("letra", value)} />
          </div>
          <div className="w-full lg:w-[9rem]">
            <SelectField label="Status" value={filters.status} options={options.statuses} onChange={(value) => set("status", value)} />
          </div>
          <div className="w-full lg:w-[9rem]">
            <SelectField label="Local" value={filters.local} options={options.locais} onChange={(value) => set("local", value)} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
          <div className="w-full sm:col-span-2 lg:w-[16rem] lg:max-w-full">
            <label className="block">
              <span className="field-label">Aba da planilha</span>
              <span className="relative block">
                <Layers3 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <select
                  className="field appearance-none pl-9 pr-9 text-xs"
                  value={activeSheet}
                  onChange={(event) => onSheetChange(event.target.value)}
                >
                  <option value="ALL">Todas as abas (consolidado)</option>
                  {options.sheets.map((sheet) => (
                    <option key={sheet} value={sheet}>
                      {sheet}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
              </span>
            </label>
          </div>

          <div className="w-full lg:min-w-[16rem] lg:flex-1">
            <label className="block">
              <span className="field-label">Busca rápida</span>
              <span className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="search"
                  className="field pl-10"
                  placeholder="Motorista, Cavalo, Carreta ou Número Cntr..."
                  value={filters.search}
                  onChange={(event) => set("search", event.target.value)}
                />
              </span>
            </label>
          </div>

          <div className="flex w-full items-end lg:w-[12rem]">
            <div className="flex h-10 w-full items-center justify-between rounded-xl bg-slate-50 px-3 text-xs text-slate-500">
              <span>Viagens filtradas</span>
              <span className="font-semibold text-slate-900">
                {formatNumber(resultCount)}
                <span className="font-normal text-slate-400"> / {formatNumber(totalCount)}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
