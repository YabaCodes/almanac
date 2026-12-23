// Draws the Tessera app icon and writes every size the app ships.
// Usage: node scripts/make-icons.mjs   -> public/icons/*
// Not part of the npm build; run it when the mark changes. Needs Playwright.
//
// The mark is the app's sunrise, laid as a mosaic: a tessera is one tile of
// a mosaic, and each day's entries are the tiles the year is made of.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const cx = 256,
  horizon = 300,
  grout = 11;
const pt = (r, a) => [
  (cx + r * Math.cos(a)).toFixed(2),
  (horizon - r * Math.sin(a)).toFixed(2),
];
// One tile of a ring: the piece between two radii and two angles, with half
// a grout line taken off every side so the gaps are the same width all round.
function tile(r1, r2, a1, a2, fill) {
  const g = grout / 2,
    i1 = g / r1,
    i2 = g / r2;
  const [x1, y1] = pt(r1, a1 + i1),
    [x2, y2] = pt(r2, a1 + i2),
    [x3, y3] = pt(r2, a2 - i2),
    [x4, y4] = pt(r1, a2 - i1);
  return `<path d="M${x1} ${y1}L${x2} ${y2}A${r2} ${r2} 0 0 0 ${x3} ${y3}L${x4} ${y4}A${r1} ${r1} 0 0 1 ${x1} ${y1}Z" fill="${fill}" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/>`;
}
function ring(r1, r2, count, colours) {
  const lift = Math.asin(grout / 2 / r1); // keeps the ring clear of the horizon
  const span = (Math.PI - 2 * lift) / count;
  return Array.from({ length: count }, (_, j) =>
    tile(
      r1,
      r2,
      lift + span * j,
      lift + span * (j + 1),
      colours[j % colours.length],
    ),
  ).join("");
}
const water = (y, h, widths, colours) => {
  const total = widths.reduce((a, b) => a + b, 0) + grout * (widths.length - 1);
  let x = cx - total / 2;
  return widths
    .map((w, j) => {
      const s = `<rect x="${x.toFixed(1)}" y="${y}" width="${w}" height="${h}" rx="7" fill="${colours[j % colours.length]}"/>`;
      x += w + grout;
      return s;
    })
    .join("");
};
const art =
  // the sun: a core and two rings of tiles
  `<path d="M${cx - 58} ${horizon - 6}A58 58 0 0 1 ${cx + 58} ${horizon - 6}Z" fill="#fff6d6" stroke="#fff6d6" stroke-width="5" stroke-linejoin="round"/>` +
  ring(76, 126, 5, ["#f9c95c", "#f6b64a", "#fbd673", "#f6b64a", "#f9c95c"]) +
  ring(143, 193, 7, [
    "#cfe86a",
    "#e3f58a",
    "#bfdd5c",
    "#e9fb97",
    "#bfdd5c",
    "#e3f58a",
    "#cfe86a",
  ]) +
  // the water it rises over: three courses, each shorter than the last
  water(
    horizon + 12,
    30,
    [70, 96, 96, 70],
    ["#63c7b8", "#86dccb", "#74d1c0", "#63c7b8"],
  ) +
  water(horizon + 53, 30, [62, 92, 62], ["#3fa79b", "#55b9ab", "#3fa79b"]) +
  water(horizon + 94, 30, [58, 58], ["#2c8a80", "#34968b"]);

// A flat ground: a gradient here made each large icon about 170 KB, and the
// app stores every icon for offline use.
const ground = "#144a43";
// shape: "round" has transparent corners for desktops and browser tabs;
// "full" bleeds to the edge for platforms that cut their own shape.
// scale keeps the art inside the safe zone of a maskable icon.
const svg = (shape, scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<rect width="512" height="512" rx="${shape === "round" ? 116 : 0}" fill="${ground}"/>` +
  `<g transform="translate(256 256) scale(${scale}) translate(-256 -262)">${art}</g></svg>`;

// The files carry the mark's name, not "icon": a new address is what makes
// phones and desktops fetch the new picture instead of keeping the old one.
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/tessera.svg", svg("round"));
const browser = await chromium.launch();
const shoot = async (name, size, markup, clear) => {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(
    `<body style="margin:0;background:transparent">${markup.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body>`,
  );
  await page.screenshot({
    path: `public/icons/${name}`,
    omitBackground: clear,
  });
  await page.close();
};
await shoot("tessera-192.png", 192, svg("round"), true);
await shoot("tessera-512.png", 512, svg("round"), true);
// iOS cuts its own rounded square and needs an opaque image.
await shoot("tessera-180.png", 180, svg("full", 0.94), false);
await shoot("tessera-maskable-512.png", 512, svg("full", 0.74), false);
await shoot("tessera-32.png", 32, svg("round", 1.08), true);
await browser.close();
console.log("icons written to public/icons");
