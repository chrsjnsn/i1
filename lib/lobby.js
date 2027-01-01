// The arcade room. The layout is worked out from the window's shape: wide
// windows get two rows of four machines, phones get four rows of two.
import { GAMES, getBest } from "./games.js";
import { drawMini, MINI_W, MINI_H } from "./minis.js";
import { play, isMuted, toggleMute } from "./sound.js";
import { sprite, flip, rect } from "./sprites.js";
import { text, textWidth } from "./font.js";

const $ = (id) => document.getElementById(id);
const canvas = $("room");
const g = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)");

// ---------------------------------------------------------------- sprites
const HERO_TOPS = {
  down: `...kkkkkk... ..krrrrrrk.. .krrrrrrrrk. .krrwwwwrrk. .kkkkkkkkkk. .knssssssnk. .kskssssksk. .kssssssssk. ..kssssssk.. ..kbbbbbbk.. .kbbbwwbbbk. .ksbbbbbbsk.`,
  up: `...kkkkkk... ..krrrrrrk.. .krrrrrrrrk. .krrrrrrrrk. .krrrrrrrrk. .knnnnnnnnk. .knnnnnnnnk. .kknnnnnnkk. ..kssssssk.. ..kbbbbbbk.. .kbbbbbbbbk. .ksbbbbbbsk.`,
  right: `...kkkkkk... ..krrrrrrk.. .krrrrrrrrk. .krrrrrrwwk. .kkkkkkkkkkk .knnnssssk.. .knnssskskk. .knnssssssk. ..kssssssk.. ..kbbbbbbk.. ..kbbssbbk.. ..kbbssbbk..`,
};
const LEGS = {
  front: ["..kBBBBBBk.. ..kBBkkBBk.. ..kBBkkBBk.. ..kwwkkwwk..", "..kBBBBBBk.. ..kBBkkBBk.. ..kwwkkBBk.. ...kk.kwwk..", "..kBBBBBBk.. ..kBBkkBBk.. ..kBBkkwwk.. ..kwwk.kk..."],
  side: ["..kBBBBBBk.. ..kBBBBBk... ..kBBBBBk... ..kwwwwwk...", "..kBBBBBBk.. .kBBBkBBBk.. .kBBk.kBBk.. .kwwk.kwwk..", "..kBBBBBBk.. ...kBBBk.... ...kBBBk.... ...kwwwk...."],
};
const HERO = {};
for (const dir of ["down", "up", "right"]) {
  HERO[dir] = LEGS[dir === "right" ? "side" : "front"].map((legs) => sprite(`${HERO_TOPS[dir]} ${legs}`));
}
HERO.left = HERO.right.map(flip);

const PLANT = sprite(`
  ....gg...gg....
  ..gGgg.g.ggGg..
  .gGg.gGGGg.gGg.
  .g..gGgGgGg..g.
  ...gGg.G.gGg...
  ..gGg..G..gGg..
  ..g...GG...g...
  ......GG.......
  ...kkkkkkkkk...
  ...koooooook...
  ....koooook....
  ....koooook....
  ....kkkkkkk....`);
const CAT = [
  sprite(`..............kk.k .............kook. .kkkkkkkkkkkkoook. koooooooooooookk. kowooRooRooooook. kowwoooooooookk.. .kkkkkkkkkkkkk...`),
  sprite(`............k..k. ............kkkk. .kkkkkkkkkkkoook. koooooooooooookk. kowooRooRooooook. kowwoooooooookk.. .kkkkkkkkkkkkk...`),
];

