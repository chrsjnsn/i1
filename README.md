# i1

A little pixel arcade. Walk around the room, step up to a machine, play.

Static files, no build step, no dependencies. Live at <https://i1.gg> - Vercel project
`i1`, auto-deploying from `main`.

## Running it

The pages use JavaScript modules, so open them through a server, not from the file system:

```sh
python3 -m http.server 4173
```

## Layout

- `index.html`, `lib/lobby.js` - the arcade room, plus a plain list of games
- `lib/games.js` - the list of games; everything else reads from it
- `lib/shell.js` - shared game page: HUD, scaling, title/pause/game-over panels, keyboard,
  on-screen controls, swipes, saved best scores
- `lib/sprites.js`, `lib/font.js`, `lib/sound.js`, `lib/cards.js` - drawing, text, sound, cards
- `<game>/game.js` - one file per game

There is one version of the site for every device. The room lays itself out from the window's
shape, and touch devices get tap-to-walk and on-screen controls.

## Adding a game

1. Add an entry to `lib/games.js`. The room lays out in rows of four (two on phones).
2. Copy an existing game's `index.html` into a folder named after the `id`, and change the
   title, description and script path.
3. Write `game.js` with a `run({ ... })` call. The options are listed at the top of
   `lib/shell.js`; `snake/game.js` is the shortest example.
4. Optional: add a small animation for the machine's screen in `lib/minis.js`.

## Names and rules

Game rules are free to reuse, but names, art, sounds and distinctive looks are not. Keep new
games original in those respects: Cheese Chase has its own characters and generated mazes, and
Crate Stack its own board size, pieces and look.

## Font

`lib/i1-pixel.ttf` is generated from the glyphs in `lib/font.js`. After editing one, run
`node tools/build-font.mjs`.
