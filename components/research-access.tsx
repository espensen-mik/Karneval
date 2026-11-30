"use client";
import { createContext, useContext } from "react";
import type { ResearchRole } from "@/lib/research-access";
const Access = createContext<ResearchRole | null>(null);
export function ResearchAccessProvider({ role, children }: { role: ResearchRole | null; children: React.ReactNode }) {
  return <Access.Provider value={role}>{children}</Access.Provider>;
}
export function useCanEdit() { return useContext(Access) === "admin"; }

export function useResearchRole() { return useContext(Access); }
