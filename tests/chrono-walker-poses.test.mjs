import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PNG } from "pngjs";

const base = new URL("../docs/chrono-walker-se/", import.meta.url);
for (const sword of [false, true]) {
  const kit = sword ? "救世劍" : "空手";
  const read = file => readFileSync(new URL((sword ? "sword/" : "") + file, base));
  const sheet = JSON.parse(read(sword ? "body_chrono_walker_1_sword_m.json" : "body_chrono_walker_1_m.json"));
  const atlas = PNG.sync.read(read(sheet.image));
  const palette = PNG.sync.read(read(sheet.palette));

  test(kit + "坐姿八向獨立，拾取、備戰、受擊與倒地共用斜向，定格取自原動作", () => {
    const ids = new Set();
    for (let d = 0; d < 8; d++) {
      const pair = Math.floor(d / 2);
      const sit = 88 + d, pickup = 96 + pair * 2, ready = 104 + pair * 3, hurt = 136 + pair * 2;
      const sequences = {
        sit: [sit, sit, sit], pickup: [pickup, pickup + 1, pickup],
        ready: [ready, ready + 1, ready + 2, ready + 2, ready + 1, ready],
        hurt: [hurt, hurt + 1, hurt], dead: [144 + pair],
        freeze: [hurt + 1], freeze2: [ready],
      };
      for (const [name, order] of Object.entries(sequences)) {
        assert.deepEqual(sheet.actions[name].dirs[d], order.map(id => [id, 0, -50]), name + " " + d);
        for (const id of order) ids.add(id);
      }
    }
    assert.equal(ids.size, 40);
  });

  test(kit + "新增動作保持落地錨點、姿勢高度與武器可見性", () => {
    for (const name of ["sit", "pickup", "ready", "hurt", "dead"]) {
      const ids = new Set(sheet.actions[name].dirs.flat().map(([id]) => id));
      for (const id of ids) {
        const [left, top, width, height, ox, oy] = sheet.frames[id];
        const tag = name + " " + id;
        assert.equal(height - oy, 4, tag);
        assert.ok(ox > 0 && ox < width, tag);
        if (name === "dead") assert.ok(height < 48 && width > height, tag);
        else assert.ok(height > 48 && height <= 75, tag);
        // Examine the crystal blue outside the face so eyes cannot count as a blade.
        let blade = 0;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            if (Math.abs(x - ox) < 20 && height - y > 12) continue;
            const index = atlas.data[4 * ((top + y) * atlas.width + left + x)];
            if (!index) continue;
            const [r,g,b] = palette.data.subarray(4 * index, 4 * index + 3);
            if (b >= 173 && b - r > 56 && g - r > 27) blade++;
          }
        }
        assert.equal(blade >= 6, sword, tag + " blue pixels " + blade);
      }
    }
  });
}
