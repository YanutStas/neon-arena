import { KENNEY, assetUrl, loadImage, makeSfx, playSfx } from "./assets_kenney.js";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d", { alpha: false });

const hudEl = document.querySelector("#hud");
const hudHpEl = document.querySelector("#hud-hp");
const hudWaveEl = document.querySelector("#hud-wave");
const hudScoreEl = document.querySelector("#hud-score");
const hudBestEl = document.querySelector("#hud-best");

const overlayEl = document.querySelector("#overlay");
const screenMenu = document.querySelector("#screen-menu");
const screenSettings = document.querySelector("#screen-settings");
const screenPause = document.querySelector("#screen-pause");
const screenGameover = document.querySelector("#screen-gameover");

const menuBestEl = document.querySelector("#menu-best");
const overScoreEl = document.querySelector("#over-score");
const overBestEl = document.querySelector("#over-best");

const startBtn = document.querySelector("#start-btn");
const settingsBtn = document.querySelector("#settings-btn");
const settingsBackBtn = document.querySelector("#settings-back");
const resumeBtn = document.querySelector("#resume-btn");
const toMenuBtn = document.querySelector("#to-menu-btn");
const restartBtn = document.querySelector("#restart-btn");
const overMenuBtn = document.querySelector("#over-menu-btn");

const difficultySel = document.querySelector("#difficulty");
const optEffects = document.querySelector("#opt-effects");
const optShake = document.querySelector("#opt-shake");

const view = { w: 960, h: 540, dpr: 1 };

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function len(x, y) {
  return Math.hypot(x, y);
}

function norm(x, y) {
  const l = Math.hypot(x, y);
  if (l < 1e-6) return { x: 1, y: 0, l: 0 };
  return { x: x / l, y: y / l, l };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nowMs() {
  return performance.now();
}

function loadBest() {
  const raw = localStorage.getItem("neon_arena_best");
  const n = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(n) ? n : 0;
}

function saveBest(v) {
  localStorage.setItem("neon_arena_best", String(Math.max(0, Math.floor(v || 0))));
}


async function ensureAssets() {
  if (state.assets.loaded || state.assets.loading) return;
  state.assets.loading = true;

  try {
    const player = await loadImage(assetUrl(KENNEY.sprites.player));
    const enemy = await loadImage(assetUrl(KENNEY.sprites.enemyA));
    const bullet = await loadImage(assetUrl(KENNEY.sprites.bullet));
    const hitFx = await loadImage(assetUrl(KENNEY.sprites.hitFx));
    const crosshair = await loadImage(assetUrl(KENNEY.sprites.crosshair));
    const bg = await loadImage(assetUrl(KENNEY.sprites.bg));
    const fireFrames = [];
    for (const rel of KENNEY.sprites.fire || []) {
      fireFrames.push(await loadImage(assetUrl(rel)));
    }

    state.assets.sprites.player = player;
    state.assets.sprites.enemy = enemy;
    state.assets.sprites.bullet = bullet;
    state.assets.sprites.hitFx = hitFx;
    state.assets.sprites.crosshair = crosshair;
    state.assets.sprites.bg = bg;
    state.assets.sprites.fire = fireFrames;

    state.assets.sfx.shoot1 = makeSfx(assetUrl(KENNEY.sfx.shoot1));
    state.assets.sfx.shoot2 = makeSfx(assetUrl(KENNEY.sfx.shoot2));
    state.assets.sfx.hit = makeSfx(assetUrl(KENNEY.sfx.hit));
    state.assets.sfx.wave = makeSfx(assetUrl(KENNEY.sfx.wave));
    state.assets.sfx.hurt = makeSfx(assetUrl(KENNEY.sfx.hurt));
    state.assets.sfx.lose = makeSfx(assetUrl(KENNEY.sfx.lose));

    // Подогреем декодирование звука.
    for (const k of Object.keys(state.assets.sfx)) {
      try {
        state.assets.sfx[k].load();
      } catch {
        // ignore
      }
    }

    state.assets.loaded = true;
  } catch (err) {
    console.warn(err);
  } finally {
    state.assets.loading = false;
  }
}

function unlockAudio() {
  if (state.assets.audioUnlocked) return;
  state.assets.audioUnlocked = true;

  // Тихий "пинг" для разблокировки звука в браузерах.
  const a = state.assets.sfx.shoot1;
  if (!a) return;
  try {
    const c = a.cloneNode(true);
    c.volume = 0.0001;
    c.play().then(() => c.pause()).catch(() => {});
  } catch {
    // ignore
  }
}

const state = {
  assets: { loaded: false, loading: false, sprites: {}, sfx: {}, audioUnlocked: false },
  mode: "menu", // menu | settings | playing | paused | gameover
  t: 0,
  rngSeed: 1337,
  rng: mulberry32(1337),
  bestScore: loadBest(),
  score: 0,
  wave: 1,
  waveTimer: 0,
  spawnTimer: 0,
  input: {
    keysDown: new Set(),
    keysPressed: new Set(),
    mouseDown: false,
    pointer: { x: 0, y: 0 },
    pointerMovedAt: -1,
  },
  options: {
    difficulty: "normal",
    effects: true,
    shake: true,
  },
  player: {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 24,
    hp: 100,
    maxHp: 100,
    invuln: 0,
    shotCd: 0,
    aim: { x: 1, y: 0 },
  },
  enemies: [],
  bullets: [],
  particles: [],
  shake: { t: 0, strength: 0 },
};

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  view.w = Math.max(2, rect.width);
  view.h = Math.max(2, rect.height);
  view.dpr = dpr;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resize);
