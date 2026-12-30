import { run, arcade } from "/lib/shell.js";
import { rect, sprite, flip, blit } from "/lib/sprites.js";
import { text } from "/lib/font.js";

// The maze lives on a 9x10 grid of rooms. Rooms sit on odd tiles, with walls
// or openings on the tiles between them.
const CW = 9;
const CH = 10;
const TW = CW * 2 + 1;
const TH = CH * 2 + 1;
const T = 10;
const TOP = 12;
const TUNNEL = 11;
const DOOR = { x: 9, y: 8 };
const PORCH = { x: 9, y: 7 };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ALL = Object.values(DIRS);

const mouseArt = (tail) => sprite(`........pp. .......pllp ..lllllpllp .lllllllllp llllllllkll lllllllllllp ${tail}`);
const MOUSE = [mouseArt(".pllllllll. p..p...p..."), mouseArt("pllllllllp. ...p..p...")];
const MOUSE_L = MOUSE.map(flip);
const catArt = `c........c cc......cc cccccccccc cwkccccwkc cwkccccwkc ccccppcccc cwcccccccw .cccccccc. .cc.cc.cc.`;
const CAT_COLORS = ["#ff4d5e", "#ff9f43", "#8f5bd9", "#2ad1c0"];
const CATS = CAT_COLORS.map((c) => sprite(catArt, { pal: { c } }));
const DIZZY = ["#5b78d6", "#fff1d6"].map((c) => sprite(`c........c cc......cc cccccccccc ckckcckckc cckcccckcc ckckcckckc cccccccccc .cckckccc. .cc.cc.cc.`, { pal: { c } }));
const LEAF = sprite("....g.... ..g.g.g.. ..ggggg.. ggggGgggg .gggGggg. ..ggGgg.. ....G.... ....G....");
const CHEESE = sprite("......yy. ....yyyy. ..yyyyyyy yyyyyyyyy ooooooooo yyoyyyyyy yyyyyoyyy ooooooooo");

let open, crumbs, left, eaten, mouse, want, cats, level, lives, scare, combo, pause, dying, bonus, time, wallArt;

const at = (x, y) => y * TW + x;
const isOpen = (x, y) => y >= 0 && y < TH && open[at((x + TW) % TW, y)];

function buildMaze() {
  open = new Uint8Array(TW * TH);
  const inDen = (c, r) => r === 4 && c >= 3 && c <= 5;
  const carve = (x, y) => { open[at(x, y)] = 1; open[at(TW - 1 - x, y)] = 1; };
  const ways = (c, r) => ALL
    .map(([dx, dy]) => [c + dx, r + dy, dx, dy])
    .filter(([nc, nr]) => nc >= 0 && nc < CW && nr >= 0 && nr < CH && !inDen(nc, nr));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // Random depth-first maze on the left half; carve() mirrors it.
  const seen = new Set(["4,3"]);
  const stack = [[4, 3]];
  carve(9, 7);
  while (stack.length) {
    const [c, r] = stack.at(-1);
    const next = pick(ways(c, r).filter(([nc, nr]) => nc <= 4 && !seen.has(`${nc},${nr}`)));
    if (!next) { stack.pop(); continue; }
    const [nc, nr, dx, dy] = next;
    seen.add(`${nc},${nr}`);
    carve(c * 2 + 1 + dx, r * 2 + 1 + dy);
    carve(nc * 2 + 1, nr * 2 + 1);
    stack.push([nc, nr]);
  }
  // Then knock out every dead end, plus a few extra walls, so there is always
  // another way out of a corridor.
  for (let r = 0; r < CH; r++) for (let c = 0; c <= 4; c++) {
    if (inDen(c, r)) continue;
    const shut = ways(c, r).filter(([, , dx, dy]) => !isOpen(c * 2 + 1 + dx, r * 2 + 1 + dy));
    const exits = ways(c, r).length - shut.length;
    if ((exits < 2 || Math.random() < 0.25) && shut.length) {
      const [, , dx, dy] = pick(shut);
      carve(c * 2 + 1 + dx, r * 2 + 1 + dy);
    }
  }
  carve(0, TUNNEL);

  crumbs = new Uint8Array(TW * TH);
  left = 0;
  open.forEach((o, i) => { if (o) { crumbs[i] = 1; left++; } });
  for (const [x, y] of [[1, 1], [TW - 2, 1], [1, TH - 2], [TW - 2, TH - 2]]) crumbs[at(x, y)] = 2;
  eaten = 0;
  bonus = 0;
  bakeWalls();
}

