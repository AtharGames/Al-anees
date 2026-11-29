// تذكيرات الأنِيس: يعمل كل ربع ساعة في GitHub Actions
// ١) تذكير الورد في الساعة التي اختارها المشترك  ٢) تذكيرات العادات والتذكيرات اليومية
// السر الوحيد في إعدادات المستودع: FIREBASE_SERVICE_ACCOUNT
import admin from "firebase-admin";
import webpush from "web-push";
import crypto from "node:crypto";
import { TQ } from "../public/track-content.js";

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
if (!sa.project_id || !sa.private_key) {
  console.log("سر FIREBASE_SERVICE_ACCOUNT غير مضبوط بعد؛ لا تذكيرات");
  process.exit(0);
}
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
// مفاتيح VAPID مشتقة من سر حساب الخدمة نفسه (سر واحد فقط)، والعام يُنشر في config/push ليقرأه الموقع
const priv = crypto.createHash("sha256").update(sa.private_key + "|anees-vapid-v1").digest();
const ecdh = crypto.createECDH("prime256v1");
ecdh.setPrivateKey(priv);
const b64u = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const VAPID_PUBLIC = b64u(ecdh.getPublicKey());
webpush.setVapidDetails("mailto:xxooxx_2012@hotmail.com", VAPID_PUBLIC, b64u(priv));
const cfg = await db.doc("config/push").get();
if (cfg.data()?.publicKey !== VAPID_PUBLIC) await db.doc("config/push").set({ publicKey: VAPID_PUBLIC });

function localHM(tz, d = new Date()) {
  let parts;
  const o = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  try { parts = new Intl.DateTimeFormat("en-CA", { ...o, timeZone: tz }).formatToParts(d); }
  catch { parts = new Intl.DateTimeFormat("en-CA", { ...o, timeZone: "Asia/Riyadh" }).formatToParts(d); }
  const g = (t) => parts.find((p) => p.type === t)?.value ?? "";
  const date = `${g("year")}-${g("month")}-${g("day")}`;
  const hour = Number(g("hour")) % 24;
  return { date, hour, min: hour * 60 + Number(g("minute")), wd: new Date(date + "T12:00:00Z").getUTCDay() };
}
const slotOf = (hm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};
// يُرسل التذكير إذا كنا في نصف الساعة التالية لوقته ولم يُرسل اليوم (يغطي تشغيلاً فائتاً)
const inWindow = (slot, now) => slot >= 0 && now >= slot && now < slot + 30;
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

function trackerDue(T, date, now, wd, sent) {
  const out = [];
  const day = T.days?.[date] || {};
  const alive = (h) => !h.archivedAt && h.created <= date;
  const scheduled = (h) => h.freq !== "weekly" && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd);
  const weekLeft = (h) => {
    const s = addDays(date, -wd);
    let n = 0;
    for (let i = 0; i < 7; i++) if (h.log?.[addDays(s, i)]) n++;
    return n < (h.times || 1);
  };
  const open = (T.habits || []).filter((h) => alive(h) && !h.log?.[date] && (scheduled(h) || (h.freq === "weekly" && weekLeft(h))));
  if (!day.rest) {
    const now_ = (T.habits || []).filter((h) => h.remind && !sent.includes("h:" + h.id) && inWindow(slotOf(h.remind), now) && alive(h));
    const due = now_.filter((h) => open.includes(h));
    now_.forEach((h) => sent.push("h:" + h.id));
    if (due.length) {
      const h = due[0];
      out.push({
        key: "habits",
        payload: due.length === 1
          ? { title: `${h.icon ? h.icon + " " : ""}حان وقت: ${h.name}`, body: h.mini ? `ولو بالحد الأدنى: ${h.mini}` : "«أحبُّ الأعمال إلى الله أدومُها وإن قلّ»", url: "/#/track", tag: "anees-habit-" + h.id }
          : { title: "حان وقت عاداتك", body: due.map((x) => x.name).join("، "), url: "/#/track", tag: "anees-habits" },
      });
    }
  }
  for (const r of T.settings?.reminders || []) {
    if (r.on === false || sent.includes("d:" + r.id) || !inWindow(slotOf(r.time), now)) continue;
    sent.push("d:" + r.id);
    if (day.rest && r.kind !== "custom") continue;
    let p = null;
    if (r.kind === "start") {
      const q = TQ.filter((x) => x.ctx.includes("start"))[Math.floor(Date.parse(date) / 864e5) % TQ.filter((x) => x.ctx.includes("start")).length];
      p = { title: "ابدأ يومك بنيّة", body: `${day.top ? `أولويتك: ${day.top}` : "اكتب أولوية اليوم التي لا تقبل التأجيل"}\n${q.t || q.a + " … " + q.b}`, tag: "anees-start" };
    } else if (r.kind === "left") {
      if (!open.length && (!day.top || day.topDone)) continue; // أنجز كل شيء: لا داعي للتذكير
      p = { title: open.length ? `بقي لك ${open.length === 1 ? "عادة واحدة" : open.length === 2 ? "عادتان" : open.length + " عادات"} اليوم` : "أولوية اليوم تنتظرك", body: open.length ? open.map((h) => h.name).join("، ") : day.top, tag: "anees-left" };
    } else if (r.kind === "review") {
      if (day.rating) continue;
      p = { title: "كيف كان يومك؟", body: "قيّم يومك واكتب سطراً: ماذا تعلمت، وما الذي تحسّنه غداً؟", tag: "anees-review" };
    } else if (r.kind === "custom" && r.text) {
      p = { title: "الأنِيس", body: String(r.text).slice(0, 160), tag: "anees-custom-" + r.id };
    }
    if (p) out.push({ key: "d:" + r.id, payload: { ...p, url: "/#/track" } });
  }
  return out;
}


