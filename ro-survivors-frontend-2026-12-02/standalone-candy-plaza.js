// 主城的聖誕廣場：播放專案擁有者預先算好的 2D 圖層。
//
// 畫面全部由原版程式（standalone-candy-plaza-kit.js）畫出來，這個檔案只負責三件事：
// 載入素材、每一格呼叫原版、把結果放到遊戲畫面上。不要在這裡加任何美術效果。
//
// 圖層由下到上：廣場 PlazaSky.paint(…, null, false) → 遊戲人物（階段 C）→ 飄雪 drawSnow()
import { candyHour } from "./standalone-candy-sky.js";
import { createPlazaKit } from "./standalone-candy-plaza-kit.js";
import { createAssetReader } from "./standalone-map-assets.js";

const FOLDER = "assets/maps/prontera_plaza/winter/";
const FRAME = 1000 / 34;                                  // 原版大約每秒更新 34 次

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
    const picture = new PlazaPicture(), kit = picture.kit = createPlazaKit(assetFetch(base, fetcher));
    const scene = picture.scene = await kit.Scene.load("");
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

  /** Everything together: layer 1, whatever draws the characters, then the snow of layer 3. */
  compose(snow = true, characters = null) {
    const { kit, base, whole: { c, g }, state } = this;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(base.c, 0, 0); g.restore();
    characters?.(g);
    g.save(); g.imageSmoothingEnabled = false;
    if (snow) kit.drawSnow(g, kit.SKY_W, kit.FULL_H, this.time, "sky", .66 + .34 * state.stars);
    g.restore();
    return c;
  }

  /** Phones have little room for pictures: give everything back when the city closes. */
  dispose() {
    const { scene, sky, base, whole } = this;
    for (const { still, sheets } of Object.values(scene.lights)) for (const picture of [still, ...sheets]) picture.close();
    for (const picture of Object.values(sky.shore)) picture.close();
    for (const canvas of [base.c, whole.c, sky.band.c, sky.next.c, sky.mirror.c, sky.near.c, sky.far.c, sky.sea.canvas]) canvas.width = canvas.height = 1;
    this.scene = this.sky = this.base = this.whole = null;
  }
}

/** Shows a PlazaPicture in the game window with the owner's camera. */
class PlazaView {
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
    this.time = 12; this.last = 0;                        // 原版從第 12 秒開始
    stage.prepend(this.canvas);
    this.fit();
  }

  // 和原版 plaza.js 的 resize()、home() 相同
  fit() {
    const { canvas, camera, g } = this, w = innerWidth, h = innerHeight;
    const density = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(8294400 / (w * h)));
    const bw = Math.max(1, Math.round(w * density)), bh = Math.max(1, Math.round(h * density));
    if (this.w === w && this.h === h && canvas.width === bw && canvas.height === bh) return false;
    this.w = w; this.h = h;
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    camera.resize(w, h);
    g.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    if (camera.home && camera.vh < 500) camera.aim(camera.x, 845 - camera.vh / 2);
    return true;
  }

  frame() {
    const now = performance.now(), resized = this.fit(), { picture, fixed, calm } = this;
    if (this.last && now - this.last < FRAME && !resized) return;
    const elapsed = this.last ? Math.min((now - this.last) * .001, .2) : 0;
    this.last = now;
    if (!calm.matches) this.time += elapsed;
    picture.paint(fixed?.hour ?? candyHour(), fixed?.time ?? this.time);
    this.camera.paint(this.g, picture.compose(!calm.matches));
  }

  dispose() {
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 1;
    this.picture.dispose();
  }
}

// 遊戲的 3D 世界，換成播放廣場。只有主城的地圖資料帶著 world，其他地圖用的仍是原本的類別。
const plazaWorld = picture => World3D => class extends World3D {
  constructor(map, stage) {
    super(map, stage);
    this.renderer.domElement.style.display = "none";
    this.view = new PlazaView(picture, stage);
  }

  // 主城不畫舊地圖的地形、模型和水
  buildTerrain() {}
  buildModels() {}
  buildWater() {}

  // 階段 B 只有廣場。人物、點地、名牌和鏡頭跟隨在階段 C 接上。
  setView() {}
  heightAt() { return 0; }
  project() { return { x: -1e5, y: -1e5 }; }
  pickGround() { return null; }
  setCellCursor() {}
  render() {
    this.updateCylinders();
    this.view.frame();
  }

  dispose() {
    this.view.dispose();
    super.dispose();
  }
};

/** Map data for the city: no terrain, no models, no water. `Texture` is the renderer's texture class. */
export async function loadPlazaMap(name, Texture) {
  const base = document.baseURI, picture = await PlazaPicture.load(base);
  const empty = Texture.from(Object.assign(document.createElement("canvas"), { width: 1, height: 1 })), size = 64;
  return {
    name, width: size, height: size, zoom: 10, lightmapCell: 6, center: [0, 0],
    atlas: empty, shadow: empty, light: empty,
    cells: new Float32Array(size * size * 8).fill(NaN), heights: new Float32Array(size * size * 4), walls: new Float32Array(0),
    themes: [], models: null, altitude: null, ambient: null, walk: null, start: null, warps: [], fires: [], lights: [], effects: [],
    minimap: "assets/maps/prontera_plaza/minimap.png",
    world: plazaWorld(picture),
  };
}