function bakeWalls() {
  wallArt = document.createElement("canvas");
  wallArt.width = TW * T;
  wallArt.height = TH * T;
  const g = wallArt.getContext("2d");
  const tones = [["#c9702a", "#f0a04b", "#8a4620"], ["#2f8f83", "#5cc9b4", "#1c5a5c"], ["#a8486e", "#e07f9f", "#6d2c4c"], ["#5a6fc4", "#93a8f0", "#36458a"]];
  const [face, light, dark] = tones[(level - 1) % tones.length];
  rect(g, "#2b1d3a", 0, 0, wallArt.width, wallArt.height);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    if (open[at(x, y)]) continue;
    const den = y === 9 && x >= 7 && x <= 11;
    if (den) { rect(g, "#3d2a52", x * T, y * T, T, T); continue; }
    rect(g, face, x * T, y * T, T, T);
    if (y > 0 && open[at(x, y - 1)]) rect(g, light, x * T, y * T, T, 2);
    if (y < TH - 1 && (open[at(x, y + 1)] || (y === 8 && x >= 7 && x <= 11))) rect(g, dark, x * T, y * T + T - 3, T, 3);
    if ((x * 7 + y * 3) % 5 === 0) rect(g, dark, x * T + 3, y * T + 4, 2, 1);
  }
  rect(g, "#fff1d6", DOOR.x * T, DOOR.y * T + 3, T, 3);
}

function placeAll() {
  mouse = { x: 9, y: TH - 2, dx: 0, dy: 0, p: 0, face: 1 };
  want = null;
  cats = CAT_COLORS.map((_, i) => ({
    i, x: i ? 7 + i : PORCH.x, y: i ? 9 : PORCH.y, dx: 0, dy: 0, p: 0,
    state: i ? "den" : "roam", wait: i * 300, dizzy: false,
  }));
  scare = 0;
  pause = 80;
  dying = 0;
}

// Steps from every tile to a target, for cats that know where they're going.
function distances(tx, ty) {
  const d = new Int16Array(TW * TH).fill(-1);
  const q = [[tx, ty]];
  d[at(tx, ty)] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of ALL) {
      const nx = (x + dx + TW) % TW;
      const ny = y + dy;
      if (!isOpen(nx, ny) || d[at(nx, ny)] >= 0) continue;
      d[at(nx, ny)] = d[at(x, y)] + 1;
      q.push([nx, ny]);
    }
  }
  return d;
}

function move(e, speed, choose) {
  if (!e.dx && !e.dy) { choose(e); if (!e.dx && !e.dy) return; }
  e.p += speed;
  if (e.p < 1) return;
  e.p -= 1;
  e.x = (e.x + e.dx + TW) % TW;
  e.y += e.dy;
  choose(e);
  if (!e.dx && !e.dy) e.p = 0;
}

function steerMouse(m) {
  nibble();
  if (want && isOpen(m.x + want[0], m.y + want[1])) [m.dx, m.dy] = want;
  else if (!isOpen(m.x + m.dx, m.y + m.dy)) m.dx = m.dy = 0;
  if (m.dx) m.face = m.dx;
}

