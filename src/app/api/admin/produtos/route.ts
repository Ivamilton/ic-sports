import { NextResponse } from "next/server";
import { hasAdminSession, isSameOriginRequest } from "@/lib/adminAuth";
import { AdminDataError, getAdminProducts, updateAdminProduct } from "@/lib/googleSheetsAdmin";
import { revalidateCatalog } from "@/lib/revalidateCatalog";

export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ error: "Faça login para acessar o estoque." }, { status: 401 });
}

export async function GET(request: Request) {
  if (!hasAdminSession(request.headers.get("cookie"))) return unauthorized();

  try {
    const entries = await getAdminProducts();
    return NextResponse.json(entries.map((entry) => ({
      ...entry.produto,
      planilha: entry.title,
    })), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível carregar o estoque.";
    console.error("Falha ao carregar o painel administrativo:", error);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem da solicitação inválida." }, { status: 403 });
  }
  if (!hasAdminSession(request.headers.get("cookie"))) return unauthorized();

  let body: {
    productId?: unknown;
    action?: unknown;
    size?: unknown;
    quantity?: unknown;
    active?: unknown;
    price?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dados de atualização inválidos." }, { status: 400 });
  }

  if (typeof body.productId !== "string" || !body.productId.trim()) {
    return NextResponse.json({ error: "Informe a camisa que deseja atualizar." }, { status: 400 });
  }
  if (body.action !== "stock" && body.action !== "active" && body.action !== "price") {
    return NextResponse.json({ error: "Ação de estoque inválida." }, { status: 400 });
  }
  if (body.action === "stock" && (
    typeof body.size !== "string" ||
    typeof body.quantity !== "number" ||
    !Number.isInteger(body.quantity) ||
    body.quantity < 0 ||
    body.quantity > 10000
  )) {
    return NextResponse.json({ error: "Informe um tamanho e uma quantidade válida (0 a 10.000)." }, { status: 400 });
  }
  if (body.action === "active" && typeof body.active !== "boolean") {
    return NextResponse.json({ error: "Informe se a camisa deve ficar ativa." }, { status: 400 });
  }
  if (body.action === "price" && (
    typeof body.price !== "number" ||
    !Number.isFinite(body.price) ||
    body.price <= 0 ||
    body.price > 1000000
  )) {
    return NextResponse.json({ error: "Informe um preço maior que zero e menor que R$ 1.000.000." }, { status: 400 });
  }

  try {
    await updateAdminProduct({
      productId: body.productId,
      action: body.action,
      size: typeof body.size === "string" ? body.size : undefined,
      quantity: typeof body.quantity === "number" ? body.quantity : undefined,
      active: typeof body.active === "boolean" ? body.active : undefined,
      price: typeof body.price === "number" ? body.price : undefined,
    });
    revalidateCatalog();
    return NextResponse.json({ updated: true });
  } catch (error) {
    if (error instanceof AdminDataError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Não foi possível salvar a alteração.";
    console.error("Falha ao atualizar o estoque na planilha:", error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