document.addEventListener("fullscreenchange", () => {
  // Fullscreen может менять размеры вьюпорта без обычного resize в некоторых браузерах.
  resize();
});
resize();

function showOverlay(screen) {
  overlayEl.removeAttribute("inert");
  overlayEl.removeAttribute("aria-hidden");
  overlayEl.classList.add("active");
  screenMenu.classList.add("hidden");
  screenSettings.classList.add("hidden");
  screenPause.classList.add("hidden");
  screenGameover.classList.add("hidden");
  screen.classList.remove("hidden");
}

function hideOverlay() {
  overlayEl.classList.remove("active");
  overlayEl.setAttribute("inert", "");
  overlayEl.setAttribute("aria-hidden", "true");
}

function setHudVisible(v) {
  if (v) hudEl.classList.add("visible");
  else hudEl.classList.remove("visible");
}

function updateHud() {
  hudHpEl.textContent = `Здоровье: ${Math.max(0, Math.ceil(state.player.hp))}`;
  hudWaveEl.textContent = `Волна: ${state.wave}`;
  hudScoreEl.textContent = `Очки: ${state.score}`;
  hudBestEl.textContent = `Рекорд: ${state.bestScore}`;
  menuBestEl.textContent = String(state.bestScore);
  overScoreEl.textContent = String(state.score);
  overBestEl.textContent = String(state.bestScore);
}

function setMode(next) {
  state.mode = next;
  if (next === "menu") {
    setHudVisible(false);
    showOverlay(screenMenu);
  } else if (next === "settings") {
    setHudVisible(false);
    showOverlay(screenSettings);
  } else if (next === "paused") {
    setHudVisible(true);
    showOverlay(screenPause);
  } else if (next === "gameover") {
    setHudVisible(false);
    showOverlay(screenGameover);
  } else if (next === "playing") {
    setHudVisible(true);
    hideOverlay();
    canvas.focus?.();
  }
  updateHud();
}

function difficultyParams() {
  const d = state.options.difficulty;
  if (d === "easy") return { enemySpeed: 62, spawnBase: 1.4, enemyHp: 3, damage: 10 };
  if (d === "hard") return { enemySpeed: 92, spawnBase: 0.9, enemyHp: 4, damage: 14 };
  return { enemySpeed: 76, spawnBase: 1.15, enemyHp: 3, damage: 12 };
}

