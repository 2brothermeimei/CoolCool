// Take pictures of the plaza inside the real game.
//
//     npm ci && npx playwright install chromium
//     node scripts/candy-plaza/preview.mjs [output folder] [built map folder]
//
// The second folder previews a map made by "build.py <folder>" without touching
// the game's own files. Set CHROME to use an installed browser instead.
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../../", import.meta.url));
const game = path.join(root, "ro-survivors-frontend-2026-12-02");
const out = path.resolve(process.argv[2] ?? path.join(root, "test-results/candy-plaza"));
const draft = process.argv[3] && path.resolve(process.argv[3]);

// name, zoom (0 far, 1 close), camera turn, x, z — map units, fountain at 0,0
const views = [
  ["1-arrival", 0, 0, 0, 52], ["2-castle", 0, 0, 0, -130], ["3-stairs", 0, 0, 0, -75],
  ["4-west", 0, 0, -100, 0], ["5-east", 0, 0, 110, 0], ["6-south", 0, 0, 0, 125],
  ["7-bridge", 0.35, 0.4, -140, 0], ["8-shops", 0.55, -2.3, 70, 95],
  ["9-cafe", 0.6, -0.8, 95, -25], ["10-close", 0.7, 0, 10, 62],
];

await mkdir(out, { recursive: true });
const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: root });
let browser;
try {
  const url = await new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(Error("The local server did not start")), 15000);
    server.once("error", reject);
    server.stdout.on("data", chunk => {
      text += chunk;
      const found = text.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (found) { clearTimeout(timer); resolve(found[0]); }
    });
  });
  const html = await readFile(path.join(game, "index.html"), "utf8");
  const entry = html.match(/build\/main-[^"]+\.js/)[0];
  const main = await readFile(path.join(game, entry), "utf8");
  // The same private names the browser tests in tests/ use to make a character.
  const hook = `;window.__plaza={camera:ut,lobby:()=>ce,make(){const c={...OI('swordsman'),id:crypto.randomUUID(),name:'preview',slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:1,jobLevel:1};io(c);window.dispatchEvent(new Event('ro-local-save-imported'));void os(c.id);}};`;
  browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "zh-TW", serviceWorkers: "block" });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("response", r => { if (r.status() >= 400 && !(draft && r.url().includes("/entry-prontera_plaza-"))) problems.push(`${r.status()} ${r.url()}`); });
  await page.route(`**/${entry}`, route => route.fulfill({ contentType: "text/javascript", body: main + hook }));
  if (draft) {
    const types = { ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json" };
    await page.route("**/entry-prontera_plaza-*", route => route.fulfill({ status: 404, body: "" }));
    await page.route("**/maps/prontera_plaza/**", async route => {
      const name = new URL(route.request().url()).pathname.split("/prontera_plaza/")[1];
      await route.fulfill({ body: await readFile(path.join(draft, name)), contentType: types[path.extname(name)] ?? "application/octet-stream" });
    });
  }
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__plaza && !document.querySelector("#sp-play").disabled, null, { timeout: 120000 });
  await page.locator("#sp-play").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
  await page.evaluate(() => window.__plaza.make());
  await page.waitForFunction(() => window.__plaza.lobby()?.map?.name === "prontera_plaza", null, { timeout: 120000 });
  await page.locator("#loading").waitFor({ state: "hidden", timeout: 120000 });
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: "body>*:not(:has(canvas)):not(canvas),#charselect,#lobby-ui,#lobby-labels{display:none!important}" });
  for (const [name, zoom, yaw, x, z] of views) {
    await page.evaluate(([zoom, yaw, x, z]) => {
      const { camera, lobby } = window.__plaza, scene = lobby();
      camera.zoom = camera.targetZoom = zoom;
      camera.yaw = camera.targetYaw = yaw;
      scene.movePath = null;
      [scene.player.x, scene.player.y] = scene.spot(x * 6.4, z * 6.4);
    }, [zoom, yaw, x, z]);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, `${name}.png`), timeout: 90000 });
  }
  console.log(`${views.length} pictures in ${out}`);
  if (problems.length) { console.error(problems.join("\n")); process.exitCode = 1; }
} finally {
  await browser?.close();
  server.kill();
}
