import "./load-env";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

async function main() {
  const root = process.cwd();
  const publicBrand = path.join(root, "public", "brand");
  fs.mkdirSync(publicBrand, { recursive: true });

  // Cover image → public brand asset
  fs.copyFileSync(path.join(root, "cover.jpg"), path.join(publicBrand, "cover.jpg"));

  // Logo: trim white margins, convert white background to transparency.
  const trimmed = await sharp(path.join(root, "logo.jpg")).trim({ threshold: 18 }).png().toBuffer();
  const { data, info } = await sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const m = Math.min(r, g, b);
    const a = 255 - m;
    if (a <= 4) {
      out[i + 3] = 0;
    } else {
      const alpha = a / 255;
      out[i] = Math.max(0, Math.min(255, Math.round((r - (1 - alpha) * 255) / alpha)));
      out[i + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - alpha) * 255) / alpha)));
      out[i + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - alpha) * 255) / alpha)));
      out[i + 3] = a;
    }
  }
  const transparent = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png();
  await transparent.clone().trim({ threshold: 8 }).toFile(path.join(publicBrand, "logo.png"));

  const fullMeta = await sharp(path.join(publicBrand, "logo.png")).metadata();
  const fullW = fullMeta.width ?? info.width;
  const fullH = fullMeta.height ?? info.height;
  // Emblem sits on the left ~38% of the wordmark.
  await sharp(path.join(publicBrand, "logo.png"))
    .extract({ left: 0, top: 0, width: Math.round(fullW * 0.38), height: fullH })
    .trim({ threshold: 8 })
    .toFile(path.join(publicBrand, "logo-mark.png"));

  const markMeta = await sharp(path.join(publicBrand, "logo-mark.png")).metadata();
  console.log("Brand assets created:", {
    logo: `${fullW}x${fullH}`,
    mark: `${markMeta.width}x${markMeta.height}`,
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
