import type { Metadata } from "next";
import "./globals.css";
import ResearchShell from "@/components/research-shell";
import { researchRole } from "@/lib/research-auth";
import { ResearchAccessProvider } from "@/components/research-access";

export const metadata: Metadata = {
  title: "Sjælen af Karneval",
  description: "Et internt researchrum for Aalborg Karneval",
  icons: { icon: [{ url: "/logo/karmanaut_fav.svg", type: "image/svg+xml" }] },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="da">
      <body>
        <ResearchAccessProvider role={await researchRole()}><ResearchShell>{children}</ResearchShell></ResearchAccessProvider>
      </body>
    </html>
  );
}
