import { createHash, createHmac, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { AuthRole, AuthUser } from "@/lib/types";
import {
  getUserControlState,
  mutateUserControlState,
  pruneSessions,
} from "@/lib/user-control";
import type { StoredSession } from "@/lib/user-control";

export type Role = AuthRole;
export type SessionUser = AuthUser;

export type Session = SessionUser & {
  sid: string;
  exp: number;
};

type ViewerUser = {
  username: string;
  password: string;
  role: "viewer";
};

export type AdminViewerSession = {
  loginAt: number;
  lastSeen: number;
  exp: number;
};

export type AdminViewer = {
  username: string;
  blocked: boolean;
  active: boolean;
  sessions: AdminViewerSession[];
};

export const SESSION_COOKIE = "multitex_session";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
const SESSION_DEADLINE_MS = 2800;
const LAST_SEEN_THROTTLE_SECONDS = 60;

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** Impede que uma exceção ou espera externa prenda a leitura da sessão. */
async function withDeadline<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
        timer?.unref?.();
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("AUTH_SECRET não configurado no servidor.");
  }
  return secret;
}

function getSecretOrNull(): string | null {
  return process.env.AUTH_SECRET?.trim() || null;
}

function safeTextEquals(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

function matchesSha256(password: string, hashHex: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(hashHex)) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = createHash("sha256").update(password, "utf8").digest();
  return timingSafeEqual(actual, expected);
}

function verifyPassword(password: string, stored: string): boolean {
  const value = stored.trim();
  if (!value) return false;

  if (value.startsWith("scrypt$")) {
    const [, saltHex, hashHex, ...extra] = value.split("$");
    if (!saltHex || !hashHex || extra.length > 0) return false;
    try {
      const salt = Buffer.from(saltHex, "hex");
      const expected = Buffer.from(hashHex, "hex");
      if (!salt.length || !expected.length) return false;
      const actual = scryptSync(password, salt, expected.length);
      return timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  }

  if (value.startsWith("sha256$") || value.startsWith("sha256:")) {
    return matchesSha256(password, value.slice(7));
  }

  // Hash SHA-256 sem prefixo, quando informado apenas como 64 caracteres hexadecimais.
  if (/^[a-f0-9]{64}$/i.test(value)) {
    return matchesSha256(password, value);
  }

  return safeTextEquals(password, value);
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2) return trimmed;

  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if ((first === "'" && last === "'") || (first === '"' && last === '"')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseViewerUsers(): ViewerUser[] {
  const raw = stripOuterQuotes(process.env.VIEWER_USERS_JSON ?? "");
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry): ViewerUser[] => {
      if (!entry || typeof entry !== "object") return [];
      const item = entry as Record<string, unknown>;
      const username = typeof item.username === "string" ? item.username.trim() : "";
      const password =
        typeof item.passwordHash === "string"
          ? item.passwordHash
          : typeof item.password === "string"
            ? item.password
            : "";
      const role = typeof item.role === "string" ? item.role : "";
      if (!username || !password || role !== "viewer") return [];
      return [{ username, password, role: "viewer" }];
    });
  } catch {
    console.error("[auth] VIEWER_USERS_JSON inválido; nenhum usuário viewer será aceito.");
    return [];
  }
}

