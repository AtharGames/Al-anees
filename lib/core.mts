// أدوات مشتركة بين واجهة الأنِيس البرمجية ودالة التذكير المجدولة
import { getStore } from "@netlify/blobs";
import * as webpush from "web-push";

type Store = ReturnType<typeof getStore>;
let _store: Store | null = null;
export const db = (): Store => (_store ??= getStore({ name: "anees", consistency: "strong" }));

// أسماء المستخدمين قد تكون عربية، فتُرمَّز داخل المفاتيح لضمان عمل البحث بالبادئة
export const uk = (u: string) => Buffer.from(u, "utf8").toString("hex");
export const fromUk = (h: string) => Buffer.from(h, "hex").toString("utf8");
export const roomKey = (code: string) => `rooms/${code}`;
export const memberKey = (code: string, u: string) => `members/${code}/${uk(u)}`;
export const userKey = (u: string) => `users/${uk(u)}`;
export const userRoomKey = (u: string, code: string) => `userrooms/${uk(u)}/${code}`;
export const notesKey = (code: string, u: string) => `notes/${code}/${uk(u)}`;
export const likesKey = (code: string, u: string) => `likes/${code}/${uk(u)}`;
export const pushKey = (u: string) => `push/${uk(u)}`;

export async function userRoomCodes(u: string): Promise<string[]> {
  const { blobs } = await db().list({ prefix: `userrooms/${uk(u)}/` });
  return blobs.map((b) => b.key.split("/").pop()!);
}

/** التاريخ والساعة المحليان في منطقة زمنية */
export function localParts(tz: string, d = new Date()) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d);
  }
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) % 24 };
}

/** التاريخ والدقيقة من اليوم ويوم الأسبوع محلياً (للتذكيرات بالدقيقة) */
export function localHM(tz: string, d = new Date()) {
  let parts: Intl.DateTimeFormatPart[];
  const o: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  try {
    parts = new Intl.DateTimeFormat("en-CA", { ...o, timeZone: tz }).formatToParts(d);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { ...o, timeZone: "Asia/Riyadh" }).formatToParts(d);
  }
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const date = `${g("year")}-${g("month")}-${g("day")}`;
  return { date, min: (Number(g("hour")) % 24) * 60 + Number(g("minute")), wd: new Date(date + "T12:00:00Z").getUTCDay() };
}

// ---------- الإشعارات ----------
export function vapid() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || "";
  const privateKey = process.env.VAPID_PRIVATE_KEY || "";
  if (!publicKey || !privateKey) return null;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:anees@example.com", publicKey, privateKey);
  return { publicKey };
}

/** يرسل إشعاراً لكل أجهزة المستخدم ويحذف الاشتراكات المنتهية */
export async function sendPush(username: string, payload: { title: string; body: string; url?: string; tag?: string }) {
  if (!vapid()) return { sent: 0, error: "VAPID غير مضبوط" };
  const rec: any = await db().get(pushKey(username), { type: "json" });
  if (!rec?.subs?.length) return { sent: 0 };
  let sent = 0;
  const alive: any[] = [];
  for (const sub of rec.subs) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 6 * 3600 });
      sent++;
      alive.push(sub);
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) continue; // اشتراك منتهٍ
      console.error("push error", e?.statusCode, e?.body || e?.message);
      alive.push(sub);
    }
  }
  if (alive.length !== rec.subs.length) {
    rec.subs = alive;
    await db().setJSON(pushKey(username), rec);
  }
  return { sent };
}

/** أوراد اليوم غير المنجزة لمستخدم في كل غرفه */
export async function dueToday(username: string, date: string) {
  const out: { code: string; name: string; from: number; to: number; behind: number }[] = [];
  for (const code of await userRoomCodes(username)) {
    const room: any = await db().get(roomKey(code), { type: "json" });
    const mem: any = await db().get(memberKey(code, username), { type: "json" });
    if (!room || !mem) continue;
    const done = new Set(mem.done || []);
    const entry = room.schedule.find((d: any) => d.date === date);
    const behind = room.schedule.filter((d: any) => d.date < date && !done.has(d.date)).length;
    if (entry && !done.has(date)) out.push({ code, name: room.name, from: entry.from, to: entry.to, behind });
  }
  return out;
}

export function reminderPayload(due: Awaited<ReturnType<typeof dueToday>>) {
  if (due.length === 1) {
    const d = due[0];
    return {
      title: `ورد اليوم — ${d.name}`,
      body: `من صفحة ${d.from} إلى ${d.to}${d.behind ? ` • وعليك ${d.behind} متأخر` : ""}\n«وخيرُ جليسٍ في الزمانِ كتابُ»`,
      url: `/#/room/${d.code}`,
      tag: "anees-daily",
    };
  }
  return {
    title: "الأنِيس — أوراد اليوم",
    body: `لديك ورد اليوم في ${due.length} غرف: ${due.map((d) => d.name).join("، ")}`,
    url: "/#/",
    tag: "anees-daily",
  };
}
