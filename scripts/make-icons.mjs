// Run node scripts/make-icons.mjs after changing the approved Dawn artwork.
// Leave corners unmasked so each platform can apply its native icon shape.
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("scripts/assets/elio-dawn.png").toString("base64");
mkdirSync("public/icons", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<img src="data:image/png;base64,${source}">`);
  for (const size of [32, 180, 192, 512]) {
    const png = await page.evaluate(async (side) => {
      const img = document.images[0];
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, side, side);
      return canvas.toDataURL().split(",")[1];
    }, size);
    writeFileSync(`public/icons/elio-${size}.png`, Buffer.from(png, "base64"));
  }
} finally {
  await browser.close();
}
