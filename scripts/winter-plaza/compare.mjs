// 逐像素比對：同一個瀏覽器裡，專案擁有者的原版網頁和遊戲裡的主城。
//
//     node scripts/winter-plaza/compare.mjs <原版網頁.html> [輸出資料夾]
//
// 原版網頁由 candy-plaza-port 的 bundle.cjs 產生。兩邊固定在同一個時刻，遊戲那邊讓遊戲自己的迴圈去畫。
// 每個時段比對整張 2176x2016 的廣場畫布，再比對視窗裡看到的畫面。設定 CHROME 可指定瀏覽器，SIZES 可指定視窗大小。
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ORIGINAL = "7de31901eb3a3a04d6c4a98774f94cf806bb25fdb096120a5736fe7d6c32ea67";
const root = fileURLToPath(new URL("../../", import.meta.url)), game = path.join(root, "ro-survivors-frontend-2026-12-02");
const out = path.resolve(process.argv[3] ?? path.join(root, "test-results/winter-plaza"));
const sizes = (process.env.SIZES ?? "1280x800,1920x1080,390x844@2,844x390@2").split(",").map(s => s.match(/(\d+)x(\d+)(?:@([\d.]+))?/).slice(1).map(v => Number(v ?? 1)));
const moments = [6, 9, 12, 16, 20, 4].map((hour, i) => [String(hour).padStart(2, "0") + "00", hour, 12 + i * 2.1]);   // 和 cycle.cjs 相同
const html = await readFile(process.argv[2], "utf8");
if (createHash("sha256").update(html).digest("hex") !== ORIGINAL) throw Error("這不是指定的原版網頁");
// 只在最後一行接出變數，並且不啟動它自己的迴圈。前面的程式一個字都沒動。
const last = "$('loading').hidden=true;show();requestAnimationFrame(tick);";
if (html.split(last).length !== 2) throw Error("找不到原版網頁的最後一行");
const hooked = html.replace(last, () => `$('loading').hidden=true;$('dock').style.display='none';window.__original={base,show(hour,time,at){if(at)camera.aim(...at);sky.paint(bg,hour,time,null,true);camera.paint(ctx,base)}};`);

