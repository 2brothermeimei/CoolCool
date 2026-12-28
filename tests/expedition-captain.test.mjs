import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const assets = new URL('../ro-survivors-frontend-2026-12-02/assets/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, assets)));
const sheet = read('sprites/expedition_captain.json');
const [S, SW, W, NW, N, NE, E, SE] = [0, 1, 2, 3, 4, 5, 6, 7];

test('the captain has every action in all eight directions', () => {
  assert.equal(read('manifest.json').sprites.expedition_captain, 'sprites/expedition_captain.json');
  const lengths = { idle: 2, walk: 8, ready: 1, sit: 1, hurt: 1, attack: 12, die: 11 };
  assert.deepEqual(Object.keys(sheet.actions).sort(), Object.keys(lengths).sort());
  for (const [name, length] of Object.entries(lengths)) {
    assert.equal(sheet.actions[name].dirs.length, 8, name);
    for (const dir of sheet.actions[name].dirs) {
      assert.equal(dir.length, length, name);
      assert.ok(dir.every(frame => sheet.frames[frame]), name);
    }
  }
});

test('frames stay inside the picture and the feet stay on the ground', () => {
  const png = readFileSync(new URL('sprites/expedition_captain.png', assets));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  for (const [x, y, w, h] of sheet.frames) assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
  for (const name of ['idle', 'walk', 'ready', 'sit', 'hurt', 'attack'])
    for (const frame of sheet.actions[name].dirs.flat()) {
      const [, , , h, , foot] = sheet.frames[frame];
      assert.equal(foot, h, `${name} ${frame}`);
    }
});

test('punches share four drawn views and never mirror the scarred side', () => {
  const { dirs } = sheet.actions.attack;
  for (const [a, b] of [[S, E], [SE, E], [SW, W], [N, NW]]) assert.deepEqual(dirs[a], dirs[b]);
  assert.equal(new Set([E, W, NW, NE].map(dir => dirs[dir].join())).size, 4);
});
