// 朕的糖果罐
// Draws sprites from one atlas with WebGL. Coordinates are art pixels; the view turns
// them into screen pixels. Sprite pixels stay square and crisp at any size or angle.

const VS = `
attribute vec2 pos; attribute vec2 uv; attribute vec4 col; attribute vec4 ext;
uniform vec4 view; varying vec2 vuv; varying vec4 vcol; varying vec4 vext;
void main() { gl_Position = vec4(pos * view.xy + view.zw, 0., 1.); vuv = uv; vcol = col; vext = ext; }`;
const FS = `
precision highp float;
uniform sampler2D tex; uniform vec2 size; varying vec2 vuv; varying vec4 vcol; varying vec4 vext;
void main() {
  vec2 seam = floor(vuv + .5), d = max(fwidth(vuv), 1e-5);
  vec2 p = mix(seam + clamp((vuv - seam) / d, -.5, .5), vuv, vext.g);
  vec4 t = texture2D(tex, p / size);
  t.rgb = mix(t.rgb, vec3(t.a), vext.r);
  gl_FragColor = vec4(t.rgb * vcol.rgb, t.a * vcol.a);
}`;

const MAXV = 24000;
const SEG = 28;
const RING = Array.from({ length: SEG }, (_, i) => [Math.cos(i / SEG * Math.PI * 2), Math.sin(i / SEG * Math.PI * 2)]);
const WHITE = [1, 1, 1];

const pack = (c, a, add) => ((a * (1 - add) * 255 & 255) << 24 | (Math.min(1, c[2] * a) * 255 & 255) << 16 | (Math.min(1, c[1] * a) * 255 & 255) << 8 | (Math.min(1, c[0] * a) * 255 & 255)) >>> 0;
const packExt = (flash, soft) => ((soft ? 255 : 0) << 8 | (flash * 255 & 255)) >>> 0;

