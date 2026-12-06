import { NextRequest, NextResponse } from "next/server";
import { requireResearchSession, requireResearchWriteSession } from "@/lib/research-auth";
import { dbRequest } from "@/lib/server-db";
import { FACT_COLUMNS, isUuid, parseFact } from "@/lib/media";

// Fakta til /app, fx "Det første Karneval i Aalborg fandt sted i 1983". Kilden er valgfri.
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });

export async function GET() {
  const denied = await requireResearchSession(); if (denied) return denied;
  try {
    const response = await dbRequest(`facts?select=${FACT_COLUMNS}&order=created_at.desc&limit=2000`);
    return NextResponse.json(await response.json(), { headers: noStore });
  } catch {
    return fail("Fakta kan ikke hentes. Er databasen opdateret med de nye tabeller?", 502);
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return fail("Faktaet kunne ikke læses.", 400); }
  const fact = parseFact(body);
  if (!fact.ok) return fail(fact.error, 400);
  try {
    const response = await dbRequest(`facts?select=${FACT_COLUMNS}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(fact.value) });
    return NextResponse.json((await response.json())[0], { status: 201, headers: noStore });
  } catch {
    return fail("Faktaet kunne ikke gemmes.", 502);
  }
}

export async function PATCH(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return fail("Ændringen kunne ikke læses.", 400); }
  if (!isUuid(body.id)) return fail("Ugyldigt id.", 400);
  const patch: Record<string, unknown> = {};
  if ("published" in body) patch.published = body.published === true;
  if ("fact_text" in body) {
    const fact = parseFact(body);
    if (!fact.ok) return fail(fact.error, 400);
    Object.assign(patch, fact.value);
  }
  try {
    const response = await dbRequest(`facts?id=eq.${body.id}&select=${FACT_COLUMNS}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(patch) });
    const row = (await response.json())[0];
    return row ? NextResponse.json(row, { headers: noStore }) : fail("Fandt ikke faktaet.", 404);
  } catch {
    return fail("Ændringen kunne ikke gemmes.", 502);
  }
}

export async function DELETE(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  const id = request.nextUrl.searchParams.get("id");
  if (!isUuid(id)) return fail("Ugyldigt id.", 400);
  try {
    const response = await dbRequest(`facts?id=eq.${id}&select=id`, { method: "DELETE", headers: { Prefer: "return=representation" } });
    return (await response.json())[0] ? NextResponse.json({ success: true }, { headers: noStore }) : fail("Fandt ikke faktaet.", 404);
  } catch {
    return fail("Sletningen kunne ikke gennemføres.", 502);
  }
}
