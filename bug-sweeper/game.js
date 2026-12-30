import { run, arcade } from "/lib/shell.js";
import { rect, sprite, blit } from "/lib/sprites.js";
import { text } from "/lib/font.js";

const C = 10;
const R = 13;
const S = 17;
const TOP = 14;
const W = C * S;
const H = R * S + TOP;
const BUG = sprite("..k.....k.. ...k...k... ...kkkkk... k.krrkrrk.k .krrrkrrrk. ..rkrkrkr.. kkrrrkrrrkk ..rrkkkrr.. .krrrkrrrk. k..rrkrr..k ....kkk....");
const FLAG = sprite("..nrr.... ..nrrrr.. ..nrrrrrr ..nrrrr.. ..nrr.... ..n...... ..n...... ..n...... .nnn.....");
const INK = ["", "#1f62c4", "#1d7a4a", "#c42f45", "#6b3fae", "#8a4620", "#12706c", "#14121f", "#5c6478"];

let tiles, bugs, round, dug, planted, flagMode, cursor, press, ended, time;

const near = (i) => {
  const x = i % C;
  const y = (i - x) / C;
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && x + dx >= 0 && x + dx < C && y + dy >= 0 && y + dy < R) out.push((y + dy) * C + x + dx);
  }
  return out;
};

function newRound() {
  round++;
  bugs = Math.min(34, 13 + round * 3);
  tiles = Array.from({ length: C * R }, () => ({ bug: false, open: false, flag: false, n: 0 }));
  dug = 0;
  planted = false;
  ended = 0;
}

// Bugs go in after the first dig, so the first dig always opens some space.
function plant(first) {
  planted = true;
  const safe = new Set([first, ...near(first)]);
  const spots = tiles.map((_, i) => i).filter((i) => !safe.has(i));
  for (let n = 0; n < bugs; n++) tiles[spots.splice(Math.floor(Math.random() * spots.length), 1)[0]].bug = true;
  tiles.forEach((t, i) => { t.n = near(i).filter((j) => tiles[j].bug).length; });
}

function dig(i) {
  if (ended) return;
  const t = tiles[i];
  if (t.flag) return;
  if (!planted) plant(i);
  if (t.open) {
    // Digging a satisfied number clears the rest of its neighbors.
    const around = near(i);
    if (t.n && around.filter((j) => tiles[j].flag).length === t.n) {
      for (const j of around) if (!tiles[j].open && !tiles[j].flag && !ended) dig(j);
    }
    return;
  }
  if (t.bug) {
    ended = 80;
    t.hit = true;
    for (const q of tiles) if (q.bug) q.open = true;
    arcade.play("boom");
    arcade.shake(12);
    arcade.burst((i % C) * S + 8, Math.floor(i / C) * S + 8 + TOP, "#ff4d5e", 20);
    return;
  }
  const queue = [i];
  t.open = true;
  while (queue.length) {
    const k = queue.pop();
    dug++;
    arcade.score += round;
    if (tiles[k].n) continue;
    for (const j of near(k)) if (!tiles[j].open && !tiles[j].flag) { tiles[j].open = true; queue.push(j); }
  }
  arcade.play("eat");
  if (dug === C * R - bugs) {
    ended = -90;
    arcade.score += 50 * round;
    arcade.play("win");
    for (const q of tiles) if (q.bug) q.flag = true;
  }
}

function flag(i) {
  if (ended || tiles[i].open) return;
  tiles[i].flag = !tiles[i].flag;
  arcade.play("tick");
}

run({
  id: "bug-sweeper",
  width: W,
  height: H,
  buttons: [["b", "Flag mode"]],
  help: { keys: "Click to dig, right-click to flag. Numbers count nearby bugs.", touch: "Tap to dig, hold to flag. Numbers count nearby bugs." },

  reset() {
    round = 0;
    time = 0;
    flagMode = false;
    cursor = null;
    press = null;
    newRound();
  },

  press(name, source) {
    if (name === "b" && (source === "touch" || cursor === null)) {
      flagMode = !flagMode;
      arcade.play("tick");
      return;
    }
    if (source !== "key") return;
    if (cursor === null) { cursor = Math.floor(R / 2) * C + Math.floor(C / 2); return; }
    const x = cursor % C;
    const y = (cursor - x) / C;
    if (name === "left" && x > 0) cursor--;
    if (name === "right" && x < C - 1) cursor++;
    if (name === "up" && y > 0) cursor -= C;
    if (name === "down" && y < R - 1) cursor += C;
    if (name === "a") { if (flagMode) flag(cursor); else dig(cursor); }
    if (name === "b") flag(cursor);
  },

  pointer(e) {
    const x = Math.floor(e.x / S);
    const y = Math.floor((e.y - TOP) / S);
    const i = x >= 0 && x < C && y >= 0 && y < R ? y * C + x : -1;
    if (e.type === "down" && i >= 0) {
      cursor = null;
      if (e.button === 2) flag(i);
      else press = { i, t: 0 };
    }
    if (e.type === "move" && press && press.i !== i) press = null;
    if (e.type === "cancel") press = null;
    if (e.type === "up" && press) {
      const k = press.i;
      press = null;
      if (flagMode && !tiles[k].open) flag(k); else dig(k);
    }
  },

  update() {
    time++;
    if (press && ++press.t === 22 && !tiles[press.i].open) { flag(press.i); press = null; }
    if (ended > 0 && --ended === 0) { arcade.over("Bitten!", `You cleared ${round - 1} garden${round === 2 ? "" : "s"}.`); }
    if (ended < 0 && ++ended === 0) newRound();
  },

  draw(g) {
    rect(g, "#14403c", 0, 0, W, TOP);
    text(g, `Garden ${round}`, 3, 4);
    if (flagMode) text(g, "Flagging", W / 2 + 6, 4, "#ffd93d", "center");
    text(g, `Bugs ${bugs - tiles.filter((t) => t.flag).length}`, W - 3, 4, "#ff8fb3", "right");
    tiles.forEach((t, i) => {
      const cx = i % C;
      const cy = Math.floor(i / C);
      const x = cx * S;
      const y = cy * S + TOP;
      const odd = (cx + cy) % 2;
      if (t.open) {
        rect(g, t.hit ? "#ff9f43" : odd ? "#d9b483" : "#e3c192", x, y, S, S);
        if (t.bug) blit(g, BUG, x + 8.5, y + 8.5);
        else if (t.n) text(g, t.n, x + 6, y + 5, INK[t.n]);
      } else {
        rect(g, odd ? "#5fbf57" : "#69cb60", x, y, S, S);
        rect(g, "#469c45", x, y + S - 2, S, 2);
        if ((i * 7) % 11 < 3) { rect(g, "#469c45", x + 4, y + 6, 1, 3); rect(g, "#469c45", x + 6, y + 5, 1, 4); }
        if (press?.i === i) { g.fillStyle = "rgba(255,241,214,.4)"; g.fillRect(x, y, S, S); }
        if (t.flag) blit(g, FLAG, x + 9.5, y + 8);
      }
    });
    if (cursor !== null) {
      const x = (cursor % C) * S;
      const y = Math.floor(cursor / C) * S + TOP;
      const c = time % 40 < 28 ? "#fff1d6" : "#14121f";
      rect(g, c, x, y, S, 2); rect(g, c, x, y + S - 2, S, 2); rect(g, c, x, y, 2, S); rect(g, c, x + S - 2, y, 2, S);
    }
  },
});
