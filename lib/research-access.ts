export type ResearchRole = "admin" | "guest";
const guestPages = new Set(["/", "/citater", "/den-digitale-sjael", "/den-digitale-sjael/analyse", "/den-digitale-sjael/udvalgte-stemmer", "/sjaelemoede", "/sjaelemoede/karneval-er", "/sjaelemoede/min-oplevelse", "/sjaelemoede/sjaelen-af-karneval", "/sjaelen/soeg", "/sjaelen/ordnetvaerk", "/sjaelen/leg-med-ord", "/sjaelen/digitale-stemmer", "/medier", "/fakta"]);
const guestApis = new Set(["/api/citater", "/api/den-digitale-sjael", "/api/den-digitale-sjael/analyse", "/api/sjaelemoede", "/api/sjaelen", "/api/sjaelen/kuratering", "/api/sjaelen/stemmer", "/api/sjaelen/soeg", "/api/ordtal", "/api/medier", "/api/fakta"]);
export function canAccessResearch(role: ResearchRole, path: string, method = "GET") {
  if (role === "admin") return true;
  return ["GET", "HEAD"].includes(method) && (path.startsWith("/api/") ? guestApis : guestPages).has(path.replace(/\/$/, "") || "/");
}
