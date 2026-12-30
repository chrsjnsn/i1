import { run, arcade, held } from "/lib/shell.js";
import { rect } from "/lib/sprites.js";
import { text } from "/lib/font.js";

const COLS = 11;
const ROWS = 18;
const S = 12;
const X0 = 4;
const Y0 = 6;
const SIDE = X0 + COLS * S + 6;
const W = SIDE + 46;
const H = Y0 + ROWS * S + 10;

// Our own set of loads: short ones, tall ones and a five-crate cradle.
const LOADS = [
  { w: 3, m: ["11"] },
  { w: 4, m: ["111"] },
  { w: 5, m: ["11", "1."] },
  { w: 4, m: ["11", "11"] },
  { w: 4, m: [".1.", "111"] },
  { w: 3, m: ["1..", "111"] },
  { w: 3, m: ["..1", "111"] },
  { w: 3, m: ["1111"] },
  { w: 2, m: ["1.1", "111"] },
];
// Crates come in finishes picked at random, not one color per shape.
const FINISH = [
  ["#c9824a", "#e8aa6e", "#8a5230"], ["#2aa79b", "#5fd6c4", "#1a6a68"], ["#d9607c", "#ff9db0", "#94384f"],
  ["#d9a93a", "#ffe08a", "#96701e"], ["#6f7fd1", "#a5b3f5", "#44509a"],
];
const BOMB = 9;

let board, load, next, fallIn, hold, rows, shipping, sinceBomb, lockIn, flash;

function make() {
  // Every so often the crane brings dynamite.
  if (sinceBomb++ > 11 && Math.random() < 0.35) { sinceBomb = 0; return { m: [[BOMB]], bomb: true }; }
  let roll = Math.random() * LOADS.reduce((n, l) => n + l.w, 0);
  const shape = LOADS.find((l) => (roll -= l.w) < 0) || LOADS[0];
  const finish = 1 + Math.floor(Math.random() * FINISH.length);
  return { m: shape.m.map((r) => [...r].map((c) => (c === "1" ? finish : 0))) };
}

function spawn() {
  load = next;
  next = make();
  load.x = Math.floor((COLS - load.m[0].length) / 2);
  load.y = 0;
  fallIn = pace();
  lockIn = 0;
  if (hits(load.m, load.x, load.y)) {
    arcade.play("lose");
    arcade.shake(14);
    arcade.over("Warehouse full", `You shipped ${rows} row${rows === 1 ? "" : "s"}.`);
  }
}

const level = () => 1 + Math.floor(rows / 8);
const pace = () => Math.max(5, 46 - level() * 5);

function hits(m, x, y) {
  return m.some((r, j) => r.some((c, i) => c && (x + i < 0 || x + i >= COLS || y + j >= ROWS || (y + j >= 0 && board[y + j][x + i]))));
}

function shift(dx) {
  if (hits(load.m, load.x + dx, load.y)) return;
  load.x += dx;
  lockIn = 0;
  arcade.play("move");
}

function turn() {
  const m = load.m[0].map((_, i) => load.m.map((r) => r[i]).reverse());
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) {
    if (hits(m, load.x + dx, load.y + dy)) continue;
    load.m = m;
    load.x += dx;
    load.y += dy;
    lockIn = 0;
    arcade.play("tick");
    return;
  }
}

function slam() {
  let n = 0;
  while (!hits(load.m, load.x, load.y + 1)) { load.y++; n++; }
  arcade.score += n;
  arcade.shake(4);
  settle();
}

function settle() {
  arcade.play("drop");
  if (load.bomb) {
    for (let y = load.y - 1; y <= load.y + 1; y++) for (let x = load.x - 1; x <= load.x + 1; x++) {
      if (!board[y]?.[x]) continue;
      board[y][x] = 0;
      arcade.score += 5;
      arcade.burst(X0 + x * S + 6, Y0 + y * S + 6, "#ff9f43", 5);
    }
    arcade.burst(X0 + load.x * S + 6, Y0 + load.y * S + 6, "#fff1d6", 16);
    arcade.play("boom");
    arcade.shake(12);
    flash = 4;
  } else {
    load.m.forEach((r, j) => r.forEach((c, i) => { if (c && load.y + j >= 0) board[load.y + j][load.x + i] = c; }));
  }
  const full = board.flatMap((r, y) => (r.every(Boolean) ? [y] : []));
  if (full.length) {
    shipping = { full, t: 0 };
    arcade.score += [0, 100, 250, 450, 700][full.length] * level();
    rows += full.length;
    arcade.play("clear");
    load = null;
  } else spawn();
}