function resetRun() {
  state.rng = mulberry32(state.rngSeed);
  state.t = 0;
  state.score = 0;
  state.wave = 1;
  state.waveTimer = 0;
  state.spawnTimer = 0.7;
  state.enemies.length = 0;
  state.bullets.length = 0;
  state.particles.length = 0;
  state.shake.t = 0;
  state.shake.strength = 0;

  state.player.x = view.w * 0.5;
  state.player.y = view.h * 0.54;
  state.player.r = state.assets.sprites.player ? 24 : 14;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hp = state.player.maxHp;
  state.player.invuln = 0;
  state.player.shotCd = 0;
  state.player.aim = { x: 1, y: 0 };

  state.input.pointer.x = view.w * 0.72;
  state.input.pointer.y = view.h * 0.5;
  state.input.pointerMovedAt = -1;

  // Делаем старт воспроизводимым: гарантированная цель справа для первых выстрелов.
  spawnEnemyAt(view.w * 0.84, view.h * 0.52, "дрон");
  spawnEnemyAt(view.w * 0.18, view.h * 0.34, "дрон");
}

async function startGame() {
  await ensureAssets();
  unlockAudio();
  resetRun();
  setMode("playing");
}

function spawnEnemyAt(x, y, kind) {
  const p = difficultyParams();
  const r = state.assets.sprites.enemy ? 22 : (kind === "дрон" ? 16 : 18);
  state.enemies.push({
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r,
    hp: p.enemyHp,
    maxHp: p.enemyHp,
    speed: p.enemySpeed,
    wobble: state.rng() * Math.PI * 2,
  });
}

function spawnEnemyEdge() {
  const p = difficultyParams();
  const side = Math.floor(state.rng() * 4);
  const pad = 22;
  let x = 0;
  let y = 0;
  if (side === 0) {
    x = -pad;
    y = state.rng() * view.h;
  } else if (side === 1) {
    x = view.w + pad;
    y = state.rng() * view.h;
  } else if (side === 2) {
    x = state.rng() * view.w;
    y = -pad;
  } else {
    x = state.rng() * view.w;
    y = view.h + pad;
  }
  state.enemies.push({
    kind: "дрон",
    x,
    y,
    vx: 0,
    vy: 0,
    r: state.assets.sprites.enemy ? 22 : 16,
    hp: p.enemyHp,
    maxHp: p.enemyHp,
    speed: p.enemySpeed,
    wobble: state.rng() * Math.PI * 2,
  });
}

function addParticles(x, y, color, n, kind = "dot") {
  if (!state.options.effects) return;
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 40 + state.rng() * 220;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: kind === "expl" ? 0.35 + state.rng() * 0.45 : 0.24 + state.rng() * 0.5,
      age: 0,
      color,
      r: 1 + state.rng() * 2.2,
      kind,
      frame: Math.floor(state.rng() * 9999),
    });
  }
}

function shoot() {
  const p = state.player;
  if (p.shotCd > 0) return;
  p.shotCd = 0.12;

  let ax = p.aim.x;
  let ay = p.aim.y;

  // Если игрок целится мышью недавно — используем курсор.
  if (state.input.pointerMovedAt >= 0 && state.t - state.input.pointerMovedAt < 1.5) {
    const d = norm(state.input.pointer.x - p.x, state.input.pointer.y - p.y);
    ax = d.x;
    ay = d.y;
  }

  const speed = 520;
  state.bullets.push({
    x: p.x + ax * (p.r + 6),
    y: p.y + ay * (p.r + 6),
    vx: ax * speed,
    vy: ay * speed,
    r: state.assets.sprites.bullet ? 12 : 3,
    life: 0.9,
    age: 0,
    dmg: 1,
  });
  addParticles(p.x + ax * (p.r + 6), p.y + ay * (p.r + 6), "#4bf7ff", 7);
  // SFX: выстрел
  if (state.assets.loaded) {
    playSfx(state.assets.sfx[state.rng() < 0.5 ? "shoot1" : "shoot2"], 0.35);
  }
}