async function dueToday(username, date) {
  const u = (await db.doc(`users/${username}`).get()).data();
  const out = [];
  for (const code of u?.rooms || []) {
    const [rs, ms] = await Promise.all([db.doc(`rooms/${code}`).get(), db.doc(`rooms/${code}/members/${username}`).get()]);
    if (!rs.exists || !ms.exists) continue;
    const room = rs.data(), done = new Set(ms.data().done || []);
    const entry = room.schedule.find((d) => d.date === date);
    const behind = room.schedule.filter((d) => d.date < date && !done.has(d.date)).length;
    if (entry && !done.has(date)) out.push({ code, name: room.name, from: entry.from, to: entry.to, behind });
  }
  return out;
}
function readingPayload(due) {
  if (due.length === 1) {
    const d = due[0];
    return { title: `ورد اليوم — ${d.name}`, body: `من صفحة ${d.from} إلى ${d.to}${d.behind ? ` • وعليك ${d.behind} متأخر` : ""}\n«وخيرُ جليسٍ في الزمانِ كتابُ»`, url: `#/room/${d.code}`, tag: "anees-daily" };
  }
  return { title: "الأنِيس — أوراد اليوم", body: `لديك ورد اليوم في ${due.length} غرف: ${due.map((d) => d.name).join("، ")}`, url: "#/", tag: "anees-daily" };
}
async function send(ref, rec, payload) {
  const alive = [];
  let sent = 0;
  for (const sub of rec.subs || []) {
    try {
      await webpush.sendNotification(sub, JSON.stringify({ ...payload, url: String(payload.url || "").replace(/^\//, "") }), { TTL: 6 * 3600 });
      sent++;
      alive.push(sub);
    } catch (e) {
      if (e?.statusCode === 404 || e?.statusCode === 410) continue;
      console.error("push error", e?.statusCode);
      alive.push(sub);
    }
  }
  if (alive.length !== (rec.subs || []).length) await ref.update({ subs: alive, enabled: alive.length > 0 });
  return sent;
}

const snap = await db.collection("push").get();
let total = 0;
for (const docSnap of snap.docs) {
  const rec = docSnap.data();
  if (!rec?.enabled || !rec.subs?.length) continue;
  const username = docSnap.id;
  const L = localHM(rec.tz || "Asia/Riyadh");
  const patch = {};
  const out = [];
  if (rec.readOn !== false && L.hour === Number(rec.hour ?? 20) && rec.lastSent !== L.date) {
    patch.lastSent = L.date;
    const due = await dueToday(username, L.date);
    if (due.length) out.push(readingPayload(due));
  }
  const T = (await db.doc(`track/${username}`).get()).data();
  if (T) {
    const trk = rec.trk?.date === L.date ? { ...rec.trk, sent: [...rec.trk.sent] } : { date: L.date, sent: [] };
    const before = rec.trk?.date === L.date ? rec.trk.sent.length : -1;
    out.push(...trackerDue(T, L.date, L.min, L.wd, trk.sent).map((x) => x.payload));
    if (trk.sent.length !== before) patch.trk = trk;
  }
  if (Object.keys(patch).length) await docSnap.ref.update(patch);
  for (const p of out) total += await send(docSnap.ref, rec, p);
}
console.log(`reminders: ${snap.size} subscribers, ${total} sent`);
process.exit(0);
