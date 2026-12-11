import { createSign } from "node:crypto";
import { lojaConfig } from "@/config/loja";
import { mapearProdutoRaw, type Produto } from "@/lib/getProducts";

interface ConfiguredSheet {
  spreadsheetId: string;
  gid: number;
  prefix: string;
}

interface SheetTab {
  spreadsheetId: string;
  title: string;
  rows: string[][];
  headers: string[];
  index: number;
  prefix: string;
}

interface SheetsResponse {
  sheets?: { properties?: { sheetId?: number; title?: string } }[];
}

interface ValuesResponse {
  values?: unknown[][];
}

interface AdminProduct {
  produto: Produto;
  sheetIndex: number;
  rowNumber: number;
  headers: string[];
  row: string[];
  title: string;
  spreadsheetId: string;
}

let accessToken: string | null = null;
let tokenExpiresAt = 0;

function getServiceAccount() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (
    privateKey &&
    ((privateKey.startsWith('"') && privateKey.endsWith('"')) ||
      (privateKey.startsWith("'") && privateKey.endsWith("'")))
  ) {
    privateKey = privateKey.slice(1, -1);
  }
  privateKey = privateKey
    ?.replace(/\\\\n/g, "\\n")
    .replace(/\\n/g, "\n")
    .replace(/\r/g, "");
  if (!clientEmail || !privateKey) {
    throw new Error("Configure GOOGLE_SERVICE_ACCOUNT_EMAIL e GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.");
  }
  return { clientEmail, privateKey };
}

function base64Url(value: string) {
  return Buffer.from(value).toString("base64url");
}

async function getAccessToken() {
  if (accessToken && Date.now() < tokenExpiresAt - 60_000) return accessToken;

  const { clientEmail, privateKey } = getServiceAccount();
  const now = Math.floor(Date.now() / 1000);
  const unsignedToken = [
    base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    base64Url(JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })),
  ].join(".");

  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  const assertion = `${unsignedToken}.${signer.sign(privateKey, "base64url")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`O Google não autorizou o acesso à planilha (${response.status}).`);
  }

  const result = await response.json() as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error("O Google não retornou um token de acesso.");

  accessToken = result.access_token;
  tokenExpiresAt = Date.now() + (result.expires_in || 3600) * 1000;
  return accessToken;
}

function configuredSheets(): ConfiguredSheet[] {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  if (!spreadsheetId) {
    throw new Error("Configure GOOGLE_SHEETS_SPREADSHEET_ID com o ID da planilha editável do Google Sheets.");
  }

  const urls = [lojaConfig.planilhaCsvUrl, ...(lojaConfig.planilhasExtrasCsvUrls || [])]
    .map((url) => url?.trim())
    .filter((url): url is string => Boolean(url));

  return urls.map((url, index) => {
    const parsedUrl = new URL(url);
    const gid = Number(parsedUrl.searchParams.get("gid") || "0");
    if (!Number.isInteger(gid)) {
      throw new Error("Não foi possível identificar a aba configurada em loja.ts.");
    }
    return { spreadsheetId, gid, prefix: index > 0 ? `f${index + 1}` : "" };
  });
}

async function googleFetch(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${await getAccessToken()}`,
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Google Sheets API error:", response.status, details);
    throw new Error(`Falha ao acessar a planilha pelo Google Sheets (${response.status}).`);
  }
  return response;
}

async function readSheet(config: ConfiguredSheet, index: number): Promise<SheetTab> {
  const root = `https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}`;
  const metadataResponse = await googleFetch(`${root}?fields=sheets.properties(sheetId,title)`);
  const metadata = await metadataResponse.json() as SheetsResponse;
  const title = metadata.sheets?.find((sheet) => sheet.properties?.sheetId === config.gid)?.properties?.title;
  if (!title) throw new Error(`A aba ${config.gid} não foi encontrada na planilha configurada.`);

  const range = encodeURIComponent(`${title}!A:Z`);
  const valuesResponse = await googleFetch(`${root}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`);
  const values = await valuesResponse.json() as ValuesResponse;
  const rows = (values.values || []).map((row) => row.map((cell) => String(cell ?? "")));
  const headers = (rows[0] || []).map((header) => header.trim());

  return { spreadsheetId: config.spreadsheetId, title, rows, headers, index, prefix: config.prefix };
}

async function getAllSheets() {
  const configs = configuredSheets();
  return Promise.all(configs.map(readSheet));
}

