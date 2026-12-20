/* =========================================================
   Toonari – 🖥️ Local AI book pipeline (owner only, Studio)
   📝 Plan scenes   one text-AI pass for the whole book → what each page shows
                    (editable list), so pictures are then drawn back to back
                    with no model swap between pages
   🗂️ Queue         pictures are drawn one after another in the background,
                    with a sound when each is done; resumes after a refresh
   ⚡ Quick drafts  small fast pictures, ⬆️ Make final size later
   🎲 2 options     two versions a page, 🔁 swap
   ✏️ Redo w/ note  "make Omar smaller" → only that page again
   🔒 Lock look     an approved page is sent as an extra reference
   🎯 Fixed seed    per book, so redraws keep the same style
   🖥️ AI cover      all characters on the cover
   👪 Families      save the characters (+ photos) for repeat customers
   🚀 Whole book    story → pages → plan → pictures → cover in one press
   Needs ai-tools.js (ToonariAIKit), local-ai.js (ToonariAI), studio.js.
   ========================================================= */
(function (w) {
  "use strict";
  const K = () => w.ToonariAIKit, AI = () => w.ToonariAI, ST = () => w.ToonariStudio;
  const T = (en, ar) => (document.documentElement.lang === "ar" ? ar : en);
  const say = (m) => (typeof toast === "function" ? toast(m) : console.log(m));
  const $ = (s) => document.querySelector(s);
  const S = () => ST().state;
  const SIZE = { final: [1344, 960], draft: [768, 544], cover: [1344, 832] };

  /* ---------------- device settings (this PC) ---------------- */
  const OPT_KEY = "toonari-ai-book";
  const opts = () => { try { return Object.assign({ drafts: false, two: false }, JSON.parse(localStorage.getItem(OPT_KEY) || "{}")); } catch { return { drafts: false, two: false }; } };
  const setOpt = (k, v) => { const o = opts(); o[k] = v; try { localStorage.setItem(OPT_KEY, JSON.stringify(o)); } catch { /* ignore */ } };

  /* ---------------- 🎯 seeds: fixed per book, one per page ---------------- */
  function bookSeed() {
    const id = String(S().projectId || "book");
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % 1e9;
  }
  const pageSeed = (p) => (p.ai && p.ai.seed) || bookSeed() + (S().pages.indexOf(p) + 1) * 7919;
  const ai = (p) => (p.ai = p.ai || { scene: "", cast: [], note: "", seed: 0, lock: false, draft: false });

  /* ---------------- 📝 plan: one text pass for the whole book ---------------- */
  async function planBook(pages) {
    const k = K(), h = k.hero();
    await k.castLoad();
    const others = k.castNamed();
    const list = others.map((c, i) => `C${i + 1} = ${c.name}${k.castDesc(c) ? " (" + k.castDesc(c) + ")" : ""}`).join("; ");
    const texts = pages.map((p, i) => `${i + 1}. ${k.stripRef(p.text).slice(0, 400)}`).join("\n");
    let rows = [];
    try {
      const out = await AI().chat({
        temp: 0.3, json: true,
        system: "You are an art director for children's picture books. You plan one illustration per page. Reply in JSON only.",
        prompt: `Hero: a ${h.age}${h.kid}${S().name ? " named " + S().name : ""}${S().nameAr ? " (" + S().nameAr + ")" : ""}.\n${others.length ? `Other main characters: ${list}. Their names may be written in Arabic in the story.\n` : ""}Pages (text may be Arabic):\n${texts}\n\nFor EACH page, describe the single most important moment as one illustration, in English, max 45 words: where it happens, what the hero is doing and feeling, every other character, animal or object the text mentions and what they do. No names: say "the ${h.kid}"${others.length ? " and, for the other main characters, their role" : ""}. Keep places and clothes consistent from page to page.${others.length ? ` For each page also list which of ${others.map((_, i) => "C" + (i + 1)).join(", ")} are in the moment (named, or included by "they", "together", "everyone").` : ""}\nReply exactly: {"pages": [{"scene": "..."${others.length ? ', "cast": ["C1"]' : ""}}]} with ${pages.length} items in page order.`,
      });
      rows = JSON.parse(out).pages || [];
    } catch { rows = []; }
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i], r = rows[i] || {}, a = ai(p);
      let scene = k.stripRef(r.scene || ""), present = (r.cast || []).map((x) => String(x).toUpperCase());
      if (!scene) { const one = await k.sceneFor(p, i ? pages[i - 1].text : ""); scene = one.scene; present = one.cast.map((c) => "C" + (others.indexOf(c) + 1)); }
      const on = others.filter((c, j) => k.onPage(c, p.text, present.includes("C" + (j + 1))));
      a.scene = scene || k.stripRef(p.text).slice(0, 300);
      a.cast = on.map((c) => k.shortName(c));
    }
    ST().ai.save();
    paintPlan();
  }

  function paintPlan() {
    const box = $("#st-ai-plan");
    if (!box || !ST()) return;
    const k = K(), pages = S().pages, others = k ? k.castNamed() : [];
    if (!pages.length) { box.innerHTML = `<p class="muted">${T("Make the pages first (step 3 → 📄 Make pages).", "اصنع الصفحات أولًا (الخطوة 3 ← 📄 اصنع الصفحات).")}</p>`; return; }
    const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    box.innerHTML = `
      <p class="muted">${T("What each page will show. Fix anything, then press 🖥️ Make all missing pages.", "ماذا ستُظهر كل صفحة. عدّل ما تريد، ثم اضغط 🖥️ اصنع كل الصفحات الناقصة.")}</p>
      <ol class="st-plan-list">${pages.map((p, i) => {
        const a = p.ai || {};
        return `<li data-pid="${p.id}">
          <div class="st-plan-head"><b>${T("Page", "صفحة")} ${i + 1}</b>${p.style !== "text" ? ` <span class="muted">✅ ${T("has a picture", "فيها صورة")}</span>` : ""}
            <button type="button" class="cbtn cbtn-white st-small st-plan-make">🖥️ ${T("Make", "اصنع")}</button></div>
          <p class="muted st-plan-text" dir="auto">${esc(k.stripRef(p.text).slice(0, 160))}</p>
          <textarea class="st-plan-scene" rows="2" dir="auto" placeholder="${T("Not planned yet: press 📝 Plan scenes", "لم تُخطط بعد: اضغط 📝 خطط المشاهد")}">${esc(a.scene)}</textarea>
          ${others.length ? `<div class="st-plan-cast">${others.map((c) => `<label><input type="checkbox" class="st-plan-who" value="${esc(k.shortName(c))}"${(a.cast || []).includes(k.shortName(c)) ? " checked" : ""}/> ${esc(k.shortName(c))}</label>`).join("")}</div>` : ""}
          ${a.note ? `<p class="muted">✏️ ${esc(a.note)}</p>` : ""}
        </li>`;
      }).join("")}</ol>`;
  }
  document.addEventListener("input", (e) => {
    const li = e.target.closest("#st-ai-plan li[data-pid]");
    if (!li) return;
    const p = S().pages.find((q) => q.id === li.dataset.pid);
    if (!p) return;
    if (e.target.classList.contains("st-plan-scene")) ai(p).scene = e.target.value;
    clearTimeout(paintPlan._t); paintPlan._t = setTimeout(() => ST().ai.save(), 500);
  });
  document.addEventListener("change", (e) => {
    if (e.target.classList.contains("st-plan-who")) {
      const li = e.target.closest("li[data-pid]"), p = S().pages.find((q) => q.id === li.dataset.pid);
      if (!p) return;
      ai(p).cast = [...li.querySelectorAll(".st-plan-who:checked")].map((x) => x.value);
      ST().ai.save();
    }
    if (e.target.id === "st-ai-drafts") setOpt("drafts", e.target.checked);
    if (e.target.id === "st-ai-two") setOpt("two", e.target.checked);
  });

  /* ---------------- one picture ---------------- */
  function lockedPage(except) {
    return S().pages.find((q) => q !== except && q.ai && q.ai.lock && q.file);
  }
  /* ---------------- 🎬 the picture prompt ----------------
   * Tested on the RTX 4060 with Qwen-Image-Edit (Dec 2026): a short "art director" brief
   * (camera, who is who, size, style) gives cleaner full-scene pages than a long list of rules.
   * Characters with no photo get fixed looks (written once, saved), so they stay the same on every page.
   */
  const heroKey = () => `toonari-ai-hero-looks-${S().projectId || "book"}`;
  async function looksFor(list) {
    const k = K(), need = list.filter((c) => !c.looks);
    if (!need.length) return;
    const ask = need.map((c, i) => `${i + 1}. ${c.kid ? c.kid : (c.role || "a character")}${c.age ? ", " + c.age : ""}`).join("\n");
    try {
      const r = JSON.parse(await AI().chat({ json: true, temp: 0.7, prompt: `Give each children's book character a simple, memorable look an illustrator can repeat on every page: hair (color, length, style), skin tone, and one outfit with one clear color each. Max 20 words each, English, no names.\n${ask}\nReply exactly: {"looks": ["...", "..."]}` }));
      need.forEach((c, i) => { const l = String((r.looks || [])[i] || "").trim(); if (l) c.looks = l; });
      for (const c of need) if (c.save) await c.save(c.looks);
    } catch { /* a look is nice to have, never block the picture */ }
  }
  const sizeLine = (heroAge, c) => {
    const a = parseInt(c.age, 10), h = parseInt(heroAge, 10);
    if (!(a >= 0)) return "";
    if (a >= 16) return "an adult, much taller than the children";
    if (h > 0 && a < h) return a <= 1 ? "a baby" : `smaller than the hero, about ${Math.round(Math.min(0.95, Math.max(0.5, (a + 3) / (h + 3))) * 100 / 5) * 5}% of the hero's height`;
    if (h > 0 && a > h) return "a little taller than the hero";
    return "";
  };
  /** who is in the picture: refs (photos in order) + text lines for the prompt */
  async function castBrief(onlyNames, { cover = false } = {}) {
    const k = K(), st = ST().ai, h = k.hero(), char = st.character();
    await k.castLoad();
    const all = k.castNamed(), others = onlyNames ? all.filter((c) => onlyNames.includes(k.shortName(c))) : all;
    const withPhoto = others.filter((c) => c.photo).slice(0, char ? 2 : 3);
    const noPhoto = others.filter((c) => !withPhoto.includes(c));
    const heroAge = S().age;
    // fixed looks: hero with no photo + characters with no photo
    let heroLooks = "";
    try { heroLooks = localStorage.getItem(heroKey()) || ""; } catch { /* ignore */ }
    const todo = noPhoto.map((c) => ({ role: c.role, age: k.ageText(c), looks: c.looks, save: (l) => k.castSetLooks(c, l) }));
    if (!char) todo.unshift({ kid: `${h.age}${h.kid}`, looks: heroLooks, save: (l) => { try { localStorage.setItem(heroKey(), l); } catch { /* ignore */ } } });
    await looksFor(todo);
    if (!char) heroLooks = todo.shift().looks || "";
    const refs = [...(char ? [char] : []), ...withPhoto.map((c) => c.photo)];
    const lines = [];
    const heroWho = `the ${h.kid}`;
    if (char) lines.push(`The hero is the ${h.kid} from picture 1: keep ${h.her} face, hairstyle, hair color, skin tone and clothes exactly${heroAge ? `, as a ${heroAge}-year-old` : ""}${cover ? ", in the front and center" : ""}.`);
    else lines.push(`The hero is a ${h.age}${h.kid}${heroLooks ? ": " + heroLooks : ""}${cover ? ", in the front and center" : ""}.`);
    withPhoto.forEach((c, j) => {
      const size = sizeLine(heroAge, c);
      lines.push(`${c.role ? `The hero's ${c.role}` : "Another main character"} is the person from picture ${j + (char ? 2 : 1)}: keep their face, hair, skin tone and clothes exactly${k.ageText(c) ? `, drawn as ${k.ageText(c)}` : ""}${size ? ", " + size : ""}.`);
    });
    noPhoto.forEach((c) => {
      const size = sizeLine(heroAge, c);
      lines.push(`${c.role ? `The hero's ${c.role}` : "Another main character"}${k.ageText(c) ? `, ${k.ageText(c)}` : ""}${size ? `, ${size}` : ""}${c.looks ? ": " + c.looks : ""}.`);
    });
    return { refs, lines, count: 1 + others.length, heroWho };
  }
  const camera = (n) => n > 1
    ? `Camera: wide shot at the children's eye level, all ${n} characters fully visible head to toe, placed slightly off-center, clear simple background with a few details from the scene.`
    : "Camera: medium-wide shot at the child's eye level, the hero fully visible head to toe, placed slightly off-center, clear simple background with a few details from the scene.";
  const LOOK = (k) => `Art style: ${k.styleOf()}. Soft warm light, clean shapes, expressive happy faces, natural grounded poses, appealing proportions for a kids' book.`;

  async function drawPage(p, { draft = opts().drafts, onStep = () => {} } = {}) {
    const k = K(), st = ST().ai;
    const a = ai(p);
    if (!a.scene) {
      onStep(T("Reading the page…", "نقرأ الصفحة…"));
      const i = S().pages.indexOf(p), one = await k.sceneFor(p, i > 0 ? S().pages[i - 1].text : "");
      a.scene = one.scene || k.stripRef(p.text).slice(0, 300);
      a.cast = one.cast.map((c) => k.shortName(c));
    }
    const b = await castBrief(a.cast || []);
    const refs = b.refs.slice();
    const lock = lockedPage(p);
    let lockNo = 0;
    if (lock && refs.length < 3) { refs.push(lock.file); lockNo = refs.length; }
    const prompt = [
      `A page from a children's picture book. ${a.scene}`,
      camera(b.count),
      ...b.lines,
      lockNo ? `Picture ${lockNo} is an earlier page of this same book: match its drawing style, colors and outfits exactly, but draw this new moment.` : "",
      a.note ? `Change requested: ${a.note}` : "",
      LOOK(k),
      "One single illustration. No text, no letters, no speech bubbles, no frame.",
    ].filter(Boolean).join("\n");
    a.prompt = prompt;
    const [pw, ph] = draft ? SIZE.draft : SIZE.final;
    const seed = pageSeed(p);
    const make = (sd, tag) => AI().image({ kind: refs.length ? "edit" : "draw", photo: refs[0], photos: refs.slice(1), prompt, fresh: true, w: pw, h: ph, seed: sd, onStep: (m) => onStep(tag + m) });
    const two = opts().two;
    const first = await make(seed, two ? "1/2 · " : "");
    await st.setPicture(p.id, k.asFile(first, "ai-page.png"));
    a.draft = draft;
    if (two) { p._alt = k.asFile(await make(seed + 1, "2/2 · "), "ai-page-2.png"); p._altSeed = seed + 1; }
    ST().ai.save();
  }

  async function drawCover(onStep = () => {}) {
    const k = K(), st = ST().ai;
    const b = await castBrief(null, { cover: true });
    const story = k.stripRef(String(S().story || "")).slice(0, 500);
    const prompt = [
      `The front cover of a children's picture book${S().title ? ` called "${S().title}"` : ""}: all the main characters together, happy, looking at the reader, in a magical setting that fits this story: ${story}`,
      `Camera: wide shot, ${b.count > 1 ? "all characters" : "the hero"} fully visible, grouped in the lower two thirds; plain sky or soft empty space in the top third for the title.`,
      ...b.lines,
      LOOK(k) + " Bright and inviting.",
      "One single illustration. No text, no letters, no title, no frame.",
    ].join("\n");
    const [cw, chh] = SIZE.cover;
    const blob = await AI().image({ kind: b.refs.length ? "edit" : "draw", photo: b.refs[0], photos: b.refs.slice(1), prompt, fresh: true, w: cw, h: chh, seed: bookSeed() + 1, onStep });
    await st.setCover(k.asFile(blob, "ai-cover.png"));
  }

  /* ---------------- 🗂️ queue: one picture after another, in the background ---------------- */
  const Q = { jobs: [], running: null, stop: false };
  const qKey = () => `toonari-ai-queue-${S().projectId || "book"}`;
  const qSave = () => { try { localStorage.setItem(qKey(), JSON.stringify(Q.jobs.map(({ id, mode }) => ({ id, mode })))); } catch { /* ignore */ } };
  function enqueue(id, mode = "page") {
    if (Q.jobs.some((j) => j.id === id && j.mode === mode) || (Q.running && Q.running.id === id && Q.running.mode === mode)) return;
    Q.jobs.push({ id, mode }); qSave(); paintQueue(); runQueue();
  }
  async function runQueue() {
    if (Q.running) return;
    Q.stop = false;
    while (Q.jobs.length && !Q.stop) {
      const job = Q.jobs.shift(); Q.running = job; qSave(); paintQueue();
      try {
        if (job.mode === "cover") await drawCover((m) => paintQueue(m));
        else {
          const p = S().pages.find((q) => q.id === job.id);
          if (!p) continue;
          await drawPage(p, { draft: job.mode === "final" ? false : opts().drafts, onStep: (m) => paintQueue(m) });
        }
        beep(false);
      } catch (e) { say("⚠️ " + (e.message || e)); if (/not running|cancelled|Stopped/i.test(String(e.message))) Q.stop = true; }
      Q.running = null; paintQueue();
    }
    Q.running = null; qSave(); paintQueue();
    if (!Q.jobs.length) { beep(true); paintPlan(); }
  }
  function paintQueue(step = "") {
    const bar = $("#st-ai-queue");
    if (!bar) return;
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(qKey()) || "[]"); } catch { /* ignore */ }
    const label = (j) => (j.mode === "cover" ? T("cover", "الغلاف") : `${T("page", "صفحة")} ${S().pages.findIndex((q) => q.id === j.id) + 1}`);
    if (Q.running) {
      bar.classList.remove("hidden");
      bar.innerHTML = `⏳ <b>${label(Q.running)}</b> ${step ? "· " + step : ""}${Q.jobs.length ? ` · ${Q.jobs.length} ${T("waiting", "بالانتظار")}` : ""} <button type="button" class="cbtn cbtn-white st-small st-q-stop">⏹ ${T("Stop after this", "توقف بعد هذه")}</button>`;
    } else if (saved.length) {
      bar.classList.remove("hidden");
      bar.innerHTML = `⏸ ${saved.length} ${T("pictures were waiting", "صور كانت بالانتظار")} <button type="button" class="cbtn cbtn-grape st-small st-q-resume">▶️ ${T("Resume", "تابع")}</button> <button type="button" class="cbtn cbtn-white st-small st-q-clear">✖ ${T("Clear", "امسح")}</button>`;
    } else { bar.classList.add("hidden"); bar.innerHTML = ""; }
  }
  /** a short sound when a picture is done (a 2-note chime when the queue is empty) */
  function beep(done) {
    try {
      const ctx = new (w.AudioContext || w.webkitAudioContext)();
      (done ? [660, 880] : [740]).forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f; o.type = "sine";
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
        g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.25);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.3);
      });
      setTimeout(() => ctx.close(), 1200);
    } catch { /* no sound */ }
  }

  /* ---------------- actions ---------------- */
  async function planAll(btn) {
    const pages = S().pages;
    if (!pages.length) return say(T("Press 📄 Make pages first", "اضغط 📄 اصنع الصفحات أولًا"));
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = T("⏳ Planning…", "⏳ نخطط…");
    try { await planBook(pages); $("#st-ai-planbox").open = true; say(T("📝 Scenes planned: check them, then 🖥️ Make all missing pages", "📝 تم التخطيط: راجعها، ثم 🖥️ اصنع كل الصفحات الناقصة")); }
    catch (e) { say("⚠️ " + (e.message || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  async function makeAll(btn) {
    const pages = S().pages, todo = pages.filter((p) => p.style === "text");
    if (!pages.length) return say(T("Press 📄 Make pages first", "اضغط 📄 اصنع الصفحات أولًا"));
    if (!todo.length) return say(T("Every page has a picture ✅", "كل الصفحات فيها صور ✅"));
    const need = todo.filter((p) => !(p.ai && p.ai.scene));
    if (need.length) {
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = T("⏳ Planning scenes…", "⏳ نخطط المشاهد…");
      try { await planBook(need); } catch (e) { say("⚠️ " + (e.message || e)); }
      btn.disabled = false; btn.textContent = label;
    }
    todo.forEach((p) => enqueue(p.id, "page"));
    say(T(`🗂️ ${todo.length} pictures in the queue. Keep working: you'll hear a sound for each.`, `🗂️ ${todo.length} صور في الدور. تابع عملك: ستسمع صوتًا لكل صورة.`));
  }
  function redo(p) {
    AI().dialog({
      title: T("✏️ Redo with a note", "✏️ أعد مع ملاحظة"),
      intro: T("Only this page is drawn again, with your note.", "تُرسم هذه الصفحة فقط من جديد مع ملاحظتك."),
      fields: [{ id: "note", label: T("What to change", "ماذا نغيّر"), type: "textarea", rows: 2, value: (p.ai && p.ai.note) || "" },
        { id: "scene", label: T("What the page shows (optional edit)", "ماذا تُظهر الصفحة (تعديل اختياري)"), type: "textarea", rows: 3, value: (p.ai && p.ai.scene) || "" }],
      runLabel: T("🖥️ Redo this page", "🖥️ أعد هذه الصفحة"),
      run: async (v) => { const a = ai(p); a.note = v.note.trim(); if (v.scene.trim()) a.scene = v.scene.trim(); ST().ai.save(); enqueue(p.id, "page"); return T("Added to the queue ✅ You can close this.", "أضيفت إلى الدور ✅ يمكنك الإغلاق."); },
    });
  }
  async function swapAlt(p) {
    if (!p._alt) return say(T("No other option yet: turn on 🎲 2 options a page, then make the page", "لا يوجد خيار آخر بعد: فعّل 🎲 خياران للصفحة ثم اصنع الصفحة"));
    const cur = p.file, curSeed = pageSeed(p);
    await ST().ai.setPicture(p.id, p._alt);
    ai(p).seed = p._altSeed;
    p._alt = cur; p._altSeed = curSeed;
    ST().ai.save();
  }
  function toggleLock(p) {
    if (!p.file) return say(T("Make or add this page's picture first", "اصنع صورة هذه الصفحة أولًا"));
    const on = !(p.ai && p.ai.lock);
    S().pages.forEach((q) => q.ai && (q.ai.lock = false));
    ai(p).lock = on;
    ST().ai.save();
    say(on ? T("🔒 Other pages will copy this page's look", "🔒 باقي الصفحات ستنسخ شكل هذه الصفحة") : T("🔓 Look unlocked", "🔓 تم إلغاء القفل"));
  }

  /* ---------------- 🚀 the whole book ---------------- */
  async function wholeBook(btn) {
    const st = S(), k = K();
    if (!String(st.name || "").trim()) { $("#st-kid") && $("#st-kid").focus(); return say(T("Type the kid's name first", "اكتب اسم الطفل أولًا")); }
    if (Q.running) return say(T("Pictures are still being made: wait or ⏹ stop first", "الصور ما زالت تُصنع: انتظر أو أوقفها أولًا"));
    const label = btn.textContent, set = (m) => (btn.textContent = "⏳ " + m);
    btn.disabled = true;
    try {
      const story = String(st.story || "").trim();
      if (!story || story.split(/\n\s*\n/).length < 3) {
        let idea = story || String(st.charNotes || "").trim();
        if (!idea) { set(T("Thinking of an idea…", "نفكر في فكرة…")); const ideas = await k.getIdeas({ lang: st.lang }); idea = `${ideas[0].title}: ${ideas[0].idea}`; }
        set(T("Writing the story…", "نكتب القصة…"));
        const txt = await k.writeStory({ name: (st.lang === "ar" && st.nameAr) || st.name, age: st.age, hero: st.girl ? "girl" : "boy", lang: st.lang, pages: 8, idea });
        ST().ai.setStory(txt);
      }
      set(T("Making pages…", "نصنع الصفحات…"));
      ST().ai.makePages();
      await new Promise((r) => setTimeout(r, 300));
      set(T("Planning scenes…", "نخطط المشاهد…"));
      await planBook(S().pages);
      S().pages.filter((p) => p.style === "text").forEach((p) => enqueue(p.id, "page"));
      enqueue("cover", "cover");
      say(T("🚀 Story and plan ready. Pictures and cover are in the queue: check the story while they draw.", "🚀 القصة والخطة جاهزتان. الصور والغلاف في الدور: راجع القصة أثناء الرسم."));
    } catch (e) { say("⚠️ " + (e.message || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }

  /* ---------------- 👪 saved families (this PC) ---------------- */
  function famDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("toonari-ai-families", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("families", { keyPath: "id" });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function famAll() {
    try {
      const db = await famDb();
      return await new Promise((res) => { const q = db.transaction("families").objectStore("families").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); });
    } catch { return []; }
  }
  async function paintFamilies() {
    const sel = $("#st-ai-family");
    if (!sel) return;
    const list = (await famAll()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    sel.innerHTML = `<option value="">${T("Pick a family…", "اختر عائلة…")}</option>` + list.map((f) => `<option value="${f.id}">${String(f.label).replace(/</g, "&lt;")}</option>`).join("");
    sel.dataset.painted = "1";
  }
  async function famSave() {
    const st = S(), k = K();
    if (!String(st.name || "").trim()) return say(T("Type the kid's name first", "اكتب اسم الطفل أولًا"));
    await k.castLoad();
    const cast = k.castSnapshot();
    const label = [st.name, ...cast.map((c) => c.name.split(/[\/,،|]/)[0].trim())].filter(Boolean).join(" + ");
    const rec = { id: "f" + label.toLowerCase().replace(/\s+/g, "-").slice(0, 40), label, updated: Date.now(),
      hero: { name: st.name, nameAr: st.nameAr || "", age: st.age || "", girl: !!st.girl, photo: ST().ai.character() || null }, cast };
    try { const db = await famDb(); db.transaction("families", "readwrite").objectStore("families").put(rec); } catch { return say(T("Could not save", "لم نستطع الحفظ")); }
    say(T(`👪 Saved: ${label}`, `👪 تم الحفظ: ${label}`));
    setTimeout(paintFamilies, 200);
  }
  async function famLoad(id) {
    const f = (await famAll()).find((x) => x.id === id);
    if (!f) return;
    const setInput = (sel, v) => { const el = $(sel); if (el) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } };
    setInput("#st-kid", f.hero.name || ""); setInput("#st-kid-ar", f.hero.nameAr || ""); setInput("#st-age", f.hero.age || "");
    const chips = $("#st-girl") && $("#st-girl").children;
    if (chips && chips.length >= 2) chips[f.hero.girl ? 1 : 0].click();
    if (f.hero.photo) ST().ai.setCharacter(new File([f.hero.photo], "hero.png", { type: f.hero.photo.type || "image/png" }));
    await K().castReplace(f.cast || []);
    say(T(`👪 ${f.label} loaded`, `👪 حُمّلت ${f.label}`));
  }
  async function famDel(id) {
    if (!id) return;
    try { const db = await famDb(); db.transaction("families", "readwrite").objectStore("families").delete(id); } catch { /* ignore */ }
    setTimeout(paintFamilies, 200);
  }

  /* ---------------- how this book is made: local AI or other tools (this PC remembers) ---------------- */
  const MODE_KEY = "toonari-studio-mode";
  let aiOn = { text: false, image: false };
  const getMode = () => { try { return localStorage.getItem(MODE_KEY) || ""; } catch { return ""; } };
  function applyMode(m) {
    const mode = m || getMode() || (aiOn.image ? "local" : "tools");
    document.body.classList.toggle("st-mode-local", mode === "local");
    document.body.classList.toggle("st-mode-tools", mode === "tools");
    document.querySelectorAll(".st-mode-card").forEach((c) => { const on = c.dataset.mode === mode; c.classList.toggle("active", on); c.setAttribute("aria-checked", on); });
    const st = $("#st-mode-status");
    if (st) {
      st.textContent = aiOn.text && aiOn.image ? T("Ready: text and pictures", "جاهز: النص والصور")
        : aiOn.text ? T("Text ready, pictures not running", "النص جاهز، الصور لا تعمل")
        : T("Not running on this PC", "لا يعمل على هذا الجهاز");
      st.classList.toggle("ok", aiOn.text && aiOn.image);
    }
  }
  document.addEventListener("toonari-ai", (e) => { aiOn = e.detail || aiOn; applyMode(); });
  document.addEventListener("click", (e) => {
    const c = e.target.closest(".st-mode-card");
    if (!c) return;
    try { localStorage.setItem(MODE_KEY, c.dataset.mode); } catch { /* ignore */ }
    applyMode(c.dataset.mode);
  });

  /* ---------------- clicks + painting on Studio redraws ---------------- */
  document.addEventListener("click", (e) => {
    if (!AI() || !K() || !ST()) return;
    const t = e.target;
    const card = t.closest("[data-id]"), page = card && S().pages.find((q) => q.id === card.dataset.id);
    const close = () => { const d = t.closest("details.st-ai-more"); if (d) d.open = false; };
    if (t.closest("#st-ai-plan-btn")) planAll(t.closest("button"));
    else if (t.closest("#st-ai-all")) makeAll(t.closest("button"));
    else if (t.closest("#st-ai-cover")) { enqueue("cover", "cover"); say(T("🖥️ Cover added to the queue", "🖥️ أضيف الغلاف إلى الدور")); }
    else if (t.closest("#st-ai-whole")) wholeBook(t.closest("button"));
    else if (t.closest("#st-ai-family-save")) famSave();
    else if (t.closest("#st-ai-family-del")) famDel($("#st-ai-family").value);
    else if (t.closest(".st-q-stop")) { Q.stop = true; Q.jobs = []; qSave(); say(T("⏹ Stopping after this picture", "⏹ نتوقف بعد هذه الصورة")); }
    else if (t.closest(".st-q-resume")) { let saved = []; try { saved = JSON.parse(localStorage.getItem(qKey()) || "[]"); } catch { /* ignore */ } saved.forEach((j) => enqueue(j.id, j.mode)); }
    else if (t.closest(".st-q-clear")) { Q.jobs = []; qSave(); paintQueue(); }
    else if (t.closest(".st-plan-make")) { const li = t.closest("li[data-pid]"); enqueue(li.dataset.pid, "page"); }
    else if (page && t.closest(".st-ai-make")) enqueue(page.id, "page");
    else if (page && t.closest(".st-ai-redo")) { close(); redo(page); }
    else if (page && t.closest(".st-ai-again")) { close(); ai(page).seed = Math.floor(Math.random() * 1e9); enqueue(page.id, "page"); }
    else if (page && t.closest(".st-ai-alt")) { close(); swapAlt(page); }
    else if (page && t.closest(".st-ai-final")) { close(); enqueue(page.id, "final"); }
    else if (page && t.closest(".st-ai-lock")) { close(); toggleLock(page); }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "st-ai-family" && e.target.value) famLoad(e.target.value); });
  // Studio redraws its steps: fill our parts again (plan, queue, options, families, card marks)
  new MutationObserver(() => {
    if (!ST()) return;
    const mc = $("#st-mode");
    if (mc && !mc.dataset.p) { mc.dataset.p = "1"; applyMode(); }
    const plan = $("#st-ai-plan");
    if (plan && !plan.dataset.p) { plan.dataset.p = "1"; paintPlan(); }
    const q = $("#st-ai-queue");
    if (q && !q.dataset.p) { q.dataset.p = "1"; paintQueue(); }
    const d = $("#st-ai-drafts");
    if (d && !d.dataset.p) { d.dataset.p = "1"; d.checked = opts().drafts; $("#st-ai-two").checked = opts().two; }
    const f = $("#st-ai-family");
    if (f && !f.dataset.painted) paintFamilies();
    document.querySelectorAll("#st-pages [data-id]").forEach((li) => {
      const p = S().pages.find((x) => x.id === li.dataset.id);
      if (!p) return;
      li.classList.toggle("st-ai-draft", !!(p.ai && p.ai.draft && p.style !== "text"));
      li.classList.toggle("st-ai-locked", !!(p.ai && p.ai.lock));
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  // the plan list follows the pages (made, moved, removed)
  document.addEventListener("click", (e) => { if (e.target.closest("#st-make-pages, [data-mv], [data-del]")) setTimeout(paintPlan, 300); });

  w.ToonariBook = { planBook, drawPage, drawCover, enqueue, queue: Q };
})(window);
