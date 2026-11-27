"use client";

import { RotateCcw } from "lucide-react";
import { useClearFilters } from "@/components/ClearFiltersContext";

type Props = {
  /** Limpa também os filtros específicos do card, quando houver. */
  onClear?: () => void;
  title?: string;
  className?: string;
};

export default function ClearFiltersButton({
  onClear,
  title = "Limpar filtros",
  className = "btn-soft h-10 w-10 px-0",
}: Props) {
  const { clearFilters, hasActiveFilters } = useClearFilters();

  const handleClick = () => {
    clearFilters();
    onClear?.();
  };

  const classes = hasActiveFilters
    ? "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400 bg-indigo-50 px-0 text-indigo-600 transition hover:bg-indigo-100"
    : className;

  return (
    <button type="button" className={classes} onClick={handleClick} title={title} aria-label={title}>
      <RotateCcw size={14} />
    </button>
  );
}
