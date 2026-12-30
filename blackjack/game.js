import { run, arcade } from "/lib/shell.js";
import { rect } from "/lib/sprites.js";
import { text, textWidth } from "/lib/font.js";
import { CARD_W, CARD_H, shuffledDeck, drawCard } from "/lib/cards.js";

const W = 200;
const H = 232;
const START = 100;
const DEALER_Y = 32;
const PLAYER_Y = 112;

let deck, dealer, player, chips, bet, stake, phase, wait, message, tone, hands, spots;
// phase: "bet" -> "play" -> "dealer" -> "done"

function total(hand) {
  let sum = 0;
  let aces = 0;
  for (const c of hand) {
    if (!c.up) continue;
    sum += Math.min(10, c.r);
    if (c.r === 1) aces++;
  }
  return aces && sum <= 11 ? sum + 10 : sum;
}
const natural = (hand) => hand.length === 2 && total(hand) === 21;

function give(hand, up = true) {
  const c = deck.pop();
  c.up = up;
  hand.push(c);
  arcade.play("card");
}

function setBet(d) {
  bet = Math.max(5, Math.min(chips, bet + d));
  arcade.play("tick");
}

function deal() {
  if (deck.length < 16) deck = shuffledDeck();
  bet = Math.min(bet, chips);
  stake = bet;
  chips -= stake;
  dealer = [];
  player = [];
  spots = {};
  message = "";
  hands++;
  give(player); give(dealer); give(player); give(dealer, false);
  phase = "play";
  if (natural(player)) stand();
}

function hit() {
  give(player);
  if (total(player) > 21) finish(0, "Bust!", "bad");
  else if (total(player) === 21) stand();
}

function double() {
  if (!canDouble()) { arcade.play("no"); return; }
  chips -= stake;
  stake *= 2;
  give(player);
  if (total(player) > 21) finish(0, "Bust!", "bad"); else stand();
}
const canDouble = () => player.length === 2 && chips >= stake;

function stand() { phase = "dealer"; wait = 36; }

function finish(pays, note, mood) {
  chips += Math.floor(stake * pays);
  message = note;
  tone = mood;
  phase = "done";
  wait = 40;
  for (const c of dealer) c.up = true;
  arcade.play(mood === "good" ? "clear" : mood === "bad" ? "hit" : "tick");
  if (mood === "good") arcade.burst(100, 95, "#ffd93d", 22);
  arcade.score = Math.max(arcade.score, chips);
}

function settle() {
  const d = total(dealer);
  const p = total(player);
  if (natural(player) && !natural(dealer)) return finish(2.5, "Blackjack!", "good");
  if (natural(dealer) && !natural(player)) return finish(0, "Dealer blackjack", "bad");
  if (d > 21) return finish(2, "Dealer busts!", "good");
  if (p > d) return finish(2, "You win!", "good");
  if (p < d) return finish(0, "Dealer wins", "bad");
  return finish(1, "Push. Bet returned.", "even");
}

function next() {
  if (wait > 0) return;
  if (chips < 5) { arcade.play("lose"); arcade.over("Out of chips", `You lasted ${hands} hand${hands === 1 ? "" : "s"}.`); return; }
  bet = Math.min(bet, chips);
  phase = "bet";
  dealer = [];
  player = [];
  message = "";
}

// Buttons are part of the picture, so they work the same everywhere.
function buttons() {
  const y = H - 34;
  if (phase === "bet") return [
    { x: 8, y, w: 34, label: "-5", go: () => setBet(-5) },
    { x: 48, y, w: 34, label: "+5", go: () => setBet(5) },
    { x: 88, y, w: 34, label: "Max", go: () => setBet(chips) },
    { x: 128, y, w: 64, label: "Deal", go: deal, main: true },
  ];
  if (phase === "play") return [
    { x: 8, y, w: 58, label: "Hit", go: hit, main: true },
    { x: 71, y, w: 58, label: "Stand", go: stand },
    { x: 134, y, w: 58, label: "Double", go: double, off: !canDouble() },
  ];
  if (phase === "done") return [{ x: 60, y, w: 80, label: chips < 5 ? "Finish" : "Next hand", go: next, main: true, off: wait > 0 }];
  return [];
}