const shade = (hex, f) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).join(" ")})`;

// Machine art is baked once per game; only the little screen is live.
const CAB_W = 34;
const CAB_H = 50;
const SCREEN = { cabinet: [6, 14], table: [6, 17] };
function bakeMachine(game) {
  const c = document.createElement("canvas");
  c.width = CAB_W;
  c.height = CAB_H;
  const p = c.getContext("2d");
  const dark = shade(game.color, 0.65);
  const ink = "#14121f";
  if (game.kind === "table") {
    rect(p, ink, 0, 13, 34, 26);
    rect(p, "#8a5a3b", 1, 14, 32, 22);
    rect(p, "#5a3826", 1, 36, 32, 4);
    rect(p, ink, 0, 40, 34, 1);
    for (const x of [3, 26]) { rect(p, ink, x - 1, 40, 7, 10); rect(p, "#5a3826", x, 40, 5, 9); }
    rect(p, ink, 5, 16, MINI_W + 2, MINI_H + 2);
  } else {
    rect(p, ink, 1, 0, 32, 50);
    rect(p, game.color, 2, 1, 30, 48);
    rect(p, dark, 2, 1, 2, 48);
    rect(p, dark, 30, 1, 2, 48);
    rect(p, ink, 4, 2, 26, 9);
    rect(p, game.trim, 5, 3, 24, 7);
    // Marquee pattern: something different per machine without tiny text.
    const n = game.id.length;
    for (let i = 0; i < 6; i++) rect(p, i % 2 ? game.color : dark, 7 + i * 3 + (n % 3), 4 + ((i * n) % 3), 2, 3);
    rect(p, ink, 4, 12, 26, 20);
    rect(p, dark, 2, 33, 30, 7);
    rect(p, "#d8dfe8", 2, 33, 30, 1);
    rect(p, ink, 8, 34, 1, 3);
    rect(p, "#ff4d5e", 7, 33, 3, 2);
    rect(p, "#ffd93d", 19, 36, 2, 2);
    rect(p, "#2ad1c0", 23, 35, 2, 2);
    rect(p, ink, 12, 42, 10, 6);
    rect(p, "#5c6478", 13, 43, 3, 4);
    rect(p, "#5c6478", 18, 43, 3, 4);
    rect(p, "#ffd93d", 14, 44, 1, 2);
    rect(p, "#ffd93d", 19, 44, 1, 2);
  }
  return c;
}
const MACHINE = Object.fromEntries(GAMES.map((game) => [game.id, bakeMachine(game)]));

// ----------------------------------------------------------------- layout
const WALL = 74;
let W, H, scale, room, machines, props, floor;
let cam = { x: 0, y: 0 };
const hero = { x: 0, y: 0, dir: "down", walk: 0, path: null, goal: null };
const cat = { x: 0, y: 0, purr: 0 };
let active = null;

function layout() {
  const dpr = devicePixelRatio || 1;
  const vw = innerWidth;
  const vh = innerHeight;
  const cols = vw / vh > 0.9 ? 4 : 2;
  const rows = Math.ceil(GAMES.length / cols);
  const minW = cols * 72 + 16;
  const minH = WALL + rows * 78;
  const cardSpace = vh < 520 ? 56 : 104;
  scale = Math.max(Math.ceil(1.25 * dpr), Math.floor(Math.min((vw * dpr) / minW, ((vh - cardSpace) * dpr) / minH)));
  W = Math.ceil((vw * dpr) / scale);
  H = Math.ceil((vh * dpr) / scale);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${(W * scale) / dpr}px`;
  canvas.style.height = `${(H * scale) / dpr}px`;

  const pad = Math.ceil((cardSpace * dpr) / scale);
  room = { w: Math.max(W, minW), h: Math.max(H, minH + pad), bottom: Math.max(H, minH + pad) - pad };

  const pitchX = Math.min(88, (room.w - 16) / cols);
  const pitchY = Math.min(100, (room.bottom - WALL - 4) / rows);
  machines = GAMES.map((game, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    return {
      game, i,
      x: Math.round(room.w / 2 + (c - (cols - 1) / 2) * pitchX),
      base: Math.round(WALL + 24 + r * pitchY),
    };
  });
  const side = (room.w - cols * pitchX) / 2;
  props = [];
  if (side > 24) {
    for (const x of [16, room.w - 16]) for (const y of [WALL + 12, room.bottom - 6]) props.push({ x, base: Math.round(y) });
  }
  cat.x = Math.round(side > 44 ? side - 14 : room.w / 2);
  cat.y = Math.round(WALL + 24 + pitchY * 0.5 + (side > 44 ? 6 : 10));
  bakeFloor();
}

