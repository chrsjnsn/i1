// Tiny looping scenes shown on each machine's screen in the lobby.
// Each draws into a 22x16 area at the origin; t is in 60ths of a second.
import { rect } from "./sprites.js";

const MINIS = {
  snake(g, t) {
    rect(g, "#1d5a36", 0, 0, 22, 16);
    const path = [];
    for (let x = 3; x < 18; x++) path.push([x, 4]);
    for (let y = 4; y < 12; y++) path.push([18, y]);
    for (let x = 18; x > 3; x--) path.push([x, 12]);
    for (let y = 12; y > 4; y--) path.push([3, y]);
    const h = Math.floor(t / 5);
    for (let i = 0; i < 9; i++) {
      const [x, y] = path[(h - i + path.length * 9) % path.length];
      rect(g, i ? "#7be36a" : "#fff1d6", x, y, 2, 2);
    }
    rect(g, "#ff4d5e", 10, 8, 2, 2);
  },
  "star-swarm"(g, t) {
    rect(g, "#0b0d24", 0, 0, 22, 16);
    for (let i = 0; i < 7; i++) rect(g, "#5c6478", (i * 7) % 22, (i * 5 + t / 6) % 16, 1, 1);
    const s = Math.round(Math.sin(t / 25) * 2);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) rect(g, r ? "#2ad1c0" : "#ff8fb3", 4 + c * 4 + s, 2 + r * 3, 2, 2);
    const x = 10 + Math.round(Math.sin(t / 40) * 6);
    rect(g, "#fff1d6", x, 13, 3, 2);
    rect(g, "#fff1d6", x + 1, 12, 1, 1);
    rect(g, "#ffd93d", x + 1, 11 - ((t / 2) % 9), 1, 2);
  },
  "cheese-chase"(g, t) {
    rect(g, "#2b1d3a", 0, 0, 22, 16);
    rect(g, "#e08a2c", 0, 3, 22, 2);
    rect(g, "#e08a2c", 0, 11, 22, 2);
    const x = ((t / 3) % 34) - 8;
    for (let i = 1; i < 22; i += 3) if (i > x + 3) rect(g, "#ffd93d", i, 8, 1, 1);
    rect(g, "#b8c0cc", x, 7, 3, 2);
    rect(g, "#ff8fb3", x - 2, 8, 2, 1);
    rect(g, "#ff4d5e", x - 9, 6, 4, 3);
    rect(g, "#ff4d5e", x - 9, 5, 1, 1);
    rect(g, "#ff4d5e", x - 6, 5, 1, 1);
  },
  "crate-stack"(g, t) {
    rect(g, "#2a3350", 0, 0, 22, 16);
    const y = Math.floor((t / 10) % 11);
    rect(g, "#ffd93d", 9, y, 3, 3);
    rect(g, "#ffd93d", 12, y, 3, 3);
    [[0, 13], [3, 13], [6, 13], [15, 13], [18, 13], [0, 10], [3, 10], [18, 10]].forEach(([a, b], i) => rect(g, ["#c9824a", "#2ad1c0", "#ff8fb3"][i % 3], a, b, 3, 3));
    g.fillStyle = "rgba(0,0,0,.25)";
    for (let i = 2; i < 22; i += 3) g.fillRect(i, 10, 1, 6);
  },
  "brick-bash"(g, t) {
    rect(g, "#1a1430", 0, 0, 22, 16);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) rect(g, ["#ff4d5e", "#ffd93d", "#3da5ff"][r], 1 + c * 4, 1 + r * 2, 3, 1);
    const tri = (v, n) => Math.abs((v % (2 * n)) - n);
    const x = tri(t / 3, 19);
    rect(g, "#fff1d6", x + 1, 7 + tri(t / 4, 6), 1, 1);
    rect(g, "#2ad1c0", Math.max(1, Math.min(15, x - 1)), 14, 6, 1);
  },
  "bug-sweeper"(g, t) {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) rect(g, (r + c) % 2 ? "#5fbf57" : "#52ad4c", c * 4 - 1, r * 4, 4, 4);
    const n = Math.floor(t / 14) % 14;
    for (let i = 0; i < n; i++) rect(g, "#c79a63", ((i * 3) % 5) * 4 - 1, (i % 4) * 4, 4, 4);
    rect(g, "#ff4d5e", 17, 5, 2, 2);
    rect(g, "#fff1d6", 17, 5, 1, 3);
  },
};

export const MINI_W = 22;
export const MINI_H = 16;

export function drawMini(g, id, x, y, t) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.rect(0, 0, MINI_W, MINI_H);
  g.clip();
  if (MINIS[id]) MINIS[id](g, t);
  else drawTable(g, id);
  g.restore();
}

function drawTable(g, id) {
  rect(g, id === "solitaire" ? "#1d7a4a" : "#7a2f4a", 0, 0, 22, 16);
  const card = (x, y, red) => { rect(g, "#fff1d6", x, y, 5, 7); rect(g, red ? "#ff4d5e" : "#14121f", x + 2, y + 2, 2, 3); };
  if (id === "solitaire") { card(2, 2, true); card(2, 5); card(9, 2); card(9, 5, true); card(9, 8); card(16, 2, true); }
  else { card(5, 2); card(11, 2, true); card(5, 9, true); card(11, 9); rect(g, "#ffd93d", 18, 11, 3, 3); }
}
