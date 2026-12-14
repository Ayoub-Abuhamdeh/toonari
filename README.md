# 📚 Toonari

A website where kids create their own custom story books and notebooks — then print them at home.

## Features

- **Story Book Maker** – custom cover (color, sticker, title, author), draw on every page with brush, eraser, fill bucket and emoji stickers, write the story text, add/delete/reorder pages, flip-through preview, print. Work autosaves as a draft, a 💡 button gives story ideas, Ctrl+Z undoes drawing.
- **Notebook Maker** – custom cover (name, subject, color, pattern, sticker) and inside pages: lined, wide lined, handwriting practice, math grid, dotted, draw + write, or blank. 4–50 pages, A4 or Letter.
- **My Shelf** – saved books (stored in the browser's localStorage).

## Run locally

No build step. Serve the folder with any static server:

```bash
python -m http.server 5173
```

Then open http://localhost:5173.

> Tip: when printing, turn on **Background graphics** so cover colors print.

## Files

- `index.html` – all views
- `styles.css` – styles + print layout
- `app.js` – app logic (routing, drawing canvas, notebook SVG pages, printing, storage)
