"use client";

/**
 * Serves ready-made image files instead of Vercel's image optimiser. The free plan
 * allows a limited number of optimised images a month; with 1,700 exercise photos the
 * site ran out and photos stopped loading (HTTP 402).
 *
 * - /images/*: resized copies in public/images/r, made by `node scripts/make-images.mjs`.
 *   Widths must match `images` in next.config.ts.
 * - Everything else (exercise photos, already 640 px WebP of about 20 KB) is sent as is.
 */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  const own = /^\/images\/([\w-]+)\.\w+$/.exec(src);
  return own ? `/images/r/${own[1]}-${width}.webp` : src;
}
