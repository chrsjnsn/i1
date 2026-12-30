import { run, arcade } from "/lib/shell.js";
import { rect } from "/lib/sprites.js";
import { text } from "/lib/font.js";
import { CARD_W, CARD_H, shuffledDeck, drawCard, drawSlot, isRed } from "/lib/cards.js";

const GAP = 3;
const M = 5;
const W = 7 * CARD_W + 6 * GAP + M * 2;
const H = 262;
const TAB_Y = 48;
const colX = (c) => M + c * (CARD_W + GAP);

// piles: 0 stock, 1 waste, 2-5 foundations, 6-12 columns
let piles, spots, undo, drag, down, moves, time, nudge, autoWait, wonAt;

const top = (p) => piles[p].at(-1);
const isFoundation = (p) => p >= 2 && p <= 5;
const isColumn = (p) => p >= 6;

function pilePos(p) {
  if (isColumn(p)) return { x: colX(p - 6), y: TAB_Y };
  return { x: colX(p < 2 ? p : p + 1), y: M };
}

// Long columns squeeze together so they always fit on the table.
function cardPos(p, i) {
  const at = pilePos(p);
  if (!isColumn(p)) return at;
  const pile = piles[p];
  const downs = pile.filter((c) => !c.up).length;
  const ups = pile.length - downs;
  const step = Math.min(12, (H - TAB_Y - CARD_H - 4 - downs * 4) / Math.max(1, ups - 1));
  return { x: at.x, y: at.y + Math.min(i, downs) * 4 + Math.max(0, i - downs) * step };
}

function remember() {
  undo.push({ piles: JSON.stringify(piles), score: arcade.score });
  if (undo.length > 300) undo.shift();
}

function stepBack() {
  const last = undo.pop();
  if (!last || wonAt) { arcade.play("no"); return; }
  piles = JSON.parse(last.piles);
  arcade.score = last.score;
  arcade.play("card");
}

function deal() {
  if (!piles[0].length && !piles[1].length) return;
  remember();
  if (piles[0].length) {
    const c = piles[0].pop();
    c.up = true;
    piles[1].push(c);
  } else {
    piles[0] = piles[1].reverse();
    for (const c of piles[0]) c.up = false;
    piles[1] = [];
  }
  arcade.play("card");
}

function fits(card, count, to) {
  const t = top(to);
  if (isFoundation(to)) return count === 1 && card.s === to - 2 && card.r === (t ? t.r + 1 : 1);
  if (isColumn(to)) return t ? t.up && isRed(t) !== isRed(card) && t.r === card.r + 1 : card.r === 13;
  return false;
}

function moveCards(from, i, to) {
  remember();
  piles[to].push(...piles[from].splice(i));
  let gain = 0;
  if (isFoundation(to)) gain += 10;
  else if (from === 1) gain += 5;
  if (isFoundation(from)) gain -= 15;
  const t = top(from);
  if (isColumn(from) && t && !t.up) { t.up = true; gain += 5; }
  arcade.score = Math.max(0, arcade.score + gain);
  moves++;
  arcade.play(isFoundation(to) ? "dot" : "card");
  if ([2, 3, 4, 5].every((p) => piles[p].length === 13)) { wonAt = time; arcade.play("win"); }
}

// A tap sends the card to the most useful place that will take it.
function autoMove(p, i) {
  const card = piles[p][i];
  const count = piles[p].length - i;
  const options = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((to) => to !== p && fits(card, count, to));
  const to = options.find((o) => isFoundation(o) && !isFoundation(p))
    ?? options.find((o) => isColumn(o) && piles[o].length)
    // Moving a king that is already at the bottom of a column does nothing.
    ?? options.find((o) => isColumn(o) && !(isColumn(p) && i === 0));
  if (to === undefined) { nudge = { id: card.id, t: 12 }; arcade.play("no"); } else moveCards(p, i, to);
}

function hit(x, y) {
  for (let p = 0; p < 13; p++) {
    const pile = piles[p];
    if (!isColumn(p)) {
      const at = pilePos(p);
      if (x >= at.x - 1 && x <= at.x + CARD_W + 1 && y >= at.y - 4 && y <= at.y + CARD_H + 3) return { p, i: pile.length - 1 };
      continue;
    }
    for (let i = pile.length - 1; i >= 0; i--) {
      const at = cardPos(p, i);
      if (x >= at.x - 1 && x <= at.x + CARD_W + 1 && y >= at.y && y <= at.y + CARD_H) return { p, i };
    }
  }
  return null;
}

