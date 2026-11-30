import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, sessionRole } from "./research-session";
export async function researchRole() { return sessionRole((await cookies()).get(SESSION_COOKIE)?.value); }
export async function requireResearchSession() {
  if (await researchRole()) return null;
  return NextResponse.json({ error: "Log ind for at åbne researchrummet." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
}
export async function requireResearchWriteSession() {
  const role = await researchRole();
  if (role === "admin") return null;
  return NextResponse.json({ error: role ? "Du har læseadgang og kan ikke ændre indholdet." : "Log ind for at fortsætte." }, { status: role ? 403 : 401, headers: { "Cache-Control": "private, no-store" } });
}
