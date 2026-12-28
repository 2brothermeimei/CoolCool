// Rebuild the startup packs after changing a sprite sheet, without the noise.
//
//     node scripts/plush-style/refresh-packs.mjs mooncake mooncake_yolk
//
// Name every manifest sprite id that uses the changed sheet. npm run build:startup
// also compresses maps and portraits again, and another version of cwebp gives other
// bytes for the same pixels. This keeps the committed files and replaces only the
// portraits (and title parade) of the ids you name. Needs cwebp and npm ci.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../../', import.meta.url));
const assets = 'ro-survivors-frontend-2026-12-02/assets/';
const file = name => path.join(root, assets, name);
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1 << 30 });
const read = name => JSON.parse(gunzipSync(readFileSync(file(name))));
const ids = process.argv.slice(2);
const known = JSON.parse(readFileSync(file('manifest.json'))).sprites;
const wrong = ids.filter(id => !known[id]);
if (!ids.length || wrong.length) throw Error(wrong.length ? `Not in manifest.json: ${wrong}` : 'Name at least one sprite id');

function packs(node, found = []) {
  if (node && typeof node === 'object') {
    if (node.file) found.push(node);
    for (const value of Object.values(node)) packs(value, found);
  }
  return found;
}

const before = JSON.parse(git('show', `HEAD:${assets}startup-packs.json`));
const { buildStartupPacks } = await import('../build-startup-packs.mjs');
const index = await buildStartupPacks();

const fresh = {};
for (const pack of packs(index.media)) {
  const entries = read(pack.file);
  for (const id of ids) if (id in entries) fresh[id] = entries[id];
}
for (const pack of packs(index.media)) rmSync(file(pack.file), { force: true });
git('checkout', 'HEAD', '--', ...packs(before.media).map(pack => assets + pack.file));

const parade = git('ls-files', assets + 'parade').toString().trim().split('\n')
  .filter(name => !ids.includes(path.basename(name, '.json')));
git('checkout', 'HEAD', '--', ...parade);

// A new sprite id has no portrait yet: it joins the pack that holds its neighbours.
const portraitPacks = before.media.morePortraits;
const placed = new Set([before.media.portraits, ...portraitPacks].flatMap(pack => pack.keys));
const added = new Map();
for (const id of ids) {
  if (placed.has(id) || !(id in fresh)) continue;
  const pack = portraitPacks.find(entry => id < entry.keys.at(-1)) ?? portraitPacks.at(-1);
  pack.keys = [...pack.keys, id].sort();
  added.set(pack, [...added.get(pack) ?? [], id]);
}

let changed = 0;
for (const pack of packs(before.media)) {
  let entries = read(pack.file);
  if (added.has(pack)) {
    for (const id of added.get(pack)) entries[id] = '';
    entries = Object.fromEntries(pack.keys.map(key => [key, entries[key]]));
  }
  const mine = ids.filter(id => id in entries && id in fresh && entries[id] !== fresh[id]);
  if (!mine.length) continue;
  for (const id of mine) entries[id] = fresh[id];
  const body = gzipSync(JSON.stringify(entries), { level: 9 });
  const sha256 = createHash('sha256').update(body).digest('hex');
  rmSync(file(pack.file));
  pack.file = pack.file.replace(/[a-f0-9]{16}\.bin$/, sha256.slice(0, 16) + '.bin');
  pack.sha256 = sha256;
  writeFileSync(file(pack.file), body);
  changed++;
}
index.media = before.media;
writeFileSync(file('startup-packs.json'), JSON.stringify(index, null, 2) + '\n');
console.log(`Portraits refreshed for ${Object.keys(fresh).join(', ') || 'none'}; ${changed} portrait pack(s) changed.`);
