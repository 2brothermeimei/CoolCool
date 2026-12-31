// 主城的世界：遊戲座標、行走網格、鏡頭，以及把遊戲人物疊上聖誕廣場。
//
// 1 公尺 = 64 遊戲單位。gx 向右、gy 向下（南），都是相對廣場中心的距離；h 是高度，也用遊戲單位。
//   行走網格   x = (gx + gy) / 64 / √2     y = (gx - gy) / 64 / √2
//   廣場畫布   X = 1088 + gx               Y = 1408 + gy / 2 - h × cos 30°      （2176 × 2016 像素）
// 所以 1 遊戲單位剛好是畫布上的 1 個像素，人物圖不用縮放。
const UNIT = 64, SIN = .5, COS = Math.sqrt(.75);          // 固定的正交投影，俯角 30 度
const MIDDLE_X = 1088, MIDDLE_Y = 1408, SCENE_TOP = 328;
const FAR = 3000, DEPTH = 6000;                           // 鏡頭到廣場中心的距離和可見深度
const LAYER = .05;                                        // 同一個人物的衣服、頭髮只差這麼多，才不會影響遮擋
const BRIGHT = 1.05;                                      // light.bin 最亮的地方

/** nav.bin in place of the game's collision grid: the same methods, but on the owner's own ground. */
export class PlazaGround {
  constructor(walker, cx, cy) { this.walker = walker; this.ground = walker.ground; this.cx = cx; this.cy = cy; }

  toNav(x, y) { const u = (x - this.cx) / UNIT, v = (y - this.cy) / UNIT; return [(u + v) * Math.SQRT1_2, (u - v) * Math.SQRT1_2]; }
  toGame([x, y]) { return [this.cx + (x + y) * Math.SQRT1_2 * UNIT, this.cy + (x - y) * Math.SQRT1_2 * UNIT]; }

  cell(x, y, reach = .08) { return this.ground.cell(this.toNav(x, y), reach); }
  walkable(x, y) { return this.cell(x, y) >= 0; }
  nearest(x, y) {
    for (const reach of [.08, .4, 1.5, 6, 24, 60]) { const cell = this.cell(x, y, reach); if (cell >= 0) return cell; }
    return -1;
  }

  /** Height of the floor in game units. */
  height(x, y) {
    const { nav, w, h, z } = this.ground, [a, b] = this.toNav(x, y);
    const i = Math.round((a - nav.xMin) / nav.cellM), j = Math.round((b - nav.yMin) / nav.cellM);
    if (i >= 0 && j >= 0 && i < w && j < h) { const here = z[j * w + i]; if (here === here) return here * UNIT; }
    for (const reach of [.3, 1]) { const cell = this.cell(x, y, reach); if (cell >= 0) return z[cell] * UNIT; }
    return 0;
  }

  nearestWalkable(x, y) {
    if (this.walkable(x, y)) return [x, y];
    const cell = this.nearest(x, y);
    return cell < 0 ? [x, y] : this.toGame(this.ground.pos(cell));
  }

  // 一步分成小段，在比較慢的裝置上也不會跨過台階（和原版 draw() 相同）
  resolve(x0, y0, x1, y1) {
    const { ground } = this, from = ground.cell(this.toNav(x0, y0), .15);
    if (from < 0) return this.nearestWalkable(x1, y1);
    const [ax, ay] = this.toNav(x0, y0), [bx, by] = this.toNav(x1, y1), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .1));
    let p = [ax, ay, ground.z[from]];
    for (let i = 0; i < n; i++) p = ground.step(p, (bx - ax) / n, (by - ay) / n);
    return this.toGame(p);
  }

  pathTo(x0, y0, x1, y1) {
    const from = this.nearest(x0, y0), to = this.nearest(x1, y1), { ground } = this;
    if (from < 0 || to < 0) return null;
    const way = ground.path(ground.pos(from), ground.pos(to));
    return way && way.slice(1).map(p => { const [x, y] = this.toGame(p); return { x, y }; });
  }
}

