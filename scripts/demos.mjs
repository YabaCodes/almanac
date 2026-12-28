// Copies the 3D files of the demos listed in src/unified/demo/demos.js out of
// a checkout of TalktoFit 3D Exercises (https://github.com/cihataykas/talktofit-3d-exercises, MIT).
//
//   node scripts/demos.mjs <path to the checkout>
//
// It writes public/demos/ (clips for both bodies, and the rigs, skins and
// equipment those clips name) and src/unified/demo/details.json (muscles and
// common mistakes of each demo). Files of demos no longer listed are removed.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { DEMOS } from "../src/unified/demo/demos.js";

const from = process.argv[2];
if (!from || !existsSync(join(from, "data", "catalog.json"))) {
  console.error("Give the path of a checkout of talktofit-3d-exercises.");
  process.exit(1);
}
const data = join(from, "data");
const out = "public/demos";
const catalog = new Map(
  JSON.parse(readFileSync(join(data, "catalog.json"), "utf8")).map((c) => [
    c.id,
    c,
  ]),
);

// A clip names the body and the equipment it needs in the header before its arrays.
function header(file) {
  const bytes = readFileSync(file);
  if (bytes.toString("latin1", 0, 4) !== "TTF1")
    throw new Error(`${file} is not a clip`);
  return JSON.parse(bytes.toString("utf8", 8, bytes.readUInt32LE(4)));
}

const wanted = new Set(["skins/male.jpg", "skins/female.jpg"]);
const details = {};
for (const [id, name] of DEMOS) {
  const entry = catalog.get(id);
  if (!entry) throw new Error(`The library has no exercise "${id}"`);
  if (entry.name !== name)
    throw new Error(
      `"${id}" is named "${entry.name}" in the library, not "${name}"`,
    );
  details[id] = {
    shares: entry.muscles.map((m) => m.share),
    muscles: entry.muscles.map((m) => m.name),
    mistakes: entry.mistakes.map((m) => ({
      id: m.id,
      label: m.label,
      region: m.region,
    })),
  };
  for (const sex of ["male", "female"]) {
    const clip = `clips/${id}-${sex}.bin`;
    wanted.add(clip);
    const h = header(join(data, clip));
    const gear = [
      h.prop,
      h.stationary,
      ...(h.pieces ?? []).map((p) => p[0]),
      ...(h.rigid ?? []),
    ].filter(Boolean);
    for (const pair of [
      `rigs/${h.rig}`,
      ...gear.map((g) => `equipment/${g}`),
    ]) {
      wanted.add(pair + ".json");
      wanted.add(pair + ".bin");
    }
  }
}

rmSync(out, { recursive: true, force: true });
let bytes = 0;
for (const file of [...wanted].sort()) {
  mkdirSync(join(out, file, ".."), { recursive: true });
  cpSync(join(data, file), join(out, file));
  bytes += statSync(join(out, file)).size;
}

let commit = "";
try {
  commit = execFileSync("git", ["-C", from, "rev-parse", "HEAD"], {
    stdio: ["ignore", "pipe", "ignore"],
  })
    .toString()
    .trim();
} catch {
  /* not a git checkout: the notice then names no commit */
}
const licence = readFileSync(join(from, "LICENSE"), "utf8").trim();
writeFileSync(
  join(out, "LICENSE.txt"),
  `The files in this folder, and the player in src/unified/demo/player, are a part of
TalktoFit 3D Exercises: https://github.com/cihataykas/talktofit-3d-exercises${commit ? `\ncommit ${commit}` : ""}

${licence}

--------------------------------------------------------------------------------

The gym machines, benches and cable towers (equipment/gym-*) are meshes from
gym3d: https://github.com/devteamdrew/gym3d

MIT License, Copyright (c) 2026 devteamdrew, under the same terms as above.
`,
);
writeFileSync("src/unified/demo/details.json", JSON.stringify(details) + "\n");

const files = readdirSync(out, { recursive: true }).filter((f) =>
  statSync(join(out, f)).isFile(),
).length;
console.log(
  `${DEMOS.length} demos, ${files} files, ${(bytes / 1e6).toFixed(1)} MB in ${out}`,
);
