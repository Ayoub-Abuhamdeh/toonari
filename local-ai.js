/* =========================================================
   Toonari – 🖥️ Local AI (owner only)
   Talks to two free AI programs running on the owner's own PC:
     • Ollama  (text: stories, captions, replies)  http://127.0.0.1:11434
     • ComfyUI (pictures: styles, coloring pages)   http://127.0.0.1:8188
   Nothing is sent anywhere else: photos and words stay on the PC.

   When the programs are off, every element with class "ai-only"
   stays hidden (body gets "ai-text" / "ai-image" when each is on),
   so the live site looks exactly as before.

   API: window.ToonariAI
     ready()                         → {text, image} (re-checks)
     chat({system, prompt, temp})    → string
     image({kind, prompt, photo, w, h, seed}) → Blob   kind: "edit" | "draw"
     freeVram()                      → unloads both engines
     dialog({...})                   → small modal used by the AI buttons
     settings()                      → settings modal
   ========================================================= */
(function (w) {
  "use strict";
  const KEY = "toonari-ai"; // device-only settings (not synced: they describe this PC)
  const DEF = {
    ollama: "http://127.0.0.1:11434",
    comfy: "http://127.0.0.1:8188",
    textModel: "qwen3:8b",
    // ComfyUI model files: "" = pick automatically from what is installed
    editUnet: "", drawUnet: "", clip: "", vae: "", editLora: "", drawLora: "",
  };
  const cfg = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return { ...DEF }; } };
  const setCfg = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode */ } };
  const T = (en, ar) => (document.documentElement.lang === "ar" ? ar : en);
  const say = (m) => (typeof toast === "function" ? toast(m) : console.log(m));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = { text: false, image: false, models: [], files: null, checking: null };

  async function getJSON(url, opt = {}, ms = 4000) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url, { ...opt, signal: ac.signal });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  /* ---------------- health ---------------- */
  // only an owner's browser ever calls localhost (visitors never get a "local network" prompt)
  const isOwner = () => typeof ownerIsAdmin !== "undefined" && !!ownerIsAdmin;
  async function check() {
    if (!isOwner()) { paintPill(); return { text: false, image: false }; }
    const c = cfg();
    const [o, f] = await Promise.allSettled([
      getJSON(`${c.ollama}/api/tags`, {}, 2500),
      getJSON(`${c.comfy}/system_stats`, {}, 2500),
    ]);
    state.models = o.status === "fulfilled" ? (o.value.models || []).map((m) => m.name) : [];
    state.text = state.models.length > 0;
    state.image = f.status === "fulfilled";
    if (state.image && !state.files) state.files = await comfyFiles().catch(() => null);
    document.body.classList.toggle("ai-text", state.text);
    document.body.classList.toggle("ai-image", state.image);
    paintPill();
    document.dispatchEvent(new CustomEvent("toonari-ai", { detail: { text: state.text, image: state.image } }));
    return { text: state.text, image: state.image };
  }
  function ready() {
    if (!state.checking) state.checking = check().finally(() => (state.checking = null)); // shared only while in flight
    return state.checking;
  }
  /** the text model to use: the chosen one, else the first installed qwen, else the first model */
  function textModel() {
    const want = cfg().textModel, have = state.models;
    if (!have.length || have.includes(want) || have.includes(want + ":latest")) return want;
    return have.find((m) => /qwen/i.test(m)) || have[0];
  }

  /* ---------------- text (Ollama) ---------------- */
  let lastModel = "";
  async function chat({ system = "", prompt, temp = 0.7, json = false, model = "" }) {
    if (!state.text && !(await ready()).text) throw new Error(T("Ollama is not running on this PC", "Ollama لا يعمل على هذا الجهاز"));
    if (model && !state.models.some((m) => m === model || m.startsWith(model + ":") || m === model + ":latest"))
      throw new Error(T(`Model ${model} is not installed. In a terminal: ollama pull ${model}`, `النموذج ${model} غير مثبّت. في الطرفية: ollama pull ${model}`));
    await comfyFree(); // one engine on the GPU at a time
    const use = model || textModel();
    if (lastModel && lastModel !== use) await ollamaFree();
    lastModel = use;
    const body = {
      model: use, stream: false, think: false, keep_alive: "10m",
      options: { temperature: temp, num_ctx: 8192 },
      messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }],
      ...(json ? { format: "json" } : {}),
    };
    const r = await getJSON(`${cfg().ollama}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, 300000);
    return clean((r.message && r.message.content) || "");
  }
  /** drop thinking blocks and code fences some models add */
  const clean = (t) => String(t).replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^```[a-z]*\n?|```$/gim, "").trim();
  async function ollamaFree() {
    if (!state.text) return;
    try { await getJSON(`${cfg().ollama}/api/generate`, { method: "POST", body: JSON.stringify({ model: lastModel || textModel(), keep_alive: 0 }) }, 15000); } catch { /* not loaded */ }
  }

  /* ---------------- pictures (ComfyUI) ---------------- */
  /** the model files ComfyUI can see, read from its node info */
  async function comfyFiles() {
    const c = cfg(), opts = async (node, input) => {
      try {
        const info = await getJSON(`${c.comfy}/object_info/${node}`, {}, 8000);
        const spec = info[node].input.required[input];
        return Array.isArray(spec[0]) ? spec[0] : (spec[1] && spec[1].options) || [];
      } catch { return []; }
    };
    const [gguf, unet, clip, vae, lora] = await Promise.all([
      opts("UnetLoaderGGUF", "unet_name"), opts("UNETLoader", "unet_name"), opts("CLIPLoader", "clip_name"),
      opts("VAELoader", "vae_name"), opts("LoraLoaderModelOnly", "lora_name"),
    ]);
    return { gguf, unet, clip, vae, lora };
  }
  /** pick a model file: the one in settings, else the first that matches */
  function pick(list, chosen, test) {
    if (chosen && list.includes(chosen)) return chosen;
    return list.find(test) || "";
  }
  function models(kind) {
    const c = cfg(), f = state.files || { gguf: [], unet: [], clip: [], vae: [], lora: [] };
    const isQ = (s) => /qwen[-_ ]?image/i.test(s), isEdit = (s) => /edit/i.test(s);
    const all = [...f.gguf.map((n) => ({ n, gguf: true })), ...f.unet.map((n) => ({ n, gguf: false }))];
    const want = kind === "edit" ? c.editUnet : c.drawUnet;
    const unet = all.find((u) => u.n === want) || all.find((u) => isQ(u.n) && (kind === "edit" ? isEdit(u.n) : !isEdit(u.n)));
    return {
      unet,
      clip: pick(f.clip, c.clip, (s) => /qwen.*vl/i.test(s)),
      vae: pick(f.vae, c.vae, (s) => /qwen/i.test(s)),
      lora: pick(f.lora, kind === "edit" ? c.editLora : c.drawLora, (s) => /lightning/i.test(s) && (kind === "edit" ? isEdit(s) : !isEdit(s))),
    };
  }

  async function upload(blob) {
    const fd = new FormData();
    fd.append("image", blob, `toonari-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.png`);
    fd.append("overwrite", "true");
    const r = await getJSON(`${cfg().comfy}/upload/image`, { method: "POST", body: fd }, 60000);
    return r.subfolder ? `${r.subfolder}/${r.name}` : r.name;
  }

  /** the two ComfyUI workflows, in API format */
  function workflow(kind, m, { prompt, image, extra = [], w = 1024, h = 1024, seed, plus, fresh }) {
    const r16 = (v) => Math.max(256, Math.round(v / 16) * 16);
    const loader = m.unet.gguf ? { class_type: "UnetLoaderGGUF", inputs: { unet_name: m.unet.n } }
      : { class_type: "UNETLoader", inputs: { unet_name: m.unet.n, weight_dtype: "default" } };
    const steps = m.lora ? 4 : 20, cfgv = m.lora ? 1 : 2.5;
    const wf = {
      1: loader,
      2: { class_type: "CLIPLoader", inputs: { clip_name: m.clip, type: "qwen_image", device: "default" } },
      3: { class_type: "VAELoader", inputs: { vae_name: m.vae } },
      4: m.lora ? { class_type: "LoraLoaderModelOnly", inputs: { model: ["1", 0], lora_name: m.lora, strength_model: 1 } } : null,
      5: { class_type: "ModelSamplingAuraFlow", inputs: { model: [m.lora ? "4" : "1", 0], shift: 3 } },
      13: { class_type: "VAEDecode", inputs: { samples: ["12", 0], vae: ["3", 0] } },
      14: { class_type: "SaveImage", inputs: { images: ["13", 0], filename_prefix: "toonari" } },
    };
    // more characters: picture 2 and 3 (Plus encoder only), nodes 15/16 and 17/18
    const more = plus ? extra.slice(0, 2) : [];
    const refs = { image1: ["8", 0] };
    more.forEach((_, i) => { refs["image" + (i + 2)] = [String(16 + i * 2), 0]; });
    const enc = (text) => (plus
      ? { class_type: "TextEncodeQwenImageEditPlus", inputs: { clip: ["2", 0], prompt: text, vae: ["3", 0], ...refs } }
      : { class_type: "TextEncodeQwenImageEdit", inputs: { clip: ["2", 0], prompt: text, vae: ["3", 0], image: ["8", 0] } });
    const sampler = (latent) => ({ class_type: "KSampler", inputs: { model: ["5", 0], seed, steps, cfg: cfgv, sampler_name: "euler", scheduler: "simple", positive: ["9", 0], negative: ["10", 0], latent_image: latent, denoise: 1 } });
    if (kind === "edit") {
      Object.assign(wf, {
        7: { class_type: "LoadImage", inputs: { image } },
        8: { class_type: "ImageScaleToTotalPixels", inputs: { image: ["7", 0], upscale_method: "lanczos", megapixels: 1 } },
        // Edit 2509/2511 use the "Plus" encoder (image1…3); the first Qwen-Image-Edit uses the plain one
        9: enc(prompt),
        10: enc(""),
        // fresh: a new picture at w×h that only REFERS to the photo (pages, pose sheets);
        // otherwise the photo itself is redrawn (style change, same layout)
        11: fresh ? { class_type: "EmptySD3LatentImage", inputs: { width: r16(w), height: r16(h), batch_size: 1 } }
          : { class_type: "VAEEncode", inputs: { pixels: ["8", 0], vae: ["3", 0] } },
        12: sampler(["11", 0]),
      });
      more.forEach((name, i) => {
        wf[15 + i * 2] = { class_type: "LoadImage", inputs: { image: name } };
        wf[16 + i * 2] = { class_type: "ImageScaleToTotalPixels", inputs: { image: [String(15 + i * 2), 0], upscale_method: "lanczos", megapixels: 1 } };
      });
    } else {
      Object.assign(wf, {
        9: { class_type: "CLIPTextEncode", inputs: { clip: ["2", 0], text: prompt } },
        10: { class_type: "CLIPTextEncode", inputs: { clip: ["2", 0], text: "text, letters, watermark, blurry, scary" } },
        11: { class_type: "EmptySD3LatentImage", inputs: { width: r16(w), height: r16(h), batch_size: 1 } },
        12: sampler(["11", 0]),
      });
    }
    Object.keys(wf).forEach((k) => wf[k] === null && delete wf[k]);
    return wf;
  }
  /** newer ComfyUI versions add inputs to nodes: fill any missing required input with its default */
  async function fillDefaults(wf) {
    const c = cfg();
    for (const node of Object.values(wf)) {
      try {
        const info = (await getJSON(`${c.comfy}/object_info/${node.class_type}`, {}, 8000))[node.class_type];
        for (const [k, spec] of Object.entries((info.input && info.input.required) || {})) {
          if (k in node.inputs) continue;
          const d = spec[1] && spec[1].default;
          if (d !== undefined) node.inputs[k] = d;
          else if (Array.isArray(spec[0]) && spec[0].length) node.inputs[k] = spec[0][0];
        }
      } catch { /* node info missing: ComfyUI will name the problem */ }
    }
    return wf;
  }

  /**
   * kind "edit": change a photo (style, coloring page) – needs photo (Blob)
   * kind "draw": make a picture from words only
   * onStep(text) gets progress messages
   */
  async function image({ kind = "edit", prompt, photo, photos = [], w, h, seed, fresh = false, onStep = () => {} }) {
    // photos: up to 2 more character pictures (picture 2 and 3 in the prompt); needs Qwen-Image-Edit 2509/2511
    if (!state.image && !(await ready()).image) throw new Error(T("ComfyUI is not running on this PC", "ComfyUI لا يعمل على هذا الجهاز"));
    state.files = await comfyFiles();
    // no picture-from-words model installed: the edit model draws on a blank white canvas instead
    if (kind === "draw" && !models("draw").unet && models("edit").unet) {
      kind = "edit";
      photo = await blankCanvas(w || 1024, h || 1024);
      fresh = true;
      prompt = `Draw a brand-new picture on this blank white canvas, filling the whole canvas.\n${prompt}`;
    }
    const m = models(kind);
    const missing = [!m.unet && (kind === "edit" ? "Qwen-Image-Edit model" : "Qwen-Image model"), !m.clip && "text encoder (qwen…vl)", !m.vae && "VAE (qwen_image_vae)"].filter(Boolean);
    if (missing.length) throw new Error(T("Missing in ComfyUI: ", "ناقص في ComfyUI: ") + missing.join(", "));
    if (kind === "edit" && !photo) throw new Error(T("Add the character picture first", "أضف صورة الشخصية أولًا"));
    await ollamaFree(); // free the GPU for the picture
    onStep(T("Sending picture…", "نرسل الصورة…"));
    const imgName = kind === "edit" ? await upload(await trimMargins(photo)) : "";
    const extra = [];
    if (kind === "edit") for (const ph of photos.filter(Boolean).slice(0, 2)) extra.push(await upload(await trimMargins(ph)));
    const plus = kind === "edit" && await getJSON(`${cfg().comfy}/object_info/TextEncodeQwenImageEditPlus`, {}, 8000).then((i) => !!i.TextEncodeQwenImageEditPlus).catch(() => false);
    const wf = await fillDefaults(workflow(kind, m, { prompt, image: imgName, extra, w, h, plus, fresh, seed: seed == null ? Math.floor(Math.random() * 1e12) : seed }));
    const client_id = "toonari-" + Math.random().toString(36).slice(2);
    const { prompt_id } = await getJSON(`${cfg().comfy}/prompt`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: wf, client_id }) }, 30000);
    const t0 = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 1500));
      onStep(T(`Drawing… ${Math.round((Date.now() - t0) / 1000)}s`, `نرسم… ${Math.round((Date.now() - t0) / 1000)} ث`));
      const hist = await getJSON(`${cfg().comfy}/history/${prompt_id}`, {}, 10000).catch(() => ({}));
      const run = hist[prompt_id];
      if (!run) { if (Date.now() - t0 > 15 * 60000) throw new Error("ComfyUI timeout (15 min)"); continue; }
      if (run.status && run.status.status_str === "error") {
        if ((run.status.messages || []).some((x) => x[0] === "execution_interrupted")) throw new Error(T("Stopped: the picture was cancelled in ComfyUI. Close the ComfyUI tab and press again.", "توقف: تم إلغاء الصورة في ComfyUI. أغلق تبويب ComfyUI واضغط مرة أخرى."));
        const msg = (run.status.messages || []).find((x) => x[0] === "execution_error");
        throw new Error("ComfyUI: " + ((msg && msg[1] && msg[1].exception_message) || "error").slice(0, 300));
      }
      const out = Object.values(run.outputs || {}).flatMap((o) => o.images || []).find((i) => i.type === "output");
      if (!out) continue;
      const q = new URLSearchParams({ filename: out.filename, subfolder: out.subfolder || "", type: out.type });
      const r = await fetch(`${cfg().comfy}/view?${q}`);
      if (!r.ok) throw new Error("ComfyUI /view " + r.status);
      return await r.blob();
    }
  }
  /** cut away plain white/flat margins around a photo (they confuse the model) */
  async function trimMargins(blob) {
    try {
      const bmp = await createImageBitmap(blob), c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      const { data, width: W, height: H } = g.getImageData(0, 0, c.width, c.height);
      const flat = (x, y) => { const i = (y * W + x) * 4; return data[i] > 238 && data[i + 1] > 238 && data[i + 2] > 238 || data[i + 3] < 10; };
      const colFlat = (x) => { let n = 0; for (let y = 0; y < H; y += 2) n += flat(x, y); return n > H / 2 * 0.97; };
      const rowFlat = (y) => { let n = 0; for (let x = 0; x < W; x += 2) n += flat(x, y); return n > W / 2 * 0.97; };
      let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1;
      while (x0 < x1 && colFlat(x0)) x0++;
      while (x1 > x0 && colFlat(x1)) x1--;
      while (y0 < y1 && rowFlat(y0)) y0++;
      while (y1 > y0 && rowFlat(y1)) y1--;
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
      if (cw > W * 0.97 && ch > H * 0.97) return blob; // nothing to cut
      if (cw < 32 || ch < 32) return blob;
      const o = document.createElement("canvas"); o.width = cw; o.height = ch;
      o.getContext("2d").drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
      return await new Promise((res) => o.toBlob((b) => res(b || blob), "image/png"));
    } catch { return blob; }
  }
  function blankCanvas(cw, ch) {
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch);
    return new Promise((res) => c.toBlob(res, "image/png"));
  }
  async function comfyFree() {
    if (!state.image) return;
    try { await getJSON(`${cfg().comfy}/free`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ unload_models: true, free_memory: true }) }, 15000); } catch { /* ignore */ }
  }
  const freeVram = () => Promise.all([ollamaFree(), comfyFree()]);

  /* ---------------- small modal ---------------- */
  /**
   * fields: [{id, label, type: "text"|"textarea"|"select"|"number", value, options:[[v,label]]}]
   * run(values, setStatus) → string result (shown in an editable box)
   * actions: [{label, onClick(result, close)}] buttons under the result
   */
  function dialog({ title, intro = "", fields = [], run, runLabel, actions = [] }) {
    const box = document.createElement("div");
    box.className = "ai-modal";
    box.innerHTML = `
      <div class="ai-card panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <header class="ai-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn ai-x" aria-label="Close">✖️</button></header>
        ${intro ? `<p class="muted">${esc(intro)}</p>` : ""}
        <div class="ai-fields">${fields.map((f) => {
          const v = esc(f.value == null ? "" : f.value);
          if (f.type === "note") return `<p class="muted small"><b>${esc(f.label)}:</b> ${v}</p>`;
          const input = f.type === "textarea" ? `<textarea id="ai-f-${f.id}" rows="${f.rows || 3}" dir="auto">${v}</textarea>`
            : f.type === "select" ? `<select id="ai-f-${f.id}">${f.options.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(f.value) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`
            : `<input id="ai-f-${f.id}" type="${f.type || "text"}" value="${v}" dir="auto" />`;
          return `<label>${esc(f.label)}${input}</label>`;
        }).join("")}</div>
        <div class="ai-row"><button type="button" class="cbtn cbtn-grape ai-run">${esc(runLabel || T("✨ Make it", "✨ اصنعه"))}</button><span class="muted ai-status" aria-live="polite"></span></div>
        <textarea class="ai-out hidden" rows="10" dir="auto" aria-label="Result"></textarea>
        <img class="ai-img hidden" alt="" />
        <div class="ai-row ai-acts hidden">
          <button type="button" class="cbtn cbtn-white ai-copy">📋 ${T("Copy", "نسخ")}</button>
          ${actions.map((a, i) => `<button type="button" class="cbtn cbtn-sun" data-act="${i}">${esc(a.label)}</button>`).join("")}
        </div>
        <p class="muted small">🖥️ ${T("Made on this PC. Check it before you use it.", "صُنع على هذا الجهاز. راجعه قبل استخدامه.")}</p>
      </div>`;
    document.body.appendChild(box);
    const $$ = (s) => box.querySelector(s), out = $$(".ai-out"), status = $$(".ai-status"), img = $$(".ai-img");
    let result = ""; // a string (shown in the box, editable) or a Blob (a picture)
    const value = () => (typeof result === "string" ? out.value : result);
    const close = () => { if (img && img.src) URL.revokeObjectURL(img.src); box.remove(); };
    $$(".ai-x").onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    $$(".ai-copy").onclick = async () => {
      try {
        if (typeof result === "string") await navigator.clipboard.writeText(out.value);
        else await navigator.clipboard.write([new ClipboardItem({ [result.type || "image/png"]: result })]);
        say(T("Copied 📋", "تم النسخ 📋"));
      } catch { if (typeof result === "string") out.select(); }
    };
    box.querySelectorAll("[data-act]").forEach((b) => (b.onclick = () => actions[+b.dataset.act].onClick(value(), close)));
    $$(".ai-run").onclick = async () => {
      const vals = Object.fromEntries(fields.filter((f) => f.type !== "note").map((f) => [f.id, $$(`#ai-f-${f.id}`).value]));
      const btn = $$(".ai-run");
      btn.disabled = true; status.textContent = T("Thinking… (first run loads the model, ~30s)", "نفكر… (أول مرة تحميل النموذج ~30 ث)");
      const t0 = Date.now();
      try {
        const res = await run(vals, (s) => (status.textContent = s));
        result = res;
        if (typeof res === "string") { out.value = res; out.classList.remove("hidden"); img.classList.add("hidden"); }
        else { if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(res); img.classList.remove("hidden"); out.classList.add("hidden"); }
        $$(".ai-acts").classList.remove("hidden");
        status.textContent = T(`Done in ${Math.round((Date.now() - t0) / 1000)}s`, `تم خلال ${Math.round((Date.now() - t0) / 1000)} ث`);
      } catch (e) { status.textContent = "⚠️ " + (e.message || e); }
      finally { btn.disabled = false; btn.textContent = T("🔁 Again", "🔁 مرة أخرى"); }
    };
    const first = box.querySelector("input, textarea, select");
    (first || $$(".ai-run")).focus();
    return { close, box };
  }

  /* ---------------- status pill + settings (owner pages only) ---------------- */
  let pill = null;
  function paintPill() {
    const on = ["#studio", "#owner"].includes(location.hash);
    if (!pill) {
      pill = document.createElement("button");
      pill.type = "button"; pill.className = "ai-pill"; pill.onclick = settings;
      document.body.appendChild(pill);
    }
    pill.classList.toggle("hidden", !on || !isOwner());
    const dot = (ok) => (ok ? "🟢" : "⚪");
    pill.textContent = `🖥️ AI ${dot(state.text)} ${T("text", "نص")} ${dot(state.image)} ${T("pictures", "صور")}`;
    pill.title = T("Local AI on this PC. Click for settings.", "ذكاء اصطناعي على هذا الجهاز. اضغط للإعدادات.");
  }
  function settings() {
    const c = cfg(), f = state.files || {};
    const opt = (list, chosen) => [["", T("auto", "تلقائي")], ...(list || []).map((n) => [n, n])].concat(chosen && !(list || []).includes(chosen) ? [[chosen, chosen]] : []);
    const unets = [...(f.gguf || []), ...(f.unet || [])];
    const d = dialog({
      title: T("🖥️ Local AI settings", "🖥️ إعدادات الذكاء الاصطناعي المحلي"),
      intro: T(`Text: ${state.text ? "on" : "off"} · Pictures: ${state.image ? "on" : "off"}. Start both with start-ai.bat.`, `النص: ${state.text ? "يعمل" : "متوقف"} · الصور: ${state.image ? "تعمل" : "متوقفة"}. شغّلهما بـ start-ai.bat.`),
      fields: [
        { id: "ollama", label: "Ollama URL", value: c.ollama },
        { id: "comfy", label: "ComfyUI URL", value: c.comfy },
        { id: "textModel", label: T("Text model", "نموذج النص"), type: "select", value: c.textModel, options: [...new Set([c.textModel, ...state.models])].map((m) => [m, m]) },
        { id: "_arabic", label: T("Arabic writer", "كاتب العربية"), type: "note", value: state.models.some((m) => /allam/i.test(m)) ? T("ALLaM installed: used for Arabic stories", "ALLaM مثبت: يُستخدم للقصص العربية") : T("ALLaM not installed: Arabic uses the text model (weaker). See SETUP-AI.md", "ALLaM غير مثبت: العربية تستخدم نموذج النص (أضعف). راجع SETUP-AI.md") },
        { id: "editUnet", label: T("Picture edit model", "نموذج تعديل الصور"), type: "select", value: c.editUnet, options: opt(unets, c.editUnet) },
        { id: "drawUnet", label: T("Picture from words model", "نموذج الرسم من الكلمات"), type: "select", value: c.drawUnet, options: opt(unets, c.drawUnet) },
        { id: "clip", label: "Text encoder", type: "select", value: c.clip, options: opt(f.clip, c.clip) },
        { id: "vae", label: "VAE", type: "select", value: c.vae, options: opt(f.vae, c.vae) },
        { id: "editLora", label: T("Fast LoRA (edit)", "LoRA سريع (تعديل)"), type: "select", value: c.editLora, options: opt(f.lora, c.editLora) },
        { id: "drawLora", label: T("Fast LoRA (draw)", "LoRA سريع (رسم)"), type: "select", value: c.drawLora, options: opt(f.lora, c.drawLora) },
      ],
      runLabel: T("💾 Save and check", "💾 احفظ وافحص"),
      run: async (v) => {
        setCfg(Object.assign(cfg(), v));
        state.files = null;
        const r = await check();
        const em = models("edit"), dm = models("draw");
        return [
          `Text (Ollama): ${r.text ? "ON · " + textModel() : "OFF"}`,
          `Pictures (ComfyUI): ${r.image ? "ON" : "OFF"}`,
          r.image ? `Edit model: ${em.unet ? em.unet.n : "MISSING"} · LoRA: ${em.lora || "none (slow, 20 steps)"}` : "",
          r.image ? (dm.unet ? `Draw model: ${dm.unet.n} · LoRA: ${dm.lora || "none (slow, 20 steps)"}` : `Draw model: not installed → drawing uses the edit model on a blank canvas`) : "",
          r.image ? `Text encoder: ${em.clip || "MISSING"} · VAE: ${em.vae || "MISSING"}` : "",
          !r.text || !r.image ? "\nOff? Run start-ai.bat, and open Toonari from http://localhost:5173" : "",
        ].filter(Boolean).join("\n");
      },
      actions: [{ label: T("🧹 Free GPU memory", "🧹 حرر ذاكرة كرت الشاشة"), onClick: async () => { await freeVram(); say(T("GPU memory freed 🧹", "تم تحرير الذاكرة 🧹")); } }],
    });
    d.box.querySelector(".ai-out").classList.add("small");
  }

  // re-check when the owner opens the owner pages or comes back to the tab
  w.addEventListener("hashchange", () => { if (["#studio", "#owner"].includes(location.hash)) ready(); else paintPill(); });
  w.addEventListener("focus", () => { if (["#studio", "#owner"].includes(location.hash)) ready(); });
  document.addEventListener("DOMContentLoaded", () => setTimeout(ready, 800));
  if (document.readyState !== "loading") setTimeout(ready, 800);

  w.ToonariAI = { ready, chat, image, freeVram, dialog, settings, state, T };
})(window);
