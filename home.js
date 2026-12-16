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

  /* ---------- cartoon kid (our own drawing) ---------- */
  const KID_LOOKS = {
    girl: { skin: "#F2C19B", hair: "#6B3E26", shirt: "#FF6B8B", girl: true },
    boy: { skin: "#C98E64", hair: "#2B1B12", shirt: "#5B8CFF", girl: false },
  };
  function kidShapes(k, wave) {
    const s = [];
    if (k.girl) s.push(`<circle data-c="hair" cx="30" cy="70" r="16"/>`, `<circle data-c="hair" cx="130" cy="70" r="16"/>`);
    s.push(`<path data-c="shirt" d="M38 196 Q40 140 80 136 Q120 140 122 196 Z"/>`);
    s.push(`<g class="${wave ? "kid-wave" : ""}"><path data-c="shirt" d="M112 150 Q132 132 140 104 L152 110 Q146 146 120 166 Z"/><circle data-c="skin" cx="146" cy="100" r="11"/></g>`);
    s.push(`<path data-c="shirt" d="M48 150 Q34 164 36 190 L48 190 Q48 170 58 160 Z"/>`);
    s.push(`<rect data-c="skin" x="71" y="118" width="18" height="20" rx="6"/>`);
    s.push(`<circle data-c="skin" cx="80" cy="78" r="46"/>`);
    s.push(k.girl
      ? `<path data-c="hair" d="M34 80 Q30 28 80 28 Q130 28 126 80 Q118 52 96 50 Q80 64 52 58 Q40 64 34 80 Z"/>`
      : `<path data-c="hair" d="M36 72 Q34 30 80 30 Q126 30 124 72 Q112 50 92 52 Q84 44 70 52 Q50 50 36 72 Z"/>`);
    s.push(`<ellipse data-c="white" cx="64" cy="82" rx="8" ry="9"/>`, `<ellipse data-c="white" cx="96" cy="82" rx="8" ry="9"/>`);
    s.push(`<g class="kid-eyes"><circle data-c="ink" cx="64" cy="83" r="4.5"/><circle data-c="ink" cx="96" cy="83" r="4.5"/></g>`);
    s.push(`<circle data-c="cheek" cx="54" cy="100" r="6"/>`, `<circle data-c="cheek" cx="106" cy="100" r="6"/>`);
    s.push(`<path data-c="none" d="M68 104 Q80 116 92 104"/>`);
    return s.join("");
  }
  function kidSVG(look, { wave = true, outline = false } = {}) {
    const k = KID_LOOKS[look];
    const fills = { hair: k.hair, skin: k.skin, shirt: k.shirt, white: "#fff", ink: "#24324b", cheek: "#ff9db1", none: "none" };
    const wrap = document.createElement("div");
    wrap.innerHTML = `<svg viewBox="0 0 160 200" class="kid-svg"><g stroke="#24324b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${kidShapes(k, wave)}</g></svg>`;
    const svg = wrap.firstElementChild;
    svg.querySelectorAll("[data-c]").forEach((el) => {
      if (outline) {
        el.setAttribute("fill", el.dataset.c === "ink" ? "#24324b" : "none");
        el.setAttribute("pathLength", "1");
        el.classList.add(el.dataset.c === "ink" ? "draw-eyes" : "draw-path");
      } else el.setAttribute("fill", fills[el.dataset.c]);
    });
    return svg;
  }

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

    $("#hm-kid").appendChild(kidSVG("girl"));
  }

  /* ---------- photo → cartoon: lines draw, then color fills ---------- */
  function drawnKid() {
    const box = $("#hm-drawn");
    const out = kidSVG("boy", { outline: true, wave: false });
    const col = kidSVG("boy", { wave: true });
    out.classList.add("drawn-out");
    col.classList.add("drawn-color");
    box.append(out, col);
    const paths = [...out.querySelectorAll(".draw-path")];
    paths.forEach((p, i) => p.style.setProperty("--i", i));
    const done = (paths.length - 1) * 0.11 + 0.9;
    box.style.setProperty("--eyes-at", `${done - 0.2}s`);
    box.style.setProperty("--color-at", `${done + 0.1}s`);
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
    renderPriceCards($("#hm-prices"), (id) => { sessionStorage.setItem("toonari-pkg", id); location.hash = "#order"; });
  }

  // arrows point the reading way
  if (AR_UI) $$(".hm-more").forEach((m) => { m.textContent = m.textContent.replace("→", "←"); });

  intro();
  heroPages();
  drawnKid();
  marquee();
  peek();
  reveals();
  scrollEffects();
  lookingEyes();
  magnetic();
  nightSky();
  // waving kid in empty spots on other pages
  const mascot = (look) => { const d = document.createElement("div"); d.className = "pg-mascot"; d.appendChild(kidSVG(look)); return d; };
  const ctEmpty = $("#ct-empty");
  if (ctEmpty && ctEmpty.firstElementChild) ctEmpty.firstElementChild.replaceWith(mascot("boy"));
  const shelfKid = () => {
    const empty = $(".empty-shelf");
    if (empty && !empty.querySelector(".pg-mascot")) empty.prepend(mascot("girl"));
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
