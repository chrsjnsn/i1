// Sprites are drawn as text: one character per pixel, "." is transparent.
export const PAL = {
  k: "#14121f", w: "#fff1d6", r: "#ff4d5e", R: "#a8283f", o: "#ff9f43", y: "#ffd93d",
  g: "#3ecf6e", G: "#1d7a4a", b: "#3da5ff", B: "#1d2b53", p: "#ff8fb3", v: "#8f5bd9",
  t: "#2ad1c0", n: "#8a5a3b", N: "#5a3826", s: "#f2b88a", l: "#b8c0cc", d: "#5c6478",
};

// `mirror` reflects the rows around their last column, so symmetric sprites
// only need their left half plus the center line.
export function sprite(art, { mirror = false, pal = {} } = {}) {
  let rows = art.trim().split(/\s+/);
  if (mirror) rows = rows.map((r) => r + [...r].slice(0, -1).reverse().join(""));
  const c = document.createElement("canvas");
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  const g = c.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const color = pal[ch] || PAL[ch];
    if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
  }));
  return c;
}

export function flip(src) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d");
  g.scale(-1, 1);
  g.drawImage(src, -src.width, 0);
  return c;
}

export function rect(g, color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

// Center a sprite on a point.
export function blit(g, img, x, y) {
  g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
}
