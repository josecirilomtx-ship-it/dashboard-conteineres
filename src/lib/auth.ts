import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { AuthRole, AuthUser } from "@/lib/types";

export type Role = AuthRole;
export type SessionUser = AuthUser;

export type Session = SessionUser & {
  exp: number;
};

type ViewerUser = {
  username: string;
  password: string;
  role: "viewer";
};

export const SESSION_COOKIE = "multitex_session";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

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

export function authenticate(username: string, password: string): SessionUser | null {
  const masterUser = process.env.MASTER_USER?.trim();
  if (masterUser && safeTextEquals(username, masterUser)) {
    const stored = process.env.MASTER_PASSWORD_HASH?.trim() || process.env.MASTER_PASSWORD?.trim() || "";
    if (verifyPassword(password, stored)) {
      return { username: masterUser, role: "master" };
    }
  }

  for (const viewer of parseViewerUsers()) {
    if (safeTextEquals(username, viewer.username) && verifyPassword(password, viewer.password)) {
      return { username: viewer.username, role: viewer.role };
    }
  }

  return null;
}

export function signSession(user: SessionUser): string {
  const payload: Session = {
    username: user.username,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): Session | null {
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

  try {
    const payload: unknown = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return null;

    const { username, role, exp } = payload as Record<string, unknown>;
    if (
      typeof username !== "string" ||
      !username ||
      (role !== "master" && role !== "viewer") ||
      typeof exp !== "number" ||
      !Number.isFinite(exp) ||
      exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return { username, role, exp };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set({
    name: SESSION_COOKIE,
    value: signSession(user),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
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