function bakeFloor() {
  floor = document.createElement("canvas");
  floor.width = room.w;
  floor.height = room.h;
  const f = floor.getContext("2d");
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  rect(f, "#1d2b53", 0, 0, room.w, room.h);
  // Bowling-alley carpet: squiggles, triangles and dots on a loose grid.
  const colors = ["#ff4d5e", "#ffd93d", "#2ad1c0", "#8f5bd9", "#ff8fb3"];
  for (let y = WALL + 4; y < room.h; y += 13) {
    for (let x = ((y / 13) % 2) * 7; x < room.w; x += 14) {
      const cx = Math.floor(x + rnd() * 7);
      const cy = Math.floor(y + rnd() * 7);
      f.globalAlpha = 0.55;
      f.fillStyle = colors[Math.floor(rnd() * colors.length)];
      const kind = rnd();
      if (kind < 0.3) for (let i = 0; i < 6; i++) f.fillRect(cx + i, cy + [0, 1, 1, 0, -1, -1][i], 1, 1);
      else if (kind < 0.55) for (let i = 0; i < 3; i++) f.fillRect(cx - i, cy + i, i * 2 + 1, 1);
      else if (kind < 0.8) f.fillRect(cx, cy, 2, 2);
      else for (let i = 0; i < 4; i++) f.fillRect(cx + i, cy - i, 1, 2);
    }
  }
  f.globalAlpha = 1;
  // Brick wall
  rect(f, "#5a2338", 0, 0, room.w, WALL);
  for (let y = 0; y < WALL - 6; y += 6) {
    rect(f, "#431a2b", 0, y + 5, room.w, 1);
    for (let x = (y % 12) ? 6 : 0; x < room.w; x += 12) rect(f, "#431a2b", x, y, 1, 5);
    for (let x = 0; x < room.w; x += 12) if (rnd() < 0.18) rect(f, "#6d2c44", x + ((y % 12) ? 7 : 1), y, 11, 5);
  }
  rect(f, "#14121f", 0, WALL - 6, room.w, 6);
  rect(f, "#2ad1c0", 0, WALL - 5, room.w, 2);
  f.fillStyle = "rgba(10, 8, 24, .35)";
  f.fillRect(0, WALL, room.w, 5);
  for (const m of machines) f.fillRect(m.x - 19, m.base - 10, 38, 14);
  for (const p of props) f.fillRect(p.x - 6, p.base - 2, 12, 4);
}

// --------------------------------------------------------------- movement
const solidAt = (x, y) =>
  x < 7 || x > room.w - 7 || y < WALL + 6 || y > room.h - 4 ||
  machines.some((m) => x > m.x - 22 && x < m.x + 22 && y > m.base - 16 && y < m.base + 3) ||
  props.some((p) => Math.abs(x - p.x) < 11 && y > p.base - 5 && y < p.base + 4);

const front = (m) => ({ x: m.x, y: m.base + 9 });

// Breadth-first search over a 4px grid, eight directions.
const CELL = 4;
function findPath(tx, ty) {
  const cols = Math.ceil(room.w / CELL);
  const rows = Math.ceil(room.h / CELL);
  const cell = (x, y) => Math.min(rows - 1, Math.max(0, Math.round(y / CELL))) * cols + Math.min(cols - 1, Math.max(0, Math.round(x / CELL)));
  const start = cell(hero.x, hero.y);
  const goal = cell(tx, ty);
  const from = new Int32Array(cols * rows).fill(-1);
  from[start] = start;
  const queue = [start];
  let nearest = start;
  let nearestD = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    const x = at % cols;
    const y = (at - x) / cols;
    const d = Math.hypot(x * CELL - tx, y * CELL - ty);
    if (d < nearestD) { nearestD = d; nearest = at; }
    if (at === goal) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const n = ny * cols + nx;
      if (from[n] >= 0 || solidAt(nx * CELL, ny * CELL)) continue;
      if (dx && dy && (solidAt(nx * CELL, y * CELL) || solidAt(x * CELL, ny * CELL))) continue;
      from[n] = at;
      queue.push(n);
    }
  }
  const path = [];
  for (let at = nearest; at !== start; at = from[at]) path.unshift({ x: (at % cols) * CELL, y: Math.floor(at / cols) * CELL });
  return path;
}

const keys = {};
const MOVE = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

function step() {
  let dx = 0;
  let dy = 0;
  for (const k in keys) if (keys[k]) { dx += MOVE[k][0]; dy += MOVE[k][1]; }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  let speed = 1.25;
  if (dx || dy) {
    hero.path = hero.goal = null;
    if (dx && dy) speed *= 0.75;
    if (!solidAt(hero.x + dx * speed, hero.y)) hero.x += dx * speed;
    if (!solidAt(hero.x, hero.y + dy * speed)) hero.y += dy * speed;
  } else if (hero.path) {
    let left = 2.2;
    while (left > 0 && hero.path.length) {
      const next = hero.path[0];
      const vx = next.x - hero.x;
      const vy = next.y - hero.y;
      const d = Math.hypot(vx, vy);
      if (Math.abs(vx) > 0.1) dx = Math.sign(vx);
      if (Math.abs(vy) > 0.1) dy = Math.sign(vy);
      const go = Math.min(left, d);
      if (d > 0) { hero.x += (vx / d) * go; hero.y += (vy / d) * go; }
      left -= go;
      if (go >= d) hero.path.shift();
    }
    if (!hero.path.length) {
      hero.path = null;
      if (hero.goal) { hero.dir = "up"; const m = hero.goal; hero.goal = null; enter(m); }
    }
  }
  if (dx || dy) {
    hero.dir = dx ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    hero.walk++;
    if (hero.walk % 18 === 0) play("tick");
  } else {
    hero.walk = 0;
  }

  const near = machines.filter((m) => Math.abs(hero.x - m.x) < 23 && hero.y > m.base - 2 && hero.y < m.base + 26);
  setActive(near.sort((a, b) => Math.abs(hero.x - a.x) - Math.abs(hero.x - b.x))[0] || null);
  if (cat.purr > 0) cat.purr--;
}

