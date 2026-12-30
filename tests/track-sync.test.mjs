// المتابعة على جهازين: لا يمحو أحدهما ما سجّله الآخر. الخادم هنا وهمي بقاعدة backend.js نفسها (رقم النسخة)
import test from "node:test";
import assert from "node:assert/strict";
globalThis.document ||= { addEventListener() {}, createElement: () => ({}), body: { appendChild() {} } };
globalThis.matchMedia ||= () => ({ matches: true });
const S = await import("../public/schedule.js");
const { createTracker } = await import("../public/track.js");
const copy = (x) => JSON.parse(JSON.stringify(x)), wait = (ms) => new Promise((r) => setTimeout(r, ms)), t = S.todayISO();

function server(doc = null) {
  const s = { doc, writes: 0 };
  s.call = async (path, M, b) => {
    if (path !== "track") return {};
    if (M !== "PUT") return { data: s.doc && copy(s.doc) };
    if (s.doc && (b.base == null ? s.doc.rev > b.data.rev : s.doc.rev !== b.base)) throw Object.assign(new Error("نسخة أحدث"), { status: 409, data: copy(s.doc) });
    s.doc = copy(b.data); s.writes++;
    return { ok: true, rev: b.data.rev };
  };
  return s;
}
function device(s, store = new Map()) {
  const LS = { get: (k, d = null) => (store.has(k) ? JSON.parse(store.get(k)) : d), set: (k, v) => (v === null ? store.delete(k) : store.set(k, JSON.stringify(v))) };
  const none = new Proxy({}, { get: () => () => {} }), fmt = { format: () => "" }, state = { user: { username: "u", displayName: "u" }, rooms: null, demo: null };
  const tr = createTracker({ $: () => null, $$: () => [], esc: String, toast() {}, openModal() {}, confirmBox() {}, topbar: () => "", navBar: () => "", footer: () => "", I: new Proxy({}, { get: () => "" }), S, state, LS, sfx: none, hijri: () => "", fWeekday: fmt, fFull: fmt, app: {}, WEEKDAYS: [], bcall: s.call, push: {}, loadRooms: async () => {}, demoNote: () => "", demoEnd: () => "", changed() {} });
  return { tr, state, store, T: () => tr.cfg.get(), async open() { tr.homeCard(); await wait(30); tr.homeCard(); }, saved: () => wait(1400) };
}
const habit = (id) => ({ id, name: "عادة " + id, created: S.addDays(t, -3), log: {}, freq: "daily", wdays: [0, 1, 2, 3, 4, 5, 6] });

test("تسجيل عادة على الجوال لا يمحو ما كُتب على الحاسب", async () => {
  const s = server(), phone = device(s), laptop = device(s);
  await phone.open(); phone.T().habits.push(habit("h1"), habit("h2")); phone.tr.cfg.save(); await phone.saved();
  await laptop.open(); const L = laptop.T(); L.goals.push({ id: "g1", title: "هدف", created: t, steps: [], link: null }); L.days[t] = { note: "ملاحظة" }; laptop.tr.cfg.save(); laptop.tr.tickHome("h1", () => {}); await laptop.saved();
  phone.tr.tickHome("h2", () => {}); await phone.saved(); // لم يُحدَّث الجوال قبل الضغطة
  assert.equal(s.doc.goals.length, 1); assert.equal(s.doc.days[t].note, "ملاحظة");
  assert.deepEqual(s.doc.habits.map((h) => Object.keys(h.log).length), [1, 1]);
});
test("ما حُذف على جهاز لا يعود من جهاز آخر", async () => {
  const s = server(), a = device(s), b = device(s);
  await a.open(); const A = a.T(); A.habits.push(habit("h1")); A.goals.push({ id: "g1", title: "١", created: t, steps: [] }, { id: "g2", title: "٢", created: t, steps: [] }); a.tr.cfg.save(); await a.saved(); await b.open();
  const D = a.T(); D.goals = D.goals.filter((g) => g.id !== "g1"); a.tr.cfg.save(); await a.saved();
  b.tr.tickHome("h1", () => {}); await b.saved();
  assert.deepEqual(s.doc.goals.map((g) => g.id), ["g2"]); assert.equal(Object.keys(s.doc.habits[0].log).length, 1);
});
test("أول فتح بعد التحديث: النسخة الأقدم تأخذ نسخة الخادم، والمطابقة لا تكتب شيئاً", async () => {
  const doc = { v: 1, rev: 500, created: t, settings: {}, days: {}, habits: [habit("h1")], goals: [], quotes: [], fav: [], seen: {} }, s = server(doc);
  const old = device(s, new Map([["track.u", JSON.stringify({ ...doc, rev: 400, habits: [] })]])); await old.open(); await old.saved();
  assert.equal(old.T().habits.length, 1); assert.equal(s.writes, 0);
  const same = device(s, new Map([["track.u", JSON.stringify(doc)]])); await same.open(); await same.saved(); assert.equal(s.writes, 0);
});
test("نهاية الأسبوع بلا ورد ولا عادة لا تقطع السلسلة", async () => {
  const s = server(), d = device(s); await d.open(); const T = d.T(), start = S.addDays(t, -27); T.created = start;
  T.habits = []; for (let i = 0; i < 28; i++) { const x = S.addDays(start, i), wd = S.fromISO(x).getDay(); if (wd < 5) T.days[x] = { read: 1 }; } d.tr.cfg.save();
  assert.ok(d.tr.widgetData().st[1] >= 18, "أطول سلسلة " + d.tr.widgetData().st[1]);
});
test("جلستا تركيز من جهازين في يوم واحد تبقيان معاً", async () => {
  const s = server(), a = device(s), b = device(s);
  await a.open(); a.T().habits.push(habit("h1")); a.tr.cfg.save(); await a.saved(); await b.open();
  const add = (d, id) => { ((d.T().days[t] ||= {}).foc ||= []).push({ id, m: 25, n: "مذاكرة" }); d.tr.cfg.save(); };
  add(a, "f1"); await a.saved(); add(b, "f2"); await b.saved();
  assert.deepEqual(s.doc.days[t].foc.map((x) => x.id).sort(), ["f1", "f2"]);
});
