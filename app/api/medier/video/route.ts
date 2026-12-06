import { NextRequest, NextResponse } from "next/server";
import { requireResearchWriteSession } from "@/lib/research-auth";
import { dbRequest } from "@/lib/server-db";
import { MEDIA_COLUMNS } from "@/lib/media";
import { createMuxUpload, muxConfigured } from "@/lib/mux";

// Starter et videoupload: Mux giver en adresse, som browseren sender filen direkte til.
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  if (!muxConfigured()) return NextResponse.json({ error: "Mux er ikke sat op endnu. Læg MUX_TOKEN_ID og MUX_TOKEN_SECRET i Vercel." }, { status: 503 });
  try {
    const upload = await createMuxUpload(request.nextUrl.origin);
    const response = await dbRequest(`media_items?select=${MEDIA_COLUMNS}`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ kind: "video", mux_upload_id: upload.id, status: "processing" }),
    });
    return NextResponse.json({ item: (await response.json())[0], upload_url: upload.url }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Videouploadet kunne ikke startes. Prøv igen." }, { status: 502 });
  }
}
