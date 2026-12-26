// قواعد التذكير: متى يصل كل تذكير وبأي نص. تعمل في الموقع وفي مرسل التذكيرات معاً (build.mjs ينسخها إليه)
// لذلك تبقى دوالّ خالصة بلا متصفح ولا شبكة. L لحظة الآن بتوقيت القارئ: { date, min, wd, ms }
export const NOTIFY_WINDOW = 30; // دقيقة: يُرسل خلالها بعد وقته، فيغطي تشغيلاً فائتاً
export const TOPIC_KEYS = ["book", "ilm", "himma", "waqt", "sabr", "awda"];

const nPad = (n) => String(n).padStart(2, "0");
const nMin = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || "")); return m ? +m[1] * 60 + +m[2] : -1; };
const nIn = (hm, now) => { const s = nMin(hm); return s >= 0 && now >= s && now < s + NOTIFY_WINDOW; };
const nAdd = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const nCount = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? n + " " + few : n + " " + many);

// إعدادات القارئ بعد إكمال ما نقص. rec وثيقة الإشعارات القديمة، وفيها ساعة تذكير الورد لمن ضبطها قبل هذه الصفحة
export function notifyPrefs(raw, rec) {
  const n = raw || {}, r = rec || {}, on = (o, d) => Object.assign({}, d, o || {});
  return {
    pause: n.pause || 0, // 0 تعمل، و-1 موقوفة حتى يعيدها، وغيرهما وقت العودة
    days: Array.isArray(n.days) ? n.days : [0, 1, 2, 3, 4, 5, 6],
    silent: !!n.silent, hide: !!n.hide, withQ: n.withQ !== false,
    read: on(n.read, { on: r.readOn !== false, time: nPad(r.hour === undefined || r.hour === null ? 20 : r.hour) + ":00", again: "", off: [] }),
    ease: on(n.ease, { on: true, after: 3 }),
    week: on(n.week, { on: false, day: 5, time: "20:00" }),
    habits: n.habits !== false,
    goals: on(n.goals, { on: false, before: 3, time: "09:00" }),
    quote: on(n.quote, { on: false, times: ["06:30"], topics: TOPIC_KEYS, kinds: ["v", "t", "nass"], fav: false }),
    site: on(n.site, { pop: true, due: true, sound: "tick" }),
  };
}
export const notifyPaused = (N, ms) => N.pause === -1 || N.pause > ms;
export const notifyOff = (N, L) => notifyPaused(N, L.ms) || !N.days.includes(L.wd);

/* ---------- مواعيد القارئ ---------- */
// كل موعد { k: مفتاحه في sent، t: وقته، w: يومه إن كان أسبوعياً }. يحفظها المرسل فلا يقرأ وثائق القارئ إلا حين يحين أحدها.
// كل تذكير جديد في readDue أو trackDue أو weekDue يُضاف هنا بالمفتاح نفسه، وإلا لم يصل
export function alarmsOf(T, N) {
  const l = readTimes(N).map((t) => ({ k: "r:" + t, t }));
  if (N.week.on) l.push({ k: "w", t: N.week.time, w: N.week.day });
  if (!T) return l;
  if (N.habits) for (const h of T.habits || []) if (!h.archivedAt) for (const x of habitTimes(h)) l.push({ k: "h:" + h.id + ":" + x.t + (x.p >= 0 ? ":" + x.p : ""), t: x.t });
  for (const r of (T.settings && T.settings.reminders) || []) if (r.on !== false) l.push({ k: "d:" + r.id, t: r.time });
  if (N.goals.on) l.push({ k: "g", t: N.goals.time });
  if (N.quote.on) for (const t of N.quote.times || []) l.push({ k: "q:" + t, t });
  return l;
}
// هل حان موعد لم يُرسل بعد؟ A: { pause, days, list }
export const alarmDue = (A, L, sent) => !notifyOff(A, L) && A.list.some((x) => nIn(x.t, L.min) && (x.w === undefined || x.w === L.wd) && !sent.includes(x.k));
// بصمة ما يضبطه القارئ من مواعيد: تتغير حين يغيّر موعداً، ولا تتغير حين ينجز عادة أو يكتب في يومه
export function alarmKey(T) {
  try {
    const N = notifyPrefs(T && T.settings && T.settings.notify, {});
    return JSON.stringify([N.pause, N.days, alarmsOf(T, N)]);
  } catch { return NaN; } // لا يساوي نفسه، فتُعدّ متغيرة ولا يتعطل الحفظ
}

