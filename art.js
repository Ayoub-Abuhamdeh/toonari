/* Toonari art kit - original illustrations, built from small SVG helpers.
   Kids: "3d" (3D cartoon look), "anime", "classic" (storybook), "line" (coloring page).
   Icons: glossy clay style. All shapes are original. No libraries.
   API: ToonArt.kid(opts), ToonArt.icon(name, opts), ToonArt.KIDS, ToonArt.render(root) */
(function (w) {
  'use strict';
  var N = 0, INK = '#2b2340', AINK = '#2a1f2e', LINE = '#1d1d22';
  var SKY = '#5b8cff', SUN = '#ffc53d', LEAF = '#3ccb7f', BERRY = '#ff6b8b', GRAPE = '#9b6bff',
    ORANGE = '#ff9f43', NAVY = '#24324b', CREAM = '#fff7e8', WHITE = '#ffffff';

  /* ---------- color + path helpers ---------- */
  function hx(c) { c = String(c || '#888').replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); var n = parseInt(c, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { var x = hx(a), y = hx(b); return '#' + x.map(function (v, i) { v = Math.round(v + (y[i] - v) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function sh(c, t) { return t < 0 ? mix(c, '#2a1838', -t) : mix(c, '#ffffff', t); }
  function n2(v) { return Math.round(v * 100) / 100; }
  function E(cx, cy, rx, ry) { if (ry == null) ry = rx; return 'M' + n2(cx - rx) + ' ' + n2(cy) + 'a' + rx + ' ' + ry + ' 0 1 0 ' + n2(2 * rx) + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + n2(-2 * rx) + ' 0Z'; }
  function R(x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    if (!r) return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z';
    return 'M' + (x + r) + ' ' + y + 'h' + (w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + r +
      'h' + (2 * r - w) + 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + (-r) + 'v' + (2 * r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + (-r) + 'Z';
  }
  function star(cx, cy, ro, ri, n) { n = n || 5; var p = [], i, a, r; for (i = 0; i < 2 * n; i++) { a = -Math.PI / 2 + i * Math.PI / n; r = i % 2 ? ri : ro; p.push(n2(cx + r * Math.cos(a)) + ' ' + n2(cy + r * Math.sin(a))); } return 'M' + p.join('L') + 'Z'; }
  function spark(cx, cy, r) {
    var k = n2(r * 0.16), q = function (a, b, c, d) { return 'Q' + n2(a) + ' ' + n2(b) + ' ' + n2(c) + ' ' + n2(d); };
    return 'M' + cx + ' ' + (cy - r) + q(cx + k, cy - k, cx + r, cy) + q(cx + k, cy + k, cx, cy + r) + q(cx - k, cy + k, cx - r, cy) + q(cx - k, cy - k, cx, cy - r) + 'Z';
  }
  /* mirror a path made of absolute M L C Q Z commands around x = W/2 */
  function mir(d, W) { return d.replace(/([MLCQ])([^MLCQZ]*)/g, function (m, c, s) { return c + s.trim().split(/[\s,]+/).map(function (v, i) { return i % 2 ? v : n2(W - v); }).join(' '); }); }
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (s[k] != null) t[k] = s[k]; } return t; }

  /* ---------- paint context (unique ids per drawing) ---------- */
  function Ctx(style) { this.s = style; this.id = 'ta' + (++N); this.k = 0; this.d = []; this.c = {}; }
  Ctx.prototype.u = function () { return this.id + '_' + (++this.k); };
  Ctx.prototype.def = function (key, f) { if (!this.c[key]) { var id = this.u(); this.d.push(f(id)); this.c[key] = id; } return 'url(#' + this.c[key] + ')'; };
  Ctx.prototype.rad = function (c) {
    return this.def('r' + c, function (id) { return '<radialGradient id="' + id + '" cx=".36" cy=".3" r=".9"><stop offset="0" stop-color="' + sh(c, 0.35) + '"/><stop offset=".55" stop-color="' + c + '"/><stop offset="1" stop-color="' + sh(c, -0.3) + '"/></radialGradient>'; });
  };
  Ctx.prototype.gloss = function () {
    return this.def('gl', function (id) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/></linearGradient>'; });
  };
  Ctx.prototype.blur = function (sd) {
    sd = sd || 2.5;
    return this.def('b' + sd, function (id) { return '<filter id="' + id + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + sd + '"/></filter>'; });
  };
  Ctx.prototype.clip = function (d, eo) { var id = this.u(); this.d.push('<clipPath id="' + id + '"><path d="' + d + '"' + (eo ? ' clip-rule="evenodd"' : '') + '/></clipPath>'); return 'url(#' + id + ')'; };
  /* a filled body part, painted per style */
  Ctx.prototype.solid = function (d, c, o) {
    o = o || {}; var s = this.s, P = '<path d="' + d + '"' + (o.eo ? ' fill-rule="evenodd"' : '');
    if (s === 'line') return P + ' fill="#fff" stroke="' + LINE + '" stroke-width="3" stroke-linejoin="round"/>';
    if (s === 'classic') return P + ' fill="' + c + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' + (o.inner || '');
    if (s === 'anime') {
      var dx = o.dx == null ? -5 : o.dx, dy = o.dy == null ? -6 : o.dy; /* cel shadow: flat tone + shifted base */
      return '<g clip-path="' + this.clip(d, o.eo) + '">' + P + ' fill="' + sh(c, -0.2) + '"/>' + P + ' fill="' + c + '" transform="translate(' + dx + ' ' + dy + ')"/>' + (o.inner || '') + '</g>' +
        P + ' fill="none" stroke="' + AINK + '" stroke-width="2.4" stroke-linejoin="round"/>';
    }
    var f = this.rad(c); /* 3D cartoon: volume gradient + rim light */
    if (!o.rim && !o.inner) return P + ' fill="' + f + '"/>';
    return '<g clip-path="' + this.clip(d, o.eo) + '">' + P + ' fill="' + (o.rim ? sh(c, 0.3) : f) + '"/>' + (o.rim ? P + ' fill="' + f + '" transform="translate(-2 1)"/>' : '') + (o.inner || '') + '</g>';
  };
  /* a limb: round stroked tube */
  Ctx.prototype.tube = function (d, w, c) {
    var s = this.s, p = '<path d="' + d + '" fill="none" stroke-linecap="round" stroke-linejoin="round" ';
    if (s === '3d') return p + 'stroke="' + sh(c, -0.22) + '" stroke-width="' + w + '"/>' + p + 'stroke="' + c + '" stroke-width="' + (w - 4) + '" transform="translate(-1.2 -1)"/>' +
      p + 'stroke="' + sh(c, 0.45) + '" stroke-width="' + n2(w * 0.22) + '" stroke-opacity=".75" transform="translate(' + n2(-w * 0.2) + ' ' + n2(-w * 0.12) + ')"/>';
    var ink = s === 'line' ? LINE : s === 'anime' ? AINK : INK, sw = s === 'anime' ? 2.4 : 3;
    return p + 'stroke="' + ink + '" stroke-width="' + (w + 2 * sw) + '"/>' + p + 'stroke="' + (s === 'line' ? '#fff' : c) + '" stroke-width="' + w + '"/>';
  };

  /* ---------- kid shapes (head local coords: center 100,86) ---------- */
  var HEAD = 'M100 41C128 41 147 60 147 88C147 115 126 131 100 131C74 131 53 115 53 88C53 60 72 41 100 41Z';
  var HAIR = {
    short: 'M51 102C44 56 70 32 102 33C134 34 158 58 149 102C147 90 144 80 138 72C130 68 120 64 112 56C106 64 94 68 80 67C70 67 62 72 57 84Z',
    long: 'M50 108C42 54 72 32 100 33C128 32 158 54 150 108C148 92 145 78 137 70C127 68 116 64 106 54C98 64 86 68 74 67C64 70 57 82 50 108Z',
    pig: 'M51 98C44 54 72 32 100 33C128 32 156 54 149 98C147 86 142 76 134 70C124 68 110 64 100 54C90 64 76 68 66 70C58 76 53 86 51 98Z',
    aShort: 'M51 102C42 54 70 28 104 30C136 32 160 56 149 102L145 86L140 92L137 70L127 77L121 58L111 70L103 52L94 68L85 57L78 72L70 63L64 84L58 79Z',
    aGirl: 'M50 108C42 54 72 30 100 31C128 30 158 54 150 108L146 90L141 98L137 70L128 77L122 59L113 71L104 53L96 69L88 57L80 73L72 61L66 82L60 76L56 92Z',
    backLong: 'M100 34C142 34 160 62 158 100C156 128 164 148 160 164C146 172 126 166 118 154L82 154C74 166 54 172 40 164C36 148 44 128 42 100C40 62 58 34 100 34Z',
    aBackLong: 'M100 34C142 34 160 62 158 100C156 128 162 150 160 166L150 157L144 170L134 157L124 165L118 154L82 154L76 165L66 157L56 170L50 157L40 166C38 150 44 128 42 100C40 62 58 34 100 34Z',
    pigtail: 'M46 68C24 62 15 84 21 101C25 113 38 116 45 106C50 97 52 80 46 68Z',
    curlCap: 'M54 92C50 56 72 38 100 38C128 38 150 56 146 92C140 76 124 64 100 62C76 64 60 76 54 92Z',
    hijab: 'M100 28C150 28 162 66 157 102C155 120 162 132 168 144C152 164 126 170 100 170C74 170 48 164 32 144C38 132 45 120 43 102C38 66 50 28 100 28Z'
  };
  function spikyD() {
    var p = ['M53 102'], i, a, n = 7;
    for (i = 0; i <= 2 * n; i++) { a = (192 + 156 * i / (2 * n)) * Math.PI / 180; var r = i % 2 ? 62 : 47; p.push('L' + n2(100 + r * Math.cos(a)) + ' ' + n2(86 + r * 0.95 * Math.sin(a))); }
    return p.join('') + 'L147 102L141 86L135 64L127 70L118 58L108 68L98 56L88 67L78 58L70 70L63 62L58 86Z';
  }
  var POSES = {
    wave: [[72, 140, 60, 164, 64, 186], [128, 140, 154, 132, 160, 100]],
    happy: [[72, 140, 50, 132, 42, 104], [128, 140, 150, 132, 158, 104]],
    read: [[72, 140, 58, 170, 70, 174], [128, 140, 142, 170, 130, 174]]
  };
  var KDEF = { style: '3d', girl: false, skin: '#f6c9a4', hair: '#5a3520', shirt: SKY, pose: 'wave', eyes: '#6b4426' };

  function kid(opts) {
    var o = assign({}, KDEF, opts), s = o.style, C = new Ctx(s), T = s === '3d', A = s === 'anime', L = s === 'line', K = s === 'classic';
    var girl = !!o.girl, hs = o.hairStyle || (girl ? 'long' : 'short'), hj = hs === 'hijab';
    var skin = o.skin, hair = o.hair, shirt = o.shirt, eye = o.eyes, pose = POSES[o.pose] ? o.pose : 'wave', arms = POSES[pose];
    var ink = L ? LINE : A ? AINK : INK, shoe = o.shoes || sh(shirt, -0.3), pants = o.pants || '#4a6fb5';
    var browBase = hj ? (o.hijab ? hair : '#3a2418') : hair, browCol = L ? LINE : sh(browBase, -0.25), scarf = o.hijab || hair;
    var out = '', hg = '', bd = '', hd = '', ar = '', i;

    /* ground shadow */
    if (T) out += '<ellipse cx="100" cy="229" rx="58" ry="9" fill="' + C.def('sh', function (id) { return '<radialGradient id="' + id + '"><stop offset="0" stop-color="#1b1640" stop-opacity=".35"/><stop offset="1" stop-color="#1b1640" stop-opacity="0"/></radialGradient>'; }) + '"/>';
    else if (!L) out += '<ellipse cx="100" cy="229" rx="50" ry="6" fill="' + NAVY + '" opacity=".12"/>';

    /* back hair */
    if (hs === 'long') hg = C.solid(A ? HAIR.aBackLong : HAIR.backLong, hair, { rim: T });
    if (hs === 'pigtails') hg = C.solid(HAIR.pigtail, hair, { rim: T }) + C.solid(mir(HAIR.pigtail, 200), hair, { rim: T });
    if (hs === 'curly') {
      hg = C.solid(E(100, 80, 50, 44), hair);
      for (i = 160; i <= 380; i += 22) { var ra = i * Math.PI / 180; hg += C.solid(E(n2(100 + 50 * Math.cos(ra)), n2(82 + 46 * Math.sin(ra)), 15), hair, { rim: T }); }
    }

    /* body */
    bd += C.tube('M100 114L100 132', 18, skin);
    bd += C.tube('M88 198L88 218', 13, skin) + C.tube('M112 198L112 218', 13, skin);
    bd += C.tube('M88 215L88 220', 14.5, '#f4f6fb') + C.tube('M112 215L112 220', 14.5, '#f4f6fb');
    bd += C.solid(E(85, 226, 12.5, 7), shoe, { dx: -2, dy: -2 }) + C.solid(E(115, 226, 12.5, 7), shoe, { dx: -2, dy: -2 });
    if (!girl) {
      bd += C.solid('M67 180L133 180L136 204C136 207 134 208 131 208L104 208L100 196L96 208L69 208C66 208 64 207 64 204Z', pants, { dx: -3, dy: -3 });
      bd += C.solid('M66 146C66 132 80 126 100 126C120 126 134 132 134 146L136 182C136 186 133 188 129 188L71 188C67 188 64 186 64 182Z', shirt, { rim: T, dx: -4, dy: -3 });
      bd += '<path d="M88 127Q100 138 112 127" fill="none" stroke="' + (L ? LINE : sh(shirt, -0.3)) + '" stroke-width="3" stroke-linecap="round"/>';
      bd += C.solid(star(100, 160, 11, 5), SUN, { dx: -1.5, dy: -1.5 });
    } else {
      bd += C.solid('M70 144C70 132 82 126 100 126C118 126 130 132 130 144L142 194C143 201 128 206 100 206C72 206 57 201 58 194Z', shirt, { rim: T, dx: -4, dy: -3 });
      bd += '<path d="M61 191Q100 201 139 191" fill="none" stroke="' + (L ? LINE : sh(shirt, 0.5)) + '" stroke-width="' + (L ? 2 : 4) + '" stroke-linecap="round"/>';
      if (!hj) bd += C.solid('M84 128C84 138 98 140 100 131C102 140 116 138 116 128C110 124 90 124 84 128Z', WHITE, { dx: -1, dy: -1 });
      bd += C.solid(E(100, 160, 4), WHITE, { dx: -1, dy: -1 }) + C.solid(E(100, 174, 4), WHITE, { dx: -1, dy: -1 });
    }

    /* head */
    if (!hj) {
      hd += C.solid(E(54, 95, 8.5, 10), skin, { dx: -2, dy: -2 }) + C.solid(E(146, 95, 8.5, 10), skin, { dx: -2, dy: -2 });
      if (!L) hd += '<path d="' + E(55, 95, 3.8, 5.5) + E(145, 95, 3.8, 5.5) + '" fill="' + sh(skin, -0.2) + '" opacity=".6"/>';
    }
    hd += C.solid(HEAD, skin, { rim: T, dx: -3, dy: -3 });
    if (T) hd += '<ellipse cx="86" cy="66" rx="17" ry="9" fill="#fff" opacity=".28" filter="' + C.blur(4) + '"/>';

    /* eyes */
    var EX = A ? 19 : 17, EY = A ? 93 : 92, lk = pose === 'read' ? 2.5 : 0, sclAll = '', eW = '', eP = '', lids = '', brow = '';
    [-1, 1].forEach(function (sd) {
      var ex = 100 + sd * EX, scl;
      if (T) {
        scl = E(ex, EY, 10, 12);
        eW += '<path d="' + scl + '" fill="' + C.def('scl', function (id) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6dcef"/><stop offset=".45" stop-color="#fff"/></linearGradient>'; }) + '"/>';
        eP += '<circle cx="' + ex + '" cy="' + (EY + 1.5 + lk) + '" r="8" fill="' + C.def('ir' + eye, function (id) { return '<radialGradient id="' + id + '" cx=".5" cy=".64" r=".62"><stop offset="0" stop-color="' + sh(eye, 0.5) + '"/><stop offset=".55" stop-color="' + eye + '"/><stop offset="1" stop-color="' + sh(eye, -0.5) + '"/></radialGradient>'; }) + '"/>' +
          '<circle cx="' + ex + '" cy="' + (EY + 1.5 + lk) + '" r="4.3" fill="#1a1026"/><circle cx="' + (ex - 3) + '" cy="' + (EY - 2 + lk) + '" r="2.8" fill="#fff"/><circle cx="' + (ex + 3.2) + '" cy="' + (EY + 5 + lk) + '" r="1.3" fill="#fff"/>';
        lids += '<path d="M' + (ex - 10.4) + ' ' + (EY - 0.5) + 'A10.4 12.4 0 0 1 ' + (ex + 10.4) + ' ' + (EY - 0.5) + 'M' + (ex + sd * 9.6) + ' ' + (EY - 4.5) + 'l' + (sd * 4) + ' -3' +
          (girl ? 'M' + (ex + sd * 7.4) + ' ' + (EY - 8.6) + 'l' + (sd * 3.2) + ' -3.4' : '') + '" fill="none" stroke="#2a1a2e" stroke-width="2.3" stroke-linecap="round"/>';
        brow += '<path d="M' + (ex - 7) + ' ' + (EY - 17) + 'Q' + ex + ' ' + (EY - 21.5) + ' ' + (ex + 7) + ' ' + (EY - 17) + '" fill="none" stroke="' + browCol + '" stroke-width="3.2" stroke-linecap="round"/>';
      } else if (A) {
        scl = E(ex, EY, 10.5, 13);
        eW += '<path d="' + scl + '" fill="#fff"/>';
        eP += '<path d="' + E(ex, EY + 2 + lk, 8.2, 10.8) + '" fill="' + C.def('ai' + eye, function (id) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sh(eye, -0.6) + '"/><stop offset=".55" stop-color="' + eye + '"/><stop offset="1" stop-color="' + sh(eye, 0.55) + '"/></linearGradient>'; }) + '"/>' +
          '<path d="' + E(ex, EY + 1 + lk, 3.6, 5.4) + '" fill="' + sh(eye, -0.75) + '"/><path d="' + E(ex - 3.4, EY - 3.5 + lk, 3.4, 4.4) + E(ex + 3.4, EY + 6 + lk, 1.7) + '" fill="#fff"/>';
        lids += '<path d="M' + (ex - sd * 10.6) + ' ' + (EY - 1) + 'Q' + ex + ' ' + (EY - 22) + ' ' + (ex + sd * 12) + ' ' + (EY - 4) + '" fill="none" stroke="' + AINK + '" stroke-width="3.6" stroke-linecap="round"/>' +
          '<path d="M' + (ex + sd * 11) + ' ' + (EY - 4) + 'l' + (sd * 3.5) + ' -3' + (girl ? 'M' + (ex + sd * 9) + ' ' + (EY - 8) + 'l' + (sd * 3) + ' -3.6' : '') + 'M' + (ex + sd * 3) + ' ' + (EY + 13.2) + 'Q' + (ex + sd * 7) + ' ' + (EY + 12.6) + ' ' + (ex + sd * 9) + ' ' + (EY + 10) +
          '" fill="none" stroke="' + AINK + '" stroke-width="1.8" stroke-linecap="round"/>';
        brow += '<path d="M' + (ex - sd * 6) + ' ' + (EY - 20) + 'Q' + (ex + sd * 1) + ' ' + (EY - 23.5) + ' ' + (ex + sd * 8) + ' ' + (EY - 20.5) + '" fill="none" stroke="' + browCol + '" stroke-width="2" stroke-linecap="round"/>';
      } else {
        scl = E(ex, EY, 7.5, 9.5);
        eW += '<path d="' + scl + '" fill="#fff" stroke="' + ink + '" stroke-width="2.6"/>';
        eP += '<circle cx="' + (ex + 0.5) + '" cy="' + (EY + 1.5 + lk) + '" r="5" fill="' + ink + '"/><circle cx="' + (ex - 1.2) + '" cy="' + (EY - 0.3 + lk) + '" r="1.8" fill="#fff"/>';
        brow += '<path d="M' + (ex - 6) + ' ' + (EY - 15) + 'Q' + ex + ' ' + (EY - 19) + ' ' + (ex + 6) + ' ' + (EY - 15) + '" fill="none" stroke="' + browCol + '" stroke-width="2.8" stroke-linecap="round"/>';
      }
      sclAll += scl;
    });
    hd += eW + '<g clip-path="' + C.clip(sclAll) + '"><g class="ta-eyes">' + eP + '</g></g>' + lids + (A ? '' : brow);

    /* cheeks, nose, mouth */
    if (T) hd += '<path d="' + E(74, 108, 8.5, 5.5) + E(126, 108, 8.5, 5.5) + '" fill="#ff6f8e" opacity=".55" filter="' + C.blur(3) + '"/><path d="' + E(77, 105.5, 2.2, 1.4) + E(129, 105.5, 2.2, 1.4) + '" fill="#fff" opacity=".6"/>';
    else if (!L) hd += '<path d="' + E(74, 108, 7, 4.2) + E(126, 108, 7, 4.2) + '" fill="#ff8fa3" opacity="' + (A ? 0.5 : 0.6) + '"/>';
    if (A) hd += '<path d="M71 106l-2 4M75 106l-2 4M79 106l-2 4M123 106l-2 4M127 106l-2 4M131 106l-2 4" stroke="#ff5f80" stroke-width="1.2" stroke-linecap="round"/>';
    if (T) hd += '<path d="' + E(100, 104, 3.6, 2.6) + '" fill="' + sh(skin, -0.25) + '" opacity=".5"/><circle cx="98.8" cy="103" r="1" fill="#fff" opacity=".7"/>';
    else if (A) hd += '<path d="M100.5 103.5l-1.6 2.6" stroke="' + sh(skin, -0.35) + '" stroke-width="1.6" stroke-linecap="round"/>';
    else hd += '<path d="M97 104Q100 106.5 103 104" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>';
    if (pose === 'read') {
      hd += A ? '<path d="M95 113Q100 116.5 105 113" fill="none" stroke="' + AINK + '" stroke-width="1.8" stroke-linecap="round"/>'
        : '<path d="M92 112Q100 118.5 108 112" fill="none" stroke="' + (T ? '#6e2236' : ink) + '" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (T) {
      hd += '<path d="M89 111Q100 114 111 111Q109 125 100 125Q91 125 89 111Z" fill="#6e2236"/><path d="M91.5 112.4Q100 115 108.5 112.4L108 115Q100 117.2 92 115Z" fill="#fff"/><path d="' + E(100, 121.4, 5.5, 2.6) + '" fill="#ff7f93"/>';
    } else if (A) {
      hd += '<path d="M94 112Q100 113.5 106 112Q104.5 119 100 119Q95.5 119 94 112Z" fill="#b23a52" stroke="' + AINK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="' + E(100, 117, 3, 1.4) + '" fill="#ff8a9b"/>';
    } else {
      hd += '<path d="M90 111Q100 114 110 111Q108 124 100 124Q92 124 90 111Z" fill="' + (L ? '#fff' : '#e0566e') + '" stroke="' + ink + '" stroke-width="2.6" stroke-linejoin="round"/>' + (K ? '<path d="' + E(100, 120, 4.5, 2) + '" fill="#ff9aaa"/>' : '');
    }

    /* front hair / hijab */
    var hl = T ? '<path d="M66 62Q100 36 134 62" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".42" filter="' + C.blur(3) + '"/>'
      : A ? '<path d="' + [[66, 60, -0.5], [82, 50, -0.25], [100, 47, 0], [118, 50, 0.25], [134, 60, 0.5]].map(function (g) { var x = g[0], y = g[1], t = g[2] * 6; return 'M' + (x - 6) + ' ' + n2(y - t) + 'Q' + x + ' ' + (y - 4) + ' ' + (x + 6) + ' ' + n2(y + t) + 'Q' + x + ' ' + (y + 1) + ' ' + (x - 6) + ' ' + n2(y - t) + 'Z'; }).join('') + '" fill="' + sh(hair, 0.5) + '"/>'
        : K ? '<path d="M72 54Q90 44 108 46" fill="none" stroke="' + sh(hair, 0.35) + '" stroke-width="4" stroke-linecap="round"/>' : '';
    var ho = { rim: T, inner: hl };
    if (hs === 'short') hd += C.solid(A ? HAIR.aShort : HAIR.short, hair, ho);
    if (hs === 'long' || hs === 'pigtails') hd += C.solid(A ? HAIR.aGirl : hs === 'long' ? HAIR.long : HAIR.pig, hair, ho);
    if (hs === 'pigtails') hd += C.solid(E(51, 78, 5.5), o.tie || SUN, { dx: -1.5, dy: -1.5 }) + C.solid(E(149, 78, 5.5), o.tie || SUN, { dx: -1.5, dy: -1.5 });
    if (hs === 'spiky') hd += C.solid(spikyD(), hair, ho);
    if (hs === 'curly') {
      hd += C.solid(HAIR.curlCap, hair);
      [[58, 80, 9], [142, 80, 9], [68, 64, 10], [132, 64, 10], [83, 56, 11], [117, 56, 11], [100, 53, 11]].forEach(function (p) { hd += C.solid(E(p[0], p[1], p[2]), hair, { rim: T, dx: -2.5, dy: -3 }); });
    }
    if (hj) {
      if (!L) hd += '<path d="M63 90A37 42 0 0 1 137 90" fill="none" stroke="' + (o.band || '#fff3e3') + '" stroke-width="9"/>';
      hd += C.solid(HAIR.hijab + E(100, 90, 37, 42), scarf, { eo: 1, rim: T, dx: -3, dy: -4 });
      hd += '<path d="M62 136Q80 156 100 160M138 136Q122 152 110 158M50 112Q54 128 64 138" fill="none" stroke="' + (L ? LINE : sh(scarf, -0.28)) + '" stroke-width="' + (L ? 2 : 2.4) + '" stroke-linecap="round" opacity="' + (L ? 1 : 0.6) + '"/>';
      if (T) hd += '<path d="M70 40Q100 26 130 40" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".35" filter="' + C.blur(3) + '"/>';
      hd += C.solid(E(130, 133, 4.5), SUN, { dx: -1, dy: -1 });
    }
    if (A) hd += brow;

    /* arms */
    function arm(a) { return C.tube('M' + a[0] + ' ' + a[1] + 'Q' + a[2] + ' ' + a[3] + ' ' + a[4] + ' ' + a[5], 12.5, skin); }
    function slv(a) { var t = girl ? 0.36 : 0.42; return C.tube('M' + a[0] + ' ' + a[1] + 'L' + n2(a[0] + (a[2] - a[0]) * t) + ' ' + n2(a[1] + (a[3] - a[1]) * t), girl ? 20 : 18, shirt); }
    function hand(a) { return C.solid(E(a[4], a[5], 8, 8.5), skin, { dx: -2, dy: -2 }); }
    var aL = arms[0], aR = arms[1];
    if (pose === 'read') {
      ar = arm(aL) + arm(aR) + slv(aL) + slv(aR) +
        C.solid('M62 156L100 163L138 156L140 190L100 198L60 190Z', o.book || GRAPE, { dx: -2, dy: -2 }) +
        C.solid('M66 154Q84 149 100 158L100 191Q84 183 66 186Z', CREAM, { dx: -2, dy: -2 }) + C.solid(mir('M66 154Q84 149 100 158L100 191Q84 183 66 186Z', 200), CREAM, { dx: -2, dy: -2 }) +
        '<path d="M73 163Q85 160 95 165M73 170Q85 167 95 172M73 177Q85 174 95 179M105 165Q115 160 127 163M105 172Q115 167 127 170" fill="none" stroke="' + (L ? LINE : '#c3cadf') + '" stroke-width="1.6" stroke-linecap="round"/>' +
        hand(aL) + hand(aR);
    } else if (pose === 'happy') {
      ar = arm(aL) + slv(aL) + hand(aL) + arm(aR) + slv(aR) + hand(aR);
    } else {
      ar = arm(aL) + slv(aL) + hand(aL) + '<g class="ta-wave" style="transform-origin:128px 140px">' + arm(aR) + slv(aR) +
        C.solid(E(152.5, 104, 3.6, 2.8), skin, { dx: -1, dy: -1 }) + C.solid(E(160, 99, 8.5, 9), skin, { dx: -2, dy: -2 }) + '</g>';
    }

    var hT = A ? ' transform="translate(100 128) scale(1.12) translate(-100 -128)"' : '';
    return '<svg class="ta-kid ta-' + s + '" viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg"><defs>' + C.d.join('') + '</defs>' + out +
      '<g' + hT + '>' + hg + '</g>' + bd + '<g' + hT + '>' + hd + '</g>' + ar + '</svg>';
  }

  /* ---------- glossy clay icons (viewBox 0 0 120 120) ---------- */
  var HEART = 'M60 98C20 72 14 48 26 34C38 20 56 26 60 40C64 26 82 20 94 34C106 48 100 72 60 98Z';
  var ICONS = {
    book: function (P, F, S, rs) {
      return P(R(34, 24, 60, 80, 8), CREAM) + S('M89 32V97M92 36V99', '#e2d6bf', 1.5) + P(R(26, 16, 60, 80, 9), SKY) + F(R(32, 16, 6, 80), '#fff', ' opacity=".25"') +
        P(R(46, 32, 30, 13, 5), CREAM) + P(star(61, 67, 13, 6), SUN, rs(SUN));
    },
    'storybook-open': function (P, F, S) {
      var pg = 'M60 44Q40 30 16 36L16 92Q40 86 60 98Z';
      return P('M60 46Q38 34 10 40L10 98Q38 92 60 104Q82 92 110 98L110 40Q82 34 60 46Z', BERRY) + P(pg, CREAM) + P(mir(pg, 120), CREAM) + S('M60 45V97', '#e6d9c2', 1.5) +
        S('M24 50Q40 46 52 52M24 60Q40 56 52 62M24 70Q40 66 52 72M68 52Q80 46 96 50M68 62Q80 56 96 60M68 72Q80 66 96 70', '#d5d9e6', 2.4) +
        P(spark(60, 20, 10), SUN) + P(spark(86, 16, 6), SKY) + P(spark(36, 18, 5), LEAF);
    },
    notebook: function (P, F, S, rs) {
      var r = '', i; for (i = 0; i < 6; i++) r += P(R(23, 23 + i * 13, 18, 6, 3), '#c9d1e3');
      return P(R(30, 14, 64, 90, 10), LEAF) + P(R(38, 20, 50, 78, 6), WHITE) + S('M46 38H82M46 50H82M46 62H82M46 74H72', '#b9c8ef', 2.4) + S('M52 24V94', BERRY, 1.5, ' opacity=".5"') + r +
        P(star(80, 86, 8, 3.6), SUN, rs(SUN));
    },
    crayons: function (P, F) {
      function cr(c, a) {
        return '<g transform="translate(60 98) rotate(' + a + ')">' + P(R(-8, -56, 16, 56, 3), c) + P('M-8 -56L0 -76L8 -56Z', sh(c, 0.1)) + F(R(-8, -46, 16, 6), '#fff', ' opacity=".55"') + F(R(-8, -16, 16, 6), '#fff', ' opacity=".55"') + '</g>';
      }
      return cr(BERRY, -24) + cr(SKY, 24) + cr(SUN, 0);
    },
    'coloring-page': function (P, F, S) {
      var pet = '', k, a;
      for (k = 0; k < 6; k++) { a = k * Math.PI / 3; pet += (k < 3 ? F(E(n2(57 + 12 * Math.cos(a)), n2(46 + 12 * Math.sin(a)), 8), BERRY) : '') + S(E(n2(57 + 12 * Math.cos(a)), n2(46 + 12 * Math.sin(a)), 8), NAVY, 2.4); }
      return P(R(22, 12, 72, 94, 8), WHITE) + S('M57 58V92M57 80Q70 70 75 78Q67 86 57 82', NAVY, 2.4) + pet + P(E(57, 46, 7), SUN) +
        '<g transform="translate(96 100) rotate(-40)">' + P(R(-6, -24, 12, 36, 3), LEAF) + P('M-6 -24L0 -36L6 -24Z', sh(LEAF, 0.1)) + F(R(-6, -14, 12, 5), '#fff', ' opacity=".5"') + '</g>';
    },
    maze: function (P, F, S, rs) {
      return P(R(16, 16, 88, 88, 18), LEAF) + S('M30 30H90V58M30 30V90H58M44 44H76V76H58M44 44V76M90 72V90H72', CREAM, 6) + P(E(37, 62, 5), BERRY) + P(star(60, 60, 9, 4), SUN, rs(SUN, 3));
    },
    puzzle: function (P, F, S, rs) {
      var d = 'M30 42H50A10 10 0 1 1 70 42H90V62A10 10 0 1 1 90 82V102H30V82A10 10 0 1 0 30 62Z';
      return P(d, SUN, rs(SUN, 5) + ' transform="translate(14 -10) scale(.6) translate(30 10)"') + P(d, GRAPE, rs(GRAPE, 5) + ' transform="translate(-6 0)"') + P(spark(100, 96, 7), SKY);
    },
    'magic-wand': function (P, F, S, rs) {
      return S('M30 94L70 54', NAVY, 10) + S('M64 60L70 54', '#fff', 10) + S('M31 89L60 60', '#fff', 2.5, ' opacity=".35"') + P(star(82, 40, 24, 11), SUN, rs(SUN)) +
        P(spark(40, 40, 8), SKY) + P(spark(100, 84, 7), BERRY) + P(spark(70, 90, 4), GRAPE);
    },
    sparkles: function (P) { return P(spark(50, 64, 36), SUN) + P(spark(92, 30, 16), SKY) + P(spark(94, 90, 12), BERRY); },
    camera: function (P, F) {
      return P(R(36, 24, 26, 16, 6), sh(SKY, -0.15)) + P(R(20, 28, 12, 10, 3), BERRY) + P(R(14, 34, 92, 64, 16), SKY) + P(E(60, 68, 24), NAVY) + P(E(60, 68, 17), GRAPE) + F(E(60, 68, 9), '#1a1640') +
        F(E(53, 61, 5), '#fff', ' opacity=".85"') + F(E(66, 74, 2.2), '#fff', ' opacity=".6"') + P(R(82, 42, 14, 9, 3), SUN);
    },
    'photo-cartoon': function (P, F, S) {
      return '<g transform="rotate(-8 40 62)">' + P(R(10, 30, 52, 62, 6), WHITE) + F(R(16, 36, 40, 42, 3), '#a3b1c7') + F('M16 78L30 56L40 66L48 58L56 70L56 78Z', '#6d7c96') + F(E(46, 46, 5), '#dfe5ee') + '</g>' +
        '<g transform="rotate(8 82 60)">' + P(R(56, 24, 54, 66, 8), WHITE) + F(R(62, 30, 42, 42, 5), '#bcdcff') + P('M70 72C70 63 96 63 96 72Z', BERRY) + P(E(83, 54, 13), '#ffd2b0') +
        P('M70 53C69 38 97 37 96 53C92 46 84 44 78 47C75 48 72 50 70 53Z', '#6b3e1f') + F(E(78.5, 55, 2, 2.6) + E(87.5, 55, 2, 2.6), NAVY) + F(E(75, 60, 2.6, 1.5) + E(91, 60, 2.6, 1.5), BERRY, ' opacity=".55"') +
        S('M79.5 61Q83 64 86.5 61', NAVY, 1.8) + '</g>' + P(spark(62, 16, 10), SUN) + P(spark(46, 104, 6), GRAPE) + P(spark(112, 96, 5), SKY);
    },
    'pencil-name': function (P, F, S) {
      return P(R(12, 54, 76, 44, 12), SKY) + F(E(24, 76, 4.5), '#fff', ' opacity=".9"') + S('M36 80Q41 68 46 80T56 80T66 80T76 78', '#fff', 4) +
        '<g transform="translate(86 44) rotate(40)">' + P(R(-8, -40, 16, 11, 4), BERRY) + P(R(-8, -31, 16, 8, 1), '#c3cbe0') + P(R(-8, -24, 16, 48, 2), SUN) + F(R(-3, -24, 4, 48), '#fff', ' opacity=".3"') +
        P('M-8 24L0 42L8 24Z', '#f3cf9c') + F('M-3 35L0 42L3 35Z', NAVY) + '</g>';
    },
    shelf: function (P, F) {
      var wd = '#c98a52', dk = sh(wd, -0.45);
      return P(R(14, 12, 92, 98, 10), wd) + F(R(22, 20, 76, 38, 5), dk) + F(R(22, 64, 76, 38, 5), dk) +
        P(R(26, 26, 10, 32, 2), SKY) + P(R(38, 22, 9, 36, 2), BERRY) + P(R(49, 28, 12, 30, 2), SUN) + P(R(64, 26, 9, 32, 2), LEAF, ' transform="rotate(12 68 58)"') + P(E(87, 50, 8), ORANGE) +
        P(R(26, 72, 12, 30, 2), GRAPE) + P(R(40, 68, 9, 34, 2), ORANGE) + P(R(51, 74, 10, 28, 2), SKY) + P(E(82, 80, 9, 8), LEAF) + P(R(74, 86, 16, 16, 3), BERRY);
    },
    cart: function (P, F, S) {
      return P(R(40, 16, 22, 22, 4), SUN) + P(E(74, 26, 11), BERRY) + P('M24 34L98 34L90 74L36 74Z', SKY) + S('M46 42L50 70M62 42V70M78 42L75 70M30 52H94M33 62H92', '#fff', 2.4, ' opacity=".45"') +
        S('M8 24H20L36 74L40 84H92', NAVY, 6) + P(E(46, 94, 8), NAVY) + F(E(46, 94, 3), '#c9d1e3') + P(E(84, 94, 8), NAVY) + F(E(84, 94, 3), '#c9d1e3');
    },
    gift: function (P, F) {
      return P(R(22, 54, 76, 50, 8), BERRY) + P(R(54, 54, 12, 50), SUN) + P(R(16, 42, 88, 18, 6), sh(BERRY, 0.1)) + P(R(54, 42, 12, 18), SUN) +
        P('M60 42C46 18 24 30 40 42Z', SUN) + P(mir('M60 42C46 18 24 30 40 42Z', 120), SUN) + P(E(60, 42, 7), sh(SUN, -0.08)) + F(E(34, 74, 3) + E(84, 88, 3) + E(36, 94, 2.5) + E(86, 68, 2.5), '#fff', ' opacity=".6"');
    },
    truck: function (P, F) {
      return P(R(8, 34, 66, 50, 8), SKY) + P('M74 48L94 48C97 48 99 49 100 51L110 66C111 68 112 70 112 72L112 80C112 82 110 84 108 84L74 84Z', ORANGE) + F('M80 54L93 54L102 67L80 67Z', '#d8ecff') +
        P(HEART, BERRY, ' transform="translate(41 59) scale(.3) translate(-60 -60)"') + F(R(8, 80, 104, 6, 3), NAVY, ' opacity=".25"') +
        P(E(30, 88, 11), NAVY) + F(E(30, 88, 4.5), '#c9d1e3') + P(E(90, 88, 11), NAVY) + F(E(90, 88, 4.5), '#c9d1e3');
    },
    star: function (P, F, S, rs) { return P(star(60, 62, 46, 21), SUN, rs(SUN)) + P(spark(102, 22, 7), SKY); },
    heart: function (P, F, S, rs) { return P(HEART, BERRY, rs(BERRY)) + P(spark(98, 24, 7), SUN); },
    lock: function (P, F, S) {
      return S('M40 56V42A20 20 0 0 1 80 42V56', '#aab4c8', 11) + S('M38 52V42A20 20 0 0 1 56 22', '#fff', 3, ' opacity=".55"') + P(R(26, 50, 68, 54, 14), SUN) + F(E(60, 72, 7) + 'M56 74L64 74L62 90L58 90Z', NAVY);
    },
    'globe-ar': function (P, F, S, rs, C) {
      return S('M60 96V106', NAVY, 6) + P(R(38, 102, 44, 8, 4), NAVY) + P(E(60, 56, 40), SKY) +
        F('M30 40C38 28 52 30 50 40C48 48 38 46 36 56C34 62 24 58 24 50C24 46 26 42 30 40ZM70 76C78 70 92 72 92 80C90 88 80 94 72 92C66 90 64 80 70 76ZM74 24C82 22 92 30 88 36C84 38 76 34 74 24Z', LEAF) +
        F(E(60, 56, 40), C.gloss()) + '<text x="60" y="72" text-anchor="middle" font-family="Tahoma,\'Segoe UI\',Arial,sans-serif" font-size="48" font-weight="700" fill="#fff" stroke="' + sh(SKY, -0.45) + '" stroke-width="3" paint-order="stroke">ع</text>';
    },
    palette: function (P) {
      return P('M60 14C90 14 108 34 108 58C108 74 96 80 86 76C76 72 68 78 72 88C76 98 68 106 56 106C30 106 12 86 12 60C12 34 32 14 60 14Z', '#f2d2a2') +
        P(E(36, 46, 9), BERRY) + P(E(58, 32, 9), SUN) + P(E(82, 38, 9), LEAF) + P(E(32, 72, 9), SKY) + P(E(50, 90, 8), GRAPE);
    },
    printer: function (P, F) {
      return P(R(32, 16, 56, 32, 4), WHITE) + P(R(12, 42, 96, 44, 14), SKY) + F(R(24, 72, 72, 7, 3.5), NAVY) + P(R(30, 76, 60, 30, 3), WHITE) +
        F(E(46, 90, 6), SUN) + F('M56 101L66 86L76 101Z', LEAF) + F('M68 101L76 92L84 101Z', sh(LEAF, -0.15)) + P(E(94, 54, 4), LEAF) + P(E(82, 54, 4), SUN);
    },
    eye: function (P, F, S) {
      return P('M8 60C28 28 92 28 112 60C92 92 28 92 8 60Z', WHITE) + P(E(60, 60, 21), SKY) + F(E(60, 60, 10), NAVY) + F(E(53, 53, 5), '#fff') + F(E(67, 67, 2.5), '#fff', ' opacity=".8"') +
        S('M8 60C28 28 92 28 112 60', NAVY, 3);
    },
    speaker: function (P, F, S) {
      return P('M18 46L36 46L60 26C62 24 64 25 64 28L64 92C64 95 62 96 60 94L36 74L18 74C16 74 14 72 14 70L14 50C14 48 16 46 18 46Z', GRAPE) + S('M76 46Q84 60 76 74', SKY, 7) + S('M88 34Q104 60 88 86', SKY, 7);
    },
    rocket: function (P, F) {
      var fin = 'M42 60L24 86L44 82Z';
      return '<g transform="rotate(35 60 60)">' + P('M48 84Q60 116 72 84Z', ORANGE) + P('M53 84Q60 104 67 84Z', SUN) + P(fin, BERRY) + P(mir(fin, 120), BERRY) +
        P('M60 10C80 24 86 52 80 86L40 86C34 52 40 24 60 10Z', '#f1f4fb') + P('M60 10C70 18 76 28 79 40L41 40C44 28 50 18 60 10Z', BERRY) +
        P(E(60, 56, 12), '#c9d1e3') + P(E(60, 56, 8.5), SKY) + F(E(57, 53, 3), '#fff', ' opacity=".8"') + P(R(44, 84, 32, 6, 3), '#8a96b0') + '</g>' + P(spark(24, 26, 7), SUN) + P(spark(98, 96, 5), SKY);
    },
    castle: function (P, F, S) {
      var lv = sh(GRAPE, 0.45), md = sh(GRAPE, 0.3), t = '', x;
      for (x = 34; x < 86; x += 14) t += P(R(x, 44, 10, 12, 2), md);
      return S('M60 46V22', NAVY, 2.5) + P('M60 22L76 27L60 32Z', SUN) + t + P(R(34, 52, 52, 54, 2), md) + P(R(12, 40, 26, 66, 4), lv) + P(R(82, 40, 26, 66, 4), lv) +
        P('M8 42L25 8L42 42Z', BERRY) + P('M78 42L95 8L112 42Z', BERRY) + P('M48 106L48 86A12 12 0 0 1 72 86L72 106Z', ORANGE) + F(R(20, 58, 10, 14, 5) + R(90, 58, 10, 14, 5) + R(55, 62, 10, 12, 5), NAVY);
    },
    lion: function (P, F, S) {
      var m = '', k, a;
      for (k = 0; k < 12; k++) { a = k * Math.PI / 6; m += P(E(n2(60 + 34 * Math.cos(a)), n2(60 + 32 * Math.sin(a)), 15), ORANGE); }
      return m + P(E(36, 38, 9), SUN) + P(E(84, 38, 9), SUN) + F(E(36, 38, 4.5) + E(84, 38, 4.5), sh(ORANGE, 0.1)) + P(E(60, 62, 30, 28), SUN) + P(E(60, 76, 16, 11), CREAM) +
        F(E(48, 58, 4, 5) + E(72, 58, 4, 5), NAVY) + F(E(46.6, 56.3, 1.5) + E(70.6, 56.3, 1.5), '#fff') + F(E(42, 70, 4, 2.5) + E(78, 70, 4, 2.5), BERRY, ' opacity=".45"') +
        P('M53 68L67 68C67 73 63 76 60 76C57 76 53 73 53 68Z', '#8a4b2d') + S('M60 76V80M52 80Q56 85 60 80Q64 85 68 80', '#8a4b2d', 2.2);
    },
    fish: function (P, F, S, rs, C) {
      var b = 'M14 60C28 30 80 28 94 60C80 92 28 90 14 60Z';
      return P('M84 60L110 38Q102 60 110 82Z', SUN) + P('M48 36Q62 20 74 38Z', SUN) + P('M52 82Q60 96 70 82Z', SUN) + P(b, ORANGE) +
        '<g clip-path="' + C.clip(b) + '">' + S('M46 30Q38 60 46 90M68 30Q62 60 68 90', '#fff', 6) + '</g>' + F(E(30, 54, 7), '#fff') + F(E(31, 55, 4), NAVY) + F(E(29.5, 53, 1.5), '#fff') +
        S('M18 66Q22 69 27 67', NAVY, 2) + S(E(104, 22, 5) + E(96, 10, 3), SKY, 2.5);
    },
    camel: function (P, F, S) {
      var sd = '#e3a95f', lg = sh(sd, -0.15);
      return S('M36 78V104M48 80V104M70 80V104M80 78V104', lg, 8) + S('M24 66Q18 74 20 84', sh(sd, -0.2), 3) +
        P('M22 70C22 56 34 50 44 50C50 28 74 30 80 52C84 58 86 64 86 72C86 80 80 84 74 84L34 84C26 84 22 78 22 70Z', sd) +
        P('M78 62C84 52 86 40 88 32C90 25 98 22 105 26L112 32C115 36 112 40 107 39L100 38C98 50 94 64 84 76Z', sd) + F('M99 26L97 19L103 24Z', lg) +
        P('M40 54C46 36 72 34 78 54L74 68L44 68Z', BERRY) + S('M44 62H75', SUN, 3) + F(E(48, 70, 2) + E(56, 70, 2) + E(64, 70, 2) + E(72, 70, 2), SUN) + F(E(101, 30, 1.8), NAVY);
    },
    lantern: function (P, F, S, rs, C) {
      var gold = '#f0b429', fr = '#d99a1e', pane = 'M38 36L28 62L38 88L50 88L50 36Z';
      return F(E(60, 62, 48), C.def('glow', function (id) { return '<radialGradient id="' + id + '"><stop offset="0" stop-color="' + SUN + '" stop-opacity=".55"/><stop offset="1" stop-color="' + SUN + '" stop-opacity="0"/></radialGradient>'; })) +
        S(E(60, 12, 6), fr, 3) + S('M60 18V26', fr, 3) + P('M38 36Q60 12 82 36Z', gold) + P(pane, BERRY) + P('M50 36L70 36L70 88L50 88Z', '#ffe066') + P(mir(pane, 120), SKY) +
        F(E(60, 62, 6, 13), '#fff', ' opacity=".75" filter="' + C.blur(3) + '"') + S('M38 36L82 36L92 62L82 88L38 88L28 62ZM50 36V88M70 36V88', fr, 3) + S('M28 62H92', fr, 2) +
        P('M38 88L82 88L74 100L46 100Z', gold) + P(R(50, 100, 20, 7, 3.5), fr);
    },
    school: function (P, F, S, rs) {
      var wn = '', p = [[26, 60], [78, 60], [26, 82], [78, 82]];
      p.forEach(function (q) { wn += P(R(q[0], q[1], 16, 14, 3), '#d8ecff'); });
      return S('M60 18V3', NAVY, 2.5) + P('M60 3L74 7L60 11Z', BERRY) + P(R(18, 48, 84, 58, 4), ORANGE) + P('M8 52L60 18L112 52Z', SKY, rs(SKY, 4)) + P(E(60, 38, 9), WHITE) +
        S('M60 33V38L64 40', NAVY, 2) + wn + P('M50 106L50 86A10 10 0 0 1 70 86L70 106Z', BERRY) + F(R(44, 104, 32, 4, 2), NAVY, ' opacity=".3"');
    },
    petra: function (P, F, S) {
      var rk = '#d98a6c', fc = '#f3b996', ln = sh(fc, -0.25);
      return P('M6 108L6 34C6 18 18 10 34 12C48 4 72 4 86 12C102 10 114 18 114 34L114 108Z', rk) + S('M12 50Q16 60 12 70M108 44Q104 56 108 66M14 84Q18 92 14 100', sh(rk, -0.2), 2) +
        P(R(26, 32, 18, 20, 1), fc) + P(R(76, 32, 18, 20, 1), fc) + P('M24 34L44 26L44 34Z', fc) + P('M96 34L76 26L76 34Z', fc) + P(R(50, 26, 20, 26, 1), fc) + P('M48 28L60 14L72 28Z', fc) +
        S('M55 30V50M65 30V50M31 36V50M39 36V50M81 36V50M89 36V50', ln, 2) + F(R(22, 52, 76, 4, 1), sh(fc, -0.2)) + P(R(24, 66, 72, 42, 2), fc) + P('M22 68L60 54L98 68Z', fc) +
        S('M32 72V106M44 72V106M76 72V106M88 72V106', ln, 3) + F(R(52, 80, 16, 28, 2), '#7a3b32');
    },
    'desert-stars': function (P, F, S, rs, C) {
      var sq = R(10, 10, 100, 100, 24), nt = C.def('night', function (id) { return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="110"><stop offset="0" stop-color="#1e2a66"/><stop offset="1" stop-color="#6b54c4"/></linearGradient>'; });
      return '<g clip-path="' + C.clip(sq) + '">' + F(sq, nt) + F(spark(84, 26, 5) + spark(100, 50, 3.5) + spark(66, 20, 3) + spark(76, 48, 2.5) + spark(26, 80, 2.5), '#fff') +
        P(E(40, 44, 16), SUN) + F(E(48, 38, 13), nt) + P('M10 84Q38 62 66 80T110 74L110 110L10 110Z', ORANGE) + P('M10 96Q44 78 78 94T110 92L110 110L10 110Z', sh(SUN, -0.05)) + '</g>' +
        F(sq, C.gloss());
    },
    'cliq-pay': function (P, F, S) {
      return P(R(32, 8, 56, 104, 14), NAVY) + P(R(38, 18, 44, 80, 7), '#eaf1ff') + F(R(52, 12, 16, 3, 1.5), '#4a5a7a') + P(E(60, 50, 17), LEAF) + S('M51 50L58 57L70 44', '#fff', 5.5) +
        F(R(44, 76, 32, 5, 2.5) + R(48, 85, 24, 5, 2.5), '#c7d3ef') + P(E(94, 94, 13), SUN) + S(E(94, 94, 8), sh(SUN, -0.25), 2) + P(spark(22, 30, 7), SUN);
    },
    cash: function (P, F, S) {
      return P(R(12, 34, 88, 50, 8), sh(LEAF, -0.12), ' transform="rotate(-10 60 60)"') + P(R(18, 44, 88, 50, 8), LEAF) + S(R(24, 50, 76, 38, 5), '#fff', 2, ' opacity=".55"') +
        P(E(62, 69, 12), sh(LEAF, 0.35)) + F(E(34, 69, 4) + E(90, 69, 4), '#fff', ' opacity=".6"') + P(E(92, 98, 13), SUN) + S(E(92, 98, 8.5), sh(SUN, -0.25), 2);
    },
    chat: function (P) {
      return P('M60 16C88 16 108 33 108 56C108 79 88 96 60 96C53 96 46 95 40 92L16 102L24 82C16 75 12 66 12 56C12 33 32 16 60 16Z', LEAF) + P(E(40, 56, 6.5), WHITE) + P(E(60, 56, 6.5), WHITE) + P(E(80, 56, 6.5), WHITE);
    }
  };
  var ALIAS = { whatsapp: 'chat', 'whatsapp-like': 'chat', 'chat-bubble': 'chat', preview: 'eye', 'read-aloud': 'speaker', fanous: 'lantern' };

  function icon(name, opts) {
    opts = opts || {}; name = ALIAS[name] || name;
    var fn = ICONS[name] || ICONS.star, C = new Ctx('3d');
    var P = function (d, c, a) { a = a || ''; return '<path d="' + d + '" fill="' + C.rad(c) + '"' + a + '/><path d="' + d + '" fill="' + C.gloss() + '"' + a.replace(/ stroke="[^"]*"| stroke-width="[^"]*"| stroke-linejoin="[^"]*"/g, '') + '/>'; };
    var F = function (d, c, a) { return '<path d="' + d + '" fill="' + c + '"' + (a || '') + '/>'; };
    var S = function (d, c, wd, a) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + wd + '" stroke-linecap="round" stroke-linejoin="round"' + (a || '') + '/>'; };
    var rs = function (c, wd) { return ' stroke="' + C.rad(c) + '" stroke-width="' + (wd || 7) + '" stroke-linejoin="round"'; };
    var body = fn(P, F, S, rs, C);
    var shadow = opts.shadow === false ? '' : '<ellipse cx="60" cy="111" rx="36" ry="5" fill="' + NAVY + '" opacity=".2" filter="' + C.blur(2.5) + '"/>';
    return '<svg class="ta-icon ta-icon-' + name + '" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs>' + C.d.join('') + '</defs>' + shadow + body + '</svg>';
  }

  /* ---------- preset kids ---------- */
  var KIDS = [
    { girl: false, skin: '#ffdcc4', hair: '#7a4a24', hairStyle: 'short', shirt: SKY, eyes: '#4f86c6', pose: 'wave' },
    { girl: true, skin: '#f5c9a3', hair: '#3b2417', hairStyle: 'pigtails', shirt: BERRY, eyes: '#6b4426', pose: 'happy', tie: SUN },
    { girl: false, skin: '#d79e72', hair: '#2a1a12', hairStyle: 'spiky', shirt: LEAF, eyes: '#5a3418', pose: 'happy' },
    { girl: true, skin: '#eab896', hair: '#2a1a12', hairStyle: 'hijab', hijab: '#8f6bff', shirt: SUN, eyes: '#5a3a22', pose: 'read' },
    { girl: true, skin: '#9a633f', hair: '#1c120c', hairStyle: 'curly', shirt: ORANGE, eyes: '#4a2a14', pose: 'wave' },
    { girl: false, skin: '#6e4429', hair: '#140d09', hairStyle: 'short', shirt: GRAPE, eyes: '#3a2416', pose: 'read' }
  ];

  function render(root) {
    root = root || document;
    var els = root.querySelectorAll('[data-art]'), i;
    for (i = 0; i < els.length; i++) {
      var el = els[i], v = (el.getAttribute('data-art') || '').split(':'), html = '';
      if (v[0] === 'icon' && v[1]) html = icon(v[1]);
      else if (v[0] === 'kid') { var k = KIDS[(parseInt(v[1], 10) || 0) % KIDS.length]; html = kid(assign({}, k, { style: v[2] || '3d', pose: v[3] || k.pose })); }
      if (html) { el.innerHTML = html; el.setAttribute('aria-hidden', 'true'); }
    }
  }

  w.ToonArt = { kid: kid, icon: icon, KIDS: KIDS, render: render, ICONS: Object.keys(ICONS), STYLES: ['3d', 'anime', 'classic', 'line'] };
})(window);