await mkdir(out, { recursive: true });
const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: root });
let browser, failed = 0;
try {
  const url = await new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(Error("The local server did not start")), 15000);
    server.stdout.on("data", chunk => { text += chunk; const found = text.match(/http:\/\/127\.0\.0\.1:\d+\//); if (found) { clearTimeout(timer); resolve(found[0]); } });
  });
  const entry = (await readFile(path.join(game, "index.html"), "utf8")).match(/build\/main-[^"]+\.js/)[0], main = await readFile(path.join(game, entry), "utf8");
  const hook = `;window.__plaza={lobby:()=>ce,make(){const c={...OI('swordsman'),id:crypto.randomUUID(),name:'preview',slot:0,job:'swordsman',look:{gender:'m',hair:1,hairColor:0,cloth:0},record:II(),createdAt:Date.now(),level:1,jobLevel:1};io(c);window.dispatchEvent(new Event('ro-local-save-imported'));void os(c.id);}};`;
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  console.log("瀏覽器", browser.version());
  const read = (page, get) => page.evaluate(async get => {
    const blob = await (0, eval)(get).convertToBlob({ type: "image/png" }), bytes = new Uint8Array(await blob.arrayBuffer());
    let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, get).then(text => Buffer.from(text, "base64"));
  const compare = (a, b, name, sheet) => {
    const [count, total, size] = execFileSync("python3", [path.join(root, "scripts/winter-plaza/diff.py"), a, b, ...(sheet ? [sheet] : [])], { encoding: "utf8" }).trim().split(" ");
    if (count !== "0") failed++;
    console.log(`${name}\t${size}\t不同像素 ${count} / ${total}`);
  };

  for (const [index, [width, height, scale]] of sizes.entries()) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale: "zh-TW", serviceWorkers: "block" });
    const problems = [], open = async () => { const page = await context.newPage(); page.on("pageerror", e => problems.push(e.message)); page.on("console", m => m.type() === "error" && !/fonts.googleapis.com|ERR_/.test(m.text()) && problems.push(m.text())); return page; };
    const original = await open();
    await original.route("**/original.html", route => route.fulfill({ contentType: "text/html", body: hooked }));
    await original.goto(url + "original.html");
    await original.waitForFunction(() => window.__original, null, { timeout: 120000 });

    const page = await open(), asked = [];
    page.on("request", r => r.url().includes("prontera_plaza") && asked.push(new URL(r.url()).pathname.split("/prontera_plaza")[1]));
    await page.route(`**/${entry}`, route => route.fulfill({ contentType: "text/javascript", body: main + hook }));
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__plaza && !document.querySelector("#sp-play").disabled, null, { timeout: 120000 });
    await page.locator("#sp-play").click();
    await page.locator("#charselect:not(.hidden)").waitFor();
    await page.evaluate(() => window.__plaza.make());
    await page.waitForFunction(() => window.__plaza.lobby()?.map?.name === "prontera_plaza", null, { timeout: 120000 });
    await page.locator("#loading").waitFor({ state: "hidden", timeout: 120000 });
    // 只比廣場：把遊戲介面藏起來，人物那一層照常執行，但裡面沒有人
    await page.evaluate(() => { const world = window.__plaza.lobby().world3d, draw = world.render.bind(world); world.render = () => draw({ children: [] }); });
    await page.waitForTimeout(2500);                      // 等進場的光圈消失
    await page.addStyleTag({ content: "body>*:not(#stage),#stage>*:not(.candy-plaza){visibility:hidden!important}" });
    if (index === 0) console.log("主城載入的檔案", [...new Set(asked)].sort().join(" "));

    for (const [name, hour, time] of moments) {
      // 橫放的手機進場時，遊戲的鏡頭比原版低一點（避開按鈕），所以兩邊用遊戲的鏡頭位置比對
      const at = await page.evaluate(() => { const { camera } = window.__plaza.lobby().world3d.view; return [camera.x, camera.y]; });
      await original.evaluate(([hour, time, at]) => { window.__original.show(hour, 500, at); window.__original.show(hour, time, at); }, [hour, time, at]);
      await page.evaluate(async ([hour, time]) => {
        const { view } = window.__plaza.lobby().world3d, frames = async () => { const from = view.last; while (view.last === from) await new Promise(requestAnimationFrame); const next = view.last; while (view.last === next) await new Promise(requestAnimationFrame); };
        view.fixed = { hour, time: 500 }; await frames(); view.fixed = { hour, time }; await frames();
      }, [hour, time]);
      if (index === 0) {
        const files = [path.join(out, `${name}-original.png`), path.join(out, `${name}-game.png`)];
        await writeFile(files[0], await read(original, "window.__original.base"));
        await writeFile(files[1], await read(page, "window.__plaza.lobby().world3d.view.picture.compose()"));
        compare(...files, `${name} 廣場畫布`, path.join(out, `${name}-side-by-side.png`));
      }
      const label = `${width}x${height}${scale === 1 ? "" : "@" + scale}`, files = [path.join(out, `${name}-window-${label}-original.png`), path.join(out, `${name}-window-${label}-game.png`)];
      await original.bringToFront(); await original.screenshot({ path: files[0], timeout: 90000 });
      await page.bringToFront(); await page.screenshot({ path: files[1], timeout: 90000 });
      compare(...files, `${name} 視窗 ${label}`);
    }
    if (index === 0) {
      // 對照組：遊戲晚 0.5 秒，比對必須抓得到差異
      await page.evaluate(async time => { const { view } = window.__plaza.lobby().world3d; view.fixed = { hour: 4, time }; for (let i = 0; i < 2; i++) { const from = view.last; while (view.last === from) await new Promise(requestAnimationFrame); } }, moments.at(-1)[2] + .5);
      const late = path.join(out, "control.png");
      await writeFile(late, await read(page, "window.__plaza.lobby().world3d.view.picture.compose()"));
      const [count] = execFileSync("python3", [path.join(root, "scripts/winter-plaza/diff.py"), path.join(out, "0400-original.png"), late], { encoding: "utf8" }).split(" ");
      console.log(`對照組（故意晚 0.5 秒）不同像素 ${count}`);
      if (count === "0") failed++;
    }
    if (problems.length) { failed++; console.log("錯誤", [...new Set(problems)].slice(0, 6).join("\n")); }
    await context.close();
  }
} finally { await browser?.close(); server.kill(); }
console.log(failed ? `沒有過關：${failed} 項` : "全部相同");
process.exitCode = failed ? 1 : 0;
