// 在真正的遊戲裡打開主城，給 check-city.mjs 用。
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

export async function openCity(context = {}) {
  const root = fileURLToPath(new URL("../../", import.meta.url)), game = path.join(root, "ro-survivors-frontend-2026-12-02");
  const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: root });
  const url = await new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(Error("The local server did not start")), 15000);
    server.stdout.on("data", chunk => { text += chunk; const found = text.match(/http:\/\/127\.0\.0\.1:\d+\//); if (found) { clearTimeout(timer); resolve(found[0]); } });
  });
  const entry = (await readFile(path.join(game, "index.html"), "utf8")).match(/build\/main-[^"]+\.js/)[0], main = await readFile(path.join(game, entry), "utf8");
  const hook = `;window.__plaza={lobby:()=>ce,make(){const c={...OI('swordsman'),id:crypto.randomUUID(),name:'preview',slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:1,jobLevel:1};io(c);window.dispatchEvent(new Event('ro-local-save-imported'));void os(c.id);}};`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "zh-TW", serviceWorkers: "block", ...context })).newPage(), problems = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", m => /THREE|shader/i.test(m.text()) && m.type() === "error" && problems.push(m.text()));
  await page.route(`**/${entry}`, route => route.fulfill({ contentType: "text/javascript", body: main + hook }));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__plaza && !document.querySelector("#sp-play").disabled, null, { timeout: 120000 });
  await page.locator("#sp-play").click();
  await page.locator("#charselect:not(.hidden)").waitFor();
  await page.evaluate(() => window.__plaza.make());
  await page.waitForFunction(() => window.__plaza.lobby()?.map?.name === "prontera_plaza", null, { timeout: 120000 });
  await page.locator("#loading").waitFor({ state: "hidden", timeout: 120000 });
  await page.addStyleTag({ content: "#charselect{display:none!important}" });
  await page.waitForTimeout(2500);
  return { page, problems, close: async () => { await browser.close(); server.kill(); } };
}