function toggleFullscreen() {
  const wrap = document.querySelector("#game-wrap");
  if (!document.fullscreenElement) {
    wrap?.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function handleGameKey(code) {
  if (code === "KeyF") toggleFullscreen();

  if (state.mode === "menu" && code === "Enter") startGame();
  if (state.mode === "gameover" && code === "Enter") startGame();

  if (code === "Escape") {
    if (state.mode === "playing") setMode("paused");
    else if (state.mode === "paused") setMode("playing");
    else if (state.mode === "gameover") setMode("menu");
  }

  if (code === "KeyR") {
    if (state.mode === "playing" || state.mode === "paused" || state.mode === "gameover") startGame();
  }
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (state.mode === "playing") {
    if (
      e.code === "Space" ||
      e.code === "ArrowUp" ||
      e.code === "ArrowDown" ||
      e.code === "ArrowLeft" ||
      e.code === "ArrowRight" ||
      e.code === "KeyW" ||
      e.code === "KeyA" ||
      e.code === "KeyS" ||
      e.code === "KeyD"
    ) {
      // Не даём браузеру интерпретировать Space как "клик по кнопке" или скролл.
      e.preventDefault();
    }
  }
  state.input.keysDown.add(e.code);
  state.input.keysPressed.add(e.code);
  handleGameKey(e.code);
});

window.addEventListener("keyup", (e) => {
  state.input.keysDown.delete(e.code);
});

function pointerToView(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (view.w / rect.width);
  const y = (e.clientY - rect.top) * (view.h / rect.height);
  return { x, y };
}

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture?.(e.pointerId);
  state.input.mouseDown = true;
  unlockAudio();
  const p = pointerToView(e);
  state.input.pointer.x = p.x;
  state.input.pointer.y = p.y;
  state.input.pointerMovedAt = state.t;
});

canvas.addEventListener("pointerup", () => {
  state.input.mouseDown = false;
});

canvas.addEventListener("pointermove", (e) => {
  const p = pointerToView(e);
  state.input.pointer.x = p.x;
  state.input.pointer.y = p.y;
  state.input.pointerMovedAt = state.t;
});

startBtn.addEventListener("click", () => { startGame(); });
settingsBtn.addEventListener("click", () => setMode("settings"));
settingsBackBtn.addEventListener("click", () => setMode("menu"));
resumeBtn.addEventListener("click", () => setMode("playing"));
toMenuBtn.addEventListener("click", () => setMode("menu"));
restartBtn.addEventListener("click", () => { startGame(); });
overMenuBtn.addEventListener("click", () => setMode("menu"));

difficultySel.addEventListener("change", () => {
  state.options.difficulty = difficultySel.value;
});
optEffects.addEventListener("change", () => {
  state.options.effects = !!optEffects.checked;
});
optShake.addEventListener("change", () => {
  state.options.shake = !!optShake.checked;
});

