import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { access, readFile } from 'node:fs/promises';
import { mountErdi } from '../ro-survivors-frontend-2026-12-02/standalone-erdi.js';
import { startupModules } from '../scripts/build-startup-packs.mjs';

const root = new URL('../', import.meta.url), gameDir = new URL('ro-survivors-frontend-2026-12-02/', root);
const source = new URL('assets-src/candy-match3/src/', root), folder = new URL('minigames/candy-match3/', gameDir);
const read = (file, base) => readFile(new URL(file, base), 'utf8');

test('兔二弟的小遊戲選單用五種語言提供聖誕三消，並帶上音效', () => {
  const labels = ['🎄 Match-3 navideño', '🎄 Christmas Match-3', '🎄 聖誕三消', '🎄 Match-3 de Natal', '🎄 クリスマス3マッチ'];
  const audio = {};
  for (const [lang, label] of labels.entries()) {
    const dialogs = [], opened = [];
    const lobby = { npcs: [], keys: new Set(['w']), movePath: [1], addNpc: (...a) => lobby.npcs.push({ talk: a[7] }) };
    mountErdi({ lobby, audio, showDialog: (title, html, buttons) => dialogs.push(buttons), getCharacter: () => ({ id: 'a', name: '小兔' }),
      saveCharacter() {}, translate: (...forms) => forms[lang], openCandyMatch3: options => opened.push(options) });
    lobby.npcs[0].talk();
    dialogs[0].find(b => b.label.startsWith('🎮')).run();
    dialogs[1].find(b => b.label === label).run();
    assert.equal(opened[0].audio, audio);
    assert.equal(lobby.keys.size, 0);
    assert.equal(lobby.movePath, null);
    dialogs[1][0].run();
    assert.equal(dialogs.length, 3, '返回會回到兔二弟的對話');
  }
  mountErdi({ lobby: { npcs: [], addNpc() {} }, showDialog() {}, getCharacter: () => null, saveCharacter() {}, translate: (es, en, zh) => zh });
});

test('頁面是從目前的原始碼組成的，改完要執行 scripts/build-candy-match3.py', async () => {
  const page = await read('index.html', folder);
  for (const file of ['data.js', 'audio.js', 'cover.js', 'pops.js', 'main.js']) {
    const code = (await read(file, source)).replaceAll('\r\n', '\n').replace('/*TEST*/\n', '');
    assert.ok(page.includes(code), file + ' 比頁面新');
  }
  assert.doesNotMatch(page, /src=["']?https?:|url\(["']?https?:|fetch\(["'`]https?:/, '不向外部網站要任何東西');
});

test('關卡都是 8x8，目標用的糖果都會出現', async () => {
  const { LEVELS, ROWS, COLS } = vm.runInNewContext(await read('data.js', source) + ';({ LEVELS, ROWS, COLS })');
  assert.equal(LEVELS.length, 18);
  for (const [i, level] of LEVELS.entries()) {
    for (const map of [level.frost, level.lock, level.box].filter(Boolean)) {
      assert.equal(map.length, ROWS, '第 ' + (i + 1) + ' 關');
      for (const row of map) assert.equal(row.length, COLS, '第 ' + (i + 1) + ' 關');
    }
    for (const [kind, candy] of level.goals) if (kind === 'c') assert.ok(level.kinds.includes(candy), '第 ' + (i + 1) + ' 關');
    const needs = { f: 'frost', l: 'lock', g: 'box' };
    for (const [kind] of level.goals) if (needs[kind]) assert.ok(level[needs[kind]], '第 ' + (i + 1) + ' 關');
  }
});

test('按了才載入，圖片和聲音也都在', async () => {
  const erdi = await read('standalone-erdi.js', gameDir);
  assert.match(erdi, /import\("\.\/standalone-candy-match3\.js"\)/);
  const eager = await startupModules(gameDir.pathname, await read('index.html', gameDir));
  assert.equal(eager.some(m => /candy-match3|minigame-frame/.test(m)), false);
  const cover = await read('cover.js', source), audio = await read('audio.js', source);
  const tag = audio.match(/AUDIO_TAG='([^']+)'/)[1];
  const files = [...cover.matchAll(/'(img\/[^']+)'/g)].map(m => m[1]);
  files.push(...[...audio.matchAll(/'((?:Controls|Magic|Level)\/[^']+)'/g)].map(m => 'audio/SFX/' + m[1] + tag + '.wav'), 'audio/' + audio.match(/BGM=\{file:'([^']+)'/)[1] + tag + '.mp3');
  for (let k = 1; k <= 7; k++) files.push('audio/SFX/Match/Match_0' + k + tag + '.wav', 'audio/SFX/Land/Land_0' + k + tag + '.wav');
  assert.ok(files.length > 25);
  for (const file of files) await access(new URL(file, folder));
});