function drawHand(g, hand, y) {
  const step = Math.min(CARD_W + 4, (W - 20 - CARD_W) / Math.max(1, hand.length - 1));
  const x0 = Math.round((W - (CARD_W + step * (hand.length - 1))) / 2);
  hand.forEach((c, i) => {
    const at = (spots[c.id] ||= { x: W + 10, y: 6 });
    at.x += (x0 + i * step - at.x) * 0.25;
    at.y += (y - at.y) * 0.25;
    drawCard(g, c, at.x, at.y);
  });
}

run({
  id: "blackjack",
  width: W,
  height: H,
  help: { keys: "Space hits or deals, down stands, up doubles. Best is your biggest pile. Chips are only for fun.", touch: "Tap the buttons on the table. Best is your biggest pile. Chips are only for fun." },

  reset() {
    deck = shuffledDeck();
    dealer = [];
    player = [];
    spots = {};
    chips = START;
    bet = 10;
    stake = 0;
    hands = 0;
    phase = "bet";
    message = "";
    wait = 0;
  },

  press(name) {
    if (phase === "bet") {
      if (name === "left" || name === "down") setBet(-5);
      if (name === "right" || name === "up") setBet(5);
      if (name === "a") deal();
    } else if (phase === "play") {
      if (name === "a") hit();
      else if (name === "down" || name === "b") stand();
      else if (name === "up") double();
    } else if (phase === "done" && name === "a") next();
  },

  pointer(e) {
    if (e.type !== "down") return;
    const b = buttons().find((q) => !q.off && e.x >= q.x && e.x <= q.x + q.w && e.y >= q.y - 4 && e.y <= q.y + 30);
    if (b) b.go();
  },

  update() {
    if (wait > 0) wait--;
    if (phase !== "dealer" || wait > 0) return;
    wait = 34;
    if (!dealer[1].up) { dealer[1].up = true; arcade.play("card"); return; }
    if (natural(player) || total(dealer) >= 17) settle(); else give(dealer);
  },

  draw(g) {
    rect(g, "#6d2c46", 0, 0, W, H);
    for (let y = 0; y < H; y += 6) for (let x = (y % 12) / 2; x < W; x += 6) rect(g, "#64273f", x, y, 1, 1);
    rect(g, "#ffd93d", 0, 18, W, 1);
    rect(g, "#4a1c30", 0, 0, W, 18);
    text(g, `Chips ${chips}`, 5, 6, "#ffd93d");
    text(g, phase === "bet" ? "" : `Bet ${stake}`, W - 5, 6, "#fff1d6", "right");
    if (phase === "bet") {
      text(g, "Place your bet", 100, 66, "#e8b8c6", "center");
      text(g, bet, 100, 86, "#ffd93d", "center", 4);
      for (let i = 0; i < Math.min(12, Math.ceil(bet / 10)); i++) {
        rect(g, "#14121f", 90, 160 - i * 4, 20, 5);
        rect(g, i % 2 ? "#ff4d5e" : "#fff1d6", 91, 160 - i * 4, 18, 3);
      }
    } else {
      text(g, `Dealer ${total(dealer)}`, 100, DEALER_Y - 10, "#e8b8c6", "center");
      drawHand(g, dealer, DEALER_Y);
      text(g, `You ${total(player)}`, 100, PLAYER_Y + CARD_H + 5, "#e8b8c6", "center");
      drawHand(g, player, PLAYER_Y);
      if (message) {
        const w = textWidth(message) + 14;
        rect(g, tone === "good" ? "#ffd93d" : tone === "bad" ? "#14121f" : "#fff1d6", 100 - w / 2, 82, w, 15);
        text(g, message, 100, 86, tone === "bad" ? "#ff8fb3" : "#14121f", "center");
      }
    }
    for (const b of buttons()) {
      g.globalAlpha = b.off ? 0.4 : 1;
      rect(g, "#14121f", b.x - 1, b.y - 1, b.w + 2, 28);
      rect(g, b.main ? "#ffd93d" : "#fff1d6", b.x, b.y, b.w, 26);
      rect(g, b.main ? "#d9a520" : "#e3c9a0", b.x, b.y + 23, b.w, 3);
      text(g, b.label, b.x + b.w / 2, b.y + 8, "#14121f", "center");
      g.globalAlpha = 1;
    }
  },
});
