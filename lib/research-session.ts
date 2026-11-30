import type { ResearchRole } from "./research-access";
export const SESSION_COOKIE = "karneval_research";
export const SESSION_SECONDS = 60 * 60 * 12;
export const MIN_PASSWORD_LENGTH = 12;
const encoder = new TextEncoder();

export function loginConfigured() { return (process.env.RESEARCH_PASSWORD?.length ?? 0) >= MIN_PASSWORD_LENGTH; }
export function guestLoginConfigured() { return loginConfigured() && (process.env.RESEARCH_GUEST_PASSWORD?.length ?? 0) >= MIN_PASSWORD_LENGTH && process.env.RESEARCH_GUEST_PASSWORD !== process.env.RESEARCH_PASSWORD; }
async function key(role: ResearchRole) {
  if (!loginConfigured()) throw new Error("Login er ikke konfigureret.");
  const serverSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serverSecret) throw new Error("Servernøglen er ikke konfigureret.");
  const password = role === "guest" ? process.env.RESEARCH_GUEST_PASSWORD : process.env.RESEARCH_PASSWORD;
  if (role === "guest" && !guestLoginConfigured()) throw new Error("Gæsteadgang er ikke konfigureret.");
  const material = encoder.encode(`karneval-session:v2\0${role}\0${serverSecret}\0${password}`);
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
function encode(value: Uint8Array) { return btoa(String.fromCharCode(...value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function decode(value: string) { return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); }
export async function createSession(now = Date.now(), role: ResearchRole = "admin") {
  const payload = encode(encoder.encode(JSON.stringify({ role, exp: Math.floor(now / 1000) + SESSION_SECONDS, nonce: crypto.randomUUID() })));
  const signature = await crypto.subtle.sign("HMAC", await key(role), encoder.encode(`research.v2.${payload}`));
  return `${payload}.${encode(new Uint8Array(signature))}`;
}
export async function sessionRole(token: string | undefined, now = Date.now()): Promise<ResearchRole | null> {
  if (!token || token.length > 512 || !loginConfigured()) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const { role, exp, nonce } = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    if (role !== "admin" && role !== "guest") return null;
    if (!await crypto.subtle.verify("HMAC", await key(role), decode(parts[1]), encoder.encode(`research.v2.${parts[0]}`))) return null;
    const current = Math.floor(now / 1000);
    return Number.isInteger(exp) && exp > current && exp <= current + SESSION_SECONDS && typeof nonce === "string" ? role : null;
  } catch { return null; }
}
export async function validSession(token: string | undefined, now = Date.now()) { return (await sessionRole(token, now)) !== null; }
export function safeReturnPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u0020]/.test(value) && !value.startsWith("/login") && !value.startsWith("/api/") ? value : "/";
}
