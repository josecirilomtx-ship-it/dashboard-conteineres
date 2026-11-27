"use client";

import { createContext, useContext } from "react";

type ClearFiltersContextValue = {
  clearFilters: () => void;
  hasActiveFilters: boolean;
};

export const ClearFiltersContext = createContext<ClearFiltersContextValue>({
  clearFilters: () => {},
  hasActiveFilters: false,
});

export function useClearFilters() {
  return useContext(ClearFiltersContext);
}
