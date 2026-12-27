// 朕的糖果罐: 兔二弟's merge game. Loaded with import() when a player picks it in
// his plaza dialog, so it costs nothing at startup.
import { openMinigameFrame } from "./standalone-minigame-frame.js";

export const CANDY_JAR_PAGE = new URL("./minigames/candy-jar/index.html", import.meta.url).href;

export const openCandyJar = (options = {}) => openMinigameFrame({
  ...options, id: "candy-jar", page: CANDY_JAR_PAGE, title: "朕的糖果罐", hostKey: "__candyJarHost" });
