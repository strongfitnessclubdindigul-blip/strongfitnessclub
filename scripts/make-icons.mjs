// Builds the favicon / app-icon set from the gym logo, and the share card from a
// 16:9 banner when one is given:
//   node scripts/make-icons.mjs [path/to/banner]
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const logo = "public/images/logo-neon.jpg"; // 1024 × 1024
// The helmet emblem alone: the full logo is unreadable at 16–48 px.
const emblem = { left: 338, top: 222, width: 344, height: 344 };
const bg = "#0a0a0a";

const small = (size) =>
  sharp(logo).extract(emblem).resize(size, size, { kernel: "lanczos3" }).linear(1.25, -14).sharpen({ sigma: 0.6 }).png({ compressionLevel: 9 }).toBuffer();

/** ICO container holding PNG images (supported by every current browser and crawler). */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const p = 6 + 16 * i;
    head.writeUInt8(size, p);
    head.writeUInt8(size, p + 1);
    head.writeUInt16LE(1, p + 4);
    head.writeUInt16LE(32, p + 6);
    head.writeUInt32LE(png.length, p + 8);
    head.writeUInt32LE(offset, p + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

await mkdir("public/icons", { recursive: true });
await writeFile("src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await sharp(await small(size)).ensureAlpha().png().toBuffer() })))));
await writeFile("src/app/icon.png", await sharp(await small(192)).png({ palette: true, quality: 90 }).toBuffer());

const full = (size) => sharp(logo).extract({ left: 72, top: 72, width: 880, height: 880 }).resize(size, size);
await full(180).png({ palette: true, quality: 90 }).toFile("src/app/apple-icon.png");
await full(192).png({ palette: true, quality: 90 }).toFile("public/icons/icon-192.png");
await full(512).png({ palette: true, quality: 90 }).toFile("public/icons/icon-512.png");
// Maskable: Android may crop to a circle of 80% width, so the logo ring sits inside it.
const inner = await full(400).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: bg } })
  .composite([{ input: inner, gravity: "centre" }])
  .png({ palette: true, quality: 90 })
  .toFile("public/icons/icon-maskable-512.png");

const banner = process.argv[2];
if (banner) {
  // 1200 × 630 is what WhatsApp, Facebook, Instagram, X and LinkedIn expect; keep the bottom strip.
  await sharp(banner).resize(1200, 630, { fit: "cover", position: "bottom" }).jpeg({ quality: 86, mozjpeg: true }).toFile("public/og-strong-fitness-club-dindigul.jpg");
}
