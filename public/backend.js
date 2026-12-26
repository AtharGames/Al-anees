// الأنِيس — الخادم داخل المتصفح: Firebase (الحسابات وقاعدة البيانات) + ملفات تراث الثابتة
// يحاكي مسارات الواجهة البرمجية القديمة (/api/...) حتى تبقى الواجهة كما هي، والحماية في قواعد Firestore
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as fbSignOut,
  updatePassword, reauthenticateWithCredential, EmailAuthProvider, GoogleAuthProvider, signInWithPopup,
  signInWithRedirect, getRedirectResult, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, getDocs, query, where, runTransaction, writeBatch, getCountFromServer, arrayUnion, arrayRemove, limit,
  onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { resumeDates, addDays, todayISO, sinceOf } from "./schedule.js?v=35";
import { alarmKey } from "./notify-rules.js?v=35";

const firebaseConfig = {
  apiKey: "AIzaSyAwSljoWldft1xC3_mGoCR7POkQraZr7wg",
  authDomain: "al-anees-854a6.firebaseapp.com",
  projectId: "al-anees-854a6",
  storageBucket: "al-anees-854a6.firebasestorage.app",
  messagingSenderId: "152608440604",
  appId: "1:152608440604:web:d0abec7a31e371b110bad9",
};
// مفتاح VAPID العام: تنشره مهمة التذكيرات في config/push (والخاص لا يغادر GitHub)
let vapidP = null;
const vapidKey = () => (vapidP ||= getDoc(doc(fs, "config", "push")).then((s) => s.data()?.publicKey || null).catch(() => null));

const fapp = initializeApp(firebaseConfig);
const auth = getAuth(fapp);
auth.languageCode = "ar";
let fs;
try {
  fs = initializeFirestore(fapp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch {
  fs = initializeFirestore(fapp, {});
}
let authReadyResolve;
const authReady = new Promise((r) => (authReadyResolve = r));
onAuthStateChanged(auth, () => authReadyResolve());

/* ============ أدوات ============ */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message);
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normUser = (u) => String(u ?? "").trim().toLowerCase().replace(/\s+/g, "_");
const USER_RE = /^[\p{L}\p{N}_.\-]{3,30}$/u;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const int = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? n : NaN;
};
const toW = (s) => String(s ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
const uk = (u) => Array.from(new TextEncoder().encode(u), (b) => b.toString(16).padStart(2, "0")).join("");
const fromUk = (h) => {
  try {
    return new TextDecoder().decode(new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16))));
  } catch {
    return "";
  }
};
const todayUTC = () => new Date().toISOString().slice(0, 10);
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
const randHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
async function sha256hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
// البريد الداخلي للحساب: مشتق من اسم المستخدم (يدعم الأسماء العربية)
const emailOf = async (u) => `u${(await sha256hex(normUser(u))).slice(0, 40)}@anees.app`;
const normTxt = (s) =>
  String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim().toLowerCase();
const LIB_RE = /^(sh\d{1,9}|bk[a-f0-9]{8,16})$/;

// مراجع المستندات
const D = {
  user: (u) => doc(fs, "users", u),
  uid: (id) => doc(fs, "uids", id),
  room: (c) => doc(fs, "rooms", c),
  member: (c, u) => doc(fs, "rooms", c, "members", u),
  members: (c) => collection(fs, "rooms", c, "members"),
  notes: (c, u) => doc(fs, "rooms", c, "notes", u),
  notesCol: (c) => collection(fs, "rooms", c, "notes"),
  likes: (c, u) => doc(fs, "rooms", c, "likes", u),
  likesCol: (c) => collection(fs, "rooms", c, "likes"),
  lib: (id) => doc(fs, "library", id),
  libCol: () => collection(fs, "library"),
  reader: (id, u) => doc(fs, "library", id, "readers", u),
  readers: (id) => collection(fs, "library", id, "readers"),
  libNote: (id, u) => doc(fs, "library", id, "notes", u),
  libNotes: (id) => collection(fs, "library", id, "notes"),
  shelf: (u) => doc(fs, "shelf", u),
  track: (u) => doc(fs, "track", u),
  push: (u) => doc(fs, "push", u),
  widget: (id) => doc(fs, "widgets", id),
  admins: () => doc(fs, "config", "siteAdmins"),
};
const data = async (ref) => {
  const s = await getDoc(ref);
  return s.exists() ? s.data() : null;
};

/* ============ الدخول بحساب Google ============ */
// نوع الحساب: google أو email (بريد حقيقي) أو user (اسم مستخدم فقط)
export function authKind() {
  const u = auth.currentUser;
  if (!u) return null;
  const ids = u.providerData.map((p) => p.providerId);
  if (ids.includes("password")) return /@anees\.app$/.test(u.email || "") ? "user" : "email";
  return ids.includes("google.com") ? "google" : "user";
}
async function afterGoogle(cred) {
  ME = null;
  const m = await current();
  if (m) return { token: m.uid, user: publicUser(m.user) };
  // أول دخول: نقترح اسم المستخدم من البريد
  const fu = cred?.user || auth.currentUser;
  const base = normUser((fu?.email || "").split("@")[0]).replace(/[^\p{L}\p{N}_.\-]/gu, "").slice(0, 24);
  return { needProfile: true, displayName: fu?.displayName || "", email: fu?.email || "", suggest: base.length >= 3 ? base : "" };
}
// تُستدعى مباشرة من ضغطة الزر حتى لا يحجب المتصفح النافذة
export async function googleSignIn() {
  const pv = new GoogleAuthProvider();
  pv.setCustomParameters({ prompt: "select_account" });
  try {
    return await afterGoogle(await signInWithPopup(auth, pv));
  } catch (er) {
    const c = er?.code || "";
    if (c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment") {
      sessionStorage.setItem("anees.gredirect", "1");
      await signInWithRedirect(auth, pv);
      return { redirect: true };
    }
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") throw new HttpError(499, "أُلغي الدخول بحساب Google");
    if (c === "auth/unauthorized-domain") throw new HttpError(403, "الدخول بحساب Google غير مفعّل لهذا النطاق بعد");
    if (c === "auth/account-exists-with-different-credential") throw new HttpError(409, "هذا البريد مسجّل بكلمة مرور، ادخل بالبريد وكلمة المرور");
    if (c === "auth/network-request-failed") throw new HttpError(503, "تعذّر الاتصال، تحقق من الإنترنت");
    console.error(er);
    throw new HttpError(500, "تعذّر الدخول بحساب Google، حاول مرة أخرى");
  }
}
// العودة من الدخول بإعادة التوجيه (حين تُحجب النافذة المنبثقة)
export async function googleRedirectResult() {
  if (!sessionStorage.getItem("anees.gredirect")) return null;
  sessionStorage.removeItem("anees.gredirect");
  try {
    const cred = await getRedirectResult(auth);
    return cred ? await afterGoogle(cred) : null;
  } catch {
    return null;
  }
}
export async function cancelProfile() {
  ME = null;
  await fbSignOut(auth).catch(() => {});
}

/* ============ الجلسة ============ */
let ME = null; // { username, user }
async function current() {
  await authReady;
  const u = auth.currentUser;
  if (!u) return null;
  if (ME && ME.uid === u.uid) return ME;
  const map = await data(D.uid(u.uid));
  const user = map?.username ? await data(D.user(map.username)) : null;
  if (!user) return null;
  ME = { uid: u.uid, username: user.username, user };
  return ME;
}
async function needUser() {
  const m = await current();
  if (!m) fail(401, "يلزم تسجيل الدخول");
  return m;
}
const publicUser = (u) => ({ username: u.username, displayName: u.displayName, createdAt: u.createdAt });
async function siteAdmins() {
  return (await data(D.admins()))?.list || [];
}

