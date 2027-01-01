// Everything a game page needs besides the game: HUD, scaling, the
// title/pause/game-over panels, keyboard, on-screen controls and swipes.
//
// run({
//   id, width, height,             canvas size in game pixels
//   dpad: "4way" | "2way",         on-screen pad for touch devices
//   buttons: [["a", "Fire"]],      on-screen buttons (a = Space, b = X)
//   keepButtons: true,             show those buttons with a mouse too
//   swipe: true,                   swipes on the canvas act as directions
//   startOnMove: true,             a direction key also starts the game
//   help: { keys, touch },         one-line instructions
//   reset(), update(), draw(g),    update runs 60 times a second
//   press(name, source),           up/down/left/right/a/b went down
//   pointer({ type, x, y, dx, dy, down, touch, button }),
// })
import { GAMES, getBest, setBest } from "./games.js";
import { play, isMuted, toggleMute } from "./sound.js";

const KEYS = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "a", KeyX: "b", KeyF: "b", KeyU: "b",
};
const STEP = 1000 / 60;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const held = {};
let api;

export const arcade = {
  play,
  get score() { return api.score; },
  set score(v) { api.setScore(v); },
  over: (title, note) => api.over(title, note),
  burst: (x, y, color, n) => api.burst(x, y, color, n),
  shake: (n) => { if (!calm.matches) api.shake = n; },
};