// أوقات تذكير العادة: قائمة { t: الوقت, p: رقم الخانة أو -1 }. وما ضُبط قديماً وقت واحد في remind
export const habitTimes = (h) => (Array.isArray(h.reminds) ? h.reminds : h.remind ? [{ t: h.remind, p: -1 }] : []);

/* ---------- الفائدة ---------- */
const nHash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
export const quoteKind = (q) => (q.kind === "nass" ? "nass" : q.t ? "t" : "v");
export function quotePool(N, bank, T) {
  const hid = (T && T.hideQ) || [], fav = (T && T.fav) || [];
  const mine = ((T && T.quotes) || []).map((q) => ({ id: q.id, t: q.t, v: q.vs ? q.vs.map((x) => [x.a, x.b]) : q.v, by: q.by, mine: true }));
  const all = mine.concat(bank).filter((q) => !hid.includes(q.id) && (q.t || q.v));
  const Q = N.quote, pick = Q.fav ? all.filter((q) => fav.includes(q.id) || q.mine) : all.filter((q) => (q.mine || Q.topics.includes(q.topic)) && Q.kinds.includes(quoteKind(q)));
  return pick.slice().sort((a, b) => nHash(a.id) - nHash(b.id) || (a.id < b.id ? -1 : 1));
}
export const quoteLine = (q) => (q.t || q.v.map((x) => x[0] + " … " + x[1]).join("\n")) + (q.by ? "\n— " + q.by : "");
// تتابع ثابت لا يتكرر فيه نص حتى تنتهي المجموعة. slot رقم الموعد في اليوم، من per مواعيد
export function quoteOf(N, bank, T, date, slot, per) {
  const p = quotePool(N, bank, T);
  return p.length ? p[(Math.floor(Date.parse(date) / 864e5) * per + slot) % p.length] : null;
}
// نص قصير يُلحق بتذكير آخر
function tailQuote(N, bank, date) {
  if (!N.withQ) return "";
  const s = bank.filter((q) => q.kind !== "nass" && (q.ctx || []).includes("start") && (q.v ? q.v.length === 1 : q.t.length <= 90)).sort((a, b) => nHash(a.id) - nHash(b.id));
  return s.length ? "\n" + quoteLine(s[Math.floor(Date.parse(date) / 864e5) % s.length]) : "";
}

