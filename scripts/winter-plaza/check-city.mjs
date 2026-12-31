// 主城驗收：行走、點擊、遮擋，以及人物疊上廣場的結果和原版程式比對。
//
//     node scripts/winter-plaza/check-city.mjs          設定 CHROME 可指定瀏覽器
import { openCity } from "./city.mjs";

const { page, problems, close } = await openCity();
let failed = 0;
const say = (name, ok, text) => { if (!ok) failed++; console.log(ok ? "過關" : "沒過", name, text); };
try {
  await page.evaluate(() => {
    const s = window.__plaza.lobby(), world = s.world3d, { ground, view } = world, { picture } = view, { walker } = picture;
    s.menuOpen = () => false; view.calm = { matches: true };
    const floor = [...walker.ground.z.keys()].filter(i => walker.ground.z[i] === walker.ground.z[i]);
    window.__city = { s, world, ground, view, picture, walker, gl: world.renderer.getContext(),
      spots: step => floor.filter((_, i) => i % step === 0).map(i => { const p = walker.ground.pos(i); return { p, at: ground.toGame(p) }; }),
      quad: order => { let found; world.scene.traverse(m => { if (m.renderOrder === order) found = m; }); return found; } };
  });

  // 1. 從出生點走到 17 位 NPC、五座橋的盡頭和兩個門口
  const walks = await page.evaluate(() => {
    const { s, ground, walker } = window.__city, out = [];
    const goals = [...s.npcs.map(n => [n.id, n.x, n.y, 115]), ...["School", "West lane", "East lane", "Guild", "Market", "Townhall", "Chapel"].map(k => [k, ...ground.toGame(walker.meta.places[k]), 12])];
    for (const dt of [1 / 60, 1 / 20]) for (const [name, x, y, near] of goals) {
      [s.player.x, s.player.y] = s.spot(0, 512); s.movePath = null; s.moveTo(x, y); s.talkTo = null;
      for (let n = 0; s.movePath && n < 60 / dt; n++) s.tick(dt);
      const left = Math.round(Math.hypot(s.player.x - x, s.player.y - y));
      if (left > near) out.push(`${name} 還差 ${left}`);
    }
    return { goals: goals.length, out };
  });
  say("行走", !walks.out.length, `${walks.goals} 個目的地，每秒 60 格和 20 格各走一次。${walks.out.join("、")}`);

  // 2. 點擊：畫面上的位置換回地面，和點在 NPC 身上
  const clicks = await page.evaluate(() => {
    const { s, world, spots } = window.__city, { npcs } = s, wrong = [];
    s.npcs = []; let count = 0, worst = 0;
    for (const { at: [x, y] } of spots(97)) {
      const q = world.project(x, y);
      if (q.x < 5 || q.y < 5 || q.x > innerWidth - 5 || q.y > innerHeight - 5) continue;
      const g = world.pickGround(q.x, q.y), back = g && world.project(g.x, g.y);
      count++; worst = Math.max(worst, back ? Math.hypot(back.x - q.x, back.y - q.y) : 99);
    }
    s.npcs = npcs;
    for (const n of npcs) { const q = world.project(n.x, n.y, world.spriteLift(n.top / 2)), g = world.pickGround(q.x, q.y); if (!g || g.x !== n.x || g.y !== n.y) wrong.push(n.id); }
    return { count, worst: +worst.toFixed(1), npcs: npcs.length, wrong };
  });
  say("點擊", clicks.worst < 8 && !clicks.wrong.length, `${clicks.count} 個地面位置最多差 ${clicks.worst} 像素，${clicks.npcs} 位 NPC ${clicks.wrong.length ? "點錯 " + clicks.wrong : "都點得到"}`);

  // 3. 遮擋：顯示卡的結果和原版 Walker.paint() 的公式逐像素比對
  await page.evaluate(() => {
    const c = window.__city, { s, world, gl, view } = c, others = s.entityLayer.children.slice(), flush = world.shadows.flush.bind(world.shadows);
    s.tick = () => {}; world.star = () => {}; world.shadows.flush = () => { world.shadows.count = 0; flush(); };
    c.stand = (x, y) => { [s.player.x, s.player.y] = [x, y]; s.player.view.position.set(x, y); for (const k of others) k.visible = k === s.player.view; view.spot = world.toMap(x, y); view.camera.manual(); view.camera.zoom = 1; view.camera.aim(...view.spot); };
    c.draw = () => { world.setView(s.player.x, s.player.y); world.render(s.entityLayer); return world.region; };
    c.read = r => { const pixels = new Uint8ClampedArray(r.w * r.h * 4); gl.readPixels(0, 0, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, pixels); return pixels; };
  });
  const cover = await page.evaluate(() => {
    const { world, view, walker, quad, spots, stand, draw, read } = window.__city, wall = quad(-1000).material, COS = Math.sqrt(.75);
    let all = 0, hidden = 0, wrong = 0;
    view.fixed = { hour: 9, time: 14.1 };
    for (const { p, at } of spots(211)) {
      stand(...at);
      wall.visible = false; const r = { ...draw() }, whole = read(r); wall.visible = true; draw(); const seen = read(r);
      const own = (p[0] - p[1]) * Math.sqrt(3 / 8) + p[2] * .5, foot = walker.px(p)[1];
      for (let j = 0; j < whole.length; j += 4) {
        if (!whole[j + 3]) continue;
        const X = r.x + j / 4 % r.w, Y = r.y + r.h - 1 - Math.floor(j / 4 / r.w), u = X >> 1, v = (Y >> 1) - 328;
        const d = u >= 0 && v >= 0 && u < 1088 && v < 680 ? walker.depth[v * 1088 + u] : 0, hide = !!d && d / 100 - 64 > own + (foot + 328 - (Y + .5) / 2) * .5 / (32 * COS) + .14;
        all++; if (hide) hidden++; if (hide !== !seen[j + 3]) wrong++;
      }
    }
    return { all, hidden, wrong };
  });
  say("遮擋", cover.wrong / cover.all < .0002, `${cover.all} 個人物像素，${cover.hidden} 個應該被擋住，和原版公式不同的有 ${cover.wrong} 個`);

  // 4. 讓原版程式把遊戲角色當成它的小熊來畫（含光照、燈的光暈、天色），再和遊戲畫面比對
  const drawn = await page.evaluate(() => {
    const { world, view, picture, walker, quad, spots, stand, draw, read } = window.__city, { kit } = picture, lit = world.shine, out = [];
    const paper = new OffscreenCanvas(2176, 2016), g = paper.getContext("2d", { alpha: false }); g.scale(2, 2);
    for (const [hour, time] of [[6, 12], [9, 14.1], [12, 16.2], [16, 18.3], [18.4, 30.5], [20, 20.4], [4, 22.5]]) {
      let count = 0, over2 = 0, most = 0;
      for (const { p, at } of spots(1493)) {
        stand(...at); view.fixed = { hour, time }; view.last = view.painted = 0;
        const light = on => { quad(900).material.visible = quad(1000).material.visible = on; world.shine = on ? lit : () => Math.round(255 / 1.05) * 65793; world.atmos.envTint.value.setScalar(on ? 1.05 : 255 / 243); };
        light(false); const r = { ...draw() }, bare = read(r);
        const pictures = {}, bear = mood => {
          const [u, v] = world.toMap(...at), shine = walker.shine(u, v - 328 - 10, mood).map(c => .38 + .62 * c), im = new ImageData(r.w, r.h);
          for (let k = 0; k < r.h; k++) for (let q = 0; q < r.w; q++) {
            const f = ((r.h - 1 - k) * r.w + q) * 4, t = (k * r.w + q) * 4, a = bare[f + 3];
            if (a) { for (let c = 0; c < 3; c++) im.data[t + c] = bare[f + c] * 255 / a * shine[c]; im.data[t + 3] = a; }
          }
          const c = new OffscreenCanvas(r.w, r.h); c.getContext("2d").putImageData(im, 0, 0); return c;
        };
        picture.sky.paint(g, hour, time, { seat: null, depth: [], meta: { width: 1 }, p, px: () => [0, 0], near: (p[0] - p[1]) * Math.SQRT1_2 + .05, fraction: 1,
          paint(q, mood) { q.drawImage(pictures[mood] ??= bear(mood), r.x / 2, r.y / 2 - kit.SKY_H, r.w / 2, r.h / 2); } }, false);
        light(true); draw();
        const [u, v] = world.toMap(...at), x = Math.max(r.x, Math.round(u * 2) - 60), y = Math.max(r.y, Math.round(v * 2) - 110), w = Math.min(120, r.x + r.w - x), h = Math.min(125, r.y + r.h - y);
        const A = g.getImageData(x, y, w, h).data, B = picture.whole.g.getImageData(x, y, w, h).data;
        for (let k = 0; k < A.length; k += 4) { const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])); count++; if (d > 2) over2++; most = Math.max(most, d); }
      }
      out.push({ hour, count, over2, most });
    }
    return out;
  });
  for (const { hour, count, over2, most } of drawn) say(`人物 ${hour} 點`, most <= 8, `${count} 個像素，最多差 ${most} / 255，差超過 2 的有 ${over2} 個`);
  say("程式錯誤", !problems.length, [...new Set(problems)].join("\n") || "沒有");
} finally { await close(); }
console.log(failed ? `沒有過關：${failed} 項` : "全部過關");
process.exitCode = failed ? 1 : 0;
