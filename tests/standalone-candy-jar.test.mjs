import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { Jar, W, H, TOP, CARDS } from '../ro-survivors-frontend-2026-12-02/standalone-candy-jar-sim.js';
import { BOARD_MAX, NAME_MAX, NO_NAME, cleanName, enter, ordered, rename } from '../ro-survivors-frontend-2026-12-02/standalone-candy-jar-board.js';
import { mountErdi } from '../ro-survivors-frontend-2026-12-02/standalone-erdi.js';
import { startupModules } from '../scripts/build-startup-packs.mjs';

const gameDir = new URL('../ro-survivors-frontend-2026-12-02/', import.meta.url);

test('排行榜只留前十名，同分時先到的在前', () => {
  let board = [];
  for (let i = 1; i <= 12; i++) board = enter(board, { s: i * 100, t: i, l: 1, b: 3, d: 0, n: `兔${i}` }).board;
  assert.equal(board.length, BOARD_MAX);
  assert.deepEqual(board.map(e => e.s), [1200, 1100, 1000, 900, 800, 700, 600, 500, 400, 300]);
  assert.equal(enter(board, { s: 299, t: 50 }).place, 0, '不到第十名的分數不上榜');
  assert.equal(enter(board, { s: 300, t: 51 }).place, 0, '同分時先到的人保住第十名');
  assert.equal(enter(board, { s: 5000, t: 52 }).place, 1);
  assert.equal(enter([], { s: 0, t: 53 }).place, 0, '零分不算紀錄');
});

test('名字可以自由登記，之後也能改；壞掉的紀錄會被略過', () => {
  assert.equal(cleanName('  朕  的\n罐子  '), '朕 的罐子');
  assert.equal(cleanName('😀'.repeat(20)), '😀'.repeat(NAME_MAX), '以字數計算，不會切壞表情符號');
  for (const empty of ['', '   ', null, undefined, '\u200b\u202e']) assert.equal(cleanName(empty), NO_NAME);
  const board = rename([{ s: 9, t: 1, n: '甲' }, { s: 8, t: 2, n: '乙' }], 2, '<b>丙</b>');
  assert.deepEqual(board.map(e => e.n), ['甲', '<b>丙</b>']);
  assert.deepEqual(ordered([null, { s: 'x', t: 1 }, { s: 5 }, { s: 5, t: 3 }, { s: 7, t: 3 }]).map(e => e.s), [5]);
  assert.deepEqual(ordered('not a list'), []);
});

test('兩顆一樣的糖合成下一級，兩顆二弟變成超新星', () => {
  const meet = lv => {
    const jar = new Jar({ seed: 1 });
    for (const x of [-1, 1]) { const b = jar.add('candy', lv, W / 2 + x * 60, H - 70); b.vx = -x * 200; b.hit = true; }
    const seen = [];
    for (let i = 0; i < 360; i++) { jar.tick(1 / 120); seen.push(...jar.events.map(e => e.type)); jar.events.length = 0; }
    return { jar, seen };
  };
  const small = meet(3);
  assert.deepEqual(small.jar.balls.map(b => b.lv), [4]);
  assert.ok(small.jar.score > 0);
  const top = meet(TOP);
  assert.equal(top.jar.balls.length, 0);
  assert.ok(top.seen.includes('supernova'));
});

test('滿級的技能卡不會再出現', () => {
  const jar = new Jar({ seed: 7 });
  for (const [id, card] of Object.entries(CARDS)) if (!card.once && id !== 'power') jar.cards[id] = card.max;
  for (let i = 0; i < 50; i++) for (const id of jar.offer()) assert.ok(id === 'power' || CARDS[id].once, id);
});

test('存下來的罐子可以原樣繼續', () => {
  const jar = new Jar({ seed: 3 });
  for (let i = 0; i < 12; i++) { jar.aim(30 + i * 14); jar.drop(); for (let k = 0; k < 80; k++) jar.tick(1 / 120); jar.events.length = 0; }
  const again = Jar.load(JSON.parse(JSON.stringify(jar.save())));
  assert.equal(again.score, jar.score);
  assert.equal(again.balls.length, jar.balls.length);
  assert.deepEqual(again.queue, jar.queue);
});

test('兔二弟的對話用五種語言提供入口，並帶上角色名字與音效', () => {
  const labels = ['🍬 Mi tarro de dulces', '🍬 Our Candy Jar', '🍬 朕的糖果罐', '🍬 Meu pote de doces', '🍬 朕のキャンディ瓶'];
  const audio = {};
  for (const [lang, label] of labels.entries()) {
    const dialogs = [], opened = [];
    const lobby = { npcs: [], keys: new Set(['w']), movePath: [1], addNpc: (...a) => lobby.npcs.push({ id: a[0], talk: a[7] }) };
    mountErdi({ lobby, audio, showDialog: (title, html, buttons) => dialogs.push(buttons), getCharacter: () => ({ id: 'a', name: '小兔' }),
      saveCharacter() {}, translate: (...forms) => forms[lang], openCandyJar: options => opened.push(options) });
    lobby.npcs[0].talk();
    dialogs[0].find(b => b.label.startsWith('🎮')).run();
    dialogs[1].find(b => b.label === label).run();
    assert.equal(opened[0].characterName, '小兔');
    assert.equal(opened[0].audio, audio);
    assert.equal(lobby.keys.size, 0, '進遊戲時角色要停下來');
    assert.equal(lobby.movePath, null);
  }
  mountErdi({ lobby: { npcs: [], addNpc() {} }, showDialog() {}, getCharacter: () => null, saveCharacter() {}, translate: (es, en, zh) => zh });
});

test('小遊戲按了才載入，素材也都在', async () => {
  const erdi = await readFile(new URL('standalone-erdi.js', gameDir), 'utf8');
  assert.match(erdi, /import\("\.\/standalone-candy-jar\.js"\)/);
  assert.doesNotMatch(erdi, /^import.*candy-jar/m);
  const eager = await startupModules(gameDir.pathname, await readFile(new URL('index.html', gameDir), 'utf8'));
  assert.equal(eager.some(m => m.includes('candy-jar')), false);
  const folder = new URL('minigames/candy-jar/', gameDir);
  for (const file of ['index.html', 'style.css', 'atlas.webp', 'atlas.json', 'scene.webp', 'shatter.mp3', 'font-700.woff2', 'font-900.woff2', 'FONT-LICENSE.txt'])
    await access(new URL(file, folder));
  const page = await readFile(new URL('index.html', folder), 'utf8');
  assert.match(page, /import\("\.\.\/\.\.\/standalone-candy-jar-main\.js"\)/);
  assert.doesNotMatch(page + await readFile(new URL('style.css', folder), 'utf8'), /https?:\/\//, '不向外部網站要任何東西');
});
