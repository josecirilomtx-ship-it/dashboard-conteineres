import type { FilterState, Kpis, Trip } from "@/lib/types";
import { formatDateBR, pad2, todayKey } from "@/lib/format";

export const EMPTY_FILTERS: FilterState = {
  start: "",
  end: "",
  turno: "",
  letra: "",
  status: "",
  local: "",
  search: "",
};

export function defaultFilters(date = new Date()): FilterState {
  const day = todayKey(date);
  return { ...EMPTY_FILTERS, start: day, end: day };
}

export function applyFilters(trips: Trip[], filters: FilterState): Trip[] {
  const term = filters.search.trim().toLocaleLowerCase("pt-BR");

  return trips.filter((trip) => {
    if (filters.start && (!trip.dataKey || trip.dataKey < filters.start)) return false;
    if (filters.end && (!trip.dataKey || trip.dataKey > filters.end)) return false;
    if (filters.turno && trip.turno !== filters.turno) return false;
    if (filters.letra && trip.letra !== filters.letra) return false;
    if (filters.status && trip.status !== filters.status) return false;
    if (filters.local && trip.local !== filters.local) return false;

    if (term) {
      const haystack = [
        trip.motorista,
        trip.cavalo,
        trip.carreta,
        trip.cntr,
        trip.viagem,
        trip.codMotorista,
      ]
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      if (!haystack.includes(term)) return false;
    }

    return true;
  });
}

export function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "pt-BR", { numeric: true }),
  );
}

export function driverKeyOf(driver: { motorista: string; codMotorista: string }): string {
  return driver.codMotorista.trim() || driver.motorista.trim() || "Não informado";
}