/* ---------- الورد ---------- */
// هل حان وقت يحتاج قراءة الغرف؟ حتى لا يقرأها المرسل كل عشر دقائق بلا حاجة
export const readTimes = (N) => (N.read.on ? [N.read.time, N.read.again].filter((t, i, l) => t && l.indexOf(t) === i) : []);
export const needRooms = (N, L, sent) => !notifyOff(N, L) && (readTimes(N).some((t) => nIn(t, L.min) && !sent.includes("r:" + t)) || (N.week.on && N.week.day === L.wd && nIn(N.week.time, L.min) && !sent.includes("w")));
// rooms: [{ code, name, schedule: [{ date, from, to }], done: [تواريخ], since: يوم الانضمام }]
export function readDue(N, rooms, L, sent, bank) {
  const out = [];
  if (notifyOff(N, L)) return out;
  const on = rooms.filter((r) => !(N.read.off || []).includes(r.code));
  for (const t of readTimes(N)) {
    if (!nIn(t, L.min) || sent.includes("r:" + t)) continue;
    sent.push("r:" + t);
    const due = on.map((r) => ({ r, e: (r.schedule || []).find((d) => d.date === L.date) })).filter((x) => x.e && !(x.r.done || []).includes(L.date));
    if (!due.length) continue;
    // كم ورداً متتالياً فاته قبل اليوم؟ من قرأ في غرفة واحدة لا يُعدّ منقطعاً
    const missed = Math.min.apply(null, due.map(({ r }) => { let n = 0; for (const d of (r.schedule || []).filter((x) => x.date < L.date && x.date >= (r.since || "")).sort((a, b) => (a.date < b.date ? 1 : -1))) { if ((r.done || []).includes(d.date)) break; n++; } return n; }));
    if (N.ease.on && missed >= N.ease.after) {
      if (t !== N.read.time || (missed - N.ease.after) % 7) continue;
      out.push({ title: "كتابك ينتظرك", body: "افتح وِرد اليوم وابدأ منه، وما فات نوزّعه على أيام خفيفة.", url: due.length === 1 ? "#/room/" + due[0].r.code : "#/", tag: "anees-daily" });
      continue;
    }
    const last = t !== N.read.time, q = last ? "" : tailQuote(N, bank, L.date);
    if (due.length === 1) out.push({ title: (last ? "بقي وِرد اليوم: " : "ورد اليوم: ") + due[0].r.name, body: "من صفحة " + due[0].e.from + " إلى " + due[0].e.to + q, url: "#/room/" + due[0].r.code, tag: "anees-daily" });
    else out.push({ title: last ? "بقي من أوراد اليوم" : "أوراد اليوم", body: "لديك ورد في " + (due.length === 2 ? "غرفتين" : nCount(due.length, "", "", "غرف", "غرفة")) + ": " + due.map((x) => x.r.name).join("، "), url: "#/", tag: "anees-daily" });
  }
  return out;
}

/* ---------- العادات والأهداف والرسائل ---------- */
export function trackDue(T, N, L, sent, bank) {
  const out = [], date = L.date, day = (T.days && T.days[date]) || {}, log = (h, d) => h.log && h.log[d];
  if (notifyOff(N, L)) return out;
  const alive = (h) => !h.archivedAt && h.created <= date;
  const scheduled = (h) => h.freq !== "weekly" && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(L.wd);
  const weekLeft = (h) => { const s = nAdd(date, -L.wd); let n = 0; for (let i = 0; i < 7; i++) if (log(h, nAdd(s, i))) n++; return n < (h.times || 1); };
  const isOpen = (h) => alive(h) && log(h, date) !== 1 && (scheduled(h) ? true : h.freq === "weekly" && !log(h, date) && weekLeft(h));
  const partDone = (h, p) => !!((h.pt && h.pt[date]) & (1 << p));
  const open = (T.habits || []).filter((h) => isOpen(h) && !log(h, date));
  if (N.habits && !day.rest) {
    const due = [];
    for (const h of T.habits || []) for (const x of habitTimes(h)) {
      const k = "h:" + h.id + ":" + x.t + (x.p >= 0 ? ":" + x.p : "");
      if (!alive(h) || sent.includes(k) || !nIn(x.t, L.min)) continue;
      sent.push(k);
      const part = x.p >= 0 && h.parts && h.parts[x.p];
      if (part ? isOpen(h) && !partDone(h, x.p) : isOpen(h) && !log(h, date)) due.push({ h, part });
    }
    const name = (x) => (x.part ? x.part + "، " + x.h.name : x.h.name);
    if (due.length === 1) { const h = due[0].h; out.push({ title: due[0].part ? due[0].part + ": " + h.name : "حان وقت: " + h.name, body: due[0].part ? "علّم خانتها حين تنجزها" : h.mini ? "ولو بالحد الأدنى: " + h.mini : "«أحبُّ الأعمال إلى الله أدومُها وإن قلّ» متفق عليه", url: "#/track", tag: "anees-habit-" + h.id }); }
    else if (due.length) out.push({ title: "حان وقت عاداتك", body: due.map(name).join("، "), url: "#/track", tag: "anees-habits" });
  }
  for (const r of (T.settings && T.settings.reminders) || []) {
    const k = "d:" + r.id;
    if (r.on === false || sent.includes(k) || !nIn(r.time, L.min)) continue;
    sent.push(k);
    if (day.rest && r.kind !== "custom") continue;
    let p = null;
    if (r.kind === "start") p = { title: "ابدأ يومك بنيّة", body: (day.top ? "أولويتك: " + day.top : "اكتب أولوية اليوم التي لا تقبل التأجيل") + tailQuote(N, bank, date), tag: "anees-start" };
    else if (r.kind === "left") {
      if (!open.length && (!day.top || day.topDone)) continue;
      p = { title: open.length ? "بقي لك " + nCount(open.length, "عادة واحدة", "عادتان", "عادات", "عادة") + " اليوم" : "أولوية اليوم تنتظرك", body: open.length ? open.map((h) => h.name).join("، ") : day.top, tag: "anees-left" };
    } else if (r.kind === "review") { if (day.rating) continue; p = { title: "كيف كان يومك؟", body: "قيّم يومك واكتب سطراً: ماذا تعلمت، وما الذي تحسّنه غداً؟", tag: "anees-review" }; }
    else if (r.kind === "custom" && r.text) p = { title: "الأنِيس", body: String(r.text).slice(0, 160), tag: "anees-custom-" + r.id };
    if (p) { p.url = "#/track"; out.push(p); }
  }
  if (N.goals.on && nIn(N.goals.time, L.min) && !sent.includes("g")) {
    sent.push("g");
    const near = (T.goals || []).filter((g) => !g.done && g.due && (g.due === date || g.due === nAdd(date, N.goals.before)));
    for (const g of near.slice(0, 3)) out.push({ title: g.due === date ? "اليوم موعد هدفك" : "بقي " + nCount(N.goals.before, "يوم واحد", "يومان", "أيام", "يوماً") + " على موعد هدفك", body: g.title, url: "#/track/goals", tag: "anees-goal-" + g.id });
  }
  if (N.quote.on) (N.quote.times || []).forEach((t, i) => {
    if (sent.includes("q:" + t) || !nIn(t, L.min)) return;
    sent.push("q:" + t);
    const q = quoteOf(N, bank, T, date, i, N.quote.times.length);
    if (q) out.push({ title: "فائدة اليوم", body: quoteLine(q), url: "#/track/quotes", tag: "anees-quote", open: true });
  });
  return out;
}

