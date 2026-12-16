# Toonari

Kids make printable story books, notebooks, coloring pages. Static, no build, vanilla JS.

## Map
- `index.html` — markup + script tags. `styles.css` — all styles.
- `app.js` — story book maker (core). `home.js` — home screen. `i18n.js` — strings (EN/AR).
- `coloring.js`, `photo-coloring.js` (photo → cartoon coloring, in-browser), `cartoon-me.js`.
- `book-library.js`, `letter-icons.js`, `practice-pages.js`, `name-pages.js`, `stories.js`, `order.js`.
- Files 100–900 lines: grep first, read by range.

## Run
`python -m http.server 5173` → http://localhost:5173

## Token rules
- Reply caveman style by default (skill `caveman`). Code, commands, commits stay normal.
- No preamble, no step recap, no restating the question. Result + any caveat.
- Read only what task needs: `grep -n` / Grep first, then Read with offset+limit. Never Read big data files or images; peek with `head -c 400 FILE`.
- Edit, don't rewrite: smallest Edit that works. Never re-print a whole file.
- Don't re-read a file you just edited or already have in context.
- Batch independent tool calls in one turn.
- Pipe noisy output: `| tail -40`, `| head`, `--quiet`. No full logs.
- Don't explore the repo unprompted; the map above is enough to start.
- Long session → skill `handoff`, then `/clear`.