/** The renderer does not hand out its library, so take the classes from what the world already made. */
function classes(world) {
  const { terrainMaterial, shadows } = world;
  return { Shader: terrainMaterial.constructor, Mesh: shadows.mesh.constructor, Geometry: Object.getPrototypeOf(shadows.geo.constructor),
    Floats: shadows.geo.getAttribute("position").constructor, Texture: terrainMaterial.uniforms.atlas.value.constructor };
}

const WINDOW = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
// 把 depth.bin 寫進深度緩衝，之後畫的每個人物像素都由顯示卡和它比較。
// 公式和原版 Walker.paint() 相同：前面的東西比人物近 0.14 公尺以上，就蓋住這個像素。
const OCCLUDE = `
  uniform sampler2D scene;
  uniform vec2 corner;                                    // 畫面左下角在廣場畫布上的位置
  void main() {
    ivec2 at = ivec2(floor(vec2(corner.x + gl_FragCoord.x, corner.y - gl_FragCoord.y) / 2.0)) - ivec2(0, ${SCENE_TOP});
    if (at.x < 0 || at.y < 0 || at.x >= 1088 || at.y >= 680) discard;
    highp vec2 raw = floor(texelFetch(scene, at, 0).rg * 255.0 + 0.5);
    float depth = raw.r + raw.g * 256.0;
    if (depth < 0.5) discard;
    float near = (depth / 100.0 - 64.0 - 0.14) * ${UNIT}.0 + ${(28 * LAYER).toFixed(2)};
    gl_FragDepth = (${FAR}.0 - near) / ${DEPTH}.0;
    gl_FragColor = vec4(0.0);
  }`;
const WASH = "uniform vec4 wash; void main() { gl_FragColor = vec4(wash.rgb * wash.a, wash.a); }";

// 會動的小圖（花叢、燈光）放在廣場畫布上的哪裡
const PIECE = `
  attribute vec4 at;                                      // 在廣場畫布上的位置，和在圖集裡的位置
  attribute float z;                                      // 原版的前後順序，公尺
  uniform vec4 region;
  varying vec2 texel;
  varying float order;
  void main() {
    texel = at.zw; order = z;
    gl_Position = vec4(2.0 * (at.x - region.x) / region.z - 1.0, 1.0 - 2.0 * (at.y - region.y) / region.w, 0.0, 1.0);
  }`;
// 擺動中的花葉。原版的規則：軌道的 z 比人物的 near（gy / 64 + 0.05）大，就畫在人物前面。
// 換算成同一個像素上、剛好站在那條線上的人物的深度，寫進深度緩衝。
const LEAVES = `
  uniform sampler2D sheet;
  uniform vec4 region;
  varying vec2 texel;
  varying float order;
  void main() {
    if (texelFetch(sheet, ivec2(floor(texel)), 0).a < 0.5) discard;
    float down = region.y + region.w - gl_FragCoord.y, gy = (order - 0.05) * ${UNIT}.0;
    float high = (${MIDDLE_Y}.0 + gy / 2.0 - down) / ${COS};
    float near = gy * ${COS} + high * ${SIN} + ${(28 * LAYER).toFixed(2)} + 0.05;
    gl_FragDepth = (${FAR}.0 - near) / ${DEPTH}.0;
    gl_FragColor = vec4(0.0);
  }`;
// 路燈和彩燈的光暈：把當下兩種光照的圖照原版的比例混合
const GLOW = `
  uniform sampler2D first;
  uniform sampler2D second;
  uniform vec2 share;
  varying vec2 texel;
  void main() {
    vec4 a = texelFetch(first, ivec2(floor(texel)), 0), b = texelFetch(second, ivec2(floor(texel)), 0);
    gl_FragColor = vec4(a.rgb * a.a, a.a) * share.x + vec4(b.rgb * b.a, b.a) * share.y;
  }`;
// 只畫在已經有人物的地方：人物 × (1 - 透明度) + 顏色
const OVER_CHARACTERS = { transparent: true, depthTest: false, depthWrite: false, blending: 5, blendSrc: 206, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201 };

