// 朕的糖果罐
// The board: the ten best jars, each under the name its player wrote.

export const BOARD_MAX = 10, NAME_MAX = 12, NO_NAME = "無名旅人";

// Any name may be written; only what would break a line is taken out.
export function cleanName(raw, other = NO_NAME) {
  const s = String(raw ?? "").replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, "").replace(/\s+/g, " ").trim();
  return [...s].slice(0, NAME_MAX).join("").trim() || other;
}

// entry: { t: when (also its id), s: points, l: level, b: largest sweet, d: 1 for a daily jar, n: name }
export function ordered(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .filter(e => e && Number.isFinite(e.s) && e.s > 0 && Number.isFinite(e.t) && !seen.has(e.t) && seen.add(e.t))
    .map(e => ({ ...e, n: cleanName(e.n) }))
    .sort((a, b) => b.s - a.s || a.t - b.t)
    .slice(0, BOARD_MAX);
}

// Returns the new board and the place of the entry on it, 0 if it is not among the ten.
export function enter(list, entry) {
  const board = ordered([...(Array.isArray(list) ? list : []), entry]);
  return { board, place: board.findIndex(e => e.t === entry.t) + 1 };
}
export const rename = (list, t, name) => ordered(list.map(e => e.t === t ? { ...e, n: cleanName(name) } : e));