export async function authenticate(username: string, password: string): Promise<SessionUser | null> {
  try {
    const cleanUsername = username.trim();
    const cleanPassword = password.trim();
    const state = await getUserControlState();

    const masterUser = process.env.MASTER_USER?.trim();
    if (masterUser && safeTextEquals(cleanUsername, masterUser)) {
      const stored = process.env.MASTER_PASSWORD_HASH?.trim() || process.env.MASTER_PASSWORD?.trim() || "";
      if (verifyPassword(cleanPassword, stored)) {
        return { username: masterUser, role: "master" };
      }
    }

    for (const viewer of parseViewerUsers()) {
      if (state.blocked.includes(viewer.username)) continue;
      if (safeTextEquals(cleanUsername, viewer.username) && verifyPassword(cleanPassword, viewer.password)) {
        return { username: viewer.username, role: viewer.role };
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function signSession(user: SessionUser): Promise<string> {
  const now = nowSeconds();
  const exp = now + SESSION_MAX_AGE_SECONDS;
  const sid = randomUUID();
  const payload: Session = {
    username: user.username,
    role: user.role,
    sid,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", getSecret()).update(encoded).digest("base64url");

  const session: StoredSession = {
    sid,
    username: user.username,
    role: user.role,
    exp,
    loginAt: now,
    lastSeen: now,
  };
  await mutateUserControlState((state) => {
    pruneSessions(state);
    state.sessions = state.sessions.filter((item) => item.sid !== sid);
    state.sessions.push(session);
  });

  return `${encoded}.${signature}`;
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  try {
    const secret = getSecretOrNull();
    if (!secret) return null;

    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, signature] = parts;
    if (!encoded || !signature) return null;

    const expected = createHmac("sha256", secret).update(encoded).digest();
    const provided = Buffer.from(signature, "base64url");
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return null;
    }

    const payload: unknown = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return null;

    const { username, role, sid, exp } = payload as Record<string, unknown>;
    if (
      typeof username !== "string" ||
      !username ||
      (role !== "master" && role !== "viewer") ||
      typeof sid !== "string" ||
      !sid ||
      typeof exp !== "number" ||
      !Number.isFinite(exp) ||
      exp <= nowSeconds()
    ) {
      return null;
    }

    // O token assinado é a fonte da verdade. Em serverless, cada instância tem
    // o seu próprio /tmp e a escrita em segundo plano pode não chegar antes da
    // próxima requisição; exigir o registo local faria o login "preso".
    let active: StoredSession | undefined;
    if (role === "viewer") {
      const state = await getUserControlState();
      if (state.blocked.includes(username)) return null;
      active = state.sessions.find((session) => session.sid === sid);
    }

    if (active && (active.username !== username || active.role !== role || active.exp !== exp)) {
      return null;
    }

    // Re-registro best-effort apenas para o painel administrativo.
    if (!active) {
      const now = nowSeconds();
      void mutateUserControlState((draft) => {
        if (!draft.sessions.some((session) => session.sid === sid)) {
          draft.sessions.push({ sid, username, role, exp, loginAt: now, lastSeen: now });
        }
      }).catch(() => undefined);
    } else if (nowSeconds() - active.lastSeen > LAST_SEEN_THROTTLE_SECONDS) {
      const lastSeen = nowSeconds();
      void mutateUserControlState((draft) => {
        const found = draft.sessions.find((session) => session.sid === sid);
        if (found) found.lastSeen = lastSeen;
      }).catch(() => undefined);
    }

    return { username, role, sid, exp };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  return withDeadline(readSession(), SESSION_DEADLINE_MS, null);
}

async function readSession(): Promise<Session | null> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE,
    value: await signSession(user),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    const payload = await verifySessionToken(token);
    if (payload) {
      await mutateUserControlState((state) => {
        state.sessions = state.sessions.filter((session) => session.sid !== payload.sid);
      });
    }
  }

  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

export function publicSessionUser(session: Session): SessionUser {
  return { username: session.username, role: session.role };
}

/** Usuários viewers configurados, com situação de sessão e bloqueio (sem expor senhas). */
export async function listViewerUsers(): Promise<AdminViewer[]> {
  const state = await getUserControlState();
  pruneSessions(state);

  return parseViewerUsers().map((viewer) => {
    const sessions = state.sessions
      .filter((session) => session.role === "viewer" && session.username === viewer.username)
      .map((session) => ({
        loginAt: session.loginAt,
        lastSeen: session.lastSeen,
        exp: session.exp,
      }))
      .sort((a, b) => b.loginAt - a.loginAt);

    return {
      username: viewer.username,
      blocked: state.blocked.includes(viewer.username),
      active: sessions.length > 0,
      sessions,
    };
  });
}

export async function setViewerBlocked(username: string, blocked: boolean): Promise<boolean> {
  const normalized = username.trim();
  const exists = parseViewerUsers().some((viewer) => viewer.username === normalized);
  if (!exists) return false;

  await mutateUserControlState((state) => {
    if (blocked) {
      if (!state.blocked.includes(normalized)) state.blocked.push(normalized);
      state.sessions = state.sessions.filter(
        (session) => !(session.role === "viewer" && session.username === normalized),
      );
    } else {
      state.blocked = state.blocked.filter((item) => item !== normalized);
    }
  });
  return true;
}

export async function forceLogoutViewer(username: string): Promise<number> {
  const normalized = username.trim();
  return mutateUserControlState((state) => {
    const before = state.sessions.length;
    state.sessions = state.sessions.filter(
      (session) => !(session.role === "viewer" && session.username === normalized),
    );
    return before - state.sessions.length;
  });
}
