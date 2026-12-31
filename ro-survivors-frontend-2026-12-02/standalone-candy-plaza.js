// 主城的聖誕廣場：播放專案擁有者預先算好的 2D 圖層。
//
// 畫面全部由原版程式（standalone-candy-plaza-kit.js）畫出來。這個檔案只負責載入素材、
// 每一格呼叫原版、把結果放到遊戲畫面上。不要在這裡加任何美術效果。
//
// 圖層由下到上：
//   1. 廣場        PlazaSky.paint(…, null, false)
//   2. 遊戲人物    遊戲原本的人物繪製流程，用深度圖遮擋（standalone-candy-plaza-world.js）
//   3. 飄雪        drawSnow()
import { candyHour } from "./standalone-candy-sky.js";
import { createPlazaKit } from "./standalone-candy-plaza-kit.js";
import { createAssetReader } from "./standalone-map-assets.js";
import { PlazaGround, plazaWorld } from "./standalone-candy-plaza-world.js";

const FOLDER = "assets/maps/prontera_plaza/winter/";
const FRAME = 1000 / 34;                                  // 原版大約每秒更新 34 次
const ARRIVAL = 832, LOW = 500;                           // 出生點在畫面座標的高度；比這更矮的視窗是橫放的手機

// 原版要的檔名 → 遊戲裡的檔案。PNG 已轉成像素完全相同的無損 WebP。
export const plazaFile = name => name.replace(/^(detail|shore)_(\w+)\.png$/, "$1_$2.webp");

/** The fetch() that the owner's code sees: files of the plaza, and the small pictures inside scene.json. */
function assetFetch(base, fetcher) {
  const { read } = createAssetReader(fetcher);
  const types = { webp: "image/webp", json: "application/json" };
  return async name => {
    if (name.startsWith("data:")) {
      const raw = atob(name.slice(name.indexOf(",") + 1));
      return new Response(Uint8Array.from(raw, c => c.charCodeAt(0)), { headers: { "Content-Type": "image/png" } });
    }
    const file = plazaFile(name), bytes = await read(new URL(FOLDER + file, base).href, response => response.arrayBuffer());
    return new Response(bytes, { headers: { "Content-Type": types[file.split(".").pop()] ?? "application/octet-stream" } });
  };
}

/** The picture of the plaza: 2176 x 2016 pixels, painted by the owner's own code. */
export class PlazaPicture {
  static async load(base, fetcher = fetch) {
    const picture = new PlazaPicture(), get = assetFetch(base, fetcher), kit = picture.kit = createPlazaKit(get);
    const [scene, walker] = await Promise.all([kit.Scene.load(""), loadWalker(kit, get)]);
    picture.scene = scene; picture.walker = walker;
    [picture.sky] = await Promise.all([kit.PlazaSky.open(scene), ...kit.WHEEL.map(mood => scene.light(mood))]);
    const canvas = () => {
      const c = new OffscreenCanvas(kit.SKY_W * kit.DETAIL, kit.FULL_H * kit.DETAIL), g = c.getContext("2d", { alpha: false });
      g.scale(kit.DETAIL, kit.DETAIL);
      return { c, g };
    };
    picture.base = canvas();                              // 第 1 層
    picture.whole = canvas();                             // 第 1 層 + 人物 + 第 3 層
    return picture;
  }

  /** Layer 1 as it looks at an hour of the day, `time` seconds after the start. */
  paint(hour, time) {
    this.time = time;
    return this.state = this.sky.paint(this.base.g, hour, time, null, false);
  }

  /**
   * Everything together: layer 1, whatever draws the characters, then the snow of layer 3.
   * `region` is the part that is on the screen, in pixels of the picture; without it the whole picture is made.
   */
  compose({ snow = true, time = this.time, characters = null, region = null } = {}) {
    const { kit, base, whole: { c, g }, state } = this, { x, y, w, h } = region ?? { x: 0, y: 0, w: c.width, h: c.height };
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(base.c, x, y, w, h, x, y, w, h); g.restore();
    characters?.(g);
    g.save(); g.imageSmoothingEnabled = false;
    if (snow) kit.drawSnow(g, kit.SKY_W, kit.FULL_H, time, "sky", .66 + .34 * state.stars);
    g.restore();
    return c;
  }

  /** Phones have little room for pictures: give everything back when the city closes. */
  dispose() {
    const { scene, sky, base, whole } = this;
    for (const { still, sheets } of Object.values(scene.lights)) for (const picture of [still, ...sheets]) picture.close();
    for (const picture of Object.values(sky.shore)) picture.close();
    for (const canvas of [base.c, whole.c, sky.band.c, sky.next.c, sky.mirror.c, sky.near.c, sky.far.c, sky.sea.canvas]) canvas.width = canvas.height = 1;
    this.scene = this.sky = this.base = this.whole = this.walker = null;
  }
}

/** The owner's Walker without the teddy bear: its walking grid, depth picture and light, and its own sums on them. */
async function loadWalker(kit, get) {
  const meta = await (await get("walk/walk_meta.json")).json();
  const bytes = async file => kit.unpack(await (await get("walk/" + file)).arrayBuffer());
  const [depth, nav, light] = await Promise.all([bytes(meta.depth.file), bytes(meta.nav.file), bytes(meta.light.file)]);
  return Object.assign(Object.create(kit.Walker.prototype), {
    meta, depth: new Uint16Array(depth, 0, meta.width * meta.height), light: new Uint8Array(light),
    ground: new kit.Ground(meta.nav, new Uint16Array(nav), meta.links),
  });
}

