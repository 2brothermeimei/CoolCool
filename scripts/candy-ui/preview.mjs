// 進入真正的遊戲，把主要介面拍成圖片。放在 scripts/candy-ui/preview.mjs 使用：
//
//     npm ci && npx playwright install chromium
//     node scripts/candy-ui/preview.mjs desktop test-results/ui-before
//     node scripts/candy-ui/preview.mjs phone   test-results/ui-before-phone
//
// CHROME=/path/to/chrome 可改用已安裝的瀏覽器。不會改動任何遊戲檔案或存檔。
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = process.env.REPO ?? fileURLToPath(new URL("../../", import.meta.url));
const game = path.join(root, "ro-survivors-frontend-2026-12-02");
const phone = process.argv[2] === "phone";
const out = path.resolve(process.argv[3] ?? path.join(root, "test-results", phone ? "ui-phone" : "ui-desktop"));
await mkdir(out, { recursive: true });

const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: root });
let browser;
const failed = [], problems = new Set();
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
  const entry = (await readFile(path.join(game, "index.html"), "utf8")).match(/build\/main-[^"]+\.js/)[0];
  const main = await readFile(path.join(game, entry), "utf8");
  const hook = `;window.__ui={lobby:()=>ce,world:()=>W,make(){const c={...OI('swordsman'),id:crypto.randomUUID(),name:'測試角色',slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:20,jobLevel:15};io(c);window.__uiId=c.id;window.dispatchEvent(new Event('ro-local-save-imported'));},go(){void os(window.__uiId);}};`;
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const context = await browser.newContext({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 800 },
    isMobile: phone, hasTouch: phone, locale: "zh-TW", serviceWorkers: "block" });
  const page = await context.newPage();
  page.on("pageerror", error => problems.add(error.message));
  page.on("response", r => { if (r.status() >= 400 && r.url().startsWith(url)) problems.add(`${r.status()} ${r.url()}`); });
  await page.route(`**/${entry}`, route => route.fulfill({ contentType: "text/javascript", body: main + hook }));

  const shot = async (name, action, wait = 900) => {
    try {
      await action?.();
      await page.waitForTimeout(wait);
      await page.screenshot({ path: path.join(out, `${name}.png`), timeout: 90000 });
    } catch (error) { failed.push(`${name}: ${error.message.split("\n")[0]}`); }
  };
  const click = selector => page.evaluate(s => document.querySelector(s).click(), selector);
  const close = async () => {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelectorAll(".overlay:not(.hidden)").forEach(o => o.classList.add("hidden")));
  };
  const talk = id => page.evaluate(id => window.__ui.lobby().npcs.find(n => n.id === id).onTalk(), id);

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await shot("00-loading", null, 300);
  await page.waitForFunction(() => window.__ui && !document.querySelector("#sp-play").disabled, null, { timeout: 120000 });
  await shot("01-title");
  await page.locator("#sp-play").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
  await shot("02-roster-empty");
  await shot("03-create", () => page.locator("#btn-create").click({ timeout: 5000 }));
  await page.locator("#cc-cancel").click({ timeout: 4000 }).catch(() => {});
  await shot("04-roster", () => page.evaluate(() => window.__ui.make()));
  await page.evaluate(() => window.__ui.go());
  await shot("05-enter-plaza", null, 150);
  await page.waitForFunction(() => window.__ui.lobby()?.map?.name === "prontera_plaza", null, { timeout: 120000 });
  await page.locator("#loading").waitFor({ state: "hidden", timeout: 120000 });
  await page.evaluate(() => document.querySelector("#charselect").classList.add("hidden"));
  await shot("06-plaza");
  await shot("07-character", () => click("#lobby-char"));
  for (const [n, tab] of ["inventory", "cards", "pets", "look", "stats", "talents"].entries()) {
    await shot(`07-character-${tab}`, () => page.evaluate(i => document.querySelectorAll("#charpanel .tab-btn")[i].click(), n + 1), 500);
  }
  await click("#cp-back"); await close();
  await shot("08-options", () => click("#lobby-options")); await close();
  for (const id of ["erdi", "lili", "smith", "vendor", "jeweler", "stylist", "petkeeper", "librarian", "chronicle", "presets", "tower"]) {
    await shot(`09-npc-${id}`, () => talk(id)); await close();
  }
  await shot("10-stages", () => talk("captain"));
  await shot("11-difficulty", () => click("#stg-go"));
  await page.evaluate(() => [...document.querySelectorAll(".overlay:not(.hidden) .ro-btn.primary")].filter(b => b.offsetParent).at(-1).click());
  await page.waitForFunction(() => window.__ui.world()?.player, null, { timeout: 90000 });
  await shot("12-battle", null, 5000);
  await shot("13-pause", () => page.keyboard.press("Escape"));
  await page.keyboard.press("Escape");
  await shot("14-level-up", () => page.waitForSelector("#picker:not(.hidden)", { timeout: 90000 }));
  await shot("15-result", () => page.evaluate(() => { document.querySelector("#picker").classList.add("hidden"); window.__ui.world().events.onGameOver(false); }), 2500);
} catch (error) {
  failed.push(error.message.split("\n")[0]);
} finally {
  await browser?.close();
  server.kill();
}
console.log(`圖片在 ${out}。一定要打開看過，程式沒報錯不代表畫面正確。`);
if (problems.size) console.error([...problems].join("\n"));
if (failed.length) { console.error("沒拍到：\n" + failed.join("\n")); process.exitCode = 1; }
