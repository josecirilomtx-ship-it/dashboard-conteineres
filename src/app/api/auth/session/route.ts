import { getSession, publicSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const session = await getSession();
  const body = session
    ? { authenticated: true, user: publicSessionUser(session) }
    : { authenticated: false, user: null };

  return Response.json(body, { headers: NO_STORE_HEADERS });
}
