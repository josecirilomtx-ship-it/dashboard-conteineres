import {
  forceLogoutViewer,
  getSession,
  listViewerUsers,
  setViewerBlocked,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

function forbidden() {
  return Response.json(
    { error: "Acesso restrito ao usuário master." },
    { status: 403, headers: NO_STORE_HEADERS },
  );
}

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "master") return forbidden();

  return Response.json({ viewers: await listViewerUsers() }, { headers: NO_STORE_HEADERS });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "master") return forbidden();

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    username?: unknown;
  } | null;
  const action = typeof body?.action === "string" ? body.action : "";
  const username = typeof body?.username === "string" ? body.username.trim() : "";

  if (!username) {
    return Response.json({ error: "Usuário inválido." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  let affected = 0;
  if (action === "block" || action === "unblock") {
    if (!(await setViewerBlocked(username, action === "block"))) {
      return Response.json(
        { error: "Usuário viewer não encontrado." },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }
  } else if (action === "force-logout") {
    affected = await forceLogoutViewer(username);
  } else {
    return Response.json({ error: "Ação inválida." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  return Response.json(
    { viewers: await listViewerUsers(), affected },
    { headers: NO_STORE_HEADERS },
  );
}
