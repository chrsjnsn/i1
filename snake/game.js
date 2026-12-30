import { run, arcade } from "/lib/shell.js";
import { rect, sprite } from "/lib/sprites.js";

const N = 20;             // cells per side
const S = 10;             // pixels per cell
const APPLE = sprite("....n..... ...n.gg... .rrrnrrr.. rrwrrrrrr. rwrrrrrrr. rrrrrrrrr. rrrrrrrrR. .rrrrrrR.. ..rRRRR... ..........");
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

let snake, dir, turns, apple, wait, moved;

function placeApple() {
  const free = [];
  for (let i = 0; i < N * N; i++) {
    const x = i % N;
    const y = (i - x) / N;
    if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
  }
  apple = free[Math.floor(Math.random() * free.length)];
}

function layOut() {
  snake = [0, 1, 2].map((i) => ({ x: 10 - dir[0] * i, y: 10 - dir[1] * i }));
}

run({
  id: "snake",
  width: N * S,
  height: N * S,
  dpad: "4way",
  swipe: true,
  startOnMove: true,
  help: { keys: "Arrows or WASD to turn", touch: "Swipe, or use the pad" },

  reset() {
    dir = DIRS.right;
    turns = [];
    wait = 0;
    moved = false;
    layOut();
    placeApple();
  },

  // Turns are queued so two quick taps both count.
  press(name) {
    const next = DIRS[name];
    if (!next) return;
    if (!moved) {
      // Nothing has moved yet, so any direction is a fair first move.
      dir = next;
      layOut();
      while (snake.some((s) => s.x === apple.x && s.y === apple.y)) placeApple();
      return;
    }
    const from = turns.at(-1) || dir;
    if (turns.length < 3 && from[0] !== next[0] && from[1] !== next[1]) turns.push(next);
  },

  update() {
    if (++wait < Math.max(4, 9 - Math.floor(snake.length / 9))) return;
    wait = 0;
    moved = true;
    dir = turns.shift() || dir;
    const head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
    const eats = head.x === apple.x && head.y === apple.y;
    // The tail moves out of the way this turn, unless the snake is growing.
    const body = eats ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || body.some((s) => s.x === head.x && s.y === head.y)) {
      arcade.play("lose");
      arcade.shake(12);
      arcade.burst(snake[0].x * S + 5, snake[0].y * S + 5, "#7be36a", 16);
      arcade.over("Ouch!");
      return;
    }
    snake.unshift(head);
    if (!eats) { snake.pop(); return; }
    arcade.score += 10;
    arcade.play("eat");
    arcade.burst(apple.x * S + 5, apple.y * S + 5, "#ff4d5e", 8);
    if (snake.length === N * N) { arcade.play("win"); arcade.over("Garden full!", "There is nowhere left to slither."); return; }
    placeApple();
  },

  draw(g) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rect(g, (x + y) % 2 ? "#28563a" : "#2d6041", x * S, y * S, S, S);
    g.drawImage(APPLE, apple.x * S, apple.y * S);
    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const x = s.x * S;
      const y = s.y * S;
      const color = i === 0 ? "#a6f07a" : i % 2 ? "#6fd45c" : "#7be36a";
      rect(g, color, x + 1, y + 1, S - 2, S - 2);
      const ahead = snake[i - 1];
      if (ahead) rect(g, color, x + 1 + (ahead.x - s.x) * 2, y + 1 + (ahead.y - s.y) * 2, S - 2, S - 2);
    }
    const hx = snake[0].x * S + 4 + dir[0] * 2;
    const hy = snake[0].y * S + 4 + dir[1] * 2;
    for (const side of [-3, 2]) rect(g, "#14121f", hx + (dir[1] ? side : 0), hy + (dir[0] ? side : 0), 2, 2);
  },
});
