import { getSession, publicSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const UNAUTHENTICATED = { authenticated: false, user: null };

export async function GET() {
  try {
    const session = await getSession();
    const body = session
      ? { authenticated: true, user: publicSessionUser(session) }
      : UNAUTHENTICATED;

    return Response.json(body, { headers: NO_STORE_HEADERS });
  } catch {
    // Qualquer exceção inesperada deve liberar o cliente para o formulário de login.
    return Response.json(UNAUTHENTICATED, { headers: NO_STORE_HEADERS });
  }
}
