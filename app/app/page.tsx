import type { Metadata, Viewport } from "next";
import Reel from "./reel";
import { overviewImages } from "@/lib/overview-images";
import { demoMedia, fallbackCarnival, fallbackVoices, showDemoMedia } from "@/lib/sjaelen-site/content";
import { mix, sample, type Material } from "@/lib/sjaelen-site/material";
import { readMaterial } from "@/lib/sjaelen-site/material-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sjælen af Aalborg Karneval",
  description: "Swipe dig gennem karnevallets egne ord. Bliv ved. Og ved.",
  robots: { index: false, follow: false },
  applicationName: "Sjælen",
  appleWebApp: { capable: true, title: "Sjælen", statusBarStyle: "black-translucent" },
  // Gælder kun /app: når siden gemmes på hjemmeskærmen, hedder den "Sjælen" og får Karneval-ikonet.
  manifest: "/ak/app/manifest.webmanifest",
  icons: {
    icon: [{ url: "/ak/app/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/ak/app/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ff0000",
};

export default async function ReelPage() {
  const fallback: Material = { voices: fallbackVoices, carnival: fallbackCarnival, ...(showDemoMedia() ? demoMedia() : {}) };
  const material = await readMaterial();
  const start = mix(material ?? fallback, 12);
  const photos = sample(await overviewImages(), 40);
  const available = { billeder: !!(material ?? fallback).photos?.length, video: !!(material ?? fallback).videos?.length, fakta: !!(material ?? fallback).facts?.length };
  return <Reel initial={start} photos={photos} fallback={fallback} available={available} />;
}
