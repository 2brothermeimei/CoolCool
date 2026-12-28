import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url);
const main = await readFile(new URL("ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js", root), "utf8");
const server = spawn("python3", ["serve_local.py", "--no-browser", "--port", "0"], { cwd: fileURLToPath(root) });
let browser;
try {
  const url = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("Local server did not start")), 10000);
    server.stdout.on("data", data => {
      const match = String(data).match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (match) { clearTimeout(timeout); resolve(match[0]); }
    });
    server.once("error", reject);
  });
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ locale: "zh-TW", serviceWorkers: "block",
    viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  if(process.env.CHRONO_CAPTURE)await page.exposeFunction("captureChrono",async name=>{
    await page.screenshot({path:process.env.CHRONO_CAPTURE+"/"+name+".png"});
  });
  const errors = new Set(), failures = new Set();
  page.on("pageerror", error => errors.add(error.message));
  page.on("console", message => { if (message.text().startsWith("chrono:")) console.log(message.text()); });
  page.on("response", res => { if (res.status() >= 400) failures.add(res.url().replace(url,"/")); });
  // Deliberately silent local smoke test; do not request external audio or services.
  await page.route("**/*", route => {
    const request = route.request();
    if (/\/(?:bgm|sounds)\/|\.(?:wav|ogg|mp3|m4a|opus)(?:\?|$)/i.test(request.url())) return route.fulfill({ status: 204 });
    if (!request.url().startsWith(url)) return route.abort();
    return route.continue();
  });
  await page.route("**/build/main-B5fPZH1M.js", route => route.fulfill({
    contentType: "text/javascript", body: main + "\nwindow.chronoLife = " + lifecycle.toString() + "\nwindow.chronoTest = " + smoke.toString() +
      "\nwindow.openChronoCreator = () => { Gt.hide(); aG(0,c=>{if(c){io(c);window.chronoCreated=c.id}}); };"+
      "\nwindow.openChronoTalents = () => LG(window.chronoCreated,{onBack(){}});"+
      "\nwindow.seedChronoTalents = () => { const c=st(window.chronoCreated); c.jobLevel=50;c.talents={...c.talents,[CHRONO_JOB+'.3.paw_might']:5,[CHRONO_JOB+'.3.sweep']:1,[CHRONO_JOB+'.3.light']:5,[CHRONO_JOB+'.3.guard']:1,[CHRONO_JOB+'.0.mark']:5,[CHRONO_JOB+'.0.field']:1,[CHRONO_JOB+'.1.reach']:5,[CHRONO_JOB+'.1.wheel']:1,[CHRONO_JOB+'.2.pace']:5,[CHRONO_JOB+'.2.chime']:1};io(c); };",
  }));
  // Only opt-in art experiments substitute the sheets. CHRONO_FRAMES by
  // itself exercises the shipped assets, including the slot picker packs.
  const pilot = process.env.CHRONO_SE_PILOT;
  const pilotAssets = new Set();
  if (pilot) {
    await page.route(/\/assets\/parts\/body_chrono_walker_1(?:_sword)?_m\.(?:pal\.)?(?:json|png)(?:\?.*)?$/, route => {
      const name = new URL(route.request().url()).pathname.split("/").pop();
      pilotAssets.add(name);
      const dir = name.includes("_sword_") ? "sword/" : "";
      return route.fulfill({path: fileURLToPath(new URL("docs/chrono-walker-se/" + dir + name, root))});
    });
  }
  await page.addInitScript(({frames, verifyPacks}) => {
    window.chronoSeFrames = frames;
    window.chronoVerifyPacks = verifyPacks;
  }, {frames: process.env.CHRONO_FRAMES === "1" || pilot === "frames", verifyPacks: !pilot});
  await page.goto(url, { waitUntil: "domcontentloaded" });
  try {
    await page.waitForFunction(() => window.chronoTest && !document.querySelector("#sp-play").disabled, null, { timeout: 120000 });
    await page.evaluate(() => window.openChronoCreator());
    await page.locator("#cc-jobs button").filter({ hasText: "力力・時序行者" }).click();
    await page.locator("#cc-name").fill("力力試跑");
    await page.locator("#cc-ok").click();
    await page.waitForFunction(() => window.chronoCreated, null, { timeout: 8000 });
    await page.evaluate(() => window.openChronoTalents());
    await page.locator('#charpanel .tab-btn[data-tab="talents"]').click();
    const bottomTab=page.locator('#cp-trees [data-b="3"]'); if(await bottomTab.isVisible())await bottomTab.click();
    await page.locator('#cp-trees [data-t="chrono_walker_1.3.moon"]').click();
    if(process.env.CHRONO_LIFECYCLE==="1"){
      await page.locator('[data-chrono-skill="chrono_moon"]').click();
      const id=await page.evaluate(()=>window.chronoCreated);
      const first=await page.evaluate(id=>window.chronoLife(id,true),id);
      assert.equal(first.jobLevel,1);
      await page.locator("#gameover").waitFor({state:"visible"});
      await page.reload({waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.chronoLife&&!document.querySelector("#sp-play").disabled,null,{timeout:120000});
      const second=await page.evaluate(id=>window.chronoLife(id,false),id);
      assert.deepEqual(second,first);
      console.log("Guest death, reload and re-entry verified",second);
    }else{
      await page.evaluate(() => window.seedChronoTalents());
      await page.evaluate(() => window.openChronoTalents());
      await page.locator('#charpanel .tab-btn[data-tab="talents"]').click();
      for (const id of ["chrono_moon","chrono_sweep","chrono_guard"]) await page.locator(`[data-chrono-skill="${id}"]`).click();
      assert.ok(await page.locator('[data-chrono-skill="chrono_field"]').isDisabled(), "Fourth optional skill cannot fit");
      console.log(await page.evaluate(() => Promise.race([window.chronoTest(), new Promise((_, reject) => setTimeout(() => reject(Error("Expedition test timed out")), window.captureChrono || window.chronoSeFrames ? 480000 : 80000))])));
    }
  } catch (error) {
    console.error("Browser errors:", [...errors], "HTTP failures:", [...failures].slice(0, 45));
    console.error((await page.locator("body").innerText()).slice(-1800));
    throw error;
  }
  if (pilot) assert.equal(pilotAssets.size, 6, "Expected both pilot atlases, palettes and JSON");
  assert.deepEqual([...errors], []);
} finally {
  server.kill();
  await browser?.close();
}

