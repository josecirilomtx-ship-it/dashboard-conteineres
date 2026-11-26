import { clearSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function POST() {
  await clearSessionCookie();
  return Response.json({ authenticated: false }, { headers: NO_STORE_HEADERS });
}
