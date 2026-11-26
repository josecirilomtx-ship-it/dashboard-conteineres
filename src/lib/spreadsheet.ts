import type { Dataset, Trip } from "@/lib/types";
import { pad2 } from "@/lib/format";

type ColumnKey =
  | "data"
  | Exclude<
      keyof Trip,
      "id" | "sheet" | "row" | "dataKey" | "dataTimestamp" | "tempoMedioMin" | "tempoPrevistoMin"
    >
  | "tempoMedio"
  | "tempoPrevisto";

const ALIASES: Record<ColumnKey, string[]> = {
  data: ["data", "date", "dt", "dataentrega", "datalancamento"],
  letra: ["letra", "turma", "equipe"],
  turno: ["turno", "shift"],
  motorista: ["motorista", "nomemotorista", "driver", "nomedoentregador"],
  codMotorista: ["codmotorista", "codigomotorista", "codigodomotorista", "codmotor"],
  cte: ["cte", "ct-e", "conhecimentodetransporte"],
  notaFiscal: ["notafiscal", "numeronotafiscal", "nnotafiscal", "nf"],
  cntr: ["numerocntr", "numcntr", "cntr", "numerocontainer", "container"],
  material: ["material", "produto", "tipomaterial"],
  local: ["local", "origem", "destino", "unidade", "planta", "localentrega"],
  carreta: ["carreta", "reboque", "semirreboque"],
  cavalo: ["cavalo", "placa", "placacavalo", "trator"],
  status: ["status", "situacao", "statusentrega"],
  saida: ["saida", "horasaida", "departure"],
  retorno: ["retorno", "horaretorno", "chegada", "arrival"],
  tempoMedio: ["tempomedio", "mediotempo", "tempo"],
  tempoPrevisto: ["tempoprevisto", "previsto", "tempoprev"],
  viagem: ["viagem", "numeroviagem", "idviagem"],
  ocorrencia: ["ocorrencia", "ocorrencias", "observacao", "obs", "occurrence"],
  outros: ["outros", "outro"],
  litros: ["litros", "litro"],
  horimetro: ["horimetro", "horas"],
  km: ["km", "quilometros", "quilometragem"],
};

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function columnKeyFromHeader(value: string): ColumnKey | null {
  const normalized = normalizeHeader(value);
  if (!normalized) return null;
  for (const key of Object.keys(ALIASES) as ColumnKey[]) {
    if (ALIASES[key].includes(normalized)) return key;
  }
  return null;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value).trim();
}

function excelSerialToDate(serial: number): Date {
  // Excel considers 1900 a leap year; the 1899-12-30 offset corrects it.
  const days = Math.floor(serial);
  const fraction = serial - days;
  return new Date(Date.UTC(1899, 11, 30) + days * 86_400_000 + Math.round(fraction * 86_400_000));
}

function dateKeyFrom(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

type DateOrder = "dm" | "md";

function parseDateValue(value: unknown, order: DateOrder = "dm"): { key: string; timestamp: number } | null {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const key = dateKeyFrom(value);
    return { key, timestamp: Date.parse(`${key}T00:00:00Z`) };
  }

  if (typeof value === "number") {
    if (value > 1 && value < 80_000) {
      const date = excelSerialToDate(value);
      const key = dateKeyFrom(date);
      return { key, timestamp: Date.parse(`${key}T00:00:00Z`) };
    }
    return null;
  }

  const text = cellToString(value);
  if (!text) return null;

  const serialMatch = text.match(/^\d{5}(?:\.\d+)?$/);
  if (serialMatch) {
    const date = excelSerialToDate(Number(text));
    const key = dateKeyFrom(date);
    return { key, timestamp: Date.parse(`${key}T00:00:00Z`) };
  }

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const key = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const timestamp = Date.parse(`${key}T00:00:00Z`);
    return Number.isNaN(timestamp) ? null : { key, timestamp };
  }

  const brMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brMatch) {
    const first = Number(brMatch[1]);
    const second = Number(brMatch[2]);
    const day = order === "md" ? second : first;
    const month = order === "md" ? first : second;
    const key = `${brMatch[3]}-${pad2(month)}-${pad2(day)}`;
    const timestamp = Date.parse(`${key}T00:00:00Z`);
    return Number.isNaN(timestamp) ? null : { key, timestamp };
  }

  const shortMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (shortMatch) {
    const first = Number(shortMatch[1]);
    const second = Number(shortMatch[2]);
    const year = 2000 + Number(shortMatch[3]);
    const resolvedOrder: DateOrder = first > 12 ? "dm" : second > 12 ? "md" : order;
    const day = resolvedOrder === "md" ? second : first;
    const month = resolvedOrder === "md" ? first : second;
    const key = `${year}-${pad2(month)}-${pad2(day)}`;
    const timestamp = Date.parse(`${key}T00:00:00Z`);
    if (!Number.isNaN(timestamp) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { key, timestamp };
    }
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const key = dateKeyFrom(parsed);
    return { key, timestamp: Date.parse(`${key}T00:00:00Z`) };
  }

  return null;
}

