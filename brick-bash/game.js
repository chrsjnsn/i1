import { run, arcade, held } from "/lib/shell.js";
import { rect } from "/lib/sprites.js";
import { text } from "/lib/font.js";

const W = 200;
const H = 240;
const COLS = 10;
const BW = 19;
const BH = 9;
const LEFT = 5;
const TOP = 26;
const PADDLE_Y = H - 20;
const COLORS = ["#ff4d5e", "#ff9f43", "#ffd93d", "#3ecf6e", "#3da5ff", "#8f5bd9", "#ff8fb3"];
// Each level is a rule: 0 = gap, 1 = brick, 2 = takes two hits.
const LEVELS = [
  () => 1,
  (c, r) => ((c + r) % 2 ? 1 : r < 2 ? 2 : 0),
  (c, r) => (Math.abs(c - 4.5) + Math.abs(r - 3) < 5 ? (r === 3 ? 2 : 1) : 0),
  (c, r) => (c % 3 === 1 ? 0 : r === 6 ? 2 : 1),
  (c, r) => (r % 2 ? (c % 2 ? 2 : 1) : (c > 1 && c < 8 ? 1 : 0)),
];
const DROPS = { wide: ["W", "#3ecf6e"], multi: ["3", "#3da5ff"], life: ["+", "#ff4d5e"], slow: ["S", "#8f5bd9"] };

let paddle, balls, bricks, drops, level, lives, wide, stuck, mouse;

function speed() { return Math.min(3.4, 2 + level * 0.12); }

function serve() {
  stuck = true;
  balls = [{ x: paddle.x, y: PADDLE_Y - 4, vx: 0, vy: 0 }];
}

function newLevel() {
  level++;
  const rule = LEVELS[(level - 1) % LEVELS.length];
  bricks = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < COLS; c++) {
    const hp = rule(c, r);
    if (hp) bricks.push({ x: LEFT + c * BW, y: TOP + r * BH, hp, r });
  }
  drops = [];
  wide = 0;
  serve();
}

function launch() {
  if (!stuck) return;
  stuck = false;
  const a = (Math.random() - 0.5) * 0.8;
  balls[0].vx = Math.sin(a) * speed();
  balls[0].vy = -Math.cos(a) * speed();
  arcade.play("tick");
}

const half = () => (wide > 0 ? 24 : 16);

function moveBall(b) {
  // Small steps, so a fast ball can't skip through a brick.
  for (let i = 0; i < 4; i++) {
    b.x += b.vx / 4;
    if (hitBrick(b)) { b.x -= b.vx / 4; b.vx *= -1; }
    b.y += b.vy / 4;
    if (hitBrick(b)) { b.y -= b.vy / 4; b.vy *= -1; }
    if (b.x < 5) { b.x = 5; b.vx = Math.abs(b.vx); arcade.play("tick"); }
    if (b.x > W - 5) { b.x = W - 5; b.vx = -Math.abs(b.vx); arcade.play("tick"); }
    if (b.y < 17) { b.y = 17; b.vy = Math.abs(b.vy); arcade.play("tick"); }
    if (b.vy > 0 && b.y > PADDLE_Y - 3 && b.y < PADDLE_Y + 4 && Math.abs(b.x - paddle.x) < half() + 2) {
      // Where it lands on the paddle sets the angle.
      const a = ((b.x - paddle.x) / half()) * 1.05;
      const v = Math.hypot(b.vx, b.vy);
      b.vx = Math.sin(a) * v;
      b.vy = -Math.cos(a) * v;
      b.y = PADDLE_Y - 3;
      arcade.play("move");
    }
  }
}

function hitBrick(b) {
  const q = bricks.find((k) => b.x > k.x - 2 && b.x < k.x + BW + 1 && b.y > k.y - 2 && b.y < k.y + BH + 1);
  if (!q) return false;
  if (--q.hp > 0) { arcade.play("hit"); return true; }
  bricks.splice(bricks.indexOf(q), 1);
  arcade.score += 10;
  arcade.play("eat");
  arcade.burst(q.x + BW / 2, q.y + BH / 2, COLORS[q.r], 6);
  if (Math.random() < 0.13) {
    const kinds = ["wide", "wide", "multi", "multi", "slow", "life"];
    drops.push({ x: q.x + BW / 2, y: q.y, kind: kinds[Math.floor(Math.random() * kinds.length)] });
  }
  return true;
}

function collect(kind) {
  arcade.play("power");
  if (kind === "wide") wide = 900;
  if (kind === "life") lives = Math.min(5, lives + 1);
  if (kind === "slow") for (const b of balls) { b.vx *= 0.7; b.vy *= 0.7; }
  if (kind === "multi" && !stuck) {
    balls = balls.slice(0, 3).flatMap((b) => [-0.4, 0, 0.4].map((a) => ({
      x: b.x, y: b.y, vx: b.vx * Math.cos(a) - b.vy * Math.sin(a), vy: b.vx * Math.sin(a) + b.vy * Math.cos(a),
    })));
  }
}

