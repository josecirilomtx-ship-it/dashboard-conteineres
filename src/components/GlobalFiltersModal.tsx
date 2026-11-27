"use client";

import { useEffect, useRef } from "react";
import { RotateCcw, X } from "lucide-react";
import FilterBar from "@/components/FilterBar";
import type { FilterState } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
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
};

export default function GlobalFiltersModal({
  open,
  onClose,
  filters,
  onChange,
  options,
  activeSheet,
  onSheetChange,
  bounds,
  resultCount,
  totalCount,
  onClear,
}: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filtros globais"
        className="mx-auto w-[95vw] max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">Filtros globais</h2>
            <p className="text-xs text-slate-500">Ajuste os filtros sem sair do topo do relatório.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-soft py-1.5 text-xs" onClick={onClear}>
              <RotateCcw size={14} />
              Limpar filtros
            </button>
            <button
              ref={closeRef}
              type="button"
              className="btn-soft h-10 w-10 px-0"
              onClick={onClose}
              title="Fechar filtros globais"
              aria-label="Fechar filtros globais"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-5">
          <FilterBar
            filters={filters}
            onChange={onChange}
            options={options}
            activeSheet={activeSheet}
            onSheetChange={onSheetChange}
            bounds={bounds}
            resultCount={resultCount}
            totalCount={totalCount}
            onClear={onClear}
            hideHeader
          />
        </div>
      </div>
    </div>
  );
}
