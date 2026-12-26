// 朕的糖果罐: 兔二弟's merge game. Loaded with import() when a player picks it in
// his plaza dialog, so it costs nothing at startup.
//
// The game is a page of its own (minigames/candy-jar/index.html) in a frame over
// the plaza: its styles, keys and WebGL canvas never meet the main game's. The
// frame finds window.__candyJarHost here and uses it to say it is ready, to
// suggest the character's name for the board, and to go back to the plaza.

export const CANDY_JAR_PAGE = new URL("./minigames/candy-jar/index.html", import.meta.url).href;

let active = null;

export function openCandyJar({ lobby = null, audio = null, characterName = "", translate = (es, en, zh) => zh, onClose = null } = {}) {
  if (active) return active;
  const t = translate;
  const wasHushed = audio ? Boolean(audio.hush) : false;
  if (audio) { audio.hush = true; audio.applyVolumes?.(); }
  const still = () => {
    lobby?.keys?.clear?.();
    if (lobby) { lobby.movePath = null; lobby.talkTo = null; lobby.closeMenu?.(); }
  };
  still();

  const back = document.activeElement;
  const root = document.createElement("div");
  root.id = "candy-jar-overlay";
  root.dataset.nosound = "1";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "朕的糖果罐");
  root.style.cssText = "position:fixed;inset:0;z-index:10050;background:#1b1949";
  const frame = document.createElement("iframe");
  frame.title = "朕的糖果罐";
  frame.allow = "autoplay; fullscreen";
  frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;display:block";
  frame.src = CANDY_JAR_PAGE;
  // A way out while it loads, and if it cannot.
  const leave = document.createElement("button");
  leave.type = "button";
  leave.textContent = t("Volver a la plaza", "Back to the plaza", "返回廣場", "Voltar à praça", "広場に戻る");
  leave.style.cssText = "position:absolute;left:12px;top:calc(10px + env(safe-area-inset-top,0px));min-height:44px;padding:0 15px;" +
    "border-radius:22px;border:2px solid #5a2350;background:#fff4e6;color:#47203f;font:700 15px/1 sans-serif;cursor:pointer";
  root.append(frame, leave);

  // Nothing typed here may walk the character behind it.
  const onKey = event => {
    event.stopImmediatePropagation();
    if (event.type === "keydown" && event.code === "Escape" && leave.isConnected) { event.preventDefault(); close(); }
  };
  function close() {
    if (active !== handle) return;
    active = null;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("keyup", onKey, true);
    delete window.__candyJarHost;
    root.remove();
    still();
    if (audio) { audio.hush = wasHushed; audio.applyVolumes?.(); }
    back?.focus?.({ preventScroll: true });
    onClose?.();
  }
  const handle = { root, frame, close };
  active = handle;
  window.__candyJarHost = {
    name: String(characterName ?? "").trim(),
    ready() { leave.remove(); frame.contentWindow?.focus(); },
    leave: close,
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  leave.addEventListener("click", close);
  document.body.append(root);
  return handle;
}