run({
  id: "brick-bash",
  width: W,
  height: H,
  dpad: "2way",
  buttons: [["a", "Launch"]],
  help: { keys: "Mouse or arrows to move, click or Space to launch", touch: "Drag to move, tap to launch" },

  reset() {
    paddle = { x: 100 };
    level = 0;
    lives = 2;
    mouse = false;
    newLevel();
  },

  press(name) { if (name === "a") launch(); },

  pointer(e) {
    if (e.touch) { if (e.down) paddle.x += e.dx * 1.2; } else paddle.x = e.x;
    if (e.type === "down") mouse = { moved: 0 };
    if (e.type === "move" && mouse) mouse.moved += Math.abs(e.dx);
    if (e.type === "up") { if (mouse && mouse.moved < 6) launch(); mouse = false; }
  },

  update() {
    if (wide > 0) wide--;
    paddle.x += ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * 3.4;
    paddle.x = Math.max(half() + 3, Math.min(W - half() - 3, paddle.x));
    if (stuck) { balls[0].x = paddle.x; balls[0].y = PADDLE_Y - 4; }
    else for (const b of balls) {
      // Recover from "slow", and never let a ball get stuck going sideways.
      const v = Math.hypot(b.vx, b.vy);
      const k = v < speed() ? 1.0008 : 1;
      b.vx *= k;
      b.vy *= k;
      if (Math.abs(b.vy) < 0.35) b.vy = b.vy < 0 ? -0.35 : 0.35;
      moveBall(b);
    }
    balls = balls.filter((b) => b.y < H + 6);

    for (const d of drops) {
      d.y += 0.9;
      if (Math.abs(d.y - PADDLE_Y) < 7 && Math.abs(d.x - paddle.x) < half() + 5) { d.y = H + 99; collect(d.kind); }
    }
    drops = drops.filter((d) => d.y < H + 8);

    if (!bricks.length) { arcade.play("win"); arcade.score += 100; newLevel(); return; }
    if (!balls.length) {
      lives--;
      arcade.shake(10);
      if (lives < 0) { lives = 0; arcade.play("lose"); arcade.over("Game over", `You reached level ${level}.`); serve(); }
      else { arcade.play("hit"); wide = 0; serve(); }
    }
  },

  draw(g) {
    rect(g, "#1a1430", 0, 0, W, H);
    for (let y = 16; y < H; y += 16) for (let x = (y % 32) / 2; x < W; x += 16) rect(g, "#251d42", x, y, 2, 2);
    rect(g, "#5c6478", 0, 12, W, 3);
    rect(g, "#5c6478", 0, 12, 3, H);
    rect(g, "#5c6478", W - 3, 12, 3, H);
    for (let i = 0; i < lives; i++) rect(g, "#fff1d6", 5 + i * 8, 4, 4, 4);
    text(g, `Level ${level}`, W - 4, 2, "#a79fd0", "right");
    for (const b of bricks) {
      rect(g, COLORS[b.r], b.x, b.y, BW - 1, BH - 1);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.fillRect(b.x, b.y, BW - 1, 1);
      g.fillStyle = "rgba(0,0,0,.3)";
      g.fillRect(b.x, b.y + BH - 2, BW - 1, 1);
      if (b.hp > 1) { rect(g, "#fff1d6", b.x + 2, b.y + 3, BW - 5, 2); }
    }
    for (const d of drops) {
      const [ch, color] = DROPS[d.kind];
      rect(g, "#fff1d6", d.x - 6, d.y - 5, 12, 11);
      rect(g, color, d.x - 5, d.y - 4, 10, 9);
      text(g, ch, d.x + 1, d.y - 3, "#14121f", "center");
    }
    const w = half();
    rect(g, "#2ad1c0", paddle.x - w, PADDLE_Y, w * 2, 5);
    rect(g, "#fff1d6", paddle.x - w, PADDLE_Y, w * 2, 1);
    rect(g, "#ff4d5e", paddle.x - w, PADDLE_Y, 4, 5);
    rect(g, "#ff4d5e", paddle.x + w - 4, PADDLE_Y, 4, 5);
    for (const b of balls) { rect(g, "#fff1d6", b.x - 1, b.y - 2, 3, 5); rect(g, "#fff1d6", b.x - 2, b.y - 1, 5, 3); }
    if (stuck) text(g, "Launch when ready", 100, 150, "#ffd93d", "center");
  },
});