function update(dt) {
  state.t += dt;

  if (state.player.invuln > 0) state.player.invuln -= dt;
  if (state.player.shotCd > 0) state.player.shotCd -= dt;

  // Фоновая тряска (чтобы не укачивало — короткая).
  if (state.shake.t > 0) state.shake.t -= dt;
  else state.shake.strength = lerp(state.shake.strength, 0, 0.18);

  // Частицы (в меню тоже красиво).
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
    if (pt.age >= pt.life) state.particles.splice(i, 1);
  }

  state.input.keysPressed.clear();

  if (state.mode !== "playing") return;

  // Волны: примерно каждые 22 секунды повышаем темп.
  state.waveTimer += dt;
  if (state.waveTimer >= 22) {
    state.waveTimer = 0;
    state.wave += 1;
    addParticles(view.w * 0.5, view.h * 0.5, "#ffcd4b", 26);
    // SFX: новая волна
    if (state.assets.loaded) playSfx(state.assets.sfx.wave, 0.22);
  }

  const p = state.player;
  const move =
    (state.input.keysDown.has("ArrowRight") || state.input.keysDown.has("KeyD") ? 1 : 0) -
    (state.input.keysDown.has("ArrowLeft") || state.input.keysDown.has("KeyA") ? 1 : 0);
  const moveY =
    (state.input.keysDown.has("ArrowDown") || state.input.keysDown.has("KeyS") ? 1 : 0) -
    (state.input.keysDown.has("ArrowUp") || state.input.keysDown.has("KeyW") ? 1 : 0);

  const mv = norm(move, moveY);
  if (mv.l > 0) {
    p.aim.x = lerp(p.aim.x, mv.x, 0.22);
    p.aim.y = lerp(p.aim.y, mv.y, 0.22);
  }

  const accel = 680;
  const maxSp = 220;
  p.vx += mv.x * accel * dt;
  p.vy += mv.y * accel * dt;
  p.vx *= 0.86;
  p.vy *= 0.86;
  const sp = len(p.vx, p.vy);
  if (sp > maxSp) {
    p.vx = (p.vx / sp) * maxSp;
    p.vy = (p.vy / sp) * maxSp;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const border = 22;
  p.x = clamp(p.x, border, view.w - border);
  p.y = clamp(p.y, border, view.h - border);

  const wantsShoot = state.input.mouseDown || state.input.keysDown.has("Space");
  if (wantsShoot) shoot();

  // Спавн: базовый интервал уменьшается с ростом волн.
  const params = difficultyParams();
  const waveFactor = clamp(1 - (state.wave - 1) * 0.06, 0.55, 1);
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnEnemyEdge();
    state.spawnTimer = params.spawnBase * waveFactor * (0.75 + state.rng() * 0.5);
  }

  // Пули.
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.age >= b.life) {
      state.bullets.splice(i, 1);
      continue;
    }
    if (b.x < -40 || b.x > view.w + 40 || b.y < -40 || b.y > view.h + 40) {
      state.bullets.splice(i, 1);
      continue;
    }
  }

  // Враги: стремятся к игроку + слегка "плавают".
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.wobble += dt * 2.2;
    const wob = Math.sin(e.wobble) * 0.4;

    const to = norm(p.x - e.x, p.y - e.y);
    const desiredVx = to.x * e.speed;
    const desiredVy = to.y * e.speed;
    e.vx = lerp(e.vx, desiredVx + Math.cos(e.wobble) * 14 * wob, 0.12);
    e.vy = lerp(e.vy, desiredVy + Math.sin(e.wobble) * 14 * wob, 0.12);

    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Столкновение с игроком.
    const d = len(e.x - p.x, e.y - p.y);
    if (d < e.r + p.r + 2) {
      const dp = difficultyParams();
      if (p.invuln <= 0) {
        p.hp -= dp.damage;
        p.invuln = 0.85;
        addParticles(p.x, p.y, "#ff4fd8", 22);
        // SFX: урон
        if (state.assets.loaded) playSfx(state.assets.sfx.hurt, 0.28);
        if (state.options.shake) {
          state.shake.t = 0.14;
          state.shake.strength = Math.min(10, state.shake.strength + 6);
        }
      }
      // Отталкивание (чтобы враг не "прилипал").
      const n = norm(p.x - e.x, p.y - e.y);
      e.x += -n.x * 6;
      e.y += -n.y * 6;
    }
  }

  // Пули vs враги.
  for (let bi = state.bullets.length - 1; bi >= 0; bi--) {
    const b = state.bullets[bi];
    let hit = false;
    for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
      const e = state.enemies[ei];
      if (len(b.x - e.x, b.y - e.y) <= b.r + e.r) {
        e.hp -= b.dmg;
        addParticles(b.x, b.y, "#4bf7ff", 6, "expl");
        // SFX: попадание
        if (state.assets.loaded) playSfx(state.assets.sfx.hit, 0.30);
        state.bullets.splice(bi, 1);
        hit = true;
        if (e.hp <= 0) {
          state.enemies.splice(ei, 1);
          state.score += 10;
          addParticles(e.x, e.y, "#ffcd4b", 10, "expl");
          if (state.score > state.bestScore) {
            state.bestScore = state.score;
            saveBest(state.bestScore);
          }
        }
        break;
      }
    }
    if (hit) continue;
  }

  if (p.hp <= 0) {
    if (state.assets.loaded) playSfx(state.assets.sfx.lose, 0.35);
    setMode("gameover");
  }
}

function drawBackground() {
  const w = view.w;
  const h = view.h;

  const bg = state.assets.sprites.bg;
  if (bg) {
    // Заполняем экран картинкой Kenney (сохранить аспект, обрезать по краям).
    const sx = bg.width;
    const sy = bg.height;
    const scale = Math.max(w / sx, h / sy);
    const dw = sx * scale;
    const dh = sy * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(bg, dx, dy, dw, dh);

    // Лёгкая виньетка, чтобы игрок читался лучше.
    const v = ctx.createRadialGradient(w * 0.5, h * 0.55, Math.min(w, h) * 0.22, w * 0.5, h * 0.55, Math.min(w, h) * 0.85);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.48)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);

    return;
  }

  // Fallback (если ассеты не загрузились).
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#090b14");
  g.addColorStop(0.45, "#0b132b");
  g.addColorStop(1, "#070914");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}


