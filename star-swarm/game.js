import { run, arcade, held } from "/lib/shell.js";
import { rect, sprite, blit } from "/lib/sprites.js";
import { text } from "/lib/font.js";

const W = 200;
const H = 250;
const SHIP = sprite("......w ......w .....ww .....wt .....wt w...wwt w..wwww r.wwwrw rwwwwrr ww.www. .....o.", { mirror: true });
const LIFE = sprite("...w ..ww w.wt wwww w.ro", { mirror: true });
// Three kinds of alien, two frames each.
const ALIENS = [
  { hp: 2, points: 60, color: "#ff8fb3", art: ["..p.... ...p..p ..ppppp .ppwkpp .ppwkpp ppppppp p.pp.pp p..p..p .p.....", "p...... .p.p..p ..ppppp .ppwkpp .ppwkpp ppppppp .ppp.pp ..p.p.p ...p..."] },
  { hp: 1, points: 30, color: "#2ad1c0", art: ["t...... tt...t. ttt.ttt .tttkkt ..ttyyt ...tttt ....t.t .....t.", "....... ....... ..ttttt ttttkkt tttyyt. tt.tttt t...t.t .....t."] },
  { hp: 1, points: 20, color: "#ffd93d", art: [".....yy ...yyyy ..yyyyy .yykwyy .yyyyyy ..oyoyo ..o.o.o .o..o.o", ".....yy ...yyyy ..yyyyy .yywkyy .yyyyyy ..oyoyo ...o.o. ...o.o."] },
].map((a) => ({ ...a, frames: a.art.map((s) => sprite(s, { mirror: true })) }));
const stars = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.2 + Math.random() * 0.8 }));

let ship, shots, bombs, aliens, wave, lives, time, cool, power, drop, banner, diveIn, dragging;

const slotX = (a) => 100 + (a.col - 3.5) * 19 + Math.sin(time / 70) * 10;
const slotY = (a) => 30 + a.row * 16;

function newWave() {
  wave++;
  banner = 90;
  diveIn = 260;
  aliens = [];
  const rows = [0, 1, 1, 2, 2];
  rows.forEach((kind, row) => {
    for (let col = 0; col < 8; col++) {
      if (row === 0 && (col < 2 || col > 5)) continue;
      const side = row % 2 ? -1 : 1;
      aliens.push({
        kind, row, col, hp: ALIENS[kind].hp, state: "enter", side,
        t: -(row * 45 + (side > 0 ? col : 7 - col) * 7) / 100 - 0.6, x: -50, y: -50, flash: 0,
      });
    }
  });
}

function bezier(p, t) {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
}

function hurt() {
  if (ship.safe > 0) return;
  arcade.burst(ship.x, ship.y, "#fff1d6", 24);
  arcade.burst(ship.x, ship.y, "#ff9f43", 16);
  arcade.shake(16);
  arcade.play("boom");
  power = 0;
  lives--;
  ship.safe = 150;
  bombs = [];
  if (lives < 0) { lives = 0; arcade.play("lose"); arcade.over("Game over", `You reached wave ${wave}.`); }
}

