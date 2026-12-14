/* =========================================================
   Toonari – little line-art pictures for the letter pages.
   Each icon is drawn in a 100×100 box. Closed shapes can be
   colored; class "ln" = outline-only detail, "dk" = dark detail.
   Loaded before coloring.js.
   ========================================================= */

function sunRays(cx, cy, r1, r2, count) {
  let s = "";
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count, w = Math.PI / count / 1.6;
    const p = (ang, r) => `${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`;
    s += `<polygon points="${p(a - w, r1)} ${p(a, r2)} ${p(a + w, r1)}"/>`;
  }
  return s;
}

function lionMane() {
  let s = "";
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    s += `<circle cx="${(50 + 33 * Math.cos(a)).toFixed(1)}" cy="${(52 + 33 * Math.sin(a)).toFixed(1)}" r="13"/>`;
  }
  return s;
}

function sheepWool() {
  let s = "";
  const pts = [[30, 44], [46, 38], [62, 40], [76, 48], [80, 62], [70, 74], [52, 76], [34, 74], [24, 62]];
  for (const [x, y] of pts) s += `<circle cx="${x}" cy="${y}" r="14"/>`;
  return s + `<ellipse cx="52" cy="58" rx="28" ry="20"/>`;
}

const LETTER_ICONS = {
  apple: `
    <path d="M54 22 Q66 6 80 12 Q70 26 54 22Z"/>
    <path d="M50 30 C35 18 12 26 14 50 C16 76 34 94 50 86 C66 94 84 76 86 50 C88 26 65 18 50 30Z"/>
    <path class="ln" d="M50 30 Q51 18 56 10 M28 42 Q24 50 26 58"/>`,
  ball: `
    <circle cx="50" cy="52" r="40"/>
    <path d="M50 12 C30 28 30 76 50 92 C70 76 70 28 50 12Z"/>
    <path class="ln" d="M11 44 Q50 62 89 44"/>`,
  cat: `
    <polygon points="20,42 24,8 48,26"/><polygon points="80,42 76,8 52,26"/>
    <polygon points="26,34 28,18 40,27"/><polygon points="74,34 72,18 60,27"/>
    <circle cx="50" cy="56" r="34"/>
    <circle class="dk" cx="38" cy="52" r="4.5"/><circle class="dk" cx="62" cy="52" r="4.5"/>
    <polygon points="45,63 55,63 50,69"/>
    <path class="ln" d="M50 69 Q44 77 38 72 M50 69 Q56 77 62 72 M30 64 L6 60 M30 70 L6 75 M70 64 L94 60 M70 70 L94 75"/>`,
  dog: `
    <ellipse cx="20" cy="48" rx="12" ry="26" transform="rotate(15 20 48)"/>
    <ellipse cx="80" cy="48" rx="12" ry="26" transform="rotate(-15 80 48)"/>
    <circle cx="50" cy="50" r="32"/>
    <path d="M46 76 Q50 92 54 76Z"/>
    <ellipse cx="50" cy="68" rx="18" ry="13"/>
    <ellipse class="dk" cx="50" cy="61" rx="6" ry="4"/>
    <circle class="dk" cx="38" cy="44" r="4"/><circle class="dk" cx="62" cy="44" r="4"/>
    <path class="ln" d="M50 65 L50 72 M42 72 Q50 78 58 72"/>`,
  egg: `
    <path d="M50 6 C26 6 16 56 18 66 C20 86 34 94 50 94 C66 94 80 86 82 66 C84 56 74 6 50 6Z"/>
    <path d="M19 56 L30 46 L40 56 L50 46 L60 56 L70 46 L81 56 L82 66 L70 58 L60 68 L50 58 L40 68 L30 58 L18 68Z"/>
    <circle cx="36" cy="30" r="5"/><circle cx="60" cy="24" r="4"/><circle cx="50" cy="80" r="6"/>`,
  fish: `
    <polygon points="24,50 2,30 8,50 2,70"/>
    <path d="M42 30 Q54 10 68 30Z"/>
    <path d="M48 70 Q56 86 66 70Z"/>
    <ellipse cx="52" cy="50" rx="36" ry="24"/>
    <path class="ln" d="M38 28 Q32 50 38 72 M52 26 Q46 50 52 74"/>
    <circle cx="72" cy="44" r="7"/><circle class="dk" cx="74" cy="44" r="3"/>
    <path class="ln" d="M86 54 Q82 57 86 60"/>`,
  grapes: `
    <path d="M52 16 Q66 2 80 10 Q68 22 52 16Z"/>
    <path class="ln" d="M50 26 L52 10"/>
    <circle cx="32" cy="36" r="11"/><circle cx="50" cy="34" r="11"/><circle cx="68" cy="36" r="11"/>
    <circle cx="40" cy="54" r="11"/><circle cx="60" cy="54" r="11"/>
    <circle cx="50" cy="72" r="11"/>
    <circle cx="50" cy="88" r="9"/>`,
  hat: `
    <ellipse cx="50" cy="76" rx="44" ry="11"/>
    <rect x="28" y="16" width="44" height="58" rx="4"/>
    <rect x="28" y="54" width="44" height="12"/>
    <circle cx="62" cy="60" r="5"/>`,
  igloo: `
    <path d="M6 84 A44 44 0 0 1 94 84Z"/>
    <path d="M36 84 L36 66 A14 14 0 0 1 64 66 L64 84Z"/>
    <path class="ln" d="M12 66 L36 66 M64 66 L88 66 M22 52 L78 52 M34 40 L66 40 M28 84 L28 66 M78 84 L78 66 M40 66 L40 52 M60 66 L60 52 M50 52 L50 40 M30 52 L30 40 M70 52 L70 40"/>
    <path class="ln" d="M0 86 L100 86"/>`,
  juice: `
    <rect x="58" y="2" width="7" height="44" rx="3" transform="rotate(14 61 24)"/>
    <polygon points="22,22 78,22 70,94 30,94"/>
    <polygon points="25,42 75,42 70,92 30,92"/>
    <circle cx="26" cy="24" r="14"/>
    <circle cx="26" cy="24" r="9"/>
    <path class="ln" d="M26 15 L26 33 M17 24 L35 24"/>
    <circle cx="44" cy="62" r="3"/><circle cx="58" cy="74" r="4"/><circle cx="48" cy="82" r="2.5"/>`,
  kite: `
    <polygon points="50,4 82,40 50,40"/><polygon points="50,4 18,40 50,40"/>
    <polygon points="18,40 50,78 50,40"/><polygon points="82,40 50,78 50,40"/>
    <path class="ln" d="M50 78 Q38 86 50 92 Q62 98 54 100"/>
    <polygon points="42,84 38,78 38,90"/><polygon points="58,94 62,88 62,100"/>`,
  lion: `
    ${lionMane()}
    <circle cx="50" cy="52" r="28"/>
    <circle cx="30" cy="30" r="7"/><circle cx="70" cy="30" r="7"/>
    <circle class="dk" cx="40" cy="48" r="4"/><circle class="dk" cx="60" cy="48" r="4"/>
    <ellipse cx="50" cy="64" rx="13" ry="10"/>
    <polygon points="45,58 55,58 50,64"/>
    <path class="ln" d="M50 64 L50 70 M44 72 Q50 76 56 72"/>`,
  moon: `
    <path d="M58 8 A42 42 0 1 0 92 72 A34 34 0 1 1 58 8Z"/>
    <circle cx="44" cy="54" r="5"/><circle cx="32" cy="72" r="4"/><circle cx="56" cy="78" r="3"/>
    <polygon points="82,10 85,19 94,19 87,25 90,34 82,28 74,34 77,25 70,19 79,19"/>`,
  nest: `
    <ellipse cx="36" cy="46" rx="11" ry="14"/>
    <ellipse cx="52" cy="42" rx="11" ry="14"/>
    <ellipse cx="66" cy="47" rx="11" ry="14"/>
    <path d="M8 52 Q50 104 92 52 Q50 64 8 52Z"/>
    <path class="ln" d="M16 62 Q50 74 84 62 M22 72 Q50 82 78 72 M14 54 L28 70 M86 54 L72 70 M44 62 L50 80"/>`,
  owl: `
    <polygon points="24,22 26,4 40,18"/><polygon points="76,22 74,4 60,18"/>
    <ellipse cx="50" cy="56" rx="32" ry="38"/>
    <ellipse cx="50" cy="70" rx="18" ry="20"/>
    <path d="M18 54 Q6 74 22 88 Q24 68 18 54Z"/><path d="M82 54 Q94 74 78 88 Q76 68 82 54Z"/>
    <circle cx="37" cy="40" r="13"/><circle cx="63" cy="40" r="13"/>
    <circle class="dk" cx="37" cy="40" r="5"/><circle class="dk" cx="63" cy="40" r="5"/>
    <polygon points="45,50 55,50 50,60"/>
    <path class="ln" d="M42 66 Q46 70 50 66 Q54 70 58 66 M42 76 Q46 80 50 76 Q54 80 58 76"/>`,
  penguin: `
    <ellipse cx="50" cy="56" rx="30" ry="38"/>
    <path d="M22 48 Q8 64 16 82 Q26 70 26 56 Z"/><path d="M78 48 Q92 64 84 82 Q74 70 74 56 Z"/>
    <ellipse cx="50" cy="64" rx="19" ry="27"/>
    <path d="M30 34 Q50 20 70 34 Q62 44 50 40 Q38 44 30 34 Z"/>
    <circle class="dk" cx="41" cy="30" r="3.5"/><circle class="dk" cx="59" cy="30" r="3.5"/>
    <polygon points="43,38 57,38 50,48"/>
    <ellipse cx="38" cy="94" rx="10" ry="5"/><ellipse cx="62" cy="94" rx="10" ry="5"/>`,
  crown: `
    <polygon points="10,78 10,30 32,52 50,18 68,52 90,30 90,78"/>
    <rect x="10" y="66" width="80" height="16"/>
    <circle cx="10" cy="28" r="6"/><circle cx="50" cy="16" r="6"/><circle cx="90" cy="28" r="6"/>
    <circle cx="30" cy="74" r="5"/><polygon points="50,68 56,74 50,80 44,74"/><circle cx="70" cy="74" r="5"/>`,
  rain: `
    <path d="M20 58 A16 16 0 0 1 28 28 A23 23 0 0 1 70 24 A17 17 0 0 1 82 58Z"/>
    <path d="M28 68 Q22 80 28 85 Q34 80 28 68Z"/>
    <path d="M50 74 Q44 86 50 91 Q56 86 50 74Z"/>
    <path d="M72 68 Q66 80 72 85 Q78 80 72 68Z"/>`,
  sun: `
    ${sunRays(50, 50, 28, 46, 10)}
    <circle cx="50" cy="50" r="26"/>
    <circle class="dk" cx="41" cy="45" r="3.5"/><circle class="dk" cx="59" cy="45" r="3.5"/>
    <path class="ln" d="M40 58 Q50 66 60 58"/>`,
  tree: `
    <rect x="42" y="56" width="16" height="40" rx="3"/>
    <circle cx="30" cy="50" r="20"/><circle cx="70" cy="50" r="20"/><circle cx="50" cy="32" r="26"/>
    <circle cx="36" cy="40" r="5"/><circle cx="62" cy="26" r="5"/><circle cx="68" cy="54" r="5"/><circle cx="44" cy="58" r="4"/>
    <path class="ln" d="M0 96 L100 96"/>`,
  umbrella: `
    <path class="ln" d="M50 54 L50 88 Q50 96 42 94 Q36 92 38 86" stroke-width="4"/>
    <path d="M6 54 A44 44 0 0 1 94 54 Q83 46 72 54 Q61 46 50 54 Q39 46 28 54 Q17 46 6 54Z"/>
    <path class="ln" d="M50 10 Q34 30 28 54 M50 10 Q66 30 72 54"/>
    <circle cx="50" cy="8" r="4"/>`,
  van: `
    <path d="M6 72 L6 36 Q6 24 18 24 L70 24 L92 48 L94 72Z"/>
    <rect x="14" y="32" width="22" height="16" rx="2"/><rect x="42" y="32" width="20" height="16" rx="2"/>
    <polygon points="68,32 84,48 68,48"/>
    <rect x="86" y="56" width="8" height="6"/>
    <circle cx="28" cy="74" r="11"/><circle cx="74" cy="74" r="11"/>
    <circle cx="28" cy="74" r="4"/><circle cx="74" cy="74" r="4"/>
    <path class="ln" d="M64 52 L64 68 M58 58 L62 58"/>`,
  whale: `
    <path class="ln" d="M42 28 Q38 14 30 12 M42 28 Q46 12 54 10 M42 28 L42 16"/>
    <path d="M80 56 Q90 42 98 36 Q94 50 92 56 Q96 64 98 78 Q88 70 80 62Z"/>
    <path d="M6 58 Q8 30 44 30 Q80 30 82 58 Q82 78 48 78 Q18 78 6 58Z"/>
    <path d="M10 62 Q30 76 64 72 Q50 78 30 76 Q16 72 10 62Z"/>
    <circle class="dk" cx="26" cy="50" r="4"/>
    <path class="ln" d="M14 58 Q20 62 26 60"/>`,
  xylophone: `
    <path class="ln" d="M6 40 L94 50 M6 68 L94 62"/>
    <rect x="8" y="22" width="14" height="62" rx="3"/><rect x="26" y="26" width="14" height="54" rx="3"/>
    <rect x="44" y="30" width="14" height="46" rx="3"/><rect x="62" y="34" width="14" height="38" rx="3"/>
    <rect x="80" y="38" width="14" height="30" rx="3"/>
    <circle class="dk" cx="15" cy="30" r="2"/><circle class="dk" cx="15" cy="76" r="2"/>
    <circle class="dk" cx="33" cy="33" r="2"/><circle class="dk" cx="33" cy="73" r="2"/>
    <circle class="dk" cx="51" cy="37" r="2"/><circle class="dk" cx="51" cy="69" r="2"/>
    <circle class="dk" cx="69" cy="41" r="2"/><circle class="dk" cx="69" cy="65" r="2"/>
    <circle class="dk" cx="87" cy="45" r="2"/><circle class="dk" cx="87" cy="61" r="2"/>
    <path class="ln" d="M30 96 L52 86 M58 98 L76 86"/>
    <circle cx="54" cy="85" r="4"/><circle cx="78" cy="85" r="4"/>`,
  yoyo: `
    <path class="ln" d="M50 58 L50 10"/>
    <circle cx="50" cy="8" r="5"/>
    <circle cx="50" cy="60" r="34"/>
    <circle cx="50" cy="60" r="22"/>
    <circle cx="50" cy="60" r="8"/>`,
  zebra: `
    <polygon points="30,26 26,2 42,18"/><polygon points="70,26 74,2 58,18"/>
    <path d="M38 18 L40 6 L46 14 L50 4 L54 14 L60 6 L62 18Z"/>
    <ellipse cx="50" cy="46" rx="25" ry="34"/>
    <ellipse cx="50" cy="78" rx="19" ry="15"/>
    <path class="dk" d="M28 32 Q38 36 40 30 Q36 40 26 38Z"/><path class="dk" d="M72 32 Q62 36 60 30 Q64 40 74 38Z"/>
    <path class="dk" d="M26 50 Q36 52 40 46 Q38 58 26 56Z"/><path class="dk" d="M74 50 Q64 52 60 46 Q62 58 74 56Z"/>
    <circle class="dk" cx="40" cy="42" r="3.5"/><circle class="dk" cx="60" cy="42" r="3.5"/>
    <ellipse class="dk" cx="43" cy="80" rx="3" ry="4"/><ellipse class="dk" cx="57" cy="80" rx="3" ry="4"/>`,

  /* ---- extra pictures for the Arabic letters ---- */
  rabbit: `
    <ellipse cx="36" cy="26" rx="9" ry="24"/><ellipse cx="64" cy="26" rx="9" ry="24"/>
    <ellipse cx="36" cy="28" rx="4" ry="16"/><ellipse cx="64" cy="28" rx="4" ry="16"/>
    <circle cx="50" cy="64" r="28"/>
    <circle class="dk" cx="40" cy="58" r="3.5"/><circle class="dk" cx="60" cy="58" r="3.5"/>
    <polygon points="46,66 54,66 50,71"/>
    <rect x="45" y="76" width="10" height="9" rx="2"/>
    <path class="ln" d="M50 71 L50 76 M36 70 L14 66 M36 74 L14 78 M64 70 L86 66 M64 74 L86 78 M50 76 L50 85"/>`,
  duck: `
    <path d="M30 56 Q14 52 12 66 Q16 88 50 88 Q84 88 92 64 Q96 52 84 56 Q70 62 58 56Z"/>
    <path d="M44 62 Q62 58 74 68 Q62 80 44 72Z"/>
    <circle cx="34" cy="38" r="18"/>
    <polygon points="16,36 2,42 16,48"/>
    <circle class="dk" cx="30" cy="34" r="3.5"/>`,
  fox: `
    <polygon points="14,40 18,4 40,28"/><polygon points="86,40 82,4 60,28"/>
    <polygon points="22,32 23,16 34,27"/><polygon points="78,32 77,16 66,27"/>
    <path d="M12 36 Q50 22 88 36 Q80 62 50 90 Q20 62 12 36Z"/>
    <path d="M12 36 Q30 58 50 90 Q32 52 40 46 Q26 46 12 36Z"/>
    <path d="M88 36 Q70 58 50 90 Q68 52 60 46 Q74 46 88 36Z"/>
    <circle class="dk" cx="38" cy="48" r="3.5"/><circle class="dk" cx="62" cy="48" r="3.5"/>
    <circle class="dk" cx="50" cy="86" r="4"/>`,
  camel: `
    <rect x="22" y="62" width="7" height="32" rx="3"/><rect x="34" y="62" width="7" height="32" rx="3"/>
    <rect x="60" y="62" width="7" height="32" rx="3"/><rect x="70" y="62" width="7" height="32" rx="3"/>
    <path d="M14 66 Q14 46 30 46 Q38 22 48 44 Q58 24 68 46 Q78 48 80 66Z"/>
    <path d="M74 56 Q84 40 82 22 L96 22 L96 32 L90 32 Q92 52 82 66Z"/>
    <circle class="dk" cx="88" cy="26" r="2.5"/>
    <path class="ln" d="M14 60 Q6 64 8 74"/>`,
  horse: `
    <path d="M28 96 L32 52 Q32 20 56 14 L62 4 L68 16 Q86 30 88 58 Q90 70 78 70 Q68 68 60 52 L56 96Z"/>
    <path d="M32 52 Q28 26 50 14 Q38 32 40 56Z"/>
    <path d="M56 14 L58 6 L50 10Z"/>
    <circle class="dk" cx="66" cy="32" r="3.5"/>
    <ellipse class="dk" cx="82" cy="62" rx="2.5" ry="3.5"/>
    <path class="ln" d="M74 68 Q80 72 86 68"/>`,
  sheep: `
    <rect x="34" y="72" width="7" height="22" rx="3"/><rect x="60" y="72" width="7" height="22" rx="3"/>
    ${sheepWool()}
    <ellipse cx="18" cy="48" rx="12" ry="16"/>
    <ellipse cx="10" cy="40" rx="6" ry="4" transform="rotate(-20 10 40)"/>
    <circle class="dk" cx="16" cy="46" r="2.5"/>`,
  bear: `
    <circle cx="24" cy="24" r="13"/><circle cx="76" cy="24" r="13"/>
    <circle cx="24" cy="24" r="6"/><circle cx="76" cy="24" r="6"/>
    <circle cx="50" cy="54" r="36"/>
    <ellipse cx="50" cy="68" rx="18" ry="14"/>
    <ellipse class="dk" cx="50" cy="62" rx="7" ry="5"/>
    <circle class="dk" cx="36" cy="46" r="4"/><circle class="dk" cx="64" cy="46" r="4"/>
    <path class="ln" d="M50 66 L50 72 M42 74 Q50 80 58 74"/>`,
  corn: `
    <path d="M50 8 Q72 16 70 52 Q68 80 50 86 Q32 80 30 52 Q28 16 50 8Z"/>
    <path class="ln" d="M38 22 Q50 26 62 22 M33 34 Q50 38 67 34 M31 46 Q50 50 69 46 M31 58 Q50 62 69 58 M34 70 Q50 74 66 70 M50 10 L50 84 M40 14 Q38 50 42 82 M60 14 Q62 50 58 82"/>
    <path d="M50 96 Q20 90 14 50 Q30 66 46 80Z"/>
    <path d="M50 96 Q80 90 86 50 Q70 66 54 80Z"/>`,
  pomegranate: `
    <polygon points="38,22 40,6 46,14 50,4 54,14 60,6 62,22"/>
    <circle cx="50" cy="56" r="38"/>
    <path class="ln" d="M28 40 Q24 52 28 62"/>
    <circle cx="66" cy="70" r="5"/><circle cx="56" cy="78" r="4"/>`,
  giraffe: `
    <path d="M38 98 L42 40 L60 40 L64 98Z"/>
    <path class="ln" d="M46 20 L44 6 M60 18 L62 4"/>
    <circle cx="44" cy="6" r="4"/><circle cx="62" cy="4" r="4"/>
    <ellipse cx="60" cy="28" rx="26" ry="14" transform="rotate(12 60 28)"/>
    <ellipse cx="34" cy="20" rx="8" ry="4" transform="rotate(-20 34 20)"/>
    <circle class="dk" cx="56" cy="24" r="3"/>
    <ellipse class="dk" cx="82" cy="34" rx="2" ry="3"/>
    <circle cx="50" cy="54" r="5"/><circle cx="56" cy="68" r="5"/><circle cx="48" cy="80" r="5"/><circle cx="57" cy="90" r="4"/>`,
  falcon: `
    <polygon points="26,70 6,92 22,94 38,78"/>
    <ellipse cx="46" cy="60" rx="26" ry="20" transform="rotate(-25 46 60)"/>
    <path d="M40 54 Q56 46 72 60 Q52 72 32 74Z"/>
    <circle cx="68" cy="32" r="17"/>
    <path d="M82 28 Q96 32 90 44 Q86 38 82 38Z"/>
    <circle cx="70" cy="28" r="5"/><circle class="dk" cx="71" cy="28" r="2.5"/>
    <path class="ln" d="M44 78 L42 92 M52 76 L54 92 M38 92 L46 92 M50 92 L58 92"/>`,
  frog: `
    <circle cx="30" cy="34" r="14"/><circle cx="70" cy="34" r="14"/>
    <ellipse cx="50" cy="62" rx="40" ry="28"/>
    <circle cx="30" cy="34" r="7"/><circle cx="70" cy="34" r="7"/>
    <circle class="dk" cx="30" cy="34" r="3.5"/><circle class="dk" cx="70" cy="34" r="3.5"/>
    <path class="ln" d="M30 62 Q50 76 70 62"/>
    <circle cx="22" cy="66" r="5"/><circle cx="78" cy="66" r="5"/>
    <ellipse cx="28" cy="90" rx="14" ry="6"/><ellipse cx="72" cy="90" rx="14" ry="6"/>`,
  airplane: `
    <polygon points="44,42 58,42 40,8 30,8"/><polygon points="44,58 58,58 40,92 30,92"/>
    <polygon points="12,44 24,44 14,24 6,24"/>
    <path d="M6 50 Q6 42 18 42 L80 42 Q96 46 96 50 Q96 54 80 58 L18 58 Q6 58 6 50Z"/>
    <circle cx="40" cy="50" r="3"/><circle cx="52" cy="50" r="3"/><circle cx="64" cy="50" r="3"/>
    <path d="M80 43 Q90 46 92 50 L80 50Z"/>`,
  envelope: `
    <rect x="8" y="24" width="84" height="56" rx="4"/>
    <path class="ln" d="M8 80 L40 52 M92 80 L60 52"/>
    <polygon points="8,24 50,58 92,24"/>
    <path d="M50 70 C40 62 42 54 50 58 C58 54 60 62 50 70Z"/>`,
  gazelle: `
    <path class="ln" d="M42 26 Q30 10 36 0 M58 26 Q70 10 64 0" stroke-width="4"/>
    <ellipse cx="26" cy="34" rx="12" ry="6" transform="rotate(-25 26 34)"/>
    <ellipse cx="74" cy="34" rx="12" ry="6" transform="rotate(25 74 34)"/>
    <path d="M34 32 Q50 20 66 32 Q68 70 56 92 Q50 96 44 92 Q32 70 34 32Z"/>
    <circle class="dk" cx="42" cy="46" r="3.5"/><circle class="dk" cx="58" cy="46" r="3.5"/>
    <ellipse class="dk" cx="50" cy="88" rx="5" ry="3"/>`,
  elephant: `
    <ellipse cx="22" cy="46" rx="20" ry="27"/><ellipse cx="78" cy="46" rx="20" ry="27"/>
    <circle cx="50" cy="44" r="27"/>
    <path d="M42 60 Q38 86 50 94 Q60 98 62 90 Q54 86 58 62Z"/>
    <polygon points="38,62 30,74 42,68"/><polygon points="62,62 70,74 58,68"/>
    <circle class="dk" cx="40" cy="40" r="3.5"/><circle class="dk" cx="60" cy="40" r="3.5"/>`,
  book: `
    <path d="M50 26 Q30 14 6 20 L6 82 Q30 76 50 88Z"/>
    <path d="M50 26 Q70 14 94 20 L94 82 Q70 76 50 88Z"/>
    <path class="ln" d="M14 32 Q28 28 42 34 M14 44 Q28 40 42 46 M14 56 Q28 52 42 58 M58 34 Q72 28 86 32 M58 46 Q72 40 86 44 M58 58 Q72 52 86 56"/>`,
  lemon: `
    <path d="M62 22 Q76 6 90 12 Q80 26 62 22Z"/>
    <path d="M8 54 Q12 30 50 26 Q88 30 92 54 Q88 78 50 82 Q12 78 8 54Z"/>
    <path d="M8 54 L2 52 L4 58Z"/>
    <path class="ln" d="M24 44 Q20 52 24 60"/>`,
  banana: `
    <rect x="16" y="10" width="9" height="16" rx="2"/>
    <path d="M16 24 Q12 74 56 88 Q84 94 94 78 Q60 80 40 60 Q26 44 26 24Z"/>
    <path class="ln" d="M20 30 Q22 66 60 82"/>
    <path class="dk" d="M88 82 L96 78 L94 84Z"/>`,
  bee: `
    <ellipse cx="42" cy="26" rx="14" ry="20" transform="rotate(-20 42 26)"/>
    <ellipse cx="64" cy="26" rx="14" ry="20" transform="rotate(20 64 26)"/>
    <polygon points="84,58 98,60 84,64"/>
    <ellipse cx="54" cy="60" rx="32" ry="24"/>
    <path class="dk" d="M44 37 Q38 60 44 83 L52 84 Q46 60 52 36Z"/>
    <path class="dk" d="M62 37 Q56 60 62 83 L70 80 Q64 60 70 40Z"/>
    <circle cx="20" cy="58" r="15"/>
    <circle class="dk" cx="15" cy="54" r="3"/>
    <path class="ln" d="M12 64 Q16 68 20 64 M16 44 Q10 30 4 28 M24 44 Q24 30 30 26"/>`,
  gift: `
    <path d="M50 30 Q28 4 24 22 Q26 32 50 30Z"/><path d="M50 30 Q72 4 76 22 Q74 32 50 30Z"/>
    <rect x="14" y="42" width="72" height="52" rx="3"/>
    <rect x="10" y="30" width="80" height="16" rx="3"/>
    <rect x="44" y="30" width="12" height="64"/>
    <circle cx="50" cy="30" r="6"/>`,
  rose: `
    <rect x="47" y="52" width="6" height="46" rx="2"/>
    <path d="M50 74 Q26 60 20 74 Q34 84 50 78Z"/><path d="M50 84 Q74 70 80 84 Q66 94 50 88Z"/>
    <path d="M26 30 Q22 58 50 60 Q78 58 74 30 Q62 42 50 40 Q38 42 26 30Z"/>
    <path d="M32 26 Q34 8 50 8 Q66 8 68 26 Q66 42 50 42 Q34 42 32 26Z"/>
    <path class="ln" d="M50 18 Q42 20 44 28 Q50 34 56 28 Q58 22 52 22"/>`,
  hand: `
    <rect x="26" y="16" width="12" height="44" rx="6"/><rect x="39" y="8" width="12" height="50" rx="6"/>
    <rect x="52" y="10" width="12" height="48" rx="6"/><rect x="65" y="20" width="11" height="40" rx="5.5"/>
    <rect x="8" y="46" width="12" height="34" rx="6" transform="rotate(-38 14 63)"/>
    <path d="M24 50 L78 50 L78 74 Q78 96 52 96 Q30 96 24 78Z"/>`,
};

/** Place an icon (100×100) centered at (cx, cy) with the given size. */
function placeIcon(name, cx, cy, size = 100) {
  const art = LETTER_ICONS[name];
  if (!art) return "";
  const s = size / 100;
  return `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${s})" stroke-width="${(3 / s).toFixed(2)}">${art}</g>`;
}