function drawPlayer() {
  const p = state.player;

  // Прицел: тонкая линия к курсору.
  ctx.save();
  ctx.globalAlpha = state.mode === "playing" ? 0.45 : 0.25;
  ctx.strokeStyle = "rgba(75,247,255,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(state.input.pointer.x, state.input.pointer.y);
  ctx.stroke();
  ctx.restore();

  const spr = state.assets.sprites.player;
  if (spr) {
    const scale = 0.55;
    const w = spr.width * scale;
    const h = spr.height * scale;

    const d = norm(p.aim.x, p.aim.y);
    const ang = Math.atan2(d.y, d.x) + Math.PI / 2;

    ctx.save();
    // Лёгкое свечение под кораблём.
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 60);
    glow.addColorStop(0, "rgba(75,247,255,0.18)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 60, p.y - 60, 120, 120);

    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.drawImage(spr, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    // Fallback.
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(10, 18, 36, 0.9)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(75,247,255,0.9)";
    ctx.stroke();
  }

  // Полоска HP (минимально, но информативно).
  const barW = 56;
  const barH = 6;
  const bx = clamp(p.x - barW / 2, 12, view.w - 12 - barW);
  const by = clamp(p.y + p.r + 14, 12, view.h - 12 - barH);
  const t = clamp(p.hp / p.maxHp, 0, 1);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(bx, by, barW, barH);
  ctx.fillStyle = `rgba(${Math.round(lerp(255, 75, t))},${Math.round(lerp(79, 247, t))},${Math.round(lerp(216, 255, t))},0.95)`;
  ctx.fillRect(bx, by, barW * t, barH);
}

function drawEnemies() {
  for (const e of state.enemies) {
    const spr = state.assets.sprites.enemy;
    if (spr) {
      const scale = 0.52;
      const w = spr.width * scale;
      const h = spr.height * scale;
      const to = norm(state.player.x - e.x, state.player.y - e.y);
      const ang = Math.atan2(to.y, to.x) + Math.PI / 2;

      ctx.save();
      const glow = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 52);
      glow.addColorStop(0, "rgba(255,205,75,0.14)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(e.x - 52, e.y - 52, 104, 104);

      ctx.translate(e.x, e.y);
      ctx.rotate(ang);
      ctx.drawImage(spr, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10, 18, 36, 0.9)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,205,75,0.9)";
      ctx.stroke();
    }

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.hp / e.maxHp));
    ctx.strokeStyle = "rgba(236,250,255,0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBullets() {
  const spr = state.assets.sprites.bullet;
  for (const b of state.bullets) {
    if (spr) {
      const scale = 0.9;
      const w = spr.width * scale;
      const h = spr.height * scale;
      const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.drawImage(spr, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 18);
      glow.addColorStop(0, "rgba(75,247,255,0.28)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(b.x - 18, b.y - 18, 36, 36);

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(75,247,255,0.95)";
      ctx.fill();
    }
  }
}

