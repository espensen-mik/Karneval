import type { Metadata, Viewport } from "next";
import Reel from "./reel";
import { overviewImages } from "@/lib/overview-images";
import { fallbackCarnival, fallbackVoices } from "@/lib/sjaelen-site/content";
import { mix, sample } from "@/lib/sjaelen-site/material";
import { readMaterial } from "@/lib/sjaelen-site/material-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sjælen af Aalborg Karneval",
  description: "Swipe dig gennem karnevallets egne ord. Bliv ved. Og ved.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Sjælen", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ff0000",
};

export default async function ReelPage() {
  const material = await readMaterial();
  const start = material ? mix(material, 12) : mix({ voices: fallbackVoices, carnival: fallbackCarnival }, 12);
  const photos = sample(await overviewImages(), 40);
  return <Reel initial={start} photos={photos} fallback={{ voices: fallbackVoices, carnival: fallbackCarnival }} />;
}