function nibble() {
  const k = at(mouse.x, mouse.y);
  if (!crumbs[k]) return;
  if (crumbs[k] === 2) {
    scare = Math.max(150, 430 - level * 30);
    combo = 0;
    for (const c of cats) if (c.state === "roam") {
      c.dizzy = true;
      // Dizzy cats turn straight around.
      if (c.p > 0) { c.x = (c.x + c.dx + TW) % TW; c.y += c.dy; c.p = 1 - c.p; c.dx *= -1; c.dy *= -1; }
    }
    arcade.score += 50;
    arcade.play("power");
  } else {
    arcade.score += 10;
    arcade.play("dot");
  }
  crumbs[k] = 0;
  left--;
  eaten++;
  if (eaten === 50 || eaten === 110) bonus = 600;
}

function steerCat(c) {
  if (c.state === "leave") {
    if (c.y > PORCH.y) { c.dx = 0; c.dy = -1; return; }
    c.state = "roam";
  }
  if (c.state === "home" && c.x === PORCH.x && c.y === PORCH.y) {
    Object.assign(c, { state: "den", x: 7 + (c.i || 1), y: 9, dx: 0, dy: 0, wait: 160, dizzy: false });
    return;
  }
  let ways = ALL.filter(([dx, dy]) => isOpen(c.x + dx, c.y + dy));
  // Cats never double back unless they have to.
  const onward = ways.filter(([dx, dy]) => dx !== -c.dx || dy !== -c.dy || (!c.dx && !c.dy));
  if (onward.length) ways = onward;
  let target = null;
  if (c.state === "home") target = PORCH;
  // Every so often the cats lose interest and wander, which gives you a breather.
  else if (!c.dizzy && time % 1500 < 1050) {
    // Red hunts. Orange cuts you off. Purple guards the catnip. Teal wanders.
    const keen = Math.min(0.95, 0.55 + level * 0.06);
    if (c.i === 0 && Math.random() < keen) target = mouse;
    if (c.i === 1 && Math.random() < keen) {
      let { x, y } = mouse;
      for (let i = 0; i < 4 && isOpen(x + mouse.dx, y + mouse.dy); i++) { x = (x + mouse.dx + TW) % TW; y += mouse.dy; }
      target = { x, y };
    }
    if (c.i === 2 && Math.random() < 0.7) {
      const spots = [[1, 1], [TW - 2, 1], [1, TH - 2], [TW - 2, TH - 2]].filter(([x, y]) => crumbs[at(x, y)] === 2);
      const near = spots.sort((a, b) => Math.hypot(a[0] - mouse.x, a[1] - mouse.y) - Math.hypot(b[0] - mouse.x, b[1] - mouse.y))[0];
      target = near && Math.hypot(near[0] - mouse.x, near[1] - mouse.y) < 9 ? { x: near[0], y: near[1] } : mouse;
    }
    if (c.i === 3 && Math.random() < 0.25) target = mouse;
  }
  let go = ways[Math.floor(Math.random() * ways.length)];
  if (target) {
    const d = distances(target.x, target.y);
    const cost = ([dx, dy]) => d[at((c.x + dx + TW) % TW, c.y + dy)];
    go = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }
  [c.dx, c.dy] = go;
}

const px = (e) => (e.x + e.dx * e.p) * T + T / 2;
const py = (e) => (e.y + e.dy * e.p) * T + T / 2 + TOP;