/** Shows a PlazaPicture in the game window with the owner's camera. */
export class PlazaView {
  constructor(picture, stage) {
    const { kit } = picture;
    this.picture = picture;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "candy-plaza";
    this.canvas.style.cssText = "width:100%;height:100%";
    this.g = this.canvas.getContext("2d", { alpha: false });
    this.camera = new kit.ParkCamera(kit.SKY_W, kit.FULL_H);
    this.camera.home = true;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)");
    this.fixed = null;                                    // 測試用：{ hour, time } 讓畫面停在同一刻
    this.time = 12;                                       // 原版從第 12 秒開始
    this.last = this.painted = this.cost = 0;
    this.spot = null;
    stage.prepend(this.canvas);
    this.fit();
  }

  // ---------------------------------------------------------- 鏡頭：和原版 plaza.js 相同，只是小熊換成玩家
  fit() {                                                 // resize()
    const { canvas, camera, g } = this, w = innerWidth, h = innerHeight;
    const density = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(8294400 / (w * h)));
    const bw = Math.max(1, Math.round(w * density)), bh = Math.max(1, Math.round(h * density));
    if (this.w === w && this.h === h && canvas.width === bw && canvas.height === bh) return;
    this.w = w; this.h = h;
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    camera.resize(w, h);
    g.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    if (camera.home && camera.vh < 500) camera.aim(camera.x, 845 - camera.vh / 2);
    // 遊戲在橫放的手機下方有一排按鈕，原版網頁沒有。進場時把玩家放在畫面中間，才不會被擋住。
    if (camera.home && h < LOW) camera.aim(camera.x, ARRIVAL - 22);
    if (!camera.home) this.reveal();
  }

  reveal() {                                              // revealBear()
    if (!this.spot) return;
    const { camera } = this, [x, y] = this.spot, v = y - 22;
    if (Math.abs(camera.x - x) > camera.vw * .47 || Math.abs(camera.y - v) > camera.vh * .45) { camera.manual(); camera.aim(x, v); }
  }

  /** The player stands at (x, y) of the picture; the camera goes along while they walk. */
  follow(x, y, seconds) {
    const moved = this.spot && (this.spot[0] !== x || this.spot[1] !== y);
    this.spot = [x, y];
    if (moved) this.camera.follow(x, y, seconds);
  }

  zoom(factor) {                                          // zoom()，以玩家為中心
    const { camera } = this, screen = [camera.w / 2, camera.h / 2], cap = (t, a, b) => Math.max(a, Math.min(t, b));
    camera.scaleAt(camera.zoom * factor, screen, camera.toMap(...screen));
    if (!this.spot) return;
    const [x, y] = this.spot, ax = camera.vw * .24, ay = camera.vh * .19;
    camera.aim(cap(camera.x, x - ax, x + ax), cap(camera.y, y - 23 - ay, y - 23 + ay));
  }

  /** The part of the picture that is on the screen, in whole pixels. */
  get region() {
    const { camera, picture: { kit: { DETAIL: k }, whole: { c } } } = this;
    const x = Math.max(0, Math.floor((camera.x - camera.vw / 2) * k) - 2), y = Math.max(0, Math.floor((camera.y - camera.vh / 2) * k) - 2);
    return { x, y, w: Math.min(c.width - x, Math.ceil(camera.vw * k) + 5), h: Math.min(c.height - y, Math.ceil(camera.vh * k) + 5) };
  }

  // ---------------------------------------------------------- 時間和畫面
  /** Layer 1 runs at the owner's pace. A device that needs long for it gets fewer pictures of the plaza, never a poorer one. */
  tick() {
    const now = performance.now(), { picture, fixed, calm } = this;
    if (this.last && now - this.last < FRAME) return;
    const elapsed = this.last ? Math.min((now - this.last) * .001, .2) : 0;
    this.last = now;
    if (!calm.matches) this.time += elapsed;
    if (!fixed && this.painted && now - this.painted < this.cost * 2.5) return;
    this.painted = now;
    picture.paint(fixed?.hour ?? candyHour(), fixed?.time ?? this.time);
    this.cost += (performance.now() - now - this.cost) * (this.cost ? .1 : 1);
  }

  show(characters) {
    const { picture, fixed, calm, region } = this;
    this.camera.paint(this.g, picture.compose({ snow: !calm.matches, time: fixed?.time ?? this.time, characters, region }));
  }

  dispose() {
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 1;
    this.picture.dispose();
  }
}

/** Map data for the city: no terrain, no models, no water. `Texture` is the renderer's texture class. */
export async function loadPlazaMap(name, Texture) {
  const picture = await PlazaPicture.load(document.baseURI), size = 64, middle = size * 32;
  const empty = Texture.from(Object.assign(document.createElement("canvas"), { width: 1, height: 1 }));
  const ground = new PlazaGround(picture.walker, middle, middle);
  return {
    name, width: size, height: size, zoom: 10, lightmapCell: 6, center: [0, 0],
    atlas: empty, shadow: empty, light: empty,
    cells: new Float32Array(size * size * 8).fill(NaN), heights: new Float32Array(size * size * 4), walls: new Float32Array(0),
    themes: [], models: null, altitude: null, ambient: null, start: null, warps: [], fires: [], lights: [], effects: [],
    minimap: FOLDER + "minimap.png", minimapBounds: { x0: 30, y0: 17, x1: 98, y1: 102 },      // scripts/winter-plaza/minimap.py
    walk: ground,
    world: plazaWorld(picture, ground, stage => new PlazaView(picture, stage)),
  };
}