function minutesToText(total: number): string {
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function parseTimeValue(value: unknown): { text: string; minutes: number | null } {
  if (value === null || value === undefined || value === "") return { text: "", minutes: null };

  if (value instanceof Date) {
    const minutes = value.getHours() * 60 + value.getMinutes();
    return { text: minutesToText(minutes), minutes };
  }

  if (typeof value === "number") {
    let minutes: number;
    if (value > 0 && value < 1) {
      minutes = Math.round(value * 1440);
    } else if (value >= 100) {
      minutes = Math.floor(value / 100) * 60 + (value % 100);
    } else {
      minutes = Math.round(value);
    }
    return { text: minutesToText(minutes), minutes };
  }

  const text = cellToString(value);
  const numericText = text.replace(",", ".");
  if (/^\d+(?:\.\d+)?$/.test(numericText)) {
    return parseTimeValue(Number(numericText));
  }

  const match = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return { text, minutes: null };

  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (mins > 59 || hours > 99) return { text, minutes: null };
  const total = hours * 60 + mins;
  return { text: minutesToText(total), minutes: total };
}

function findHeaderRow(rows: unknown[][]): number {
  let bestIndex = -1;
  let bestScore: number = 0;
  const limit = Math.min(rows.length, 30);

  for (let index = 0; index < limit; index += 1) {
    const score: number = rows[index].reduce((total: number, cell: unknown) => {
      return total + (columnKeyFromHeader(cellToString(cell)) ? 1 : 0);
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestScore >= 3 ? bestIndex : -1;
}

function trimSummary(text: string, max = 140): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function cleanOccurrence(text: string): string {
  // O SharePoint exporta campos de choice como JSON seguido do valor legível.
  const valueMatch = text.match(/"Value"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (!valueMatch) return text;
  try {
    return JSON.parse(`"${valueMatch[1]}"`) as string;
  } catch {
    return valueMatch[1];
  }
}

function decodeCsv(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const utf8 = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
  if (!utf8.includes("\uFFFD")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes).replace(/^\uFEFF/, "");
}

function countOutsideQuotes(text: string, character: string): number {
  let count = 0;
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && char === character) {
      count += 1;
    }
  }
  return count;
}

function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 20).join("\n");
  return [";", ",", "\t", "|"].reduce((best, candidate) =>
    countOutsideQuotes(sample, candidate) > countOutsideQuotes(sample, best) ? candidate : best,
  );
}

function detectDateOrder(matrix: unknown[][]): DateOrder {
  let dayFirst = 0;
  let monthFirst = 0;

  for (const row of matrix.slice(0, 200)) {
    for (const cell of row) {
      const match = cellToString(cell).match(/^(\d{1,2})\/(\d{1,2})\/(?:\d{2}|\d{4})/);
      if (!match) continue;
      const first = Number(match[1]);
      const second = Number(match[2]);
      if (first > 12 && second <= 12) dayFirst += 1;
      if (second > 12 && first <= 12) monthFirst += 1;
    }
  }

  return monthFirst > dayFirst ? "md" : "dm";
}

function parseCsv(text: string, delimiter: string): unknown[][] {
  const rows: unknown[][] = [];
  let row: unknown[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (row.length > 0 || field.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function matrixToTrips(matrix: unknown[][], sheetName: string, dateOrder: DateOrder = "dm"): Trip[] {
  const headerIndex = findHeaderRow(matrix);
  if (headerIndex < 0) return [];

  const columns: Partial<Record<ColumnKey, number>> = {};
  matrix[headerIndex].forEach((cell, index) => {
    const key = columnKeyFromHeader(cellToString(cell));
    if (key && columns[key] === undefined) columns[key] = index;
  });

  const get = (row: unknown[], key: ColumnKey): string => {
    const index = columns[key];
    return index === undefined ? "" : cellToString(row[index]);
  };

  const trips: Trip[] = [];
  for (let rowIndex = headerIndex + 1; rowIndex < matrix.length; rowIndex += 1) {
    const row = matrix[rowIndex];
    if (!row || row.every((cell) => cell === null || cell === undefined || cellToString(cell) === "")) {
      continue;
    }

    const parsedDate = parseDateValue(row[columns.data ?? -1], dateOrder);
    const average = parseTimeValue(row[columns.tempoMedio ?? -1]);
    const planned = parseTimeValue(row[columns.tempoPrevisto ?? -1]);

    trips.push({
      id: `${sheetName}::${rowIndex + 1}`,
      sheet: sheetName,
      row: rowIndex + 1,
      dataKey: parsedDate?.key ?? "",
      dataTimestamp: parsedDate?.timestamp ?? null,
      letra: get(row, "letra").toLocaleUpperCase("pt-BR"),
      turno: get(row, "turno").toLocaleUpperCase("pt-BR"),
      motorista: get(row, "motorista").toLocaleUpperCase("pt-BR"),
      codMotorista: get(row, "codMotorista"),
      cte: get(row, "cte"),
      notaFiscal: get(row, "notaFiscal"),
      cntr: get(row, "cntr").toLocaleUpperCase("pt-BR"),
      material: get(row, "material"),
      local: get(row, "local"),
      carreta: get(row, "carreta").toLocaleUpperCase("pt-BR"),
      cavalo: get(row, "cavalo").toLocaleUpperCase("pt-BR"),
      status: get(row, "status").toLocaleUpperCase("pt-BR"),
      saida: parseTimeValue(row[columns.saida ?? -1]).text,
      retorno: parseTimeValue(row[columns.retorno ?? -1]).text,
      tempoMedioMin: average.minutes,
      tempoPrevistoMin: planned.minutes,
      viagem: get(row, "viagem"),
      ocorrencia: trimSummary(cleanOccurrence(get(row, "ocorrencia"))),
      outros: get(row, "outros"),
      litros: get(row, "litros"),
      horimetro: get(row, "horimetro"),
      km: get(row, "km"),
    });
  }

  return trips;
}

export async function parseWorkbook(data: ArrayBuffer, fileName: string): Promise<Dataset> {
  const sheets: Record<string, Trip[]> = {};

  if (fileName.toLowerCase().endsWith(".csv")) {
    const text = decodeCsv(data);
    const matrix = parseCsv(text, detectDelimiter(text));
    const sheetName = fileName.replace(/\.csv$/i, "") || "CSV";
    const trips = matrixToTrips(matrix, sheetName, detectDateOrder(matrix));
    if (trips.length > 0) sheets[sheetName] = trips;
  } else {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(data, { type: "array", cellDates: false });

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) continue;

      const matrix = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: null,
        raw: true,
      }) as unknown[][];

      const trips = matrixToTrips(matrix, sheetName);
      if (trips.length > 0) sheets[sheetName] = trips;
    }
  }

  const sheetNames = Object.keys(sheets);
  if (sheetNames.length === 0) {
    throw new Error(
      "Nenhuma linha de dados foi encontrada. Verifique se o arquivo possui cabeçalhos como Data, Motorista e Turno.",
    );
  }

  return {
    fileName,
    loadedAt: new Date().toISOString(),
    sheets,
    activeSheet: sheetNames.length === 1 ? sheetNames[0] : "ALL",
  };
}
