// The one list of games. The lobby, the list view and each game's page all
// read from here, so adding a game starts with adding an entry.
//
// id      folder name and URL path
// color   main cabinet color; trim is the accent
// kind    "cabinet" (default) or "table" for card games
export const GAMES = [
  { id: "snake", name: "Snake", tag: "Eat apples. Don't bite yourself.", color: "#2f9e5b", trim: "#ffd93d" },
  { id: "star-swarm", name: "Star Swarm", tag: "Blast the swarm before it dives.", color: "#3566c9", trim: "#ff4d5e" },
  { id: "cheese-chase", name: "Cheese Chase", tag: "One mouse, four cats, new maze every time.", color: "#e08a2c", trim: "#fff1d6" },
  { id: "crate-stack", name: "Crate Stack", tag: "Fill a row to ship it. Mind the dynamite.", color: "#8a5a3b", trim: "#2ad1c0" },
  { id: "brick-bash", name: "Brick Bash", tag: "Bounce the ball. Break the wall.", color: "#c93a54", trim: "#3da5ff" },
  { id: "bug-sweeper", name: "Bug Sweeper", tag: "Dig up the garden, not the bugs.", color: "#1f8a86", trim: "#ff8fb3" },
  { id: "solitaire", name: "Solitaire", tag: "Klondike, one card at a time.", color: "#1d7a4a", trim: "#fff1d6", kind: "table" },
  { id: "blackjack", name: "Blackjack", tag: "Beat the dealer. Pretend chips only.", color: "#7a2f4a", trim: "#ffd93d", kind: "table" },
];

export const bestKey = (id) => `i1-${id}-best`;

export function getBest(id) {
  try { return Number(localStorage.getItem(bestKey(id))) || 0; } catch { return 0; }
}

export function setBest(id, value) {
  try { localStorage.setItem(bestKey(id), String(value)); } catch { /* private mode */ }
}