function drawParticles() {
  const fx = state.assets.sprites.hitFx;
  const fire = state.assets.sprites.fire;

  for (const pt of state.particles) {
    const t = 1 - clamp(pt.age / pt.life, 0, 1);

    if (fire && fire.length && pt.kind === "expl") {
      const idx = Math.min(fire.length - 1, Math.floor((pt.age / pt.life) * fire.length));
      const img = fire[idx];
      const s = 0.26 + 0.58 * t;
      const w = img.width * s;
      const h = img.height * s;
      const ang = (pt.frame % 360) * (Math.PI / 180);

      ctx.save();
      ctx.globalAlpha = 0.95 * t;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      continue;
    }

    if (fx && state.options.effects) {
      const s = (0.18 + 0.34 * t) * (0.6 + pt.r * 0.2);
      const w = fx.width * s;
      const h = fx.height * s;
      ctx.save();
      ctx.globalAlpha = 0.9 * t;
      ctx.translate(pt.x, pt.y);
      ctx.rotate((pt.vx + pt.vy) * 0.0008 + state.t * 1.6);
      ctx.drawImage(fx, -w / 2, -h / 2, w, h);
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.globalAlpha = 0.9 * t;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * (0.6 + 0.8 * t), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}


function drawCrosshair() {
  const spr = state.assets.sprites.crosshair;
  const x = state.input.pointer.x;
  const y = state.input.pointer.y;

  // Анимированное кольцо + центральная точка (читаемо на любых фонах).
  const pulse = 0.5 + 0.5 * Math.sin(state.t * 6.2);
  const r0 = 12 + pulse * 3;
  const r1 = 22 + pulse * 5;

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = "rgba(75,247,255,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (spr) {
    // Kenney cursor: рисуем чуть выше центра, чтобы не перекрывать точку.
    const scale = 1.0;
    const w = spr.width * scale;
    const h = spr.height * scale;
    ctx.globalAlpha = 0.95;
    ctx.drawImage(spr, x - w / 2, y - h / 2, w, h);
  }

  ctx.restore();
}

function render() {
  const w = view.w;
  const h = view.h;
  ctx.clearRect(0, 0, w, h);

  drawBackground();

  // Шейк — только в игре, и очень короткий.
  ctx.save();
  if (state.mode === "playing" && state.options.shake && state.shake.strength > 0.2 && state.shake.t > 0) {
    const k = state.shake.strength;
    const jx = (Math.sin(state.t * 90.3) + Math.sin(state.t * 52.1)) * 0.5;
    const jy = (Math.cos(state.t * 88.7) + Math.cos(state.t * 47.9)) * 0.5;
    ctx.translate(jx * k, jy * k);
  }

  drawParticles();
  drawBullets();
  drawEnemies();
  drawPlayer();
  drawCrosshair();
  ctx.restore();

  // Тонкая рамка (как "стекло").
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.restore();

  updateHud();
}

let rafId = 0;
let lastTs = 0;
let accumulator = 0;
let externalDrive = false;

const FIXED_DT = 1 / 60;

// В тестовом раннере Playwright клиент инжектит `window.__vt_pending`.
// В этом режиме не шагаем по реальному времени, только через `window.advanceTime(ms)`,
// чтобы прогон был воспроизводимым.
if (typeof window.__vt_pending !== "undefined" || navigator.webdriver) {
  externalDrive = true;
}

function stepFixed(seconds) {
  accumulator += seconds;
  let guard = 0;
  while (accumulator >= FIXED_DT && guard < 6000) {
    update(FIXED_DT);
    accumulator -= FIXED_DT;
    guard++;
  }
  render();
}

function loop(ts) {
  if (!lastTs) lastTs = ts;
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;

  // Если нас "ведут" через window.advanceTime (Playwright), не обновляем время здесь.
  if (!externalDrive) stepFixed(dt);
  else render();

  rafId = window.requestAnimationFrame(loop);
}

rafId = window.requestAnimationFrame(loop);

window.advanceTime = (ms) => {
  externalDrive = true;
  stepFixed(clamp(ms / 1000, 0, 0.25));
};

window.render_game_to_text = () => {
  const payload = {
    note: "Координаты: (0,0) — левый верх. X вправо, Y вниз. Единицы — пиксели канвы (CSS).",
    mode: state.mode,
    view: { w: Math.round(view.w), h: Math.round(view.h) },
    score: state.score,
    best: state.bestScore,
    wave: state.wave,
    player: {
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      r: state.player.r,
      hp: Math.round(state.player.hp),
      invuln: state.player.invuln > 0,
      aim: { x: Number(state.player.aim.x.toFixed(2)), y: Number(state.player.aim.y.toFixed(2)) },
    },
    pointer: { x: Math.round(state.input.pointer.x), y: Math.round(state.input.pointer.y) },
    enemies: state.enemies.slice(0, 12).map((e) => ({
      kind: e.kind,
      x: Math.round(e.x),
      y: Math.round(e.y),
      r: e.r,
      hp: e.hp,
    })),
    bullets: state.bullets.length,
  };
  return JSON.stringify(payload);
};

window.__neon_arena = state;

// Начальный экран.
setMode("menu");
updateHud();
