import { authenticate, setSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const username = typeof (body as { username?: unknown })?.username === "string"
    ? (body as { username: string }).username.trim()
    : "";
  const password = typeof (body as { password?: unknown })?.password === "string"
    ? (body as { password: string }).password.trim()
    : "";

  const user = username && password ? await authenticate(username, password) : null;
  if (!user) {
    return Response.json(
      { error: "Usuário ou senha inválidos." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  try {
    await setSessionCookie(user);
  } catch (cause) {
    console.error("[api/auth/login] Falha ao criar sessão:", cause);
    return Response.json(
      { error: "Não foi possível autenticar." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  return Response.json(
    { authenticated: true, user },
    { headers: NO_STORE_HEADERS },
  );
}
