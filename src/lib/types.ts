export type AuthRole = "master" | "viewer";

export type AuthUser = {
  username: string;
  role: AuthRole;
};

export type Trip = {
  id: string;
  sheet: string;
  row: number;
  dataKey: string;
  dataTimestamp: number | null;
  letra: string;
  turno: string;
  motorista: string;
  codMotorista: string;
  cte: string;
  notaFiscal: string;
  cntr: string;
  material: string;
  local: string;
  carreta: string;
  cavalo: string;
  status: string;
  saida: string;
  retorno: string;
  tempoMedioMin: number | null;
  tempoPrevistoMin: number | null;
  viagem: string;
  ocorrencia: string;
  outros: string;
  litros: string;
  horimetro: string;
  km: string;
};

export type Dataset = {
  fileName: string;
  loadedAt: string;
  sheets: Record<string, Trip[]>;
  activeSheet: string;
};

export type FilterState = {
  start: string;
  end: string;
  turno: string;
  letra: string;
  status: string;
  local: string;
  search: string;
};

export type Kpis = {
  total: number;
  containers: number;
  avgDaily: number;
  activeDays: number;
  compliancePct: number | null;
  avgActual: number | null;
  avgPlanned: number | null;
  occurrences: number;
  occurrencesPct: number;
};
