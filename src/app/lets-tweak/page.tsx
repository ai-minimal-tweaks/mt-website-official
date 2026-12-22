import type { Metadata } from "next";
import { HomeV2 } from "@/components/home-v2/HomeV2";

export const metadata: Metadata = {
  title: "Start a project",
  description: "Ads, campaigns and content for brands that can’t afford average. Tell us about your project.",
  // Same content as the homepage: point search engines there and keep this campaign link out of results.
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

/**
 * /lets-tweak: a short link for ads, emails and bios. It is the homepage with the intro skipped and the
 * "Start a project" form already open; closing the form leaves the visitor on the page. Campaign tags on the link
 * (e.g. /lets-tweak?utm_source=chatgpt) are captured like on any page (src/lib/attribution.ts).
 */
export default function LetsTweakPage() {
  return <HomeV2 openForm="project" />;
}
