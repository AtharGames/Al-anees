// الأنِيس — ودجت الشاشة الرئيسية. رسم واحد يعمل في مكانين: معاينة الموقع (Canvas) والآيفون (Scriptable)
// ملف مستقل بلا استيراد: يقرؤه الآيفون من الموقع كما هو، فكل تحسين هنا يصل إلى الودجت وحده
export const KINDS = [
  { id: "ring", fam: "small", param: "إنجاز", name: "إنجاز اليوم", hint: "النسبة والسلسلة" },
  { id: "wird", fam: "small", param: "قراءة", name: "ورد القراءة", hint: "الصفحات وتقدمك في الكتاب" },
  { id: "today", fam: "medium", param: "اليوم", name: "يومي", hint: "الورد والعادات والنسبة" },
  { id: "week", fam: "medium", param: "جدول", name: "جدول المتابعة", hint: "عاداتك في آخر سبعة أيام" },
  { id: "full", fam: "large", param: "شامل", name: "الشامل", hint: "القراءة والعادات والأهداف معاً" },
];
export const SKINS = {
  night: { name: "الليل", bg: ["#1D5248", "#08201F"], ink: "#FBF6E9", soft: "#A9C2BA", gold: "#EDC46F", ok: "#35B883", edge: "#123E37", card: "#2A5F55", cell: "#24584E", track: "#30675C", on: "#0A2E2D" },
  day: { name: "النهار", bg: ["#FFFEFA", "#F1EADB"], ink: "#0A2E2D", soft: "#6A7C77", gold: "#A9792A", ok: "#1F9D6B", edge: "#F7F2E7", card: "#F0E9D8", cell: "#E8E0CD", track: "#E3DAC4", on: "#FFFFFF" },
  sepia: { name: "سِفر", bg: ["#F7E9CC", "#E6D0A6"], ink: "#3B2A17", soft: "#806A4B", gold: "#94601A", ok: "#2C8C66", edge: "#EEDDBA", card: "#EED9B3", cell: "#E2C99B", track: "#DCC291", on: "#FFFFFF" },
};
export const SIZE = { small: [170, 170], medium: [364, 170], large: [364, 382] };

