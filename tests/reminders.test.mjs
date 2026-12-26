// مرسل التذكيرات (reminders/apps-script/Code.gs) في بيئة وهمية: قاعدة بيانات في الذاكرة تعدّ القراءات، وساعة نحرّكها.
// المرجع: فحص كل مشترك في كل تشغيل بالقواعد نفسها. المرسل يجب أن يرسل الشيء نفسه في الوقت نفسه بقراءات أقل بكثير
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { alarmKey, notifyPrefs, needRooms, readDue, weekDue, trackDue, finishPayload } from "../public/notify-rules.js";
import { BANK } from "../public/content.js";
const FILE = process.env.SENDER || new URL("../reminders/apps-script/Code.gs", import.meta.url), copy = (x) => JSON.parse(JSON.stringify(x));
const at = (s) => Date.parse(s + "+03:00"), MIN = 6e4;

function world() {
  const w = { now: at("2027-01-01T00:00:00"), db: new Map(), reads: 0, calls: 0, sent: [], cache: new Map(), errors: [] };
  const enc = (v) => (v === null || v === undefined ? { nullValue: null } : typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: encF(v) } });
  const encF = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "sAt" ? { timestampValue: new Date(v).toISOString() } : enc(v)]));
  const dec = (v) => ("integerValue" in v ? Number(v.integerValue) : "nullValue" in v ? null : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : "arrayValue" in v ? (v.arrayValue.values || []).map(dec) : Object.values(v)[0]);
  const ROOT = "projects/al-anees-854a6/databases/(default)/documents/", mask = (o, f) => (f ? Object.fromEntries(Object.entries(o).filter(([k]) => f.includes(k))) : o);
  const answer = (code, j) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(j) });
  function fetch(url, o) {
    w.calls++;
    const p = decodeURIComponent(url.split("/v1/")[1]), body = o.payload && JSON.parse(o.payload);
    if (p.endsWith(":runQuery")) {
      const q = body.structuredQuery, f = q.where.fieldFilter, col = q.from[0].collectionId + "/", key = f.field.fieldPath, val = f.op === "EQUAL" ? dec(f.value) : Date.parse(f.value.timestampValue);
      const hit = [...w.db].filter(([k, v]) => k.startsWith(col) && !k.slice(col.length).includes("/") && (f.op === "EQUAL" ? v[key] === val : v[key] > val));
      w.reads += Math.max(1, hit.length);
      return answer(200, hit.length ? hit.map(([k, v]) => ({ document: { name: ROOT + k, fields: encF(mask(v, q.select?.fields.map((x) => x.fieldPath))) } })) : [{ readTime: "x" }]);
    }
    if (p.endsWith(":batchGet")) { w.reads += body.documents.length; return answer(200, body.documents.map((n) => { const d = w.db.get(n.slice(ROOT.length)); return d ? { found: { name: n, fields: encF(mask(d, body.mask?.fieldPaths)) } } : { missing: n }; }).reverse()); }
    const [k, qs] = p.slice(ROOT.length).split("?");
    if (o.method === "patch") { const patch = Object.fromEntries(Object.entries(body.fields).map(([f, v]) => [f, dec(v)])); assert.ok(qs.includes("updateMask")); w.db.set(k, { ...(w.db.get(k) || {}), ...patch }); return answer(200, {}); }
    w.reads++;
    return w.db.has(k) ? answer(200, { name: ROOT + k, fields: encF(w.db.get(k)) }) : answer(404, {});
  }
  w.format = (d, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day} ${p.hour} ${p.minute}`; };
  const cache = { get: (k) => w.cache.get(k) ?? null, put: (k, v) => { assert.ok(Buffer.byteLength(v) <= 100_000, "قيمة أكبر من حد الذاكرة المؤقتة"); w.cache.set(k, v); }, remove: (k) => w.cache.delete(k) };
  const ctx = vm.createContext({ console: { log() {}, error: (m) => w.errors.push(m) }, clock: () => w.now, UrlFetchApp: { fetch }, ScriptApp: { getOAuthToken: () => "t" }, CacheService: { getScriptCache: () => cache }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities: { formatDate: (d, tz) => w.format(d, tz) } });
  vm.runInContext("Date = class extends Date { constructor(...a) { a.length ? super(...a) : super(clock()); } static now() { return clock(); } }", ctx);
  vm.runInContext(readFileSync(FILE, "utf8"), ctx);
  ctx.record = (sub, text) => { w.sent.push(sub.endpoint + " " + text); return 201; };
  vm.runInContext("sendPush = record", ctx);
  w.run = () => { w.sent = []; vm.runInContext("run()", ctx); return w.sent.sort(); };
  // كما يحفظ backend.js: sAt يتغير مع تغيّر المواعيد فقط
  w.track = (u, T) => { const old = w.db.get("track/" + u); w.db.set("track/" + u, { ...copy(T), sAt: old?.sAt && alarmKey(old) === alarmKey(T) ? old.sAt : w.now }); };
  w.push = (u, r) => w.db.set("push/" + u, { ...copy(r), sAt: w.now });
  return w;
}
// المرجع: ما كان يفعله المرسل حين كان يقرأ وثائق كل مشترك في كل تشغيل
function reference(w, memo) {
  const out = [];
  for (const [k, rec] of w.db) {
    if (!k.startsWith("push/") || !rec.enabled || !rec.subs?.length) continue;
    const u = k.slice(5), local = (ms) => { const [date, h, m] = w.format(new Date(ms), rec.tz).split(" "); return { date, min: +h * 60 + +m, wd: new Date(date + "T12:00:00Z").getUTCDay(), ms }; }, L = local(w.now);
    const T = w.db.get("track/" + u) || null, N = notifyPrefs(T?.settings?.notify, rec), sent = memo[u]?.date === L.date ? memo[u].sent : [];
    memo[u] = { date: L.date, sent };
    const rooms = needRooms(N, L, sent) ? (w.db.get("users/" + u)?.rooms || []).map((code) => { const r = w.db.get("rooms/" + code), m = w.db.get(`rooms/${code}/members/${u}`); return { code, name: r.name, schedule: r.schedule, done: m.done, since: local(m.joinedAt).date }; }) : null;
    const l = [...(rooms ? [...readDue(N, rooms, L, sent, BANK), ...weekDue(T, N, rooms, L, sent)] : []), ...(T ? trackDue(T, N, L, sent, BANK) : [])];
    for (const p of l) for (const s of rec.subs) out.push(s.endpoint + " " + JSON.stringify(finishPayload(N, p)));
  }
  return out.sort();
}

let seed = 7;
const rnd = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >>> 8) % n, pick = (l) => l[rnd(l.length)], coin = (p) => rnd(100) < p;
const hm = () => `${String(rnd(24)).padStart(2, "0")}:${pick(["00", "05", "10", "30", "47", "55"])}`, day0 = "2027-01-01", plus = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const habit = (i) => { const parts = coin(30) ? ["الفجر", "العصر"] : null, n = rnd(3); return { id: "h" + i, name: "عادة " + i, created: plus(day0, -rnd(9)), log: {}, freq: pick(["daily", "daily", "weekly"]), times: 2, wdays: coin(70) ? [0, 1, 2, 3, 4, 5, 6] : [1, 3, 5], ...(parts ? { parts, pt: {} } : {}), ...(coin(15) ? { remind: hm() } : { reminds: Array.from({ length: n }, (_, j) => ({ t: hm(), p: parts ? j % 2 : -1 })) }) }; };
const prefs = () => ({ ...(coin(15) ? { pause: pick([-1, at("2027-01-02T04:00:00")]) } : {}), ...(coin(25) ? { days: [0, 2, 4, 6] } : {}), hide: coin(10), silent: coin(10), habits: !coin(10), read: { on: !coin(20), time: hm(), again: coin(30) ? hm() : "" }, week: { on: coin(40), day: rnd(7), time: hm() }, goals: { on: coin(40), before: 3, time: hm() }, quote: { on: coin(40), times: coin(50) ? [hm()] : [hm(), hm()] } });
const track = () => ({ v: 1, rev: 1, days: {}, habits: Array.from({ length: rnd(5) }, (_, i) => habit(i)), goals: [{ id: "g1", title: "هدف", due: plus(day0, rnd(6)) }], settings: { ...(coin(80) ? { notify: prefs() } : {}), reminders: Array.from({ length: rnd(4) }, (_, i) => ({ id: "r" + i, kind: pick(["start", "left", "review", "custom"]), time: hm(), on: !coin(15), text: "رسالة" })) } });
const device = (u, i = 0) => ({ endpoint: `https://fcm.googleapis.com/${u}/${i}`, keys: { p256dh: "x", auth: "y" } });