// ملخص الأسبوع: صفحاته وأيام عاداته في الأيام السبعة الأخيرة
export function weekDue(T, N, rooms, L, sent) {
  if (notifyOff(N, L) || !N.week.on || N.week.day !== L.wd || !nIn(N.week.time, L.min) || sent.includes("w")) return [];
  sent.push("w");
  const from = nAdd(L.date, -6), inW = (d) => d >= from && d <= L.date;
  let pages = 0; const days = {};
  for (const r of rooms) for (const e of r.schedule || []) if (inW(e.date) && (r.done || []).includes(e.date)) { pages += e.to - e.from + 1; days[e.date] = 1; }
  let ticks = 0;
  for (const h of (T && T.habits) || []) for (const d in h.log || {}) if (inW(d) && h.log[d]) ticks++;
  const bits = [];
  if (pages) bits.push("قرأت " + nCount(pages, "صفحة واحدة", "صفحتين", "صفحات", "صفحة") + " في " + nCount(Object.keys(days).length, "يوم واحد", "يومين", "أيام", "يوماً"));
  if (ticks) bits.push((pages ? "و" : "") + "أنجزت عاداتك " + nCount(ticks, "مرة واحدة", "مرتين", "مرات", "مرة"));
  return [{ title: "حصاد أسبوعك", body: bits.length ? bits.join("، ") + ". بارك الله في وقتك." : "أسبوع جديد يبدأ، ويكفيه وِرد واحد خفيف.", url: "#/track/streak", tag: "anees-week" }];
}

// آخر خطوة: كتم الصوت وإخفاء التفاصيل. الفائدة لا تُخفى فليس فيها ما يخص القارئ
export const finishPayload = (N, p) => {
  const o = { title: p.title, body: p.body, url: p.url, tag: p.tag };
  if (N.hide && !p.open) { o.title = "الأنِيس"; o.body = "لديك تذكير، افتح الأنِيس لتراه"; }
  if (N.silent) o.silent = true;
  return o;
};
