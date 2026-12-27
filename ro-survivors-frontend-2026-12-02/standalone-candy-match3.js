// 糖果王國 聖誕三消: the match-3 of Iris and Rem. Loaded with import() when a player
// picks it in 兔二弟's plaza dialog. The page is built by scripts/build-candy-match3.py.
import { openMinigameFrame } from "./standalone-minigame-frame.js";

export const CANDY_MATCH3_PAGE = new URL("./minigames/candy-match3/index.html", import.meta.url).href;

export const openCandyMatch3 = (options = {}) => openMinigameFrame({
  ...options, id: "candy-match3", page: CANDY_MATCH3_PAGE, title: "糖果王國 聖誕三消", hostKey: "__candyMatchHost", background: "#51477b" });