test("المرسل يرسل ما كان يرسله تماماً، وبقراءات أقل بكثير", () => {
  const w = world(), memo = {}, users = Array.from({ length: 60 }, (_, i) => (i % 5 ? "user" + i : "قارئ " + i));
  for (let i = 0; i < 6; i++) w.db.set("rooms/R" + i, { code: "R" + i, name: "حلقة " + i, schedule: Array.from({ length: 20 }, (_, d) => ({ date: plus(day0, d - 8), from: d * 5 + 1, to: d * 5 + 5 })).filter(() => !coin(15)) });
  const join = (u) => { const rooms = ["R" + rnd(6)]; if (coin(50)) rooms.push("R" + ((+rooms[0][1] + 1) % 6)); w.db.set("users/" + u, { username: u, rooms }); for (const c of rooms) w.db.set(`rooms/${c}/members/${u}`, { done: w.db.get("rooms/" + c).schedule.filter((x) => x.date < day0 && coin(70)).map((x) => x.date), joinedAt: at("2026-12-26T10:00:00") }); };
  const rec = (u) => ({ username: u, subs: [device(u), ...(coin(20) ? [device(u, 1)] : [])], hour: rnd(24), tz: pick(["Asia/Riyadh", "Asia/Riyadh", "Africa/Cairo", "Asia/Karachi"]), enabled: true, readOn: !coin(20) });
  for (const u of users) { join(u); if (coin(90)) w.track(u, track()); if (coin(80)) w.push(u, rec(u)); }
  let total = 0, runs = 0; w.reads = w.calls = 0;
  for (let t = 0; t < 5 * 144; t++, w.now += 10 * MIN) {
    // ما يفعله القراء بين تشغيلين
    for (const u of users) {
      const T = w.db.get("track/" + u), P = w.db.get("push/" + u), today = w.format(new Date(w.now), "Asia/Riyadh").slice(0, 10);
      if (T && coin(6)) { const n = copy(T), h = n.habits.length && pick(n.habits); if (h && coin(70)) h.log[today] = 1; else n.days[today] = { ...(n.days[today] || {}), ...pick([{ rest: true }, { top: "أهم عمل" }, { rating: 4 }]) }; w.track(u, n); }
      if (T && coin(1)) { const n = copy(T); if (coin(50)) n.settings.notify = prefs(); else n.habits.push(habit(90 + rnd(1000))); w.track(u, n); }
      if (rnd(1000) < 6) P?.enabled ? w.push(u, coin(50) ? { ...P, enabled: false } : { ...P, hour: rnd(24) }) : w.push(u, { ...(P || rec(u)), enabled: true });
      if (rnd(1000) < 8) { const c = pick(w.db.get("users/" + u).rooms), m = w.db.get(`rooms/${c}/members/${u}`); w.db.set(`rooms/${c}/members/${u}`, { ...m, done: [...m.done, today] }); }
    }
    if (rnd(200) === 0) w.cache.delete(pick([...w.cache.keys()])); // قد تُفرغ Google الذاكرة المؤقتة في أي وقت
    const want = reference(w, memo), got = w.run();
    assert.deepEqual(got, want, w.format(new Date(w.now), "Asia/Riyadh")); total += want.length; runs++;
  }
  assert.deepEqual(w.errors, []);
  const daily = Math.round(w.reads / 5), old = 2 * 48 * 144;
  if (process.env.SHOW) console.log(JSON.stringify({ total, runs, daily, calls: Math.round(w.calls / 5) }));
  assert.ok(total > 300, "رسائل قليلة لا تكفي للحكم: " + total);
  assert.ok(process.env.SENDER || daily < old / 4, `${daily} قراءة يومياً`);
});

