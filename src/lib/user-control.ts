import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AuthRole } from "@/lib/types";

/**
 * Persistência best-effort do estado de controle de usuários (sessões ativas e bloqueios).
 *
 * - Com Upstash/Vercel KV configurado: usa o REST endpoint com timeout de 2,5s.
 * - Sem KV: arquivo JSON em /tmp na Vercel (sistema de arquivos do projeto é read-only)
 *   e em ./data no desenvolvimento local.
 * - Nenhuma leitura ou escrita deve lançar erro fatal: emits fallback para memória.
 */

export type StoredSession = {
  sid: string;
  username: string;
  role: AuthRole;
  exp: number;
  loginAt: number;
  lastSeen: number;
};

export type UserControlState = {
  sessions: StoredSession[];
  blocked: string[];
};

type KvConfig = { url: string; token: string };

const KV_KEY = "user-control-state";
const KV_TIMEOUT_MS = 2500;
const CACHE_MAX_AGE_MS = 2000;

const emptyState = (): UserControlState => ({ sessions: [], blocked: [] });

let memoryState: UserControlState = emptyState();
let loadedAt = 0;
let inflightRead: Promise<UserControlState> | null = null;
let pendingWrite: Promise<void> = Promise.resolve();

function clone(state: UserControlState): UserControlState {
  return {
    sessions: state.sessions.map((session) => ({ ...session })),
    blocked: [...state.blocked],
  };
}

function normalize(value: unknown): UserControlState {
  if (!value || typeof value !== "object") return emptyState();
  const raw = value as Record<string, unknown>;

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.flatMap((item): StoredSession[] => {
        if (!item || typeof item !== "object") return [];
        const session = item as Record<string, unknown>;
        if (
          typeof session.sid !== "string" ||
          !session.sid ||
          typeof session.username !== "string" ||
          !session.username ||
          (session.role !== "master" && session.role !== "viewer") ||
          typeof session.exp !== "number"
        ) {
          return [];
        }
        return [
          {
            sid: session.sid,
            username: session.username,
            role: session.role,
            exp: session.exp,
            loginAt: typeof session.loginAt === "number" ? session.loginAt : 0,
            lastSeen: typeof session.lastSeen === "number" ? session.lastSeen : 0,
          },
        ];
      })
    : [];

  const blocked = Array.isArray(raw.blocked)
    ? raw.blocked.filter((item): item is string => typeof item === "string" && item.length > 0)
    : [];

  return { sessions, blocked };
}

function kvConfig(): KvConfig | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() || process.env.KV_REST_API_URL?.trim() || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || process.env.KV_REST_API_TOKEN?.trim() || "";
  return url && token ? { url, token } : null;
}

function stateFilePath(): string {
  return process.env.VERCEL === "1"
    ? "/tmp/user-control.json"
    : path.join(process.cwd(), ".data", "user-control.json");
}

async function readFromKv(config: KvConfig): Promise<UserControlState | null> {
  try {
    const response = await fetch(`${config.url}/get/${KV_KEY}`, {
      headers: { Authorization: `Bearer ${config.token}` },
      signal: AbortSignal.timeout(KV_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as { result?: unknown };
    const result = payload?.result;
    if (typeof result === "string") return normalize(JSON.parse(result));
    return normalize(result);
  } catch {
    return null;
  }
}

async function readFromFile(): Promise<UserControlState | null> {
  try {
    const raw = await readFile(stateFilePath(), "utf8");
    return normalize(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function writeToKv(config: KvConfig, serialized: string): Promise<void> {
  await fetch(`${config.url}/set/${KV_KEY}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: serialized,
    signal: AbortSignal.timeout(KV_TIMEOUT_MS),
    cache: "no-store",
  });
}

async function persistBestEffort(serialized: string): Promise<void> {
  const config = kvConfig();
  if (config) {
    try {
      await writeToKv(config, serialized);
    } catch {
      // KV indisponível: segue com o arquivo local//tmp.
    }
  }

  try {
    const target = stateFilePath();
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, serialized, "utf8");
  } catch {
    // Falha de escrita nunca deve derrubar a requisição.
  }
}

/** Lê o estado com cache curto; nunca lança e nunca bloqueia além do timeout do KV. */
export async function getUserControlState(): Promise<UserControlState> {
  const now = Date.now();
  if (loadedAt > 0 && now - loadedAt < CACHE_MAX_AGE_MS) {
    return clone(memoryState);
  }

  if (!inflightRead) {
    inflightRead = (async () => {
      const config = kvConfig();
      const remote = config ? await readFromKv(config) : null;
      const loaded = remote ?? (await readFromFile());
      if (loaded) memoryState = loaded;
      loadedAt = Date.now();
      return memoryState;
    })().finally(() => {
      inflightRead = null;
    });
  }

  try {
    return clone(await inflightRead);
  } catch {
    return clone(memoryState);
  }
}

let mutationQueue: Promise<unknown> = Promise.resolve();

/** Aplica uma mutação em fila e persiste em segundo plano (sem bloquear a resposta). */
export async function mutateUserControlState<T>(
  mutator: (state: UserControlState) => T,
): Promise<T> {
  const operation = mutationQueue.then(async () => {
    const draft = await getUserControlState();
    const result = mutator(draft);

    memoryState = draft;
    loadedAt = Date.now();
    const serialized = JSON.stringify(draft);
    pendingWrite = pendingWrite
      .then(() => persistBestEffort(serialized))
      .catch(() => undefined);

    return result;
  });

  mutationQueue = operation.then(
    () => undefined,
    () => undefined,
  );
  return operation;
}

export function pruneSessions(state: UserControlState): void {
  const now = Math.floor(Date.now() / 1000);
  state.sessions = state.sessions.filter((session) => session.exp > now);
}
