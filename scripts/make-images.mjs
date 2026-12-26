// Resized WebP copies of the gym's own photos, served by src/lib/image-loader.ts.
// Run after adding or replacing a file in public/images:  node scripts/make-images.mjs
import { mkdir, readdir } from "node:fs/promises";
import { parse } from "node:path";
import sharp from "sharp";

const widths = [96, 384, 640, 828, 1360]; // same as imageSizes + deviceSizes in next.config.ts
await mkdir("public/images/r", { recursive: true });
for (const file of (await readdir("public/images")).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
  for (const w of widths) {
    await sharp(`public/images/${file}`).resize({ width: w, withoutEnlargement: true }).webp({ quality: 76 }).toFile(`public/images/r/${parse(file).name}-${w}.webp`);
  }
}