run({
  id: "star-swarm",
  width: W,
  height: H,
  dpad: "2way",
  buttons: [["a", "Fire"]],
  help: { keys: "Arrows to move, hold Space to fire", touch: "Drag to fly and fire, or use the pad" },

  reset() {
    ship = { x: 100, y: H - 24, safe: 0 };
    shots = [];
    bombs = [];
    drop = null;
    wave = 0;
    lives = 2;
    time = 0;
    cool = 0;
    power = 0;
    dragging = false;
    newWave();
  },

  pointer(e) {
    if (e.type === "up" || e.type === "cancel") dragging = false;
    else if (e.down) { dragging = true; ship.x += e.dx * 1.15; }
  },

  update() {
    time++;
    if (banner > 0) banner--;
    if (ship.safe > 0) ship.safe--;
    if (power > 0) power--;
    for (const s of stars) { s.y += s.v; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }

    ship.x += ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * 2.1;
    ship.x = Math.max(9, Math.min(W - 9, ship.x));
    if (cool > 0) cool--;
    if ((held.a || dragging) && cool === 0) {
      cool = 13;
      for (const dx of power ? [-6, 6] : [0]) shots.push({ x: ship.x + dx, y: ship.y - 8 });
      arcade.play("shoot");
    }

    for (const s of shots) s.y -= 4.2;
    for (const b of bombs) { b.x += b.vx; b.y += b.vy; }

    const pace = Math.min(1.9, 1 + wave * 0.08);
    for (const a of aliens) {
      if (a.flash) a.flash--;
      if (a.state === "enter") {
        a.t += 0.01 * pace;
        if (a.t < 0) continue;
        const s = a.side;
        const t = Math.min(1, a.t);
        const loop = [[100 + s * 120, 150], [100 - s * 60, 230], [100 - s * 150, 40], [slotX(a), slotY(a)]];
        [a.x, a.y] = bezier(loop, t);
        if (t === 1) a.state = "slot";
      } else if (a.state === "slot") {
        a.x += (slotX(a) - a.x) * 0.2;
        a.y += (slotY(a) - a.y) * 0.2;
      } else if (a.state === "dive") {
        a.t++;
        a.y += 1.25 * pace;
        a.x += Math.sin(a.t / 22) * 1.7 * a.side + Math.sign(ship.x - a.x) * 0.35;
        if (a.t % 38 === 20 && a.y < H - 80) {
          bombs.push({ x: a.x, y: a.y + 5, vx: Math.max(-0.7, Math.min(0.7, (ship.x - a.x) / 110)), vy: 1.6 + wave * 0.06 });
        }
        if (a.y > H + 10) { a.y = -10; a.x = slotX(a); a.state = "slot"; }
      }
      if (a.state !== "slot" && Math.abs(a.x - ship.x) < 10 && Math.abs(a.y - ship.y) < 9 && !ship.safe) {
        a.hp = 0;
        hurt();
      }
    }

    if (--diveIn <= 0) {
      const ready = aliens.filter((a) => a.state === "slot");
      const n = Math.min(ready.length, 1 + Math.floor(Math.random() * Math.min(3, 1 + wave / 2)));
      for (let i = 0; i < n; i++) {
        const a = ready.splice(Math.floor(Math.random() * ready.length), 1)[0];
        a.state = "dive";
        a.t = 0;
        a.side = a.x < 100 ? 1 : -1;
      }
      diveIn = Math.max(45, 130 - wave * 9);
    }

    for (const s of shots) {
      const a = aliens.find((q) => q.hp > 0 && Math.abs(q.x - s.x) < 8 && Math.abs(q.y - s.y) < 7);
      if (!a) continue;
      s.y = -99;
      a.hp--;
      a.flash = 5;
      if (a.hp > 0) { arcade.play("hit"); continue; }
      const kind = ALIENS[a.kind];
      arcade.score += kind.points * (a.state === "slot" ? 1 : 2);
      arcade.burst(a.x, a.y, kind.color, 10);
      arcade.play("boom");
      if (!drop && !power && Math.random() < 0.07) drop = { x: a.x, y: a.y };
    }
    for (const b of bombs) {
      if (Math.abs(b.x - ship.x) < 6 && Math.abs(b.y - ship.y) < 6) { hurt(); break; }
    }
    if (drop) {
      drop.y += 0.9;
      if (Math.abs(drop.x - ship.x) < 12 && Math.abs(drop.y - ship.y) < 11) { power = 720; drop = null; arcade.play("power"); }
      else if (drop.y > H) drop = null;
    }

    shots = shots.filter((s) => s.y > -6);
    bombs = bombs.filter((b) => b.y < H + 5);
    aliens = aliens.filter((a) => a.hp > 0);
    if (!aliens.length) { arcade.play("clear"); arcade.score += 100; newWave(); }
  },

  draw(g) {
    rect(g, "#0b0d24", 0, 0, W, H);
    for (const s of stars) rect(g, s.v > 0.7 ? "#b8c0cc" : "#454c70", s.x, s.y, 1, s.v > 0.7 ? 2 : 1);
    for (const s of shots) { rect(g, "#ffd93d", s.x - 1, s.y - 3, 2, 6); }
    for (const b of bombs) { rect(g, "#ff4d5e", b.x - 1, b.y - 2, 3, 5); rect(g, "#fff1d6", b.x, b.y - 1, 1, 2); }
    for (const a of aliens) {
      if (a.flash) rect(g, "#fff1d6", a.x - 6, a.y - 4, 12, 8);
      else blit(g, ALIENS[a.kind].frames[Math.floor(time / 20) % 2], a.x, a.y);
    }
    if (drop) {
      rect(g, "#fff1d6", drop.x - 6, drop.y - 5, 12, 11);
      rect(g, "#3566c9", drop.x - 5, drop.y - 4, 10, 9);
      text(g, "2", drop.x + 1, drop.y - 3, "#fff1d6", "center");
    }
    if (ship.safe % 12 < 7) {
      blit(g, SHIP, ship.x, ship.y);
      if (power) for (const dx of [-7, 5]) rect(g, "#ffd93d", ship.x + dx, ship.y - 4, 2, 5);
    }
    for (let i = 0; i < lives; i++) g.drawImage(LIFE, 4 + i * 10, H - 9);
    text(g, `Wave ${wave}`, W - 4, H - 10, "#8d97c4", "right");
    if (banner) text(g, `Wave ${wave}`, 100, 118, "#ffd93d", "center", 2);
  },
});
