// Kenney Space Shooter Redux (CC0) sprites + SFX.
// Все пути локальные (assets/samples/...).

export const KENNEY = {
  base: "assets/samples/kenney/space-shooter-redux/",
  sprites: {
    player: "PNG/playerShip1_green.png",
    enemyA: "PNG/Enemies/enemyBlack1.png",
    enemyB: "PNG/ufoGreen.png",
    bullet: "PNG/Lasers/laserBlue07.png",
    hitFx: "PNG/Effects/star3.png",
    crosshair: "PNG/UI/cursor.png",
    bg: "Backgrounds/darkPurple.png",
    fire: ["PNG/Effects/fire00.png","PNG/Effects/fire01.png","PNG/Effects/fire02.png","PNG/Effects/fire03.png","PNG/Effects/fire04.png","PNG/Effects/fire05.png","PNG/Effects/fire06.png","PNG/Effects/fire07.png"],
  },
  sfx: {
    shoot1: "Bonus/sfx_laser1.ogg",
    shoot2: "Bonus/sfx_laser2.ogg",
    hit: "Bonus/sfx_zap.ogg",
    lose: "Bonus/sfx_lose.ogg",
    wave: "Bonus/sfx_twoTone.ogg",
    hurt: "Bonus/sfx_shieldDown.ogg",
  },
};

export function assetUrl(rel) {
  return KENNEY.base + rel;
}

export async function loadImage(url) {
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Не удалось загрузить изображение: " + url));
    img.src = url;
  });
}

export function makeSfx(url) {
  const a = new Audio(url);
  a.preload = "auto";
  return a;
}

export function playSfx(a, volume = 0.45) {
  if (!a) return;
  try {
    const c = a.cloneNode(true);
    c.volume = volume;
    c.play().catch(() => {});
  } catch {
    // ignore
  }
}