function drop(x, y) {
  const { p, i } = drag;
  const card = piles[p][i];
  const count = piles[p].length - i;
  let best = null;
  for (let to = 2; to < 13; to++) {
    if (to === p || !fits(card, count, to)) continue;
    const at = isColumn(to) && piles[to].length ? cardPos(to, piles[to].length - 1) : pilePos(to);
    const d = Math.hypot(at.x - x, (at.y - y) * 0.6);
    if (d < 26 && (!best || d < best.d)) best = { to, d };
  }
  if (best) moveCards(p, i, best.to);
}

run({
  id: "solitaire",
  width: W,
  height: H,
  keepButtons: true,
  buttons: [["b", "Undo"]],
  help: { keys: "Drag cards, or click one to send it somewhere useful. Space deals, U undoes.", touch: "Drag cards, or tap one to send it somewhere useful." },

  reset() {
    const deck = shuffledDeck();
    piles = Array.from({ length: 13 }, () => []);
    for (let c = 0; c < 7; c++) {
      piles[6 + c] = deck.splice(0, c + 1);
      top(6 + c).up = true;
    }
    piles[0] = deck;
    spots = {};
    undo = [];
    drag = down = nudge = null;
    moves = time = autoWait = wonAt = 0;
  },

  press(name) {
    if (drag || wonAt) return;
    if (name === "a") deal();
    if (name === "b") stepBack();
  },

  pointer(e) {
    if (wonAt || (e.type === "down" && e.button === 2)) return;
    if (e.type === "down") {
      const h = hit(e.x, e.y);
      down = h && { ...h, x: e.x, y: e.y };
    } else if (e.type === "move" && down && !drag) {
      if (Math.hypot(e.x - down.x, e.y - down.y) > 4 && piles[down.p][down.i]?.up) {
        const at = cardPos(down.p, down.i);
        drag = { p: down.p, i: down.i, ox: down.x - at.x, oy: down.y - at.y, x: at.x, y: at.y };
      }
    } else if (e.type === "up") {
      if (drag) drop(e.x - drag.ox, e.y - drag.oy);
      else if (down?.p === 0) deal();
      else if (down && piles[down.p][down.i]?.up) autoMove(down.p, down.i);
      drag = down = null;
    } else if (e.type === "cancel") drag = down = null;
    if (drag) { drag.x = e.x - drag.ox; drag.y = e.y - drag.oy; }
  },

  update() {
    time++;
    if (nudge && --nudge.t <= 0) nudge = null;
    if (wonAt) {
      if (time % 9 === 0) arcade.burst(Math.random() * W, 60 + Math.random() * 120, ["#ff4d5e", "#ffd93d", "#2ad1c0", "#ff8fb3"][time % 4], 18);
      if (time - wonAt === 130) arcade.over("You won!", `${moves} moves.`);
      return;
    }
    // Once every card is face up the rest plays itself.
    if (!drag && !piles[0].length && !piles[1].length && piles.slice(6).flat().every((c) => c.up) && ++autoWait % 8 === 0) {
      for (let p = 6; p < 13; p++) {
        const c = top(p);
        if (c && fits(c, 1, c.s + 2)) { moveCards(p, piles[p].length - 1, c.s + 2); break; }
      }
    }
  },

  draw(g) {
    rect(g, "#1f7a4d", 0, 0, W, H);
    for (let y = 0; y < H; y += 6) for (let x = (y % 12) / 2; x < W; x += 6) rect(g, "#1c7047", x, y, 1, 1);
    for (let p = 0; p < 13; p++) { const at = pilePos(p); drawSlot(g, at.x, at.y, isFoundation(p) ? p - 2 : undefined); }
    if (!piles[0].length && piles[1].length) text(g, "↓", colX(0) + 11, M + 15, "#8fd0a8");

    const moving = [];
    piles.forEach((pile, p) => pile.forEach((card, i) => {
      const dragging = drag && drag.p === p && i >= drag.i;
      const goal = dragging ? { x: drag.x, y: drag.y + (i - drag.i) * 12 } : cardPos(p, i);
      const at = (spots[card.id] ||= { x: colX(0), y: M });
      const k = dragging ? 1 : 0.35;
      at.x += (goal.x - at.x) * k;
      at.y += (goal.y - at.y) * k;
      const far = Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > 1;
      if (dragging || far) moving.push(card);
      // In stacked piles only the top two cards can be seen.
      else if (isColumn(p) || i >= pile.length - 2) paint(g, card);
    }));
    for (const card of moving) paint(g, card);
    if (piles[0].length) text(g, piles[0].length, colX(2) + 13, M + 14, "#8fd0a8", "center");
  },
});

function paint(g, card) {
  const { x, y } = spots[card.id];
  drawCard(g, card, x + (nudge?.id === card.id ? Math.round(Math.sin(nudge.t * 1.6) * 2) : 0), y);
}
