# i1

Landing page for the `i1` subdomains — a CRT terminal that runs `ls` and lists whatever
is deployed.

Single static file, no build step, no dependencies. Open [index.html](index.html) in a
browser or drop it on any static host.

Live at <https://i1-liart.vercel.app> (Vercel project `i1`, deployed straight from this
file — not git-connected).

## Adding a game

Edit the `GAMES` array near the bottom of [index.html](index.html):

```js
const GAMES = [
  { name: "snake", url: "https://snake.i1.gg", desc: "the classic" },
];
```

- `name` — what shows in the listing
- `url` — the subdomain it links to
- `desc` — optional; right-aligned into a second column

Entries render in array order. With an empty array the page prints
`# nothing here yet` instead of a listing.
