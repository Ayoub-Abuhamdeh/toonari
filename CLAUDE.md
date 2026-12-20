# Toonari

Kids make printable story books, notebooks, coloring pages. Static, no build, vanilla JS.

## Map
- `index.html` — markup + script tags. `styles.css` — all styles.
- `app.js` — story book maker (core). `home.js` — home screen. `i18n.js` — strings (EN/AR).
- `coloring.js`, `photo-coloring.js` (photo → cartoon coloring, in-browser), `cartoon-me.js`.
- `book-library.js`, `letter-icons.js`, `practice-pages.js`, `name-pages.js`, `stories.js`, `order.js`.
- `backend/` — backend door. `backend.js` = contract (auth, db, analytics, errors); `adapters/firebase.js` + `adapters/local.js`; `config.js` picks one; `store.js` = `TStore` (sync localStorage/IDB cache ⇄ cloud, chunked). Features never import Firebase.
- `auth-gate.js` — login view + guard. All views except home need sign-in; `route()` asks `Toonari.gate.allow(view)`.
- `owner.js` — `#owner` orders page (status, notes, WhatsApp). Owner = verified email with a doc `admins/{email lowercase}` in Firestore (list kept out of the public repo).
- `my-orders.js` — `#myorders` customer order status (live). `pwa.js` + `sw.js` + `manifest.webmanifest` + `icons/` — install as app. Bump `VERSION` in `sw.js` when caching rules change.
- Selling: `order.js` has Jordan (JD, cash/CliQ) + "Outside Jordan" (USD digital PDF book via PayPal.me link, printed+shipped quoted on WhatsApp), discount codes `coupons/{CODE}`, shop settings `settings/shop` (owner edits in `#owner` ⚙️ tab). Owner tabs: Orders, Stats, Coupons, Shop settings, Errors, Owners.
- `share.js` — share button + referral (`?ref=` → localStorage `toonari-ref`, `Toonari.referral.get()`). `terms.html`, `sitemap.xml`, `og-image.png` for SEO.
- `studio.js` — owner-only `#studio`: customer photos → cartoon story book PDF (+ watermarked preview, WhatsApp delivery text). Photos never leave the device. `pose-sheet.js` = `ToonariPoses.split()`: character sheet image → one page per pose (cut-out or on sheet paper), `pickCover()` picks the cover pose. Studio flow (7 steps): Customer → Characters (numbered cards: 1 = hero `#st-char-pic`, 2-3 = local-AI cast `#st-ai-cast` from ai-tools.js; 🎨 style) → Story (🖥️ AI bar: 💡 ideas, ✨ write, 🪄 fix; paste paragraphs, 📄 `makePages()` = one page per paragraph) → Pictures (🖥️ AI bar: make all missing pages, pose sheet, draw) (one by one 🖼️/Ctrl+V, pose sheet fills waiting pages in order, AI character + sheet prompt; customer photos in a closed box) → Pages list → Cover and preview → Send. Look: theme motifs (`MOTIF`, `sceneBg()` behind cut-out poses, `cornerDecor()`, `bottomDecor()`), cover `subPill()`. 📖 `openFlip()` flip-book, 🎬 `flipVideo()` watermarked page-turn video (MediaRecorder), 📲 `openWhatsApp()` (customer number `S.wa`, passed from Orders). Older notes: "📝 My own story" (pasted text, empty line = new page → `paragraphs()`), per-page `layout` (auto/full/top/bottom/left/right/text, `layoutOf()` + `drawStoryPage()`), words-only pages (`style: "text"`), A4 landscape. `splitStory()` = ✂️ split evenly at sentence ends; AI prompts: character upload (`charPic`, device only), `ART_STYLES`, `promptFor(page, no)` per page (📋), `setPagePicture()` (🖼️ / drop on thumb). `sheetPrompt()` = one prompt for a pose sheet (one pose per page); `addSheet()` fills words pages first, in order. Books autosave on the device in IndexedDB `toonari-studio` (stores `books` + `meta`; `writeProject`/`applyProject`, never uploaded); Ctrl+V / 📋 paste (`incoming()`), 🔧 fix split dialog (`ToonariPoses.split(img, {spread, join, drop})`), ✅ `checkBook()` (runs before PDF), saved stories in localStorage `toonari-studio-stories` ({n} = kid name), 📦 Orders → 🎨 Make in Studio (sessionStorage `toonari-studio-order`). `seasonal.js` home season banner, `wa-float.js` WhatsApp button, `bulk.html` schools, `ideas/` occasion SEO pages (prices typed in by hand).
- `limits.js` — normal users (not owners): `#book` = story book order form (`#story-req`, localStorage `toonari-story-request`, order item `story-request`); free limit 3 prints/PDFs, +3 per confirmed order (TStore `toonari-usage`, wraps `printPages` + `ToonariPDF.share/save`, client-side only); My Shelf "📬 From Toonari" lists `users/{uid}/delivered/{orderId}` (+`parts/{i}` base64 PDF) that Studio 📬 `sendToShelf()` writes; order doc `request` (kid details) → Make in Studio fills name, age, theme, idea (needs order opened via Make in Studio: `S.uid`, `S.orderId`).
- `sample-book.js` — home `#hm-sample` flip-book of `samples/book/{en|ar}-{0..8}.jpg` (made once in Studio with `ToonariStudio.sheets(620, 877)` + ToonArt kid poses). Studio 💾 `saveBackup()` / 📂 `loadBackup()` = all books (blobs as data URLs) + saved stories in one `.toonari` JSON file; newer copy wins on load. Studio 🖨️ Print-shop PDF = `exportPDF(false, btn, true)`: 300 dpi, 3 mm mirrored bleed (`withBleed`), blank pages before the end page to reach a multiple of 4.
- 🖥️ Local AI (owner, own PC, free): `local-ai.js` = `ToonariAI` (Ollama text at 127.0.0.1:11434, ComfyUI pictures at :8188; `ready()`, `chat()`, `image({kind:'edit'|'draw'})` builds Qwen-Image(-Edit) GGUF workflows + `fillDefaults()`, `freeVram()`, `dialog()`, settings pill; only calls localhost when `ownerIsAdmin`). `ai-tools.js` = buttons: Studio ✨ write/🪄 fix story, 🖥️ Make per page, pose sheet, 🎨 draw; Owner ✍️ Draft reply, 📣 Posts tab (`ToonariAITab`). Buttons with class `ai-t`/`ai-i` hidden unless body has `ai-text`/`ai-image` (`css/ai.css`). Studio exposes `ToonariStudio.ai` (incl. `setCover` AI cover = `coverAi`/`S.coverAi`, `coverPage()`, per-page `p.ai` {scene, cast, note, seed, lock, draft} saved with the book). `ai-book.js` = `ToonariBook`: 📝 one-pass scene plan (editable list `#st-ai-plan`), 🗂️ background queue (sound, resume via localStorage `toonari-ai-queue-{projectId}`), ⚡ drafts / 🎲 2 options (device setting `toonari-ai-book`), page ▾ menu (redo with note, new version, other option, final size, 🔒 lock look = extra reference), fixed seed per book, 🖥️ AI cover, 👪 saved families (IndexedDB `toonari-ai-families`), 🚀 whole book. `ai-tools.js` shares helpers as `ToonariAIKit`; 💎 Final polish uses `qwen3:14b`. PC setup: `SETUP-AI.md`, `start-ai.bat` (both kept out of hosting).
- Feature Arabic lives in `i18n/*.ar.js` (pushes to `window.AR_EXTRA`, loaded before i18n.js). Feature CSS in `css/*.css`.
- Saved data: use `TStore.getItem/setItem` for keys in `TStore.keys`, never raw localStorage.
- Firebase project `toonari-kids`: `firestore.rules`, `firebase.json` (auth providers, hosting). Deploy: `npx firebase-tools deploy --only firestore,auth`.
- Dev without Firebase: `?backend=local` (back: `?backend=firebase`).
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
