import { rect, sprite, blit } from "./sprites.js";
import { text } from "./font.js";

export const CARD_W = 26;
export const CARD_H = 36;
const INK = "#14121f";
const RED = "#d9304a";
// Suits alternate color: 0 spade, 1 heart, 2 club, 3 diamond.
const SUITS = [
  "...#... ..###.. .#####. ####### ####### ##.#.## ..###..",
  ".##.##. ####### ####### ####### .#####. ..###.. ...#...",
  "..###.. ..###.. ##.#.## ####### ##.#.## ...#... ..###..",
  "...#... ..###.. .#####. ####### .#####. ..###.. ...#...",
].map((art, i) => sprite(art, { pal: { "#": i % 2 ? RED : INK } }));
const FAINT = SUITS.map((s) => {
  const c = document.createElement("canvas");
  c.width = c.height = 14;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.globalAlpha = 0.35;
  g.drawImage(s, 0, 0, 14, 14);
  return c;
});
const CROWN = sprite("y...y...y yy.yyy.yy yyyyyyyyy yyyyyyyyy ooooooooo");

export const isRed = (card) => card.s % 2 === 1;
export const rankName = (r) => ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][r];

export function shuffledDeck() {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ id: s * 13 + r, s, r, up: false });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function blank(g, x, y, color) {
  rect(g, INK, x + 1, y, CARD_W - 2, CARD_H);
  rect(g, INK, x, y + 1, CARD_W, CARD_H - 2);
  rect(g, color, x + 1, y + 1, CARD_W - 2, CARD_H - 2);
}

export function drawCard(g, card, x, y) {
  x = Math.round(x);
  y = Math.round(y);
  if (!card.up) {
    blank(g, x, y, "#fff1d6");
    rect(g, "#c93a54", x + 3, y + 3, CARD_W - 6, CARD_H - 6);
    for (let j = 0; j < 14; j++) for (let i = j % 2; i < 9; i += 2) rect(g, "#ff9f9f", x + 4 + i * 2, y + 4 + j * 2, 2, 2);
    return;
  }
  blank(g, x, y, "#fff9ec");
  text(g, rankName(card.r), x + 3, y + 3, isRed(card) ? RED : INK);
  g.drawImage(SUITS[card.s], x + CARD_W - 10, y + 3);
  if (card.r > 10) blit(g, CROWN, x + CARD_W / 2 + 0.5, y + 16.5);
  g.drawImage(card.r > 10 ? FAINT[card.s] : big(card.s), x + 6, y + (card.r > 10 ? 20 : 16));
}

const bigCache = [];
function big(s) {
  if (!bigCache[s]) {
    const c = document.createElement("canvas");
    c.width = c.height = 14;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(SUITS[s], 0, 0, 14, 14);
    bigCache[s] = c;
  }
  return bigCache[s];
}

// Empty spot where a card can go.
export function drawSlot(g, x, y, suit) {
  g.fillStyle = "rgba(0,0,0,.22)";
  g.fillRect(x + 1, y, CARD_W - 2, CARD_H);
  g.fillRect(x, y + 1, CARD_W, CARD_H - 2);
  if (suit !== undefined) g.drawImage(FAINT[suit], x + 6, y + 11);
}
