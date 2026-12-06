import { NextRequest, NextResponse } from "next/server";
import { readMaterial } from "@/lib/sjaelen-site/material-server";
import { isFilter, mix, sample, TOPICS, type Topic } from "@/lib/sjaelen-site/material";

// Offentligt, kun GET: tilfældige udtalelser til /sjaelen-af-karneval.
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind") === "karneval" ? "karneval" : params.get("kind") === "mix" ? "mix" : "voices";
  const topic = params.get("topic");
  const count = Math.max(1, Math.min(30, Math.floor(Number(params.get("n")) || 12)));
  if (topic && !TOPICS.some(item => item.id === topic)) return NextResponse.json({ error: "Ukendt emne." }, { status: 400, headers });
  const material = await readMaterial();
  if (!material) return NextResponse.json({ error: "Materialet kan ikke hentes lige nu." }, { status: 503, headers });
  if (kind === "mix") {
    const filter = params.get("filter") ?? "alle";
    if (!isFilter(filter)) return NextResponse.json({ error: "Ukendt filter." }, { status: 400, headers });
    return NextResponse.json({ items: mix(material, count, Math.random, filter) }, { headers });
  }
  const pool = kind === "karneval" ? material.carnival : topic ? material.voices.filter(item => item.topic === (topic as Topic)) : material.voices;
  return NextResponse.json({ items: sample(pool, count), total: pool.length }, { headers });
}
