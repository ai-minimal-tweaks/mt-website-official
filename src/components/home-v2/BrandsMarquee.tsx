import { homeV2 } from "@/content/home-v2";

// Tiles are 232x120 (the design's size), shown at exactly that size on desktop. Phones show them a little smaller.
const TILE_W = 232;
const TILE_H = 120;
const GAP = 16;
const COMPACT_H = 104;
// Scroll speeds in px per second (unchanged from the original 60s / 44s loops).
const SPEED = 91;
const COMPACT_SPEED = 108;
// One pass of the loop must be wider than the widest the marquee gets (the page caps it at 110rem).
const MIN_PASS = 1900;

type Brand = (typeof homeV2.brands)[number];

function Tile({ brand, compact }: { brand: Brand; compact: boolean }) {
  return (
    <li className="shrink-0">
      {/* Plain <img>: already-compressed WebP at its final size; every copy in the loop shares one request. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={brand.tile}
        srcSet={brand.tile2x ? `${brand.tile} 1x, ${brand.tile2x} 2x` : undefined}
        alt=""
        title={brand.name}
        width={TILE_W}
        height={TILE_H}
        decoding="async"
        draggable={false}
        className={compact ? "h-[104px] w-auto" : "h-[120px] w-[232px]"}
      />
    </li>
  );
}

/**
 * "Brands we've tweaked": a plain, endless marquee. Pure CSS (one transform animation on the GPU), pauses on hover,
 * soft fade at both edges. The track holds exactly two passes and slides by one, so the loop is seamless.
 *
 * Keep the track short: at 2x it is rasterised at double width, and a layer wider than the GPU's texture limit
 * (16,384px on most Macs) can make Safari stop animating it or draw it at reduced resolution (blurry logos). The
 * old track had four copies (~10,900px, ~21,800px at 2x); this one is about a quarter of that limit.
 */
export function BrandsMarquee({ compact = false }: { compact?: boolean }) {
  const fade = compact ? "from-[#fdf1e6]" : "from-white";
  const step = (compact ? Math.round((TILE_W * COMPACT_H) / TILE_H) : TILE_W) + GAP;
  const brands = homeV2.brands;
  // Repeat the list only if one pass would be narrower than the screen (e.g. a short brand list).
  const reps = Math.max(1, Math.ceil(MIN_PASS / (brands.length * step)));
  const pass = Array.from({ length: reps }, () => brands).flat();
  const seconds = (pass.length * step) / (compact ? COMPACT_SPEED : SPEED);
  return (
    <div className="group relative overflow-hidden py-2">
      {/* Edge fades as plain overlays: a CSS mask over a moving track is re-composited every frame. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-[6%] bg-gradient-to-r ${fade} to-transparent`}
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-[6%] bg-gradient-to-l ${fade} to-transparent`}
      />
      <ul
        aria-hidden
        className="flex w-max gap-4 [backface-visibility:hidden] motion-safe:animate-[brands-loop_linear_infinite] group-hover:[animation-play-state:paused]"
        style={{ animationDuration: `${seconds.toFixed(1)}s` }}
      >
        {[...pass, ...pass].map((b, i) => (
          <Tile key={i} brand={b} compact={compact} />
        ))}
      </ul>
      {/* Screen readers get the list once. */}
      <p className="sr-only">{brands.map((b) => b.name).join(", ")}</p>
    </div>
  );
}
