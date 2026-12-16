/* =========================================================
   Toonari – landing page life
   Hero pages + cartoon kid, word ribbon, peek-inside grid,
   scroll reveals, parallax, intro curtain, night sky,
   scroll progress and hide-on-scroll header.
   Loaded last. Everything respects reduced motion.
   ========================================================= */
(function homePage() {
  const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const AR_UI = LANG === "ar";

  /* ---------- cartoon kid (ToonArt) ---------- */
  // look: 0 = boy preset, 1 = girl preset (see ToonArt.KIDS)
  function kidSVG(idx, style = "3d", pose) {
    const k = ToonArt.KIDS[idx % ToonArt.KIDS.length];
    const wrap = document.createElement("div");
    wrap.innerHTML = ToonArt.kid(Object.assign({}, k, { style, pose: pose || k.pose })).replace('class="ta-kid', 'class="kid-svg ta-kid');
    return wrap.firstElementChild;
  }
  ToonArt.render();

  /* ---------- hero: two book pages + kid ---------- */
  const PASTEL = ["#ffc53d", "#ff6b8b", "#3ccb7f", "#9b6bff", "#ffd9a8", "#5b8cff", "#bfe3ff", "#ff9f43"];
  function paletteColors(p, bg) {
    const svg = buildColoringSVG(p, {});
    const n = svg.querySelectorAll("[data-i]").length;
    const c = {};
    for (let i = 0; i < n; i++) c[i] = PASTEL[i % PASTEL.length];
    c[0] = bg;
    return c;
  }
  const byId = (id) => COLORING_PAGES.find((p) => p.id === id);

  function heroPages() {
    const fish = byId("fish");
    const story = $("#hm-story-page");
    story.className = "hm-paper";
    story.setAttribute("data-no-i18n", "");
    story.appendChild(buildColoringSVG(fish, paletteColors(fish, "#e6f0ff")));
    const cap = document.createElement("p");
    cap.className = "hm-paper-text";
    cap.innerHTML = AR_UI
      ? `أبحرت لينا تحت البحر و<b>التقت بسمكة سعيدة</b>!`
      : `Lina sailed under the sea and <b>met a happy fish</b>!`;
    story.appendChild(cap);
    const num = document.createElement("small");
    num.textContent = AR_UI ? "٣" : "3";
    story.appendChild(num);

    const color = $("#hm-color-page");
    color.className = "hm-paper";
    color.setAttribute("data-no-i18n", "");
    const title = document.createElement("p");
    title.className = "hm-paper-title";
    title.textContent = AR_UI ? "لوّنّي!" : "Color me in!";
    color.appendChild(title);
    color.appendChild(buildColoringSVG(byId(AR_UI ? "ar-2" : "up-A"), {}));
    const dots = document.createElement("div");
    dots.className = "crayons";
    ["#ff5a5a", "#ffc53d", "#3ccb7f", "#5b8cff", "#9b6bff", "#ff9f43"].forEach((c) => {
      const d = document.createElement("span");
      d.style.background = c;
      dots.appendChild(d);
    });
    color.appendChild(dots);

    $("#hm-kid").appendChild(kidSVG(1, "3d", "wave"));
  }

  /* ---------- photo → cartoon: lines draw, then color fills ---------- */
  function drawnKid() {
    const box = $("#hm-drawn");
    const out = kidSVG(0, "line", "happy");
    const col = kidSVG(0, "3d", "wave");
    out.classList.add("drawn-out");
    col.classList.add("drawn-color");
    box.append(out, col);
    box.style.setProperty("--color-at", "1.1s");
  }

  /* ---------- pick a style: 6 kids, crossfading styles ---------- */
  function stylePicker() {
    const row = $("#hm-style-row");
    if (!row) return;
    const STYLES = ["3d", "anime", "classic", "line"];
    const POSES = ["wave", "happy", "read", "happy", "wave", "read"];
    const cells = ToonArt.KIDS.map((k, i) => {
      const cell = document.createElement("div");
      cell.className = "hm-style-kid";
      STYLES.forEach((s) => {
        const layer = document.createElement("div");
        layer.className = "hm-style-layer";
        layer.dataset.style = s;
        layer.appendChild(kidSVG(i, s, POSES[i]));
        cell.appendChild(layer);
      });
      row.appendChild(cell);
      return cell;
    });
    const tabs = $$(".hm-style-tabs .chip");
    let cur = 0, timer = 0;
    const show = (n) => {
      cur = n;
      const s = STYLES[n];
      row.dataset.style = s;
      cells.forEach((c) => c.querySelectorAll(".hm-style-layer").forEach((l) => l.classList.toggle("on", l.dataset.style === s)));
      tabs.forEach((t, i) => { t.classList.toggle("active", i === n); t.setAttribute("aria-selected", i === n); });
    };
    tabs.forEach((t, i) => t.addEventListener("click", () => { clearInterval(timer); show(i); }));
    show(0);
    if (!CALM) timer = setInterval(() => { if (!document.hidden) show((cur + 1) % STYLES.length); }, 4000);
  }

  /* ---------- word ribbon ---------- */
  function marquee() {
    const words = AR_UI
      ? ["قصص", "تلوين", "الحروف العربية", "الأرقام", "دفاتر", "متاهات", "صِل النقاط", "اسمي", "كرتون"]
      : ["Stories", "Coloring", "ABC", "أ ب ت", "Numbers", "Notebooks", "Mazes", "Dot to dot", "My name", "Cartoons"];
    const box = $("#hm-marquee");
    const track = box.querySelector(".hm-marquee-track");
    track.setAttribute("data-no-i18n", "");
    const row = () => {
      const r = document.createElement("span");
      r.className = "mq-row";
      words.forEach((w, i) => {
        r.insertAdjacentHTML("beforeend", `<span class="mq-word${i % 2 ? " mq-outline" : ""}" dir="auto">${escapeHtml(w)}</span><span class="mq-star">✦</span>`);
      });
      return r;
    };
    track.append(row(), row());
    const btn = $("#hm-marquee-btn");
    if (CALM) { btn.remove(); return; }
    let x = 0, dir = -1, paused = false, hover = false, visible = true, last = performance.now();
    let lastY = scrollY, vel = 0;
    box.onpointerenter = () => (hover = true);
    box.onpointerleave = () => (hover = false);
    btn.onclick = () => {
      paused = !paused;
      btn.textContent = paused ? "▶" : "❚❚";
      btn.setAttribute("aria-pressed", paused);
      btn.setAttribute("aria-label", t(paused ? "Play moving words" : "Pause moving words"));
    };
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(box);
    const tick = (now) => {
      const dt = Math.min(64, now - last);
      last = now;
      const dy = scrollY - lastY;
      lastY = scrollY;
      vel = vel * 0.9 + (dy / Math.max(1, dt)) * 0.1 * 16;
      if (vel > 0.5) dir = -1;
      else if (vel < -0.5) dir = 1;
      if (!paused && !hover && visible && !$("#view-home").classList.contains("hidden")) {
        x += dir * 0.04 * (dt / 16) * (1 + Math.min(4, Math.abs(vel) / 6));
        if (x < -50) x += 50;
        if (x > 0) x -= 50;
        track.style.transform = `translateX(${x}%)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- peek inside ---------- */
  function peek() {
    const ids = ["kitty", AR_UI ? "ar-0" : "up-A", "pr-maze", "pr-dots-star", "castle", "pr-shapes", AR_UI ? "an-3" : "n-3", "pr-count"];
    const grid = $("#hm-peek");
    ids.map(byId).filter(Boolean).forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "hm-peek-card rv";
      b.style.setProperty("--d", `${(i % 4) * 0.08}s`);
      const tilt = document.createElement("div");
      tilt.className = "tilt";
      const paper = document.createElement("div");
      paper.className = "hm-paper";
      paper.appendChild(buildColoringSVG(p, coloringSaved[p.id] || {}));
      const shade = document.createElement("span");
      shade.className = "tilt-shade";
      paper.appendChild(shade);
      tilt.appendChild(paper);
      const label = document.createElement("span");
      label.className = "hm-peek-name";
      label.textContent = `${p.emoji} ${p.name}`.trim();
      if (p.rtl) label.dir = "rtl";
      b.append(tilt, label);
      b.onclick = () => {
        colorCat = p.cat;
        window.addEventListener("hashchange", () => openColoringPage(p), { once: true });
        location.hash = "#coloring";
      };
      if (!CALM) {
        b.onpointermove = (e) => {
          if (e.pointerType !== "mouse") return;
          const r = tilt.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
          tilt.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 16}deg) rotateY(${(px - 0.5) * 16}deg) scale(1.03)`;
          shade.style.background = `radial-gradient(circle at ${px * 100}% ${py * 100}%, transparent 35%, rgb(36 50 75 / .16) 100%)`;
        };
        b.onpointerleave = () => { tilt.style.transform = ""; };
      }
      grid.appendChild(b);
    });
  }

  /* ---------- scroll reveals ---------- */
  function reveals() {
    const els = $$(".rv");
    // stagger cards inside the same grid
    $$(".hm-grid").forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty("--d", `${i * 0.08}s`)));
    if (CALM || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
    // the drawing plays once it is well in view
    const drawn = $("#hm-drawn");
    const io2 = new IntersectionObserver(([e]) => { if (e.isIntersecting) { drawn.classList.add("is-drawn"); io2.disconnect(); } }, { threshold: 0.6 });
    io2.observe(drawn);
  }

  /* ---------- scroll: progress, header, parallax ---------- */
  function scrollEffects() {
    const bar = $("#scroll-progress");
    const header = $(".topbar");
    const par = $$("[data-par]");
    let lastY = scrollY, frame = 0;
    const update = () => {
      frame = 0;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      header.classList.toggle("scrolled", y > 8);
      const down = y > lastY + 4, up = y < lastY - 4;
      if (down && y > 240) header.classList.add("tucked");
      else if (up || y < 240) header.classList.remove("tucked");
      lastY = y;
      if (!CALM) {
        par.forEach((el) => {
          const r = el.parentElement.getBoundingClientRect();
          const mid = r.top + r.height / 2 - innerHeight / 2;
          el.style.translate = `0 ${(-mid * Number(el.dataset.par)) / 600}px`;
        });
      }
    };
    addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
    addEventListener("resize", update);
    update();
  }

  /* ---------- eyes follow the pointer ---------- */
  function lookingEyes() {
    if (CALM) return;
    let frame = 0, last = null;
    addEventListener("pointermove", (e) => {
      last = e;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        $$(".kid-svg").forEach((svg) => {
          const r = svg.getBoundingClientRect();
          if (!r.width) return;
          const dx = last.clientX - (r.left + r.width / 2), dy = last.clientY - (r.top + r.height * 0.4);
          const d = Math.max(1, Math.hypot(dx, dy)), k = Math.min(1, d / 240);
          svg.style.setProperty("--look-x", ((dx / d) * k).toFixed(3));
          svg.style.setProperty("--look-y", ((dy / d) * k).toFixed(3));
        });
      });
    }, { passive: true });
  }

  /* ---------- magnetic big buttons ---------- */
  function magnetic() {
    if (CALM) return;
    $$(".cbtn-lg, .cbtn-xl").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = b.getBoundingClientRect();
        b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.25}px ${(e.clientY - r.top - r.height / 2) * 0.35}px`;
      });
      b.addEventListener("pointerleave", () => { b.style.translate = ""; });
    });
  }

  /* ---------- dark mode: twinkling stars ---------- */
  function nightSky() {
    const sky = $("#night-sky");
    for (let i = 0; i < 46; i++) {
      const s = document.createElement("span");
      const size = 1 + ((i * 7) % 3);
      s.style.cssText = `left:${(i * 61) % 100}%;top:${(i * 37) % 100}%;width:${size}px;height:${size}px;animation-delay:${(i % 9) * 0.45}s`;
      sky.appendChild(s);
    }
  }

  /* ---------- first visit intro (once per session) ---------- */
  function intro() {
    const root = document.documentElement;
    const box = $("#intro");
    if (root.dataset.intro !== "1") { box.remove(); return; }
    try { sessionStorage.setItem("toonari-intro", "1"); } catch {}
    box.querySelector(".intro-name span").textContent = AR_UI ? "تونآري" : "Toonari";
    box.classList.add("show");
    delete root.dataset.intro;
    const leave = () => {
      box.classList.add("out");
      setTimeout(() => box.remove(), 1150);
    };
    const timer = setTimeout(leave, 1250);
    box.onclick = () => { clearTimeout(timer); leave(); };
  }

  /* ---------- skip link ---------- */
  $(".skip-link").onclick = (e) => { e.preventDefault(); $("#main").focus(); };

  // price cards: tap one to order that package
  if (typeof renderPriceCards === "function") {
    const drawPrices = () => renderPriceCards($("#hm-prices"), (id) => { sessionStorage.setItem("toonari-pkg", id); location.hash = "#order"; });
    drawPrices();
    // owner's discount (settings/shop) may change the prices: redraw once it arrives
    if (typeof loadShopSettings === "function") loadShopSettings().then(drawPrices);
  }

  // arrows point the reading way
  if (AR_UI) $$(".hm-more").forEach((m) => { m.textContent = m.textContent.replace("→", "←"); });

  intro();
  heroPages();
  drawnKid();
  stylePicker();
  marquee();
  peek();
  reveals();
  scrollEffects();
  lookingEyes();
  magnetic();
  nightSky();
  ToonArt.render();
  // waving kid in empty spots on other pages
  const mascot = (look) => { const d = document.createElement("div"); d.className = "pg-mascot"; d.appendChild(kidSVG(look, "3d", "wave")); return d; };
  const ctEmpty = $("#ct-empty");
  if (ctEmpty && ctEmpty.firstElementChild) ctEmpty.firstElementChild.replaceWith(mascot(0));
  const shelfKid = () => {
    const empty = $(".empty-shelf");
    if (empty && !empty.querySelector(".pg-mascot")) empty.prepend(mascot(1));
  };
  shelfKid();
  document.addEventListener("toonari:view", (e) => { if (e.detail === "mybooks") shelfKid(); });

  // the "Peek inside" pages show colors done elsewhere: refresh them when coming home
  document.addEventListener("toonari:view", (e) => {
    if (e.detail !== "home") return;
    $("#hm-peek").innerHTML = "";
    peek();
    $$("#hm-peek .rv").forEach((x) => x.classList.add("in"));
  });
})();
