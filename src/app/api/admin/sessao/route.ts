import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  assertAdminLoginConfigured,
  createAdminSession,
  hasAdminSession,
  verifyAdminPassword,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return NextResponse.json(
    { authenticated: hasAdminSession(request.headers.get("cookie")) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    assertAdminLoginConfigured();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Configuração do administrador inválida.";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  let body: { password?: unknown };
  try {
    body = await request.json() as { password?: unknown };
  } catch {
    return NextResponse.json({ error: "Envie a senha do administrador." }, { status: 400 });
  }

  if (typeof body.password !== "string" || !verifyAdminPassword(body.password)) {
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }

  const session = createAdminSession();
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: session.maxAge,
  });

  return NextResponse.json({ authenticated: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
  return NextResponse.json({ authenticated: false });
}
