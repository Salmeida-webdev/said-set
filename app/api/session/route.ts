import { createDemoSession, destroyDemoSession, expiredSessionCookie, getDemoSession, profileForRole, type DemoRole } from "@/lib/demo-session";

export async function GET(request: Request) {
  const session = await getDemoSession(request);
  if (!session) return Response.json({ session: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json({ session }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { role?: string };
    const role = body.role ?? "";
    if (!profileForRole(role)) return Response.json({ error: "Escolha um perfil válido." }, { status: 400 });
    const created = await createDemoSession(request, role as DemoRole);
    if (!created) return Response.json({ error: "Entre no Sites com sua conta para acessar o workspace." }, { status: 401 });
    return Response.json({ session: created.session }, { headers: { "Set-Cookie": created.cookie, "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Não foi possível iniciar a sessão." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  await destroyDemoSession(request);
  return Response.json({ signedOut: true }, { headers: { "Set-Cookie": expiredSessionCookie(request), "Cache-Control": "no-store" } });
}
