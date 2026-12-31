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

// SIZE=390x844 UI=1 takes a phone picture with the buttons on; ONLY=night picks views by name.
const [width, height] = (process.env.SIZE ?? "1280x800").split("x").map(Number);

// name, zoom (0 far, 1 close), camera turn, x, z (map units, the tree at 0,0), hour of the city's day
const views = [
  ["01-arrival", 0, 0, 0, 68, 9], ["02-hall", 0, 0, -45, -30, 9], ["03-church", 0, 0, 45, -28, 9], ["04-south", 0, 0, 0, 92, 9],
  ["05-stairs", 0.2, 0, -75, 100, 9], ["20-stairs-near", 0.6, 0, 66, 88, 9], ["21-north-stairs", 0.3, 0, 26, -100, 9], ["22-west-stairs", 0.45, 0, -112, -40, 9], ["06-west", 0.2, 0, -125, -45, 9], ["07-north-bridge", 0.2, 0, -32, -128, 9], ["08-smith", 0.2, 0, 74, 14, 9],
  ["09-tree", 0.6, 0, 0, 78, 9], ["10-hall-close", 0.55, 0.5, -46, -32, 9], ["11-church-close", 0.55, -0.5, 46, -30, 9], ["17-close-behind-tree", 0.9, 0, 6, -66, 9], ["18-close-behind-church", 0.8, 0, 66, -92, 9], ["19-close-behind-hall", 0.8, 0, -66, -92, 9], ["12-behind-hall", 0.2, 0, -62, -90, 9], ["14-behind-tree", 0.2, 0, 8, -52, 9], ["15-bridge-end", 0.35, 0, 118, 157, 9], ["16-gate", 0.6, 0, -42, -168, 9], ["13-turned", 0.2, 2.6, 20, -80, 9],
  ["day-1-0600", 1, 0, 14, 92, 6], ["day-2-0900", 1, 0, 14, 92, 9], ["day-3-1200", 1, 0, 14, 92, 12], ["day-4-1600", 1, 0, 14, 92, 16], ["day-5-2000", 1, 0, 14, 92, 20], ["day-6-0400", 1, 0, 14, 92, 4],
  ["night-arrival", 0, 0, 0, 68, 22], ["night-hall", 0.3, 0.3, -46, -30, 22], ["night-south", 0, 0, 0, 92, 22], ["noon-arrival", 0, 0, 0, 78, 12], ["pink-arrival", 0, 0, 0, 78, 6],
].filter(([name]) => !process.env.ONLY || name.match(process.env.ONLY));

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
  const context = await browser.newContext({ viewport: { width, height }, ...(process.env.UI ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}), locale: "zh-TW", serviceWorkers: "block" });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", m => { if (m.type() === "error" || /THREE|candy sky/.test(m.text())) problems.push(m.text()); });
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
  await page.addStyleTag({ content: process.env.UI ? "#charselect{display:none!important}" : "body>*:not(:has(canvas)):not(canvas),#charselect,#lobby-ui,#lobby-labels{display:none!important}" });
  for (const [name, zoom, yaw, x, z, hour] of views) {
    await page.evaluate(([zoom, yaw, x, z, hour]) => {
      const { camera, lobby } = window.__plaza, scene = lobby();
      camera.zoom = camera.targetZoom = zoom;
      camera.yaw = camera.targetYaw = yaw;
      scene.movePath = null;
      if (scene.candySky) { scene.candySky.fixedHour = hour; scene.candySky.pace = null; }
      [scene.player.x, scene.player.y] = scene.spot(x * 6.4, z * 6.4);
    }, [zoom, yaw, x, z, hour]);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(out, `${name}.png`), timeout: 90000 });
  }
  if (process.env.WHOLE) {
    // The whole plaza from the angle of the design picture (30 degrees, almost no perspective).
    for (const hour of process.env.WHOLE.split(",").map(Number)) {
      await page.evaluate(hour => {
        const scene = window.__plaza.lobby(), world = scene.world3d;
        [scene.player.x, scene.player.y] = scene.spot(0, 435);
        window.__plaza.camera.zoom = window.__plaza.camera.targetZoom = 0; window.__plaza.camera.yaw = window.__plaza.camera.targetYaw = 0;
        scene.candySky.fixedHour = hour; scene.candySky.snow = false;
        if (world.wholeView) return;
        const set = world.wholeView = world.setView.bind(world);
        world.setView = (x, y) => {
          set(x, y);
          const camera = world.perspective, far = 9000, pitch = Math.PI / 6, middle = world.map.width * 32;
          camera.fov = 2 * Math.atan(578 / far) * 180 / Math.PI; camera.near = 3000; camera.far = 16000; camera.updateProjectionMatrix();
          camera.position.set(middle, Math.sin(pitch) * far, middle + Math.cos(pitch) * far - 90); camera.lookAt(middle, 0, middle - 90); camera.updateMatrixWorld();
          world.shared.camUp.value.set(0, 1 / Math.cos(pitch), 0); world.shared.camRight.value.set(1, 0, 0);
          world.atmos.farFog.value.set(0, 0); world.atmos.viewRadius.value = 9000;
        };
      }, hour);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `whole-${String(hour).padStart(2, "0")}.png`), timeout: 90000 });
    }
  }
  console.log(`${views.length} pictures in ${out}`);
  if (problems.length) { console.error(problems.join("\n")); process.exitCode = 1; }
} finally {
  await browser?.close();
  server.kill();
}
