/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Emits .next/standalone with a self-contained server.js — keeps the Docker image small.
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // No "/" -> "/he" redirect here: next.config redirects run BEFORE middleware,
  // which would bounce the holding page to /he. middleware.ts already sends
  // bare paths to the default locale.

  // Anything under public/ is served with `Cache-Control: public, max-age=0` by
  // default, so every navigation re-validates each font and image — a round trip
  // apiece, which is what makes the site feel sluggish on a high-latency phone
  // connection even though the bytes are small. /_next/static already gets a
  // year because its filenames are content-hashed; these are not, so:
  //
  //   fonts  — a year, immutable. Safe only because the filenames are stable and
  //            a face swap RENAMES the file (see the note in globals.css).
  //   images — a week, and servable stale while it revalidates in the background,
  //            so replacing a logo shows up within days rather than never.
  //   media  — a month. The portfolio video is ~4MB after re-encoding; it is
  //            still the largest single asset, so keep it out of the network.
  async headers() {
    const cache = (value) => [{ key: "Cache-Control", value }];
    return [
      {
        source: "/fonts/:path*",
        headers: cache("public, max-age=31536000, immutable"),
      },
      {
        source: "/media/:path*",
        headers: cache("public, max-age=2592000, stale-while-revalidate=86400"),
      },
      {
        source: "/:path*.(png|jpg|jpeg|webp|avif|svg|ico)",
        headers: cache("public, max-age=604800, stale-while-revalidate=86400"),
      },

      // Pages. Next's own default for a prerendered page is
      // `s-maxage=31536000` — a YEAR, with nothing telling a cache to come back
      // and check. That is harmless on its own, because a browser ignores
      // s-maxage, and quietly catastrophic behind anything shared: a CDN or a
      // caching reverse proxy serves whatever HTML it first saw until the year
      // is out, so every deploy after the first is invisible to visitors while
      // the container, the build and the deploy are all perfectly correct.
      //
      // These pages are a few kB and they change on every release, so the right
      // trade is to let caches hold them but make them ask first. The ETag
      // turns the check into a 304, so it costs a round trip and no bytes.
      //
      // Scoped to the locale segments and /soon, which is every page there is;
      // /_next/static and the asset rules above keep their long lives, because
      // their filenames change when their contents do.
      {
        source: "/:locale(he|en)",
        headers: cache("public, max-age=0, must-revalidate"),
      },
      {
        source: "/:locale(he|en)/:path*",
        headers: cache("public, max-age=0, must-revalidate"),
      },
      {
        source: "/soon",
        headers: cache("public, max-age=0, must-revalidate"),
      },
    ];
  },
};

export default nextConfig;