function crate(g, x, y, c) {
  if (c === BOMB) {
    rect(g, "#ff4d5e", x + 1, y + 3, S - 2, S - 4);
    rect(g, "#a8283f", x + 1, y + 6, S - 2, 2);
    rect(g, "#fff1d6", x + 6, y, 1, 3);
    rect(g, "#ffd93d", x + 7, y, 2, 1);
    return;
  }
  const [face, light, dark] = FINISH[c - 1];
  rect(g, dark, x, y, S, S);
  rect(g, light, x, y, S - 1, S - 1);
  rect(g, face, x + 1, y + 1, S - 2, S - 2);
  // Planks and nails
  rect(g, dark, x + 2, y + 4, S - 4, 1);
  rect(g, dark, x + 2, y + 7, S - 4, 1);
  rect(g, light, x + 2, y + 2, 1, 1);
  rect(g, light, x + S - 3, y + 2, 1, 1);
}

run({
  id: "crate-stack",
  width: W,
  height: H,
  dpad: "4way",
  buttons: [["b", "Turn"], ["a", "Drop"]],
  help: { keys: "Arrows to move, up or X to turn, Space to drop", touch: "Pad to move, up or Turn to spin, Drop to slam" },

  reset() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    rows = 0;
    sinceBomb = 0;
    shipping = null;
    flash = 0;
    hold = 0;
    next = make();
    spawn();
  },

  press(name) {
    if (!load) return;
    if (name === "left") { shift(-1); hold = 0; }
    if (name === "right") { shift(1); hold = 0; }
    if (name === "up" || name === "b") turn();
    if (name === "a") slam();
  },

  update() {
    if (flash) flash--;
    if (shipping) {
      if (++shipping.t < 26) return;
      for (const y of shipping.full) { board.splice(y, 1); board.unshift(Array(COLS).fill(0)); }
      shipping = null;
      spawn();
      return;
    }
    const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    if (dx) { if (++hold > 11 && hold % 3 === 0) shift(dx); } else hold = 0;
    if (hits(load.m, load.x, load.y + 1)) {
      // Resting: a short grace period to slide it into place.
      if (++lockIn > (held.down ? 6 : 26)) settle();
      return;
    }
    fallIn -= held.down ? 14 : 1;
    if (fallIn <= 0) { load.y++; fallIn = pace(); lockIn = 0; }
  },

  draw(g) {
    rect(g, flash ? "#fff1d6" : "#3a2a24", 0, 0, W, H);
    for (let y = 0; y < H; y += 8) rect(g, "#33241f", 0, y, W, 1);
    rect(g, "#1f2740", X0, Y0, COLS * S, ROWS * S);
    // Light up the columns the load is over, to help line it up.
    if (load) for (let i = 0; i < load.m[0].length; i++) rect(g, "#2a3558", X0 + (load.x + i) * S, Y0, S, ROWS * S);
    for (let x = 1; x < COLS; x++) for (let y = 1; y < ROWS; y++) rect(g, "#38446b", X0 + x * S, Y0 + y * S, 1, 1);
    rect(g, "#ffd93d", X0, Y0 + ROWS * S, COLS * S, 4);
    for (let x = 0; x < COLS * S; x += 12) rect(g, "#14121f", X0 + x, Y0 + ROWS * S, 6, 4);

    g.save();
    g.beginPath();
    g.rect(X0, Y0, COLS * S, ROWS * S);
    g.clip();
    board.forEach((r, y) => {
      const off = shipping?.full.includes(y) ? (shipping.t * shipping.t) / 4 : 0;
      r.forEach((c, x) => { if (c) crate(g, X0 + x * S + off, Y0 + y * S, c); });
    });
    if (load) load.m.forEach((r, j) => r.forEach((c, i) => { if (c) crate(g, X0 + (load.x + i) * S, Y0 + (load.y + j) * S, c); }));
    g.restore();

    text(g, "Next", SIDE, Y0 + 2, "#ffd9a0");
    const w = next.m[0].length;
    rect(g, "#1f2740", SIDE, Y0 + 12, 42, 34);
    const s = w > 3 ? 10 : S;
    g.save();
    g.translate(SIDE + 21 - (w * s) / 2, Y0 + 29 - (next.m.length * s) / 2);
    g.scale(s / S, s / S);
    next.m.forEach((r, j) => r.forEach((c, i) => { if (c) crate(g, i * S, j * S, c); }));
    g.restore();
    text(g, "Shipped", SIDE, Y0 + 60, "#ffd9a0");
    text(g, rows, SIDE, Y0 + 70, "#fff1d6", "left", 2);
    text(g, "Level", SIDE, Y0 + 96, "#ffd9a0");
    text(g, level(), SIDE, Y0 + 106, "#fff1d6", "left", 2);
  },
});