/**
 * What the owner's moving layers show at a moment: [place in rects, x, y, z] of every little picture.
 * The owner's own Scene.draw() decides that; its pictures go into a list instead of a canvas.
 */
function movingLayers(scene, wanted) {
  const nowhere = { drawImage() {} }, tracks = scene.meta.tracks.filter(wanted);
  let boxes, z;
  const list = Object.assign(Object.create(scene), {
    put(frame, dx = 0, dy = 0) { for (let i = 0; i < frame.length; i += 3) boxes.push([frame[i] * 5, frame[i + 1] + dx, frame[i + 2] + dy, z]); } });
  return (time, mood) => {
    boxes = [];
    for (const track of tracks) { z = track.z; list.meta = { ...scene.meta, tracks: [track] }; list.draw(nowhere, time, mood); }
    return boxes;
  };
}

/** Everything the city draws on top of layer 1, made by the game's own character drawing. */
function characterLayer(world, { walker, scene: plaza }) {
  const { Shader, Mesh, Geometry, Floats, Texture } = classes(world), textures = [];
  const texture = (data, width, height) => {
    const made = Object.assign(new Texture({ data, width, height }), { isDataTexture: true, flipY: false, generateMipmaps: false, minFilter: 1003, magFilter: 1003, unpackAlignment: 1, needsUpdate: true });
    textures.push(made);
    return made;
  };
  const depth = new Uint8Array(walker.depth.length * 4);
  walker.depth.forEach((v, i) => { depth[i * 4] = v & 255; depth[i * 4 + 1] = v >> 8; });
  const scene = texture(depth, walker.meta.width, walker.meta.height);
  const quad = (order, options) => {
    const shape = new Geometry(), mesh = new Mesh(shape, new Shader({ vertexShader: WINDOW, ...options }));
    shape.setAttribute("position", new Floats([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); shape.setIndex([0, 1, 2, 2, 1, 3]);
    mesh.frustumCulled = false; mesh.renderOrder = order;
    world.scene.add(mesh); world.keep.add(mesh);
    return { mesh, shape, material: mesh.material, uniforms: mesh.material.uniforms };
  };
  const occluder = quad(-1000, { fragmentShader: OCCLUDE, uniforms: { scene: { value: scene }, corner: { value: { x: 0, y: 0 } } }, colorWrite: false, depthFunc: 1 });
  // 原版最後蓋在整個廣場上的一層天色（PlazaSky.paint 的 wash），人物也要有
  const wash = quad(1000, { ...OVER_CHARACTERS, fragmentShader: WASH, uniforms: { wash: { value: { x: 0, y: 0, z: 0, w: 0 } } } });

  const sheets = Object.fromEntries(Object.entries(plaza.lights).map(([mood, { sheets: [sheet] }]) => {
    const g = new OffscreenCanvas(sheet.width, sheet.height).getContext("2d", { willReadFrequently: true });
    g.drawImage(sheet, 0, 0);
    return [mood, texture(new Uint8Array(g.getImageData(0, 0, sheet.width, sheet.height).data.buffer), sheet.width, sheet.height)];
  }));
  const any = Object.values(sheets)[0], region = { value: { x: 0, y: 0, z: 1, w: 1 } };
  /** A group of little pictures out of the owner's sheets. */
  const pieces = (order, room, options) => {
    const { mesh, shape, uniforms, material } = quad(order, { vertexShader: PIECE, ...options });
    const at = new Floats(new Float32Array(room * 16), 4), z = new Floats(new Float32Array(room * 4), 1), { rects } = plaza;
    shape.setAttribute("position", new Floats(new Float32Array(room * 12), 3)); shape.setAttribute("at", at); shape.setAttribute("z", z);
    shape.setIndex(Array.from({ length: room }, (_, k) => [0, 2, 1, 1, 2, 3].map(v => v + k * 4)).flat());
    return { mesh, uniforms, material, fill(boxes) {
      if (boxes.length > room) throw Error("Too many moving pictures in the plaza");
      boxes.forEach(([k, x, y, deep], i) => {
        const u = rects[k + 1], v = rects[k + 2], w = rects[k + 3], h = rects[k + 4];
        for (let c = 0; c < 4; c++) { const p = c & 1, q = c >> 1; at.setXYZW(i * 4 + c, (x + p * w) * 2, (y + q * h + SCENE_TOP) * 2, u + p * w, v + q * h); z.setX(i * 4 + c, deep); }
      });
      at.needsUpdate = z.needsUpdate = true;
      shape.setDrawRange(0, boxes.length * 6);
      mesh.visible = boxes.length > 0;
    } };
  };
  const plants = movingLayers(plaza, ({ z }) => z > -900 && z <= 900), lamps = movingLayers(plaza, ({ z }) => z > 900);      // 水在最下面，不會蓋住人
  const leaves = pieces(-999, 256, { fragmentShader: LEAVES, uniforms: { sheet: { value: any }, region }, colorWrite: false });
  const glow = pieces(900, 256, { ...OVER_CHARACTERS, fragmentShader: GLOW, uniforms: { first: { value: any }, second: { value: any }, share: { value: { x: 0, y: 0 } }, region } });
  let shown = "", lit = [];

  return {
    occluder,
    /** Before the characters of one frame are drawn: the part of the picture, its time and its light. */
    prepare(r, time, { a, b, f, tint, wash: strength }) {
      Object.assign(occluder.uniforms.corner.value, { x: r.x, y: r.y + r.h });
      Object.assign(wash.uniforms.wash.value, { x: tint[0] / 255, y: tint[1] / 255, z: tint[2] / 255, w: strength });
      Object.assign(region.value, { x: r.x, y: r.y, z: r.w, w: r.h });
      const mixed = f > .0001, key = `${time} ${a} ${b} ${mixed}`;
      if (key !== shown) {
        shown = key;
        leaves.fill(plants(time, a)); leaves.uniforms.sheet.value = sheets[a];
        const one = lamps(time, a), two = mixed ? lamps(time, b) : [];
        glow.fill(one.length ? one : two); lit = [one.length > 0, two.length > 0];
        glow.uniforms.first.value = sheets[a]; glow.uniforms.second.value = sheets[b];
      }
      Object.assign(glow.uniforms.share.value, { x: lit[0] ? 1 - (mixed ? f : 0) : 0, y: lit[1] ? f : 0 });
    },
    dispose() { for (const one of textures) one.dispose(); for (const { material } of [occluder, leaves, glow, wash]) material.dispose(); },
  };
}

/**
 * The game's 3D world with the plaza in place of its map. Only the city's map data carries this class;
 * every other map still gets the original one. `turn` is the game's shared camera state.
 */
export const plazaWorld = (picture, ground, openView) => (World3D, lobby, turn) => class extends World3D {
  constructor(map, stage) {
    super(map, stage);
    const { renderer } = this, gl = renderer.getContext(), blend = gl.blendFunc.bind(gl);
    this.ground = ground;
    this.saved = { yaw: turn.yaw, targetYaw: turn.targetYaw };      // 離開主城後還原。主城的縮放是另外一套，不會動到戰鬥的縮放
    this.view = openView(stage);
    this.drawn = characterLayer(this, picture);
    renderer.domElement.style.display = "none";           // 人物先畫在這裡，再疊到廣場上
    renderer.setPixelRatio(1); renderer.setPixelRatio = () => {};
    // 發光效果只加亮，不能讓後面的廣場變透明
    gl.blendFunc = (from, to) => to === gl.ONE ? gl.blendFuncSeparate(from, to, gl.ZERO, gl.ONE) : blend(from, to);
    this.shared.camRight.value.set(1, 0, 0);
    this.shared.camUp.value.set(0, 1 / COS, 0);
    this.shared.camBack.value.set(0, SIN * LAYER, COS * LAYER);
    this.atmos.envTint.value.set(BRIGHT, BRIGHT, BRIGHT);
    this.sizeW = 0;
    this.fitSize();
    this.lastView = performance.now();
    lobby.inPlaza = (x, y) => [x, y];                     // 走動範圍由行走網格決定
    lobby.zoomBy = factor => this.view.zoom(document.documentElement.classList.contains("touch") ? factor : factor ** 2.2);
    this.lobby = lobby;
  }

  // 主城不畫舊地圖的地形、模型和水
  buildTerrain() {}
  buildModels() {}
  buildWater() {}

  /** Room for everything the camera can see at its widest. */
  fitSize() {
    if (!this.view) return super.fitSize();
    this.sizeW = innerWidth; this.sizeH = innerHeight;
    this.view.fit();
    const { camera } = this.view, w = Math.min(2176, Math.ceil(camera.vw * camera.zoom * 2) + 5), h = Math.min(2016, Math.ceil(camera.vh * camera.zoom * 2) + 5);
    this.roomH = h;
    this.renderer.setSize(w, h, false);
  }

  heightAt(x, y) { return this.ground.height(x, y); }
  spriteLift(pixels) { return pixels / COS; }
  scaleAt() { return this.view.camera.scale / 2; }
  groundSquashAt() { return SIN; }

  /** A point of the city in the 1088 x 1008 frame of the owner's camera. */
  toMap(x, y, lift = 0) {
    return [(MIDDLE_X + x - this.ground.cx) / 2, (MIDDLE_Y + (y - this.ground.cy) / 2 - (this.heightAt(x, y) + lift) * COS) / 2];
  }
  project(x, y, lift = 0) {
    const [a, b] = this.view.camera.toScreen(...this.toMap(x, y, lift));
    return { x: a, y: b };
  }

  /** The ground under a point of the screen; a click on an NPC means the place where the NPC stands. */
  pickGround(sx, sy) {
    let found = null, front = -Infinity;
    for (const npc of this.lobby.npcs) {
      const foot = this.project(npc.x, npc.y), head = this.project(npc.x, npc.y, this.spriteLift(npc.top)), tall = foot.y - head.y;
      if (Math.abs(sx - foot.x) < tall * .32 && sy > head.y && sy < foot.y + tall * .08 && foot.y > front) { found = npc; front = foot.y; }
    }
    if (found) return { x: found.x, y: found.y };
    const [u, v] = this.view.camera.toMap(sx, sy);
    if (v < SCENE_TOP) return null;
    const p = picture.walker.under(u, v - SCENE_TOP);     // 原版 Walker.under()
    if (!p) return null;
    const [x, y] = this.ground.toGame(p);
    return { x, y };
  }

  setView(x, y) {
    const now = performance.now(), seconds = Math.min(.2, (now - this.lastView) / 1000);
    this.lastView = now;
    turn.yaw = turn.targetYaw = 0;                        // 主城的鏡頭不能旋轉
    if (this.lobby.isRotating !== still) this.lobby.isRotating = still;
    this.view.fit();
    this.view.follow(...this.toMap(x, y), seconds);
    const { ground, perspective } = this, r = this.region = this.view.region, { cx, cy } = ground;
    // 遊戲座標直接投影到廣場畫布上的這一塊
    perspective.projectionMatrix.set(
      2 / r.w, 0, 0, 2 * (MIDDLE_X - cx - r.x) / r.w - 1,
      0, 2 * COS / r.h, -1 / r.h, 1 - 2 * (MIDDLE_Y - cy / 2 - r.y) / r.h,
      0, -2 * SIN / DEPTH, -2 * COS / DEPTH, 2 * (FAR + cy * COS) / DEPTH - 1,
      0, 0, 0, 1);
    perspective.projectionMatrixInverse.copy(perspective.projectionMatrix).invert();
    this.target.set(x, this.heightAt(x, y), y);
    this.atmos.focus.value.copy(this.target);
    this.atmos.edgeFog.value.set(0, 0, 0); this.atmos.farFog.value.set(0, 0);
  }

  render(layer) {
    const { view, renderer, region: r, drawn } = this;
    view.tick();
    if (this.restoring) return view.show(null);
    this.layer = layer;
    drawn.prepare(r, picture.time, picture.state);
    renderer.setClearColor(0, 0);
    renderer.setViewport(0, 0, r.w, r.h);
    super.render(layer);
    view.show(g => {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
      g.drawImage(renderer.domElement, 0, this.roomH - r.h, r.w, r.h, r.x, r.y, r.w, r.h);
      g.restore();
      this.star(g);
    });
  }

  /** One character, pet or other thing that stands in the city: on whole pixels, in the light of its place. */
  walk(node, x, height, y, dx, dy, sx, sy, colour, ...rest) {
    if (node.parent === this.layer) {
      const { cx, cy } = this.ground, X = MIDDLE_X + x - cx, Y = MIDDLE_Y + (y - cy) / 2 - height * COS;
      colour = this.shine(X / 2, Y / 2 - SCENE_TOP);
      // 四分之一像素：圖塊的邊剛好在半個像素上時，取樣也不會搖擺
      x = Math.round(X) + .25 - MIDDLE_X + cx;
      height += (Y - Math.round(Y) - .25) / COS;
    }
    super.walk(node, x, height, y, dx, dy, sx, sy, colour, ...rest);
  }

  /** The light at a place, as bundle.cjs gives it to the owner's walker; between two pictures of the day it fades like they do. */
  shine(u, v) {
    const { walker, state: { a, b, f } } = picture, one = walker.shine(u, v - 10, a), two = f > .0001 ? walker.shine(u, v - 10, b) : one;
    return one.reduce((colour, value, i) => colour << 8 | Math.max(0, Math.min(255, Math.round((.38 + .62 * (value + (two[i] - value) * f)) / BRIGHT * 255))), 0);
  }

  /** The owner's golden star over a player who is hidden behind something. */
  star(g) {
    const { player } = this.lobby, [u, v] = this.toMap(player.x, player.y), foot = v - SCENE_TOP, { depth, meta } = picture.walker;
    const own = ((player.y - this.ground.cy) * COS + this.heightAt(player.x, player.y) * SIN) / UNIT;
    let seen = 0, all = 0;
    for (let up = 1; up < 42; up++) for (let side = -8; side <= 8; side++) {
      const x = Math.round(u) + side, y = Math.round(foot) - up;
      if (x < 0 || y < 0 || x >= meta.width || y >= meta.height) continue;
      const d = depth[y * meta.width + x];
      all++;
      if (!d || d / 100 - 64 <= own + up * .5 / (32 * COS) + .14) seen++;
    }
    this.seen = all ? seen / all : 1;
    if (this.seen >= .48) return;                         // drawWalker() 從這裡開始畫星光
    // drawWalker() 畫影子、人物、星光。影子和人物由遊戲畫，這裡只留下星光，再蓋上和廣場相同的天色。
    const { c, g: q } = this.spark ??= (() => { const c = new OffscreenCanvas(48, 56), g = c.getContext("2d"); g.scale(2, 2); return { c, g }; })();
    const X = Math.round(u), Y = Math.round(foot), { tint, wash } = picture.state;
    q.clearRect(0, 0, 24, 28);
    picture.kit.drawWalker(q, { p: [0, 0, 0], px: () => [12 + u - X, 37 + foot - Y], depth: [], meta, seat: null, fraction: this.seen, paint() {} }, "", picture.time);
    q.globalCompositeOperation = "source-atop"; q.globalAlpha = wash; q.fillStyle = `rgb(${tint})`; q.fillRect(0, 0, 24, 28);
    q.globalCompositeOperation = "source-over"; q.globalAlpha = 1;
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(c, X - 12, Y - 37 + SCENE_TOP, 24, 28); g.restore();
  }

  dispose() {
    Object.assign(turn, this.saved);
    this.drawn.dispose();
    this.view.dispose();
    super.dispose();
  }
};
const still = () => false;
