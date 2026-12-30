// البستان: كل إنجاز نبتة، واليوم حوض، والشهر بستان، والأيام كلها غابة
// يُحسب من سجل المتابعة نفسه، ولا يُخزَّن جديد إلا جلسات التركيز (days[يوم].foc)
// لا شيء يذبل: ما لم يُنجز لا يُغرس، وما غُرس يبقى
import { ic } from "./art.js?v=37";
import { MAP } from "./garden-map.js?v=37";

/* ============ حساب محض (يُختبر في tests/garden.test.mjs) ============ */
// كل نبتة: اسمها مفرداً ومثنى وجمعاً، ولأي عمل تُغرس، وطولها (الأطول في الخلف)
export const SPECIES = {
  nakhla: { n: ["نخلة", "نخلتان", "نخلات", "نخلة"], of: "الصلاة والصيام", h: 9 },
  talh: { n: ["طلحة", "طلحتان", "طلحات", "طلحة"], of: "العادات الأخرى", h: 8 },
  sidr: { n: ["سدرة", "سدرتان", "سدرات", "سدرة"], of: "القراءة والعلم", h: 7 },
  lawz: { n: ["لوزة", "لوزتان", "لوزات", "لوزة"], of: "جلسات التركيز", h: 6 },
  zaytun: { n: ["زيتونة", "زيتونتان", "زيتونات", "زيتونة"], of: "القرآن", h: 5 },
  laymun: { n: ["ليمونة", "ليمونتان", "ليمونات", "ليمونة"], of: "الصحة", h: 4 },
  rumman: { n: ["رمانة", "رمانتان", "رمانات", "رمانة"], of: "البر والصلة والصدقة", h: 3 },
  yasmin: { n: ["ياسمينة", "ياسمينتان", "ياسمينات", "ياسمينة"], of: "الأذكار والدعاء", h: 2 },
  ward: { n: ["وردة طائفية", "وردتان", "وردات", "وردة"], of: "أهم أمر في يومك ومهامه", h: 1 },
};
const BY_PIC = {
  nakhla: "salah masjid rawatib qiyam witr duhaa mihrab sajjada iftar dates duha",
  zaytun: "quran hifz muraja tadabbur cave mushaf mushaf2 rihal",
  yasmin: "dhikram dhikrpm dua misbaha",
  sidr: "reading books shelf matn lesson notes lang skill code manuscript pen checklist calendar",
  rumman: "box kind parents rahim home coins coffee dallah",
  laymun: "water shoe dumbbell nosugar bed medicine fruits apple swim bike ball",
};
const PIC_SP = Object.fromEntries(Object.entries(BY_PIC).flatMap(([s, l]) => l.split(" ").map((p) => [p, s])));
export const speciesOf = (pic) => PIC_SP[pic] || "talh";
// مراحل النمو: 0 بذرة، 1 نبتة، 2 فتيّة، 3 مكتملة، 4 مثمرة (حين يكتمل اليوم)
export const stageOf = (p, full = false) => (p >= 1 ? (full ? 4 : 3) : p >= 0.5 ? (full ? 3 : 2) : p > 0 ? 1 : 0);
// معالم تُبنى بعدد الأيام المحسوبة، ولا تُهدم
export const MARKS = [
  { k: "bir", at: 3, n: "البئر" },
  { k: "arish", at: 10, n: "العريش" },
  { k: "bayt", at: 30, n: "بيت الطين" },
  { k: "burj", at: 90, n: "البرج" },
];
// مواضع النبات كما تُرى على الشاشة (يمين/يسار، ثم أسفل)، من الخلف إلى الأمام، وأعمدتها متباعدة فلا تختفي بذرة خلف شجرة
const SCR = {
  1: [[0, 0]],
  2: [[-0.5, -0.28], [0.55, 0.24]],
  3: [[0, -0.56], [0.92, 0.07], [-0.78, 0.14]],
  4: [[-0.3, -0.52], [1.08, -0.06], [-1.08, 0.1], [0.36, 0.5]],
  5: [[0, -0.6], [1.3, -0.04], [-1.3, 0], [0.62, 0.34], [-0.62, 0.38]],
  6: [[-0.28, -0.6], [0.66, -0.38], [-1.36, -0.02], [1.36, 0.05], [-0.72, 0.38], [0.24, 0.58]],
  7: [[0, -0.7], [0.76, -0.36], [-0.78, -0.34], [1.45, 0], [-1.45, 0.03], [0.38, 0.22], [-0.42, 0.5]],
  8: [[0, -0.74], [0.88, -0.35], [-0.88, -0.35], [1.48, 0.02], [-1.48, 0.02], [0.42, 0.04], [-0.44, 0.2], [0.18, 0.64]],
  9: [[0, -0.76], [0.8, -0.38], [-0.82, -0.36], [0.36, -0.08], [1.5, 0], [-1.5, 0], [-0.42, 0.12], [0.78, 0.38], [-0.08, 0.64]],
  12: [[-0.04, -0.8], [0.5, -0.53], [-0.81, -0.41], [1.06, -0.25], [-0.28, -0.14], [1.59, 0.02], [-1.59, -0.02], [0.28, 0.14], [-1.06, 0.25], [0.81, 0.41], [-0.5, 0.53], [0.04, 0.8]],
  16: [[0.13, -0.71], [-0.5, -0.51], [0.64, -0.46], [-0.11, -0.32], [1.15, -0.2], [-0.91, -0.19], [0.4, -0.06], [1.54, -0.01], [-1.54, 0.01], [-0.4, 0.06], [0.91, 0.19], [-1.15, 0.2], [0.11, 0.32], [-0.64, 0.46], [0.5, 0.51], [-0.13, 0.71]],
};
const SPOTS = Object.fromEntries(Object.entries(SCR).map(([n, l]) => [n, l.map(([a, b]) => [(a / 0.70711 + b / 0.35355) / 2, (a / 0.70711 - b / 0.35355) / 2])]));
export const PLOT_MAX = 16;
export const spotsFor = (n) => (n <= 0 ? [] : SPOTS[n] || SPOTS[n < 12 ? 12 : 16].slice(0, Math.min(n, PLOT_MAX)));
const sizeFor = (n) => (n <= 3 ? 1 : n <= 5 ? 0.95 : n <= 7 ? 0.86 : n <= 9 ? 0.8 : n <= 12 ? 0.7 : 0.62);
/** يوزّع نبات اليوم على مواضعه: الأطول خلفاً، والترتيب ثابت مهما تغيّر النمو */
export function arrange(items) {
  const l = items.length > PLOT_MAX ? [...items].sort((a, b) => b.p - a.p).slice(0, PLOT_MAX) : [...items];
  l.sort((a, b) => SPECIES[b.sp].h - SPECIES[a.sp].h || (a.k < b.k ? -1 : 1));
  const s = spotsFor(l.length), z = sizeFor(l.length);
  return l.map((x, i) => ({ ...x, x: s[i][0], y: s[i][1], z }));
}
/** أماكن الغابة: حلقات حول المركز، فتكبر من كل جهة */
export function spiral(n) {
  const out = [];
  let x = 0, y = 0, dx = 1, dy = 0, run = 1, step = 0, turns = 0;
  while (out.length < n) {
    out.push([x, y]);
    x += dx; y += dy;
    if (++step === run) { step = 0; [dx, dy] = [-dy, dx]; if (++turns % 2 === 0) run++; }
  }
  return out;
}
/** نمو شجرة الجلسة مع الوقت: [المرحلة، حجمها داخل المرحلة] */
export function growth(f) {
  const at = [0, 0.08, 0.32, 0.66, 1];
  let s = 0;
  while (s < 4 && f >= at[s + 1]) s++;
  return [s, s === 4 ? 1 : 0.82 + 0.18 * ((f - at[s]) / (at[s + 1] - at[s]))];
}
export const count = (n, [one, two, few, many]) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n}\u00a0${few}` : `${n}\u00a0${many}`); // مسافة لا تنكسر، فلا ينفصل العدد عن معدوده

/* ============ الواجهة ============ */
const V = 1, src = (k) => `garden/${k}.webp?v=${V}`;
const HX = 2.8284, HY = 1.4142, SX = 0.70711, SY = 0.35355; // إسقاط المتر على الشاشة
const spriteOf = (sp, st) => (st === 0 ? "seed" : st === 1 ? "sprout" : `${sp}-${st}`);
const tileOf = (pl) => (pl.rest ? "t_rest" : pl.full ? "t_green" : pl.on ? "t_grass" : pl.any || pl.now ? "t_soil" : "t_sand");

export function createGarden(K) {
  const { $, esc, LS, S, I, sfx, toast, openModal, state, hijri, today, dayName, plotOf, days, books, share, save, dayW, habits, markHabit, fixDay, canFix, demo } = K;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MIN = ["دقيقة واحدة", "دقيقتان", "دقائق", "دقيقة"], mins = (m) => count(Math.round(m), MIN);

  /* ---- صورة نبتة أو حوض من اللوح الجامع. كل المقاسات بمضاعفات --u (المتر الواحد) ---- */
  const r3 = (n) => Math.round(n * 1000) / 1000, u = (n) => `calc(var(--u)*${r3(n)})`;
  let big = false; // اللوح الكبير وصل؟ حتى يصل تُعرض النسخة الخفيفة، ثم تُستبدل في مكانها
  function sharpen() { big = true; document.querySelectorAll(".gs[data-s]").forEach((e) => { const [n, x, y, z] = e.dataset.s.split(","); e.style.cssText = styleOf(n, +x, +y, +z, "big"); delete e.dataset.s; }); }
  function sprite(name, x, y, z = 1, cls = "", small = false) {
    if (!small && !big) img("big").then(() => !big && sharpen(), () => {});
    return `<i class="gs ${cls}" ${small || big ? "" : `data-s="${name},${r3(x)},${r3(y)},${r3(z)}"`} style="${styleOf(name, x, y, z, small || !big ? "small" : "big")}"></i>`;
  }
  function styleOf(name, x, y, z, sheet) {
    const A = MAP[sheet], s = A.s[name], k = z / A.m;
    return `left:${u(x - s[4] * k)};top:${u(y - s[5] * k)};width:${u(s[2] * k)};height:${u(s[3] * k)};background-image:url(${src(sheet)});background-size:${u(A.w * k)} ${u(A.h * k)};background-position:${u(-s[0] * k)} ${u(-s[1] * k)};transform-origin:${r3((s[4] / s[2]) * 100)}% ${r3((s[5] / s[3]) * 100)}%`;
  }
  let was = {}; // آخر مرحلة رآها القارئ لكل نبتة، ليظهر النمو حين يحدث
  /** حوض يوم. live: أزرار تُضغط. small: للأماكن الصغيرة */
  function plotHTML(pl, { live = false, small = false, cls = "", grow = false } = {}) {
    const l = arrange(pl.items.filter((x) => pl.now || x.p > 0)), W = 5.8, key = pl.d, A = MAP[small ? "small" : "big"];
    // ارتفاع اللوحة بقدر أطول شجرة، فلا فراغ فوق حوض ما زال بذوراً
    const cy = Math.max(2.15, ...l.map((x) => SY * (x.y - x.x) + (A.s[spriteOf(x.sp, stageOf(x.p, pl.full))][5] / A.m) * x.z)) + 0.08, h = cy + 2;
    const seen = was[key] || {}, next = {};
    const body = l.map((x) => {
      const st = stageOf(x.p, pl.full), cx = W / 2 + SX * (x.x + x.y), y = cy - SY * (x.y - x.x), up = grow && st > (seen[x.k] ?? st);
      next[x.k] = st;
      const s = sprite(spriteOf(x.sp, st), 0, 0, x.z, up ? "grow" : "", small);
      return live ? `<button type="button" class="gp ${up ? "up" : ""}" data-t="gplant" data-k="${esc(x.k)}" style="left:${u(cx)};top:${u(y)};--t:${r3(Math.max(0.5, (A.s[spriteOf(x.sp, st)][5] / A.m) * x.z * 0.86))}" aria-label="${esc(`${SPECIES[x.sp].n[0]}: ${x.n}، ${stateWord(x, st)}`)}">${s}</button>` : `<span class="gp" style="left:${u(cx)};top:${u(y)}">${s}</span>`;
    }).join("");
    if (grow) was[key] = next;
    return `<div class="gplot ${cls}" ${live ? "" : `role="img" aria-label="${esc(plotWord(pl))}"`} style="--w:${W};--h:${h}">${sprite(tileOf(pl), W / 2, cy, 1, "tile", small)}${body}</div>`;
  }
  const stateWord = (x, st) => (x.m ? mins(x.m) : st >= 3 ? "اكتملت" : st ? (x.of ? `${x.c} من ${x.of}` : "تنمو") : "بذرة تنتظرك");
  const grown = (pl) => pl.items.filter((x) => x.p > 0).length;
  const plotWord = (pl) => (pl.rest && !grown(pl) ? "يوم راحة" : pl.full ? `حوض مكتمل، فيه ${count(grown(pl), PLANTS)}` : grown(pl) ? `حوض فيه ${count(grown(pl), PLANTS)}` : "حوض لم يُزرع");
  const PLANTS = ["نبتة واحدة", "نبتتان", "نبتات", "نبتة"];

  /* ---- شجرة واحدة: للجلسة وللكتاب ---- */
  const tall = (sp, st, z) => { const A = MAP.small; return (A.s[spriteOf(sp, st)][5] / A.m) * z + 0.1; };
  const oneHTML = (sp, st, { tile = "t_soil", z = 1.25, small = false, cls = "", scale = 1, cy = 3.35 } = {}) => {
    const W = 5.8;
    return `<div class="gplot one ${cls}" style="--w:${W};--h:${r3(cy + 2)}" aria-hidden="true">${sprite(tile, W / 2, cy, 1, "tile", small)}<span class="gp" style="left:${u(W / 2)};top:${u(cy)};--g:${r3(scale)}">${sprite(spriteOf(sp, st), 0, 0, z, "", small)}</span></div>`;
  };
  /** يحدّث شجرة الجلسة في مكانها، ولا يعيد رسمها إلا حين تتغير مرحلتها */
  function paintTree(box, sp, f) {
    if (!box) return;
    const [st, g] = growth(Math.max(0, Math.min(1, f)));
    if (box.dataset.st !== String(st)) { const first = box.dataset.st == null; box.dataset.st = st; box.innerHTML = oneHTML(sp, st, { tile: st === 4 ? "t_green" : "t_soil", cls: first ? "" : "pop" }); }
    box.querySelector(".gp")?.style.setProperty("--g", r3(g));
  }

  /* ============ رسم البستان والغابة على لوح ============ */
  const imgs = {};
  const img = (k) => (imgs[k] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete imgs[k]; no(new Error("img")); }; i.src = src(k); }));
  /** tiles: [{gx, gy, pl | mark, dim, ring}]، px: نقاط المتر، ox/oy: مركز المربع (0,0) */
  function drawTiles(c, tiles, px, ox, oy, im, A) {
    const put = (n, x, y, z) => { const s = A.s[n], k = (px / A.m) * z; c.drawImage(im, s[0], s[1], s[2], s[3], x - s[4] * k, y - s[5] * k, s[2] * k, s[3] * k); };
    for (const t of [...tiles].sort((a, b) => a.gx - a.gy - (b.gx - b.gy))) {
      const x = ox + HX * (t.gx + t.gy) * px, y = oy + HY * (t.gx - t.gy) * px;
      c.globalAlpha = t.dim ? 0.42 : 1;
      put(t.mark || tileOf(t.pl), x, y, 1);
      c.globalAlpha = 1;
      if (t.ring) { c.strokeStyle = t.ring; c.lineWidth = Math.max(2, px * 0.16); c.lineJoin = "round"; c.beginPath(); c.moveTo(x, y - 1.5 * px); c.lineTo(x + 2.86 * px, y - 0.08 * px); c.lineTo(x, y + 1.35 * px); c.lineTo(x - 2.86 * px, y - 0.08 * px); c.closePath(); c.stroke(); }
      if (t.mark) continue;
      if (t.n) { c.fillStyle = "rgba(92,62,28,.62)"; c.font = `700 ${Math.max(9, px * 1.15)}px "Tajawal", sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t.n, x, y); }
      for (const q of arrange(t.pl.items.filter((i) => i.p > 0))) put(spriteOf(q.sp, stageOf(q.p, t.pl.full)), x + SX * (q.x + q.y) * px, y - SY * (q.y - q.x) * px, q.z);
    }
  }
  const box = (tiles) => { const xs = tiles.map((t) => HX * (t.gx + t.gy)), ys = tiles.map((t) => HY * (t.gx - t.gy)); return { x0: Math.min(...xs) - 2.95, x1: Math.max(...xs) + 2.95, y0: Math.min(...ys) - 3.1, y1: Math.max(...ys) + 2.05 }; };
  async function paintField(cv, tiles, width, zoom = 1) {
    const b = box(tiles), W = b.x1 - b.x0, H = b.y1 - b.y0, dpr = Math.min(3, devicePixelRatio || 1);
    let px = (width / W) * zoom;
    px = Math.min(px, 62); // حوض واحد لا يملأ الشاشة وحده
    const k = Math.min(dpr, 4000 / (W * px), 4000 / (H * px)), A = MAP[px * k > 58 ? "big" : "small"], im = await img(px * k > 58 ? "big" : "small");
    if (!cv.isConnected && !cv.off) return null;
    cv.width = Math.round(W * px * k); cv.height = Math.round(H * px * k);
    if (cv.style) { cv.style.width = `${W * px}px`; cv.style.height = `${H * px}px`; }
    const c = cv.getContext("2d"); c.imageSmoothingQuality = "high";
    drawTiles(c, tiles, px * k, -b.x0 * px * k, -b.y0 * px * k, im, A);
    return { b, px };
  }
  const hit = (f, tiles, x, y) => { const X = (x / f.px + f.b.x0) / HX, Y = (y / f.px + f.b.y0) / HY, gx = Math.round((X + Y) / 2), gy = Math.round((X - Y) / 2); return tiles.find((t) => t.gx === gx && t.gy === gy); };

  /* ============ بيانات العرض ============ */
  let view = "month", ym = "", zoom = 1, field = null, tiles = [], all = null;
  const history_ = () => (all ||= days().map(plotOf));
  const totals = (l = history_()) => {
    const by = {}, o = { trees: 0, full: 0, on: 0, days: 0, foc: 0, by };
    for (const p of l) {
      if (grown(p)) o.days++;
      if (p.full) o.full++;
      if (p.on) o.on++;
      for (const x of p.items) { if (x.m) o.foc += x.m; if (stageOf(x.p, p.full) >= 3) { o.trees++; by[x.sp] = (by[x.sp] || 0) + 1; } }
    }
    return o;
  };
  const monthDays = (k) => { const [y, m] = k.split("-").map(Number); return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${k}-${String(i + 1).padStart(2, "0")}`); };
  const shift = (k, n) => { const [y, m] = k.split("-").map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const wd = (d) => S.fromISO(d).getDay();
  function monthTiles(k) {
    const ds = monthDays(k), first = wd(ds[0]), t = today(), from = history_()[0]?.d || t, gold = getComputedStyle(document.documentElement).getPropertyValue("--gold").trim() || "#d9ad52";
    return ds.map((d, i) => { const n = i + first, pl = d <= t ? plotOf(d) : { d, items: [] }; return { gx: Math.floor(n / 7), gy: -(n % 7), d, pl, dim: d > t || d < from, n: grown(pl) || pl.rest ? "" : String(i + 1), ring: d === t ? gold : "" }; });
  }
  function forestTiles() {
    const seq = [];
    let on = 0;
    for (const pl of history_()) {
      if (grown(pl)) seq.push({ pl, d: pl.d });
      if (pl.on) { on++; const m = MARKS.find((x) => x.at === on); if (m) seq.push({ mark: m.k, name: m.n }); }
    }
    return spiral(seq.length).map(([gx, gy], i) => ({ ...seq[i], gx, gy }));
  }

  /* ============ التبويب ============ */
  let tapped = "";
  function todayLine(pl) {
    const left = pl.items.filter((x) => x.due && !x.ok);
    if (pl.rest) return "يوم راحة، وبستانك في مكانه.";
    if (pl.full) return "اكتمل حوض اليوم، فجرت ساقيته وأثمر شجره.";
    if (!pl.items.some((x) => x.due)) return grown(pl) ? "زاد بستانك اليوم." : "أضف عادة أو وِرداً لتُغرس بذوره هنا كل يوم.";
    if (left.length <= 2) return `بقي ${left.map((x) => `«${esc(x.n)}»`).join(" و")} ليكتمل حوض اليوم ويثمر.`;
    return grown(pl) ? `نمت ${count(grown(pl), ["نبتة", "نبتتان", "نبتات", "نبتة"])}، وبقيت ${count(left.length, ["بذرة", "بذرتان", "بذور", "بذرة"])}.` : `${count(left.length, ["بذرة", "بذرتان", "بذور", "بذرة"])} تنتظرك. ابدأ بأيسرها.`;
  }
  function tapHTML(pl) {
    const x = pl.items.find((i) => i.k === tapped);
    if (!x) return `<p class="g-line">${todayLine(pl)}</p>`;
    const st = stageOf(x.p, pl.full), can = x.act && x.p < 1;
    if (x.k === "read" && x.p < 1) return `<p class="g-line"><b>${SPECIES[x.sp].n[0]}</b> ${esc(x.n)}: تكتمل حين تتم وِردك <a class="btn btn-soft btn-sm" href="#/">افتح الوِرد</a></p>`;
    return `<p class="g-line"><b>${esc(SPECIES[x.sp].n[0])}</b> ${esc(x.n)}: ${esc(stateWord(x, st))}${can ? ` <button type="button" class="btn btn-soft btn-sm" data-t="${x.act}" data-id="${esc(x.id || "")}">${x.of ? "علّم ما أنجزته" : "أنجزتها"}</button>` : ""}</p>`;
  }
  const focusBtn = (cls = "btn-gold") => `<button type="button" class="btn ${cls}" data-t="focus">${ic("timer", 18)} ابدأ جلسة تركيز</button>`;
  /** بطاقة صغيرة في تبويب «اليوم» */
  function peek() {
    const pl = plotOf(today());
    return `${chip()}<section class="trk-card g-peek" data-key="garden"><a href="#/track/garden" class="g-peek-p" data-t="gopen" aria-label="افتح البستان">${plotHTML(pl, { grow: true })}</a>
      <div class="g-peek-t"><a href="#/track/garden" data-t="gopen"><h3>حوض اليوم ${I.next}</h3></a><p class="muted">${todayLine(pl)}</p><button type="button" class="btn btn-soft btn-sm" data-t="focus">${ic("timer", 17)} جلسة تركيز</button></div></section>`;
  }
  function html() {
    all = null;
    const t = today(), pl = plotOf(t), o = totals(), next = MARKS.find((m) => m.at > o.on), got = MARKS.filter((m) => m.at <= o.on), bk = books();
    if (!ym || ym > t.slice(0, 7)) ym = t.slice(0, 7);
    const firstYm = (history_()[0]?.d || t).slice(0, 7);
    const top = Object.entries(o.by).sort((a, b) => b[1] - a[1]);
    return `${chip()}
    <section class="trk-card g-hero"><div class="trk-title"><h3>حوض اليوم</h3><span class="muted tiny">${esc(hijri(t))}</span></div>
      ${plotHTML(pl, { live: true, grow: true })}
      <div id="g-tap" aria-live="polite">${tapHTML(pl)}</div>
      ${focusBtn("btn-gold btn-block")}</section>
    <section class="trk-card g-field"><div class="seg g-seg"><button type="button" class="${view === "month" ? "on" : ""}" data-t="gview" data-k="month" aria-pressed="${view === "month"}">هذا الشهر</button><button type="button" class="${view === "all" ? "on" : ""}" data-t="gview" data-k="all" aria-pressed="${view === "all"}">الغابة كلها</button></div>
      ${view === "month" ? `<div class="ins-m"><button class="btn btn-ghost btn-icon" data-t="gmon" data-n="-1" aria-label="الشهر السابق" ${ym <= firstYm ? "disabled" : ""}>${I.back}</button><h2>${esc(K.monthName(ym)[0])}<small>${esc(K.monthName(ym)[1])}</small></h2><button class="btn btn-ghost btn-icon" data-t="gmon" data-n="1" aria-label="الشهر التالي" ${ym >= t.slice(0, 7) ? "disabled" : ""}>${I.next}</button></div>` : ""}
      <div class="g-scroll" id="g-scroll"><canvas id="g-cv" role="img" aria-label="${view === "month" ? `أحواض ${esc(K.monthName(ym)[0])}` : `غابتك: ${count(o.days, ["حوض", "حوضان", "أحواض", "حوضاً"])}`}"></canvas></div>
      ${view === "all" && o.days > 16 ? `<div class="g-zoom"><button type="button" class="btn btn-ghost btn-icon" data-t="gzoom" data-n="-1" aria-label="تصغير" ${zoom <= 1 ? "disabled" : ""}>−</button><button type="button" class="btn btn-ghost btn-icon" data-t="gzoom" data-n="1" aria-label="تكبير" ${zoom >= 4 ? "disabled" : ""}>+</button></div>` : ""}
      <p class="muted tiny g-hint">${o.days ? "اضغط أي حوض لترى ما غرسته فيه." : "أول إنجاز اليوم يغرس أول نبتة."}</p>
      ${o.days ? `<div class="hi-stats g-n"><div><b>${o.trees}</b><small>أشجار مكتملة</small></div><div><b>${o.full}</b><small>أيام مثمرة</small></div>${o.foc ? `<div><b>${Math.round(o.foc)}</b><small>دقائق تركيز</small></div>` : `<div><b>${o.days}</b><small>أحواض</small></div>`}</div>` : ""}
      ${top.length ? `<p class="g-kinds">${top.slice(0, 5).map(([s, n]) => count(n, SPECIES[s].n)).join("، ")}</p><button type="button" class="btn btn-ghost btn-block" data-t="gshare">${I.share} شارك بستانك</button>` : ""}</section>
    <section class="trk-card"><div class="trk-title"><h3>معالم البستان</h3><span class="muted tiny">${o.on ? count(o.on, ["يوم محسوب", "يومان محسوبان", "أيام محسوبة", "يوماً محسوباً"]) : ""}</span></div>
      <div class="g-marks">${MARKS.map((m) => `<div class="${m.at <= o.on ? "got" : ""}">${markHTML(m.k)}<b>${m.n}</b><small>${m.at <= o.on ? "بُني" : `عند ${m.at} ${m.at <= 10 ? "أيام" : "يوماً"}`}</small></div>`).join("")}</div>
      ${next ? `<p class="muted tiny" style="margin:10px 0 0">${got.length ? "" : "تُبنى مع الأيام ولا تُهدم. "}بقي ${count(next.at - o.on, ["يوم واحد", "يومان", "أيام", "يوماً"])} ل${next.n.replace(/^ال/, "ل")}.</p>` : ""}</section>
    ${bk.length ? `<section class="trk-card"><div class="trk-title"><h3>أشجار كتبي</h3><a class="tiny" href="#/books">رفّ كتبي</a></div>${booksRow(bk)}</section>` : ""}
    <details class="trk-card fold"><summary><b>كيف ينمو البستان؟</b><span class="muted tiny">ولماذا لا يذبل</span></summary>
      <div class="g-rules"><p>كل عادة أو وِرد في يومك بذرة. تنمو مع كل خطوة تنجزها: صلاة، أو كوب ماء، أو صفحات.</p><p>إذا أتممت نصيب يومك كله <b>جرت الساقية وأثمر الشجر</b>. وإذا بلغت حدّ يومك المحسوب اخضرّت أرضه.</p><p>كل يوم حوض، وكل حوض ينضم إلى غابتك ويبقى فيها. اليوم الذي يفوتك لا يُذبل شيئاً، فأكمل من حيث أنت.</p>
        <ul class="g-legend">${Object.entries(SPECIES).map(([s, x]) => `<li>${iconHTML(s)}<span><b>${x.n[0]}</b><small>${x.of}</small></span></li>`).join("")}</ul></div></details>`;
  }
  const iconHTML = (sp) => { const A = MAP.small, s = A.s[`${sp}-4`], k = 1 / A.m, m = Math.max(s[2], s[3]) * k; return `<span class="g-ic" style="--u:calc(44px/${r3(m)})">${sprite(`${sp}-4`, (m - s[2] * k) / 2 + s[4] * k, m - s[3] * k + s[5] * k, 1, "", true)}</span>`; };
  const markHTML = (k) => `<div class="gplot mk" style="--w:5.8;--h:5.4" aria-hidden="true">${sprite(k, 2.9, 3.42, 1, "", true)}</div>`;

  /* ---- أشجار الكتب: لكل كتاب شجرة تنمو بتقدّمه ---- */
  const BOOK_SP = ["sidr", "zaytun", "rumman", "laymun", "nakhla", "lawz"];
  const bookSp = (code) => BOOK_SP[[...String(code)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % BOOK_SP.length];
  const bookStage = (p) => (p >= 100 ? 4 : p >= 50 ? 3 : p >= 15 ? 2 : p > 0 ? 1 : 0);
  const booksRow = (l, cy = Math.max(2.2, ...l.map((b) => tall(bookSp(b.code), bookStage(b.pct), 1.3)))) => `<div class="g-books">${l.map((b) => `<a href="#/room/${esc(b.code)}" aria-label="${esc(`${b.title}، ${b.pct}%`)}">${oneHTML(bookSp(b.code), bookStage(b.pct), { tile: b.pct >= 100 ? "t_green" : b.pct >= 50 ? "t_grass" : "t_soil", small: true, z: 1.3, cy })}<b>${esc(b.title)}</b><small>${b.pct >= 100 ? "ختمته، فأثمرت" : `${b.pct}%`}</small></a>`).join("")}</div>`;
  /** شريط «كتبي»: أشجار ما يقرؤه وما ختمه */
  function shelf() {
    const l = books();
    return l.length ? `<section class="g-shelf"><div class="row between"><h2>أشجار كتبي</h2><a href="#/track/garden">البستان كله ${I.next}</a></div>${booksRow(l)}</section>` : "";
  }
  /** حوض مصغّر في بطاقة الرئيسية */
  const mini = () => plotHTML(plotOf(today()), { small: true, cls: "mini" });

  async function after(root) {
    const cv = $("#g-cv", root);
    if (!cv) return;
    tiles = view === "month" ? monthTiles(ym) : forestTiles();
    if (!tiles.length) { cv.hidden = true; return; }
    const sc = $("#g-scroll", root);
    try {
      if (view === "month") await document.fonts?.load?.('700 12px "Tajawal"', "1").catch(() => {});
      field = await paintField(cv, tiles, sc.clientWidth, view === "all" ? zoom : 1);
      sc.scrollLeft = -(sc.scrollWidth - sc.clientWidth) / 2; // المنتصف، والصفحة من اليمين
      sc.scrollTop = (sc.scrollHeight - sc.clientHeight) / 2;
    } catch { cv.hidden = true; sc.insertAdjacentHTML("beforeend", `<p class="muted" style="padding:24px">تعذّر تحميل صور البستان. سجلك محفوظ، وتظهر الصور عند عودة الاتصال.</p>`); }
    cv.onclick = (e) => { if (!field) return; const r = cv.getBoundingClientRect(), h = hit(field, tiles, e.clientX - r.left, e.clientY - r.top); if (h?.mark) toast(`${h.name}، بُني بأيامك المحسوبة`); else if (h?.d && !h.dim) dayModal(h.d); };
  }
  function dayModal(d) {
    const pl = plotOf(d), l = arrange(pl.items.filter((x) => x.p > 0));
    openModal(`<h2>${esc(dayName(d))} ${esc(hijri(d))}</h2>${plotHTML(pl)}
      <p class="g-line">${pl.rest && !l.length ? "يوم راحة." : l.length ? esc(plotWord(pl)) + "." : d === today() ? "لم يبدأ حوض اليوم بعد." : "لا شيء مسجّل في هذا اليوم."}</p>
      ${l.length ? `<ul class="g-list">${l.map((x) => `<li>${iconHTML(x.sp)}<span><b>${esc(x.n)}</b><small>${SPECIES[x.sp].n[0]}، ${esc(stateWord(x, stageOf(x.p, pl.full)))}</small></span></li>`).join("")}</ul>` : ""}
      ${d !== today() && canFix(d) ? `<button class="btn btn-soft btn-block" id="g-fix">نسيت تسجيل شيء؟ صحّحه</button>` : ""}<button class="btn btn-primary btn-block" data-close style="margin-top:8px">تم</button>`, (m, close) => { const b = $("#g-fix", m); if (b) b.onclick = () => { close(); fixDay(d); }; });
  }
  function shareIt() {
    const o = totals(), l = forestTiles(), name = String(state.user?.displayName || "").split(" ")[0];
    const top = Object.entries(o.by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, n]) => count(n, SPECIES[s].n)).join("، ");
    share({
      title: "صورة بستانك", file: "بستاني في الأنيس.png", head: name ? `بستان ${name}` : "بستاني", sub: top,
      cols: [[o.trees, "أشجار مكتملة"], [o.full, "أيام مثمرة"], ...(o.foc >= 10 ? [[Math.round(o.foc), "دقائق تركيز"]] : [])],
      async draw(c, a) {
        const b = box(l), W = b.x1 - b.x0, H = b.y1 - b.y0, px = Math.min(a.w / W, a.h / H, 110), big = px > 46, im = await img(big ? "big" : "small");
        c.save(); c.imageSmoothingQuality = "high";
        drawTiles(c, l, px, a.x + (a.w - W * px) / 2 - b.x0 * px, a.y + (a.h - H * px) / 2 - b.y0 * px, im, MAP[big ? "big" : "small"]);
        c.restore();
      },
    });
  }

  /* ============ جلسة التركيز ============ */
  // محفوظة على الجهاز بوقت بدايتها كجلسة القراءة، فلا تضيع بإغلاق التطبيق أو قفل الشاشة
  const cur = () => { const s = LS.get("focus"); return s && s.u === state.user?.username ? s : null; };
  const secs = (s) => Math.min(s.len * 60, s.acc + (s.run ? Math.max(0, (Date.now() - s.run) / 1000) : 0));
  const clock = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
  const isDone = (s) => secs(s) >= s.len * 60;
  const chip = () => { const s = cur(); if (!s) return ""; const left = Math.ceil((s.len * 60 - secs(s)) / 60); return `<button type="button" class="ses-chip" data-foc="open">${ic("timer", 20)}<span>${isDone(s) ? `اكتملت شجرة «${esc(s.n)}»` : `«${esc(s.n)}»، بقي ${mins(left)}${s.run ? "" : " (متوقفة)"}`}</span><b>${isDone(s) ? "اغرسها" : "افتحها"} ${I.next}</b></button>`; };
  const LENS = [10, 15, 25, 45, 60];
  function startModal(pre = null) {
    if (cur()) return overlay();
    const t = today(), pl = plotOf(t), opts = pl.items.filter((x) => x.p < 1 && !x.m && x.k !== "read" && x.sp !== "nakhla" && x.act !== "gcells").slice(0, 8); // ما يُعمل عليه وقتاً: لا الصلوات ولا ما يُعدّ مرات
    let len = LS.get("focusLen", 25), pick = pre || opts[0]?.k || "";
    openModal(`<h2>جلسة تركيز</h2><p class="muted" style="margin:-4px 0 12px">ضع جوالك جانباً، وتنمو لك لوزة ما دمت في عملك.</p>
      ${opts.length ? `<div class="g-pick" role="radiogroup" aria-label="على ماذا تعمل؟">${opts.map((x) => `<button type="button" role="radio" data-p="${esc(x.k)}">${esc(x.n)}</button>`).join("")}<button type="button" role="radio" data-p="">شيء آخر</button></div>` : ""}
      <label class="field" id="fo-w"><span>على ماذا تعمل؟</span><input class="input" id="fo-n" maxlength="60" placeholder="مثال: مذاكرة الفصل الثالث"></label>
      <div class="seg g-len" role="radiogroup" aria-label="المدة بالدقائق">${LENS.map((n) => `<button type="button" role="radio" data-l="${n}">${n}</button>`).join("")}</div>
      <label class="g-own"><span>أو مدة أخرى</span><input class="input" type="number" inputmode="numeric" id="fo-l" min="1" max="180" aria-label="المدة بالدقائق"><span>دقيقة</span></label>
      <button class="btn btn-gold btn-block" id="fo-go">ابدأ</button><button class="btn btn-ghost btn-block" data-close style="margin-top:8px">ليس الآن</button>`, (m, close) => {
      const show = () => {
        m.querySelectorAll("[data-p]").forEach((b) => { const on = b.dataset.p === pick; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
        m.querySelectorAll("[data-l]").forEach((b) => { const on = +b.dataset.l === len; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
        $("#fo-w", m).hidden = !!pick; $("#fo-l", m).value = len;
      };
      show();
      m.addEventListener("click", (e) => { const b = e.target.closest("[data-p],[data-l]"); if (!b) return; if ("p" in b.dataset) { pick = b.dataset.p; show(); if (!pick) $("#fo-n", m).focus(); } else { len = +b.dataset.l; show(); } });
      $("#fo-l", m).oninput = (e) => { const n = Math.round(+e.target.value); if (n >= 1 && n <= 180) { len = n; m.querySelectorAll("[data-l]").forEach((b) => b.classList.toggle("on", +b.dataset.l === len)); } };
      $("#fo-go", m).onclick = () => {
        const x = opts.find((i) => i.k === pick), n = x ? x.n : $("#fo-n", m).value.trim() || "عمل بتركيز";
        LS.set("focusLen", len);
        LS.set("focus", { u: state.user?.username, k: x?.k || "", n, len, acc: 0, run: Date.now() });
        close(); sfx.tick(); overlay();
      };
    });
  }
  let timer = 0;
  function overlay() {
    let s = cur();
    if (!s || document.querySelector(".ses")) return;
    const el = document.createElement("div");
    el.className = "ses foc"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "جلسة تركيز");
    el.innerHTML = `<div class="ses-in"><small>جلسة تركيز</small><h2>${esc(s.n)}</h2><div class="ses-tree"></div><div class="ses-t" role="timer" aria-live="off"></div><p class="foc-h" aria-live="polite"></p>
      <button type="button" class="btn btn-gold btn-block" data-s="end"></button>
      <div class="row" style="justify-content:center;gap:8px"><button type="button" class="ses-b" data-s="pause"></button><button type="button" class="ses-b" data-s="hide">العودة للتطبيق</button><button type="button" class="ses-b" data-s="drop">إلغاء</button></div></div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("intro-on");
    const q = (k) => el.querySelector(k), t = q(".ses-t"), pb = q('[data-s="pause"]'), end = q('[data-s="end"]');
    let rang = isDone(s);
    const set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
    const paint = () => {
      s = cur();
      if (!s) return close();
      const sec = secs(s), done = isDone(s);
      set(t, clock(Math.ceil(s.len * 60 - sec)));
      set(end, done ? "اغرسها في حوض اليوم" : "أنهيت الآن");
      set(q(".foc-h"), done ? "اكتملت لوزتك وأزهرت، بارك الله في وقتك." : s.run ? "تنمو وجوالك مقفل أيضاً. لن يرنّ عند الانتهاء، فاضبط منبّهك إن احتجت." : "متوقفة، وتكمل من حيث وقفت.");
      pb.hidden = done; set(pb, s.run ? "إيقاف مؤقت" : "متابعة");
      el.classList.toggle("paused", !s.run && !done); el.classList.toggle("full", done);
      paintTree(q(".ses-tree"), "lawz", sec / (s.len * 60));
      if (done && !rang) { rang = true; sfx.stamp(); navigator.vibrate?.([30, 60, 30]); }
    };
    const onKey = (e) => e.key === "Escape" && close();
    function close() { clearInterval(timer); document.removeEventListener("keydown", onKey); document.documentElement.classList.remove("intro-on"); el.remove(); K.redraw(); }
    document.addEventListener("keydown", onKey);
    el.onclick = (e) => {
      const a = e.target.closest("[data-s]")?.dataset.s;
      if (a === "pause") { LS.set("focus", { ...s, acc: secs(s), run: s.run ? 0 : Date.now() }); paint(); }
      else if (a === "hide") close();
      else if (a === "drop") { LS.set("focus", null); close(); toast("أُلغيت الجلسة، ولم يُسجَّل شيء"); }
      else if (a === "end") { const x = { ...s, acc: secs(s), run: 0 }; close(); finish(x); }
    };
    paint();
    clearInterval(timer);
    timer = setInterval(paint, 1000);
    end.focus({ preventScroll: true });
  }
  function finish(s) {
    const m = Math.floor(s.acc / 60);
    if (m < 1) { LS.set("focus", null); K.redraw(); return toast("لم تمضِ دقيقة، فلم يُسجَّل شيء"); }
    LS.set("focus", null);
    const d = today(), x = dayW(d);
    (x.foc ||= []).push({ id: "f" + Date.now().toString(36), m, n: s.n.slice(0, 60), ...(s.k ? { k: s.k } : {}) });
    save(); // قبل أي قراءة جديدة للسجل، وإلا ضاعت الجلسة
    const h = s.k.startsWith("h:") ? habits().find((y) => "h:" + y.id === s.k) : null, byMin = h?.qty && /دقي/.test(h.qty.unit || "");
    const open = plotOf(d).items.find((i) => i.k === s.k && i.p < 1);
    if (byMin) markHabit(s.k, d, m); // عادة تُعدّ بالدقائق: تُضاف إليها دقائق الجلسة وحدها
    sfx.card();
    K.redraw();
    const plant = growth(Math.min(1, m / 25))[0];
    openModal(`<div class="g-done">${oneHTML("lawz", Math.max(1, plant), { tile: plant >= 4 ? "t_green" : "t_soil", cls: "pop" })}<h2>${plant >= 3 ? "لوزة في حوض اليوم" : "نبتة لوز في حوض اليوم"}</h2><p class="muted">${mins(m)} في «${esc(s.n)}»${byMin ? "، وأُضيفت إلى مقدارها" : ""}.${plant < 3 ? " وتكتمل اللوزة بخمس وعشرين دقيقة." : ""}</p>
      ${open && !byMin ? `<button class="btn btn-gold btn-block" id="fd-y">أنجزتها، علّمها</button><button class="btn btn-ghost btn-block" data-close style="margin-top:8px">بقي منها شيء</button>` : `<button class="btn btn-gold btn-block" data-close>تم</button>`}</div>`, (mm, close) => { const b = $("#fd-y", mm); if (b) b.onclick = () => { close(); markHabit(s.k, d); }; });
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-foc]")) { e.preventDefault(); overlay(); } });

  /** أزرار التبويب. ترجع true إن عولج الزر */
  function act(b, repaint) {
    const k = b.dataset.t;
    if (k === "gplant") { tapped = tapped === b.dataset.k ? "" : b.dataset.k; const pl = plotOf(today()); $("#g-tap").innerHTML = tapHTML(pl); document.querySelectorAll(".gp.sel").forEach((x) => x.classList.remove("sel")); if (tapped) b.classList.add("sel"); }
    else if (k === "gview") { view = b.dataset.k; zoom = 1; repaint(); }
    else if (k === "gmon") { ym = shift(ym, +b.dataset.n); repaint(); }
    else if (k === "gzoom") { zoom = Math.max(1, Math.min(4, +b.dataset.n > 0 ? zoom * 2 : zoom / 2)); repaint(); }
    else if (k === "gshare") shareIt();
    else if (k === "focus") startModal();
    else return false;
    return true;
  }
  return { html, after, act, peek, shelf, mini, chip, paintTree, startModal, reduced };
}
