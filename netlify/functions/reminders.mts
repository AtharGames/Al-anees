// التذكيرات: تعمل كل ربع ساعة
// ١) تذكير الورد: في الساعة التي اختارها المشترك بتوقيته إن لم يُنهِ ورد اليوم
// ٢) تذكيرات المتابعة: لكل عادة في وقتها إن لم تُنجز، وتذكيرات يومية يختارها المستخدم
import type { Config } from "@netlify/functions";
import { db, uk, dueToday, localParts, localHM, reminderPayload, sendPush, vapid } from "../../lib/core.mts";
import { TQ } from "../../public/track-content.js";

const slotOf = (hm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
};
// يُرسل التذكير إذا كنا في نصف الساعة التالية لوقته ولم يُرسل اليوم (يغطي تشغيلاً فائتاً)
const inWindow = (slot: number, now: number) => slot >= 0 && now >= slot && now < slot + 30;
const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

export function trackerDue(T: any, date: string, now: number, wd: number, sent: string[]) {
  const out: { key: string; payload: any }[] = [];
  const day = T.days?.[date] || {};
  const alive = (h: any) => !h.archivedAt && h.created <= date;
  const scheduled = (h: any) => h.freq !== "weekly" && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd);
  const weekLeft = (h: any) => {
    const s = addDays(date, -wd);
    let n = 0;
    for (let i = 0; i < 7; i++) if (h.log?.[addDays(s, i)]) n++;
    return n < (h.times || 1);
  };
  const open = (T.habits || []).filter((h: any) => alive(h) && !h.log?.[date] && (scheduled(h) || (h.freq === "weekly" && weekLeft(h))));
  if (!day.rest) {
    const now_ = (T.habits || []).filter((h: any) => h.remind && !sent.includes("h:" + h.id) && inWindow(slotOf(h.remind), now) && alive(h));
    const due = now_.filter((h: any) => open.includes(h));
    now_.forEach((h: any) => sent.push("h:" + h.id));
    if (due.length) {
      const h = due[0];
      out.push({
        key: "habits",
        payload: due.length === 1
          ? { title: `${h.icon ? h.icon + " " : ""}حان وقت: ${h.name}`, body: h.mini ? `ولو بالحد الأدنى: ${h.mini}` : "«أحبُّ الأعمال إلى الله أدومُها وإن قلّ»", url: "/#/track", tag: "anees-habit-" + h.id }
          : { title: "حان وقت عاداتك", body: due.map((x: any) => x.name).join("، "), url: "/#/track", tag: "anees-habits" },
      });
    }
  }
  for (const r of T.settings?.reminders || []) {
    if (r.on === false || sent.includes("d:" + r.id) || !inWindow(slotOf(r.time), now)) continue;
    sent.push("d:" + r.id);
    if (day.rest && r.kind !== "custom") continue;
    let p: any = null;
    if (r.kind === "start") {
      const q = TQ.filter((x: any) => x.ctx.includes("start"))[Math.floor(Date.parse(date) / 864e5) % TQ.filter((x: any) => x.ctx.includes("start")).length];
      p = { title: "ابدأ يومك بنيّة", body: `${day.top ? `أولويتك: ${day.top}` : "اكتب أولوية اليوم التي لا تقبل التأجيل"}\n${q.t || q.a + " … " + q.b}`, tag: "anees-start" };
    } else if (r.kind === "left") {
      if (!open.length && (!day.top || day.topDone)) continue; // أنجز كل شيء: لا داعي للتذكير
      p = { title: open.length ? `بقي لك ${open.length === 1 ? "عادة واحدة" : open.length === 2 ? "عادتان" : open.length + " عادات"} اليوم` : "أولوية اليوم تنتظرك", body: open.length ? open.map((h: any) => h.name).join("، ") : day.top, tag: "anees-left" };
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

export default async () => {
  if (!vapid()) {
    console.log("VAPID keys missing; skipping reminders");
    return;
  }
  const { blobs } = await db().list({ prefix: "push/" });
  let sent = 0;
  for (const b of blobs) {
    const rec: any = await db().get(b.key, { type: "json" });
    if (!rec?.enabled || !rec.subs?.length) continue;
    const tz = rec.tz || "Asia/Riyadh";
    let dirty = false;
    const out: any[] = [];
    // ١) الورد
    const { date, hour } = localParts(tz);
    if (rec.readOn !== false && hour === Number(rec.hour) && rec.lastSent !== date) {
      const due = await dueToday(rec.username, date);
      rec.lastSent = date;
      dirty = true;
      if (due.length) out.push(reminderPayload(due));
    }
    // ٢) المتابعة
    const T: any = await db().get(`track/${uk(rec.username)}`, { type: "json" });
    if (T) {
      const L = localHM(tz);
      if (rec.trk?.date !== L.date) { rec.trk = { date: L.date, sent: [] }; dirty = true; }
      const before = rec.trk.sent.length;
      const list = trackerDue(T, L.date, L.min, L.wd, rec.trk.sent);
      if (rec.trk.sent.length !== before) dirty = true;
      out.push(...list.map((x) => x.payload));
    }
    // نحفظ ما أُرسل قبل الإرسال (sendPush يحدّث الاشتراكات في السجل نفسه)
    if (dirty) await db().setJSON(b.key, rec);
    for (const p of out) sent += (await sendPush(rec.username, p)).sent;
  }
  console.log(`reminders: checked ${blobs.length}, sent ${sent}`);
};

export const config: Config = {
  schedule: "*/15 * * * *",
};
