// 把專案擁有者的聖誕廣場原樣放進遊戲。這裡只搬運，不改畫面。
//
//     node scripts/winter-plaza/build.mjs <candy-plaza-port 解壓縮後的資料夾>
//     node scripts/winter-plaza/build.mjs --code      只重新產生程式
//
// 程式：assets-src/winter-plaza/ 的原始檔，經過原版 bundle.cjs 的 kit，寫成 standalone-candy-plaza-kit.js。
// 素材：先核對 SHA256SUMS。PNG 轉成無損 WebP（webp.py 逐像素核對），其他檔案原樣複製。
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const code = path.join(root, "assets-src/winter-plaza");
const game = path.join(root, "ro-survivors-frontend-2026-12-02");
const out = path.join(game, "assets/maps/prontera_plaza/winter");
const sums = new Map(readFileSync(path.join(code, "SHA256SUMS"), "utf8").trim().split("\n").map(line => line.split(/\s+\*?(?:\.\/)?/).slice(0, 2).reverse()));

function verified(folder, file) {
  const bytes = readFileSync(path.join(folder, file)), hash = createHash("sha256").update(bytes).digest("hex");
  if (sums.get(file) !== hash) throw Error(`${file} 和 SHA256SUMS 不一致`);
  return bytes;
}

/** The same text the owner's page runs: bundle.cjs makes its replacements, then come the page's own files. */
export function kitSource() {
  const page = path.join(code, "winter_plaza"), names = ["effects.js", "daylight.js", "view.js"];
  for (const file of ["LICENSE", ...readdirSync(page).map(f => "winter_plaza/" + f), ...readdirSync(path.join(code, "_kit/page")).map(f => "_kit/page/" + f)]) verified(code, file);
  const before = process.cwd();
  process.chdir(page);                                   // bundle.cjs reads its files from here
  try {
    const { kit } = createRequire(import.meta.url)(path.join(page, "bundle.cjs"));
    return `// 由 scripts/winter-plaza/build.mjs 產生，不要手改。原始檔在 assets-src/winter-plaza/。
/*
${readFileSync(path.join(code, "LICENSE"), "utf8").trim()}
*/
export function createPlazaKit(fetch) {
${kit}${names.map(name => readFileSync(name, "utf8")).join("")}
return { Scene, Walker, Ground, unpack, PlazaSky, ParkCamera, skyAt, drawSnow, drawWalker, SKY_W, SKY_H, FULL_H, DETAIL, WHEEL, SKY_TIMES };
}
`;
  } finally { process.chdir(before); }
}

function assets(source) {
  mkdirSync(out, { recursive: true });
  const live = "live/winter_plaza/", pictures = [], shipped = {}, sha = file => createHash("sha256").update(readFileSync(file)).digest("hex");
  for (const mood of ["morning", "sunset", "night"]) {
    pictures.push([live + `detail_${mood}.png`, `detail_${mood}.webp`], [`winter_plaza/work/upper/shore_${mood}.png`, `shore_${mood}.webp`]);
    verified(source, live + `move_${mood}_0.webp`);
    copyFileSync(path.join(source, live + `move_${mood}_0.webp`), path.join(out, `move_${mood}_0.webp`));
  }
  for (const file of ["scene.json", "walk/walk_meta.json", "walk/nav.bin", "walk/depth.bin", "walk/light.bin"]) {
    verified(source, live + file);
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    copyFileSync(path.join(source, live + file), path.join(out, file));
  }
  for (const [file] of pictures) verified(source, file);
  execFileSync("python3", [path.join(root, "scripts/winter-plaza/webp.py"), ...pictures.flatMap(([from, to]) => [path.join(source, from), path.join(out, to)])], { stdio: "inherit" });
  // 遊戲裡的每個檔案來自哪個原始檔。測試用它確認素材沒有被換掉。
  const copies = readdirSync(out, { recursive: true }).map(file => file.split(path.sep).join("/")).filter(file => /\.\w+$/.test(file) && file !== "minimap.png" && !pictures.some(([, to]) => to === file)).map(file => [live + file, file]);
  for (const [from, to] of [...pictures, ...copies].sort((a, b) => a[1].localeCompare(b[1]))) shipped[to] = { sha256: sha(path.join(out, to)), from, original: sums.get(from) };
  writeFileSync(path.join(code, "shipped.json"), JSON.stringify(shipped, null, 1) + "\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [source] = process.argv.slice(2);
  if (!source) throw Error("請給 candy-plaza-port 的資料夾，或 --code");
  writeFileSync(path.join(game, "standalone-candy-plaza-kit.js"), kitSource());
  if (source !== "--code") assets(path.join(path.resolve(source), "plaza-source"));
  console.log("完成");
}
