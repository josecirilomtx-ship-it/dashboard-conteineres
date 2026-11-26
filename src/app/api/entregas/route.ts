import { google } from "googleapis";
import { getSession } from "@/lib/auth";
import { parseWorkbook } from "@/lib/spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SCOPES = ["https://www.googleapis.com/auth/drive.readonly"];
const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

type DriveFile = {
  id?: string | null;
  name?: string | null;
  mimeType?: string | null;
  modifiedTime?: string | null;
};

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function toArrayBuffer(data: unknown): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  }
  return new TextEncoder().encode(String(data)).buffer;
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Variável de ambiente ${name} não configurada no servidor.`);
  }
  return value;
}

function normalizePrivateKey(value: string): string {
  const trimmed = value.trim();
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1).trim()
      : trimmed;

  return unquoted
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\r\n?/g, "\n");
}

async function loadDriveDataset(): Promise<Response> {
  try {
    const clientEmail = requiredEnv("GOOGLE_CLIENT_EMAIL");
    const privateKey = normalizePrivateKey(requiredEnv("GOOGLE_PRIVATE_KEY"));

    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
      scopes: SCOPES,
    });

    const drive = google.drive({ version: "v3", auth });
    const fileId = process.env.DRIVE_FILE_ID?.trim();
    const fileName = process.env.DRIVE_FILE_NAME?.trim() || "BD_Entregas.csv";

    let file: DriveFile | undefined;

    if (fileId) {
      const found = await drive.files.get({
        fileId,
        fields: "id,name,mimeType,modifiedTime",
        supportsAllDrives: true,
      });
      file = found.data as DriveFile;
    } else {
      const found = await drive.files.list({
        q: `name = '${escapeDriveQuery(fileName)}' and trashed = false`,
        pageSize: 10,
        fields: "files(id,name,mimeType,modifiedTime)",
        orderBy: "modifiedTime desc",
        includeItemsFromAllDrives: true,
        supportsAllDrives: true,
      });
      file = found.data.files?.[0] as DriveFile | undefined;
    }

    if (!file?.id) {
      return jsonError(`Arquivo "${fileId ?? fileName}" não encontrado no Google Drive.`, 404);
    }

    const isGoogleSheet = file.mimeType === "application/vnd.google-apps.spreadsheet";
    const downloaded = isGoogleSheet
      ? await drive.files.export(
          { fileId: file.id, mimeType: "text/csv" },
          { responseType: "arraybuffer" },
        )
      : await drive.files.get(
          { fileId: file.id, alt: "media", supportsAllDrives: true },
          { responseType: "arraybuffer" },
        );

    const resolvedName = file.name || fileName;
    const dataset = await parseWorkbook(toArrayBuffer(downloaded.data), resolvedName);

    return Response.json(
      {
        ...dataset,
        source: {
          fileId: file.id,
          fileName: resolvedName,
          mimeType: file.mimeType ?? null,
          driveModifiedTime: file.modifiedTime ?? null,
          syncedAt: new Date().toISOString(),
        },
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (cause) {
    console.error("[api/entregas] Falha ao sincronizar com o Google Drive:", cause);
    const message = cause instanceof Error ? cause.message : "Erro desconhecido ao acessar o Google Drive.";
    return jsonError(message, 500);
  }
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return jsonError("Não autenticado", 401);
  }
  return loadDriveDataset();
}

export async function POST() {
  const session = await getSession();
  if (!session) {
    return jsonError("Não autenticado", 401);
  }
  // Usuários autenticados (master e viewer) podem forçar a sincronização.
  return loadDriveDataset();
}
