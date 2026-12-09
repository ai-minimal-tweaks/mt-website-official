import { HomeV2 } from "@/components/home-v2/HomeV2";

/**
 * The homepage renders one of two designs, picked by HOMEPAGE in src/lib/pages.ts:
 *   "v2"      the temporary launch page (TV-static "draw an M" intro, hero, brands carousel, two form pop-ups)
 *   "classic" the full scrolling homepage (About, Impact, Work, Ideas, Testimonials, FAQ), kept intact
 *
 * The classic page is imported only when it is the live one. A static import (or a plain runtime check) puts all of
 * its client code (3D scenes, three.js, scroll effects) into the v2 page's download even though it never renders:
 * about 170 KB gzipped. next.config.ts passes HOMEPAGE in as HOMEPAGE_DESIGN, a build-time constant, so the
 * bundler drops the unused branch. Change the flag in src/lib/pages.ts as before; nothing here needs editing.
 */
export default async function HomePage() {
  if (process.env.HOMEPAGE_DESIGN === "classic") {
    const { ClassicHome } = await import("@/components/home/ClassicHome");
    return <ClassicHome />;
  }
  return <HomeV2 />;
}
