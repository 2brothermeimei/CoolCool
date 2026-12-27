export const paradeRoster = [
  {id:"mooncake",weight:5,speed:46},
  {id:"mooncake_yolk",weight:4,speed:44},
  {id:"erdi_pet",weight:4,speed:50}
];
export const profilePortraits = ['noah','npc_lili','erdi_pet','poring','drops','poporing'];

// Fetch one lightweight sheet immediately. Expand the pool as groups appear,
// so leaving the title does not download every monster's full combat atlas.
export function createParadePool(roster, load, random = Math.random) {
  const sheets = new Map();
  const remaining = [...roster];
  let loading = false;

  async function extend() {
    if (loading || !remaining.length) return;
    loading = true;
    const index = sheets.size ? Math.floor(random() * remaining.length) : 0;
    const [monster] = remaining.splice(index, 1);
    try {
      sheets.set(monster.id, await load(monster.id));
    } catch {
      // Decorative artwork must never block play, even offline.
    } finally {
      loading = false;
    }
    if (!sheets.size && remaining.length) return extend();
  }
  return { sheets, extend };
}

// Title artwork only needs a single walking direction, and the profile
// picker uses one still. Never request a complete combat atlas for these.
export async function loadParadeSheet(id) {
  const response = await fetch("assets/parade/" + id + ".json", { priority: "low" });
  if (!response.ok) throw Error("Missing parade artwork: " + id);
  const { frames, actions, images, image } = await response.json();
  // A fork's own sprite has no cropped copy; read its full sheet instead.
  if (image) {
    const img = new Image();
    img.src = "assets/" + image;
    await img.decode();
    return { img, json: { frames, actions } };
  }
  const img = document.createElement("canvas");
  img.width = Math.max(...frames.map(frame => frame[0] + frame[2]));
  img.height = Math.max(...frames.map(frame => frame[3]));
  const ctx = img.getContext("2d");
  await Promise.all(images.map(async (data, i) => {
    const part = new Image();
    part.src = "data:image/webp;base64," + data;
    await part.decode();
    ctx.drawImage(part, frames[i][0], 0);
  }));
  return { img, json: { frames, actions } };
}