test("مشترك عادي: قراءات يومه قليلة، ومن لا موعد له لا يُقرأ", () => {
  const w = world(), N = 100;
  w.db.set("rooms/R0", { code: "R0", name: "حلقة", schedule: Array.from({ length: 5 }, (_, d) => ({ date: plus(day0, d), from: 1, to: 5 })) });
  for (let i = 0; i < N; i++) { const u = "u" + i; w.db.set("users/" + u, { rooms: ["R0"] }); w.db.set("rooms/R0/members/" + u, { done: [], joinedAt: w.now }); w.push(u, { subs: [device(u)], hour: 20, tz: "Asia/Riyadh", enabled: true }); w.track(u, { v: 1, days: {}, goals: [], settings: { reminders: [{ id: "r", kind: "start", time: "06:00" }] }, habits: [{ ...habit(1), freq: "daily", parts: null, wdays: [0, 1, 2, 3, 4, 5, 6], remind: "", reminds: [{ t: "17:00", p: -1 }] }] }); }
  w.now = at("2027-01-01T00:05:00"); w.run(); w.reads = w.calls = 0;
  let n = 0; for (let t = 1; t <= 144; t++) { w.now += 10 * MIN; n += w.run().length; }
  if (process.env.SHOW) console.log(JSON.stringify({ perUser: w.reads / N, callsPerUser: w.calls / N, n }));
  assert.equal(n, 3 * N);
  assert.ok(process.env.SENDER || w.reads / N < 25, `${w.reads / N} قراءة للمشترك في اليوم`);
});

