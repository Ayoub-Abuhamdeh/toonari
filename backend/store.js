/* =========================================================
   Toonari – synced store.
   Feature code keeps a simple, synchronous API:
     TStore.getItem(key) / setItem(key, str) / removeItem(key)
     TStore.putRecord("pictures", rec) / delRecord("pictures", id)
   The browser (localStorage / IndexedDB) is a fast cache for
   the signed-in user; every write is also pushed to the cloud
   through Toonari.backend.db (debounced). On sign-in the cloud
   copy is pulled down; last write wins per key.

   Cloud layout (any backend):
     users/{uid}                      profile
     users/{uid}/kv/{key}             {updatedAt, parts, v?}
     users/{uid}/kv/{key}/parts/{i}   {d}   (big values split)
     users/{uid}/pictures/{id}        same shape, v = JSON record
   Values are split in parts so big books (drawings are data
   URLs) fit under Firestore's 1 MiB doc limit.
   ========================================================= */
(function () {
  const SYNC_KEYS = [
    "toonari-books", "toonari-draft", "toonari-coloring",
    "toonari-kidname", "toonari-order-contact", "toonari-cartoon-last", "toonari-usage",
  ];
  const SLOW_KEYS = { "toonari-draft": 5000 }; // draft autosaves often
  const META = "toonari-sync-meta";
  const PART = 300000; // chars per part (<= ~900 KB even for 3-byte chars)
  const B = () => window.Toonari.backend;

  /* ---- meta: who owns the local cache + when each key last changed ---- */
  function loadMeta() {
    try { return JSON.parse(localStorage.getItem(META)) || { uid: null, keys: {}, pics: {} }; }
    catch { return { uid: null, keys: {}, pics: {} }; }
  }
  let meta = loadMeta();
  meta.keys ||= {}; meta.pics ||= {};
  const saveMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch { /* full */ } };
  const uid = () => { const u = B().auth.user; return u && meta.uid === u.uid ? u.uid : null; };

  /* ---- pictures IndexedDB (same db/schema as photo-coloring.js) ---- */
  const idb = () => (idb._p ||= new Promise((res, rej) => {
    const r = indexedDB.open("toonari", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("customPages", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const picTx = async (mode, fn) => {
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction("customPages", mode);
      const q = fn(t.objectStore("customPages"));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
    });
  };
  const picAll = () => picTx("readonly", (s) => s.getAll());

  /* ---- chunked blobs in the cloud ---- */
  async function writeBlob(path, str, updatedAt) {
    const db = B().db;
    const old = await db.get(path).catch(() => null);
    const oldParts = (old && old.parts) || 0;
    if (str == null) {
      await db.set(path, { updatedAt, parts: 0, v: null, deleted: true });
    } else if (str.length <= PART) {
      await db.set(path, { updatedAt, parts: 0, v: str });
    } else {
      const n = Math.ceil(str.length / PART);
      await Promise.all(Array.from({ length: n }, (_, i) => db.set(`${path}/parts/${i}`, { d: str.slice(i * PART, (i + 1) * PART) })));
      await db.set(path, { updatedAt, parts: n, v: null }); // written last = commit
      for (let i = n; i < oldParts; i++) await db.del(`${path}/parts/${i}`);
      return;
    }
    for (let i = 0; i < oldParts; i++) await db.del(`${path}/parts/${i}`);
  }
  async function readBlob(path, head) {
    if (!head) head = await B().db.get(path);
    if (!head || head.deleted) return null;
    if (!head.parts) return head.v;
    const parts = await Promise.all(Array.from({ length: head.parts }, (_, i) => B().db.get(`${path}/parts/${i}`)));
    return parts.map((p) => (p && p.d) || "").join("");
  }

  /* ---- debounced push queue ---- */
  const timers = new Map();
  const jobs = new Map();
  function schedule(id, delay, job) {
    clearTimeout(timers.get(id));
    jobs.set(id, job);
    timers.set(id, setTimeout(() => run(id), delay));
  }
  function run(id) {
    clearTimeout(timers.get(id)); timers.delete(id);
    const job = jobs.get(id); jobs.delete(id);
    return job ? job().catch((e) => B().errors.report(e, "sync push " + id)) : Promise.resolve();
  }
  const flush = () => Promise.all([...jobs.keys()].map(run));
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  function pushKey(key) {
    const u = uid(); if (!u) return;
    const at = meta.keys[key] || Date.now();
    schedule("kv:" + key, SLOW_KEYS[key] || 1500, () => writeBlob(`users/${u}/kv/${key}`, localStorage.getItem(key), at));
  }
  function pushPic(rec) {
    const u = uid(); if (!u) return;
    meta.pics[rec.id] = Date.now(); saveMeta();
    const at = meta.pics[rec.id];
    schedule("pic:" + rec.id, 3000, () => writeBlob(`users/${u}/pictures/${rec.id}`, JSON.stringify(rec), at));
  }

  // real guest data = something the kid made (coloring.js always writes a tiny {_penguin:1} flag)
  const hasLocal = (k) => {
    const v = localStorage.getItem(k);
    return v != null && !(k === "toonari-coloring" && v === '{"_penguin":1}');
  };

  /* ---- public API ---- */
  const TStore = {
    keys: SYNC_KEYS,
    getItem: (k) => localStorage.getItem(k),
    setItem(k, v) {
      localStorage.setItem(k, v); // throws when full, same as before
      if (!SYNC_KEYS.includes(k)) return;
      meta.keys[k] = Date.now(); saveMeta();
      pushKey(k);
    },
    removeItem(k) {
      localStorage.removeItem(k);
      if (!SYNC_KEYS.includes(k)) return;
      meta.keys[k] = Date.now(); saveMeta();
      pushKey(k);
    },
    putRecord(coll, rec) { if (coll === "pictures" && rec && rec.id) pushPic(rec); },
    delRecord(coll, id) {
      const u = uid(); if (coll !== "pictures" || !u) return;
      delete meta.pics[id]; saveMeta();
      schedule("pic:" + id, 500, async () => {
        const path = `users/${u}/pictures/${id}`;
        const head = await B().db.get(path);
        for (let i = 0; i < ((head && head.parts) || 0); i++) await B().db.del(`${path}/parts/${i}`);
        await B().db.del(path);
      });
    },
    flush,

    /** true when this browser holds data saved before accounts existed */
    hasGuestData() {
      if (meta.uid) return false;
      return SYNC_KEYS.some(hasLocal);
    },

    /**
     * Bring local cache and cloud in line for this user.
     * Returns {changed, moved}: changed = local data was replaced (reload the page).
     */
    async sync(user) {
      const db = B().db;
      let moved = false;
      if (meta.uid !== user.uid) {
        if (meta.uid) await TStore.wipe(); // leftovers from another account
        else if (SYNC_KEYS.some(hasLocal) || (await picAll()).length) {
          await moveGuestData(user); moved = true;
        }
        meta = { uid: user.uid, keys: meta.uid ? {} : meta.keys, pics: meta.uid ? {} : meta.pics };
        saveMeta();
      }
      await db.set(`users/${user.uid}`, {
        email: user.email, name: user.name, provider: user.provider, lastSeen: Date.now(),
      }, { merge: true });

      let changed = false;
      const heads = await Promise.all(SYNC_KEYS.map((k) => db.get(`users/${user.uid}/kv/${k}`)));
      for (const [i, k] of SYNC_KEYS.entries()) {
        const path = `users/${user.uid}/kv/${k}`;
        const head = heads[i];
        const localAt = meta.keys[k] || 0;
        if (head && head.updatedAt > localAt) {
          const v = await readBlob(path, head);
          try {
            if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v);
            meta.keys[k] = head.updatedAt; changed = true;
          } catch { /* local storage full: keep cloud as source */ }
        } else if (localAt && (!head || localAt > head.updatedAt)) {
          pushKey(k); // edited offline
        }
      }

      // pictures
      const cloud = await db.list(`users/${user.uid}/pictures`);
      const cloudIds = new Set(cloud.map((c) => c.id));
      const local = await picAll();
      const localIds = new Set(local.map((r) => r.id));
      for (const c of cloud) {
        if (localIds.has(c.id) && (meta.pics[c.id] || 0) >= c.updatedAt) continue;
        if (c.deleted) continue;
        const rec = JSON.parse(await readBlob(`users/${user.uid}/pictures/${c.id}`, c));
        await picTx("readwrite", (s) => s.put(rec));
        meta.pics[c.id] = c.updatedAt; changed = true;
      }
      for (const r of local) {
        if (cloudIds.has(r.id)) continue;
        if (meta.pics[r.id]) { // was synced before, gone from cloud = deleted on another device
          await picTx("readwrite", (s) => s.delete(r.id));
          delete meta.pics[r.id]; changed = true;
        } else pushPic(r);
      }
      saveMeta();
      return { changed, moved };
    },

    /** delete everything this user saved in the cloud (orders are kept as shop records) */
    async deleteCloudData(u) {
      const db = B().db;
      const drop = async (path, head) => {
        for (let i = 0; i < ((head && head.parts) || 0); i++) await db.del(`${path}/parts/${i}`);
        await db.del(path);
      };
      for (const k of SYNC_KEYS) {
        const path = `users/${u}/kv/${k}`;
        await drop(path, await db.get(path));
      }
      for (const c of await db.list(`users/${u}/pictures`)) await drop(`users/${u}/pictures/${c.id}`, c);
      await db.del(`users/${u}`);
    },

    /** remove this user's data from the browser (sign out on a shared device) */
    async wipe() {
      await flush();
      [...timers.keys()].forEach((id) => clearTimeout(timers.get(id)));
      timers.clear(); jobs.clear();
      SYNC_KEYS.forEach((k) => localStorage.removeItem(k));
      await picTx("readwrite", (s) => s.clear()).catch(() => {});
      meta = { uid: null, keys: {}, pics: {} };
      localStorage.removeItem(META);
    },
  };

  /* ---- first sign-in: move books made before accounts into the account ---- */
  async function moveGuestData(user) {
    const db = B().db, now = Date.now();
    for (const k of SYNC_KEYS) {
      if (!hasLocal(k)) continue;
      const localV = localStorage.getItem(k);
      const path = `users/${user.uid}/kv/${k}`;
      const head = await db.get(path);
      let v = localV;
      if (head && !head.deleted) {
        if (k !== "toonari-books") continue; // account already has it: keep the account's copy
        // books: merge both shelves by id, newest copy wins
        let a = [], b = [];
        try { a = JSON.parse(await readBlob(path, head)) || []; } catch { a = []; }
        try { b = JSON.parse(localV) || []; } catch { b = []; }
        const byId = new Map();
        [...a, ...b].forEach((bk) => { const o = byId.get(bk.id); if (!o || (bk.updated || 0) > (o.updated || 0)) byId.set(bk.id, bk); });
        v = JSON.stringify([...byId.values()].sort((x, y) => (y.updated || 0) - (x.updated || 0)));
      }
      await writeBlob(path, v, now);
    }
    for (const r of await picAll()) await writeBlob(`users/${user.uid}/pictures/${r.id}`, JSON.stringify(r), now);
    await db.set(`users/${user.uid}`, { guestDataMovedAt: now }, { merge: true });
    // local copies are now older than the cloud: the pull right after takes the merged result
    meta.keys = {}; meta.pics = {};
    B().analytics.track("guest_data_moved", {});
  }

  window.TStore = TStore;
})();
