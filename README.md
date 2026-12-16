# 📚 Toonari

A website where kids create their own custom story books and notebooks — then print them at home.

## Features

- **Story Book Maker** – custom cover (color, sticker or your own picture/drawing, title, author), draw on every page with brush, eraser, fill bucket and emoji stickers, write the story text, add/delete/reorder pages, flip-through preview, print. **📚 Add from library** drops ready-made pages (pictures, ABC, abc, Arabic letters, numbers, photo coloring pages) into the book in tap order, with the word as page text — tap **☑️ Select all** to take a whole set in one click (it flips to Unselect all), **🧹 Clear all picks** to start over, or hold Shift and tap to pick a row of pages. Work autosaves as a draft, a 💡 button gives story ideas, Ctrl+Z undoes drawing.
- **Notebook Maker** – custom cover (name, subject, color, pattern, sticker or your own picture) and inside pages: lined, wide lined, handwriting practice, math grid, dotted, draw + write, or blank. 4–50 pages, A4 or Letter.
- **Coloring Pages** – 9 original pictures (kitty, sea, house, rocket, butterfly, car, snowman, castle, ice cream). Tap shapes to color on screen, print blank or colored, or add the colored picture as a page in your book.
- **Alphabet & number pages** – capital letters A–Z, small letters a–z, Arabic letters أ–ي, numbers 0–10 and Arabic numbers ٠–١٠. Big outlined letter/number to color, a word with a matching picture to color, dashed letters to trace, and things to count.
- **Photo Coloring Book** – upload one or many photos; they are turned into cartoon-style coloring pages (flattened into simple shapes with bold outlines; a Sketch style is also available) right in the browser (nothing is uploaded). Adjust lines per photo, print a coloring book with the kid's name on a colorable cover, or save pages to "My Pictures" (IndexedDB) to color on screen.
- **✨ Cartoon Me** – turn a photo into real cartoon art, in the browser: **Cartoon** (flat cel paint, bold ink outlines), **Pastel** (soft candy colors, colored-pencil lines, paper grain) or **Comic** (black ink, spot blacks, halftone dots); use it as a book cover, a book page, a coloring page, or download it.
- **🪄 Story starters** – 4 ready-made 6-page stories (English or Arabic, boy or girl) with the kid as the hero and pictures to color.
- **🔊 Read to me** – the book preview reads the story out loud.
- **✍️ My Name pages** – coloring and tracing pages made from the kid's name.
- **🛒 Order printed copies** – pick a book, notebook or coloring set, choose size/cover/copies, add delivery details, save the PDF and send the order on WhatsApp or email (no online payment). Shop owner: fill in `ORDER_CONFIG` at the top of `order.js` (WhatsApp number, email, optional prices).
- **English / العربية** – language button in the header; Arabic switches the whole site to right-to-left.
- **Dark / light theme** – follows the device, and remembers the choice.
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
- `letter-icons.js` – line-art pictures for the letter pages
- `coloring.js` – coloring page art (SVG) + tap-to-fill, print, add-to-book
- `photo-coloring.js` – photo → line art, coloring book maker, on-screen fill for photo pages
- `book-library.js` – "Add from library" picker in the book maker
- `cartoon-me.js` – Cartoon Me
- `stories.js` – story starters
- `name-pages.js` – My Name coloring set
- `order.js` – order page (**set `ORDER_CONFIG` here**)
- `i18n.js` – English/Arabic texts and the theme/language buttons
- `app.js` – app logic (routing, drawing canvas, notebook SVG pages, printing, storage)

> When you change a CSS/JS file, bump the `?v=` number on all links in `index.html` so browsers load the new file.

## Landing page and practice pages
- `home.js` – landing page life: tilted book pages, waving cartoon kid, word ribbon, peek-inside grid, scroll reveals, parallax, first-visit intro, night-sky stars in dark mode.
- `practice-pages.js` – 🧩 Practice set in Coloring: trace shapes and lines, dot-to-dot, three mazes, count and color, finish the pattern, big and small. Link: `#practice`.

## Accounts and backend
- Home is open; every other page needs sign-in (Google or email + password). Built in `auth-gate.js`.
- All backend calls go through `Toonari.backend` (`backend/backend.js`). Firebase lives only in `backend/adapters/firebase.js`. To move to another backend, write a new adapter with the same methods and set `backend` in `backend/config.js`.
- Saved books, drafts, coloring, names and My Pictures sync to the account (`backend/store.js`); the browser keeps a fast offline copy. Books made before accounts existed move into the account on first sign-in. Signing out clears them from the device.
- **Owner page** `#owner` (account menu → 📦 Orders, shown only to the owner): all orders, filter by status, change status, private notes, WhatsApp/call the customer. Owners = Google/verified emails listed in Firestore `admins` (one doc per email, id = the email in lowercase). Add or remove an owner there in the Firebase console.
- **My orders** `#myorders` (account menu): parents see their orders and live status (Received → Confirmed → Printing → Delivered).
- Owner page **Export** downloads the orders on screen as a CSV (opens in Excel/Sheets, Arabic safe).
- Email + password accounts must confirm their email before using the site or ordering. Google accounts are already confirmed.
- **Install as app**: `manifest.webmanifest`, `icons/`, `sw.js` (offline copy, faster loads), `pwa.js` (Install button in the account menu; iPhone gets “Share → Add to Home Screen” help).
- Orders are also saved to Firestore `orders` (with the WhatsApp text). Client errors go to Firestore `errors` and to Analytics as `exception` (web has no Crashlytics).
- Firebase project: `toonari-kids`. Rules: `firestore.rules`. Deploy: `npx firebase-tools deploy --only firestore,auth`.
- Local dev without Firebase: open `/?backend=local` (fake accounts in this browser). `/?backend=firebase` to go back.
- New site domain? Add it in Firebase console → Authentication → Settings → Authorized domains, or sign-in fails there.