function rowToRecord(headers: string[], row: string[]) {
  return Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]));
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const sheets = await getAllSheets();
  return sheets.flatMap((sheet) => sheet.rows.slice(1).flatMap((row, rowIndex) => {
    if (!row.some((cell) => cell.trim())) return [];
    const produto = mapearProdutoRaw(rowToRecord(sheet.headers, row), rowIndex, sheet.prefix);
    return [{
      produto,
      sheetIndex: sheet.index,
      rowNumber: rowIndex + 2,
      headers: sheet.headers,
      row,
      title: sheet.title,
      spreadsheetId: sheet.spreadsheetId,
    }];
  }));
}

export class AdminDataError extends Error {}

function quoteSheetTitle(title: string) {
  return `'${title.replace(/'/g, "''")}'`;
}

function spreadsheetColumn(index: number) {
  let column = "";
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    current = Math.floor((current - 1) / 26);
  }
  return column;
}

async function writeCell(product: AdminProduct, header: string, value: string | number) {
  const columnIndex = product.headers.findIndex(
    (candidate) => candidate.trim().toLowerCase() === header.toLowerCase()
  );
  if (columnIndex < 0) throw new Error(`A coluna "${header}" não existe na planilha.`);

  const column = spreadsheetColumn(columnIndex);
  const range = encodeURIComponent(`${quoteSheetTitle(product.title)}!${column}${product.rowNumber}`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${product.spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`;
  await googleFetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ range: `${quoteSheetTitle(product.title)}!${column}${product.rowNumber}`, majorDimension: "ROWS", values: [[value]] }),
  });
}

export async function deactivateAllAdminProducts() {
  const activeProducts = (await getAdminProducts()).filter((entry) => entry.produto.ativo);
  const updatesBySpreadsheet = new Map<string, {
    spreadsheetId: string;
    data: { range: string; majorDimension: "ROWS"; values: string[][] }[];
  }>();

  for (const entry of activeProducts) {
    const activeColumnIndex = entry.headers.findIndex(
      (header) => header.trim().toLowerCase() === "ativo"
    );
    if (activeColumnIndex < 0) throw new Error('A coluna "ativo" não existe na planilha.');

    const update = updatesBySpreadsheet.get(entry.spreadsheetId) || {
      spreadsheetId: entry.spreadsheetId,
      data: [],
    };
    const column = spreadsheetColumn(activeColumnIndex);
    update.data.push({
      range: `${quoteSheetTitle(entry.title)}!${column}${entry.rowNumber}`,
      majorDimension: "ROWS",
      values: [["nao"]],
    });
    updatesBySpreadsheet.set(entry.spreadsheetId, update);
  }

  await Promise.all(Array.from(updatesBySpreadsheet.values()).map(async ({ spreadsheetId, data }) => {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;
    await googleFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }),
    });
  }));

  return activeProducts.length;
}

export async function updateAdminProduct(input: {
  productId: string;
  action: "stock" | "active" | "price";
  size?: string;
  quantity?: number;
  active?: boolean;
  price?: number;
}) {
  const products = await getAdminProducts();
  const found = products.find((entry) => entry.produto.id === input.productId);
  if (!found) throw new AdminDataError("Camisa não encontrada na planilha.");

  if (input.action === "active") {
    if (typeof input.active !== "boolean") throw new AdminDataError("Informe se a camisa deve ficar ativa.");
    await writeCell(found, "ativo", input.active ? "sim" : "nao");
  } else if (input.action === "price") {
    if (typeof input.price !== "number" || !Number.isFinite(input.price) || input.price <= 0 || input.price > 1000000) {
      throw new AdminDataError("O preço deve ser maior que zero e menor que R$ 1.000.000.");
    }
    await writeCell(found, "preco", input.price);
  } else {
    const size = input.size?.trim().toUpperCase();
    const quantity = input.quantity;
    if (!size || !found.produto.tamanhos_disponiveis.includes(size)) {
      throw new AdminDataError("Selecione um tamanho válido para esta camisa.");
    }
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 0 || quantity > 10000) {
      throw new AdminDataError("A quantidade deve ser um número inteiro entre 0 e 10.000.");
    }

    const estoque = { ...found.produto.quantidade_em_estoque_por_tamanho };
    estoque[size] = quantity;
    const serialized = found.produto.tamanhos_disponiveis
      .map((tamanho) => `${tamanho}:${estoque[tamanho] || 0}`)
      .join(",");
    await writeCell(found, "quantidade_em_estoque_por_tamanho", serialized);
  }
}