let shown;
function setActive(m) {
  const key = m ? m.game.id : touch.matches ? "touch" : "keys";
  if (key === shown) return;
  shown = key;
  active = m;
  if (m) {
    const best = getBest(m.game.id);
    $("card-name").textContent = m.game.name;
    $("card-tag").innerHTML = `<span class="tag">${m.game.tag} </span>${best ? `Best: ${best}` : ""}`;
    $("card-play").href = `/${m.game.id}`;
  } else {
    $("card-name").textContent = "Welcome to i1.gg";
    $("card-tag").textContent = touch.matches ? "Tap a machine to play it." : "Walk with the arrows or WASD. Space plays. Clicking works too.";
  }
  $("card-play").hidden = !m;
  $("card").classList.toggle("on", !!m);
}

// --------------------------------------------------------------- entering
let leaving = null;
function enter(m) {
  if (leaving) return;
  play("start");
  leaving = { m, t: 0 };
  try { sessionStorage.setItem("i1-last", m.game.id); } catch { /* private mode */ }
  setTimeout(() => { location.href = `/${m.game.id}`; }, calm.matches ? 0 : 420);
}
$("card-play").addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || !active) return;
  e.preventDefault();
  enter(active);
});
// Coming back with the browser's back button can restore this page mid-fade.
addEventListener("pageshow", (e) => { if (e.persisted) { leaving = null; shown = null; for (const k in keys) delete keys[k]; } });

// ------------------------------------------------------------------ input
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !$("list").hidden) return;
  if (MOVE[e.code]) { keys[e.code] = true; e.preventDefault(); return; }
  if (e.repeat || e.target.closest?.("a, button")) return;
  if ((e.code === "Space" || e.code === "Enter") && active) { e.preventDefault(); enter(active); }
  if (e.code === "KeyM") mute();
});
addEventListener("keyup", (e) => { delete keys[e.code]; });
addEventListener("blur", () => { for (const k in keys) delete keys[k]; });

canvas.addEventListener("pointerdown", (e) => {
  if (leaving || !e.isPrimary) return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W + cam.x;
  const y = ((e.clientY - r.top) / r.height) * H + cam.y;
  if (Math.abs(x - cat.x) < 12 && Math.abs(y - cat.y + 4) < 9) { cat.purr = 70; play("meow"); return; }
  const m = machines.find((q) => Math.abs(x - q.x) < 22 && y > q.base - CAB_H && y < q.base + 6);
  if (m) {
    if (m === active) return enter(m);
    const f = front(m);
    hero.goal = m;
    hero.path = findPath(f.x, f.y);
  } else {
    hero.goal = null;
    hero.path = findPath(x, y);
  }
  if (!hero.path.length) hero.path = null;
});

// ---------------------------------------------------------------- drawing
function drawSign(t) {
  const big = innerWidth >= 640;
  const s = big ? 4 : 3;
  const label = "i1.gg";
  const w = textWidth(label, s);
  const x = big ? Math.round(room.w / 2 - w / 2) : 10;
  const y = 6;
  const on = calm.matches || t % 420 > 14 || t % 6 > 2;
  text(g, label, x + 1, y + 1, "#2b0f1c", "left", s);
  text(g, label, x, y, on ? "#ffd93d" : "#8a6a2c", "left", s);
}