export class Gfx {
  constructor(canvas, atlas, meta, scene) {
    this.canvas = canvas;
    this.images = { atlas, scene };
    this.meta = meta;
    this.view = { s: 1, ox: 0, oy: 0 };          // screen = art * s + o, in canvas pixels
    this.start();
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.start(); this.onrestore?.(); });
  }

  start() {
    const opt = { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" };
    let gl = this.canvas.getContext("webgl2", opt), fs = FS, vs = VS;
    if (gl) {
      vs = "#version 300 es\n" + VS.replace(/attribute/g, "in").replace(/varying/g, "out");
      fs = "#version 300 es\n" + FS.replace(/varying/g, "in").replace("precision highp float;", "precision highp float; out vec4 frag;").replace(/texture2D/g, "texture").replace("gl_FragColor", "frag");
    } else {
      gl = this.canvas.getContext("webgl", opt);
      if (!gl) throw new Error("no webgl");
      gl.getExtension("OES_standard_derivatives");
      fs = "#extension GL_OES_standard_derivatives : enable\n" + FS;
    }
    this.gl = gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = this.prog = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    ["pos", "uv", "col", "ext"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p); gl.useProgram(p);
    this.uView = gl.getUniformLocation(p, "view"); this.uSize = gl.getUniformLocation(p, "size");
    this.buf = new ArrayBuffer(MAXV * 24); this.f = new Float32Array(this.buf); this.u = new Uint32Array(this.buf);
    this.idx = new Uint16Array(MAXV * 5);
    this.vb = gl.createBuffer(); this.ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.tex = {};
    for (const [k, im] of Object.entries(this.images)) this.upload(k, im);
    this.n = this.m = 0; this.bound = null;
  }

  upload(name, im) {
    const gl = this.gl, t = this.tex[name]?.t ?? gl.createTexture();
    this.images[name] = im;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    this.tex[name] = { t, w: im.width, h: im.height };
    this.bound = null;
  }

  // Keeps what is on the canvas now, for the breaking screen.
  snap() {
    this.flush();
    const gl = this.gl, w = this.canvas.width, h = this.canvas.height, t = this.tex.snap?.t ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, w, h, 0);
    this.tex.snap = { t, w, h };
    this.bound = null;
  }

  begin() {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(.1, .09, .28, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.n = this.m = 0; this.bound = null;
    this.look(this.view.s, this.view.ox, this.view.oy);
  }
  look(s, ox, oy) {
    this.flush();
    this.view = { s, ox, oy };
    const w = this.canvas.width, h = this.canvas.height;
    this.gl.uniform4f(this.uView, 2 * s / w, -2 * s / h, 2 * ox / w - 1, 1 - 2 * oy / h);
  }

  use(name) {
    if (this.bound === name) return;
    this.flush();
    const t = this.tex[name], gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.uniform2f(this.uSize, t.w, t.h);
    this.bound = name;
  }

  flush() {
    if (!this.m) { this.n = 0; return; }
    const gl = this.gl;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f.subarray(0, this.n * 6));
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.idx.subarray(0, this.m));
    gl.drawElements(gl.TRIANGLES, this.m, gl.UNSIGNED_SHORT, 0);
    this.n = this.m = 0;
  }
  room(v, i) { if (this.n + v > MAXV || this.m + i > this.idx.length) this.flush(); }

  vert(x, y, u, v, c, e) {
    const k = this.n * 6, f = this.f, w = this.u;
    f[k] = x; f[k + 1] = y; f[k + 2] = u; f[k + 3] = v; w[k + 4] = c; w[k + 5] = e;
    return this.n++;
  }
  tri(a, b, c) { const x = this.idx; x[this.m++] = a; x[this.m++] = b; x[this.m++] = c; }

  // Any four corners, x y pairs going round, with the texture rectangle that fills them.
  quad(p, u0, v0, u1, v1, c, e) {
    this.room(4, 6);
    const a = this.vert(p[0], p[1], u0, v0, c, e);
    this.vert(p[2], p[3], u1, v0, c, e); this.vert(p[4], p[5], u1, v1, c, e); this.vert(p[6], p[7], u0, v1, c, e);
    this.tri(a, a + 1, a + 2); this.tri(a, a + 2, a + 3);
  }

  // A sprite through the matrix a b c d, its anchor at x, y.
  xf(name, a, b, c, d, x, y, col, ext) {
    const m = this.meta[name];
    if (!m) return;
    this.use("atlas");
    const [mx, my, w, h, ax, ay] = m, l = -ax, t = -ay, r = w - ax, o = h - ay;
    this.quad([a * l + c * t + x, b * l + d * t + y, a * r + c * t + x, b * r + d * t + y, a * r + c * o + x, b * r + d * o + y, a * l + c * o + x, b * l + d * o + y], mx, my, mx + w, my + h, col, ext);
  }
  // o: s scale, sx sy, r turn, a alpha, c colour, add 0..1 glowing, flash 0..1 to white, soft smooth not square pixels
  sprite(name, x, y, o = {}) {
    const s = o.s ?? 1, sx = s * (o.sx ?? 1), sy = s * (o.sy ?? 1), r = o.r ?? 0, a = o.a ?? 1;
    if (a <= .003) return;
    const co = Math.cos(r), si = Math.sin(r);
    this.xf(name, co * sx, si * sx, -si * sy, co * sy, x, y, pack(o.c ?? WHITE, Math.min(1, a), o.add ?? 0), packExt(o.flash ?? 0, o.soft));
  }

  // A plain rectangle; c2 fades to a second colour at the bottom.
  rect(x, y, w, h, c, a = 1, c2 = c, a2 = a, add = 0) {
    this.use("atlas");
    const m = this.meta.px, u = m[0] + 2, v = m[1] + 2, k = pack(c, a, add), l = pack(c2, a2, add), e = packExt(0, 1);
    this.room(4, 6);
    const i = this.vert(x, y, u, v, k, e);
    this.vert(x + w, y, u, v, k, e); this.vert(x + w, y + h, u, v, l, e); this.vert(x, y + h, u, v, l, e);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  // A filled polygon, convex.
  poly(p, c, a = 1, add = 0) {
    this.use("atlas");
    const m = this.meta.px, u = m[0] + 2, v = m[1] + 2, k = pack(c, a, add), e = packExt(0, 1), n = p.length / 2;
    this.room(n, n * 3);
    const i = this.n;
    for (let j = 0; j < n; j++) this.vert(p[j * 2], p[j * 2 + 1], u, v, k, e);
    for (let j = 1; j < n - 1; j++) this.tri(i, i + j, i + j + 1);
  }
  // The same, with a colour and an alpha for every corner: tone(x, y) gives [r, g, b, a].
  shade(p, tone) {
    this.use("atlas");
    const m = this.meta.px, u = m[0] + 2, v = m[1] + 2, e = packExt(0, 1), n = p.length / 2;
    this.room(n, n * 3);
    const i = this.n;
    for (let j = 0; j < n; j++) { const c = tone(p[j * 2], p[j * 2 + 1]); this.vert(p[j * 2], p[j * 2 + 1], u, v, pack(c, c[3], 0), e); }
    for (let j = 1; j < n - 1; j++) this.tri(i, i + j, i + j + 1);
  }
  // A beam with soft sides, from one point to another; w0 and w1 its half widths.
  beam(x0, y0, x1, y1, w0, w1, c, a = 1, add = 1) {
    this.use("atlas");
    const m = this.meta.streak, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, k = pack(c, a, add);
    this.quad([x0 + nx * w0, y0 + ny * w0, x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1, x0 - nx * w0, y0 - ny * w0], m[0] + 3, m[1], m[0] + 5, m[1] + m[3], k, packExt(0, 1));
  }

  // The background picture: its point (cx, cy) at art point (x, y), k art pixels per picture pixel.
  scene(x, y, cx, cy, k, light = 1) {
    this.use("scene");
    const t = this.tex.scene, l = x - cx * k, u = y - cy * k, r = l + t.w * k, d = u + t.h * k, c = pack([light, light, light], 1, 0);
    this.quad([l, u, r, u, r, d, l, d], 0, 0, t.w, t.h, c, 0);
  }

  // A soft round body. planes: [nx, ny, distance] of what it leans on; q stretches it along angle ax.
  // names: [sprite, turns with the body] drawn one over the other in the same shape.
  blob(x, y, r, a, planes, q, ax, layers, flash = 0, alpha = 1, tint = WHITE) {
    this.use("atlas");
    const big = r * 1.045 + .35, ca = Math.cos(ax), sa = Math.sin(ax), p = 1 + q, o = 1 - q * .82;
    const m00 = ca * ca * p + sa * sa * o, m01 = ca * sa * (p - o), m11 = sa * sa * p + ca * ca * o;
    const X = this.bx ??= new Float32Array(SEG), Y = this.by ??= new Float32Array(SEG), I = this.bi ??= new Float32Array(SEG * 2);
    for (let i = 0; i < SEG; i++) {
      const [cx, cy] = RING[i];
      let d = big;
      for (let j = 0; j < planes.length; j += 3) {
        const c = cx * planes[j] + cy * planes[j + 1];
        if (c > .3) {
          const l = planes[j + 2] / c, k = r * .09;
          if (l < d + k) { const h = Math.max(k - Math.abs(d - l), 0) / k; d = Math.min(d, l) - h * h * k * .25; }   // smooth minimum
        }
      }
      const ex = cx * d, ey = cy * d, g = .56 * (big * .55 + d * .45), ix = cx * g, iy = cy * g;
      X[i] = x + m00 * ex + m01 * ey; Y[i] = y + m01 * ex + m11 * ey;
      I[i * 2] = x + m00 * ix + m01 * iy; I[i * 2 + 1] = y + m01 * ix + m11 * iy;
    }
    const col = pack(tint, alpha, 0), e = packExt(flash, 0), plain = pack(WHITE, alpha, 0);
    for (let n = 0; n < layers.length; n += 2) {
      const m = this.meta[layers[n]], t = layers[n + 1] ? a : 0, co = Math.cos(t), si = Math.sin(t);
      const cu = m[0] + m[4], cv = m[1] + m[5], R = (layers.R ?? r) + .15, c = n ? plain : col;
      this.room(SEG * 2 + 1, SEG * 9);
      const mid = this.vert(x, y, cu, cv, c, e), base = this.n;
      for (let i = 0; i < SEG; i++) {
        const [px, py] = RING[i], u = (px * co + py * si) * R, v = (py * co - px * si) * R;
        this.vert(I[i * 2], I[i * 2 + 1], cu + u * .56, cv + v * .56, c, e);
        this.vert(X[i], Y[i], cu + u, cv + v, c, e);
      }
      for (let i = 0; i < SEG; i++) {
        const k = base + i * 2, l = base + (i + 1) % SEG * 2;
        this.tri(mid, k, l); this.tri(k, k + 1, l + 1); this.tri(k, l + 1, l);
      }
    }
    return [m00, m01, m11];
  }

  // One half of a round sprite, cut along angle `cut`.
  half(name, x, y, r, a, cut, side, alpha) {
    this.use("atlas");
    const m = this.meta[name], cu = m[0] + m[4], cv = m[1] + m[5], n = 14, c = pack(WHITE, alpha, 0), R = r - .3;
    this.room(n + 2, n * 3);
    const mid = this.vert(x, y, cu, cv, c, 0);
    for (let i = 0; i <= n; i++) {
      const t = cut + side * Math.PI * i / n;                   // in the sprite's own frame
      this.vert(x + Math.cos(t + a) * r, y + Math.sin(t + a) * r, cu + Math.cos(t) * R, cv + Math.sin(t) * R, c, 0);
    }
    for (let i = 0; i < n; i++) this.tri(mid, mid + 1 + i, mid + 2 + i);
  }

  // A piece of the kept screen. pts are canvas pixels where it was, moved by the matrix.
  shard(pts, cx, cy, co, si, k, dx, dy, light, alpha) {
    this.use("snap");
    const t = this.tex.snap, n = pts.length, c = pack([light, light, light], alpha, 0);
    this.room(n, n * 3);
    const i = this.n;
    for (const [px, py] of pts) {
      const lx = (px - cx) * k, ly = py - cy;
      this.vert(cx + lx * co - ly * si + dx, cy + lx * si + ly * co + dy, px, t.h - py, c, packExt(0, 1));
    }
    for (let j = 1; j < n - 1; j++) this.tri(i, i + j, i + j + 1);
  }

  // ---- words, drawn once with the page's font and kept ----

  letters(font, words) {
    const cv = document.createElement("canvas"), W = cv.width = 1024, S = 64, L = 9;
    cv.height = 1024;
    const c = cv.getContext("2d");
    c.font = `900 ${S}px ${font}`;
    c.lineJoin = "round"; c.textBaseline = "alphabetic";
    this.glyph = {};
    let x = 4, y = 4;
    const h = S + 34;
    const digits = [..."0123456789"];
    for (const [w, bare] of [...digits, "+", "×", ",", ...words].map(w => [w]).concat(digits.map(w => [w, 1]))) {
      const adv = c.measureText(w).width, wd = Math.ceil(adv) + L * 2 + 6;
      if (x + wd > W) { x = 4; y += h; }
      const bx = x + L + 3, by = y + S * .88 + L + 3;
      if (!bare) { c.strokeStyle = "#4b1f45"; c.lineWidth = L * 2; c.strokeText(w, bx, by + 2.5); c.strokeText(w, bx, by); }
      c.fillStyle = "#fff"; c.fillText(w, bx, by);
      this.glyph[bare ? "_" + w : w] = [x, y, wd, h - 4, adv, L + 3];
      x += wd + 4;
    }
    this.upload("words", cv);
    this.em = S;
  }
  width(str, size) { const k = size / this.em; return this.glyph[str] ? this.glyph[str][4] * k : [...str].reduce((s, ch) => s + (this.glyph[ch]?.[4] ?? 0), 0) * k; }
  // o.bare: digits without their dark edge
  text(str, x, y, size, o = {}) {
    if ((o.a ?? 1) <= .01) return;
    this.use("words");
    const k = size / this.em, c = pack(o.c ?? WHITE, Math.min(1, o.a ?? 1), o.add ?? 0), e = packExt(o.flash ?? 0, 1), r = o.r ?? 0, co = Math.cos(r) * k, si = Math.sin(r) * k;
    const list = this.glyph[str] ? [str] : [...str];
    let u = -this.width(str, size) / k * (o.align ?? .5);
    const v = -this.em * .52;
    for (const ch of list) {
      const g = this.glyph[o.bare ? "_" + ch : ch];
      if (!g) continue;
      const l = u - g[5], t = v - 12, q = l + g[2], d = t + g[3];
      this.quad([x + l * co - t * si, y + l * si + t * co, x + q * co - t * si, y + q * si + t * co, x + q * co - d * si, y + q * si + d * co, x + l * co - d * si, y + l * si + d * co], g[0], g[1], g[0] + g[2], g[1] + g[3], c, e);
      u += g[4];
    }
  }
}
export const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export { pack, packExt };