export function run(game) {
  const info = GAMES.find((g) => g.id === game.id);
  const root = document.createElement("div");
  root.className = "game";
  root.style.setProperty("--c", info.color);
  root.style.setProperty("--trim", info.trim);
  root.innerHTML = `
    <header class="hud">
      <a class="btn" href="/" aria-label="Back to the arcade">←<span class="wide">&nbsp;Arcade</span></a>
      <h1 class="wide">${info.name}</h1>
      <p class="stat">Score <b data-score>0</b></p>
      <p class="stat">Best <b data-best>0</b></p>
      <span class="gap"></span>
      <button class="btn" type="button" data-mute></button>
      <button class="btn" type="button" data-pause aria-label="Pause">\ue000</button>
    </header>
    <div class="stage">
      <div class="screen"><canvas width="${game.width}" height="${game.height}" role="img" aria-label="${info.name} game screen"></canvas></div>
      <div class="overlay" role="status"></div>
    </div>
    <div class="pads${game.keepButtons ? " keep" : ""}">
      ${game.dpad ? `<div class="dpad ${game.dpad === "2way" ? "two" : ""}" aria-hidden="true"><i class="l">←</i><i class="r">→</i>${game.dpad === "2way" ? "" : '<i class="u">↑</i><i class="d">↓</i>'}</div>` : ""}
      ${game.buttons ? `<div class="buttons">${game.buttons.map(([k, label]) => `<button type="button" class="round" data-key="${k}">${label}</button>`).join("")}</div>` : ""}
    </div>`;
  document.body.append(root);

  const $ = (s) => root.querySelector(s);
  const canvas = $("canvas");
  const g = canvas.getContext("2d");
  const stage = $(".stage");
  const overlay = $(".overlay");
  const pauseBtn = $("[data-pause]");
  if (!game.dpad && !game.buttons) $(".pads").remove();

  let state = "title";
  let best = getBest(game.id);
  let bestBefore = 0;
  let lockedUntil = 0;
  let particles = [];

  api = {
    score: 0,
    shake: 0,
    setScore(v) {
      this.score = v;
      $("[data-score]").textContent = v;
      if (v > best) {
        best = v;
        setBest(game.id, best);
      }
      $("[data-best]").textContent = best;
    },
    over(title = "Game over", note = "") {
      if (state !== "play") return;
      setState("over");
      // Ignore input for a moment so mashing fire doesn't skip the result.
      lockedUntil = performance.now() + 700;
      panel(title, `${note ? `<p>${note}</p>` : ""}<p>Score <b>${this.score}</b>${bestBefore && this.score > bestBefore ? " - new best!" : ""}</p>`, "Play again", begin);
    },
    burst(x, y, color, n = 8) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 0.4 + Math.random() * 1.4;
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 14 + Math.random() * 16, color });
      }
    },
  };

  function setState(next) {
    state = next;
    root.dataset.state = next;
    pauseBtn.disabled = next !== "play";
    overlay.hidden = next === "play";
    for (const k in held) held[k] = false;
  }

  function panel(title, body, action, onAction) {
    overlay.innerHTML = `<div class="panel"><h2>${title}</h2>${body}<button type="button" class="btn big">${action}</button></div>`;
    const btn = overlay.querySelector(".big");
    btn.addEventListener("click", () => { if (performance.now() >= lockedUntil) onAction(); });
    return overlay.firstChild;
  }

  function begin() {
    bestBefore = best;
    particles = [];
    api.setScore(0);
    game.reset();
    setState("play");
    play("start");
  }

  function resume() { setState("play"); }

  function pause() {
    if (state !== "play") return;
    // The finger may lift while paused, so end any drag now.
    game.pointer?.({ type: "cancel", x: -1, y: -1, dx: 0, dy: 0, down: false, touch: true, button: 0 });
    setState("pause");
    const box = panel("Paused", "", "Resume", resume);
    const again = document.createElement("button");
    again.type = "button";
    again.className = "btn";
    again.textContent = "Start over";
    again.addEventListener("click", begin);
    box.append(again);
  }

  function press(name, source) {
    if (performance.now() < lockedUntil) return;
    if (state === "play") {
      held[name] = true;
      game.press?.(name, source);
    } else if (name === "a") {
      if (state === "pause") resume(); else begin();
    } else if (game.startOnMove && state === "title" && name !== "b") {
      begin();
      held[name] = true;
      game.press?.(name, source);
    }
  }
  const release = (name) => { held[name] = false; };

  // --- keyboard ---
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = e.target.closest?.("a, button");
    if (onControl && (e.code === "Space" || e.code === "Enter")) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (e.repeat) return;
      if (state === "pause") resume(); else pause();
    } else if (e.code === "KeyM") {
      if (!e.repeat) mute();
    } else if (e.code === "Enter" && state !== "play") {
      if (!e.repeat) press("a", "key");
    } else if (KEYS[e.code]) {
      e.preventDefault();
      if (!e.repeat) press(KEYS[e.code], "key");
    }
  });
  addEventListener("keyup", (e) => { if (KEYS[e.code]) release(KEYS[e.code]); });

  // A clicked button keeps focus, and then Space would click it again.
  root.addEventListener("click", (e) => {
    if (e.detail) e.target.closest("button")?.blur();
  });

  const muteBtn = $("[data-mute]");
  const showMute = () => {
    muteBtn.textContent = isMuted() ? "\ue002" : "\ue001";
    muteBtn.setAttribute("aria-pressed", String(isMuted()));
    muteBtn.setAttribute("aria-label", "Mute sound");
  };
  function mute() { toggleMute(); showMute(); }
  muteBtn.addEventListener("click", mute);
  showMute();
  pauseBtn.addEventListener("click", pause);
  // Puzzles and card games can wait; only the action games need rescuing.
  addEventListener("blur", () => { if (game.dpad) pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  // --- on-screen pad: one surface, so a thumb can slide between directions ---
  const pad = $(".dpad");
  if (pad) {
    let current = null;
    const aim = (name) => {
      if (name === current) return;
      if (current) release(current);
      current = name;
      pad.dataset.dir = name || "";
      if (name) press(name, "touch");
    };
    const track = (e) => {
      const r = pad.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      if (game.dpad === "2way") return aim(x < 0 ? "left" : "right");
      if (Math.hypot(x, y) < r.width * 0.1) return;
      aim(Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "up" : "down"));
    };
    pad.addEventListener("pointerdown", (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); track(e); });
    pad.addEventListener("pointermove", (e) => { if (pad.hasPointerCapture(e.pointerId)) track(e); });
    for (const t of ["pointerup", "pointercancel"]) pad.addEventListener(t, () => aim(null));
  }
  root.querySelectorAll("[data-key]").forEach((btn) => {
    const name = btn.dataset.key;
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); press(name, "touch"); });
    for (const t of ["pointerup", "pointercancel"]) btn.addEventListener(t, () => release(name));
    btn.addEventListener("click", (e) => { if (!e.detail) press(name, "touch"), release(name); });
  });

  // --- pointer on the game screen ---
  let last = null;
  let swipeFrom = null;
  const send = (type, e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * game.width;
    const y = ((e.clientY - r.top) / r.height) * game.height;
    if (state === "play") {
      game.pointer?.({
        type, x, y, dx: last ? x - last.x : 0, dy: last ? y - last.y : 0,
        down: type === "down" || canvas.hasPointerCapture(e.pointerId), touch: e.pointerType !== "mouse", button: e.button,
      });
    }
    last = { x, y };
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return;
    last = null;
    canvas.setPointerCapture(e.pointerId);
    swipeFrom = { x: e.clientX, y: e.clientY };
    send("down", e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!e.isPrimary) return;
    send("move", e);
    if (!game.swipe || !swipeFrom) return;
    const dx = e.clientX - swipeFrom.x;
    const dy = e.clientY - swipeFrom.y;
    if (Math.hypot(dx, dy) < 22) return;
    const name = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    press(name, "touch");
    release(name);
    swipeFrom = { x: e.clientX, y: e.clientY };
  });
  for (const t of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(t, (e) => {
      if (!e.isPrimary) return;
      send(t === "pointerup" ? "up" : "cancel", e);
      swipeFrom = null;
      last = null;
    });
  }
  root.addEventListener("contextmenu", (e) => e.preventDefault());

  // --- scale by whole device pixels so every game pixel is the same size,
  // unless that would leave a lot of the screen unused ---
  function fit() {
    const dpr = devicePixelRatio || 1;
    const border = 12;
    const most = Math.min(
      ((stage.clientWidth - border) * dpr) / game.width,
      ((stage.clientHeight - border) * dpr) / game.height,
    );
    const whole = Math.floor(most);
    const s = Math.max(0.5, whole / most > 0.93 ? whole : most);
    canvas.style.width = `${(game.width * s) / dpr}px`;
    canvas.style.height = `${(game.height * s) / dpr}px`;
  }
  new ResizeObserver(fit).observe(stage);
  fit();

  // --- loop ---
  function step() {
    game.update?.();
    for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life--; }
    particles = particles.filter((p) => p.life > 0);
    if (api.shake > 0) api.shake--;
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (api.shake > 0) g.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 4 - 2));
    game.draw(g);
    for (const p of particles) { g.fillStyle = p.color; g.fillRect(p.x | 0, p.y | 0, 2, 2); }
  }
  let prev = 0;
  let debt = 0;
  function frame(now) {
    debt = Math.min(debt + now - prev, STEP * 5);
    prev = now;
    while (debt >= STEP) {
      debt -= STEP;
      if (state === "play") step();
    }
    draw();
    requestAnimationFrame(frame);
  }

  api.setScore(0);
  game.reset();
  setState("title");
  panel(info.name, `<p>${info.tag}</p><p class="help keys">${game.help.keys}</p><p class="help touch">${game.help.touch}</p>`, "Play", begin);
  requestAnimationFrame((t) => { prev = t; frame(t); });

  // Handy in the console: arcade.game, arcade.step(60)
  window.arcade = { game, held, press, release, step: (n = 1) => { while (n-- > 0 && state === "play") step(); draw(); }, get state() { return state; }, get score() { return api.score; } };
}