run({
  id: "cheese-chase",
  width: TW * T,
  height: TH * T + TOP,
  dpad: "4way",
  swipe: true,
  startOnMove: true,
  help: { keys: "Arrows or WASD. Eat every crumb. Catnip makes cats dizzy.", touch: "Swipe or use the pad. Eat every crumb. Catnip makes cats dizzy." },

  reset() {
    level = 1;
    lives = 2;
    time = 0;
    buildMaze();
    placeAll();
  },

  press(name) {
    if (!DIRS[name]) return;
    want = DIRS[name];
    const m = mouse;
    // Turning straight around works anywhere, not just at a tile's center.
    if (m.p > 0 && want[0] === -m.dx && want[1] === -m.dy) {
      m.x = (m.x + m.dx + TW) % TW;
      m.y += m.dy;
      m.p = 1 - m.p;
      [m.dx, m.dy] = want;
      if (m.dx) m.face = m.dx;
    } else if (m.p > 0 && m.p < 0.35 && isOpen(m.x + want[0], m.y + want[1])) {
      // A turn pressed just after the corner still counts.
      [m.dx, m.dy] = want;
      if (m.dx) m.face = m.dx;
    }
  },

  update() {
    time++;
    if (dying) {
      if (--dying) return;
      if (lives === 0) { arcade.over("Caught!", `You reached maze ${level}.`); return; }
      lives--;
      placeAll();
      return;
    }
    if (pause) { pause--; return; }
    if (scare && --scare === 0) for (const c of cats) c.dizzy = false;
    if (bonus) bonus--;

    move(mouse, 0.098, steerMouse);
    if (left === 0) {
      arcade.play("win");
      arcade.score += 200;
      level++;
      buildMaze();
      placeAll();
      return;
    }
    if (bonus && mouse.x === 9 && mouse.y === 11) {
      bonus = 0;
      arcade.score += 100 * level;
      arcade.play("eat");
      arcade.burst(px(mouse), py(mouse), "#ffd93d", 12);
    }

    const pace = Math.min(0.094, 0.062 + level * 0.005);
    for (const c of cats) {
      if (c.state === "den") {
        if (--c.wait <= 0) Object.assign(c, { state: "leave", x: 9, y: 9, dx: 0, dy: -1, p: 0 });
        continue;
      }
      move(c, c.state === "home" ? 0.2 : c.dizzy ? 0.05 : pace - c.i * 0.002, steerCat);
      if (c.state === "home" || Math.hypot(px(c) - px(mouse), py(c) - py(mouse)) > 7) continue;
      if (c.dizzy) {
        c.dizzy = false;
        c.state = "home";
        arcade.score += 200 * 2 ** combo++;
        arcade.play("meow");
        arcade.burst(px(c), py(c), CAT_COLORS[c.i], 12);
      } else {
        dying = 70;
        arcade.play("lose");
        arcade.shake(10);
        arcade.burst(px(mouse), py(mouse), "#b8c0cc", 18);
        return;
      }
    }
  },

  draw(g) {
    rect(g, "#14121f", 0, 0, TW * T, TOP);
    for (let i = 0; i < lives; i++) g.drawImage(MOUSE[0], 3 + i * 15, 2);
    text(g, `Maze ${level}`, TW * T - 3, 2, "#c9b8dc", "right");
    g.drawImage(wallArt, 0, TOP);
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const c = crumbs[at(x, y)];
      if (c === 1) rect(g, "#ffd9a0", x * T + 4, y * T + 4 + TOP, 2, 2);
      if (c === 2 && time % 40 < 30) blit(g, LEAF, x * T + 5, y * T + 5 + TOP);
    }
    if (bonus && (bonus > 120 || bonus % 16 < 10)) blit(g, CHEESE, 95, 115 + TOP);
    if (!dying) {
      const f = mouse.dx || mouse.dy ? Math.floor(time / 6) % 2 : 0;
      blit(g, (mouse.face < 0 ? MOUSE_L : MOUSE)[f], px(mouse), py(mouse));
    }
    for (const c of cats) {
      const bob = c.state === "den" ? Math.floor(time / 20 + c.i) % 2 : 0;
      if (c.state === "home") g.globalAlpha = 0.45;
      const art = c.dizzy ? DIZZY[scare < 120 && scare % 20 < 10 ? 1 : 0] : CATS[c.i];
      blit(g, art, px(c), py(c) - bob);
      g.globalAlpha = 1;
    }
    if (pause) text(g, "Ready?", 95, 112 + TOP, "#ffd93d", "center");
  },
});
