# Opening Book

A calm, book-styled chess opening trainer for Hrishaan. It looks like an old library book about chess: cream paper, serif type, handwritten marginal notes, chapter tabs, and a warm wood-and-cream board.

- **No backend, no accounts.** Progress lives in `localStorage` on the device.
- **Installable PWA that works offline.** A service worker precaches the app, fonts, icons and piece art.
- **Mobile-first.** Made for a phone screen; on a wide screen the board sits beside the score sheet.

## What it does

1. **Library** — a table of contents with six chapters and how far you have got in each.
2. **Chapter** — a short introduction for the opening, a side picker (White or Black), a sitting length (5, 8 or 12 of your moves), and every line with its stats.
3. **Drill** — the book plays the opponent's moves and asks you for your side's next move. Tap a piece, then tap its destination. Every move is checked with [chess.js](https://github.com/jhlywa/chess.js).
   - Wrong book move: the board shakes, the book move is named and its squares are marked, and you retry. The wrong move is not played.
   - Illegal destination: tap targets only show legal destinations, and the engine still re-checks every move.
   - Lines are drawn with a gentle random choice: fresh lines and stale lines come up more often, "needs work" lines get a nudge, and the line you just played is avoided when others exist.
4. **Stats per line** — times practised (lines finished), accuracy (moves solved on the first try), current streak (clean first-try moves in a row) and a **Needs work** stamp when accuracy is under 75% after at least five moves.

## The bundled openings

All lines are written as small PGN trees in `src/data/openings.ts` (main line plus branches, each leaf named by a PGN comment). `npm test` checks every move of every line with chess.js.

| # | Chapter | Side written for | Lines |
|---|---------|------------------|-------|
| I | Italian Game (Giuoco Piano) | White | Main line, Close variation 4...Qe7, Two Knights 4.d3, Hungarian 3...Be7 |
| II | London System | White | Main line, 4...Be7, 2...c5, 2...e6 move order |
| III | Ruy Lopez | White | Closed main line, Berlin Defence, Steinitz Defence, Classical 3...Bc5 |
| IV | Sicilian Defence | Black | Najdorf English Attack main line, Scheveningen with g4, Dragon Yugoslav Attack, Sveshnikov, Taimanov |
| V | Caro-Kann Defence | Black | Classical main line, Karpov variation, Advance, Exchange |
| VI | French Defence | Black | Winawer Poisoned Pawn main line, Winawer 7...O-O, Rubinstein, Tarrasch, Advance |

Either side can be drilled in every chapter.

## Run it

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # type-check + production build into dist/ (with service worker)
npm run preview   # serve the production build on http://localhost:3000
```

## Checks

```bash
npm test          # PGN legality + Drill engine sequences (13 checks)
npm run e2e       # real-browser run (needs: npm run preview active + Playwright Chromium)
```

- `scripts/verify.ts` parses every PGN tree, checks the legality of every move of every line with chess.js, checks the stats rules and branch weights, and plays training sequences end to end through the `Drill` engine: Italian as White with wrong moves and retries, illegal attempts, Sicilian as Black, a target spanning two lines, all 52 line-and-side combinations, and the needs-work marker appearing and clearing.
- `scripts/e2e.mjs` drives the built app in headless Chromium at phone size: taps out the full Italian main line as White with a wrong move in the middle, then the Sicilian Najdorf main line as Black, checks stats in `localStorage` after a reload, checks the Needs-work stamp, checks the app reloads and plays a move offline, and checks layout at 390px, 320px and 1280px.

If Chromium is not installed yet: `npx playwright install chromium-headless-shell` (the `e2e` script looks for browsers in `.pw-browsers/`).

## How it is built

- **Vite + React + TypeScript**, no router and no state library.
- `src/engine/pgn.ts` — small PGN variation parser; each root-to-leaf path is one trainable line.
- `src/engine/trainer.ts` — pure `Drill` engine (phases, move checking, stats, weighted line choice). UI timers and rendering live in React components and call into it.
- `src/engine/storage.ts` — safe `localStorage` read/write under `opening-book:progress:v1`.
- `vite-plugin-pwa` — web manifest, icons and a Workbox service worker that precaches everything (app, fonts, pieces, icons).
- Fonts are bundled through `@fontsource` (EB Garamond, IM Fell English, Caveat), so nothing is fetched at runtime.

```
src/
  data/openings.ts        PGN trees and chapter text
  engine/                 pgn.ts, book.ts, trainer.ts, storage.ts
  components/             Board, Library, Chapter, ChapterTabs, DrillView, Ornaments
  App.tsx, main.tsx, styles.css
public/
  pieces/                 Cburnett SVG piece set
  icons/, favicon.svg     app icons (built by scripts/make-icons.mjs)
scripts/
  verify.ts, e2e.mjs, make-icons.mjs
```

## Credits

- Chess rules and move validation: [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause).
- Piece art: Cburnett set by Colin M. L. Burnett, fetched from [lichess-org/lila](https://github.com/lichess-org/lila) (`public/piece/cburnett`); see the upstream repository for its licence.
- Fonts: EB Garamond, IM Fell English and Caveat through Fontsource (SIL Open Font License 1.1).
