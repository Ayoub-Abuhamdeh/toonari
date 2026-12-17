/* Toonari PDF export: builds PDFs on the device (no libraries).
   Each page is a canvas -> JPEG -> embedded with DCTDecode. */
(function () {
  const DPI = 150;
  const A4 = { w: 1240, h: 1754 };
  const TITLE_FONT = '"Fredoka", "Baloo Bhaijaan 2", sans-serif';
  const BODY_FONT = '"Baloo Bhaijaan 2", "Fredoka", sans-serif';
  const isArabic = (s) => /[؀-ۿ]/.test(s || "");

  /* ---------- tiny PDF writer ---------- */
  function dataUrlToBytes(url) {
    const bin = atob(url.split(",")[1]);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /** pages: [{w, h, jpg: Uint8Array}] (w/h in pixels at 150 dpi) -> Blob */
  function makePDF(pages) {
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [];
    let len = 0;
    const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };

    push("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
    obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
    pages.forEach((p, i) => {
      const n = 3 + i * 3;
      const dpi = p.dpi || DPI, wp = (p.w * 72 / dpi).toFixed(2), hp = (p.h * 72 / dpi).toFixed(2);
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wp} ${hp}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      const content = `q ${wp} 0 0 ${hp} 0 0 cm /Im0 Do Q`;
      obj(n + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      offsets[n + 2] = len;
      push(`${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`);
      push(p.jpg);
      push("\nendstream\nendobj\n");
    });
    const total = 3 + pages.length * 3;
    const xref = len;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }

  /* ---------- canvas helpers ---------- */
  function newCanvas(w, h, bg) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const cx = c.getContext("2d");
    cx.fillStyle = bg || "#fff";
    cx.fillRect(0, 0, w, h);
    return { c, cx };
  }
  const toPage = (c) => ({ w: c.width, h: c.height, jpg: dataUrlToBytes(c.toDataURL("image/jpeg", 0.85)) });

  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }

  /** Wrap text into lines that fit maxW (also honours manual newlines). */
  function wrap(cx, text, maxW) {
    const lines = [];
    String(text || "").split("\n").forEach((para) => {
      let line = "";
      para.split(/\s+/).filter(Boolean).forEach((word) => {
        const t = line ? line + " " + word : word;
        if (line && cx.measureText(t).width > maxW) { lines.push(line); line = word; } else line = t;
      });
      lines.push(line);
    });
    return lines;
  }

  /** Draw centered wrapped text; returns the y below the last line. */
  function drawText(cx, text, cxMid, y, maxW, font, size, color, lineH) {
    const wm = /^(\d{3})\s+(.+)$/.exec(font); // optional weight in front: "700 Family"
    cx.font = wm ? `${wm[1]} ${size}px ${wm[2]}` : `${size}px ${font}`;
    cx.fillStyle = color;
    cx.textAlign = "center";
    cx.textBaseline = "top";
    cx.direction = isArabic(text) ? "rtl" : "ltr";
    wrap(cx, text, maxW).forEach((l) => { cx.fillText(l, cxMid, y); y += lineH || size * 1.4; });
    cx.direction = "ltr";
    return y;
  }

  function drawCover(im, cx, x, y, w, h) { // like CSS object-fit: cover
    const s = Math.max(w / im.width, h / im.height);
    const dw = im.width * s, dh = im.height * s;
    cx.save();
    cx.beginPath(); cx.rect(x, y, w, h); cx.clip();
    cx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    cx.restore();
  }

  async function ready() {
    try {
      await Promise.all([document.fonts.load('40px "Fredoka"'), document.fonts.load('40px "Baloo Bhaijaan 2"')]);
      await document.fonts.ready;
    } catch (e) { /* fonts optional */ }
  }

  /* ---------- book ---------- */
  async function makeBook(b) {
    await ready();
    const { w, h } = A4;
    const pages = [];

    // cover
    {
      const { c, cx } = newCanvas(w, h, b.color || "#ff6fa5");
      const full = b.coverImg && b.coverFit === "full";
      const photo = b.coverImg ? await loadImg(b.coverImg) : null;
      if (full) drawCover(photo, cx, 0, 0, w, h);
      let y = h * 0.2;
      if (!full) {
        if (photo) {
          const pw = w * 0.62, ph = pw * photo.height / photo.width;
          cx.fillStyle = "#fff";
          cx.fillRect(w / 2 - pw / 2 - 14, y - 14, pw + 28, ph + 28);
          cx.drawImage(photo, w / 2 - pw / 2, y, pw, ph);
          y += ph + 80;
        } else {
          cx.font = `300px ${TITLE_FONT}`;
          cx.textAlign = "center"; cx.textBaseline = "top";
          cx.fillStyle = "#000";
          cx.fillText(b.sticker || "📖", w / 2, y);
          y += 400;
        }
      } else y = h * 0.62;
      cx.shadowColor = full ? "rgba(0,0,0,.6)" : "transparent";
      cx.shadowBlur = 12;
      y = drawText(cx, b.title || t("My Book"), w / 2, y, w * 0.8, TITLE_FONT, 112, "#fff", 130);
      drawText(cx, t("by " + (b.author || "Me")), w / 2, y + 30, w * 0.8, BODY_FONT, 56, "#fff");
      pages.push(toPage(c));
    }

    // story pages
    for (let i = 0; i < b.pages.length; i++) {
      const p = b.pages[i];
      const { c, cx } = newCanvas(w, h);
      const m = w * 0.08;
      let y = h * 0.08;
      if (p.img) {
        const im = await loadImg(p.img);
        const iw = w - m * 2, ih = Math.min(iw * im.height / im.width, h * 0.55);
        const dw = Math.min(iw, ih * im.width / im.height);
        const x = (w - dw) / 2;
        cx.drawImage(im, x, y, dw, ih);
        cx.strokeStyle = "#eee"; cx.lineWidth = 4;
        cx.strokeRect(x, y, dw, ih);
        y += ih + 60;
      }
      drawText(cx, p.text || "", w / 2, y, w - m * 2, BODY_FONT, 52, "#222", 74);
      cx.font = `32px ${BODY_FONT}`; cx.fillStyle = "#999"; cx.textAlign = "center"; cx.textBaseline = "top";
      cx.fillText(String(i + 1), w / 2, h - 110);
      pages.push(toPage(c));
    }

    // end page
    {
      const { c, cx } = newCanvas(w, h);
      cx.font = `260px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000";
      cx.fillText("🎉", w / 2, h * 0.4);
      drawText(cx, t("The End"), w / 2, h * 0.55 - 60, w * 0.8, TITLE_FONT, 120, "#333");
      pages.push(toPage(c));
    }
    return makePDF(pages);
  }

  /* ---------- coloring set ---------- */
  async function coloringSet(cat) {
    await ready();
    const { w, h } = A4;
    const pages = [];
    for (const p of COLORING_PAGES.filter((q) => q.cat === cat)) {
      const im = await loadImg(await coloringToImage(p, coloringSaved[p.id] || {}));
      const { c, cx } = newCanvas(w, h);
      const y = drawText(cx, p.name, w / 2, h * 0.05, w * 0.85, TITLE_FONT, 76, "#333", 90);
      const iw = w * 0.92, ih = iw * im.height / im.width;
      cx.drawImage(im, (w - iw) / 2, Math.max(y + 40, (h - ih) / 2), iw, ih);
      pages.push(toPage(c));
    }
    if (!pages.length) throw new Error("No pages");
    return makePDF(pages);
  }

  /* ---------- notebook ---------- */
  async function svgToPage(svgStr, w, h, fontCSS) {
    if (fontCSS) svgStr = svgStr.replace(/(<svg[^>]*>)/, `$1<style>${fontCSS}</style>`);
    if (!/xmlns=/.test(svgStr.slice(0, 200))) svgStr = svgStr.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    const im = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr));
    const { c, cx } = newCanvas(w, h);
    cx.drawImage(im, 0, 0, w, h);
    return toPage(c);
  }

  async function notebook() {
    await ready();
    const dims = nb.size === "letter" ? { w: 1275, h: 1650 } : A4;
    let fontCSS = "";
    try { fontCSS = (await getEmbeddedFontCSS()) || ""; } catch (e) { /* offline */ }
    const pages = [await svgToPage(coverSVG(), dims.w, dims.h, fontCSS)];
    for (let i = 1; i <= nb.pages; i++) pages.push(await svgToPage(insideSVG(i), dims.w, dims.h, fontCSS));
    return makePDF(pages);
  }

  /* ---------- save / share ---------- */
  function save(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename || "toonari.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  /** phones/tablets share the file; computers download it (on Windows the share box only offers "Copy") */
  function isPhone() {
    const ua = navigator.userAgent || "";
    if (navigator.userAgentData && navigator.userAgentData.mobile) return true;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
  async function share(blob, filename, text) {
    const file = new File([blob], filename || "toonari.pdf", { type: blob.type || "application/pdf" });
    if (isPhone() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: text || filename, text: text || "" });
        return "shared";
      } catch (e) {
        if (e && e.name === "AbortError") return "closed"; // user cancelled
      }
    }
    save(blob, filename);
    return "saved";
  }

  window.ToonariPDF = { book: makeBook, coloringSet, notebook, save, share, isPhone };

  /* ---------- "Save PDF" buttons ---------- */
  const JOBS = {
    "book-pdf": () => [() => makeBook(book), (book.title || "book") + ".pdf"],
    "nb-pdf": () => [notebook, "notebook.pdf"],
    "color-pdf": () => [() => coloringSet(colorCat), "coloring-" + colorCat + ".pdf"],
  };
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest && e.target.closest(".pdf-btn");
    if (!btn || btn.disabled) return;
    const [make, name] = JOBS[btn.dataset.pdf]();
    btn.disabled = true;
    toast("Making your PDF…");
    try {
      const blob = await make();
      await share(blob, name.replace(/[\\/:*?"<>|]+/g, "_"), "Toonari");
      toast("PDF ready!");
      // gentle "get it printed" tip for the grown-up (once per session)
      const N = window.Toonari && Toonari.nudge;
      const key = { "book-pdf": "draft", "nb-pdf": "notebook", "color-pdf": "set:" + colorCat }[btn.dataset.pdf];
      if (N) N.tip("pdf_done", t("Want it printed and delivered?"), t("Order a copy"), key);
    } catch (err) {
      console.error(err);
      toast("Could not make the PDF");
    }
    btn.disabled = false;
  });

  // helpers for studio.js (owner book studio)
  Object.assign(window.ToonariPDF, { makePDF, wrap, drawText, loadImg, ready });
})();