function drawMachine(m, t) {
  const x = m.x - CAB_W / 2;
  const y = m.base - CAB_H;
  g.drawImage(MACHINE[m.game.id], x, y);
  const [sx, sy] = SCREEN[m.game.kind || "cabinet"];
  drawMini(g, m.game.id, x + sx, y + sy, calm.matches ? 60 : t + m.i * 47);
  const top = m.game.kind === "table" ? y + 2 : y - 11;
  const w = textWidth(m.game.name) + 6;
  rect(g, m === active ? "#ffd93d" : "#14121f", m.x - Math.ceil(w / 2), top, w, 11);
  text(g, m.game.name, m.x, top + 2, m === active ? "#14121f" : "#fff1d6", "center");
}

function draw(t) {
  cam.x = Math.round(Math.max(0, Math.min(room.w - W, hero.x - W / 2)));
  cam.y = Math.round(Math.max(0, Math.min(room.h - H, hero.y - H / 2)));
  g.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  g.drawImage(floor, 0, 0);
  drawSign(t);

  const things = [
    ...machines.map((m) => [m.base, () => drawMachine(m, t)]),
    ...props.map((p) => [p.base, () => g.drawImage(PLANT, p.x - 7, p.base - 12)]),
    [cat.y - 3, () => {
      g.drawImage(CAT[Math.floor(t / 40) % 2], cat.x - 9, cat.y - 7);
      if (cat.purr) text(g, "purr", cat.x, cat.y - 17, "#fff1d6", "center");
    }],
    [hero.y, () => {
      g.fillStyle = "rgba(10, 8, 24, .4)";
      g.fillRect(Math.round(hero.x) - 5, Math.round(hero.y) - 1, 10, 3);
      const f = hero.walk ? [1, 0, 2, 0][Math.floor(hero.walk / 6) % 4] : 0;
      g.drawImage(HERO[hero.dir][f], Math.round(hero.x) - 6, Math.round(hero.y) - 15);
    }],
  ];
  things.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());

  if (leaving && !calm.matches) {
    // Close in on the machine's screen.
    leaving.t++;
    const cx = leaving.m.x;
    const cy = leaving.m.base - 26;
    const r = Math.max(0, 1 - leaving.t / 22) * Math.max(W, H);
    g.fillStyle = "#14121f";
    g.beginPath();
    g.rect(cam.x, cam.y, W, H);
    g.rect(cx + r, cy - r, -2 * r, 2 * r);
    g.fill("evenodd");
  }
}

// ------------------------------------------------------- list view, sound
const mute = () => { toggleMute(); showMute(); };
const showMute = () => { $("mute").textContent = isMuted() ? "\ue002" : "\ue001"; $("mute").setAttribute("aria-pressed", String(isMuted())); };
$("mute").addEventListener("click", (e) => { mute(); if (e.detail) e.currentTarget.blur(); });
showMute();

for (const game of GAMES) {
  const li = document.createElement("li");
  li.innerHTML = `<a href="/${game.id}" style="--c:${game.color}"><canvas width="${MINI_W}" height="${MINI_H}" aria-hidden="true"></canvas><div><strong>${game.name}</strong><span>${game.tag}</span></div></a>`;
  drawMini(li.querySelector("canvas").getContext("2d"), game.id, 0, 0, 90);
  $("games").append(li);
}

function showList(on) {
  $("list").hidden = !on;
  $("card").hidden = on;
  $("view").textContent = on ? "Walk" : "List";
  try { localStorage.setItem("i1-list", on ? "1" : "0"); } catch { /* private mode */ }
}
$("view").addEventListener("click", (e) => { showList($("list").hidden); if (e.detail) e.currentTarget.blur(); });

// ------------------------------------------------------------------- boot
function place() {
  let last = null;
  try { last = sessionStorage.getItem("i1-last"); } catch { /* private mode */ }
  const m = machines.find((q) => q.game.id === last);
  if (m) Object.assign(hero, front(m), { dir: "down" });
  else Object.assign(hero, { x: room.w / 2, y: room.bottom - 8, dir: "up" });
}

layout();
place();
let saved = null;
try { saved = localStorage.getItem("i1-list"); } catch { /* private mode */ }
if (saved === "1") showList(true);

let resizing;
addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    const at = active;
    layout();
    hero.path = hero.goal = null;
    if (at) Object.assign(hero, front(machines[at.i]));
    else Object.assign(hero, { x: room.w / 2, y: room.bottom - 8 });
  }, 60);
});

let prev = performance.now();
let debt = 0;
let ticks = 100;
function frame(now) {
  debt = Math.min(debt + now - prev, 100);
  prev = now;
  while (debt >= 1000 / 60) {
    debt -= 1000 / 60;
    ticks++;
    if (!leaving && $("list").hidden) step();
  }
  if ($("list").hidden) draw(ticks);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
