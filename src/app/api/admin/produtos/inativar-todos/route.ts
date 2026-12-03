import { NextResponse } from "next/server";
import { hasAdminSession, isSameOriginRequest } from "@/lib/adminAuth";
import { deactivateAllAdminProducts } from "@/lib/googleSheetsAdmin";
import { revalidateCatalog } from "@/lib/revalidateCatalog";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem da solicitação inválida." }, { status: 403 });
  }
  if (!hasAdminSession(request.headers.get("cookie"))) {
    return NextResponse.json({ error: "Faça login para acessar o estoque." }, { status: 401 });
  }

  try {
    const inativadas = await deactivateAllAdminProducts();
    revalidateCatalog();
    return NextResponse.json({ inativadas });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível inativar as camisas.";
    console.error("Falha ao inativar todas as camisas:", error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