/** Média de horários (HH:mm), com média circular quando há valores próximos à meia-noite. */
export function averageClockTime(values: string[]): string | null {
  const minutesList = values
    .map((value) => parseClockMinutes(value))
    .filter((value): value is number => value !== null);
  if (minutesList.length === 0) return null;

  let sinSum = 0;
  let cosSum = 0;
  minutesList.forEach((minutes) => {
    const angle = (minutes * 2 * Math.PI) / 1440;
    sinSum += Math.sin(angle);
    cosSum += Math.cos(angle);
  });

  const minutes =
    Math.abs(sinSum) < 1e-9 && Math.abs(cosSum) < 1e-9
      ? Math.round(minutesList.reduce((sum, value) => sum + value, 0) / minutesList.length) % 1440
      : Math.round((((Math.atan2(sinSum, cosSum) * 1440) / (2 * Math.PI)) % 1440 + 1440) % 1440) % 1440;

  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

export function getDateBounds(trips: Trip[]): { min: string; max: string } {
  const dates = trips.map((trip) => trip.dataKey).filter(Boolean).sort();
  return { min: dates[0] ?? "", max: dates[dates.length - 1] ?? "" };
}

export type ShiftGroup = "06h" | "18h";

export function shiftGroupOf(turno: string): ShiftGroup | null {
  const digits = turno.replace(/\D/g, "").padStart(4, "0");
  if (digits === "0612" || digits === "1218") return "06h";
  if (digits === "1800" || digits === "0006") return "18h";
  return null;
}

function parseClockMinutes(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

const DAY_MS = 86_400_000;

function shiftDateKey(dateKey: string, offsetDays: number): string {
  const timestamp = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(timestamp)) return dateKey;
  return new Date(timestamp + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

type ShiftWindow = {
  shiftDate: string;
  windowEndDate: string;
  minutesFromStart: number;
  tripTimestamp: number;
};

function shiftWindowOf(shiftGroup: ShiftGroup, dateKey: string, clockMinutes: number): ShiftWindow | null {
  const base = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(base)) return null;

  if (shiftGroup === "06h") {
    if (clockMinutes < 6 * 60 || clockMinutes >= 18 * 60) return null;
    return {
      shiftDate: dateKey,
      windowEndDate: dateKey,
      minutesFromStart: clockMinutes - 6 * 60,
      tripTimestamp: base + clockMinutes * 60_000,
    };
  }

  if (clockMinutes >= 18 * 60) {
    return {
      shiftDate: dateKey,
      windowEndDate: shiftDateKey(dateKey, 1),
      minutesFromStart: clockMinutes - 18 * 60,
      tripTimestamp: base + clockMinutes * 60_000,
    };
  }

  if (clockMinutes < 6 * 60) {
    const shiftDate = shiftDateKey(dateKey, -1);
    return {
      shiftDate,
      windowEndDate: dateKey,
      minutesFromStart: clockMinutes + 1440 - 18 * 60,
      tripTimestamp: base - DAY_MS + (clockMinutes + 1440) * 60_000,
    };
  }

  return null;
}

export type FirstTripRow = {
  key: string;
  motorista: string;
  codMotorista: string;
  letra: string;
  turno: string;
  shiftGroup: ShiftGroup;
  shiftDate: string;
  windowEndDate: string;
  tripDate: string;
  time: string;
  clockMinutes: number;
  minutesFromStart: number;
  tripTimestamp: number;
  deliveryTime: string;
  deliveryDate: string;
  deliveryMinutesFromStart: number;
  deliveryTimestamp: number;
  cavalo: string;
  viagem: string;
  trips: number;
};

export function firstTripsByDriver(trips: Trip[]): FirstTripRow[] {
  const groups = new Map<string, FirstTripRow>();

  trips.forEach((trip) => {
    const shiftGroup = shiftGroupOf(trip.turno);
    const clockMinutes = parseClockMinutes(trip.saida);
    if (!shiftGroup || clockMinutes === null || !trip.dataKey) return;

    const window = shiftWindowOf(shiftGroup, trip.dataKey, clockMinutes);
    if (!window) return;

    const retornoMinutes = parseClockMinutes(trip.retorno);
    const deliveryClock = retornoMinutes ?? clockMinutes;
    const adjustedDeliveryClock = deliveryClock < clockMinutes ? deliveryClock + 1440 : deliveryClock;
    const deliveryTimestampRaw =
      Date.parse(`${trip.dataKey}T00:00:00Z`) + adjustedDeliveryClock * 60_000;
    const shiftStartTimestamp =
      Date.parse(`${window.shiftDate}T00:00:00Z`) +
      (shiftGroup === "06h" ? 6 * 60 : 18 * 60) * 60_000;
    const boundaryTimestamp =
      Date.parse(`${window.windowEndDate}T00:00:00Z`) +
      (shiftGroup === "06h" ? 18 * 60 : 6 * 60) * 60_000;
    const withinWindow =
      Number.isFinite(deliveryTimestampRaw) && deliveryTimestampRaw <= boundaryTimestamp;
    const deliveryTimestamp = withinWindow ? deliveryTimestampRaw : window.tripTimestamp;
    const deliveryTime = withinWindow
      ? retornoMinutes !== null
        ? trip.retorno
        : trip.saida
      : trip.saida;
    const deliveryMinutesFromStart = Math.max(
      0,
      Math.round((deliveryTimestamp - shiftStartTimestamp) / 60_000),
    );

    const driverKey = driverKeyOf(trip);
    const key = `${driverKey}|${shiftGroup}|${window.shiftDate}`;
    const current = groups.get(key);

    if (!current) {
      groups.set(key, {
        key,
        motorista: trip.motorista.trim() || "Não informado",
        codMotorista: trip.codMotorista.trim(),
        letra: trip.letra.trim(),
        turno: trip.turno.trim(),
        shiftGroup,
        shiftDate: window.shiftDate,
        windowEndDate: window.windowEndDate,
        tripDate: trip.dataKey,
        time: trip.saida,
        clockMinutes,
        minutesFromStart: window.minutesFromStart,
        tripTimestamp: window.tripTimestamp,
        deliveryTime,
        deliveryDate: trip.dataKey,
        deliveryMinutesFromStart,
        deliveryTimestamp,
        cavalo: trip.cavalo.trim(),
        viagem: trip.viagem.trim(),
        trips: 1,
      });
      return;
    }

    current.trips += 1;

    if (window.tripTimestamp < current.tripTimestamp) {
      current.tripDate = trip.dataKey;
      current.time = trip.saida;
      current.clockMinutes = clockMinutes;
      current.minutesFromStart = window.minutesFromStart;
      current.tripTimestamp = window.tripTimestamp;
      current.turno = trip.turno.trim();
      current.letra = trip.letra.trim();
      current.cavalo = trip.cavalo.trim();
      current.viagem = trip.viagem.trim();
    }

    if (deliveryTimestamp > current.deliveryTimestamp) {
      current.deliveryTime = deliveryTime;
      current.deliveryDate = trip.dataKey;
      current.deliveryMinutesFromStart = deliveryMinutesFromStart;
      current.deliveryTimestamp = deliveryTimestamp;
    }
  });

  return Array.from(groups.values()).sort(
    (a, b) =>
      b.shiftDate.localeCompare(a.shiftDate) ||
      (a.shiftGroup === b.shiftGroup ? 0 : a.shiftGroup === "06h" ? -1 : 1) ||
      a.minutesFromStart - b.minutesFromStart ||
      a.tripTimestamp - b.tripTimestamp ||
      a.motorista.localeCompare(b.motorista, "pt-BR"),
  );
}

export function shiftStartDateOf(trip: Trip): string | null {
  const shiftGroup = shiftGroupOf(trip.turno);
  const clockMinutes = parseClockMinutes(trip.saida);
  if (!shiftGroup || clockMinutes === null || !trip.dataKey) return null;
  return shiftWindowOf(shiftGroup, trip.dataKey, clockMinutes)?.shiftDate ?? null;
}

export type DeliveryGapRow = {
  key: string;
  motorista: string;
  codMotorista: string;
  letra: string;
  turno: string;
  averageGap: number | null;
  totalGap: number;
  gaps: number;
  trips: number;
};

const GAP_TURNO_ORDER = ["00X06", "06X12", "12X18", "18X00"];

type WindowedTrip = Trip & { shiftDate: string; tripTimestamp: number };

function toWindowedTrip(trip: Trip): WindowedTrip | null {
  const shiftGroup = shiftGroupOf(trip.turno);
  const clockMinutes = parseClockMinutes(trip.saida);
  if (!shiftGroup || clockMinutes === null || !trip.dataKey) return null;

  const window = shiftWindowOf(shiftGroup, trip.dataKey, clockMinutes);
  if (!window) return null;
  return { ...trip, shiftDate: window.shiftDate, tripTimestamp: window.tripTimestamp };
}

function deliveryGaps(entries: WindowedTrip[]): number[] {
  const ordered = [...entries].sort((a, b) => a.tripTimestamp - b.tripTimestamp);
  const gaps: number[] = [];

  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const current = ordered[index];
    if (previous.shiftDate !== current.shiftDate) continue;

    const saida = parseClockMinutes(previous.saida);
    const retorno = parseClockMinutes(previous.retorno);
    if (saida === null || retorno === null) continue;

    const retornoMinutes = retorno < saida ? retorno + 1440 : retorno;
    const returnTimestamp = previous.tripTimestamp + (retornoMinutes - saida) * 60_000;
    const gap = (current.tripTimestamp - returnTimestamp) / 60_000;
    if (gap > 0 && gap < 720) gaps.push(gap);
  }

  return gaps;
}

export function averageDeliveryGaps(trips: Trip[]): DeliveryGapRow[] {
  const groups = new Map<string, { row: DeliveryGapRow; entries: WindowedTrip[] }>();

  trips.forEach((trip) => {
    const entry = toWindowedTrip(trip);
    if (!entry || !trip.turno.trim()) return;

    const driverKey = driverKeyOf(trip);
    const key = `${driverKey}|${trip.turno.trim()}|${trip.letra.trim()}`;
    const group = groups.get(key) ?? {
      row: {
        key,
        motorista: trip.motorista.trim() || "Não informado",
        codMotorista: trip.codMotorista.trim(),
        letra: trip.letra.trim(),
        turno: trip.turno.trim(),
        averageGap: null,
        totalGap: 0,
        gaps: 0,
        trips: 0,
      },
      entries: [],
    };

    group.row.trips += 1;
    group.entries.push(entry);
    groups.set(key, group);
  });

  const rows = Array.from(groups.values()).map(({ row, entries }) => {
    const gaps = deliveryGaps(entries);
    row.gaps = gaps.length;
    row.totalGap = gaps.reduce((sum, value) => sum + value, 0);
    row.averageGap = gaps.length ? Math.round(row.totalGap / gaps.length) : null;
    return row;
  });

  const rank = (turno: string) => {
    const index = GAP_TURNO_ORDER.findIndex((item) => item === turno.toLocaleUpperCase("pt-BR"));
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };

  return rows.sort(
    (a, b) =>
      rank(a.turno) - rank(b.turno) ||
      a.letra.localeCompare(b.letra, "pt-BR") ||
      a.motorista.localeCompare(b.motorista, "pt-BR"),
  );
}

export function computeKpis(trips: Trip[]): Kpis {
  const total = trips.length;
  const containers = new Set(trips.map((trip) => trip.cntr).filter(Boolean)).size;
  const activeDays = new Set(trips.map((trip) => trip.dataKey).filter(Boolean)).size;

  const actualValues = trips
    .map((trip) => trip.tempoMedioMin)
    .filter((value): value is number => value !== null && value > 0);
  const plannedValues = trips
    .map((trip) => trip.tempoPrevistoMin)
    .filter((value): value is number => value !== null && value > 0);

  const avgActual = actualValues.length
    ? actualValues.reduce((sum, value) => sum + value, 0) / actualValues.length
    : null;
  const avgPlanned = plannedValues.length
    ? plannedValues.reduce((sum, value) => sum + value, 0) / plannedValues.length
    : null;

  let compliancePct: number | null = null;
  if (avgActual !== null && avgPlanned !== null && avgPlanned > 0) {
    compliancePct = Math.min(100, Math.round((avgPlanned / avgActual) * 100));
  }

  const occurrences = trips.filter((trip) => trip.ocorrencia.trim().length > 0).length;

  return {
    total,
    containers,
    avgDaily: activeDays > 0 ? total / activeDays : 0,
    activeDays,
    compliancePct,
    avgActual,
    avgPlanned,
    occurrences,
    occurrencesPct: total > 0 ? (occurrences / total) * 100 : 0,
  };
}

export type CountPoint = { name: string; value: number };

export function countBy(trips: Trip[], key: keyof Trip, order?: string[]): CountPoint[] {
  const counts = new Map<string, number>();
  trips.forEach((trip) => {
    const name = String(trip[key] ?? "").trim() || "Não informado";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });

  const normalize = (value: string) => value.replace(/\s/g, "").toLocaleUpperCase("pt-BR");
  const rank = (name: string) => {
    if (!order) return -1;
    const index = order.findIndex((item) => normalize(item) === normalize(name));
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };

  return Array.from(counts, ([name, value]) => ({ name, value })).sort(
    (a, b) => rank(a.name) - rank(b.name) || b.value - a.value || a.name.localeCompare(b.name, "pt-BR"),
  );
}

const DELIVERY_SHIFT_ORDER = ["00x06", "06x12", "12x18", "18x00"] as const;

export function deliveriesByShift(trips: Trip[]): CountPoint[] {
  const counts = new Map<string, number>();

  trips.forEach((trip) => {
    const digits = trip.turno.replace(/\D/g, "");
    const shift = DELIVERY_SHIFT_ORDER.find((item) => item.replace(/\D/g, "") === digits);
    if (!shift) return;
    counts.set(shift, (counts.get(shift) ?? 0) + 1);
  });

  return DELIVERY_SHIFT_ORDER.map((name) => ({ name, value: counts.get(name) ?? 0 }));
}

export function topOccurrences(trips: Trip[], limit = 5): CountPoint[] {
  return countBy(
    trips.filter((trip) => trip.ocorrencia.trim().length > 0),
    "ocorrencia",
  ).slice(0, limit);
}

export function locationShares(trips: Trip[]): CountPoint[] {
  const total = trips.length;
  return countBy(trips, "local").map((item) => ({
    name: item.name,
    value: total > 0 ? (item.value / total) * 100 : 0,
  }));
}

export type DailyPoint = {
  date: string;
  label: string;
  viagens: number;
  media7: number;
  [material: string]: string | number;
};

export function dailySeries(trips: Trip[]): { data: DailyPoint[]; materiais: string[] } {
  const materiais = uniqueSorted(trips.map((trip) => trip.material || "Não informado")).filter(
    (material) => !["date", "label", "viagens", "media7"].includes(material),
  );

  const counts = new Map<string, number>();
  const byMaterial = new Map<string, Map<string, number>>();
  trips.forEach((trip) => {
    if (!trip.dataKey) return;
    counts.set(trip.dataKey, (counts.get(trip.dataKey) ?? 0) + 1);

    const material = trip.material || "Não informado";
    const perDate = byMaterial.get(trip.dataKey) ?? new Map<string, number>();
    perDate.set(material, (perDate.get(material) ?? 0) + 1);
    byMaterial.set(trip.dataKey, perDate);
  });

  const dates = Array.from(counts.keys()).sort();
  if (dates.length === 0) return { data: [], materiais: [] };

  const first = Date.parse(`${dates[0]}T00:00:00Z`);
  const last = Date.parse(`${dates[dates.length - 1]}T00:00:00Z`);
  const allDates: string[] = [];
  for (let timestamp = first; timestamp <= last; timestamp += 86_400_000) {
    allDates.push(new Date(timestamp).toISOString().slice(0, 10));
  }

  const data = allDates.map((date, index) => {
    const window = allDates.slice(Math.max(0, index - 6), index + 1);
    const average = window.reduce((sum, item) => sum + (counts.get(item) ?? 0), 0) / window.length;
    const point: DailyPoint = {
      date,
      label: formatDateBR(date).slice(0, 5),
      viagens: counts.get(date) ?? 0,
      media7: Math.round(average * 10) / 10,
    };
    materiais.forEach((material) => {
      point[material] = byMaterial.get(date)?.get(material) ?? 0;
    });
    return point;
  });

  return { data, materiais };
}

export type StackedPoint = { letra: string; total: number; [turno: string]: string | number };

export function stackedByLetraTurno(trips: Trip[]): { data: StackedPoint[]; turnos: string[] } {
  const turnos = uniqueSorted(trips.map((trip) => trip.turno)).filter(
    (turno) => turno !== "letra" && turno !== "total",
  );
  const letras = uniqueSorted(trips.map((trip) => trip.letra));

  const data: StackedPoint[] = letras.map((letra) => {
    const point: StackedPoint = { letra: letra || "Não informado", total: 0 };
    turnos.forEach((turno) => {
      point[turno] = 0;
    });
    return point;
  });

  const indexByLetra = new Map(data.map((point, index) => [point.letra, index]));

  trips.forEach((trip) => {
    const letra = trip.letra || "Não informado";
    const index = indexByLetra.get(letra);
    if (index === undefined) return;
    data[index].total += 1;
    if (trip.turno) {
      const current = Number(data[index][trip.turno] ?? 0);
      data[index][trip.turno] = current + 1;
    }
  });

  return { data, turnos };
}

const MATERIAL_ORDER = [
  { key: "calcario", label: "Calcário" },
  { key: "calcitico", label: "Calcítico" },
  { key: "dolomitico", label: "Dolomítico" },
  { key: "aluminio", label: "Alumínio" },
  { key: "dunito", label: "Dunito" },
];

function normalizeMaterialKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export type MaterialTime = { key: string; label: string; averageMin: number | null; trips: number };

export function averageTimeByMaterial(trips: Trip[]): MaterialTime[] {
  const groups = new Map<string, { label: string; total: number; count: number; trips: number }>();

  trips.forEach((trip) => {
    const key = normalizeMaterialKey(trip.material);
    const label = trip.material.trim() || "Não informado";
    const group = groups.get(key) ?? { label, total: 0, count: 0, trips: 0 };
    group.trips += 1;
    if (trip.tempoMedioMin !== null && trip.tempoMedioMin > 0) {
      group.total += trip.tempoMedioMin;
      group.count += 1;
    }
    groups.set(key, group);
  });

  const orderedKeys = [
    ...MATERIAL_ORDER.map((material) => material.key),
    ...Array.from(groups.keys())
      .filter((key) => !MATERIAL_ORDER.some((material) => material.key === key))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
  ];

  return orderedKeys.map((key) => {
    const group = groups.get(key);
    const preset = MATERIAL_ORDER.find((material) => material.key === key);
    return {
      key,
      label: preset?.label ?? group?.label ?? key,
      averageMin: group && group.count > 0 ? group.total / group.count : null,
      trips: group?.trips ?? 0,
    };
  });
}

export type MaterialCount = { key: string; label: string; containers: number };

export function containersByMaterial(trips: Trip[]): MaterialCount[] {
  const groups = new Map<string, { label: string; containers: Set<string> }>();

  trips.forEach((trip) => {
    if (!trip.cntr.trim()) return;
    const key = normalizeMaterialKey(trip.material);
    const label = trip.material.trim() || "Não informado";
    const group = groups.get(key) ?? { label, containers: new Set<string>() };
    group.containers.add(trip.cntr.trim());
    groups.set(key, group);
  });

  const orderedKeys = [
    ...MATERIAL_ORDER.map((material) => material.key),
    ...Array.from(groups.keys())
      .filter((key) => !MATERIAL_ORDER.some((material) => material.key === key))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
  ].filter((key) => groups.has(key));

  return orderedKeys.map((key) => ({
    key,
    label: MATERIAL_ORDER.find((material) => material.key === key)?.label ?? groups.get(key)!.label,
    containers: groups.get(key)!.containers.size,
  }));
}

export type RankItem = {
  key: string;
  label: string;
  extra: string;
  trips: number;
  occurrences: number;
  share: number;
  workedMinutes: number;
  idleMinutes: number;
};

export function buildRanking(
  trips: Trip[],
  keyOf: (trip: Trip) => string,
  extraOf?: (trip: Trip) => string,
): RankItem[] {
  const groups = new Map<
    string,
    { trips: number; occurrences: number; extra: string; workedMinutes: number; entries: WindowedTrip[] }
  >();

  trips.forEach((trip) => {
    const key = keyOf(trip).trim() || "Não informado";
    const group = groups.get(key) ?? {
      trips: 0,
      occurrences: 0,
      extra: "",
      workedMinutes: 0,
      entries: [],
    };
    group.trips += 1;
    if (trip.ocorrencia.trim()) group.occurrences += 1;
    if (trip.tempoMedioMin !== null && trip.tempoMedioMin > 0) {
      group.workedMinutes += trip.tempoMedioMin;
    }
    const entry = toWindowedTrip(trip);
    if (entry) group.entries.push(entry);
    if (!group.extra && extraOf) group.extra = extraOf(trip).trim();
    groups.set(key, group);
  });

  const total = trips.length;
  return Array.from(groups, ([key, group]) => ({
    key,
    label: key,
    extra: group.extra,
    trips: group.trips,
    occurrences: group.occurrences,
    share: total > 0 ? (group.trips / total) * 100 : 0,
    workedMinutes: Math.round(group.workedMinutes),
    idleMinutes: Math.round(deliveryGaps(group.entries).reduce((sum, value) => sum + value, 0)),
  })).sort((a, b) => b.trips - a.trips || a.label.localeCompare(b.label, "pt-BR"));
}

export function isLate(trip: Trip): boolean {
  return (
    trip.tempoMedioMin !== null &&
    trip.tempoPrevistoMin !== null &&
    trip.tempoMedioMin > trip.tempoPrevistoMin
  );
}