async function smoke() {
  const check = (value, reason) => { if (!value) throw new Error(reason); };
  const def = Wt.find(job => job.id === CHRONO_JOB);
  check(def?.start === CHRONO_PAW, "Creation job registry");
  check(re.icons.get(CHRONO_PAW) && re.icons.get(CHRONO_MOON), "Skill icon registration");
  const bare = await Ta(CHRONO_JOB, { gender: "f", hair: 1, hairColor: 0, cloth: 0 }, {});
  const one = await Ta(CHRONO_JOB, { gender: "f", hair: 1, hairColor: 0, cloth: 0 }, {weapon: 1101});
  const two = await Ta(CHRONO_JOB, { gender: "m", hair: 1, hairColor: 0, cloth: 0 }, {weapon: 1163});
  check(bare.body && one.chronoPawBody === bare.body && two.body === one.body && !one.weapon,
    "A sword uses the embedded Lili atlas, with no duplicate weapon layer");
  check(one.body.actions.chrono_moon_cast.dirs[0].length === 10, "Synchronized sword action resolution");
  if (window.chronoVerifyPacks) {
    // Compare the compact idle / walk / ready assets with the actual full
    // sheets. The frame dimensions alone won't catch an outdated drawing.
    const selection = re.entryMedia.selection;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext("2d");
    const draw = (parts, action, i) => {
      ctx.clearRect(0,0,192,192);
      Ui(ctx,parts,action,0,i,96,132);
      return canvas.toDataURL();
    };
    let checked = 0;
    const look = {gender:"f",hair:1,hairColor:0,cloth:0};
    for (const [full,gear] of [[bare,{}],[one,{weapon:1101}]]) {
      const idle = await Ta(CHRONO_JOB,look,gear,selection.idle);
      const motion = await Ta(CHRONO_JOB,look,gear,selection.motion);
      for (const key of ["idle","walk","ready"]) {
        const count = key === "idle" ? 1 : full.body.actions[key].dirs[0].length;
        for (let i=0;i<count;i++) {
          check(draw(full,key,i) === draw(key==="idle" ? idle : motion,key,i),
            "Stale selection pose " + (gear.weapon ? "sword" : "bare") + " " + key + " " + i);
          checked++;
        }
      }
    }
    console.log("chrono: selection and game match for " + checked + " frames");
  }
  const face = sheets => {
    const canvas = document.createElement("canvas");
    jC(canvas, sheets);
    const pixels = canvas.getContext("2d").getImageData(0, 0, 96, 96).data;
    const extents = {left:96, top:96, right:-1, bottom:-1};
    for (let y=0;y<96;y++) for (let x=0;x<96;x++) {
      if (!pixels[(y*96+x)*4+3]) continue;
      extents.left=Math.min(extents.left,x); extents.top=Math.min(extents.top,y);
      extents.right=Math.max(extents.right,x); extents.bottom=Math.max(extents.bottom,y);
    }
    return { image: canvas.toDataURL(), ...extents };
  };
  const portrait = face(bare);
  check(portrait.image === face(one).image && portrait.image === face(two).image,
    "Bare, sword and two-handed sword use the same HUD face");
  check(portrait.top >= 8 && portrait.top <= 11 && portrait.bottom >= 72 &&
    portrait.bottom <= 79 && Math.abs((portrait.left + portrait.right)/2 - 47.5) <= 1,
    `Portrait keeps both ears in frame and centers the face: ${JSON.stringify({...portrait,image:undefined})}`);

  const equipped = st(window.chronoCreated);
  check(equipped?.job === CHRONO_JOB, "Created and reloaded the selected character");
  const sword = equipped.inventory.find(item => item.uid === equipped.equipped.weapon);
  check(sword?.itemId === 1101 && Ao(equipped,Ae[1163]) && !Ao(equipped,Ae[1201]), "Sword equip eligibility");
  const beforeStats = JSON.stringify(equipped.stats);
  const start = hero=>yg(hero).starts.map(item=>item.skill).join();
  check(start(equipped)===[CHRONO_PAW,CHRONO_MOON,"chrono_sweep","chrono_guard"].join(),
    "The actual four-slot selection persisted");
  check(e5(CHRONO_JOB).length===42,"42 native talent nodes plus starting paw");
  const blade = key=>It[CHRONO_JOB+".0."+key];
  const twenty={ [blade("mark").id]:5,[blade("tip").id]:3,[blade("field").id]:1,
    [blade("field_area").id]:4,[blade("edge").id]:5,[blade("heavy").id]:5,
    [blade("field_cd").id]:3,[blade("field_life").id]:3 };
  check(ob(blade("hunt"),CHRONO_JOB,50,twenty),"Can choose first branch capstone");
  twenty[blade("hunt").id]=1;
  check(!ob(blade("linger"),CHRONO_JOB,50,twenty),"Opposite capstone blocked");
  check(!Bk(blade("mark"),twenty),"Cannot refund a required talent");
  const swordRaw=Object.fromEntries(e5(CHRONO_JOB).filter(n=>n.id.includes(".3.")||n.id.endsWith(".tip")||n.id.endsWith(".stride")).map(n=>[n.id,n.maxRank]));
  check(Object.values(swordRaw).reduce((a,b)=>a+b,0)===50,"Sword build uses 50 points");
  const legalSword=PE(Object.entries(swordRaw),CHRONO_JOB,50);
  check(Object.entries(swordRaw).every(([key,r])=>legalSword[key]===r),"Sword talents survive native save validation");
  const inflated=Object.fromEntries(e5(CHRONO_JOB).map(n=>[n.id,n.maxRank]));
  const sanitized=PE(Object.entries(inflated),CHRONO_JOB,80);
  check(Object.values(sanitized).reduce((a,b)=>a+b,0)===50,"50-point cap even with excess Job levels");
  hI(equipped,"weapon");
  check(start(equipped)===[CHRONO_PAW,"chrono_sweep","chrono_guard"].join(), "Unequipped lunar skill is absent");
  check(X5(equipped,sword.uid) && JSON.stringify(equipped.stats) === beforeStats,
    "Re-equipping uses the existing item");
  io(equipped);
  console.log("chrono: creation, equipment and loadout verified");
  ve("charpanel");
  Es.ticker.stop();
  await Zi(st(equipped.id), undefined, {...An,pace:1}, "prontera");
  console.log("chrono: expedition constructed");
  await W.world3d.whenReady();
  check(W.slots.includes(CHRONO_PAW) && W.slots.includes(CHRONO_MOON), "Actual expedition skill slots");
  const game = W, player = game.player;
  if (window.chronoSeFrames) {
    // Wait for the map and the player to be visible before freezing combat.
    game.state = "playing";
    for (const skill of game.weapons) skill.timer = 30;
    game.advance(1/60);
    game.advance(1/60);
    W.renderWorld();
    Es.render();
    const sprite = player.sprite;
    const directions = ["s", "sw", "w", "nw", "n", "ne", "e", "se"];
    const counts = {walk:8, idle:3, attack:5, cast:6, sit:3, pickup:3, ready:6,
      hurt:3, freeze:1, freeze2:1, dead:1, attack2:9, attack3:8};
    async function verifyAction(sheets, key, unique) {
      const swordPilot = sheets === one;
      const action = sheets.body.actions[key];
      let checked = 0;
      const fullHeight = key === "idle" || key === "walk";
      for (const [dir, label] of directions.entries()) {
        sprite.dir = dir;
        sprite.speed = 1;
        const seq = action.dirs[dir];
        check(seq.length === (key === "chrono_moon_cast" ? 10 : counts[key]), key + " count");
        if (key === "chrono_moon_cast") {
          const slash = sheets.body.actions.attack2.dirs[dir];
          check(action.delay === 100 && seq.every(([id], i) => id === slash[i > 4 ? i - 1 : i][0]),
            label + " moon slash must hold the fifth pose for two slots");
        }
        if (!fullHeight && key !== "sit" && dir % 2 === 0) {
          check(seq.every(([id], i) => id === action.dirs[dir + 1][i][0]),
            label + " must use the adjacent diagonal " + key + " frames");
        }
        sprite.play(key, true, true);
        sprite.time = action.delay * 0.01;
        for (const [frame, [id]] of seq.entries()) {
          // Idle and sitting use head direction. The other actions advance on the clock.
          sprite.headDir = key === "idle" || key === "sit" ? frame : 0;
          sprite.refresh();
          const tex = sprite.sprites.get("body").texture;
          const tag = (swordPilot ? "sword-" : "") + label + "-" + key + "-" + frame;
          check(tex === sheets.body.textures[id], tag + " texture");
          check(Math.abs((1 - tex.defaultAnchor.y) * tex.height - 4) < .01, tag + " baseline");
          unique.add(id);
          if (fullHeight) check(Math.abs(tex.height - 74) <= 1, tag + " height");
          W.renderWorld();
          Es.render();
          if (window.captureChrono) await window.captureChrono(tag);
          checked++;
          sprite.update(action.delay);
        }
        if (key === "walk") {
          check(sprite.sprites.get("body").texture === sheets.body.textures[seq[0][0]],
            label + " walk did not loop back to frame one");
        }
      }
      return checked;
    }
    for (const sheets of [bare, one]) {
      sprite.setSheets(sheets);
      const unique = new Set();
      let checked = 0;
      for (const key of Object.keys(counts)) {
        checked += await verifyAction(sheets, key, unique);
      }
      check(checked === 456 && unique.size === 240, "Unexpected number of preview frames");
      if (sheets === one) {
        const moon = await verifyAction(sheets, "chrono_moon_cast", unique);
        check(moon === 80 && unique.size === 240, "Moon slash must reuse the sword atlas");
      }
    }
    // Exercise the normal input and animation clocks with the sword equipped.
    // Start each short walk on the same clear spot, well before the first cast.
    const startX = player.x, startY = player.y;
    for (const [dir, keys] of ["s", "sa", "a", "aw", "w", "wd", "d", "ds"].entries()) {
      game.keys.clear();
      player.x = startX;
      player.y = startY;
      game.advance(1/60);
      for (const key of keys) game.keys.add(key);
      const walk = one.body.actions.walk.dirs[dir];
      const seen = [];
      for (let tick = 0; tick < 64; tick++) {
        const {x,y}=player;
        game.advance(1/60);
        check(sprite.dir === dir, keys + " walk direction");
        const distance = Math.hypot(player.x-x,player.y-y);
        const cyclesPerSecond = Math.min(distance*60/68,3.6);
        check(Math.abs(sprite.speed*1000/sprite.duration-cyclesPerSecond)<1e-6, keys + " walk cadence");
        const texture = sprite.sprites.get("body").texture;
        const index = walk.findIndex(([id]) => one.body.textures[id] === texture);
        if (seen.at(-1) !== index) seen.push(index);
      }
      check(Math.hypot(player.x - startX, player.y - startY) > 1, keys + " did not move");
      check(seen.length > 8 && seen.every((frame, i) => frame === i % 8), keys + " walk sequence");
    }
    game.keys.clear();
    return "Verified 240 bare and 240 sword poses in 992 slots including moon slash, ground anchors, 16 walk loops and 8 sword movement directions";
  }
  // Real native card filters and upgrade application, without changing the live loadout.
  const expected = {
    chrono_paw: ["dmg","cd","reach"], chrono_sweep: ["dmg","cd","area"],
    chrono_moon: ["dmg","cd","area"], chrono_field: ["cd","area"],
    chrono_guard: ["cd","duration"], chrono_wheel: ["dmg","cd","area"],
    chrono_chime: ["dmg","area"],
  };
  for (const [id, keys] of Object.entries(expected)) {
    const skill=we[id].create();
    check(skill.upgradeAspects().join()===keys.join(), id+" native card pool");
    for(const key of keys) {
      const amount={dmg:.2,cd:.06,reach:.12,area:.12,duration:.25}[key];
      check(skill.cardsGive(key),id+" "+key);
      skill.applyUpgrade({aspect:key,amount,rarity:0});
      check(skill.up[key]===amount,id+" card not applied: "+key);
    }
  }
  const bossCard = ns.damageMult.find(fn=>fn.toString().includes("physicalBossDamage"));
  const stats={ext:{}};
  for(const bonus of Zt[4140].bonuses)bonus.apply(stats,1);
  for(const id of Object.keys(expected)){
    const physical=["chrono_paw","chrono_moon","chrono_sweep","chrono_wheel"].includes(id);
    const mult=bossCard({stats},{def:{boss:true,id:"eclipse"}},{src:id});
    check(mult===(physical?1.25:1),id+" Abysmal Knight card mismatch: "+mult);
  }
  // Stationary real engine enemies make the geometry deterministic while the
  // scene, weapon updates, native hit handling, clock and FX run unchanged.
  game.spawn = () => {};
  game.updateEnemies = () => {};
  const aim = Array.from({length: 8}, (_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
    .find(([dx,dy])=>[70,-70].every(r=>!game.walk || game.walk.lineClear(player.x, player.y, player.x+dx*r, player.y+dy*r)));
  check(aim, "Open ground for both target positions");
  const [dx,dy]=aim;
  const mob = r => game.spawnEnemy("poring", 12, false, {x:player.x+dx*r, y:player.y+dy*r});
  const front=mob(58), rear=mob(-58);
  check(front && rear, "Spawned two actual expedition targets");
  const moon = game.weapons.find(w=>w.id===CHRONO_MOON);
  const paw = game.weapons.find(w=>w.id===CHRONO_PAW);
  game.state="playing";
  for (const skill of game.weapons) skill.timer=30;
  moon.timer=0;
  [player.facingX,player.facingY]=aim;
  const advance = frames => { for(let i=0;i<frames;i++) game.advance(1/60); };
  async function capture(name){
    if(!window.captureChrono)return;
    W.renderWorld();
    Es.render();
    await window.captureChrono(name);
  }
  if(window.captureChrono){
    moon.timer=30;
    advance(2);
    await capture("idle");
    moon.timer=0;
  }
  const health=front.hp, back=rear.hp;
  advance(21);
  await capture("mark");
  check(front.hp === health && chronoSlowFactor(front,game.time) === .65, "First crescent slows with no damage");
  advance(25);
  await capture("burst");
  check(front.hp < health && rear.hp === back && moon.casts === 1 && moon.timer > 0, "Second crescent hits front once and leaves rear untouched");
  advance(27);
  const afterMoon = front.hp;
  paw.timer=0;
  advance(18);
  await capture("paw");
  check(front.hp < afterMoon && rear.hp === back && paw.casts === 1, "Actual native paw hit and no rear damage");
  W.renderWorld();
  Es.render();
  const sweep=game.weapons.find(w=>w.id==="chrono_sweep");
  const guard=game.weapons.find(w=>w.id==="chrono_guard");
  advance(23);
  // Freeze only the enemies, then move the caster outside ordinary reach
  // between the native skill release and the delayed contact frame.
  const origin={x:player.x,y:player.y};
  const locked=mob(45), initial=locked.hp;
  [player.facingX,player.facingY]=aim;
  paw.timer=0;
  advance(1);
  check(paw.casts===2 && locked.hp===initial,"Paw started, damage still pending");
  player.x=origin.x-30*dx;player.y=origin.y-30*dy;
  advance(17);
  check(locked.hp<initial && rear.hp===back && paw.casts===2,"Retreat preserves the original hit only");
  Object.assign(player,origin);
  advance(23);
  mob(28);mob(40);mob(44);sweep.timer=guard.timer=0;
  advance(4);
  await capture("sweep");
  check(sweep.casts===1 && guard.casts===1 && game.buffValue("chronoGuard")===.2,`Sweep and guard work in expedition: ${sweep.casts}/${guard.casts}/${game.buffValue("chronoGuard")}`);
  // Let all three attacks come due during the sweep. The ready paw gets
  // the first slot, then moon, then the older sweep ahead of a new paw.
  const swordSheets=player.chronoPose.restore;
  check(swordSheets?.chronoPawBody,"Sword sheets retained during sweep");
  check(Math.abs(player.sprite.speed*350-player.sprite.duration)<.01,"Sweep fits the 350 ms lock");
  const sweepFrames=new Set([player.sprite.sprites.get("body").texture]);
  for(const skill of game.weapons)skill.timer=30;
  paw.timer=moon.timer=sweep.timer=0;
  advance(1);
  check([paw,moon,sweep].every(w=>w.timer===0),"Animation wait does not use idle delay");
  const until=(test,limit)=>{for(let i=0;i<limit&&!test();i++)advance(1);return test()};
  check(until(()=>{
    if(paw.casts===3)return true;
    sweepFrames.add(player.sprite.sprites.get("body").texture);
    return false;
  },24),"Ready paw after sweep");
  check(sweepFrames.size===5,"All five sweep frames shown before the next paw");
  check(until(()=>moon.casts===2,32),"Moon releases immediately after paw");
  check(player.sprite.sheets===swordSheets,"Sword restored for chained moon");
  check(until(()=>sweep.casts===2,62)&&paw.casts===3,"Waiting sweep before the next paw");
  const firstRun={skills:[...game.slots], moon:moon.casts, paw:paw.casts, sweep:sweep.casts, guard:guard.casts};
  game.state="over";
  Pc(true);
  check(document.querySelector("#go-title").textContent.length,"Actual settlement screen");
  cl();ve("gameover");
  const next=st(equipped.id);
  check(next.equipped.weapon===equipped.equipped.weapon && next.talents[CHRONO_JOB+".0.field"]===1,"Gear and points survive settlement");
  next.chronoSlots=["chrono_field","chrono_wheel","chrono_chime"];
  io(next);
  await Zi(st(next.id),undefined,{...An,pace:1},"prontera");
  await W.world3d.whenReady();
  const second=W;
  check(second!==game && second.slots.join()===[CHRONO_PAW,"chrono_field","chrono_wheel","chrono_chime"].join(),"New expedition has only new loadout");
  second.spawn=()=>{};second.updateEnemies=()=>{};second.state="playing";
  const source=second.player;
  const p={x:source.x,y:source.y};
  const nextAim=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
    .find(([x,y])=>!second.walk||second.walk.lineClear(p.x,p.y,p.x+60*x,p.y+60*y));
  check(nextAim,"No open lane to test all branches");
  [source.facingX,source.facingY]=nextAim;
  const gauge=second.spawnEnemy("poring",80,false,{x:p.x+nextAim[0]*18,y:p.y+nextAim[1]*18});
  const field=second.weapons.find(w=>w.id==="chrono_field");
  const wheel=second.weapons.find(w=>w.id==="chrono_wheel");
  const chime=second.weapons.find(w=>w.id==="chrono_chime");
  const castFrames=new Set();
  function nextFrames(n){
    for(let i=0;i<n;i++){
      second.advance(1/60);
      if(source.sprite.actionName==="cast"){
        check(wheel.casts && !source.chronoPose && source.sprite.sheets.body===one.body,
          "Wheel waits for paw recovery and the sword sheet");
        castFrames.add(source.sprite.sprites.get("body").texture);
      }
    }
  }
  let elapsed=0;
  if(window.captureChrono){
    while(!wheel.casts&&elapsed<85){nextFrames(1);elapsed++;}
    check(wheel.casts,"Wheel launched before capture");
    nextFrames(13);elapsed+=13;
    await capture("wheel");
  }
  nextFrames(106-elapsed);
  check(castFrames.size===6,"Wheel plays all six casting frames");
  await capture("field");
  check(field.casts>=1 && chronoSlowFactor(gauge,second.time)<1,"Armed mark activates a native field and slows an enemy");
  check(wheel.casts>=1 && gauge.hp<gauge.maxHp,"Returning projectile damages actual enemies");
  nextFrames(67);
  await capture("chime");
  check(chime.casts>=1,"Three-beat chime releases in the second run");
  second.renderWorld();Es.render();
  return {job:def.id,firstRun,secondRun:{slots:second.slots,field:field.casts,wheel:wheel.casts,chime:chime.casts},settlement:true};

}

async function lifecycle(id,first){
  const c=st(id);
  if(c?.job!==CHRONO_JOB||c.talents[CHRONO_JOB+".3.moon"]!==1)throw Error("Missing guest or moon talent");
  const saved=structuredClone({id:c.id,jobLevel:c.jobLevel,stats:c.stats,talents:c.talents,slots:c.chronoSlots,weapon:c.equipped.weapon});
  if(first)ve("charpanel");else Gt.hide();
  Es.ticker.stop();
  await Zi(c,undefined,{...An,pace:1},"prontera");
  await W.world3d.whenReady();
  const g=W;
  console.log("chrono: guest "+JSON.stringify([g.state,g.slots,g.hp,g.stats.maxHp]));
  if(g.slots.join()!==[CHRONO_PAW,CHRONO_MOON].join()||g.player.dead||g.hp!==g.stats.maxHp)throw Error("Invalid starting state");
  if(first){
    if(g.state!=="playing")throw Error("Expedition not running");
    g.hurtPlayer(g.stats.maxHp*10,undefined,true);
    if(!g.player.dead)throw Error("Lethal damage did not cause death");
    for(let i=0;i<100&&g.state!=="over";i++)g.advance(1/60);
    if(g.state!=="over")throw Error("Death timer did not settle");
  }
  return saved;
}