/* ---------- الأيام ---------- */
const pad2 = (n) => String(n).padStart(2, "0");
export const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return isoOf(d); };
const gap = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const DAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const pagesW = (n) => (n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتان" : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? "صفحات" : "صفحة"}`);
const daysW = (n) => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? "أيام" : "يوماً"}`);

/* ---------- حساب اليوم من الملخص المحفوظ: يصح ولو لم يفتح القارئ الموقع منذ أيام ---------- */
export function readState(p, now = new Date()) {
  const t = isoOf(now), off = gap(p.d, t), wd = parse(t).getDay();
  const at = (s, d) => { const i = s.length - 1 + gap(p.d, d); return i >= 0 && i < s.length ? s[i] : "0"; }; // آخر حرف هو يوم الحفظ
  const due = (h, d) => h.f !== "w" && h.w.includes(String(parse(d).getDay()));
  const habits = p.h.map((h) => ({ n: h.n, i: h.i, weekly: h.f === "w", due: due(h, t), v: at(h.l, t), c: h.c && [off === 0 ? h.c[0] : 0, h.c[1]], days: Array.from({ length: 7 }, (_, k) => { const d = plus(t, k - 6); return { v: at(h.l, d), due: (d <= p.d || d === t) && (h.f === "w" || due(h, d)) }; }) }));
  const rooms = p.r.map((r) => ({ b: r.b, g: r.g, p: r.p, e: r.s.find((x) => x[0] === t) || null, next: r.s.find((x) => x[0] > t && !x[3]) || null, s: r.s }));
  const readDue = rooms.filter((r) => r.e), list = habits.filter((h) => h.due);
  const hd = list.filter((h) => h.v !== "0").length, rd = readDue.length && readDue.every((r) => r.e[3]) ? 1 : 0;
  const total = list.length + (p.k && readDue.length ? 1 : 0), done = hd + (p.k ? rd : 0);
  // الورد المعروض: أول ما لم يُقرأ اليوم، ثم ما قُرئ، ثم أقرب قادم
  const room = readDue.find((r) => !r.e[3]) || readDue[0] || rooms.filter((r) => r.next).sort((a, b) => (a.next[0] < b.next[0] ? -1 : 1))[0] || rooms[0] || null;
  const past = (off === 0 ? p.q.slice(-8, -1) : p.q.slice(-7)).filter((x) => x >= 0), week = past.length ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : 0;
  const read7 = Array.from({ length: 7 }, (_, k) => { const d = plus(t, k - 6), l = rooms.map((r) => r.s.find((x) => x[0] === d)).filter(Boolean); return { due: (d <= p.d || d === t) && l.length > 0, v: l.length && l.every((x) => x[3]) ? "1" : l.some((x) => x[3]) ? "5" : "0" }; });
  return { t, wd, off, habits, list, room, rooms, readDue: readDue.length, total, done, pct: total ? Math.round((done / total) * 100) : 0, week, read7, streak: off <= 1 ? p.st[0] : 0, stale: off > 3, goals: p.g || [], labels: Array.from({ length: 7 }, (_, k) => DAYS[parse(plus(t, k - 6)).getDay()]) };
}

/* ---------- عناصر الرسم. g: محوّل بأوامر بسيطة (rect, text, line, curve, icon) ---------- */
const FLAME = [[12.7, 1.8], [13.1, 5.1, 14.9, 6.8, 16.6, 8.8], [18.1, 10.6, 19.2, 12.5, 19.2, 14.9], [19.2, 19, 16, 22.2, 12, 22.2], [8, 22.2, 4.8, 18.9, 4.8, 14.9], [4.8, 12.4, 5.9, 10.5, 7.6, 8.9], [7.8, 10.4, 8.5, 11.4, 9.6, 11.9], [9.2, 8.2, 10.3, 4.5, 12.7, 1.8]];
const flame = (g, x, y, s, c) => g.curve(FLAME.map((a) => a.map((v, i) => (i % 2 ? y : x) + (v / 24) * s)), c);
const check = (g, x, y, s, c, w = 2) => g.line([[x + s * 0.24, y + s * 0.53], [x + s * 0.42, y + s * 0.71], [x + s * 0.77, y + s * 0.32]], c, w);
const arc = (cx, cy, r, a, b) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / 4)); return Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; }); };
function ring(g, cx, cy, r, w, pct, track, color) {
  g.line(arc(cx, cy, r, 0, 360), track, w);
  if (pct <= 0) return;
  const pts = arc(cx, cy, r, -90, -90 - Math.min(100, pct) * 3.6); // يمتلئ من اليمين إلى اليسار مع اتجاه القراءة
  g.line(pts, color, w);
  if (pct < 100) for (const [x, y] of [pts[0], pts[pts.length - 1]]) g.rect(x - w / 2, y - w / 2, w, w, w / 2, color);
}
const bar = (g, x, y, w, h, pct, track, color) => { g.rect(x, y, w, h, h / 2, track); if (pct > 0) { const n = Math.max(h, (w * Math.min(100, pct)) / 100); g.rect(x + w - n, y, n, h, h / 2, color); } };
const mark = (g, C, x, y, s) => g.icon(C === SKINS.night ? "_mark" : "_app", x, y, s);
const habitIcon = (g, C, h, x, y, s) => { if (!g.icon(h.i, x, y, s)) { g.rect(x, y, s, s, s * 0.27, C.track); g.text((h.n.replace(/^ال/, "") || "ع")[0], x, y + s * 0.14, s, s * 0.52, "bold", C.gold, "center"); } };
// يصغّر الخط قليلاً قبل أن يلجأ إلى الاختصار
const tight = (t, w, size, wt, min) => { let s = size; while (s > min && estWidth(t, s, wt) > w) s -= 0.5; return s; };
const span = (e) => (e[1] === e[2] ? `ص ${e[1]}` : `${e[1]} – ${e[2]}`);
const dayName = (iso, t) => (gap(t, iso) === 1 ? "غداً" : `بعد ${daysW(gap(t, iso))}`);

/* ---------- التصاميم ---------- */
const DRAW = {
  ring(g, s, C) {
    const full = s.total > 0 && s.pct >= 100;
    ring(g, 85, 68, 43, 10, s.pct, C.track, full ? C.ok : C.gold);
    g.text(`${s.pct}%`, 40, 50, 90, 27, "heavy", C.ink, "center");
    g.text(!s.total ? "لا عادات اليوم" : full ? "أتممت يومك" : `${s.done} من ${s.total} اليوم`, 15, 124, 140, 13, "semi", C.ink, "center");
    streakLine(g, s, C, 85, 142);
  },
  wird(g, s, C) {
    const r = s.room;
    mark(g, C, 14, 14, 26);
    if (!r) { g.text("القراءة", 44, 17, 112, 13, "bold", C.gold, "right"); g.text("اختر كتاباً", 16, 62, 138, 19, "heavy", C.ink, "right"); return g.text("ونقسّم لك الورد", 16, 90, 138, 13, "normal", C.soft, "right"); }
    const e = r.e || r.next, done = r.e?.[3];
    g.text(r.e ? "ورد اليوم" : e ? `ورد ${dayName(e[0], s.t)}` : "ختمت الكتاب", 44, 17, 112, 13, "bold", C.gold, "right");
    g.text(r.b, 14, 44, 142, tight(r.b, 142, 15, "bold", 13), "bold", C.ink, "right");
    if (e) g.text(span(e), 14, 66, 142, tight(span(e), 142, 29, "heavy", 20), "heavy", C.ink, "right");
    if (done) { g.rect(112, 106, 44, 18, 9, C.ok); g.text("تمّ", 112, 108, 44, 11, "bold", "#FFFFFF", "center"); } else if (e) g.text(pagesW(e[2] - e[1] + 1), 14, 106, 142, 12, "normal", C.soft, "right");
    bar(g, 14, 132, 142, 7, r.p, C.track, C.gold);
    g.text(`${r.p}% من الكتاب`, 14, 144, 142, 11, "normal", C.soft, "right");
  },
  today(g, s, C) {
    ring(g, 299, 64, 38, 9, s.pct, C.track, s.pct >= 100 && s.total ? C.ok : C.gold);
    g.text(`${s.pct}%`, 259, 49, 80, 23, "heavy", C.ink, "center");
    g.text(s.total ? `${s.done} من ${s.total}` : "لا عادات", 249, 114, 100, 12, "semi", C.ink, "center");
    streakLine(g, s, C, 299, 133, 12);
    wirdCard(g, s, C, 16, 16, 218, 60);
    const l = s.list.length ? s.list.slice().sort((a, b) => (a.v !== "0") - (b.v !== "0")).slice(0, 4) : [];
    const n = 4, w = 42, sp = (218 - n * w) / (n - 1);
    l.forEach((h, k) => {
      const x = 16 + 218 - w - k * (w + sp), on = h.v === "1";
      habitIcon(g, C, h, x, 88, w);
      if (on) { g.rect(x + 25, 82, 20, 20, 10, C.edge); g.rect(x + 26.5, 83.5, 17, 17, 8.5, C.ok); check(g, x + 26.5, 83.5, 17, "#FFFFFF", 2); }
      else if (h.c && h.c[1] > 1 && h.c[0]) { g.rect(x + 6, 117, 30, 13, 6.5, "#0A2020"); g.text(`${h.c[0]}/${h.c[1]}`, x + 6, 117.5, 30, 9, "bold", "#FFFFFF", "center"); }
      g.text(h.n, x - 8, 135, w + 16, tight(h.n, w + 16, 9.5, "semi", 8.5), "semi", on ? C.soft : C.ink, "center");
    });
    if (!l.length) g.text("أضف عادة صغيرة من المتابعة", 16, 104, 218, 13, "normal", C.soft, "center");
  },
  week(g, s, C) { table(g, s, C, 14, 4); },
  full(g, s, C) {
    mark(g, C, 14, 13, 28);
    g.text(s.date || "الأنِيس", 150, 14, 198, 15, "heavy", C.ink, "right");
    g.text(s.stale ? "افتح الأنِيس لتحديث متابعتك" : s.week ? `معدل الأسبوع ${s.week}%` : "أسبوع جديد", 150, 33, 198, 11, "normal", C.soft, "right");
    streakLine(g, s, C, 0, 20, 13, 56);
    wirdCard(g, s, C, 16, 58, 238, 76, true);
    ring(g, 307, 96, 33, 8, s.pct, C.track, s.pct >= 100 && s.total ? C.ok : C.gold);
    g.text(`${s.pct}%`, 267, 83, 80, 20, "heavy", C.ink, "center");
    const goal = s.goals[0], rows = goal ? 6 : 7;
    table(g, s, C, 148, rows);
    if (goal) { g.rect(16, 351, 332, 1, 0, C.cell); g.text(goal.n, 130, 357, 218, 12, "semi", C.ink, "right"); bar(g, 54, 362, 68, 6, goal.p, C.track, C.gold); g.text(`${goal.p}%`, 14, 357, 36, 11, "bold", C.gold, "left"); }
  },
};
function streakLine(g, s, C, cx, y, size = 12, left = 0) {
  const t = s.streak ? `${daysW(s.streak)}` : "ابدأ سلسلتك", w = g.width(t, size, "semi"), all = w + size * 1.45;
  if (left) cx = left + all / 2;
  g.text(t, cx - all / 2, y, w + 2, size, "semi", C.soft, "right");
  flame(g, cx - all / 2 + w + size * 0.3, y - size * 0.02, size * 1.15, s.streak ? "#F2A33A" : C.soft);
}
function wirdCard(g, s, C, x, y, w, h, big = false) {
  const r = s.room, in_ = 12;
  g.rect(x, y, w, h, 14, C.card);
  if (!r) return g.text("لا قراءة بعد، اختر كتاباً من الأنِيس", x + in_, y + h / 2 - 8, w - in_ * 2, 13, "normal", C.soft, "right");
  const e = r.e || r.next, done = r.e?.[3], lw = big ? 84 : 78, tx = x + in_ + lw, tw = w - in_ * 2 - lw, top = y + (big ? 10 : 11);
  g.text(r.e ? (done ? "تمّ ورد اليوم" : "ورد اليوم") : e ? `ورد ${dayName(e[0], s.t)}` : "ختمت الكتاب", tx, top, tw, 11, "bold", done ? C.ok : C.gold, "right");
  g.text(r.b, tx, top + 15, tw, tight(r.b, tw, 15, "bold", 12.5), "bold", C.ink, "right");
  if (e) { g.text(span(e), x + in_, top, lw, tight(span(e), lw - 4, big ? 19 : 18, "heavy", 12), "heavy", C.ink, "left"); g.text(pagesW(e[2] - e[1] + 1), x + in_, top + 23, lw, 10.5, "normal", C.soft, "left"); }
  if (big) { bar(g, x + in_ + 36, y + h - 17, w - in_ * 2 - 36, 6, r.p, C.track, C.gold); g.text(`${r.p}%`, x + in_, y + h - 21, 32, 11, "bold", C.gold, "left"); }
}
function table(g, s, C, y, rows) {
  const cw = 24, cs = 4, X = (k) => 16 + (6 - k) * 0 + k * (cw + cs), nameX = 16 + 7 * (cw + cs) + 6;
  g.text(rows > 4 ? "جدول المتابعة" : "آخر سبعة أيام", nameX, y, 348 - nameX, 12, "bold", C.gold, "right");
  // اليوم في أقصى اليسار: الأيام من اليمين إلى اليسار
  s.labels.forEach((l, k) => g.text(l, X(6 - k) - 5, y + 2, cw + 10, 8.5, k === 6 ? "bold" : "normal", k === 6 ? C.gold : C.soft, "center"));
  const list = [...(s.rooms.length ? [{ n: "ورد القراءة", i: "books", days: s.read7, today: s.readDue }] : []), ...s.habits.filter((h) => !h.weekly), ...s.habits.filter((h) => h.weekly)].slice(0, rows);
  const pitch = rows > 4 ? 28 : 31, y0 = y + (rows > 4 ? 19 : 18);
  list.forEach((h, i) => {
    const yy = y0 + i * pitch, ih = pitch - 5;
    habitIcon(g, C, h, 348 - ih, yy, ih);
    g.text(h.n, nameX, yy + ih / 2 - 8, 348 - ih - 7 - nameX, 12, "semi", C.ink, "right");
    h.days.forEach((d, k) => {
      const x = X(6 - k), ch = 18, cy = yy + (ih - ch) / 2;
      if (d.v === "1") { g.rect(x, cy, cw, ch, 6, C.ok); check(g, x + 4, cy + 1, 16, "#FFFFFF", 2); }
      else if (d.v === "5") { g.rect(x, cy, cw, ch, 6, C.cell); g.rect(x, cy + ch / 2, cw, ch / 2, 4, C.ok); }
      else if (d.due) g.rect(x, cy, cw, ch, 6, C.cell);
      else g.rect(x + cw / 2 - 2, cy + ch / 2 - 2, 4, 4, 2, C.cell);
      if (k === 6 && d.v !== "1") g.frame(x, cy, cw, ch, 6, C.gold, 1.2);
    });
  });
  if (!list.length) g.text("أضف عاداتك من صفحة المتابعة", 16, y + 60, 332, 14, "normal", C.soft, "center");
}
export function draw(g, kind, p, skin, now, date = "") {
  const C = SKINS[skin] || SKINS.night, s = readState(p, now), K = KINDS.find((k) => k.id === kind) || KINDS[0], [w, h] = SIZE[K.fam];
  s.date = date;
  g.bg(w, h, C.bg);
  DRAW[K.id](g, s, C);
}
// تقدير عرض النص: لا يتيح الآيفون قياسه، فنستعمل التقدير نفسه في المكانين ونختصر ما زاد
export const estWidth = (t, size, wt) => { let n = 0; for (const c of String(t)) n += /[\u064B-\u0652]/.test(c) ? 0 : /[0-9]/.test(c) ? 0.6 : /[اأإآلرزدذو1.،:]/.test(c) ? 0.35 : /\s/.test(c) ? 0.28 : /[A-Za-z%]/.test(c) ? 0.64 : 0.62; return n * size * (wt === "heavy" || wt === "bold" ? 1.06 : 1); };
export const fit = (t, w, size, wt) => { t = String(t); if (estWidth(t, size, wt) <= w) return t; while (t.length > 1 && estWidth(t + "…", size, wt) > w) t = t.slice(0, -1); return t.trim() + "…"; };

/* ---------- على الآيفون: تطبيق Scriptable ---------- */
export async function runOnPhone(ID, BASE) {
  const fm = FileManager.local(), dir = fm.cacheDirectory(), path = (n) => fm.joinPath(dir, n);
  const grab = async (url, name, how) => { // من الشبكة أولاً، ومن الذاكرة عند انقطاعها
    try { const r = new Request(url); r.timeoutInterval = 12; const v = await r[how](); if (how === "loadJSON" && r.response.statusCode !== 200) throw { gone: r.response.statusCode }; return v; } catch (e) { if (e && e.gone) return { gone: e.gone }; return null; }
  };
  const mem = path("anees-data.json");
  const doc = await grab(`https://firestore.googleapis.com/v1/projects/al-anees-854a6/databases/(default)/documents/widgets/${ID}`, "", "loadJSON");
  let p = null;
  if (doc?.fields?.d) { fm.writeString(mem, doc.fields.d.stringValue); p = JSON.parse(doc.fields.d.stringValue); }
  else if (!doc && fm.fileExists(mem)) p = JSON.parse(fm.readString(mem));
  const lock = config.widgetFamily && /^accessory/.test(config.widgetFamily) ? config.widgetFamily : "";
  const w = new ListWidget();
  w.url = BASE + "#/track";
  w.refreshAfterDate = new Date(Date.now() + 15 * 6e4);
  if (!p) {
    const t = w.addText(doc?.gone ? "أوقفت هذا الودجت. جهّز رابطاً جديداً من صفحة الودجت في الأنِيس." : "تعذّر الاتصال، ونحاول بعد قليل.");
    t.font = Font.semiboldSystemFont(lock ? 11 : 14); t.minimumScaleFactor = 0.6; t.rightAlignText();
    if (!lock) { w.backgroundColor = new Color("#0A2E2D"); t.textColor = new Color("#FBF6E9"); }
    return finish(w, lock || "small");
  }
  const norm = (x) => String(x || "").trim().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[\u064B-\u0652]/g, "").replace(/^ال/, "");
  const fam = lock || config.widgetFamily || "medium", want = String(args.widgetParameter || "").split(/\s+/).map(norm);
  const kind = KINDS.find((k) => k.fam === fam && want.includes(norm(k.param))) || KINDS.find((k) => k.fam === fam) || (fam === "extraLarge" ? KINDS[4] : KINDS[2]);
  const skin = Object.keys(SKINS).find((k) => want.includes(norm(SKINS[k].name))) || p.s || "night";
  const s = readState(p);
  if (lock) return lockScreen(w, s, lock);
  // الأيقونات تُحفظ في الجهاز بعد أول مرة
  const pics = {};
  for (const k of ["_mark", "_app", "books", ...s.habits.map((h) => h.i)]) {
    if (!k || pics[k]) continue;
    const f = path(`anees-${k}-1.png`);
    try {
      if (!fm.fileExists(f)) { const im = await new Request(`${BASE}widget/${k}.png`).loadImage(); fm.writeImage(f, im); }
      pics[k] = fm.readImage(f);
    } catch {}
  }
  const [bw, bh] = SIZE[kind.fam], [pw, ph] = phoneSize(kind.fam), k = Math.min(pw / bw, ph / bh), dx = (pw - bw * k) / 2, dy = (ph - bh * k) / 2;
  const c = new DrawContext();
  c.size = new Size(pw, ph); c.respectScreenScale = true; c.opaque = true;
  const R = (x, y, a, b) => new Rect(dx + x * k, dy + y * k, a * k, b * k), P = (x, y) => new Point(dx + x * k, dy + y * k);
  const F = { heavy: (n) => Font.heavySystemFont(n), bold: (n) => Font.boldSystemFont(n), semi: (n) => Font.semiboldSystemFont(n), normal: (n) => Font.regularSystemFont(n) };
  const g = {
    bg(_, __, [a, b]) { const n = 64, x = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = x(a), B = x(b); for (let i = 0; i < n; i++) { const m = A.map((v, j) => Math.round(v + ((B[j] - v) * i) / (n - 1)).toString(16).padStart(2, "0")).join(""); c.setFillColor(new Color("#" + m)); c.fillRect(new Rect(0, Math.floor((ph * i) / n), pw, Math.ceil(ph / n) + 1)); } },
    rect(x, y, a, b, r, col) { const q = new Path(); r = Math.min(r, a / 2, b / 2); r > 0 ? q.addRoundedRect(R(x, y, a, b), r * k, r * k) : q.addRect(R(x, y, a, b)); c.addPath(q); c.setFillColor(new Color(col)); c.fillPath(); },
    frame(x, y, a, b, r, col, lw) { const q = new Path(); q.addRoundedRect(R(x, y, a, b), r * k, r * k); c.addPath(q); c.setStrokeColor(new Color(col)); c.setLineWidth(lw * k); c.strokePath(); },
    line(pts, col, lw) { const q = new Path(); q.move(P(...pts[0])); q.addLines(pts.map((z) => P(...z))); c.addPath(q); c.setStrokeColor(new Color(col)); c.setLineWidth(lw * k); c.strokePath(); },
    curve(l, col) { const q = new Path(); q.move(P(...l[0])); for (const [a, b, d, e, x, y] of l.slice(1)) q.addCurve(P(x, y), P(a, b), P(d, e)); q.closeSubpath(); c.addPath(q); c.setFillColor(new Color(col)); c.fillPath(); },
    text(t, x, y, a, size, wt, col, al) { c.setFont(F[wt](size * k)); c.setTextColor(new Color(col)); al === "center" ? c.setTextAlignedCenter() : al === "left" ? c.setTextAlignedLeft() : c.setTextAlignedRight(); c.drawTextInRect(fit(t, a, size, wt), al === "left" ? R(x, y, a + 10, size * 1.5) : al === "center" ? R(x - 8, y, a + 16, size * 1.5) : R(x - 10, y, a + 10, size * 1.5)); },
    icon(n, x, y, z) { if (!pics[n]) return false; c.drawImageInRect(pics[n], R(x, y, z, z)); return true; },
    width: estWidth,
  };
  let date = "";
  try { date = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(new Date()); } catch {}
  draw(g, kind.id, p, skin, new Date(), date);
  w.backgroundImage = c.getImage();
  return finish(w, kind.fam);

  function lockScreen(w, s, fam) {
    const white = new Color("#FFFFFF"), dim = new Color("#FFFFFF", 0.3);
    if (fam === "accessoryInline") { const e = s.room?.e; w.addText(e && !e[3] ? `الورد ${span(e)}، اليوم ${s.pct}%` : `إنجاز اليوم ${s.pct}%`); return finish(w, fam); }
    const c = new DrawContext(), round = fam === "accessoryCircular", W = round ? 76 : 172, H = 76;
    c.size = new Size(W, H); c.respectScreenScale = true; c.opaque = false;
    const line = (pts, col, lw) => { const q = new Path(); q.move(new Point(...pts[0])); q.addLines(pts.map((z) => new Point(...z))); c.addPath(q); c.setStrokeColor(col); c.setLineWidth(lw); c.strokePath(); };
    const text = (t, x, y, a, size, f, al) => { c.setFont(f(size)); c.setTextColor(white); al === "center" ? c.setTextAlignedCenter() : c.setTextAlignedRight(); c.drawTextInRect(t, new Rect(x, y, a, size * 1.5)); };
    if (round) { w.addAccessoryWidgetBackground = true; line(arc(38, 38, 31, 0, 360), dim, 7); if (s.pct) line(arc(38, 38, 31, -90, -90 - s.pct * 3.6), white, 7); text(`${s.pct}%`, 8, 27, 60, 18, (n) => Font.boldSystemFont(n), "center"); }
    else {
      const e = s.room?.e || s.room?.next, B = (n) => Font.boldSystemFont(n), M = (n) => Font.mediumSystemFont(n);
      text(e ? `${s.room.e ? "ورد اليوم" : "الورد القادم"} ${span(e)}` : "الأنِيس", 0, 4, W, 15, B);
      text(s.room ? fit(s.room.b, W, 12, "semi") : `سلسلتك ${daysW(s.streak)}`, 0, 25, W, 12, M);
      line([[0, 52], [W, 52]], dim, 6); if (s.pct) line([[W - (W * s.pct) / 100, 52], [W, 52]], white, 6);
      text(`${s.done} من ${s.total} اليوم`, 0, 58, W, 12, M);
    }
    const im = w.addImage(c.getImage()); im.centerAlignImage();
    return finish(w, fam);
  }
  function phoneSize(f) { // مقاسات الودجت بالنقاط بحسب ارتفاع الشاشة
    const h = Math.max(Device.screenSize().height, Device.screenSize().width), T = { 956: [170, 364, 382], 932: [170, 364, 382], 926: [170, 364, 382], 912: [170, 364, 382], 896: [169, 360, 379], 874: [162, 344, 366], 852: [158, 338, 354], 844: [158, 338, 354], 812: [155, 329, 345], 736: [157, 348, 357], 667: [148, 321, 324], 568: [141, 292, 311] };
    const [a, m, l] = T[h] || T[Object.keys(T).map(Number).sort((x, y) => Math.abs(x - h) - Math.abs(y - h))[0]];
    return f === "small" ? [a, a] : f === "medium" ? [m, a] : [m, l];
  }
  async function finish(w, f) {
    if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);
    else await (f === "small" ? w.presentSmall() : f === "large" || f === "extraLarge" ? w.presentLarge() : f === "accessoryCircular" ? w.presentAccessoryCircular() : w.presentMedium());
    Script.complete();
  }
}
// ANEES-WIDGET-END