/* ============ الصور ============ */
// يصغّر الصورة ويحوّلها إلى webp داخل المستند (لا تخزين ملفات في الخطة المجانية)
async function shrinkImage(dataUrl, max = 520) {
  if (!/^data:image\//.test(dataUrl || "")) fail(400, "صيغة صورة الغلاف غير مدعومة");
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  let q = 0.82, out = c.toDataURL("image/webp", q);
  while (out.length > 300_000 && q > 0.4) out = c.toDataURL("image/webp", (q -= 0.12));
  return out;
}

/* ============ الغرف ============ */
const cleanCode = (c) => {
  const code = String(c ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) fail(400, "رمز الغرفة يتكون من 6 خانات");
  return code;
};
async function loadRoom(code) {
  const room = await data(D.room(code)).catch((e) => (e.code === "permission-denied" ? fail(404, "لا توجد غرفة بهذا الرمز") : Promise.reject(e)));
  if (!room) fail(404, "لا توجد غرفة بهذا الرمز");
  return fillRoom(room);
}
const fillRoom = (room) => ({ ...room, admins: room.admins ?? [], banned: room.banned ?? [] });
const loadMembers = async (code) => (await getDocs(D.members(code))).docs.map((d) => d.data());
const countOf = async (col) => {
  try {
    return (await getCountFromServer(col)).data().count;
  } catch {
    return (await getDocs(col)).size;
  }
};
const totalPages = (room) => room.schedule.reduce((s, d) => s + (d.to - d.from + 1), 0);

function sanitizeRoomInput(input) {
  const book = input.book ?? {};
  const plan = input.plan ?? {};
  const schedule = Array.isArray(input.schedule) ? input.schedule : [];
  if (schedule.length === 0) fail(400, "الجدول فارغ، أنشئ التقسيم أولاً");
  if (schedule.length > 1500) fail(400, "الجدول أطول من المسموح");
  const seen = new Set();
  const cleanSchedule = schedule.map((d) => {
    const date = String(d?.date ?? "");
    if (!DATE_RE.test(date)) fail(400, "تاريخ غير صالح في الجدول");
    if (seen.has(date)) fail(400, "يوجد تاريخ مكرر في الجدول");
    seen.add(date);
    const from = int(d.from), to = int(d.to);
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
        map: (Array.isArray(book.shamela.map) ? book.shamela.map : []).slice(0, 250).map((x) => [int(x?.[0]), int(x?.[1])]).filter((x) => x[0] > 0 && x[1] > 0).map(([a, b]) => ({ a, b })),
      }
    : null;
  const libId = LIB_RE.test(String(book.libId || "")) ? String(book.libId) : null;
  return {
    name,
    description: str(input.description, 400),
    private: !!input.private,
    book: { title, author: str(book.author, 120), ...(libId ? { libId } : {}), ...(sh ? { shamela: sh } : {}) },
    plan: cleanPlan,
    schedule: cleanSchedule,
  };
}
// Firestore لا يقبل مصفوفات متداخلة: جدول الصفحات يُخزَّن كائنات ويعود أزواجاً
const unpackRoom = (r) => {
  if (r?.book?.shamela?.map) r.book.shamela.map = r.book.shamela.map.map((p) => (Array.isArray(p) ? p : [p.a, p.b]));
  if (r?.plan && typeof r.plan === "string") try { r.plan = JSON.parse(r.plan); } catch {}
  return r;
};
const packPlan = (p) => JSON.stringify(p ?? {});

function sanitizeDuties(d) {
  const roles = (Array.isArray(d?.roles) ? d.roles : []).map((r) => str(r, 40)).filter(Boolean).slice(0, 8);
  const weeks = {};
  const src = d?.weeks && typeof d.weeks === "object" ? d.weeks : {};
  for (const [wk, assign] of Object.entries(src).slice(-60)) {
    if (!DATE_RE.test(wk) || !assign || typeof assign !== "object") continue;
    const a = {};
    for (const r of roles) {
      const v = str(assign[r], 60);
      if (v) a[r] = v;
    }
    weeks[wk] = a;
  }
  return { roles, weeks };
}

// ورد اليوم والمتأخر بتوقيت جهاز القارئ، لتعرضه الرئيسية دون فتح الغرفة
function wirdOf(room, me, doneSet) {
  const n = new Date(), p = (x) => String(x).padStart(2, "0");
  const today = `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
  let since = "";
  if (me?.joinedAt) { const j = new Date(me.joinedAt); since = `${j.getFullYear()}-${p(j.getMonth() + 1)}-${p(j.getDate())}`; }
  const slim = (d) => (d ? { date: d.date, from: d.from, to: d.to, label: d.label || "" } : null);
  const i = room.schedule.findIndex((d) => d.date === today);
  const late = room.schedule.filter((d) => d.date < today && d.date >= since && !doneSet.has(d.date));
  return {
    day: today,
    entry: slim(room.schedule[i]),
    index: i + 1,
    next: slim(room.schedule.find((d) => d.date > today)),
    late: late.length,
    lateList: late.slice(0, 40).map(slim),
  };
}
// صفحات أوراد هذا الأسبوع (من الأحد) المقروءة والمستحقة، ومثلها من الأسبوع الماضي حتى اليوم نفسه
function weekOf(room, doneSet, today) {
  const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const s = add(today, -new Date(today + "T12:00:00Z").getUTCDay());
  const sum = (a, b, all) => room.schedule.filter((d) => d.date >= a && d.date <= b && (all || doneSet.has(d.date))).reduce((n, d) => n + d.to - d.from + 1, 0);
  return { s, read: sum(s, today), due: sum(s, today, true), prev: sum(add(s, -7), add(today, -7)) };
}
export function roomSummary(room, me, memberCount) {
  const total = totalPages(room);
  const doneSet = new Set(me?.done ?? []);
  const donePages = room.schedule.filter((d) => doneSet.has(d.date)).reduce((s, d) => s + (d.to - d.from + 1), 0);
  const t = Date.parse(todayUTC());
  const wird = me ? wirdOf(room, me, doneSet) : null, since = me ? sinceOf(me) : "";
  if (room.paused && wird) wird.next = null; // المؤجّل لا موعد له حتى يستأنفه صاحبه
  return {
    paused: room.paused || null,
    code: room.code, name: room.name, book: room.book, coverV: room.cover || null, owner: room.owner,
    isAdmin: me ? room.owner === me.username || (room.admins || []).includes(me.username) : false,
    days: room.schedule.length, startDate: room.paused && !(room.schedule[0]?.date < room.paused) ? room.paused : room.schedule[0]?.date, endDate: room.paused ? null : room.schedule[room.schedule.length - 1]?.date,
    lastPage: room.schedule[room.schedule.length - 1]?.to ?? null, totalPages: total, myPercent: !total ? 0 : donePages >= total ? 100 : Math.min(99, Math.round((donePages / total) * 100)), memberCount, private: !!room.private,
    libId: room.book?.libId ?? null,
    wird,
    week: wird ? weekOf(room, doneSet, wird.day) : null,
    // أوراد أسبوع مضى وثلاثة قادمة، ليصح الودجت ولو لم يُفتح الموقع
    near: wird ? room.schedule.filter((d) => Math.abs(Date.parse(d.date) - t - 7 * 864e5) <= 14 * 864e5).map((d) => [d.date, d.from, d.to, doneSet.has(d.date) ? 1 : 0]) : [],
    recent: Object.fromEntries(room.schedule.filter((d) => (d.date >= since || doneSet.has(d.date)) && Math.abs(Date.parse(d.date) - t) <= 2 * 864e5).map((d) => [d.date, doneSet.has(d.date) ? 1 : 0])),
  };
}

async function removeMember(code, target) {
  const b = writeBatch(fs);
  b.delete(D.member(code, target));
  b.delete(D.notes(code, target));
  b.delete(D.likes(code, target));
  await b.commit();
}

const benefits = (items) => items.filter((n) => !n.kind).length; // الأسئلة واللقاءات والتصويت لا تُعدّ في الفوائد
async function loadNotes(code) {
  return notesOf(...(await Promise.all([getDocs(D.notesCol(code)), getDocs(D.likesCol(code))])));
}
function notesOf(ns, ls) {
  const likes = {};
  for (const d of ls.docs) for (const id of d.data().ids || []) (likes[id] ??= []).push(d.id);
  const notes = [];
  for (const d of ns.docs) {
    const nl = d.data();
    for (const n of nl.items || []) notes.push({ ...n, username: nl.username, displayName: nl.displayName, likes: likes[n.id] || [] });
  }
  notes.sort((a, b) => b.createdAt - a.createdAt);
  return notes;
}

/* ============ الغرفة المفتوحة ============ */
// ما دام القارئ في غرفته يصلنا ما تغيّر فيها فقط، بدل قراءة أعضائها وفوائدها كلها كل 25 ثانية (كل وثيقة تُقرأ تُحسب من الحد اليومي).
// التحديث التلقائي يقرأ من هنا إذا اكتمل، وإلا قرأ من الخادم كالمعتاد
let live = null, liveSeq = 0;
export function unwatchRoom() {
  liveSeq++;
  live?.stop();
  live = null;
}
export async function watchRoom(code) {
  if (live?.code === code) return;
  unwatchRoom();
  const seq = liveSeq, m = await current(), isSite = (await siteAdmins()).includes(m?.username);
  if (!m || seq !== liveSeq) return; // غادر الغرفة قبل أن نبدأ
  const w = { code, me: m.username, isSite, got: {}, fresh: {}, off: [], stop: () => w.off.splice(0).forEach((f) => f()) };
  const drop = () => { w.stop(); if (live === w) live = null; };
  for (const [k, ref] of [["room", D.room(code)], ["members", D.members(code)], ["notes", D.notesCol(code)], ["likes", D.likesCol(code)]])
    w.off.push(onSnapshot(ref, { includeMetadataChanges: true }, (s) => { w.got[k] = s; if (!s.metadata.fromCache) w.fresh[k] = true; }, drop));
  live = w;
}
// ما وصل من الغرفة إن اكتمل من الخادم، وإلا null. من أُزيل من الغرفة يعود إلى القراءة المعتادة فتُمنع عنه
function liveRoom(code, me) {
  const w = live;
  if (w?.code !== code || w.me !== me || Object.keys(w.fresh).length < 4) return null;
  const members = w.got.members.docs.map((d) => d.data()), room = w.got.room.exists() && w.got.room.data(), mine = members.find((x) => x.username === me) || null;
  if (!room || (!mine && !w.isSite)) return unwatchRoom(), null;
  return { room: fillRoom(room), members, mine, isSite: w.isSite, notes: () => notesOf(w.got.notes, w.got.likes) };
}
// صفحة في الخلفية دقيقة كاملة لا تحتاج المتابعة، وتُستأنف مع أول تحديث بعد عودة القارئ
let hideT = 0;
document.addEventListener("visibilitychange", () => { clearTimeout(hideT); if (document.hidden) hideT = setTimeout(unwatchRoom, 60_000); });

/* ============ كتب تراث (ملفات ثابتة) ============ */
const bookCache = new Map();
// بيانات الكتاب المحسوبة مسبقاً: /books/sh<id>.json
async function staticBook(id) {
  if (bookCache.has(id)) return bookCache.get(id);
  const p = fetch(`books/sh${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then(async (b) => b || (await bookFromFull(id)));
  bookCache.set(id, p);
  p.then((b) => b || bookCache.delete(id));
  return p;
}
function toBook(b) {
  return {
    v: 9, id: b.id, url: `https://shamela.ws/book/${b.id}`, title: b.title, author: b.author, publisher: b.publisher || "",
    pages: b.pages, startPage: b.startPage, endPage: b.endPage, printedMatch: !!b.printedMatch, multiVolume: !!b.multiVolume,
    pageMode: b.pageMode, map: b.map || [], toc: (b.toc || []).map(([title, page, level, pid]) => ({ title, page, level, pid })),
    source: "turath", catId: b.catId ?? null, authorId: b.authorId ?? null,
  };
}
// الكتاب كاملاً من تراث (للقارئ، وللكتب الحديثة التي ليست في الملفات الثابتة)
const fullCache = new Map();
async function fullBook(id) {
  if (fullCache.has(id)) return fullCache.get(id);
  const url = `https://files.turath.io/books-v3/${id}.json`;
  const p = (async () => {
    let res = null;
    try {
      const cache = await caches.open("anees-books");
      res = await cache.match(url);
      if (!res) {
        const net = await fetch(url);
        if (!net.ok) throw new Error("turath " + net.status);
        await cache.put(url, net.clone()).catch(() => {});
        res = net;
      }
    } catch {
      res = await fetch(url);
    }
    if (!res.ok) fail(502, "تعذّر جلب الكتاب من تراث الآن، حاول بعد قليل");
    const j = await res.json();
    const M = j["ً"] || {}, X = j["٘"] || {};
    return {
      meta: { id: +M["ٌ"], name: M["ٍ"], printed: M["ُ"], info: M["ّ"], authorId: +M["ٔ"] || null, catId: +M["ٕ"] || null },
      volumes: X["ٙ"] || [], headings: X["ٚ"] || [], pageMap: X["ٝ"] || [], pages: j.pages || [],
    };
  })();
  fullCache.set(id, p);
  p.catch(() => fullCache.delete(id));
  return p;
}
function simplifyMap(points, maxPoints = 240) {
  for (const tol of [1, 2, 3, 5, 8]) {
    const out = [];
    let i = 0;
    while (i < points.length) {
      out.push(points[i]);
      let j = i + 1;
      while (j < points.length) {
        const a = points[i], b = points[j];
        let ok = true;
        for (let k = i + 1; k < j; k++) {
          const p = points[k];
          const pred = b[0] === a[0] ? a[1] : a[1] + ((p[0] - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
          if (Math.abs(pred - p[1]) > tol) { ok = false; break; }
        }
        if (!ok) break;
        j++;
      }
      i = j - 1 > i ? j - 1 : i + 1;
      if (i === points.length - 1) { out.push(points[i]); break; }
    }
    const uniq = [...new Map(out.map((x) => [x[0], x])).values()];
    if (uniq.length <= maxPoints) return uniq;
  }
  return points.filter((_, i) => i % Math.ceil(points.length / maxPoints) === 0);
}
async function bookFromFull(id) {
  const f = await fullBook(id).catch(() => null);
  if (!f) return null;
  const info = String(f.meta.info || "");
  const line = (lbl) => (info.split("\n").find((l) => l.trim().startsWith(lbl)) || "").split(lbl)[1]?.trim() || "";
  const printed = f.pageMap.map((v) => { const m = /^\s*([^,]*),\s*(\d+)/.exec(String(v ?? "")); return m ? +m[2] : null; });
  const multi = f.volumes.length > 1 || new Set(f.pageMap.filter(Boolean).map((v) => String(v).split(",")[0])).size > 1;
  const pts = [];
  let last = 0;
  printed.forEach((p, i) => { if (p && p > last) { pts.push([i + 1, p]); last = p; } });
  const use = !multi && f.meta.printed !== "0" && pts.length > 1;
  const at = (pid) => { for (let k = Math.min(pid, printed.length) - 1; k >= 0; k--) if (printed[k]) return printed[k]; return pts[0]?.[1] ?? 1; };
  const sp = use ? pts[0][1] : 1, ep = use ? pts[pts.length - 1][1] : f.pageMap.length;
  return {
    v: 1, id, title: String(f.meta.name || "").slice(0, 200), author: line("المؤلف:").replace(/\[.*?\]|\(ت.*?\)/g, "").trim().slice(0, 90),
    publisher: line("الناشر:").slice(0, 200), pages: ep - sp + 1, startPage: sp, endPage: ep, printedMatch: f.meta.printed === "1", multiVolume: multi,
    pageMode: use ? "printed" : "shamela", map: use ? simplifyMap(pts) : [],
    toc: f.headings.filter((h) => h?.title && h.page > 0).slice(0, 1000).map((h) => [String(h.title).trim().slice(0, 160), use ? at(h.page) : h.page, h.level > 1 ? 2 : 1, h.page]),
    catId: f.meta.catId, authorId: f.meta.authorId, lastPid: f.pageMap.length,
  };
}
let catalogP = null;
const catalog = () => (catalogP ||= fetch("catalog.json").then((r) => r.json()).catch((e) => { catalogP = null; throw e; }));

/* ============ المكتبة العامة ============ */
const cleanToc = (toc) =>
  (Array.isArray(toc) ? toc : []).slice(0, 1000).map((c) => ({ title: str(c?.title, 160), page: int(c?.page), level: int(c?.level) === 2 ? 2 : 1 })).filter((c) => c.title && c.page > 0);
function libSummary(l, readers = 0, notes = 0) {
  return {
    id: l.id, title: l.title, author: l.author, pages: l.pages, startPage: l.startPage, endPage: l.endPage,
    tocCount: (l.toc || []).length, coverV: l.cover || null, shamelaUrl: l.shamela?.url ?? null, readers, notes, createdAt: l.createdAt,
    catId: l.catId ?? null, authorId: l.authorId ?? null, shamelaId: l.shamela?.id ?? null,
  };
}
const unpackLib = (l) => {
  if (l?.shamela?.map) l.shamela.map = l.shamela.map.map((p) => (Array.isArray(p) ? p : [p.a, p.b]));
  if (l) l.coverV = l.cover || null;
  return l;
};
// كتاب الشاملة يُنشأ في المكتبة عند أول استخدام له، من بياناته الثابتة
async function ensureShamelaLib(id, me) {
  const ex = await data(D.lib(id));
  if (ex) return ex;
  const b = await staticBook(+id.slice(2));
  if (!b) fail(404, "الكتاب غير موجود");
  const bk = toBook(b);
  const entry = {
    id, title: bk.title, author: bk.author, publisher: bk.publisher, pages: bk.pages, startPage: bk.startPage, endPage: bk.endPage,
    toc: bk.toc.map((t) => ({ title: t.title, page: t.page, level: t.level })),
    shamela: { id: bk.id, url: bk.url, pageMode: bk.pageMode, map: bk.map.map(([a, c]) => ({ a, b: c })), printedMatch: bk.printedMatch },
    catId: bk.catId, authorId: bk.authorId, addedBy: me, createdAt: Date.now(), updatedAt: Date.now(), cover: null,
  };
  await setDoc(D.lib(id), entry);
  return entry;
}
async function libraryUpsert(entry, me) {
  if (!entry.id) entry.id = "bk" + (await sha256hex(normTxt(entry.title) + "|" + normTxt(entry.author))).slice(0, 10);
  if (entry.id.startsWith("sh")) return (await ensureShamelaLib(entry.id, me)).id;
  const prev = await data(D.lib(entry.id));
  if (prev) return prev.id;
  await setDoc(D.lib(entry.id), { ...entry, addedBy: me, createdAt: Date.now(), updatedAt: Date.now(), cover: entry.cover ?? null });
  return entry.id;
}
async function addLibNote(libId, username, displayName, note, code) {
  const rec = (await data(D.libNote(libId, username))) || { username, items: [] };
  rec.displayName = displayName;
  rec.items = [...rec.items.filter((n) => n.noteId !== note.id), { noteId: note.id, text: note.text, from: note.from, to: note.to, createdAt: note.createdAt, code }].slice(-500);
  await setDoc(D.libNote(libId, username), rec);
}
async function removeLibNote(libId, username, noteId) {
  const rec = await data(D.libNote(libId, username));
  if (!rec) return;
  rec.items = rec.items.filter((n) => n.noteId !== noteId);
  await setDoc(D.libNote(libId, username), rec);
}

/* ============ الموجّه ============ */
export async function call(path, method = "GET", body = {}) {
  try {
    return await route(path, method, body || {});
  } catch (e) {
    if (e instanceof HttpError) throw e;
    const c = e?.code || "";
    if (c === "permission-denied") throw new HttpError(403, "غير مسموح بهذا الإجراء");
    if (c === "unavailable" || c === "auth/network-request-failed") throw new HttpError(503, "تعذّر الاتصال، تحقق من الإنترنت");
    console.error(e);
    throw new HttpError(500, "حدث خطأ غير متوقع، حاول مرة أخرى");
  }
}

async function route(path, M, inp) {
  const url = new URL(path, "https://x/");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const qs = url.searchParams;
  const [a, b, c, d, e] = parts;

  /* ---------- الحسابات ---------- */
  if (a === "auth" && b === "register") {
    const username = normUser(inp.username);
    const password = String(inp.password ?? "");
    const displayName = str(inp.displayName, 60);
    if (!USER_RE.test(username)) fail(400, "اسم المستخدم من 3 إلى 30 حرفاً أو رقماً بلا رموز");
    if (password.length < 6) fail(400, "كلمة المرور 6 خانات على الأقل");
    if (!displayName) fail(400, "اكتب اسمك الذي يظهر للمشاركين");
    const email = String(inp.email ?? "").trim().toLowerCase();
    if (email && !EMAIL_RE.test(email)) fail(400, "البريد الإلكتروني غير صحيح");
    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, email || (await emailOf(username)), password);
    } catch (er) {
      if (er.code === "auth/email-already-in-use") fail(409, email ? "هذا البريد مسجّل من قبل، ادخل به من «تسجيل الدخول»" : "اسم المستخدم مستخدم من قبل، اختر غيره");
      if (er.code === "auth/weak-password") fail(400, "كلمة المرور ضعيفة، اختر 6 خانات على الأقل");
      throw er;
    }
    const user = { username, displayName, uid: cred.user.uid, createdAt: Date.now(), rooms: [] };
    try {
      const bt = writeBatch(fs);
      bt.set(D.user(username), user);
      bt.set(D.uid(cred.user.uid), { username });
      await bt.commit();
    } catch (er) {
      await cred.user.delete().catch(() => {});
      fail(409, "اسم المستخدم مستخدم من قبل، اختر غيره");
    }
    ME = { uid: cred.user.uid, username, user };
    return { token: cred.user.uid, user: publicUser(user) };
  }
  if (a === "auth" && b === "login") {
    const raw = String(inp.username ?? "").trim();
    const byMail = EMAIL_RE.test(raw);
    try {
      await signInWithEmailAndPassword(auth, byMail ? raw.toLowerCase() : await emailOf(normUser(raw)), String(inp.password ?? ""));
    } catch (er) {
      if (/invalid|wrong-password|user-not-found/.test(er.code || "")) fail(401, byMail ? "البريد أو كلمة المرور غير صحيحة" : "اسم المستخدم أو كلمة المرور غير صحيحة — إن سجّلت ببريدك فادخل به");
      if (er.code === "auth/too-many-requests") fail(429, "محاولات كثيرة، انتظر قليلاً ثم حاول");
      throw er;
    }
    ME = null;
    const m = await current();
    if (!m) {
      // دخل ببريد لم يُكمل ملفه بعد: يكمل اسم المستخدم والاسم الظاهر
      if (byMail) return { needProfile: true, displayName: "", email: auth.currentUser?.email || raw };
      await fbSignOut(auth);
      fail(401, "الحساب غير موجود");
    }
    return { token: m.uid, user: publicUser(m.user), mustChange: !!m.user.mustChange };
  }
  // إكمال الملف بعد الدخول بحساب Google أو بالبريد لأول مرة
  if (a === "auth" && b === "profile") {
    await authReady;
    const fu = auth.currentUser;
    if (!fu) fail(401, "انتهت الجلسة، سجّل الدخول من جديد");
    ME = null;
    const had = await current();
    if (had) return { token: had.uid, user: publicUser(had.user) };
    const username = normUser(inp.username);
    const displayName = str(inp.displayName, 60);
    if (!USER_RE.test(username)) fail(400, "اسم المستخدم من 3 إلى 30 حرفاً أو رقماً بلا رموز");
    if (!displayName) fail(400, "اكتب اسمك الذي يظهر للمشاركين");
    const user = { username, displayName, uid: fu.uid, createdAt: Date.now(), rooms: [] };
    try {
      const bt = writeBatch(fs);
      bt.set(D.user(username), user);
      bt.set(D.uid(fu.uid), { username });
      await bt.commit();
    } catch {
      fail(409, "اسم المستخدم مستخدم من قبل، اختر غيره");
    }
    ME = { uid: fu.uid, username, user };
    return { token: fu.uid, user: publicUser(user) };
  }
  if (a === "auth" && b === "reset") {
    const email = String(inp.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) fail(400, "اكتب بريدك الإلكتروني الذي سجّلت به");
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (er) {
      if (er.code === "auth/too-many-requests") fail(429, "محاولات كثيرة، انتظر قليلاً ثم حاول");
      if (er.code !== "auth/user-not-found") throw er;
    }
    return { ok: true };
  }
  if (a === "auth" && b === "logout") {
    ME = null;
    await fbSignOut(auth);
    return { ok: true };
  }
  if (a === "push" && b === "key") return { publicKey: await vapidKey() };
  if (a === "ai") fail(503, "قراءة الفهرس بالذكاء غير متاحة حالياً — الصق الفهرس نصاً وسيُقسَّم تلقائياً");

  // التصفح متاح للضيف (المكتبة وصفحات الكتب)
  const guestOk = M === "GET" && (a === "library" || (a === "shamela" && (b === "book" || b === "page" || b === "search")));
  const m = guestOk ? await current() : await needUser();
  const me = m?.username || "";
  const user = m?.user || null;

  /* ---------- حسابي ---------- */
  if (a === "me" && !b && M === "GET") {
    const fresh = (await data(D.user(me))) || user;
    m.user = fresh;
    const codes = fresh.rooms || [], gone = [];
    const rooms = (
      await Promise.all(
        codes.map(async (code) => {
          try {
            const room = await data(D.room(code)), mine = room && (await data(D.member(code, me)));
            if (!mine) return gone.push(code), null; // قراءة نجحت وقالت: لا غرفة أو لست فيها
            return roomSummary(unpackRoom(room), mine, await countOf(D.members(code)));
          } catch (e) {
            if (e?.code === "permission-denied") return null;
            throw e; // انقطاع أو ضغط: تبقى القائمة المحفوظة كما هي ولا يُمسح منها شيء
          }
        }),
      )
    ).filter(Boolean);
    if (gone.length) updateDoc(D.user(me), { rooms: arrayRemove(...gone) }).catch(() => {});
    return { user: publicUser(fresh), rooms, mustChange: !!fresh.mustChange, isSiteAdmin: (await siteAdmins()).includes(me) };
  }
  if (a === "me" && !b && M === "PUT") {
    const displayName = str(inp.displayName, 60);
    if (!displayName) fail(400, "اكتب اسمك");
    await updateDoc(D.user(me), { displayName });
    await Promise.all(((await data(D.user(me)))?.rooms || []).map((c) => updateDoc(D.member(c, me), { displayName }).catch(() => {}))); // يظهر الاسم الجديد في غرفه مباشرة
    user.displayName = displayName;
    return { user: publicUser(user) };
  }
  if (a === "me" && b === "password") {
    const next = String(inp.newPassword ?? "");
    if (next.length < 6) fail(400, "كلمة المرور الجديدة 6 خانات على الأقل");
    if (authKind() === "google") fail(400, "حسابك مرتبط بحساب Google فلا يحتاج كلمة مرور");
    try {
      if (!user.mustChange) await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email || (await emailOf(me)), String(inp.currentPassword ?? "")));
      await updatePassword(auth.currentUser, next);
    } catch (er) {
      if (/invalid|wrong-password/.test(er.code || "")) fail(400, "كلمة المرور الحالية غير صحيحة");
      if (er.code === "auth/requires-recent-login") fail(400, "سجّل الخروج ثم الدخول من جديد، ثم غيّر كلمة المرور");
      throw er;
    }
    if (user.mustChange) await updateDoc(D.user(me), { mustChange: false });
    return { ok: true, token: m.uid };
  }

  /* ---------- الإشعارات ---------- */
  // sAt: متى غيّر القارئ أجهزته أو مواعيده، بتوقيت الخادم. به يعرف مرسل التذكيرات ما يقرؤه من جديد
  if (a === "push") {
    const rec = await data(D.push(me));
    if (b === "status") return { exists: !!rec, enabled: !!rec?.enabled, readOn: rec ? rec.readOn !== false : false, hour: rec?.hour ?? 20, devices: rec?.subs?.length || 0, available: !!(await vapidKey()) };
    if (b === "subscribe") {
      const sub = inp.subscription;
      if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) fail(400, "اشتراك الإشعارات غير صالح");
      const hour = Math.min(23, Math.max(0, int(inp.hour)));
      const r = rec || { username: me, subs: [] };
      if (inp.readOn !== undefined) r.readOn = !!inp.readOn;
      else if (!rec) r.readOn = inp.readOnIfNew === undefined ? true : !!inp.readOnIfNew;
      r.subs = [...(r.subs || []).filter((s) => s.endpoint !== sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }].slice(-6);
      r.hour = Number.isFinite(hour) ? hour : r.hour ?? 20;
      r.tz = str(inp.tz, 60) || "Asia/Riyadh";
      r.enabled = true;
      delete r.lastSent;
      await setDoc(D.push(me), { ...r, sAt: serverTimestamp() });
      return { ok: true };
    }
    if (b === "settings") {
      if (!rec) fail(400, "فعّل الإشعارات أولاً");
      if (inp.hour !== undefined) { rec.hour = Math.min(23, Math.max(0, int(inp.hour))); delete rec.lastSent; }
      if (inp.enabled !== undefined) rec.enabled = !!inp.enabled;
      if (inp.readOn !== undefined) rec.readOn = !!inp.readOn;
      await setDoc(D.push(me), { ...rec, sAt: serverTimestamp() });
      return { ok: true };
    }
    if (b === "unsubscribe") {
      if (rec) {
        rec.subs = (rec.subs || []).filter((s) => s.endpoint !== inp.endpoint);
        if (!rec.subs.length) rec.enabled = false;
        await setDoc(D.push(me), { ...rec, sAt: serverTimestamp() });
      }
      return { ok: true };
    }
    if (b === "test") {
      // لا خادم يرسل فوراً: نعرض إشعاراً محلياً يثبت أن الجهاز يستقبلها
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg || Notification.permission !== "granted") fail(400, "اسمح بالإشعارات على هذا الجهاز أولاً");
      await reg.showNotification("الأنِيس", { body: "الإشعارات تعمل على هذا الجهاز، وستصلك التذكيرات في مواعيدها", icon: "icons/icon-192.png", tag: "anees-test" });
      return { sent: 1 };
    }
  }

  /* ---------- الودجت: ملخص للعرض برابط سري، يكتبه صاحبه ويحذفه ---------- */
  if (a === "widget" && b) {
    if (!/^[0-9a-f]{32}$/.test(b)) fail(400, "رابط الودجت غير صالح");
    if (M === "PUT") {
      const d = String(inp.d ?? "");
      if (!d || d.length > 20000) fail(400, "ملخص الودجت أكبر من المسموح");
      await setDoc(D.widget(b), { uid: m.uid, d, at: Date.now() });
      return { ok: true };
    }
    if (M === "DELETE") {
      await deleteDoc(D.widget(b));
      return { ok: true };
    }
  }

  /* ---------- الغرف ---------- */
  if (a === "rooms" && !b && M === "POST") {
    const clean = sanitizeRoomInput(inp);
    const cover = inp.cover ? await shrinkImage(inp.cover) : null;
    let code = "";
    for (let i = 0; i < 8 && !code; i++) {
      const tryCode = newCode();
      const ok = await runTransaction(fs, async (tx) => {
        const s = await tx.get(D.room(tryCode));
        if (s.exists()) return false;
        tx.set(D.room(tryCode), { ...clean, plan: packPlan(clean.plan), code: tryCode, owner: me, admins: [], banned: [], locked: false, createdAt: Date.now(), updatedAt: Date.now(), cover });
        return true;
      }).catch(() => false);
      if (ok) code = tryCode;
    }
    if (!code) fail(500, "تعذّر إنشاء رمز للغرفة، حاول مجدداً");
    await setDoc(D.member(code, me), { username: me, displayName: user.displayName, joinedAt: Date.now(), done: [] });
    await updateDoc(D.user(me), { rooms: arrayUnion(code) });
    const room = unpackRoom(await data(D.room(code)));
    let libId = room.book.libId || null;
    if (libId && !libId.startsWith("sh") && !(await data(D.lib(libId)))) libId = null;
    if (!libId && inp.addToLibrary) {
      const p = room.plan || {};
      libId = await libraryUpsert({
        id: room.book.shamela ? `sh${room.book.shamela.id}` : undefined, title: room.book.title, author: room.book.author,
        pages: room.schedule[room.schedule.length - 1].to - room.schedule[0].from + 1,
        startPage: int(p.startPage) || room.schedule[0].from, endPage: int(p.endPage) || room.schedule[room.schedule.length - 1].to,
        toc: cleanToc(p.chapters), shamela: null, cover,
      }, me);
    }
    if (libId) {
      if (libId.startsWith("sh")) await ensureShamelaLib(libId, me);
      const lib = await data(D.lib(libId));
      const upd = { "book.libId": libId };
      if (!cover && lib?.cover) upd.cover = lib.cover;
      await updateDoc(D.room(code), upd);
      if (lib && !lib.cover && cover && (lib.addedBy === me)) await updateDoc(D.lib(libId), { cover }).catch(() => {});
      await setDoc(D.reader(libId, me), { at: Date.now() });
      const shelf = await data(D.shelf(me));
      if (shelf?.want?.includes(libId)) await updateDoc(D.shelf(me), { want: arrayRemove(libId) });
    }
    return { code, libId };
  }
  if (a === "rooms" && b === "join") {
    const code = cleanCode(inp.code);
    const existing = await data(D.member(code, me)).catch(() => null);
    const room = await loadRoom(code);
    if (room.private && room.owner !== me && !existing) fail(404, "لا توجد غرفة بهذا الرمز");
    if (!existing) {
      if (room.banned.includes(me)) fail(403, "لا يمكنك الانضمام إلى هذه الغرفة");
      if (room.locked) fail(403, "أوقف المشرف الانضمام إلى هذه الغرفة حالياً");
      await setDoc(D.member(code, me), { username: me, displayName: user.displayName, joinedAt: Date.now(), done: [] });
      if (room.book?.libId) await setDoc(D.reader(room.book.libId, me), { at: Date.now() }).catch(() => {});
    }
    await updateDoc(D.user(me), { rooms: arrayUnion(code) });
    return { code: room.code, name: room.name };
  }
  if (a === "rooms" && b && c === "peek") {
    const code = cleanCode(b);
    const room = unpackRoom(await loadRoom(code));
    if (room.private && room.owner !== me) fail(404, "لا توجد غرفة بهذا الرمز");
    // عدد المشاركين لا تتيحه القواعد لغير الأعضاء، فلا نطلبه حتى لا يظهر خطأ 403
    let count = null;
    if ((user?.rooms || []).includes(code)) try { count = await countOf(D.members(code)); } catch {}
    return { room: { ...roomSummary(room, null, count), locked: !!room.locked } };
  }
  if (a === "rooms" && b) {
    const code = cleanCode(b), now = M === "GET" ? liveRoom(code, me) : null;
    const isSite = now ? now.isSite : (await siteAdmins()).includes(me);
    const mine = now ? now.mine : await data(D.member(code, me)).catch(() => null);
    if (!mine && !isSite) fail(403, "لست عضواً في هذه الغرفة — ادخلها بالرمز أولاً");
    const room = unpackRoom(now ? now.room : await loadRoom(code));
    const isMember = !!mine;
    const needMember = () => !isMember && fail(403, "انضم إلى الغرفة أولاً");
    const isOwner = room.owner === me || isSite;
    const isAdmin = isOwner || room.admins.includes(me);
    const needAdmin = () => !isAdmin && fail(403, "هذا الإجراء لمشرفي الغرفة فقط");
    const save = (patch) => updateDoc(D.room(code), { ...patch, updatedAt: Date.now() });

    if (!c && M === "GET") {
      const members = now ? now.members : await loadMembers(code);
      room.coverV = room.cover || null;
      return {
        room,
        me: { username: me, isOwner, isAdmin, isSiteAdmin: isSite, isMember, isCreator: room.owner === me },
        members: members.map((x) => ({ username: x.username, displayName: x.displayName, joinedAt: x.joinedAt, done: x.done ?? [], updatedAt: x.updatedAt ?? null, finishedAt: x.finishedAt ?? null, notesCount: x.notesCount ?? 0 })),
      };
    }
    if (!c && M === "PUT") {
      needAdmin();
      const clean = sanitizeRoomInput(inp);
      if (!clean.book.libId && room.book?.libId) clean.book.libId = room.book.libId;
      const patch = { ...clean, plan: packPlan(clean.plan), private: !!room.private, ...(room.paused ? { paused: null } : {}) };
      if (inp.cover) patch.cover = await shrinkImage(inp.cover);
      if (inp.removeCover) patch.cover = null;
      await save(patch);
      return { ok: true };
    }
    if (!c && M === "DELETE") {
      if (!isOwner) fail(403, "حذف الغرفة لمنشئها فقط");
      const members = await loadMembers(code);
      for (const x of members) if (x.username !== me) await removeMember(code, x.username).catch(() => {});
      await removeMember(code, me).catch(() => {});
      await deleteDoc(D.room(code));
      await updateDoc(D.user(me), { rooms: arrayRemove(code) }).catch(() => {});
      return { ok: true };
    }
    if (c === "settings") {
      needAdmin();
      const patch = {};
      if (inp.locked !== undefined) patch.locked = !!inp.locked;
      if (inp.unban) patch.banned = room.banned.filter((u) => u !== normUser(inp.unban));
      if (inp.duties !== undefined) patch.duties = sanitizeDuties(inp.duties);
      await save(patch);
      return { ok: true, room: { ...room, ...patch } };
    }
    if (c === "admins") {
      if (!isOwner) fail(403, "منح الصلاحيات لمنشئ الغرفة فقط");
      const target = normUser(inp.username);
      if (target === room.owner) fail(400, "هذا منشئ الغرفة بالفعل");
      if (!(await data(D.member(code, target)))) fail(404, "المستخدم ليس عضواً في الغرفة");
      const admins = inp.admin ? [...new Set([...room.admins, target])] : room.admins.filter((u) => u !== target);
      await save({ admins });
      return { ok: true, admins };
    }
    if (c === "members" && d && M === "DELETE") {
      needAdmin();
      const target = normUser(d);
      if (target === me) fail(400, "لا يمكنك إزالة نفسك");
      if (target === room.owner) fail(403, "لا يمكن إزالة منشئ الغرفة");
      if (room.admins.includes(target) && !isOwner) fail(403, "إزالة مشرف لمنشئ الغرفة فقط");
      await removeMember(code, target);
      const patch = { admins: room.admins.filter((u) => u !== target) };
      if (qs.get("ban") === "1") patch.banned = [...new Set([...room.banned, target])];
      await save(patch);
      return { ok: true };
    }
    if (c === "owner") {
      if (!isOwner) fail(403, "نقل الملكية لمنشئ الغرفة أو مدير الموقع");
      const target = normUser(inp.username);
      if (!(await data(D.member(code, target)))) fail(404, "المستخدم ليس عضواً في الغرفة");
      const prev = room.owner;
      let admins = [...new Set([...room.admins.filter((u) => u !== target), ...(prev && prev !== target ? [prev] : [])])];
      if (!(await data(D.member(code, prev)))) admins = admins.filter((u) => u !== prev);
      await save({ owner: target, admins });
      return { ok: true, owner: target, admins };
    }
    if (c === "progress") {
      needMember();
      const dates = Array.isArray(inp.dates) ? inp.dates : [inp.date];
      const valid = new Set(room.schedule.map((x) => x.date));
      const done = new Set(mine.done ?? []);
      for (const dt of dates) {
        if (!DATE_RE.test(String(dt)) || !valid.has(dt)) fail(400, "اليوم غير موجود في الجدول");
        if (inp.done) done.add(dt);
        else done.delete(dt);
      }
      const next = { ...mine, done: [...done].sort(), updatedAt: Date.now(), displayName: user.displayName };
      const all = room.schedule.every((x) => done.has(x.date));
      if (all && !mine.finishedAt) next.finishedAt = Date.now();
      if (!all) next.finishedAt = null;
      await updateDoc(D.member(code, me), { done: inp.done ? arrayUnion(...dates) : arrayRemove(...dates), updatedAt: next.updatedAt, displayName: next.displayName, finishedAt: next.finishedAt ?? null });
      return { done: next.done, finishedAt: next.finishedAt ?? null };
    }
    // تأجيل القراءة الفردية: تُنقل الأوراد الباقية إلى موعد بعيد، فلا تتأخر ولا يصل لها تذكير. ثم تعود من يوم يختاره القارئ
    if (c === "shelve" && M === "POST") {
      needMember();
      if (!room.private || room.owner !== me) fail(403, "التأجيل للقراءة الفردية فقط");
      const done = new Set(mine.done ?? []), kept = room.schedule.filter((x) => done.has(x.date)), open = room.schedule.filter((x) => !done.has(x.date)).sort((x, y) => x.from - y.from);
      if (!open.length) fail(400, "ختمت هذا الكتاب");
      if (!!inp.on === !!room.paused) fail(400, inp.on ? "الكتاب مؤجّل من قبل" : "الكتاب ليس مؤجّلاً");
      const today = todayISO(), patch = {}, plan = room.plan || {};
      let dates;
      if (inp.on) {
        patch.paused = today;
        dates = open.map((_, i) => addDays(today, 3650 + i));
      } else {
        const start = String(inp.start || today);
        if (!DATE_RE.test(start) || start < today || start > addDays(today, 730)) fail(400, "اختر يوماً قادماً");
        dates = resumeDates(open.length, plan, start, done);
        if (dates.length < open.length) fail(400, "لا أيام قراءة كافية في خطتك");
        patch.paused = null;
        // مدة التوقف إجازة في الخطة، فلا تعود أيامها إن عُدّلت الخطة بعد ذلك
        const last = addDays(start, -1), gap = room.paused <= last ? [{ name: "توقّف", from: room.paused, to: last }] : [];
        patch.plan = packPlan({ ...plan, holidays: [...(plan.holidays || []), ...gap].slice(-40), ...(plan.mode === "endDate" ? { endDate: dates[dates.length - 1] } : {}) });
      }
      patch.schedule = [...kept, ...open.map((x, i) => ({ ...x, date: dates[i] }))].sort((x, y) => x.date.localeCompare(y.date));
      await save(patch);
      return { paused: patch.paused, schedule: patch.schedule };
    }
    if (c === "leave") {
      needMember();
      if (room.owner === me) fail(400, "المنشئ لا يغادر غرفته — يمكنه حذفها أو نقل ملكيتها");
      if (room.admins.includes(me)) await save({ admins: room.admins.filter((u) => u !== me) }).catch(() => {});
      await removeMember(code, me);
      await updateDoc(D.user(me), { rooms: arrayRemove(code) });
      return { ok: true };
    }
    if (c === "notes" && !d && M === "GET") return { notes: now ? now.notes() : await loadNotes(code) };
    // لقاء الغرفة والتصويت: يكتبهما المشرف في مستنده، والحضور والصوت في مستند صاحبهما، فلا يكتب أحد عن غيره
    if (c === "notes" && !d && M === "POST" && ["meet", "poll", "rsvp", "vote"].includes(inp.kind)) {
      needMember();
      const rec = (await data(D.notes(code, me))) || { username: me, items: [] };
      const base = { id: `${uk(me)}.${randHex(4)}`, date: todayUTC(), createdAt: Date.now() };
      let item;
      if (inp.kind === "meet") {
        needAdmin();
        const at = Number(inp.at), link = str(inp.link, 300);
        if (!(at > Date.now() - 864e5) || at > Date.now() + 400 * 864e5) fail(400, "اختر موعداً قادماً");
        if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) fail(400, "رابط اللقاء يبدأ بـ https://");
        item = { ...base, kind: "meet", text: str(inp.text, 80) || "لقاء الغرفة", at, mins: Math.min(300, Math.max(15, Math.round(Number(inp.mins)) || 60)), place: str(inp.place, 80), link };
      } else if (inp.kind === "poll") {
        needAdmin();
        const opts = [...new Set((Array.isArray(inp.opts) ? inp.opts : []).map((x) => str(x, 90)).filter(Boolean))].slice(0, 6);
        const until = String(inp.until || "");
        if (opts.length < 2) fail(400, "اكتب خيارين على الأقل");
        if (!DATE_RE.test(until) || until < todayISO()) fail(400, "اختر يوماً قادماً لإغلاق التصويت");
        item = { ...base, kind: "poll", text: str(inp.text, 140) || "ماذا نقرأ بعد هذا الكتاب؟", opts, until };
      } else {
        const re = String(inp.re || "").slice(0, 140), of = (await data(D.notes(code, fromUk(re.split(".")[0] || ""))))?.items?.find((n) => n.id === re);
        if (of?.kind !== (inp.kind === "vote" ? "poll" : "meet")) fail(404, inp.kind === "vote" ? "حُذف هذا التصويت" : "أُلغي هذا اللقاء");
        const v = Math.round(Number(inp.v));
        if (inp.kind === "vote" && (of.closed || of.until < todayISO())) fail(400, "أُغلق التصويت");
        if (!(v >= 0 && v < (inp.kind === "vote" ? of.opts.length : 2))) fail(400, "اختيار غير صالح");
        rec.items = rec.items.filter((n) => !(n.kind === inp.kind && n.re === re)); // يُستبدل الصوت السابق
        item = { ...base, kind: inp.kind, re, v };
      }
      if (rec.items.length >= 420) fail(400, "وصلت للحد الأعلى في هذه الغرفة");
      rec.displayName = user.displayName;
      rec.items.push(item);
      await setDoc(D.notes(code, me), rec);
      return { note: { ...item, username: me, displayName: user.displayName, likes: [] } };
    }
    if (c === "notes" && d && e === "close" && M === "POST") {
      needAdmin();
      const owner = fromUk(d.split(".")[0] || ""), rec = await data(D.notes(code, owner));
      const n = rec?.items?.find((x) => x.id === d && x.kind === "poll");
      if (!n) fail(404, "حُذف هذا التصويت");
      n.closed = todayISO();
      await setDoc(D.notes(code, owner), rec);
      return { ok: true, closed: n.closed };
    }
    if (c === "notes" && !d && M === "POST") {
      needMember();
      const text = str(inp.text, 600);
      if (text.length < 3) fail(400, "اكتب الفائدة أولاً");
      const date = String(inp.date || "");
      if (!DATE_RE.test(date)) fail(400, "تاريخ غير صالح");
      const entry = room.schedule.find((x) => x.date === date);
      const rec = (await data(D.notes(code, me))) || { username: me, items: [] };
      if (rec.items.length >= 400) fail(400, "وصلت للحد الأعلى من الفوائد في هذه الغرفة");
      // سؤال الورد للمشرف (kind: q)، والجواب عنه (re: معرّف السؤال): كلاهما في مستند صاحبه نفسه
      const isQ = inp.kind === "q" && isAdmin, re = typeof inp.re === "string" ? inp.re.slice(0, 140) : "";
      const shared = !!inp.share && !!room.book?.libId && !isQ && !re;
      const note = { id: `${uk(me)}.${randHex(4)}`, date, from: entry?.from ?? null, to: entry?.to ?? null, text, createdAt: Date.now(), shared, ...(isQ ? { kind: "q" } : re ? { re } : {}) };
      if (shared) await addLibNote(room.book.libId, me, user.displayName, note, code);
      rec.displayName = user.displayName;
      rec.items.push(note);
      await setDoc(D.notes(code, me), rec);
      await updateDoc(D.member(code, me), { notesCount: benefits(rec.items) });
      return { note: { ...note, username: me, displayName: user.displayName, likes: [] } };
    }
    if (c === "notes" && d && !e && M === "DELETE") {
      const owner = fromUk(d.split(".")[0] || "");
      if (owner !== me) needAdmin();
      const rec = await data(D.notes(code, owner));
      if (!rec) fail(404, "الفائدة غير موجودة");
      const gone = rec.items.find((n) => n.id === d);
      rec.items = rec.items.filter((n) => n.id !== d);
      await setDoc(D.notes(code, owner), rec);
      if (gone?.shared && room.book?.libId) await removeLibNote(room.book.libId, owner, d).catch(() => {});
      if (owner === me) await updateDoc(D.member(code, me), { notesCount: benefits(rec.items) }).catch(() => {});
      return { ok: true };
    }
    if (c === "notes" && d && e === "share") {
      needMember();
      const owner = fromUk(d.split(".")[0] || "");
      if (owner !== me) fail(403, "تشارك فوائدك أنت فقط");
      if (!room.book?.libId) fail(400, "هذا الكتاب ليس في المكتبة العامة");
      const rec = await data(D.notes(code, me));
      const n = rec?.items?.find((x) => x.id === d);
      if (!n) fail(404, "الفائدة غير موجودة");
      n.shared = !!inp.share;
      await setDoc(D.notes(code, me), rec);
      if (n.shared) await addLibNote(room.book.libId, me, user.displayName, n, code);
      else await removeLibNote(room.book.libId, me, d);
      return { ok: true, shared: n.shared };
    }
    if (c === "notes" && d && e === "like") {
      needMember();
      const ids = (await data(D.likes(code, me)))?.ids || [];
      const next = inp.like ? [...new Set([...ids, d])] : ids.filter((x) => x !== d);
      await setDoc(D.likes(code, me), { ids: next.slice(-2000) });
      return { ok: true };
    }
    fail(404, "المسار غير موجود");
  }

  /* ---------- كتب الشاملة وتراث ---------- */
  if (a === "shamela") {
    if (b === "search") {
      const q = normTxt(str(qs.get("q"), 120));
      if (q.length < 2) fail(400, "اكتب اسم الكتاب");
      const C = await catalog();
      const words = q.split(" ");
      const hits = [];
      for (const [id, title, aid] of C.books) {
        const t = normTxt(title), au = normTxt(C.authors[aid]?.[0] || "");
        if (words.every((w) => t.includes(w) || au.includes(w))) hits.push({ id, title, author: C.authors[aid]?.[0] || "", url: `https://shamela.ws/book/${id}`, s: t.startsWith(q) ? 0 : t.includes(q) ? 1 : 2 });
        if (hits.length > 400) break;
      }
      hits.sort((x, y) => x.s - y.s || x.title.length - y.title.length);
      return { books: hits.slice(0, 12).map(({ s, ...r }) => r) };
    }
    if (b === "book" && c) {
      const id = int(c);
      if (!(id > 0)) fail(400, "معرّف غير صالح");
      const raw = await staticBook(id);
      if (!raw) fail(502, "تعذّر جلب بيانات الكتاب من تراث الآن، حاول بعد قليل");
      const book = toBook(raw);
      const lib = await data(D.lib(`sh${id}`)).catch(() => null);
      return { book, libId: `sh${id}`, coverV: lib?.cover || null };
    }
    if (b === "page" && c) {
      const id = int(c), pid = int(qs.get("pid"));
      if (!(id > 0) || !(pid > 0)) fail(400, "طلب غير صالح");
      const f = await fullBook(id);
      const pg = f.pages[pid - 1];
      if (!pg) return { v: 1, pid, end: true, text: "" };
      const heads = f.headings.filter((h) => h.page === pid).map((h) => h.title).slice(0, 6);
      return { v: 1, pid, page: +pg.page || null, vol: pg.vol ?? null, headings: heads, text: pg.text, src: "turath" };
    }
    if (b === "sections") {
      const id = int(inp.id);
      const ids = (Array.isArray(inp.pageIds) ? inp.pageIds : []).map(int).filter((x) => x > 0).slice(0, 400);
      if (!(id > 0) || !ids.length) fail(400, "طلب غير صالح");
      const raw = await staticBook(id);
      const toc = (raw?.toc || []).map(([t, , , pid]) => [pid, t]).sort((x, y) => x[0] - y[0]);
      const titles = {};
      for (const p of ids) {
        let t = null;
        for (const [pid, tt] of toc) { if (pid <= p) t = tt; else break; }
        if (t) titles[p] = t;
      }
      return { titles };
    }
  }

  /* ---------- المكتبة العامة ---------- */
  if (a === "library") {
    const isSite = !!me && (await siteAdmins()).includes(me);
    if (!b && M === "GET") {
      const q = normTxt(qs.get("q") || "");
      let list = (await getDocs(query(D.libCol(), limit(400)))).docs.map((x) => x.data());
      if (q) list = list.filter((l) => normTxt(l.title + " " + l.author).includes(q));
      const out = await Promise.all(list.map(async (l) => libSummary(l, await countOf(D.readers(l.id)).catch(() => 0), 0)));
      out.sort((x, y) => y.readers - x.readers || y.createdAt - x.createdAt);
      return { books: out.slice(0, 300), total: list.length };
    }
    if (!b && M === "POST") {
      if (!me) fail(401, "يلزم تسجيل الدخول");
      const title = str(inp.title, 160);
      if (!title) fail(400, "اكتب عنوان الكتاب");
      const startPage = Math.max(1, int(inp.startPage) || 1);
      const endPage = int(inp.endPage);
      if (!(endPage >= startPage)) fail(400, "حدّد عدد الصفحات");
      const cover = inp.cover ? await shrinkImage(inp.cover) : null;
      const id = await libraryUpsert({ title, author: str(inp.author, 120), pages: endPage - startPage + 1, startPage, endPage, toc: cleanToc(inp.toc), shamela: null, cover }, me);
      return { id };
    }
    if (b && LIB_RE.test(b)) {
      let lib = await data(D.lib(b));
      if (!lib && b.startsWith("sh") && M === "GET") {
        // كتاب من الشاملة لم يُستخدم بعد: من بياناته الثابتة دون كتابة
        const raw = await staticBook(+b.slice(2));
        if (raw) {
          const bk = toBook(raw);
          lib = { id: b, title: bk.title, author: bk.author, publisher: bk.publisher, pages: bk.pages, startPage: bk.startPage, endPage: bk.endPage, toc: bk.toc.map((t) => ({ title: t.title, page: t.page, level: t.level })), shamela: { id: bk.id, url: bk.url, pageMode: bk.pageMode, map: bk.map, printedMatch: bk.printedMatch }, catId: bk.catId, authorId: bk.authorId, cover: null, createdAt: 0 };
        }
      }
      if (!lib) fail(404, "الكتاب غير موجود في المكتبة");
      unpackLib(lib);
      const canEdit = !!me && (isSite || lib.addedBy === me);
      if (!c && M === "GET") {
        const [rc, ns] = await Promise.all([countOf(D.readers(b)).catch(() => 0), getDocs(D.libNotes(b)).catch(() => ({ docs: [] }))]);
        const notes = [];
        for (const x of ns.docs) { const nl = x.data(); for (const n of nl.items || []) notes.push({ ...n, username: nl.username, displayName: nl.displayName }); }
        notes.sort((x, y) => y.createdAt - x.createdAt);
        const shelf = (me && (await data(D.shelf(me)))) || { want: [], done: [] };
        const iRead = !!me && !!(await data(D.reader(b, me)).catch(() => null));
        return { book: { ...lib, readers: rc }, notes: notes.slice(0, 300), canEdit, shelf: shelf.want?.includes(b) ? "want" : shelf.done?.includes(b) ? "done" : null, iRead };
      }
      if (!c && M === "PUT") {
        if (!canEdit) fail(403, "التعديل لمن أضاف الكتاب أو مدير الموقع");
        const patch = { updatedAt: Date.now() };
        if (inp.title !== undefined) patch.title = str(inp.title, 160) || lib.title;
        if (inp.author !== undefined) patch.author = str(inp.author, 120);
        if (inp.toc !== undefined) patch.toc = cleanToc(inp.toc);
        if (inp.startPage !== undefined && inp.endPage !== undefined && int(inp.endPage) >= int(inp.startPage) && int(inp.startPage) > 0) {
          patch.startPage = int(inp.startPage); patch.endPage = int(inp.endPage); patch.pages = patch.endPage - patch.startPage + 1;
        }
        if (inp.cover) patch.cover = await shrinkImage(inp.cover);
        await updateDoc(D.lib(b), patch);
        return { ok: true };
      }
      if (!c && M === "DELETE") {
        if (!isSite) fail(403, "الحذف لمدير الموقع");
        await deleteDoc(D.lib(b));
        return { ok: true };
      }
      if (c === "notes" && d && M === "DELETE") {
        const owner = normUser(qs.get("u") || me);
        if (owner !== me && !isSite) fail(403, "غير مسموح");
        await removeLibNote(b, owner, d);
        return { ok: true };
      }
    }
    fail(404, "الكتاب غير موجود في المكتبة");
  }

  /* ---------- المتابعة ---------- */
  // أقرب لقاءات غرفه، لصفحة «اليوم»: من مستندات المشرفين وحدهم، ومعها جواب القارئ
  if (a === "meets" && M === "GET") {
    const now = Date.now(), out = [];
    await Promise.all(((await data(D.user(me)))?.rooms || []).map(async (code) => {
      try {
        const r = await data(D.room(code));
        if (!r || r.private) return;
        const recs = await Promise.all([...new Set([r.owner, ...(r.admins || []), me])].map((u) => data(D.notes(code, u)))), leads = new Set([r.owner, ...(r.admins || [])]);
        const items = recs.flatMap((x) => (x?.items || []).map((n) => ({ ...n, by: x.username })));
        for (const n of items) if (n.kind === "meet" && leads.has(n.by) && n.at + n.mins * 6e4 > now) out.push({ code, room: r.name, id: n.id, text: n.text, at: n.at, mins: n.mins, place: n.place || "", link: n.link || "", v: items.find((y) => y.kind === "rsvp" && y.re === n.id && y.by === me)?.v ?? null });
      } catch {}
    }));
    return { meets: out.sort((x, y) => x.at - y.at).slice(0, 6) };
  }

  // سجل القراءة (log) وفوائد القارئ (mynotes) في كتبه كلها: يقرأ كلٌّ ما يخصه وحده
  if ((a === "log" || a === "mynotes") && M === "GET") {
    const codes = (await data(D.user(me)))?.rooms || [];
    const rooms = await Promise.all(codes.map(async (code) => {
      try {
        const [raw, mine, rec] = await Promise.all([data(D.room(code)), a === "log" ? data(D.member(code, me)) : null, a === "log" ? null : data(D.notes(code, me))]);
        if (!raw) return null;
        const r = unpackRoom(raw), base = { code, name: r.name, title: r.book?.title || r.name, author: r.book?.author || "", private: !!r.private };
        if (a === "mynotes") return { ...base, items: (rec?.items || []).filter((n) => !n.kind).map(({ id, date, from, to, text, createdAt }) => ({ id, date, from, to, text, createdAt })) };
        if (!mine) return null;
        const done = new Set(mine.done || []);
        return { ...base, paused: r.paused || null, finishedAt: mine.finishedAt || null, sched: r.schedule.map((d) => ({ d: d.date, f: d.from, t: d.to, ok: done.has(d.date) })) };
      } catch { return null; }
    }));
    return { rooms: rooms.filter(Boolean) };
  }

  if (a === "track") {
    // sAt لمرسل التذكيرات وحده، ولا يدخل في نسخة القارئ
    const own = (d) => { if (d) delete d.sAt; return d; };
    if (M === "GET") return { data: own(await data(D.track(me))) };
    if (M === "PUT") {
      const dd = inp.data;
      if (!dd || typeof dd !== "object" || dd.v !== 1) fail(400, "بيانات غير صالحة");
      const json = JSON.stringify(dd);
      if (new TextEncoder().encode(json).length > 1_000_000) fail(413, "بيانات المتابعة كبيرة جداً");
      const res = await runTransaction(fs, async (tx) => {
        const s = await tx.get(D.track(me));
        const cur = s.exists() ? s.data() : null;
        if (cur && (inp.base == null ? Number(cur.rev) > Number(dd.rev) : Number(cur.rev) !== Number(inp.base))) return { conflict: own(cur) };
        const next = JSON.parse(json), same = cur?.sAt?.toMillis && alarmKey(cur) === alarmKey(next);
        tx.set(D.track(me), { ...next, sAt: same ? cur.sAt : serverTimestamp() });
        return { ok: true };
      });
      if (res.conflict) { const er = new HttpError(409, "نسخة أحدث"); er.data = res.conflict; throw er; }
      return { ok: true, rev: dd.rev };
    }
  }

  /* ---------- رفوف كتبي ---------- */
  if (a === "shelf") {
    const shelf = (await data(D.shelf(me))) || { want: [], done: [] };
    if (M === "GET") {
      const ids = [...new Set([...(shelf.want || []), ...(shelf.done || [])])];
      const libs = (await Promise.all(ids.map(async (id) => {
        const l = await data(D.lib(id)).catch(() => null);
        if (l) return l;
        if (id.startsWith("sh")) { const raw = await staticBook(+id.slice(2)); if (raw) { const bk = toBook(raw); return { id, title: bk.title, author: bk.author, pages: bk.pages, startPage: bk.startPage, endPage: bk.endPage, toc: bk.toc, shamela: { id: bk.id, url: bk.url }, catId: bk.catId, authorId: bk.authorId }; } }
        return null;
      }))).filter(Boolean).map((l) => libSummary(l));
      return { want: shelf.want || [], done: shelf.done || [], books: libs };
    }
    if (M === "POST") {
      const id = String(inp.libId || "");
      if (!LIB_RE.test(id)) fail(404, "الكتاب غير موجود");
      if (id.startsWith("sh")) await ensureShamelaLib(id, me);
      else if (!(await data(D.lib(id)))) fail(404, "الكتاب غير موجود");
      let want = (shelf.want || []).filter((x) => x !== id), done = (shelf.done || []).filter((x) => x !== id);
      if (inp.shelf === "want") want.unshift(id);
      if (inp.shelf === "done") done.unshift(id);
      want = want.slice(0, 500);
      done = done.slice(0, 1000);
      await setDoc(D.shelf(me), { want, done });
      return { ok: true, want, done };
    }
  }

  /* ---------- مدير الموقع ---------- */
  if (a === "admin") {
    const admins = await siteAdmins();
    if (b === "claim") {
      // أول من يطالب بها يصير مدير الموقع (القواعد تمنع غيره بعد ذلك)
      if (admins.length) fail(403, "للموقع مدير بالفعل — اطلب منه منحك الصلاحية");
      await setDoc(D.admins(), { list: [me] });
      return { ok: true };
    }
    if (!admins.includes(me)) fail(403, "هذه الصفحة لمدير الموقع فقط");
    if (b === "overview") {
      const [us, rs] = await Promise.all([getDocs(collection(fs, "users")), getDocs(collection(fs, "rooms"))]);
      const users = us.docs.map((x) => x.data()).map((u) => ({ username: u.username, displayName: u.displayName, createdAt: u.createdAt, roomCount: (u.rooms || []).length, isSiteAdmin: admins.includes(u.username) }));
      const nameOf = (u) => users.find((x) => x.username === u)?.displayName || u;
      const rooms = await Promise.all(rs.docs.map((x) => unpackRoom(x.data())).map(async (r) => ({
        code: r.code, name: r.name, book: r.book, owner: r.owner, ownerName: nameOf(r.owner), coverV: r.cover || null, locked: !!r.locked, private: !!r.private,
        memberCount: await countOf(D.members(r.code)).catch(() => 0), days: r.schedule.length, totalPages: totalPages(r),
        startDate: r.schedule[0]?.date, endDate: r.schedule[r.schedule.length - 1]?.date, createdAt: r.createdAt,
      })));
      users.sort((x, y) => y.createdAt - x.createdAt);
      rooms.sort((x, y) => y.createdAt - x.createdAt);
      return { users, rooms, notesFiles: 0, admins };
    }
    if (b === "admins") {
      const target = normUser(inp.username);
      if (!(await data(D.user(target)))) fail(404, "لا يوجد مستخدم بهذا الاسم");
      if (!inp.admin && target === me) fail(400, "لا يمكنك سحب صلاحيتك بنفسك");
      const next = inp.admin ? [...new Set([...admins, target])] : admins.filter((u) => u !== target);
      await setDoc(D.admins(), { list: next });
      return { ok: true, admins: next };
    }
    if (b === "users" && c && M === "DELETE") {
      const target = normUser(c);
      if (target === me) fail(400, "لا يمكنك حذف حسابك من هنا");
      if (admins.includes(target)) fail(400, "اسحب صلاحية المدير منه أولاً");
      const tu = await data(D.user(target));
      if (!tu) fail(404, "لا يوجد مستخدم بهذا الاسم");
      for (const code of tu.rooms || []) {
        const r = await data(D.room(code)).catch(() => null);
        if (r?.owner === target) fail(400, `يملك غرفة «${r.name}» — انقل ملكيتها أو احذفها أولاً`);
      }
      for (const code of tu.rooms || []) {
        await removeMember(code, target).catch(() => {});
        const r = await data(D.room(code)).catch(() => null);
        if (r && (r.admins || []).includes(target)) await updateDoc(D.room(code), { admins: r.admins.filter((u) => u !== target) }).catch(() => {});
      }
      await deleteDoc(D.push(target)).catch(() => {});
      await deleteDoc(D.user(target));
      if (tu.uid) await deleteDoc(D.uid(tu.uid)).catch(() => {});
      return { ok: true };
    }
  }
  fail(404, "المسار غير موجود");
}

// هل ما زالت الجلسة قائمة؟ (عند فتح الموقع)
export async function sessionUid() {
  await authReady;
  return auth.currentUser?.uid || null;
}