test("نسخة قديمة من الموقع لا تكتب sAt: يصل موعدها الجديد خلال ست ساعات", () => {
  const w = world(); w.db.set("users/a", { rooms: [] });
  w.push("a", { subs: [device("a")], tz: "Asia/Riyadh", enabled: true }); w.track("a", { v: 1, days: {}, habits: [], settings: { reminders: [] } }); w.run();
  w.now += 10 * MIN; w.db.set("track/a", { v: 1, days: {}, habits: [], settings: { reminders: [{ id: "x", kind: "custom", text: "رسالة", time: "06:30" }] } });
  let n = 0; for (let t = 0; t < 60; t++) { w.now += 10 * MIN; n += w.run().length; }
  assert.equal(n, 1);
});

test("وثيقة تالفة عند قارئ واحد لا توقف تذكيرات غيره", () => {
  const w = world(), bad = [{ habits: 5 }, { settings: { notify: { quote: { on: true, times: 7 } } } }, { settings: { reminders: "x" }, habits: [null] }];
  bad.forEach((T, i) => { w.push("bad" + i, { subs: [device("bad" + i)], tz: i ? "Asia/Riyadh" : "لا منطقة", enabled: true, trk: { date: "2027-01-01", sent: 3 } }); w.db.set("track/bad" + i, { ...T, sAt: w.now }); });
  w.push("good", { subs: [device("good")], tz: "Asia/Riyadh", enabled: true }); w.track("good", { v: 1, days: {}, habits: [], settings: { reminders: [{ id: "x", kind: "custom", text: "رسالة", time: "03:00" }] } });
  let n = 0; for (let t = 0; t < 30; t++) { w.now += 10 * MIN; n += w.run().filter((x) => x.includes("/good/")).length; }
  assert.equal(n, 1); assert.ok(w.errors.length);
  assert.ok(alarmKey({ habits: 5 }) !== alarmKey({ habits: 5 }));
});
