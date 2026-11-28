// الأنِيس — واجهة برمجية واحدة لكل العمليات
// التخزين: Netlify Blobs (متجر "anees")، المصادقة: اسم مستخدم + كلمة مرور (scrypt) + رمز جلسة
import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import {
  db, uk, fromUk, roomKey, memberKey, userKey, userRoomKey, notesKey, likesKey, pushKey,
  dueToday, localParts, reminderPayload, sendPush, vapid,
} from "../../lib/core.mts";
import { searchBooks, bookDetails, sectionTitles, readPage } from "../../lib/shamela.mts";

const SESSION_DAYS = 120;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const AI_DAILY_LIMIT = 25;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// ---------- أدوات ----------
const normUser = (u: unknown) =>
  String(u ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
const USER_RE = /^[\p{L}\p{N}_.\-]{3,30}$/u;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const int = (v: unknown) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? n : NaN;
};
const toWesternDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function verifyPassword(password: string, salt: string, hash: string) {
  const test = scryptSync(password, salt, 64);
  const known = Buffer.from(hash, "hex");
  return known.length === test.length && timingSafeEqual(known, test);
}
function newCode() {
  const bytes = randomBytes(6);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
const today = () => new Date().toISOString().slice(0, 10);

async function body(req: Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

// ---------- الجلسات ----------
async function createSession(username: string) {
  const token = randomBytes(32).toString("hex");
  await db().setJSON(`sessions/${token}`, { username, createdAt: Date.now(), expiresAt: Date.now() + SESSION_DAYS * 864e5 });
  return token;
}

async function authUser(req: Request) {
  const h = req.headers.get("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!/^[a-f0-9]{64}$/.test(token)) fail(401, "يلزم تسجيل الدخول");
  const s: any = await db().get(`sessions/${token}`, { type: "json" });
  if (!s || s.expiresAt < Date.now()) fail(401, "انتهت الجلسة، سجّل الدخول من جديد");
  const user: any = await db().get(userKey(s.username), { type: "json" });
  if (!user) fail(401, "الحساب غير موجود");
  if (user.pwChangedAt && s.createdAt < user.pwChangedAt) fail(401, "تغيّرت كلمة المرور، سجّل الدخول من جديد");
  return { user, token };
}

const publicUser = (u: any) => ({ username: u.username, displayName: u.displayName, createdAt: u.createdAt });

// ---------- مدير الموقع ----------
async function siteAdmins(): Promise<string[]> {
  return (((await db().get("config/siteAdmins", { type: "json" })) as any) || []) as string[];
}

// ---------- الغرف ----------
function cleanCode(c: unknown) {
  const code = String(c ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) fail(400, "رمز الغرفة يتكون من 6 خانات");
  return code;
}

async function loadRoom(code: string) {
  const room: any = await db().get(roomKey(code), { type: "json" });
  if (!room) fail(404, "لا توجد غرفة بهذا الرمز");
  room.admins ??= [];
  room.banned ??= [];
  return room;
}

async function loadMembers(code: string) {
  const { blobs } = await db().list({ prefix: `members/${code}/` });
  const members = await Promise.all(blobs.map((b) => db().get(b.key, { type: "json" })));
  return members.filter(Boolean) as any[];
}

const totalPages = (room: any) => room.schedule.reduce((s: number, d: any) => s + (d.to - d.from + 1), 0);

function sanitizeRoomInput(input: any) {
  const book = input.book ?? {};
  const plan = input.plan ?? {};
  const schedule = Array.isArray(input.schedule) ? input.schedule : [];
  if (schedule.length === 0) fail(400, "الجدول فارغ، أنشئ التقسيم أولاً");
  if (schedule.length > 1500) fail(400, "الجدول أطول من المسموح");
  const seen = new Set<string>();
  const cleanSchedule = schedule.map((d: any) => {
    const date = String(d?.date ?? "");
    if (!DATE_RE.test(date)) fail(400, "تاريخ غير صالح في الجدول");
    if (seen.has(date)) fail(400, "يوجد تاريخ مكرر في الجدول");
    seen.add(date);
    const from = int(d.from),
      to = int(d.to);
    if (!(from > 0 && to >= from)) fail(400, "نطاق صفحات غير صالح في الجدول");
    return { date, from, to, label: str(d.label, 240) };
  });
  const cleanPlan = JSON.parse(JSON.stringify(plan));
  if (JSON.stringify(cleanPlan).length > 160000) fail(400, "بيانات الخطة كبيرة جداً");
  const name = str(input.name, 80);
  if (!name) fail(400, "اكتب اسم الغرفة");
  const title = str(book.title, 120);
  if (!title) fail(400, "اكتب عنوان الكتاب");
  const sh = book.shamela && Number.isFinite(+book.shamela.id) && +book.shamela.id > 0
    ? {
        id: +book.shamela.id,
        url: `https://shamela.ws/book/${+book.shamela.id}`,
        pageMode: book.shamela.pageMode === "shamela" ? "shamela" : "printed",
        map: (Array.isArray(book.shamela.map) ? book.shamela.map : []).slice(0, 250).map((x: any) => [int(x?.[0]), int(x?.[1])]).filter((x: number[]) => x[0] > 0 && x[1] > 0),
      }
    : null;
  const libId = /^(sh\d{1,9}|bk[a-f0-9]{8,16})$/.test(String(book.libId || "")) ? String(book.libId) : null;
  return {
    name,
    description: str(input.description, 400),
    private: !!input.private,
    book: { title, author: str(book.author, 120), ...(libId ? { libId } : {}), ...(sh ? { shamela: sh } : {}) },
    plan: cleanPlan,
    schedule: cleanSchedule,
  };
}

function sanitizeDuties(d: any) {
  const roles = (Array.isArray(d?.roles) ? d.roles : []).map((r: any) => str(r, 40)).filter(Boolean).slice(0, 8);
  const weeks: Record<string, Record<string, string>> = {};
  const src = d?.weeks && typeof d.weeks === "object" ? d.weeks : {};
  for (const [wk, assign] of Object.entries(src).slice(-60)) {
    if (!DATE_RE.test(wk) || !assign || typeof assign !== "object") continue;
    const a: Record<string, string> = {};
    for (const r of roles) {
      const v = str((assign as any)[r], 60);
      if (v) a[r] = v;
    }
    weeks[wk] = a;
  }
  return { roles, weeks };
}

async function saveCover(code: string, dataUrl: string) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) fail(400, "صيغة صورة الغلاف غير مدعومة");
  const buf = Buffer.from(m![2], "base64");
  if (buf.length > 1_800_000) fail(400, "صورة الغلاف كبيرة جداً");
  await db().set(`covers/${code}`, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer, {
    metadata: { contentType: m![1] },
  });
  return Date.now();
}

function roomSummary(room: any, me: any, memberCount?: number) {
  const total = totalPages(room);
  const doneSet = new Set(me?.done ?? []);
  const donePages = room.schedule.filter((d: any) => doneSet.has(d.date)).reduce((s: number, d: any) => s + (d.to - d.from + 1), 0);
  return {
    code: room.code,
    name: room.name,
    book: room.book,
    coverV: room.coverV ?? null,
    owner: room.owner,
    isAdmin: me ? room.owner === me.username || (room.admins || []).includes(me.username) : false,
    days: room.schedule.length,
    startDate: room.schedule[0]?.date,
    endDate: room.schedule[room.schedule.length - 1]?.date,
    totalPages: total,
    myPercent: total ? Math.round((donePages / total) * 100) : 0,
    memberCount,
    private: !!room.private,
    libId: room.book?.libId ?? null,
    // ورد الأيام القريبة: يختار منها المتصفح يومه المحلي (لربط المتابعة بالقراءة)
    recent: Object.fromEntries(
      room.schedule
        .filter((d: any) => Math.abs(Date.parse(d.date) - Date.parse(today())) <= 2 * 864e5)
        .map((d: any) => [d.date, doneSet.has(d.date) ? 1 : 0]),
    ),
  };
}

async function removeMember(code: string, target: string) {
  await db().delete(memberKey(code, target));
  await db().delete(userRoomKey(target, code));
  await db().delete(notesKey(code, target));
  await db().delete(likesKey(code, target));
}

// ---------- الفوائد ----------
async function loadNotes(code: string) {
  const [{ blobs: nb }, { blobs: lb }] = await Promise.all([
    db().list({ prefix: `notes/${code}/` }),
    db().list({ prefix: `likes/${code}/` }),
  ]);
  const noteLists = await Promise.all(nb.map((b) => db().get(b.key, { type: "json" })));
  const likeLists = await Promise.all(lb.map(async (b) => ({ u: fromUk(b.key.split("/").pop()!), ids: ((await db().get(b.key, { type: "json" })) as any) || [] })));
  const likes: Record<string, string[]> = {};
  for (const { u, ids } of likeLists) for (const id of ids) (likes[id] ??= []).push(u);
  const notes: any[] = [];
  for (const nl of noteLists as any[]) for (const n of nl?.items || []) notes.push({ ...n, username: nl.username, displayName: nl.displayName, likes: likes[n.id] || [] });
  notes.sort((a, b) => b.createdAt - a.createdAt);
  return notes;
}

// ---------- المكتبة العامة ----------
const libKey = (id: string) => `library/${id}`;
const normTxt = (s: string) =>
  String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim().toLowerCase();
const LIB_RE = /^(sh\d{1,9}|bk[a-f0-9]{8,16})$/;

function cleanToc(toc: any) {
  return (Array.isArray(toc) ? toc : [])
    .slice(0, 1000)
    .map((c: any) => ({ title: str(c?.title, 160), page: int(c?.page), level: int(c?.level) === 2 ? 2 : 1 }))
    .filter((c: any) => c.title && c.page > 0);
}

async function libraryUpsert(entry: any, me: string) {
  if (!entry.id) {
    const ix = `libindex/${Buffer.from(normTxt(entry.title) + "|" + normTxt(entry.author)).toString("hex").slice(0, 500)}`;
    const existing = (await db().get(ix)) as string | null;
    if (existing && (await db().get(libKey(existing)))) return existing;
    entry.id = "bk" + randomBytes(5).toString("hex");
    await db().set(ix, entry.id);
  }
  const prev: any = await db().get(libKey(entry.id), { type: "json" });
  if (prev) {
    // كتب الشاملة: تُحدَّث بياناتها من المصدر
    if (String(entry.id).startsWith("sh") && entry.title) {
      const merged = {
        ...prev,
        title: entry.title,
        author: String(entry.author || prev.author || "").split(/\s(?:تعليق|تحقيق|حققه)|\(/)[0].trim().slice(0, 90),
        publisher: entry.publisher || prev.publisher,
        pages: entry.pages || prev.pages,
        startPage: entry.startPage || prev.startPage,
        endPage: entry.endPage || prev.endPage,
        toc: entry.toc?.length && (!entry.approxToc || !prev.toc?.length || entry.toc.length >= prev.toc.length) ? entry.toc : prev.toc,
        shamela: entry.shamela || prev.shamela,
        catId: entry.catId ?? prev.catId ?? null,
        authorId: entry.authorId ?? prev.authorId ?? null,
        updatedAt: Date.now(),
      };
      await db().setJSON(libKey(entry.id), merged);
    }
    return prev.id;
  }
  await db().setJSON(libKey(entry.id), { ...entry, addedBy: me, createdAt: Date.now(), updatedAt: Date.now(), coverV: entry.coverV ?? null });
  return entry.id;
}

async function copyBlob(from: string, to: string) {
  const e = await db().getWithMetadata(from, { type: "arrayBuffer" });
  if (!e) return false;
  await db().set(to, e.data as ArrayBuffer, { metadata: e.metadata as any });
  return true;
}

async function addLibNote(libId: string, username: string, displayName: string, note: any, code: string) {
  const k = `libnotes/${libId}/${uk(username)}`;
  const rec: any = (await db().get(k, { type: "json" })) || { username, items: [] };
  rec.displayName = displayName;
  rec.items = [...rec.items.filter((n: any) => n.noteId !== note.id), { noteId: note.id, text: note.text, from: note.from, to: note.to, createdAt: note.createdAt, code }].slice(-500);
  await db().setJSON(k, rec);
}
async function removeLibNote(libId: string, username: string, noteId: string) {
  const k = `libnotes/${libId}/${uk(username)}`;
  const rec: any = await db().get(k, { type: "json" });
  if (!rec) return;
  rec.items = rec.items.filter((n: any) => n.noteId !== noteId);
  await db().setJSON(k, rec);
}

async function countByLib(prefix: string) {
  const { blobs } = await db().list({ prefix });
  const counts: Record<string, number> = {};
  for (const b of blobs) {
    const id = b.key.split("/")[1];
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

function libSummary(l: any, readers = 0, notes = 0) {
  return {
    id: l.id, title: l.title, author: l.author, pages: l.pages, startPage: l.startPage, endPage: l.endPage,
    tocCount: (l.toc || []).length, coverV: l.coverV ?? null, shamelaUrl: l.shamela?.url ?? null, readers, notes, createdAt: l.createdAt,
    catId: l.catId ?? null, authorId: l.authorId ?? null, shamelaId: l.shamela?.id ?? null,
  };
}

async function usageGate(username: string, kind: string, limit: number) {
  const k = `usage-${kind}/${uk(username)}/${today()}`;
  const used = Number((await db().get(k)) ?? 0);
  if (used >= limit) fail(429, "وصلت للحد اليومي لهذه الخدمة، جرّب غداً");
  await db().set(k, String(used + 1));
}

// ---------- الذكاء: استخراج الفهرس ----------
async function aiToc(username: string, input: any) {
  if (!process.env.ANTHROPIC_BASE_URL && !process.env.ANTHROPIC_API_KEY)
    fail(503, "ميزة الذكاء غير مفعّلة على الموقع حالياً — الصق الفهرس نصاً وسيُقسَّم تلقائياً");

  const usageKey = `usage/${uk(username)}/${today()}`;
  const used = Number((await db().get(usageKey)) ?? 0);
  if (used >= AI_DAILY_LIMIT) fail(429, "وصلت للحد اليومي لاستخدام الذكاء، جرّب غداً");
  await db().set(usageKey, String(used + 1));

  const images: string[] = Array.isArray(input.images) ? input.images.slice(0, 5) : [];
  const text = str(input.text, 20000);
  if (!images.length && !text) fail(400, "ارفع صورة الفهرس أو الصق نصه");

  const content: any[] = [];
  for (const img of images) {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(img || "");
    if (!m) fail(400, "صيغة الصورة غير مدعومة");
    content.push({ type: "image", source: { type: "base64", media_type: m![1], data: m![2] } });
  }
  if (text) content.push({ type: "text", text: `نص الفهرس:\n${text}` });
  const range = input.startPage && input.endPage ? `\nنطاق القراءة من صفحة ${int(input.startPage)} إلى ${int(input.endPage)}.` : "";
  content.push({
    type: "text",
    text:
      `هذا فهرس كتاب (قد يمتد على أكثر من صورة). استخرج كل عناوين الفهرس بالترتيب مع رقم الصفحة التي يبدأ عندها كل عنوان.${range}\n` +
      `- حوّل الأرقام الهندية (٠١٢٣) إلى أرقام عادية.\n` +
      `- اكتب العنوان كما هو في الكتاب باختصار مناسب.\n` +
      `- level = 1 للأبواب والفصول الرئيسة، و 2 للمباحث والعناوين الفرعية.\n` +
      `- تجاهل أي سطر بلا رقم صفحة.\n` +
      `أعد JSON فقط بهذا الشكل بلا أي شرح: {"chapters":[{"title":"...","page":1,"level":1}]}`,
  });

  const client = new Anthropic();
  let msg: any;
  try {
    msg = await client.messages.create({ model: "claude-sonnet-5-5", max_tokens: 6000, messages: [{ role: "user", content }] });
  } catch (e: any) {
    console.error("AI error", e?.status, e?.message);
    fail(502, "تعذّر على الذكاء قراءة الفهرس الآن، حاول مرة أخرى أو الصقه نصاً");
  }
  const raw = (msg.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  const match = raw.match(/\{[\s\S]*\}/);
  let parsed: any = null;
  try {
    parsed = JSON.parse(match ? match[0] : raw);
  } catch {
    fail(502, "لم أستطع فهم الفهرس، جرّب صورة أوضح");
  }
  const chapters = (Array.isArray(parsed?.chapters) ? parsed.chapters : [])
    .map((c: any) => ({ title: str(c.title, 160), page: int(toWesternDigits(String(c.page ?? ""))), level: int(c.level) === 2 ? 2 : 1 }))
    .filter((c: any) => c.title && c.page > 0);
  if (!chapters.length) fail(422, "لم أجد عناوين بأرقام صفحات في الصورة");
  return { chapters };
}

// ---------- الموجّه ----------
async function route(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const M = req.method;
  const [a, b, c, d, e] = parts;

  // --- حسابات ---
  if (a === "auth" && b === "register" && M === "POST") {
    const inp = await body(req);
    const username = normUser(inp.username);
    const password = String(inp.password ?? "");
    const displayName = str(inp.displayName, 60);
    if (!USER_RE.test(username)) fail(400, "اسم المستخدم من 3 إلى 30 حرفاً أو رقماً بلا رموز");
    if (password.length < 6) fail(400, "كلمة المرور 6 خانات على الأقل");
    if (!displayName) fail(400, "اكتب اسمك الذي يظهر للمشاركين");
    const { salt, hash } = hashPassword(password);
    const user = { username, displayName, salt, hash, createdAt: Date.now() };
    const { modified } = await db().setJSON(userKey(username), user, { onlyIfNew: true });
    if (!modified) fail(409, "اسم المستخدم مستخدم من قبل، اختر غيره");
    const token = await createSession(username);
    return json({ token, user: publicUser(user) });
  }

  if (a === "auth" && b === "login" && M === "POST") {
    const inp = await body(req);
    const username = normUser(inp.username);
    const user: any = await db().get(userKey(username), { type: "json" });
    if (!user || !verifyPassword(String(inp.password ?? ""), user.salt, user.hash)) fail(401, "اسم المستخدم أو كلمة المرور غير صحيحة");
    const token = await createSession(username);
    return json({ token, user: publicUser(user), mustChange: !!user.mustChange });
  }

  if (a === "auth" && b === "logout" && M === "POST") {
    const { token } = await authUser(req);
    await db().delete(`sessions/${token}`);
    return json({ ok: true });
  }

  // صورة الغلاف عامة (برمز الغرفة) لتعمل داخل وسم img
  if (a === "rooms" && c === "cover" && M === "GET") {
    const code = cleanCode(b);
    const entry = await db().getWithMetadata(`covers/${code}`, { type: "arrayBuffer" });
    if (entry === null) return new Response("Not found", { status: 404 });
    return new Response(entry.data as ArrayBuffer, {
      headers: { "content-type": String((entry.metadata as any)?.contentType || "image/jpeg"), "cache-control": "public, max-age=31536000, immutable" },
    });
  }

  if (a === "library" && b && c === "cover" && M === "GET") {
    if (!LIB_RE.test(b)) return new Response("Not found", { status: 404 });
    const entry = await db().getWithMetadata(`libcovers/${b}`, { type: "arrayBuffer" });
    if (entry === null) return new Response("Not found", { status: 404 });
    return new Response(entry.data as ArrayBuffer, {
      headers: { "content-type": String((entry.metadata as any)?.contentType || "image/jpeg"), "cache-control": "public, max-age=31536000, immutable" },
    });
  }

  if (a === "push" && b === "key" && M === "GET") {
    const v = vapid();
    return json({ publicKey: v?.publicKey || null });
  }

  // التصفح متاح للضيف (المكتبة وصفحات الكتب)، وكل ما عداه يحتاج دخولاً
  const guestOk = M === "GET" && (a === "library" || (a === "shamela" && b === "book"));
  let me = "";
  let user: any = null;
  if (guestOk && !(req.headers.get("authorization") || "").startsWith("Bearer ")) {
    me = "";
  } else {
    ({ user } = await authUser(req));
    me = user.username as string;
  }
  // حد يومي للضيف حسب عنوانه، وللمسجّل حسب حسابه
  const gateId = me || `guest:${(req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "x").split(",")[0].trim()}`;

  if (a === "me" && M === "GET") {
    const { blobs } = await db().list({ prefix: `userrooms/${uk(me)}/` });
    const rooms = (
      await Promise.all(
        blobs.map(async (bl) => {
          const code = bl.key.split("/").pop()!;
          const room: any = await db().get(roomKey(code), { type: "json" });
          if (!room) return null;
          const mine = await db().get(memberKey(code, me), { type: "json" });
          if (!mine) return null;
          const { blobs: mem } = await db().list({ prefix: `members/${code}/` });
          return roomSummary(room, mine, mem.length);
        }),
      )
    ).filter(Boolean);
    return json({ user: publicUser(user), rooms, mustChange: !!user.mustChange, isSiteAdmin: (await siteAdmins()).includes(me) });
  }

  if (a === "me" && M === "PUT") {
    const inp = await body(req);
    const displayName = str(inp.displayName, 60);
    if (!displayName) fail(400, "اكتب اسمك");
    user.displayName = displayName;
    await db().setJSON(userKey(me), user);
    return json({ user: publicUser(user) });
  }

  if (a === "me" && b === "password" && M === "POST") {
    const inp = await body(req);
    const next = String(inp.newPassword ?? "");
    if (!user.mustChange && !verifyPassword(String(inp.currentPassword ?? ""), user.salt, user.hash)) fail(400, "كلمة المرور الحالية غير صحيحة");
    if (next.length < 6) fail(400, "كلمة المرور الجديدة 6 خانات على الأقل");
    Object.assign(user, hashPassword(next), { mustChange: false, pwChangedAt: Date.now() - 1 });
    await db().setJSON(userKey(me), user);
    const token = await createSession(me);
    return json({ ok: true, token });
  }

  // --- الإشعارات ---
  if (a === "push") {
    if (b === "status" && M === "GET") {
      const rec: any = await db().get(pushKey(me), { type: "json" });
      return json({ enabled: !!rec?.enabled, readOn: rec ? rec.readOn !== false : false, hour: rec?.hour ?? 20, devices: rec?.subs?.length || 0, available: !!vapid() });
    }
    if (b === "subscribe" && M === "POST") {
      const inp = await body(req);
      const sub = inp.subscription;
      if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) fail(400, "اشتراك الإشعارات غير صالح");
      const hour = Math.min(23, Math.max(0, int(inp.hour)));
      const old: any = await db().get(pushKey(me), { type: "json" });
      const rec: any = old || { username: me, subs: [] };
      // تذكير الورد مستقل عن تذكيرات المتابعة: من يفعّل الإشعارات للعادات لا يُفرض عليه تذكير الورد
      if (inp.readOn !== undefined) rec.readOn = !!inp.readOn;
      else if (!old) rec.readOn = inp.readOnIfNew === undefined ? true : !!inp.readOnIfNew;
      rec.subs = [...rec.subs.filter((s: any) => s.endpoint !== sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }].slice(-6);
      rec.hour = Number.isFinite(hour) ? hour : rec.hour ?? 20;
      rec.tz = str(inp.tz, 60) || "Asia/Riyadh";
      rec.enabled = true;
      if (localParts(rec.tz).hour >= rec.hour) rec.lastSent = localParts(rec.tz).date; // لا ترسل فوراً اليوم إن فاتت الساعة
      else delete rec.lastSent;
      await db().setJSON(pushKey(me), rec);
      return json({ ok: true });
    }
    if (b === "settings" && M === "POST") {
      const inp = await body(req);
      const rec: any = await db().get(pushKey(me), { type: "json" });
      if (!rec) fail(400, "فعّل الإشعارات أولاً");
      if (inp.hour !== undefined) {
        rec.hour = Math.min(23, Math.max(0, int(inp.hour)));
        delete rec.lastSent;
      }
      if (inp.enabled !== undefined) rec.enabled = !!inp.enabled;
      if (inp.readOn !== undefined) rec.readOn = !!inp.readOn;
      await db().setJSON(pushKey(me), rec);
      return json({ ok: true });
    }
    if (b === "unsubscribe" && M === "POST") {
      const inp = await body(req);
      const rec: any = await db().get(pushKey(me), { type: "json" });
      if (rec) {
        rec.subs = rec.subs.filter((s: any) => s.endpoint !== inp.endpoint);
        if (!rec.subs.length) rec.enabled = false;
        await db().setJSON(pushKey(me), rec);
      }
      return json({ ok: true });
    }
    if (b === "test" && M === "POST") {
      const rec: any = await db().get(pushKey(me), { type: "json" });
      const due = await dueToday(me, localParts(rec?.tz || "Asia/Riyadh").date);
      const payload = due.length ? reminderPayload(due) : { title: "الأنِيس", body: "التذكير يعمل ✓ — «وخيرُ جليسٍ في الزمانِ كتابُ»", url: "/#/", tag: "anees-test" };
      const r = await sendPush(me, payload);
      if (!r.sent) fail(400, "لم يصل الإشعار — تأكد من السماح بالإشعارات على هذا الجهاز");
      return json(r);
    }
  }

  // إنشاء غرفة
  if (a === "rooms" && !b && M === "POST") {
    const inp = await body(req);
    const clean = sanitizeRoomInput(inp);
    let code = "";
    for (let i = 0; i < 8; i++) {
      const tryCode = newCode();
      const room: any = { ...clean, code: tryCode, owner: me, admins: [], banned: [], locked: false, createdAt: Date.now(), updatedAt: Date.now(), coverV: null };
      const { modified } = await db().setJSON(roomKey(tryCode), room, { onlyIfNew: true });
      if (modified) {
        code = tryCode;
        if (inp.cover) {
          room.coverV = await saveCover(code, inp.cover);
          await db().setJSON(roomKey(code), room);
        }
        break;
      }
    }
    if (!code) fail(500, "تعذّر إنشاء رمز للغرفة، حاول مجدداً");
    await db().setJSON(memberKey(code, me), { username: me, displayName: user.displayName, joinedAt: Date.now(), done: [] });
    await db().setJSON(userRoomKey(me, code), { joinedAt: Date.now() });
    // ربط الكتاب بالمكتبة العامة
    const room: any = await db().get(roomKey(code), { type: "json" });
    let libId: string | null = room.book.libId || null;
    if (libId && !(await db().get(libKey(libId)))) libId = null;
    if (!libId && inp.addToLibrary) {
      const p = room.plan || {};
      libId = await libraryUpsert(
        {
          id: room.book.shamela ? `sh${room.book.shamela.id}` : undefined,
          title: room.book.title, author: room.book.author,
          pages: room.schedule[room.schedule.length - 1].to - room.schedule[0].from + 1,
          startPage: int(p.startPage) || room.schedule[0].from, endPage: int(p.endPage) || room.schedule[room.schedule.length - 1].to,
          toc: cleanToc(p.chapters), shamela: room.book.shamela || null,
        },
        me,
      );
    }
    if (libId) {
      room.book.libId = libId;
      const lib: any = await db().get(libKey(libId), { type: "json" });
      if (!room.coverV && lib?.coverV && (await copyBlob(`libcovers/${libId}`, `covers/${code}`))) room.coverV = Date.now();
      if (lib && !lib.coverV && room.coverV && (await copyBlob(`covers/${code}`, `libcovers/${libId}`))) {
        lib.coverV = Date.now();
        await db().setJSON(libKey(libId), lib);
      }
      await db().setJSON(roomKey(code), room);
      await db().setJSON(`libreaders/${libId}/${uk(me)}`, { at: Date.now() });
      const shelf: any = (await db().get(`shelf/${uk(me)}`, { type: "json" })) || { want: [], done: [] };
      if (shelf.want.includes(libId)) {
        shelf.want = shelf.want.filter((x: string) => x !== libId);
        await db().setJSON(`shelf/${uk(me)}`, shelf);
      }
    }
    return json({ code, libId });
  }

  // الانضمام برمز
  if (a === "rooms" && b === "join" && M === "POST") {
    const inp = await body(req);
    const code = cleanCode(inp.code);
    const room = await loadRoom(code);
    const existing = await db().get(memberKey(code, me), { type: "json" });
    if (room.private && room.owner !== me && !existing) fail(404, "لا توجد غرفة بهذا الرمز");
    if (!existing) {
      if (room.banned.includes(me)) fail(403, "لا يمكنك الانضمام إلى هذه الغرفة");
      if (room.book?.libId) await db().setJSON(`libreaders/${room.book.libId}/${uk(me)}`, { at: Date.now() });
      if (room.locked) fail(403, "أوقف المشرف الانضمام إلى هذه الغرفة حالياً");
      await db().setJSON(memberKey(code, me), { username: me, displayName: user.displayName, joinedAt: Date.now(), done: [] });
    }
    await db().setJSON(userRoomKey(me, code), { joinedAt: Date.now() });
    return json({ code: room.code, name: room.name });
  }

  // معاينة غرفة قبل الانضمام
  if (a === "rooms" && b && c === "peek" && M === "GET") {
    const code = cleanCode(b);
    const room = await loadRoom(code);
    if (room.private && room.owner !== me) fail(404, "لا توجد غرفة بهذا الرمز");
    const { blobs } = await db().list({ prefix: `members/${code}/` });
    return json({ room: { ...roomSummary(room, null, blobs.length), locked: !!room.locked } });
  }

  if (a === "rooms" && b) {
    const code = cleanCode(b);
    const room = await loadRoom(code);
    const mine: any = await db().get(memberKey(code, me), { type: "json" });
    const isSite = (await siteAdmins()).includes(me);
    if (!mine && !isSite) fail(403, "لست عضواً في هذه الغرفة — ادخلها بالرمز أولاً");
    const isMember = !!mine;
    const needMember = () => !isMember && fail(403, "انضم إلى الغرفة أولاً");
    const isOwner = room.owner === me || isSite;
    const isAdmin = isOwner || room.admins.includes(me);
    const needAdmin = () => !isAdmin && fail(403, "هذا الإجراء لمشرفي الغرفة فقط");
    const saveRoom = (r: any) => db().setJSON(roomKey(code), { ...r, updatedAt: Date.now() });

    if (!c && M === "GET") {
      const members = await loadMembers(code);
      return json({
        room,
        me: { username: me, isOwner, isAdmin, isSiteAdmin: isSite, isMember, isCreator: room.owner === me },
        members: members.map((m) => ({
          username: m.username, displayName: m.displayName, joinedAt: m.joinedAt, done: m.done ?? [], updatedAt: m.updatedAt ?? null,
          finishedAt: m.finishedAt ?? null, notesCount: m.notesCount ?? 0,
        })),
      });
    }

    if (!c && M === "PUT") {
      needAdmin();
      const inp = await body(req);
      const clean = sanitizeRoomInput(inp);
      if (!clean.book.libId && room.book?.libId) (clean.book as any).libId = room.book.libId;
      clean.private = !!room.private;
      const updated = { ...room, ...clean };
      if (inp.cover) updated.coverV = await saveCover(code, inp.cover);
      if (inp.removeCover) {
        await db().delete(`covers/${code}`);
        updated.coverV = null;
      }
      await saveRoom(updated);
      return json({ ok: true });
    }

    if (!c && M === "DELETE") {
      if (!isOwner) fail(403, "حذف الغرفة لمنشئها فقط");
      const members = await loadMembers(code);
      await Promise.all(members.map((m) => removeMember(code, m.username)));
      await db().delete(`covers/${code}`);
      await db().delete(roomKey(code));
      return json({ ok: true });
    }

    // إعدادات المشرفين: قفل الانضمام، رفع الحظر، المسؤولون الأسبوعيون
    if (c === "settings" && M === "POST") {
      needAdmin();
      const inp = await body(req);
      if (inp.locked !== undefined) room.locked = !!inp.locked;
      if (inp.unban) room.banned = room.banned.filter((u: string) => u !== normUser(inp.unban));
      if (inp.duties !== undefined) room.duties = sanitizeDuties(inp.duties);
      await saveRoom(room);
      return json({ ok: true, room });
    }

    // منح صلاحية الإشراف أو سحبها (للمنشئ فقط)
    if (c === "admins" && M === "POST") {
      if (!isOwner) fail(403, "منح الصلاحيات لمنشئ الغرفة فقط");
      const inp = await body(req);
      const target = normUser(inp.username);
      if (target === room.owner) fail(400, "هذا منشئ الغرفة بالفعل");
      const tm = await db().get(memberKey(code, target), { type: "json" });
      if (!tm) fail(404, "المستخدم ليس عضواً في الغرفة");
      room.admins = inp.admin ? [...new Set([...room.admins, target])] : room.admins.filter((u: string) => u !== target);
      await saveRoom(room);
      return json({ ok: true, admins: room.admins });
    }

    // إزالة عضو أو طرده (مع منعه من العودة)
    if (c === "members" && d && !e && M === "DELETE") {
      needAdmin();
      const target = normUser(d);
      if (target === me) fail(400, "لا يمكنك إزالة نفسك");
      if (target === room.owner) fail(403, "لا يمكن إزالة منشئ الغرفة");
      if (room.admins.includes(target) && !isOwner) fail(403, "إزالة مشرف لمنشئ الغرفة فقط");
      await removeMember(code, target);
      room.admins = room.admins.filter((u: string) => u !== target);
      if (url.searchParams.get("ban") === "1") room.banned = [...new Set([...room.banned, target])];
      await saveRoom(room);
      return json({ ok: true });
    }

    // نقل ملكية الغرفة إلى عضو (للمنشئ أو مدير الموقع)
    if (c === "owner" && M === "POST") {
      if (!isOwner) fail(403, "نقل الملكية لمنشئ الغرفة أو مدير الموقع");
      const inp = await body(req);
      const target = normUser(inp.username);
      const tm = await db().get(memberKey(code, target), { type: "json" });
      if (!tm) fail(404, "المستخدم ليس عضواً في الغرفة");
      const prev = room.owner;
      room.owner = target;
      room.admins = [...new Set([...room.admins.filter((u: string) => u !== target), ...(prev && prev !== target ? [prev] : [])])];
      const prevMember = prev ? await db().get(memberKey(code, prev), { type: "json" }) : null;
      if (!prevMember) room.admins = room.admins.filter((u: string) => u !== prev);
      await saveRoom(room);
      return json({ ok: true, owner: room.owner, admins: room.admins });
    }

    if (c === "progress" && M === "POST") {
      needMember();
      const inp = await body(req);
      const dates: string[] = Array.isArray(inp.dates) ? inp.dates : [inp.date];
      const valid = new Set(room.schedule.map((x: any) => x.date));
      const done = new Set<string>(mine.done ?? []);
      for (const dt of dates) {
        if (!DATE_RE.test(String(dt)) || !valid.has(dt)) fail(400, "اليوم غير موجود في الجدول");
        if (inp.done) done.add(dt);
        else done.delete(dt);
      }
      mine.done = [...done].sort();
      mine.updatedAt = Date.now();
      mine.displayName = user.displayName;
      const all = room.schedule.every((x: any) => done.has(x.date));
      if (all && !mine.finishedAt) mine.finishedAt = Date.now();
      if (!all) delete mine.finishedAt;
      await db().setJSON(memberKey(code, me), mine);
      return json({ done: mine.done, finishedAt: mine.finishedAt ?? null });
    }

    if (c === "leave" && M === "POST") {
      needMember();
      if (room.owner === me) fail(400, "المنشئ لا يغادر غرفته — يمكنه حذفها أو نقل ملكيتها");
      await removeMember(code, me);
      if (room.admins.includes(me)) {
        room.admins = room.admins.filter((u: string) => u !== me);
        await saveRoom(room);
      }
      return json({ ok: true });
    }

    // --- فوائد الورد ---
    if (c === "notes" && !d && M === "GET") {
      return json({ notes: await loadNotes(code) });
    }
    if (c === "notes" && !d && M === "POST") {
      needMember();
      const inp = await body(req);
      const text = str(inp.text, 600);
      if (text.length < 3) fail(400, "اكتب الفائدة أولاً");
      const date = String(inp.date || "");
      if (!DATE_RE.test(date)) fail(400, "تاريخ غير صالح");
      const entry = room.schedule.find((x: any) => x.date === date);
      const rec: any = (await db().get(notesKey(code, me), { type: "json" })) || { username: me, items: [] };
      if (rec.items.length >= 400) fail(400, "وصلت للحد الأعلى من الفوائد في هذه الغرفة");
      const shared = !!inp.share && !!room.book?.libId;
      const note = { id: `${uk(me)}.${randomBytes(4).toString("hex")}`, date, from: entry?.from ?? null, to: entry?.to ?? null, text, createdAt: Date.now(), shared };
      if (shared) await addLibNote(room.book.libId, me, user.displayName, note, code);
      rec.displayName = user.displayName;
      rec.items.push(note);
      await db().setJSON(notesKey(code, me), rec);
      mine.notesCount = rec.items.length;
      await db().setJSON(memberKey(code, me), mine);
      return json({ note: { ...note, username: me, displayName: user.displayName, likes: [] } });
    }
    if (c === "notes" && d && !e && M === "DELETE") {
      const owner = fromUk(d.split(".")[0] || "");
      if (owner !== me) needAdmin();
      const rec: any = await db().get(notesKey(code, owner), { type: "json" });
      if (!rec) fail(404, "الفائدة غير موجودة");
      const gone = rec.items.find((n: any) => n.id === d);
      rec.items = rec.items.filter((n: any) => n.id !== d);
      await db().setJSON(notesKey(code, owner), rec);
      if (gone?.shared && room.book?.libId) await removeLibNote(room.book.libId, owner, d);
      const om: any = await db().get(memberKey(code, owner), { type: "json" });
      if (om) {
        om.notesCount = rec.items.length;
        await db().setJSON(memberKey(code, owner), om);
      }
      return json({ ok: true });
    }
    if (c === "notes" && d && e === "share" && M === "POST") {
      needMember();
      const owner = fromUk(d.split(".")[0] || "");
      if (owner !== me) fail(403, "تشارك فوائدك أنت فقط");
      if (!room.book?.libId) fail(400, "هذا الكتاب ليس في المكتبة العامة");
      const inp = await body(req);
      const rec: any = await db().get(notesKey(code, me), { type: "json" });
      const n = rec?.items?.find((x: any) => x.id === d);
      if (!n) fail(404, "الفائدة غير موجودة");
      n.shared = !!inp.share;
      await db().setJSON(notesKey(code, me), rec);
      if (n.shared) await addLibNote(room.book.libId, me, user.displayName, n, code);
      else await removeLibNote(room.book.libId, me, d);
      return json({ ok: true, shared: n.shared });
    }

    if (c === "notes" && d && e === "like" && M === "POST") {
      needMember();
      const inp = await body(req);
      const ids: string[] = ((await db().get(likesKey(code, me), { type: "json" })) as any) || [];
      const next = inp.like ? [...new Set([...ids, d])] : ids.filter((x) => x !== d);
      await db().setJSON(likesKey(code, me), next.slice(-2000));
      return json({ ok: true });
    }
  }

  // --- المكتبة الشاملة ---
  if (a === "shamela") {
    try {
      if (b === "search" && M === "GET") {
        const q = str(url.searchParams.get("q"), 120);
        if (q.length < 2) fail(400, "اكتب اسم الكتاب");
        await usageGate(me, "shamela", 120);
        return json({ books: await searchBooks(q) });
      }
      if (b === "book" && c && M === "GET") {
        const id = int(c);
        if (!(id > 0)) fail(400, "معرّف غير صالح");
        await usageGate(gateId, me ? "shamela" : "guestbook", me ? 120 : 40);
        const book = await bookDetails(id, { title: str(url.searchParams.get("title"), 200), author: str(url.searchParams.get("author"), 160) });
        const libId = await libraryUpsert(
          {
            id: `sh${id}`, title: book.title, author: book.author, publisher: book.publisher, pages: book.pages,
            startPage: book.startPage, endPage: book.endPage, toc: book.toc.map((t: any) => ({ title: t.title, page: t.page, level: t.level })), approxToc: !!book.approxToc,
            shamela: { id, url: book.url, pageMode: book.pageMode, map: book.map, printedMatch: book.printedMatch },
            catId: (book as any).catId ?? null, authorId: (book as any).authorId ?? null,
          },
          me,
        );
        const lib: any = await db().get(libKey(libId), { type: "json" });
        return json({ book, libId, coverV: lib?.coverV ?? null });
      }
      if (b === "page" && c && M === "GET") {
        // القارئ المدمج: /api/shamela/page/<الكتاب>?pid=<رقم صفحة الشاملة>
        const id = int(c), pid = int(url.searchParams.get("pid"));
        if (!(id > 0) || !(pid > 0)) fail(400, "طلب غير صالح");
        await usageGate(me, "reader", 1500);
        return json(await readPage(id, pid));
      }
      if (b === "sections" && M === "POST") {
        const inp = await body(req);
        const id = int(inp.id);
        const ids = (Array.isArray(inp.pageIds) ? inp.pageIds : []).map(int).filter((x: number) => x > 0).slice(0, 120);
        if (!(id > 0) || !ids.length) fail(400, "طلب غير صالح");
        await usageGate(me, "shamela", 120);
        return json({ titles: await sectionTitles(id, ids) });
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error("shamela", (e as Error).message);
      fail(502, "تعذّر الاتصال بالمكتبة الشاملة الآن، حاول بعد قليل");
    }
  }

  // --- المكتبة العامة ---
  if (a === "library") {
    const isSite = !!me && (await siteAdmins()).includes(me);
    if (!b && M === "GET") {
      const q = normTxt(url.searchParams.get("q") || "");
      const { blobs } = await db().list({ prefix: "library/" });
      const [readers, notes] = await Promise.all([countByLib("libreaders/"), countByLib("libnotes/")]);
      let list = (await Promise.all(blobs.map((x) => db().get(x.key, { type: "json" })))).filter(Boolean) as any[];
      if (q) list = list.filter((l) => normTxt(l.title + " " + l.author).includes(q));
      const out = list.map((l) => libSummary(l, readers[l.id] || 0, notes[l.id] || 0)).sort((x, y) => y.readers - x.readers || y.createdAt - x.createdAt);
      return json({ books: out.slice(0, 300), total: list.length });
    }
    if (!b && M === "POST") {
      const inp = await body(req);
      const title = str(inp.title, 160);
      if (!title) fail(400, "اكتب عنوان الكتاب");
      const startPage = Math.max(1, int(inp.startPage) || 1);
      const endPage = int(inp.endPage);
      if (!(endPage >= startPage)) fail(400, "حدّد عدد الصفحات");
      const id = await libraryUpsert({ title, author: str(inp.author, 120), pages: endPage - startPage + 1, startPage, endPage, toc: cleanToc(inp.toc), shamela: null }, me);
      if (inp.cover) {
        const lib: any = await db().get(libKey(id), { type: "json" });
        if (!lib.coverV) {
          const v = await saveCover("__tmp", inp.cover);
          await copyBlob("covers/__tmp", `libcovers/${id}`);
          await db().delete("covers/__tmp");
          lib.coverV = v;
          await db().setJSON(libKey(id), lib);
        }
      }
      return json({ id });
    }
    if (b && LIB_RE.test(b)) {
      const lib: any = await db().get(libKey(b), { type: "json" });
      if (!lib) fail(404, "الكتاب غير موجود في المكتبة");
      const canEdit = !!me && (isSite || lib.addedBy === me);
      if (!c && M === "GET") {
        const [{ blobs: rb }, { blobs: nb }] = await Promise.all([db().list({ prefix: `libreaders/${b}/` }), db().list({ prefix: `libnotes/${b}/` })]);
        const noteLists = await Promise.all(nb.map((x) => db().get(x.key, { type: "json" })));
        const notes: any[] = [];
        for (const nl of noteLists as any[]) for (const n of nl?.items || []) notes.push({ ...n, username: nl.username, displayName: nl.displayName });
        notes.sort((x, y) => y.createdAt - x.createdAt);
        const shelf: any = (me && (await db().get(`shelf/${uk(me)}`, { type: "json" }))) || { want: [], done: [] };
        const iRead = !!me && rb.some((x) => x.key.endsWith("/" + uk(me)));
        return json({ book: { ...lib, readers: rb.length }, notes: notes.slice(0, 300), canEdit, shelf: shelf.want.includes(b) ? "want" : shelf.done.includes(b) ? "done" : null, iRead });
      }
      if (!c && M === "PUT") {
        if (!canEdit) fail(403, "التعديل لمن أضاف الكتاب أو مدير الموقع");
        const inp = await body(req);
        if (inp.title !== undefined) lib.title = str(inp.title, 160) || lib.title;
        if (inp.author !== undefined) lib.author = str(inp.author, 120);
        if (inp.toc !== undefined) lib.toc = cleanToc(inp.toc);
        if (inp.startPage !== undefined && inp.endPage !== undefined && int(inp.endPage) >= int(inp.startPage) && int(inp.startPage) > 0) {
          lib.startPage = int(inp.startPage);
          lib.endPage = int(inp.endPage);
          lib.pages = lib.endPage - lib.startPage + 1;
        }
        if (inp.cover) {
          const v = await saveCover("__tmp", inp.cover);
          await copyBlob("covers/__tmp", `libcovers/${b}`);
          await db().delete("covers/__tmp");
          lib.coverV = v;
        }
        lib.updatedAt = Date.now();
        await db().setJSON(libKey(b), lib);
        return json({ ok: true });
      }
      if (!c && M === "DELETE") {
        if (!isSite) fail(403, "الحذف لمدير الموقع");
        await db().delete(libKey(b));
        await db().delete(`libcovers/${b}`);
        return json({ ok: true });
      }
      if (c === "notes" && d && M === "DELETE") {
        const owner = normUser(url.searchParams.get("u") || me);
        if (owner !== me && !isSite) fail(403, "غير مسموح");
        await removeLibNote(b, owner, d);
        return json({ ok: true });
      }
    }
  }

  // --- المتابعة والإنتاجية: مستند واحد لكل مستخدم ---
  if (a === "track") {
    const k = `track/${uk(me)}`;
    if (M === "GET") return json({ data: (await db().get(k, { type: "json" })) || null });
    if (M === "PUT") {
      const raw = await req.text();
      if (raw.length > 600_000) fail(413, "بيانات المتابعة كبيرة جداً");
      let d: any = null;
      try {
        d = JSON.parse(raw)?.data;
      } catch {}
      if (!d || typeof d !== "object" || Array.isArray(d) || d.v !== 1) fail(400, "بيانات غير صالحة");
      await usageGate(me, "track", 3000);
      const cur: any = await db().get(k, { type: "json" });
      // لا نكتب فوق نسخة أحدث وصلت من جهاز آخر
      if (cur && Number(cur.rev) > Number(d.rev)) return json({ ok: false, data: cur }, 409);
      await db().setJSON(k, d);
      return json({ ok: true, rev: d.rev });
    }
  }

  // --- رفوف كتبي ---
  if (a === "shelf") {
    const k = `shelf/${uk(me)}`;
    const shelf: any = (await db().get(k, { type: "json" })) || { want: [], done: [] };
    if (M === "GET") {
      const ids = [...new Set([...shelf.want, ...shelf.done])];
      const libs = (await Promise.all(ids.map((id) => db().get(libKey(id), { type: "json" })))).filter(Boolean).map((l: any) => libSummary(l));
      return json({ want: shelf.want, done: shelf.done, books: libs });
    }
    if (M === "POST") {
      const inp = await body(req);
      const id = String(inp.libId || "");
      if (!LIB_RE.test(id) || !(await db().get(libKey(id)))) fail(404, "الكتاب غير موجود");
      shelf.want = shelf.want.filter((x: string) => x !== id);
      shelf.done = shelf.done.filter((x: string) => x !== id);
      if (inp.shelf === "want") shelf.want.unshift(id);
      if (inp.shelf === "done") shelf.done.unshift(id);
      shelf.want = shelf.want.slice(0, 500);
      shelf.done = shelf.done.slice(0, 1000);
      await db().setJSON(k, shelf);
      return json({ ok: true, want: shelf.want, done: shelf.done });
    }
  }

  // --- مدير الموقع ---
  if (a === "admin") {
    const admins = await siteAdmins();
    if (b === "claim" && M === "POST") {
      const inp = await body(req);
      const secret = process.env.ADMIN_CODE || "";
      const given = String(inp.code ?? "").trim();
      const ok = secret.length >= 8 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
      if (!ok) fail(403, "رمز المدير غير صحيح");
      await db().setJSON("config/siteAdmins", [...new Set([...admins, me])]);
      return json({ ok: true });
    }
    if (!admins.includes(me)) fail(403, "هذه الصفحة لمدير الموقع فقط");

    if (b === "overview" && M === "GET") {
      const [{ blobs: ub }, { blobs: rb }, { blobs: mb }, { blobs: urb }, { blobs: nb }] = await Promise.all([
        db().list({ prefix: "users/" }), db().list({ prefix: "rooms/" }), db().list({ prefix: "members/" }),
        db().list({ prefix: "userrooms/" }), db().list({ prefix: "notes/" }),
      ]);
      const memberCount: Record<string, number> = {};
      for (const x of mb) { const code = x.key.split("/")[1]; memberCount[code] = (memberCount[code] || 0) + 1; }
      const roomCount: Record<string, number> = {};
      for (const x of urb) { const h = x.key.split("/")[1]; roomCount[h] = (roomCount[h] || 0) + 1; }
      const users = (await Promise.all(ub.map((x) => db().get(x.key, { type: "json" })))).filter(Boolean).map((u: any) => ({
        username: u.username, displayName: u.displayName, createdAt: u.createdAt, roomCount: roomCount[uk(u.username)] || 0, isSiteAdmin: admins.includes(u.username),
      }));
      const nameOf = (u: string) => users.find((x) => x.username === u)?.displayName || u;
      const rooms = (await Promise.all(rb.map((x) => db().get(x.key, { type: "json" })))).filter(Boolean).map((r: any) => ({
        code: r.code, name: r.name, book: r.book, owner: r.owner, ownerName: nameOf(r.owner), coverV: r.coverV ?? null, locked: !!r.locked, private: !!r.private,
        memberCount: memberCount[r.code] || 0, days: r.schedule.length, totalPages: totalPages(r),
        startDate: r.schedule[0]?.date, endDate: r.schedule[r.schedule.length - 1]?.date, createdAt: r.createdAt,
      }));
      users.sort((x, y) => y.createdAt - x.createdAt);
      rooms.sort((x, y) => y.createdAt - x.createdAt);
      return json({ users, rooms, notesFiles: nb.length, admins });
    }

    if (b === "admins" && M === "POST") {
      const inp = await body(req);
      const target = normUser(inp.username);
      const tu = await db().get(userKey(target), { type: "json" });
      if (!tu) fail(404, "لا يوجد مستخدم بهذا الاسم");
      if (!inp.admin && target === me) fail(400, "لا يمكنك سحب صلاحيتك بنفسك");
      const next = inp.admin ? [...new Set([...admins, target])] : admins.filter((u) => u !== target);
      await db().setJSON("config/siteAdmins", next);
      return json({ ok: true, admins: next });
    }

    if (b === "users" && c && M === "DELETE") {
      const target = normUser(c);
      if (target === me) fail(400, "لا يمكنك حذف حسابك من هنا");
      if (admins.includes(target)) fail(400, "اسحب صلاحية المدير منه أولاً");
      const { blobs: rb } = await db().list({ prefix: "rooms/" });
      for (const x of rb) {
        const r: any = await db().get(x.key, { type: "json" });
        if (r?.owner === target) fail(400, `يملك غرفة «${r.name}» — انقل ملكيتها أو احذفها أولاً`);
      }
      const { blobs: urb } = await db().list({ prefix: `userrooms/${uk(target)}/` });
      for (const x of urb) {
        const code = x.key.split("/").pop()!;
        await removeMember(code, target);
        const r: any = await db().get(roomKey(code), { type: "json" });
        if (r && (r.admins || []).includes(target)) {
          r.admins = r.admins.filter((u: string) => u !== target);
          await db().setJSON(roomKey(code), r);
        }
      }
      await db().delete(pushKey(target));
      await db().delete(userKey(target));
      return json({ ok: true });
    }
    fail(404, "المسار غير موجود");
  }

  if (a === "ai" && b === "toc" && M === "POST") {
    return json(await aiToc(me, await body(req)));
  }

  fail(404, "المسار غير موجود");
  return json({});
}

export default async (req: Request) => {
  try {
    return await route(req);
  } catch (e: any) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "حدث خطأ غير متوقع، حاول مرة أخرى" }, 500);
  }
};

export const config: Config = { path: "/api/*" };
