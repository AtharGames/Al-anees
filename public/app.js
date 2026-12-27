// الأنِيس — تطبيق متابعة القراءة الجماعية
import { ic, pic, medal } from "./art.js?v=37";
import { VERSES, QUOTES, CHEERS, TOPICS, pickDaily, dailyPair } from "./content.js?v=37";
import * as S from "./schedule.js?v=37";
import { createTracker } from "./track.js?v=37";
import { createNotify } from "./notify.js?v=37";
import { createIntro } from "./intro.js?v=37";
import { createReading } from "./reading.js?v=37";
import { createInsights } from "./insights.js?v=37";
import { createGather, isGather } from "./gather.js?v=37";
import { createWidget } from "./widget-page.js?v=37";
import { createShowcase, SHOW } from "./showcase.js?v=37";
import { call as backend, roomSummary, googleSignIn, googleRedirectResult, cancelProfile, authKind, watchRoom, unwatchRoom } from "./backend.js?v=37";

/* ================= أدوات عامة ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $("#app");
const APP_URL = location.origin + location.pathname.replace(/[^/]*$/, ""); // جذر الموقع (يعمل في مجلد فرعي على GitHub Pages)
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const fmt = (o, loc = "ar-u-nu-latn") => new Intl.DateTimeFormat(loc, o);
const fWeekday = fmt({ weekday: "long" }, "ar");
const fDayMonth = fmt({ day: "numeric", month: "long" });
const fFull = fmt({ day: "numeric", month: "long", year: "numeric" });
const fMonth = fmt({ month: "long", year: "numeric" });
let fHijri = null,
  fHijriFull = null;
try {
  fHijri = fmt({ day: "numeric", month: "long" }, "ar-SA-u-ca-islamic-umalqura-nu-latn");
  fHijriFull = fmt({ day: "numeric", month: "long", year: "numeric" }, "ar-SA-u-ca-islamic-umalqura-nu-latn");
} catch {}
const D = (iso) => S.fromISO(iso);
const hijri = (iso, full) => {
  try {
    return (full ? fHijriFull : fHijri)?.format(D(iso)) ?? "";
  } catch {
    return "";
  }
};
const num = (n) => Number(n || 0).toLocaleString("en-US");
const plural = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${many}`);
const daysWord = (n) => plural(n, "يوم واحد", "يومان", "أيام", "يوماً");
const wirdsWord = (n) => plural(n, "ورداً واحداً", "وردين", "أوراد", "ورداً");
const wirdsNom = (n) => plural(n, "ورد واحد", "وردان", "أوراد", "ورداً");
const pagesWord = (n) => plural(n, "صفحة واحدة", "صفحتان", "صفحات", "صفحة");

const I = {
  library: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5L12 4l9 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/></svg>`,
  check: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  checkBig: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  book: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5C5 4 8 4 12 6c4-2 7-2 10-.5v13c-3-1.5-6-1.5-10 .5-4-2-7-2-10-.5z"/><path d="M12 6v13"/></svg>`,
  plus: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  key: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>`,
  today: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  cal: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  clock: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>`,
  users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.4 0 4 1.5 4.6 4"/></svg>`,
  gear: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>`,
  copy: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/></svg>`,
  share: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`,
  spark: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.6L12 16l-1.8-5.4L4.5 9l5.7-1.4zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>`,
  trash: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>`,
  image: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>`,
  back: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`,
  next: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>`,
  target: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
  fire: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12.7 1.8c.4 3.3 2.2 5 3.9 7 1.5 1.8 2.6 3.7 2.6 6.1A7.2 7.2 0 0 1 12 22.2a7.2 7.2 0 0 1-7.2-7.3c0-2.5 1.1-4.4 2.8-6 .2 1.5.9 2.5 2 3-.4-3.7.7-7.4 3.1-10.1z"/><path d="M12.3 12.6c.4 1.5 2.7 2.4 2.7 4.7a3 3 0 0 1-6 0c0-2 2.4-2.8 3.3-4.7z" fill="#fff" fill-opacity=".62"/></svg>`,
  quote: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 7H6a3 3 0 00-3 3v4h5v5h2zm11 0h-4a3 3 0 00-3 3v4h5v5h2z"/></svg>`,
  feather: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 4c-8 0-14 6-14 14v2M6 18l8-8M20 4c0 7-4 12-11 12"/></svg>`,
  logout: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg>`,
};

/* ================= الحالة والتخزين ================= */
const LS = {
  get: (k, d = null) => {
    try {
      const v = localStorage.getItem("anees." + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set: (k, v) => {
    try {
      v === null ? localStorage.removeItem("anees." + k) : localStorage.setItem("anees." + k, JSON.stringify(v));
    } catch {}
  },
};

/* ---------- مؤثرات صوتية خفيفة (ورق وهواء فقط، بلا موسيقى) — تُكتم من الإعدادات ---------- */
const sfx = (() => {
  let ctx = null,
    noiseBuf = null;
  const on = () => LS.get("sound", true) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  // نفخة ورق: ضجيج مفلتر يتحرك تردده بسرعة
  function rustle(t, { dur = 0.22, vol = 0.18, f0 = 1800, f1 = 5200, q = 0.9, pan = 0 } = {}) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    s.connect(f);
    f.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      out = p;
    }
    out.connect(ctx.destination);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  const SAMPLES = ["tick", "stamp", "slide", "sticker", "card", "close", "page"];
  const bufs = {};
  let preloaded = false;
  function preload() {
    if (preloaded || !on() || !ac()) return;
    preloaded = true;
    for (const n of SAMPLES)
      fetch(`sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a)).then((b) => (bufs[n] = b)).catch(() => {});
  }
  // تغيير طفيف في السرعة كل مرة حتى لا يتكرر الصوت نفسه حرفياً
  function sample(n, vol = 1, fallback) {
    if (!on() || !ac()) return;
    if (!bufs[n]) { preload(); return fallback?.(); }
    try {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = bufs[n];
      s.playbackRate.value = 0.95 + Math.random() * 0.1;
      g.gain.value = vol;
      s.connect(g);
      g.connect(ctx.destination);
      s.start(ctx.currentTime + 0.005);
    } catch {}
  }
  const play = (fn) => {
    if (!on()) return;
    try {
      if (ac()) fn(ctx.currentTime + 0.01);
    } catch {}
  };
  return {
    rustle: (t, o) => rustle(t, o),
    ctx: () => (on() ? ac() : null),
    page: () =>
      play((t) => {
        rustle(t, { dur: 0.18, vol: 0.16, f0: 2400, f1: 6000, pan: -0.4 });
        rustle(t + 0.09, { dur: 0.22, vol: 0.12, f0: 5000, f1: 1500, pan: 0.4 });
      }),
    tap: () => play((t) => rustle(t, { dur: 0.06, vol: 0.08, f0: 3200, f1: 2200, q: 2 })),
    // تسجيلات حقيقية من عالم الورق (CC0، المصادر في sfx/SOURCES.md)
    tick: () => sample("tick", 0.9),
    stamp: () => sample("stamp", 1),
    slide: () => sample("slide", 0.7),
    sticker: () => sample("sticker", 0.9),
    card: () => sample("card", 0.8),
    close: () => sample("close", 0.8),
    flip: () => sample("page", 0.9, () => play((t) => { rustle(t, { dur: 0.18, vol: 0.16, f0: 2400, f1: 6000, pan: -0.4 }); rustle(t + 0.09, { dur: 0.22, vol: 0.12, f0: 5000, f1: 1500, pan: 0.4 }); })),
    preload,
  };
})();
const state = {
  token: LS.get("token"),
  user: LS.get("user"),
  guest: LS.get("guest", false),
  rooms: LS.get("rooms", null),
  room: null,
  members: [],
  me: null,
  tab: "today",
  schedFilter: "all",
  poll: null,
  roomSig: "",
  notes: null,
  notesFilter: "all",
  installEvt: null,
  isSiteAdmin: LS.get("siteAdmin", false),
  demo: null, // ما يراه الضيف من الغرف والمتابعة، ولا يكون مع حساب أبداً
};
let actions = {};

const params = new URLSearchParams(location.search);
if (params.get("join")) {
  sessionStorage.setItem("anees.join", params.get("join").toUpperCase());
  history.replaceState(null, "", location.pathname + location.hash);
}

/* ================= الاتصال بالخادم ================= */
async function api(path, { method = "GET", body } = {}) {
  if (state.demo && !/^(library|shamela)/.test(path)) return state.demo.call(path, method);
  try {
    const r = await backend(path, method, body);
    const p = method === "POST" && path.match(/^rooms\/(\w+)\/progress$/);
    if (p) widget.progress(p[1], r.done);
    else if (path === "me" && method === "GET") widget.queue();
    return r;
  } catch (e) {
    if (e.status === 401 && state.token && !path.startsWith("auth/")) signOut(true);
    throw e;
  }
}

function saveAuth(token, user) {
  if (token) {
    leaveShow();
    state.guest = false;
    LS.set("guest", false);
  }
  state.token = token;
  state.user = user;
  LS.set("token", token);
  LS.set("user", user);
  if (user) LS.set("lastUser", user.username);
}
// تذكيرات صاحب الحساب لا تبقى على جهاز خرج منه
async function dropPush(expired) {
  const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
  if (!sub) return;
  if (!expired) await api("push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe();
}
let leaving = false;
async function signOut(expired) {
  if (leaving) return;
  leaving = true;
  await Promise.race([dropPush(expired).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  if (state.token && !expired) api("auth/logout", { method: "POST" }).catch(() => {});
  saveAuth(null, null);
  LS.set("rooms", null);
  LS.set("mynotes", null);
  LS.set("meets", null);
  LS.set("session", null); // جلسة القراءة الجارية لصاحبها
  LS.set("siteAdmin", false);
  state.isSiteAdmin = false;
  state.rooms = null;
  leaving = false;
  if (expired) toast("انتهت الجلسة، سجّل الدخول من جديد", true);
  navigate("#/");
}
// تبديل الحساب في لسان آخر: يُعاد فتح هذا اللسان، حتى لا تُكتب متابعة حساب في حساب آخر
addEventListener("storage", (e) => {
  if (e.key !== "anees.user") return;
  let u = null;
  try { u = JSON.parse(e.newValue); } catch {}
  if ((u?.username || null) !== (state.user?.username || null)) location.reload();
});

/* ================= واجهات مساعدة ================= */
let toastT;
function toast(msg, err = false, ms = 2800) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show" + (err ? " err" : "");
  if (err) shake(document.activeElement?.closest("form, .modal, .card") || $(".modal"));
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.className = ""), ms);
}

function openModal(html, onMount, opts = {}) {
  const root = $("#modal-root");
  root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  const back = root.firstElementChild;
  const close = () => {
    document.removeEventListener("keydown", onKey);
    if (reducedMotion() || back.classList.contains("closing")) return root.firstElementChild === back && (root.innerHTML = "");
    // خروج حاسم في 0.2ث، ولا نمسح نافذة جديدة فُتحت في أثنائه
    back.classList.add("closing");
    setTimeout(() => root.firstElementChild === back && (root.innerHTML = ""), 190);
  };
  const onKey = (e) => e.key === "Escape" && !opts.locked && close();
  document.addEventListener("keydown", onKey);
  back.addEventListener("click", (e) => e.target === back && !opts.locked && close());
  root.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  onMount?.(root.querySelector(".modal"), close);
  return close;
}
function confirmBox(title, text, okLabel = "تأكيد", danger = false) {
  return new Promise((resolve) => {
    let answered = false;
    openModal(
      `<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
       <div class="row" style="justify-content:flex-end;margin-top:18px">
         <button class="btn btn-ghost" data-close>إلغاء</button>
         <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="okb">${esc(okLabel)}</button></div>`,
      (m, close) => {
        $("#okb", m).onclick = () => {
          answered = true;
          close();
          resolve(true);
        };
        const obs = new MutationObserver(() => {
          if (!document.body.contains(m)) {
            obs.disconnect();
            if (!answered) resolve(false);
          }
        });
        obs.observe($("#modal-root"), { childList: true });
      },
    );
  });
}

async function copyText(text, msg = "تم النسخ") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(msg);
}
async function shareRoom(room) {
  const url = `${APP_URL}?join=${room.code}`;
  const text = `انضم إلى غرفة القراءة «${room.name}» في الأنِيس لقراءة كتاب «${room.book?.title || ""}»\nرمز الغرفة: ${room.code}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "الأنِيس", text, url });
      return;
    } catch (e) {
      if (e?.name === "AbortError") return;
    }
  }
  copyText(`${text}\n${url}`, "نُسخت دعوة الانضمام");
}

function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    btn.dataset.label = btn.innerHTML;
    btn.innerHTML = `<span class="spin"></span>${label ? " " + esc(label) : ""}`;
    btn.disabled = true;
  } else {
    btn.innerHTML = btn.dataset.label || btn.innerHTML;
    btn.disabled = false;
  }
}

const AV_COLORS = [
  ["#1d524d", "#0c2a29"],
  ["#5b4a1c", "#2e2509"],
  ["#2d4a6b", "#14263b"],
  ["#5a2f45", "#2c1522"],
  ["#2f5a3a", "#14301d"],
  ["#6b3a22", "#351a0c"],
];
function avatar(name, cls = "") {
  const n = String(name || "؟").trim();
  let h = 0;
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = AV_COLORS[h % AV_COLORS.length];
  return `<span class="av ${cls}" style="background:linear-gradient(150deg,${a},${b})">${esc(n[0])}</span>`;
}

/* أغلفة الكتب المطبوعة (من ملفات PDF في تراث/الشاملة) */
let COVERS = {};
async function loadCovers() {
  try {
    COVERS = await (await fetch("covers-map.json?v=4")).json();
  } catch {}
}
const shIdOf = (o = {}) => +(o.shamelaId || o.shamela?.id || o.book?.shamela?.id || /^sh(\d+)$/.exec(o.libCover || o.id || o.book?.libId || o.libId || "")?.[1]) || 0;
// القيمة 0: غلاف الكتاب نفسه، رقم موجب: غلاف طبعة أخرى، و‎-1: صفحة العنوان (عند عدم وجود غلاف)
const printedCover = (id) => {
  const v = id ? COVERS[id] : undefined;
  if (v === undefined) return null;
  return v === -1 ? `covers/tp/${id}.webp` : `covers/${v || id}.webp`;
};

// الغلاف المرفوع يصل من قاعدة البيانات نصاً: لا يدخل الصفحة إلا إن كان صورة مضمّنة فعلاً
const coverSrc = (v) => (typeof v === "string" && /^data:image\/(webp|png|jpe?g|gif|avif);base64,[A-Za-z0-9+/=\s]+$/.test(v) ? v : null);
function coverHTML(room, cls = "") {
  const title = room.book?.title || room.title || room.name || "";
  const sid = shIdOf(room);
  const src = coverSrc(room.coverV) || printedCover(sid);
  return `<div class="cover ${cls}">${
    src
      ? `<img src="${src}" alt="غلاف ${esc(title)}" loading="lazy" />`
      : genCoverInner(title, room.book?.author || room.author || "", sid || title)
  }</div>`;
}

let ringN = 0;
function ring(percent, label = "إنجازي", light = false, size = 112) {
  const gid = "rg" + ++ringN;
  const r = 46,
    c = 2 * Math.PI * r,
    off = c * (1 - Math.min(100, Math.max(0, percent)) / 100);
  return `<div class="ring ${light ? "light" : ""}" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 108 108"><defs><linearGradient id="${gid}" x1="0" x2="1"><stop offset="0" stop-color="#f0cf85"/><stop offset="1" stop-color="#d9ad52"/></linearGradient></defs>
    <circle class="bg" cx="54" cy="54" r="${r}" fill="none" stroke-width="9"/>
    <circle class="fg" cx="54" cy="54" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="9" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>
    <div class="lbl"><b>${percent}%</b><span>${esc(label)}</span></div></div>`;
}

function verseHTML(v) {
  return `<div class="verse">${v.v.map(([a, b]) => `<p><span class="h">${esc(a)}</span><span class="h">${esc(b)}</span></p>`).join("")}<cite>${esc(v.by)}${v.src ? ` <small>(${esc(v.src)})</small>` : ""}</cite></div>`;
}
// قطع قصيرة عن الكتاب والعلم للمواضع الضيقة، كاملةً دون بتر
const BOOK_VERSES = VERSES.filter((x) => (x.topic === "book" || x.topic === "ilm") && x.v.length <= 2);
// موضوع لكل يوم: أبيات بتمامها وقول من الموضوع نفسه، وزر «غيرها» ينتقل إلى موضوع آخر
function inspireHTML(shift = 0) {
  const { topic, verse, quote: q } = dailyPair(shift, state.user ? tracker.cfg.get().hideQ : []);
  return `<section class="inspire2 card" data-shift="${shift}">
    <div class="in-h"><h3>${esc(TOPICS[topic])}</h3><button class="btn btn-ghost btn-sm" data-inspire>غيرها ${I.next}</button></div>
    <div class="in-b">${verseHTML(verse)}
    <div class="in-q"><p class="quote">${esc(q.t)}</p><div class="quote-by">${esc(q.by)}${q.src ? ` <span class="muted" style="font-weight:500">(${esc(q.src)})</span>` : ""}</div></div></div>
  </section>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-inspire]"), box = b?.closest(".inspire2");
  if (!box) return;
  const t = document.createElement("template");
  t.innerHTML = inspireHTML(Number(box.dataset.shift) + 1);
  const el = t.content.firstElementChild;
  el.classList.add("in-new");
  box.replaceWith(el);
  el.querySelector("[data-inspire]").focus({ preventScroll: true });
});

function topbar() {
  const u = state.user;
  return `<header class="topbar"><div class="wrap">
    <a class="brand" href="#/"><img class="brand-mark" src="brand/mark.svg" alt="" /><img class="brand-word" src="brand/word.svg" alt="الأنِيس" /><small>رفيقك في القراءة</small></a>
    ${u && !state.demo ? `<div class="row" style="gap:8px;flex-wrap:nowrap">${state.isSiteAdmin ? `<a class="btn btn-on-dark btn-sm" href="#/admin" title="لوحة مدير الموقع">${ic("shield-check")} <span class="hide-sm">لوحة المدير</span></a>` : ""}<button class="user-chip" data-act="profile" aria-label="الحساب"><span>${esc(firstName(u.displayName))}</span>${avatar(u.displayName)}</button></div>` : state.guest ? `<div class="row" style="gap:8px;flex-wrap:nowrap"><span class="guest-badge">ضيف</span><button class="btn btn-gold btn-sm" data-act="signin">دخول / تسجيل</button></div>` : ""}
  </div></header>`;
}
const footer = () => `<footer class="footer"><img src="icons/icon-192.png" alt="الأنِيس" class="foot-logo" loading="lazy" /><div style="margin-top:6px">«وخيرُ جليسٍ في الزمانِ كتابُ» — المتنبي</div></footer>`;

/* ================= التوجيه ================= */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!state.token && state.guest) {
    // روابط تحتاج حساباً: نافذة دعوة بدل الانتقال
    const a = e.target.closest('a[href^="#/"]');
    const seg = a?.getAttribute("href").slice(2).split(/[/?]/)[0];
    if (a && GUEST_REASONS[seg] && !guestCanSee(a.getAttribute("href").slice(2).split("?")[0].split("/"))) {
      e.preventDefault();
      return askSignup(GUEST_REASONS[seg], a.getAttribute("href"));
    }
  }
  if (!el || !app.contains(el) && !$("#modal-root").contains(el)) return;
  if (!state.token && GUEST_BLOCK[el?.dataset.act]) {
    e.preventDefault();
    return askSignup(GUEST_BLOCK[el.dataset.act]);
  }
  const fn = actions[el.dataset.act] || globalActions[el.dataset.act];
  if (fn) {
    e.preventDefault();
    fn(el, e);
  }
});
/* ================= الحركة العامة ================= */
// دخول متتابع للبطاقات الظاهرة فقط، بتأخير لا يتجاوز 0.4ث حتى لا يبطئ التصفح
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const STAGGER_SEL = ".home-hero, .card, .stat, .feature, .mini, .cat-tile, .authors-grid > *, .alert, .section-title";
function staggerIn(root) {
  if (reducedMotion()) return;
  if (state.still) return void (state.still = false); // إعادة رسم في مكانها: بلا حركة دخول
  const vh = innerHeight;
  let i = 0;
  for (const el of root.querySelectorAll(STAGGER_SEL)) {
    if (el.closest(".trk-panel, .modal, .st") || el.parentElement.closest(".card")) continue;
    const r = el.getBoundingClientRect();
    if (r.top > vh || r.bottom < 0 || !r.height) continue;
    el.style.animationDelay = Math.min(i++ * 42, 400) + "ms";
    el.classList.add("st");
    const end = (e) => { if (e.animationName !== "stLand") return; el.removeEventListener("animationend", end); el.classList.remove("st"); el.style.animationDelay = ""; };
    el.addEventListener("animationend", end);
    if (i > 24) break;
  }
}
new MutationObserver(() => staggerIn(app)).observe(app, { childList: true });
// حبر يتسع من موضع الضغط
document.addEventListener("pointerdown", (e) => {
  sfx.preload();
  const b = e.target.closest(".btn, .bottom-nav a, .seg button, .trk-tabs a, .tpl, .wk-chip, .user-chip");
  if (!b || reducedMotion() || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement("span");
  s.className = "ink";
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 600);
}, { passive: true });
function shake(el) {
  if (!el || reducedMotion()) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
  el.addEventListener("animationend", () => el.classList.remove("shake"), { once: true });
}

const GUEST_REASONS = {
  new: "سجّل حسابك لتبدأ قراءتك وتحفظ تقدّمك",
  room: "سجّل حسابك لتدخل الغرفة",
  rooms: "سجّل حسابك لتنشئ غرفة أو تدخل غرفة صحبتك",
  books: "سجّل حسابك لتظهر لك كتبك وقراءاتك",
  track: "سجّل حسابك لتتابع عاداتك وأهدافك وسلسلة أيامك",
  admin: "هذه الصفحة لمدير الموقع",
  notify: "سجّل حسابك لتضبط تذكيراتك ورسائلك",
  join: "سجّل حسابك لتنضم إلى الغرفة",
};
// إجراءات تحتاج حساباً: تظهر للضيف نافذة تدعوه للتسجيل
// الاسم الأول، مع إبقاء الكنى والأسماء المركبة كاملة (أبو عمر، عبد الله)
const firstName = (n) => {
  const w = String(n || "").trim().split(/\s+/);
  return /^(أبو|ابو|أم|ام|ابن|بن|عبد|أبا|آل)$/.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0];
};
const booksWord = (n) => (n === 1 ? "كتاب واحد" : n === 2 ? "كتابان" : `${num(n)} ${n % 100 >= 3 && n % 100 <= 10 ? "كتب" : n % 100 >= 11 ? "كتاباً" : "كتاب"}`);
const GUEST_BLOCK = { shelfset: "سجّل حسابك لتضيف الكتاب إلى كتبي", editlib: "سجّل حسابك لتعديل بيانات الكتاب", addbook: "سجّل حسابك لتضيف كتاباً", join: "سجّل حسابك لتنضم إلى غرفة برمز", newroom: "سجّل حسابك لتنشئ غرفة قراءة" };
/* ================= ما يراه الضيف: غرف ومتابعة للعرض =================
   صفحات الموقع نفسها ببيانات توضيحية من showcase.js. التصفح مفتوح، وكل تسجيل أو تعديل يدعوه لإنشاء حساب */
const showcase = createShowcase({ S, roomSummary });
const guestCanSee = ([a, b, c]) => a === "rooms" || a === "track" || a === "widget" || (a === "room" && !c && showcase.has(b));
function enterShow() {
  state.demo = showcase;
  state.user = showcase.user;
  state.rooms = showcase.summaries();
  document.documentElement.dataset.demo = "1";
}
function leaveShow() {
  if (!state.demo) return;
  state.demo = state.user = state.rooms = state.room = state.notes = null;
  delete document.documentElement.dataset.demo;
}
// بعد التسجيل يعود إلى الصفحة نفسها، إلا الغرفة التوضيحية فيعود إلى غرفه
const afterHash = () => (location.hash.startsWith("#/room/") && state.demo ? "#/rooms" : location.hash);
const SHOW_ACT = new Set(["meetics", "tab", "gotoTab", "filter", "nfilter", "badges", "report", "msg", "fincard", "read", "intro", "signin", "signup"]);
const SHOW_T = new Set(["habinfo", "qf", "qmore", "copyq", "shareq", "gplant", "gview", "gmon", "gzoom", "gopen"]);
const SHOW_WHY = [
  [/^(add|share|copycode|lock|duties|kick|member|csv|unban|ask|join)$/, "سجّل حسابك لتنشئ غرفتك وتدعو صحبتك برمزها"],
  [/^(postnote|like|answer|sharenote|delnote)$/, "سجّل حسابك لتكتب فوائدك ويراها رفقتك"],
  [/^(rsvp|vote|revote|meet|poll|pollend|gdel|meettell)$/, "سجّل حسابك لتحضر لقاءات غرفتك وتصوّت على كتابها القادم"],
  [/^session$/, "سجّل حسابك لتبدأ جلسة قراءة بمؤقت"],
  [/goal|^ginc$|^gdec$|^step$/, "سجّل حسابك لتكتب أهدافك وتراها تتقدم"],
  [/^ch(new|edit|reset)$/, "سجّل حسابك لتبدأ تحدي التسعين يوماً"],
  [/^(newhab|pickadd|pickopen|pack|tpl|edithab)$/, "سجّل حسابك لتختار عاداتك وتتابعها كل يوم"],
  [/^(focus|gshare)$/, "سجّل حسابك ليبدأ بستانك وينمو مع إنجازك"],
  [/^widget$/, "سجّل حسابك ليصل وردك وعاداتك إلى شاشتك الرئيسية"],
  [/^(newq|editq|hideq|fav|delq)$/, "سجّل حسابك لتحفظ ما يعجبك من المختارات"],
];
const whyShow = (k = "") => SHOW_WHY.find(([re]) => re.test(k))?.[1] || (location.hash.startsWith("#/track") || k === "habtick" ? "سجّل حسابك لتسجّل عاداتك ويبقى سجلك محفوظاً" : "سجّل حسابك لتسجّل أورادك ويُحفظ تقدّمك");
function showGate(e) {
  const t = e.target;
  if (!state.demo || !t.closest?.("#app, #modal-root")) return;
  if (t.closest("[data-go], [data-close], summary, [data-inspire], .pick, #q-find, .trk-tabs, .wg-kinds, .wg-skins")) return;
  const ctl = t.closest("[data-act], [data-t], button, label, input, select, textarea, form"), a = t.closest("a[href]");
  if (a && !ctl?.dataset.act && !ctl?.dataset.t) return; // الروابط يحكمها guestCanSee
  // حقول الكتابة لا تستقبل اللمس في العرض، فنعرف لمسها من موضعه
  const over = !ctl && e.type === "click" && $$("input, select, textarea", t).some((x) => { const r = x.getBoundingClientRect(); return x.id !== "q-find" && !x.closest(".pick") && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  if (!ctl && !over) return;
  const act = ctl?.closest("[data-act]")?.dataset.act, k = ctl?.closest("[data-t]")?.dataset.t || ctl?.closest("[data-w]") && "widget";
  if (SHOW_ACT.has(act) || (!act && SHOW_T.has(k))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  document.activeElement?.blur?.();
  askSignup(whyShow(act || k));
}
for (const ev of ["click", "change", "submit"]) document.addEventListener(ev, showGate, true);
const demoNote = (k) => !state.demo ? "" : `<div class="demo-note">${ic("sparkles", 20)}<span>${{
  rooms: "هذه غرف توضيحية للعرض، والأسماء فيها للمثال. ادخلها وتصفّحها كما تشاء.",
  room: "غرفة توضيحية للعرض، والأسماء فيها للمثال. تنقّل بين تبويباتها كما تشاء.",
  widget: "هذه المعاينات من متابعة توضيحية. سجّل حسابك ليظهر فيها وردك وعاداتك.",
  track: "متابعة توضيحية لستة أسابيع. تصفّح التبويبات، واضغط أي عادة لترى تفاصيلها.",
}[k]}</span></div>`;
const demoEnd = (k) => !state.demo ? "" : `<section class="card demo-end">${pic(k === "track" ? "checklist" : "reading", 64)}<div><h3>${k === "track" ? "ابدأ متابعتك أنت" : "اقرأ مع صحبتك"}</h3>
  <p>${k === "track" ? "ابدأ بعادة واحدة صغيرة، ويبقى سجلك محفوظاً في حسابك على كل أجهزتك." : "اختر كتاباً وحدّد أيامكم، فيقسّم الأنِيس الورد عليكم، وتدعوهم برمز واحد."}</p></div>
  <button class="btn btn-gold" data-act="signup">أنشئ حسابك مجاناً</button></section>`;

function askSignup(reason, after = "") {
  openModal(`<h2 style="display:flex;align-items:center;gap:8px">${I.key} يلزم حساب</h2>
    <p style="margin:0 0 16px">${esc(reason)}. التسجيل يأخذ نصف دقيقة: اسمك واسم مستخدم وكلمة مرور.</p>
    <div class="row" style="gap:8px"><button class="btn btn-gold" data-go="register">${I.plus} إنشاء حساب</button><button class="btn btn-ghost" data-go="login">لدي حساب</button><button class="btn btn-ghost" data-close style="margin-inline-start:auto">لاحقاً</button></div>`,
    (m, close) => m.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => {
      if (after || state.demo) sessionStorage.setItem("anees.after", after || afterHash());
      else if (!sessionStorage.getItem("anees.after")) sessionStorage.setItem("anees.after", location.hash);
      close();
      renderAuth(b.dataset.go, reason);
    })),
  );
}
const globalActions = {
  intro: () => playIntro("site"),
  signin: () => {
    sessionStorage.setItem("anees.after", afterHash());
    renderAuth("login");
  },
  signup: () => {
    sessionStorage.setItem("anees.after", afterHash());
    renderAuth("register");
  },
  guest: () => {
    state.guest = true;
    LS.set("guest", true);
    toast("أهلاً بك ضيفاً، تصفّح كما تشاء");
    navigate("#/");
  },
  profile: () => openProfile(),
};

// كل شاشة جديدة تبدأ من أعلاها
let lastPath = "";
window.addEventListener("hashchange", () => {
  const p = location.hash.split("?")[0];
  if (p !== lastPath) window.scrollTo(0, 0);
  lastPath = p;
  router();
});
// التطبيق المثبّت يبقى في الذاكرة أياماً: إن تغيّر اليوم أو طال الغياب نعيد رسم الصفحة
let seenDay = S.todayISO();
function freshDay() {
  if (document.hidden || seenDay === S.todayISO() || $("#modal-root").innerHTML || $(".reader, .ses, .intro") || /TEXTAREA|INPUT/.test(document.activeElement?.tagName)) return;
  seenDay = S.todayISO();
  router();
}
document.addEventListener("visibilitychange", freshDay);
setInterval(freshDay, 60_000);
const tracker = createTracker({
  $, $$, esc, toast, openModal, confirmBox, topbar, navBar, footer, I, S, state, LS, sfx, hijri, fWeekday, fFull, app, WEEKDAYS,
  bcall: backend,
  push: {
    supported: () => pushSupported(),
    iosNeedsInstall: () => !pushSupported() && isIOS() && !isStandalone(),
    status: () => api("push/status"),
    localSub: async () => { try { return !!(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()); } catch { return false; } },
    enable: () => enablePush(undefined, { readOnIfNew: true }),
    test: () => api("push/test", { method: "POST" }),
  },
  notifySummary: () => notify.summary(),
  loadRooms: async () => {
    const r = await api("me");
    state.rooms = r.rooms;
    if (!state.demo) LS.set("rooms", state.rooms);
  },
  demoNote: (k) => demoNote(k), demoEnd: (k) => demoEnd(k),
  changed: () => widget.queue(),
  share: (o) => insights.shareCard(o), rerender: () => insights.redrawHome(),
  // اسم الشهر الميلادي وما يقابله بالهجري
  monthName: (k) => { const [y, m] = k.split("-").map(Number), h = (d) => hijri(d).replace(/^\S+\s/, ""), a = h(`${k}-01`), b = h(`${k}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`); return [fMonth.format(D(`${k}-01`)), a === b ? a : `${a} – ${b}`]; },
});
const widget = createWidget({
  $, $$, esc, toast, confirmBox, topbar, navBar, footer, I, state, LS, sfx, app, tracker, api, copyText,
  demoNote: (k) => demoNote(k), demoEnd: (k) => demoEnd(k),
  hijriDay: () => `${fWeekday.format(new Date())} ${hijri(S.todayISO())}`,
  loadRooms: async () => { state.rooms = (await api("me")).rooms; if (!state.demo) LS.set("rooms", state.rooms); },
});
const notify = createNotify({
  $, $$, esc, toast, topbar, navBar, footer, I, S, state, LS, sfx, app, WEEKDAYS, downloadICS, cfg: tracker.cfg, push: tracker.push,
  loadRooms: async () => { state.rooms = (await api("me")).rooms; if (!state.demo) LS.set("rooms", state.rooms); },
});
notify.start();
const intro = createIntro({ $, LS, sfx, reducedMotion: () => reducedMotion() });
const reading = createReading({
  $, esc, LS, S, I, sfx, toast, openModal, copyText, tracker, coverHTML, hijri, fFull, D, num, pagesWord, daysWord,
  redraw: () => (state.room && location.hash.startsWith("#/room/") ? drawRoom(false) : router()),
});
const insights = createInsights({
  $, $$, esc, LS, S, I, app, state, api, toast, openModal, confirmBox, copyText, setBusy, topbar, footer, navBar, tracker, sfx, hijri, D, num, plural, pagesWord, daysWord, mins: reading.mins, WEEKDAYS, fWeekday, fFull, fDayMonth, fMonth,
  loadRooms: async () => { state.rooms = (await api("me")).rooms; LS.set("rooms", state.rooms); },
  redrawHome: () => { if ((location.hash === "" || location.hash === "#/") && !$("#modal-root").innerHTML && $(".home-hero.desk")) router(); },
});
const gather = createGather({ LS, $, $$, esc, S, I, state, api, toast, openModal, confirmBox, copyText, setBusy, sfx, hijri, D, plural, daysWord, fWeekday, fFull, redraw: () => drawRoom(false), redrawHome: () => insights.redrawHome() });
// الشرح عند أول دخول، وعند أول فتح للمتابعة. القادم برابط دعوة يدخل غرفته أولاً، ويراه حين يعود إلى «اليوم»
function maybeIntro(kind) {
  if (intro.seen(kind) || intro.isOpen() || sessionStorage.getItem("anees.join")) return;
  const go = () => {
    if (intro.seen(kind) || $("#modal-root").innerHTML) return;
    if (kind === "track" ? !location.hash.startsWith("#/track") : location.hash.length > 2) return;
    playIntro(kind);
  };
  const wait = () => ($("#splash") ? setTimeout(wait, 250) : go());
  setTimeout(wait, 350);
}
function playIntro(kind) {
  const fresh = kind === "track" && !tracker.hasHabits();
  intro.show(kind, kind === "track"
    ? { cta: fresh ? "اختر عاداتي" : "إلى المتابعة", onDone: () => navigate(fresh ? "#/track/habits" : "#/track") }
    : { cta: state.token ? "إلى وِرد اليوم" : "ابدأ الآن", onDone: () => state.token && navigate("#/") });
}
// ردّ وصل بعد أن غادر القارئ الصفحة لا يُرسم فوق ما انتقل إليه
const here = () => { const h = location.hash; return () => location.hash === h; };
function navigate(h) {
  if (location.hash === h || (h === "#/" && !location.hash)) router();
  else location.hash = h;
}
function router() {
  clearInterval(state.poll);
  unwatchRoom();
  $("#modal-root").innerHTML = "";
  actions = {};
  const [path, query] = (location.hash.slice(1) || "/").split("?");
  state.query = new URLSearchParams(query || "");
  const parts = path.split("/").filter(Boolean);
  if (!state.token) {
    // الضيف: يتصفح الرئيسية والمكتبة، ويرى غرفاً ومتابعة توضيحية، وما عداها يطلب التسجيل
    if (!parts[0]) maybeIntro("site");
    const invited = !!sessionStorage.getItem("anees.join");
    if (state.guest && !(invited && !parts[0]) && (!parts[0] || guestCanSee(parts))) {
      enterShow();
      if (!parts[0]) return renderGuestHome();
      if (parts[0] === "rooms") return renderRooms();
      if (parts[0] === "room") return renderRoom(parts[1]);
      if (parts[0] === "widget") return widget.render();
      return maybeIntro("track"), tracker.render(parts[1]);
    }
    leaveShow();
    if (state.guest && parts[0] === "library") return parts[1] ? renderLibBook(parts[1]) : renderLibrary();
    if (state.guest && !invited) {
      sessionStorage.setItem("anees.after", location.hash);
      return renderAuth("register", GUEST_REASONS[parts[0]] || "سجّل حسابك لتكمل");
    }
    return renderAuth();
  }
  if (parts[0] === "room" && parts[1]) return parts[2] === "edit" ? renderWizard(parts[1]) : renderRoom(parts[1]);
  if (parts[0] === "new") return renderWizard(null, parts[1] === "personal");
  if (parts[0] === "books") return renderBooks();
  if (parts[0] === "stats") return insights.renderStats();
  if (parts[0] === "notebook") return insights.renderNotebook();
  if (parts[0] === "rooms") return renderRooms();
  if (parts[0] === "track") return maybeIntro("track"), tracker.render(parts[1]);
  if (parts[0] === "library") return parts[1] ? renderLibBook(parts[1]) : renderLibrary();
  if (parts[0] === "notify") return notify.render();
  if (parts[0] === "widget") return widget.render();
  if (parts[0] === "admin") return renderAdmin();
  maybeIntro("site");
  return renderHome();
}

/* ================= الدخول والتسجيل ================= */
function renderAuth(mode = "", reason = "") {
  leaveShow();
  const v = pickDaily(BOOK_VERSES);
  const pendingJoin = sessionStorage.getItem("anees.join");
  // الضيف القادم برابط دعوة جديد غالباً: نبدأ بالتسجيل، إلا إن سبق له الدخول من هذا الجهاز
  mode ||= pendingJoin && !LS.get("lastUser") ? "register" : "login";
  app.innerHTML = `<div class="auth view ${pendingJoin ? "invited" : ""}">
    <section class="auth-hero">
      <div>
        <img src="brand/logo.svg" alt="الأنِيس" class="logo-full auth-logo" />
        <div class="tagline">رفيقك في القراءة الجماعية — اقرأ مع صحبتك، وتابع إنجازك يوماً بيوم</div>
      </div>
      <div class="big-verse"><span class="h">أعزُّ مكانٍ في الدُّنا سَرْجُ سابحٍ</span><span class="h">وخيرُ جليسٍ في الزمانِ كتابُ</span><cite>— المتنبي</cite></div>
      <div class="features">
        <div class="feature"><b>${I.key}</b>غرف قراءة برمز خاص</div>
        <div class="feature"><b>${I.spark}</b>تقسيم ذكي للصفحات والفهرس</div>
        <div class="feature"><b>${I.users}</b>متابعة تحفّز ولا تُحرج</div>
        <div class="feature"><b>${I.cal}</b>مراعاة الإجازات وأيام الراحة</div>
      </div>
    </section>
    <section class="auth-side">
      <div class="card auth-card stack">
        <div>
          ${pendingJoin ? `<div class="invite-note">${I.users}<span>دُعيت إلى غرفة قراءة، رمزها <b dir="ltr">${esc(pendingJoin)}</b></span></div>` : ""}
          <h2 style="margin:0 0 4px">${mode === "login" ? (pendingJoin ? "ادخل لتنضم" : "أهلاً بعودتك") : pendingJoin ? "أنشئ حسابك لتنضم" : "أنشئ حسابك"}</h2>
          <div class="muted tiny">${reason ? `<b style="color:var(--strong)">${esc(reason)}</b>` : pendingJoin ? "نصف دقيقة وتدخل الغرفة مباشرة" : "بياناتك محفوظة وتصل إليها من أي جهاز"}</div>
        </div>
        <div class="seg" role="tablist">
          <button class="${mode === "login" ? "on" : ""}" data-act="mode" data-m="login">تسجيل الدخول</button>
          <button class="${mode === "register" ? "on" : ""}" data-act="mode" data-m="register">حساب جديد</button>
        </div>
        <button class="btn btn-google btn-block" data-act="google" type="button">${GOOGLE_G} ${mode === "login" ? "الدخول بحساب Google" : "التسجيل بحساب Google"}</button>
        <div class="or-line"><span>أو ${mode === "login" ? "بالبريد أو اسم المستخدم" : "بكلمة مرور"}</span></div>
        <form id="authf" class="stack" autocomplete="on">
          ${mode === "register" ? `<label class="field"><span>اسمك الكامل</span><input class="input" name="displayName" required maxlength="60" placeholder="يظهر للمشاركين في الغرفة" autocomplete="name"></label>
          <label class="field"><span>البريد الإلكتروني <small class="muted">(اختياري: تدخل به وتستعيد كلمة المرور)</small></span><input class="input" name="email" type="email" maxlength="120" placeholder="name@example.com" autocomplete="email" dir="ltr"></label>` : ""}
          <label class="field"><span>${mode === "login" ? "البريد أو اسم المستخدم" : "اسم المستخدم"}</span><input class="input" name="username" required minlength="3" maxlength="${mode === "login" ? 120 : 30}" value="${esc(mode === "login" ? LS.get("lastLogin", LS.get("lastUser", "")) : "")}" placeholder="${mode === "login" ? "name@example.com أو mohammed" : "مثال: mohammed"}" autocomplete="username" autocapitalize="off" dir="auto"></label>
          <label class="field"><span>كلمة المرور</span><input class="input" name="password" type="password" required minlength="6" placeholder="6 خانات على الأقل" autocomplete="${mode === "login" ? "current-password" : "new-password"}"></label>
          <button class="btn btn-primary btn-block" type="submit" style="padding:14px">${mode === "login" ? "دخول" : "إنشاء الحساب"}</button>
          ${mode === "login" ? `<button class="link-btn tiny" type="button" data-act="forgot">نسيت كلمة المرور؟</button>` : ""}
        </form>
        <div class="or-line"><span>أو</span></div>
        <button class="btn btn-ghost btn-block" data-act="guest" type="button">${I.library} ${state.guest ? "متابعة التصفح كضيف" : "تصفّح كضيف"}</button>
        <div class="muted tiny" style="text-align:center;margin-top:-6px">ترى غرفة قراءة ومتابعة عادات من الداخل، وتتصفح المكتبة، وتسجّل متى أردت</div>
        <div class="auth-verse">${verseHTML(v)}</div>
      </div>
    </section>
  </div>`;
  actions.mode = (el) => renderAuth(el.dataset.m, reason);
  actions.google = async (el) => {
    setBusy(el, true);
    try {
      const r = await googleSignIn();
      if (r.redirect) return;
      authDone(r, true);
    } catch (err) {
      if (err.status !== 499) toast(err.message, true, 4000);
      setBusy(el, false);
    }
  };
  actions.forgot = () => forgotPassword($("#authf [name=username]").value.trim());
  $("#authf").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const btn = e.target.querySelector("button[type=submit]");
    setBusy(btn, true);
    try {
      const r = await api(mode === "login" ? "auth/login" : "auth/register", { method: "POST", body: fd });
      if (mode === "login") LS.set("lastLogin", String(fd.username || "").trim());
      authDone(r, mode === "login");
    } catch (err) {
      toast(err.message, true, 4000);
      setBusy(btn, false);
    }
  };
}
// شعار Google بألوانه الرسمية
const GOOGLE_G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
// بعد نجاح الدخول أو التسجيل: إكمال الملف إن لزم ثم المتابعة
function authDone(r, isLogin) {
  if (r.needProfile) return completeProfile(r);
  saveAuth(r.token, r.user);
  if (r.mustChange) sessionStorage.setItem("anees.mustChange", "1");
  toast(isLogin ? `مرحباً ${firstName(r.user.displayName)}` : "أهلاً بك في الأنِيس");
  const after = sessionStorage.getItem("anees.after");
  sessionStorage.removeItem("anees.after");
  if (after && after !== location.hash) navigate(after);
  else router();
}
function completeProfile(r) {
  openModal(
    `<h2 style="display:flex;align-items:center;gap:8px">${I.key} خطوة أخيرة</h2>
     <p class="muted tiny" style="margin:0 0 12px">دخلت بـ <b dir="ltr">${esc(r.email || "")}</b>. اختر اسم مستخدم يعرفك به أصحابك في الغرف، واسماً يظهر لهم.</p>
     <form id="cpf" class="stack">
       <label class="field"><span>اسمك الكامل</span><input class="input" name="displayName" required maxlength="60" value="${esc(r.displayName || "")}" autocomplete="name"></label>
       <label class="field"><span>اسم المستخدم</span><input class="input" name="username" required minlength="3" maxlength="30" value="${esc(r.suggest || "")}" placeholder="مثال: mohammed" autocapitalize="off" dir="ltr"></label>
       <div class="row" style="gap:8px"><button type="button" class="btn btn-ghost" id="cp-x">إلغاء</button><span style="flex:1"></span><button class="btn btn-primary">ابدأ</button></div>
     </form>`,
    (m, close) => {
      $("#cp-x", m).onclick = () => { cancelProfile(); close(); };
      $("#cpf", m).onsubmit = async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector(".btn-primary");
        setBusy(btn, true);
        try {
          const x = await api("auth/profile", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
          close();
          authDone(x, false);
        } catch (err) {
          toast(err.message, true, 4000);
          setBusy(btn, false);
        }
      };
    },
  );
}
function forgotPassword(pre = "") {
  openModal(
    `<h2>استعادة كلمة المرور</h2>
     <p class="muted tiny" style="margin:0 0 12px">نرسل رابط تعيين كلمة مرور جديدة إلى بريدك. هذا للحسابات المسجّلة ببريد إلكتروني؛ أما من سجّل باسم مستخدم فقط فيتواصل مع مدير الموقع.</p>
     <form id="fgf" class="stack"><input class="input" type="email" name="email" required dir="ltr" placeholder="name@example.com" value="${esc(/@/.test(pre) ? pre : "")}" autocomplete="email">
     <button class="btn btn-primary">أرسل الرابط</button></form>`,
    (m, close) => {
      $("#fgf", m).onsubmit = async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector("button");
        setBusy(btn, true);
        try {
          await api("auth/reset", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
          close();
          toast("إن كان البريد مسجّلاً فسيصلك الرابط خلال دقائق", false, 4500);
        } catch (err) {
          toast(err.message, true);
          setBusy(btn, false);
        }
      };
    },
  );
}

/* ================= الرئيسية ================= */
function roomCard(r) {
  const u = state.user;
  return `<a class="card room-card" href="#/room/${esc(r.code)}">${coverHTML(r)}
    <div class="info"><h3>${esc(r.name)}</h3><div class="book">${esc(r.book?.title)}${r.book?.author ? " — " + esc(r.book.author) : ""}</div>
    <div class="row between tiny" style="margin-top:6px"><b>إنجازي ${r.myPercent}%</b>${r.paused ? `<span class="badge soft">مؤجّل</span>` : r.private ? `<span class="badge soft">فردية</span>` : r.owner === u.username ? `<span class="badge">المنشئ</span>` : r.isAdmin ? `<span class="badge">مشرف</span>` : ""}</div>
    <div class="bar"><i style="width:${r.myPercent}%"></i></div>
    <div class="meta">${r.private ? "" : `<span>${I.users.replace('width="18" height="18"', 'width="14" height="14"')} ${r.memberCount ?? "-"}</span>`}<span>${num(r.totalPages)} صفحة</span><span>${daysWord(r.days)}</span></div></div></a>`;
}

function navBar(active) {
  const items = [
    ["home", "#/", "اليوم", I.today],
    ["rooms", "#/rooms", "غرفي", I.users],
    ["track", "#/track", "المتابعة", I.target],
    ["books", state.token ? "#/books" : "#/library", "الكتب", I.library],
  ];
  if (active === "library") active = "books";
  return `<nav class="bottom-nav" aria-label="التنقل">${items
    .map(([k, h, l, ic]) => `<a href="${h}" class="${active === k ? "on" : ""}" ${active === k ? 'aria-current="page"' : ""}>${ic}<span>${l}</span></a>`)
    .join("")}</nav>`;
}

// قسم الكتب: رفوفي والمكتبة في مكان واحد
const booksTabs = (on) => (state.token ? `<nav class="seg bk-tabs" aria-label="قسم الكتب"><a href="#/books" class="${on === "mine" ? "on" : ""}" ${on === "mine" ? 'aria-current="page"' : ""}>كتبي</a><a href="#/library" class="${on === "lib" ? "on" : ""}" ${on === "lib" ? 'aria-current="page"' : ""}>المكتبة</a></nav>` : "");
/* ---------- غرفي: الغرف الجماعية والقراءات الفردية ---------- */
async function renderRooms() {
  const draw = () => {
    const rooms = state.rooms, by = (f) => (rooms || []).filter(f);
    const groups = by((r) => !r.private), solo = by((r) => r.private);
    const sec = (t, l) => (l.length ? `<div class="section-title"><h2>${t}${l.length > 1 ? ` <small>${l.length}</small>` : ""}</h2></div><div class="rooms">${l.map(roomCard).join("")}</div>` : "");
    const on = (l) => l.filter((r) => r.myPercent < 100 && !r.paused), fin = by((r) => r.myPercent >= 100);
    app.innerHTML = `${topbar()}<main class="wrap view with-nav">
      <div class="pg-head"><h1>غرفي</h1><button class="btn btn-primary" data-act="add">${I.plus} جديد</button></div>
      ${demoNote("rooms")}
      ${rooms === null
        ? `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`
        : !rooms.length
          ? `<div class="card empty"><h3>لا غرف عندك بعد</h3><p class="muted">أنشئ غرفة لصحبتك، أو ادخل برمز أرسله لك المشرف، أو ابدأ قراءة لك وحدك.</p><div class="row" style="justify-content:center;gap:8px"><button class="btn btn-gold" data-act="add">${I.plus} ابدأ الآن</button><button class="btn btn-ghost" data-act="join">${I.key} دخول برمز</button></div></div>`
          : `${sec("غرف القراءة", on(groups))}${sec("قراءاتي الفردية", on(solo))}${sec("أجّلتها", solo.filter((r) => r.paused))}${sec("ختمتها", fin)}`}
      ${demoEnd("rooms")}
    </main>${footer()}${navBar("rooms")}`;
  };
  actions = { add: () => openAdd(), join: () => openJoin() };
  draw();
  try {
    state.rooms = (await api("me")).rooms.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    if (!state.demo) LS.set("rooms", state.rooms);
    if (location.hash.startsWith("#/rooms")) draw();
  } catch (e) {
    toast(e.message, true);
  }
}

function renderGuestHome() {
  const v = pickDaily(BOOK_VERSES), q = pickDaily(QUOTES);
  app.innerHTML = `${topbar()}<main class="wrap view with-nav">
    <section class="home-hero">
      <div class="date">${esc(fWeekday.format(new Date()))} • ${esc(hijri(S.todayISO(), true))}</div>
      <h1>أهلاً بك في الأنِيس</h1>
      <div style="color:rgba(255,255,255,.75)">اقرأ كتاباً مع صحبتك ورداً كل يوم، وتابع عاداتك وأهدافك. تصفّح كما تشاء، وحين تريد أن تبدأ سجّل حساباً مجانياً.</div>
      <div class="home-actions">
        <a class="btn btn-gold" href="#/library">${I.library} تصفّح المكتبة</a>
        <button class="btn btn-on-dark" data-act="signin">${I.key} دخول / تسجيل</button>
        <button class="btn btn-on-dark" data-act="intro">شاهد الفكرة في أقل من دقيقة</button>
      </div>
    </section>
    <div class="section-title"><h2>شاهده من الداخل</h2></div>
    <p class="muted demo-lead">غرفة ومتابعة توضيحيتان بأسماء للمثال. ادخلهما وتصفّح كما تشاء.</p>
    <div class="demo-peek">${roomCard(state.rooms.find((r) => r.code === SHOW.group))}${tracker.homeCard()}</div>
    <div class="section-title"><h2>ماذا تجد في الأنِيس؟</h2></div>
    <div class="guest-grid">
      <div class="card"><b>${I.book} قراءة فردية</b><p>اختر كتاباً وحدّد أيامك، فيقسّم لك الصفحات ويذكّرك بوردك.</p></div>
      <div class="card"><b>${I.users} غرف جماعية</b><p>اقرأ مع صحبتك برمز خاص، وتابعوا إنجاز كل واحد منكم.</p></div>
      <div class="card"><b>${I.library} مكتبة الشاملة</b><p>آلاف الكتب بفهارسها وأغلفتها، وقارئ داخل الموقع.</p></div>
      <div class="card"><b>${I.spark} فوائد وأوسمة</b><p>دوّن فوائد وردك وشاركها، واكسب أوسمة الاستمرار.</p></div>
    </div>
    <div class="card quote-card" style="margin-top:16px">${verseHTML(v)}</div>
    <div class="card quote-card" style="margin-top:12px"><p style="margin:0;font-family:var(--classic);font-size:17px;line-height:1.9">«${esc(q.t)}»</p><div class="muted tiny" style="margin-top:6px">— ${esc(q.by)}</div></div>
  </main>${footer()}${navBar("home")}`;
}

/* ---------- ورد اليوم في الرئيسية ---------- */
const wirdDone = (r) => !!r.recent?.[r.wird?.entry?.date];
function deskWird(r, rest) {
  const rooms = state.rooms || [];
  if (!rooms.length)
    return `<p class="desk-note">اختر كتاباً، وحدّد أيامك، ونقسّم لك الصفحات ورداً لكل يوم.</p>
      <div class="home-actions"><a class="btn btn-gold" href="#/new/personal">${I.book} قراءة فردية</a><a class="btn btn-on-dark" href="#/new">${I.users} غرفة جماعية</a><button class="btn btn-on-dark" data-act="join">${I.key} دخول برمز</button></div>`;
  if (!r) {
    const nx = rooms.filter((x) => x.wird?.next).sort((a, b) => a.wird.next.date.localeCompare(b.wird.next.date))[0];
    return `<div class="desk-rest"><b>${nx || rooms.some((x) => x.paused) ? "لا ورد عليك اليوم" : "أتممت أورادك كلها"}</b><span>${nx ? `القادم ${esc(fWeekday.format(D(nx.wird.next.date)))}: ${esc(nx.book?.title || nx.name)}، ص ${nx.wird.next.from} – ${nx.wird.next.to}` : rooms.some((x) => x.paused) ? `كتابك المؤجّل ينتظرك متى شئت. <a href="#/room/${esc(rooms.find((x) => x.paused).code)}">أكمله</a>` : "بارك الله لك فيما قرأت"}</span></div>`;
  }
  const e = r.wird.entry, done = wirdDone(r), left = rest.filter((x) => !wirdDone(x)).length;
  return `<div class="desk-wird ${done ? "is-done" : ""}">
      <a class="desk-book" href="#/room/${esc(r.code)}">${coverHTML(r, "xs")}<span><b>${esc(r.book?.title || r.name)}</b><small>${r.private ? "قراءة فردية" : esc(r.name)} • اليوم ${r.wird.index} من ${r.days}</small></span></a>
      ${spreadHTML(e, done)}
      ${e.label ? `<div class="desk-chap">${esc(e.label)}</div>` : ""}
      ${
        done
          ? `<div class="desk-done"><b>${I.check} تمّ ورد اليوم</b><span><a href="#/room/${esc(r.code)}">${r.myPercent >= 100 ? "بطاقة الختم" : r.private ? "افتح الكتاب" : "دوّن فائدة"}</a><button data-act="wird" data-c="${esc(r.code)}">تراجع</button></span></div>${left ? `<div class="desk-left">بقي لك ${left === 1 ? "ورد واحد" : wirdsNom(left)} في الأسفل</div>` : ""}`
          : `<div class="desk-act"><button class="btn btn-gold" data-act="wird" data-c="${esc(r.code)}">${I.check} أتممتُ وِرد اليوم</button>${readerOn() && r.book?.shamela ? `<button class="btn btn-on-dark" data-act="wread" data-c="${esc(r.code)}">${I.book} اقرأ</button>` : ""}</div>${sessionLink(r.code, e)}`
      }</div>`;
}
// زر هادئ للجلسة تحت زر الإتمام، حتى لا يبطئ التسجيل السريع
function sessionLink(code, e) {
  const p = tracker.sessions.partOf(code, e.date), pace = tracker.sessions.pace(code), left = e.to - Math.max(p, e.from - 1);
  return `<div class="ses-link">${p ? `<span>وصلت إلى ص ${p}، وبقي ${pagesWord(left)}</span>` : ""}<button data-act="session" data-c="${esc(code)}">${I.clock} ${p ? "أكمل بجلسة" : "ابدأ جلسة قراءة"}${pace ? `، نحو ${reading.mins(left * pace)}` : ""}</button></div>`;
}
async function saveSession(s) {
  try { await api(`rooms/${s.code}/progress`, { method: "POST", body: { date: s.date, done: true } }); toast("سُجّل وِردك"); } catch (e) { toast(e.message, true); }
  if (state.room?.code === s.code) { await loadRoom(s.code).catch(() => {}); if (location.hash.startsWith("#/room/")) drawRoom(false); }
}
function wirdRow(r) {
  const e = r.wird.entry, done = wirdDone(r);
  return `<div class="card wird-row ${done ? "is-done" : ""}">
      <button class="tick ${done ? "on" : ""}" data-act="wird" data-c="${esc(r.code)}" aria-pressed="${done}" aria-label="أتممت ورد ${esc(r.book?.title || r.name)}">${I.check}</button>
      <a href="#/room/${esc(r.code)}"><b>${esc(r.book?.title || r.name)}</b><small>${r.private ? "قراءة فردية" : esc(r.name)}</small></a>
      <span class="wr-p"><b>${e.from} – ${e.to}</b><small>${pagesWord(e.to - e.from + 1)}</small></span></div>`;
}
// سطر هادئ يدعو للعودة، بلا لون إنذار ولا عدّ مُحرج
function catchupLine(rooms, t) {
  const L = rooms.filter((r) => r.wird?.day === t && r.wird.late > 0 && !planView(r.code, r.wird.lateList || [])).sort((a, b) => b.wird.late - a.wird.late);
  if (!L.length) return "";
  const n = L.reduce((a, r) => a + r.wird.late, 0);
  const said = tracker.plans.get(L[0].code) ? `انتهت أيام الخطة وبقي ${wirdsNom(L[0].wird.late)}` : lateWord(n);
  const where = L.length === 1 ? ` في «${esc(L[0].name)}»` : "";
  // ورد واحد لا يحتاج خطة
  if (L[0].wird.late < 2) return `<a class="catchup" href="#/room/${esc(L[0].code)}"><span>${said}${where}. عُد إليه متى تيسّر.</span><b>افتحه ${I.next}</b></a>`;
  return `<div class="catchup"><a href="#/room/${esc(L[0].code)}">${said}${where}. وزّعها على أيام خفيفة.</a><button data-act="plan" data-c="${esc(L[0].code)}">رتّبها لي ${I.next}</button></div>`;
}
const lateWord = (n) => (n === 1 ? "ينتظرك ورد سابق" : n === 2 ? "ينتظرك وردان سابقان" : `تنتظرك ${wirdsNom(n)} سابقة`);

/* ---------- خطة اللحاق: ما فات موزّع على أيام، وتبقى للقارئ وحده ---------- */
const pagesOf = (l) => l.reduce((n, d) => n + d.to - d.from + 1, 0);
// صفحات متصلة تُجمع في مدى واحد: 56–60 بدل 56–57 ثم 58–60
function ranges(l) {
  const out = [];
  for (const d of l) out.length && out[out.length - 1][1] + 1 >= d.from ? (out[out.length - 1][1] = Math.max(out[out.length - 1][1], d.to)) : out.push([d.from, d.to]);
  return out.map(([a, b]) => (a === b ? `${a}` : `${a} – ${b}`)).join("، ");
}
// حال الخطة اليوم من الأوراد السابقة الباقية فعلاً
function planView(code, late) {
  const p = tracker.plans.get(code), t = S.todayISO();
  if (!p) return null;
  const mineToday = p.day?.d === t && p.day.items.length;
  if (!late.length && !mineToday) return tracker.plans.set(code, null), null;
  if (t > p.end) {
    // أتمّ آخر نصيب منها، فما استجدّ بعدها ليس من الخطة
    if (p.day?.d === p.end && !p.day.items.some((x) => late.some((d) => d.date === x.date))) tracker.plans.set(code, null);
    return null;
  }
  if (t < p.start) return { wait: true, left: late.length };
  const now = S.planDay(p, late, t), day = now.day;
  if (now !== p) tracker.plans.set(code, now);
  const open = day.items.filter((x) => late.some((d) => d.date === x.date));
  return { items: day.items, open, done: !open.length, left: late.length - open.length, i: S.daysBetween(p.start, t) + 1, of: S.daysBetween(p.start, now.end) + 1 };
}
function planCard(code, name, v) {
  if (v.wait) return `<div class="catchup"><span>خطة اللحاق تبدأ غداً${name ? ` في «${esc(name)}»` : ""}.</span><button data-act="plan" data-c="${esc(code)}">تعديل</button></div>`;
  const after = v.left ? `ويبقى بعده ${wirdsNom(v.left)}` : "وهو آخر ما فات";
  return `<div class="card wird-row catch ${v.done ? "is-done" : ""}">
      <button class="tick ${v.done ? "on" : ""}" data-act="catch" data-c="${esc(code)}" aria-pressed="${v.done}" aria-label="أتممت لحاق اليوم">${I.check}</button>
      <div class="ct"><b>${v.done ? (v.left ? "تمّ لحاق اليوم" : "لحقت بالموعد") : `لحاق اليوم: ص ${ranges(v.items)}`}</b><small>${v.done ? (v.left ? `بقي ${wirdsNom(v.left)} للأيام القادمة` : "لا شيء سابق ينتظرك") : `${pagesWord(pagesOf(v.items))}، ${after}`}</small>${name ? `<small>${esc(name)}</small>` : ""}</div>
      <span class="ct-day"><small>اليوم ${Math.min(v.i, v.of)} من ${v.of}</small>${v.done && !v.left ? "" : `<button class="link-btn" data-act="plan" data-c="${esc(code)}">تعديل</button>`}</span></div>`;
}
function openPlan(code, late, after, readAll) {
  const cur = tracker.plans.get(code), t = S.todayISO();
  if (!late.length) return;
  const opts = (late.length > 10 ? [2, 3, 5, 7, 10, 14] : [2, 3, 4, 5, 6, 7]).filter((n) => n <= late.length);
  let n = opts.find((x) => late.length / x <= 2) || opts[opts.length - 1] || 1, from = 0;
  if (n < 3 && opts.includes(3)) n = 3;
  openModal(`<h2>خطة اللحاق</h2><p class="muted" style="margin-top:-4px">${lateWord(late.length)}، وهي ${pagesWord(pagesOf(late))}. اختر الأيام ونوزّعها عليها فوق وردك المعتاد.</p><div id="pl"></div>
      <button class="btn btn-gold btn-block" id="plOk" style="margin-top:14px">اعتمد الخطة</button>
      <div class="row" style="justify-content:center;gap:18px;margin-top:8px">${cur ? `<button class="link-btn" id="plDel">ألغِ الخطة</button>` : ""}<button class="link-btn" id="plAll">قرأتها كلها</button><button class="link-btn" data-close>ليس الآن</button></div>
      <p class="muted tiny" style="text-align:center;margin:10px 0 0">لا يراها غيرك، ومن فاته يوم منها امتدّت الخطة، ولم يثقل عليه نصيبه.</p>`,
    (m, close) => {
      const paint = () => {
        const parts = S.spread(late, n), st = S.addDays(t, from);
        $("#pl", m).innerHTML = `<div class="pl-row"><span>في كم يوماً؟</span><div class="seg">${opts.map((x) => `<button class="${x === n ? "on" : ""}" data-n="${x}" aria-pressed="${x === n}">${x}</button>`).join("")}</div></div>
          <div class="pl-row"><span>تبدأ</span><div class="seg">${["اليوم", "غداً"].map((x, i) => `<button class="${i === from ? "on" : ""}" data-f="${i}" aria-pressed="${i === from}">${x}</button>`).join("")}</div></div>
          <ol class="pl-days">${parts.map((l, i) => { const d = S.addDays(st, i); return `<li><b>${esc(fWeekday.format(D(d)))}</b><span>ص ${ranges(l)}</span><small>${pagesWord(pagesOf(l))}</small></li>`; }).join("")}</ol>`;
        $$("[data-n]", m).forEach((b) => (b.onclick = () => { n = +b.dataset.n; paint(); }));
        $$("[data-f]", m).forEach((b) => (b.onclick = () => { from = +b.dataset.f; paint(); }));
      };
      paint();
      $("#plOk", m).onclick = () => {
        const start = S.addDays(t, from);
        tracker.plans.set(code, { start, end: S.addDays(start, n - 1), per: Math.ceil(late.length / n) });
        close();
        after();
        toast(from ? "رتّبناها، وتبدأ غداً على بركة الله" : "رتّبناها، وهذا نصيب اليوم");
      };
      $("#plAll", m).onclick = () => readAll();
      if (cur) $("#plDel", m).onclick = () => { tracker.plans.set(code, null); close(); after(); toast("أُلغيت الخطة، وبقيت الأوراد في الجدول"); };
    });
}

// آخر الأسبوع (الجمعة والسبت): سطر واحد يذكّر القارئ بما قرأ، ويقارنه بنفسه فقط
function weekendCard(rooms) {
  const t = S.todayISO(), wd = D(t).getDay(), ws = weekStart(t);
  if (wd < 5 || LS.get("weekHidden") === ws) return "";
  const W = rooms.map((r) => r.week).filter((w) => w?.s === ws), read = W.reduce((n, w) => n + w.read, 0), prev = W.reduce((n, w) => n + w.prev, 0), days = tracker.weekDays();
  if (!read && !days) return "";
  return `<div class="card wk-end"><div><b>أسبوعك</b><p>${read ? `قرأت ${pagesWord(read)} من أوراد هذا الأسبوع` : "أسبوع حافظت فيه على عاداتك"}${days ? `، والتزمت ${daysWord(days)}` : ""}.${prev && read > prev ? " وهذا أكثر من الأسبوع الماضي." : ""}</p></div><div class="row"><a class="link-btn" href="#/track/streak">التفاصيل</a><button class="link-btn" data-act="hideweek">إخفاء</button></div></div>`;
}
function openAdd() {
  const row = (tag, attrs, ic, t, s) => `<${tag} class="add-row" ${attrs}><span class="ic">${ic}</span><span><b>${t}</b><small>${s}</small></span>${I.next}</${tag}>`;
  openModal(`<h2>ماذا تريد أن تبدأ؟</h2><div class="add-list">
      ${row("a", 'href="#/new/personal"', I.book, "قراءة فردية", "كتاب لك وحدك بخطة أيام تناسبك")}
      ${row("a", 'href="#/new"', I.users, "غرفة جماعية", "تقرأ مع صحبتك برمز خاص")}
      ${row("button", 'data-go="join"', I.key, "دخول برمز", "أرسل لك المشرف رمز غرفته")}
    </div><button class="btn btn-ghost btn-block" style="margin-top:12px" data-close>إغلاق</button>`,
    (m) => (m.querySelector('[data-go="join"]').onclick = () => openJoin()));
}

let lastTick = 0; // آخر تسجيل ورد من الرئيسية
let lastDone = null; // يبقى الورد الذي أُتمّ للتو في مكانه حتى يرى القارئ علامته
async function renderHome() {
  const live = here();
  lastDone = null;
  // تسجيل الورد من الرئيسية مباشرة: يظهر فوراً ثم يُحفظ، ويرجع إن تعذّر الحفظ
  async function tickWird(code) {
    const r = state.rooms?.find((x) => x.code === code), e = r?.wird?.entry;
    if (!e || r.busy) return;
    const was = !!r.recent[e.date], pct = r.myPercent;
    r.busy = true;
    lastTick = Date.now();
    if (r.week) r.week.read += (was ? -1 : 1) * pagesOf([e]);
    r.recent[e.date] = was ? 0 : 1;
    r.myPercent = Math.min(100, Math.max(0, Math.round(pct + ((was ? -1 : 1) * (e.to - e.from + 1) * 100) / r.totalPages)));
    if (r.code === $(".desk-wird [data-act=wird]")?.dataset.c) lastDone = r.code;
    draw(true);
    if (!was) {
      sfx.stamp();
      confetti(r.myPercent === 100 ? 220 : 50);
      toast(r.myPercent === 100 ? "ختمت الكتاب، بارك الله لك فيه" : CHEERS[Math.floor(Math.random() * CHEERS.length)], false, 3200);
    }
    try {
      const x = await api(`rooms/${code}/progress`, { method: "POST", body: { date: e.date, done: !was } });
      const ok = new Set(x.done);
      r.recent[e.date] = ok.has(e.date) ? 1 : 0;
      LS.set("rooms", state.rooms.map(({ busy, ...y }) => y));
    } catch (err) {
      r.recent[e.date] = was ? 1 : 0;
      if (r.week) r.week.read += (was ? 1 : -1) * pagesOf([e]);
      r.myPercent = pct;
      draw(true);
      toast(err.message, true);
    }
    r.busy = false;
  }
  // نصيب اليوم من اللحاق يُسجَّل في تواريخ أوراده الأصلية
  async function tickCatch(code) {
    const r = state.rooms?.find((x) => x.code === code), v = r && planView(code, r.wird?.lateList || []);
    if (!v || v.wait || r.busy) return;
    const on = !v.done, items = on ? v.open : v.items, W = r.wird, before = { list: W.lateList, late: W.late, pct: r.myPercent };
    const gone = new Set(items.map((x) => x.date));
    r.busy = true;
    W.lateList = on ? W.lateList.filter((x) => !gone.has(x.date)) : [...items, ...W.lateList].sort((a, b) => a.date.localeCompare(b.date));
    W.late += (on ? -1 : 1) * items.length;
    const wk = r.week ? (on ? 1 : -1) * pagesOf(items.filter((x) => x.date >= r.week.s)) : 0;
    if (r.week) r.week.read += wk;
    r.myPercent = Math.min(100, Math.max(0, Math.round(before.pct + ((on ? 1 : -1) * pagesOf(items) * 100) / r.totalPages)));
    tracker.plans.effort(on);
    draw(true);
    if (on) {
      sfx.stamp();
      confetti(W.late ? 40 : 160);
      toast(W.late ? "أحسنت، خطوة أقرب إلى الموعد" : "لحقت بالموعد، زادك الله همة", false, 3000);
    }
    try {
      await api(`rooms/${code}/progress`, { method: "POST", body: { dates: [...gone], done: on } });
      LS.set("rooms", state.rooms.map(({ busy, ...y }) => y));
    } catch (err) {
      W.lateList = before.list; W.late = before.late; r.myPercent = before.pct;
      if (r.week) r.week.read -= wk;
      tracker.plans.effort(!on);
      draw(true);
      toast(err.message, true);
    }
    r.busy = false;
  }
  async function readAll(code) {
    const r = state.rooms.find((x) => x.code === code), l = r.wird.lateList;
    if (!(await confirmBox("قرأت ما فات؟", `نسجّل لك ${wirdsWord(l.length)} على أنك قرأتها.`, "نعم، قرأتها"))) return;
    try {
      await api(`rooms/${code}/progress`, { method: "POST", body: { dates: l.map((x) => x.date), done: true } });
      tracker.plans.set(code, null);
      state.rooms = (await api("me")).rooms.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
      LS.set("rooms", state.rooms);
      draw(true);
      confetti(160);
      toast("أحسنت، عدت إلى الموعد");
    } catch (e) {
      toast(e.message, true);
    }
  }
  const draw = (still) => {
    if (still && !live()) return;
    const u = state.user;
    const hour = new Date().getHours();
    const greet = hour < 12 ? "صباح الخير" : "مساء الخير";
    const t = S.todayISO();
    const rooms = state.rooms;
    const wirds = (rooms || []).filter((r) => r.wird?.day === t && r.wird.entry);
    const main = wirds.find((r) => r.code === lastDone) || wirds.find((r) => !wirdDone(r)) || wirds[0] || null;
    const rest = wirds.filter((r) => r !== main);
    const personal = (rooms || []).filter((r) => r.private);
    const groups = (rooms || []).filter((r) => !r.private);
    const spinner = `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`;
    app.innerHTML = `${topbar()}<main class="wrap view with-nav">
      <section class="home-hero desk">
        <div class="desk-top">
          <div><div class="date">${esc(fWeekday.format(new Date()))} ${esc(hijri(t, true))}<span class="greg"> • ${esc(fFull.format(new Date()))}</span></div>
          <h1>${greet} يا ${esc(firstName(u.displayName))}</h1></div>
          <button class="btn btn-on-dark btn-icon add-btn" data-act="add" aria-label="إضافة: قراءة فردية، غرفة جماعية، أو دخول برمز">${I.plus}</button>
        </div>
        ${rooms === null ? `<div class="desk-wait"><span class="spin"></span></div>` : deskWird(main, rest)}
        <div class="desk-ayah">﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾ <small>طه 114</small></div>
      </section>
      ${rest.length ? `<div class="wird-rows">${rest.map(wirdRow).join("")}</div>` : ""}
      ${(rooms || []).filter((r) => r.wird?.day === t && r.wird.lateList).map((r) => { const v = planView(r.code, r.wird.lateList); return v ? planCard(r.code, rooms.length > 1 ? r.book?.title || r.name : "", v) : ""; }).join("")}
      ${gather.homeHTML()}
      ${catchupLine(rooms || [], t)}
      ${reading.chip()}${tracker.garden.chip()}
      ${insights.homeLine()}
      ${weekendCard(rooms || [])}
      ${installBanner()}
      ${tracker.homeCard()}
      ${
        rooms === null
          ? spinner
          : !rooms.length
            ? `<a class="catchup" href="#/library"><span>لم تختر كتابك بعد؟ في المكتبة آلاف الكتب بفهارسها.</span><b>تصفّح المكتبة ${I.next}</b></a>`
            : `<a class="to-rooms" href="#/rooms">${I.users}<span>${[groups.length ? plural(groups.length, "غرفة واحدة", "غرفتان", "غرف", "غرفة") : "", personal.length ? plural(personal.length, "قراءة فردية", "قراءتان فرديتان", "قراءات فردية", "قراءة فردية") : ""].filter(Boolean).join("، و").replace("، و", " و")}</span><b>غرفي ${I.next}</b></a>`
      }
      ${inspireHTML(0)}
    </main>${footer()}${navBar("home")}`;
    if (still) { state.still = true; $("main")?.classList.remove("view"); }
  };
  actions.join = () => openJoin();
  actions.add = () => openAdd();
  actions.wird = (el) => tickWird(el.dataset.c);
  const afterSession = async (s) => { const r = state.rooms?.find((x) => x.code === s.code); if (r?.wird?.entry?.date === s.date && !r.recent[s.date]) { draw(true); await tickWird(s.code); } else await saveSession(s); };
  actions.session = (el) => { const r = state.rooms.find((x) => x.code === el.dataset.c), e = r.wird.entry; reading.start({ code: r.code, title: r.book?.title || r.name, date: e.date, from: Math.max(e.from, tracker.sessions.partOf(r.code, e.date) + 1 || 0), to: e.to, last: r.lastPage || e.to }, afterSession); };
  actions.sesopen = () => reading.resume(afterSession);
  actions.catch = (el) => tickCatch(el.dataset.c);
  actions.plan = (el) => openPlan(el.dataset.c, state.rooms.find((r) => r.code === el.dataset.c)?.wird.lateList || [], () => draw(true), () => readAll(el.dataset.c));
  actions.hrsvp = (el) => gather.homeReply(el.dataset.id, +el.dataset.v, () => draw(true));
  actions.hideweek = () => { LS.set("weekHidden", weekStart(S.todayISO())); draw(true); };
  actions.habtick = (el) => {
    const on = tracker.tickHome(el.dataset.id, () => draw(true));
    if (on === null) return;
    draw(true);
    if (on) toast("سُجّلت، زادك الله ثباتاً");
  };
  actions.wread = async (el) => {
    setBusy(el, true);
    try {
      await loadRoom(el.dataset.c);
      openReader(S.todayISO());
    } catch (e) {
      toast(e.message, true);
    }
    setBusy(el, false);
  };
  actions.install = () => installApp();
  actions.hideinstall = () => {
    LS.set("installHidden", Date.now());
    draw();
  };
  draw();
  tracker.plans.ready(() => draw(true));
  const pj = sessionStorage.getItem("anees.join");
  if (pj) {
    sessionStorage.removeItem("anees.join");
    openJoin(pj);
  }
  if (sessionStorage.getItem("anees.mustChange")) forceChangePassword();
  try {
    const t0 = Date.now(), r = await api("me");
    if (!live()) return;
    if (lastTick > t0) return setTimeout(() => live() && router(), 1500); // سجّل ورداً أثناء التحميل: الرد أقدم من ضغطته
    state.rooms = r.rooms.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    LS.set("rooms", state.rooms);
    if (r.user) saveAuth(state.token, r.user);
    if (r.mustChange) forceChangePassword();
    if (!!r.isSiteAdmin !== state.isSiteAdmin) {
      state.isSiteAdmin = !!r.isSiteAdmin;
      LS.set("siteAdmin", state.isSiteAdmin);
    }
    draw(true);
  } catch (e) {
    if (state.token) toast(e.message, true);
  }
}

function openJoin(prefill = "") {
  openModal(
    `<h2>${prefill ? "دُعيت إلى هذه الغرفة" : "الدخول برمز الغرفة"}</h2>${prefill ? "" : `<p class="muted tiny">اكتب الرمز المكوّن من 6 خانات الذي أرسله لك مشرف الغرفة</p>`}
     <input class="input ltr" id="jc" ${prefill ? 'type="hidden"' : ""} maxlength="6" placeholder="ABC123" value="${esc(prefill)}" autocomplete="off" autocapitalize="characters" style="font-size:24px;margin-top:8px">
     <div id="peek" style="margin-top:14px"></div>
     <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-ghost" data-close>${prefill ? "لاحقاً" : "إلغاء"}</button><button class="btn ${prefill ? "btn-gold" : "btn-primary"}" id="jb" disabled>${prefill ? "انضم واقرأ معهم" : "انضمام"}</button></div>`,
    (m, close) => {
      const inp = $("#jc", m),
        jb = $("#jb", m),
        peek = $("#peek", m);
      let lastCode = "";
      const check = async () => {
        const code = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        inp.value = code;
        jb.disabled = code.length !== 6;
        if (code.length !== 6) {
          peek.innerHTML = "";
          lastCode = "";
          return;
        }
        if (code === lastCode) return;
        lastCode = code;
        peek.innerHTML = `<div class="muted tiny"><span class="spin" style="display:inline-block;vertical-align:middle"></span> جارٍ البحث…</div>`;
        try {
          const { room } = await api(`rooms/${code}/peek`);
          if (code !== lastCode) return;
          peek.innerHTML = `<div class="row" style="gap:14px;align-items:center;padding:12px;border-radius:16px;background:var(--soft-4)">${coverHTML(room)}
            <div><b>${esc(room.name)}</b><div class="muted tiny">${esc(room.book.title)}</div><div class="tiny muted">${room.memberCount ? `${room.memberCount} مشارك • ` : ""}${daysWord(room.days)} • ${num(room.totalPages)} صفحة</div></div></div>`;
        } catch (e) {
          peek.innerHTML = `<div class="alert" style="margin:0">${esc(e.message)}</div>`;
          jb.disabled = true;
        }
      };
      inp.addEventListener("input", check);
      if (prefill) check();
      else inp.focus();
      jb.onclick = async () => {
        setBusy(jb, true);
        try {
          const r = await api("rooms/join", { method: "POST", body: { code: inp.value } });
          close();
          toast(`انضممت إلى «${r.name}»`);
          location.hash = `#/room/${r.code}`;
        } catch (e) {
          toast(e.message, true);
          setBusy(jb, false);
        }
      };
    },
  );
}

/* ================= الغرفة ================= */
const myMember = () => state.members.find((m) => m.username === state.user?.username) || { done: [] };

async function loadRoom(code) {
  const r = await api(`rooms/${code}`);
  state.room = r.room;
  state.members = r.members;
  state.me = r.me;
  const sig = JSON.stringify([r.room.updatedAt, r.room.coverV, r.members.map((m) => [m.username, m.done.length, m.updatedAt, m.displayName])]);
  const changed = sig !== state.roomSig;
  state.roomSig = sig;
  return changed;
}

async function renderRoom(code) {
  const live = here();
  code = code.toUpperCase();
  if (state.room?.code !== code) {
    state.room = null;
    state.tab = "today";
    state.schedFilter = "all";
    state.notes = null;
    state.gather = null;
    app.innerHTML = `${topbar()}<div class="room-hero"><div class="wrap"><div class="row" style="gap:16px"><div class="cover lg"><div class="ph"></div></div><div><div class="spin" style="color:var(--gold)"></div></div></div></div></div>`;
  }
  try {
    await loadRoom(code);
  } catch (e) {
    if (!live()) return;
    toast(e.message, true);
    location.hash = "#/";
    return;
  }
  if (!live()) return;
  drawRoom(true);
  loadNotes(true);
  if (state.demo) return;
  const watch = () => live() && watchRoom(code).catch(() => {});
  watch();
  state.poll = setInterval(async () => {
    if (document.hidden || $("#modal-root").innerHTML || !location.hash.includes(code)) return;
    if (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName)) return;
    try {
      const changed = await loadRoom(code);
      const notesChanged = await loadNotes(false);
      if (changed || notesChanged) drawRoom(false);
      watch();
    } catch {}
  }, 25000);
}

function drawRoom(first) {
  const { room, me } = state;
  const st = S.memberStats(room.schedule, myMember().done, undefined, S.sinceOf(myMember()));
  const tabs = room.private
    ? [
        ["today", room.paused ? "مؤجّل" : "ورد اليوم", I.today],
        ...(room.paused ? [] : [["schedule", "الجدول", I.cal]]),
        ["notes", "فوائدي", I.feather],
        ["room", "الكتاب", I.book],
      ]
    : [
        ["today", "ورد اليوم", I.today],
        ["schedule", "الجدول", I.cal],
        ["notes", "الفوائد", I.feather],
        ["members", "المشاركون", I.users],
        ["room", "الغرفة", I.gear],
      ];
  if ((room.private && state.tab === "members") || (room.paused && state.tab === "schedule")) state.tab = "today";
  const ta = $("#tb #noteText"), draft = ta?.value ? { text: ta.value, date: $("#tb #noteDate")?.value } : null; // ما كتبه ولم ينشره يبقى بعد إعادة الرسم
  app.innerHTML = `${topbar()}
  <section class="room-hero"><div class="wrap">
    <div class="room-head">
      ${coverHTML(room, "lg")}
      <div class="t">
        <h1>${esc(room.name)}</h1>
        <div class="bk">${esc(room.book.title)}</div>
        ${room.book.author ? `<div class="au">${esc(room.book.author)}</div>` : ""}
        ${room.private ? `<div class="code-chip" style="letter-spacing:0;direction:rtl">${ic("book-open", 16)} قراءة فردية</div>` : `<div class="code-chip">${esc(room.code)}<button data-act="copycode">نسخ</button></div>`}
        <div class="ring-mobile" style="margin-top:12px;gap:10px;align-items:center"><div class="bar" style="width:140px;background:rgba(255,255,255,.12)"><i style="width:${st.percent}%"></i></div><b style="color:var(--gold-2)">${st.percent}%</b></div>
      </div>
      ${ring(st.percent)}
    </div>
  </div></section>
  <main class="wrap">
    <nav class="tabs" role="tablist">${tabs
      .map(([k, l, ic]) => `<button role="tab" class="${state.tab === k ? "on" : ""}" data-act="tab" data-t="${k}">${ic}${l}</button>`)
      .join("")}</nav>
    <div class="tab-body" id="tb">${demoNote("room")}${
      me.isMember === false
        ? `<div class="alert info" style="margin:0 0 16px;align-items:center">${ic("shield-check", 24)}<div style="flex:1">تشاهد هذه الغرفة بصلاحية <b>مدير الموقع</b> — لست عضواً فيها.</div><button class="btn btn-primary btn-sm" data-act="joinself">انضم للغرفة</button></div>`
        : ""
    }${tabBody()}${demoEnd("room")}</div>
  </main>${navBar("rooms")}`;
  if (draft && $("#tb #noteText")) { $("#tb #noteText").value = draft.text; if (draft.date) $("#tb #noteDate").value = draft.date; }
  if (st.percent === 100 && state.tab === "today") fillNext();
  actions = {
    session: () => { const e = room.schedule.find((d) => d.date === S.todayISO()); if (e) reading.start({ code: room.code, title: room.book.title, date: e.date, from: Math.max(e.from, tracker.sessions.partOf(room.code, e.date) + 1 || 0), to: e.to, last: room.schedule[room.schedule.length - 1].to }, sessionDone); },
    sesopen: () => reading.resume(sessionDone),
    fincard: () => openFinish(),
    tab: (el) => {
      state.tab = el.dataset.t;
      drawRoom(true);
    },
    copycode: () => copyText(room.code, "نُسخ رمز الغرفة"),
    share: () => shareRoom(room),
    tick: (el) => toggleDay(el.dataset.d),
    shelve: () => askShelve(),
    resume: () => openResume(),
    read: (el) => openReader(el.dataset.d),
    tickall: () => markAllLate(),
    tickprior: () => markAllLate(true),
    filter: (el) => {
      state.schedFilter = el.dataset.f;
      drawRoom(false);
    },
    plan: () => openPlan(room.code, myLate(), () => drawRoom(false), () => markAllLate()),
    catch: () => tickRoomCatch(),
    ask: (el) => openAsk(el.dataset.d),
    answer: (el) => {
      const q = state.notes.find((n) => n.id === el.dataset.id);
      if (q) openModal(`${qHTML(q)}${noteComposer(q.date, true, q)}<button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إغلاق</button>`, (m) => $("#noteText", m).focus());
    },
    msg: (el) => openMsg(el.dataset.u, el.dataset.k),
    kick: (el) => kickMember(el.dataset.u, el.dataset.n),
    member: (el) => openMemberMenu(el.dataset.u),
    report: () => openReport(),
    csv: () => exportCSV(),
    duties: () => openDutiesEditor(),
    lock: (el) => setLock(el.dataset.v === "1"),
    unban: (el) => unban(el.dataset.u),
    postnote: (el) => postNote(el),
    ...gather.actions,
    like: (el) => toggleLike(el.dataset.id),
    sharenote: async (el) => {
      const n = state.notes?.find((x) => x.id === el.dataset.id);
      if (!n) return;
      try {
        const r = await api(`rooms/${room.code}/notes/${encodeURIComponent(n.id)}/share`, { method: "POST", body: { share: !n.shared } });
        n.shared = r.shared;
        drawRoom(false);
        toast(n.shared ? "ظهرت الفائدة في صفحة الكتاب بالمكتبة" : "أصبحت الفائدة خاصة");
      } catch (e) {
        toast(e.message, true);
      }
    },
    delnote: (el) => deleteNote(el.dataset.id),
    nfilter: (el) => {
      state.notesFilter = el.dataset.f;
      drawRoom(false);
    },
    badges: () => openBadges(),
    joinself: async () => {
      try {
        await api("rooms/join", { method: "POST", body: { code: room.code } });
        await loadRoom(room.code);
        drawRoom(false);
        toast("انضممت إلى الغرفة");
      } catch (e) {
        toast(e.message, true);
      }
    },
    leave: () => leaveRoom(),
    del: () => deleteRoom(),
    gotoTab: (el) => {
      state.tab = el.dataset.t;
      drawRoom(true);
    },
  };
  if (first && state.tab === "schedule") {
    const t = $(".day.today") || $(".day.late") || $(".day:not(.done)");
    t?.scrollIntoView({ block: "center", behavior: "instant" });
  }
}

function tabBody() {
  return { today: tabToday, schedule: tabSchedule, notes: tabNotes, members: tabMembers, room: tabRoom }[state.tab]();
}

// ورد اليوم كصفحتي كتاب مفتوح: صفحة البداية يميناً والنهاية يساراً، وشريط العلامة ينزل عند الإتمام
function spreadHTML(e, done) {
  const n = e.to - e.from + 1;
  return `<div class="spread ${done ? "is-done" : ""}" role="img" aria-label="من صفحة ${e.from} إلى صفحة ${e.to}، ${pagesWord(n)}">
      <div class="leaf"><small>${n === 1 ? "صفحة" : "من صفحة"}</small><b>${e.from}</b></div>
      <div class="leaf">${n === 1 ? `<small>ورد اليوم</small><b class="one">✦</b>` : `<small>إلى صفحة</small><b>${e.to}</b>`}</div>
      <i class="ribbon" aria-hidden="true"></i><span class="spread-n">${pagesWord(n)}</span>
    </div>`;
}

const beforeWord = () => (state.room?.private ? "قبل بدء قراءتك" : "قبل انضمامك");
// كتاب مؤجّل: لا ورد ولا متأخر، وزر واحد يعيده
function pausedHTML(st) {
  const { room } = state, last = room.schedule.filter((d) => myMember().done.includes(d.date)).pop();
  return `<div class="card today-card"><div class="today-top fin-top shelved">${pic("rihal", 84, "round")}<h2>الكتاب مؤجّل</h2>
      <p class="muted">أجّلته ${esc(fWeekday.format(D(room.paused)))} ${esc(hijri(room.paused))}. لا تتراكم عليك أوراد، ولا يصلك له تذكير.</p>
      ${last ? `<p>وقفت عند <b>صفحة ${last.to}</b>، والباقي ${pagesWord(st.total - st.donePages)}.</p>` : ""}
      <button class="btn btn-gold" data-act="resume">${I.book} أكمل القراءة</button></div></div>
    <div class="stats"><div class="stat good"><b>${st.percent}%</b><span>نسبة الإنجاز</span></div><div class="stat"><b>${num(st.donePages)}<small class="muted" style="font-size:13px"> / ${num(st.total)}</small></b><span>صفحة مقروءة</span></div></div>
    ${inspireHTML(room.code.charCodeAt(0))}`;
}
async function shelve(on, start) {
  const { room } = state;
  const r = await api(`rooms/${room.code}/shelve`, { method: "POST", body: on ? { on } : { on, start } });
  if (on) { tracker.plans.set(room.code, null); tracker.plans.free(); } // لا خطة لحاق ولا ورد يُنتظر بعد التأجيل
  const done = new Set(myMember().done);
  tracker.sessions.move(room.code, r.schedule.filter((d) => !done.has(d.date)));
  await loadRoom(room.code);
  state.rooms = null; // تُقرأ من جديد عند العودة للرئيسية
  LS.set("rooms", null);
  api("me").then((x) => { state.rooms = x.rooms; LS.set("rooms", x.rooms); }).catch(() => {});
  state.tab = "today";
  drawRoom(true);
}
async function askShelve() {
  if (reading.cur()?.code === state.room.code) return toast("أنهِ جلسة القراءة الجارية أولاً", true);
  if (!(await confirmBox("تأجيل الكتاب", "تتوقف أوراده وتذكيراته ولا يتراكم عليك شيء. ويبقى ما قرأته محفوظاً، وتكمل متى شئت من حيث وقفت.", "أجّله"))) return;
  try { await shelve(true); sfx.close(); toast("أُجّل الكتاب، وتجده في «كتبي»"); } catch (e) { toast(e.message, true); }
}
function openResume() {
  const { room } = state, done = new Set(myMember().done), n = room.schedule.filter((d) => !done.has(d.date)).length, t = S.todayISO();
  const end = (d) => S.resumeDates(n, room.plan || {}, d, done).pop();
  openModal(`<h2>أكمل القراءة</h2><label class="field"><span>من أي يوم تبدأ؟</span><input class="input" type="date" id="rsD" min="${t}" max="${S.addDays(t, 730)}" value="${t}"></label>
      <p class="muted" id="rsN" aria-live="polite" style="min-height:52px"></p>
      <button class="btn btn-gold btn-block" id="rsOk">أكمل من هذا اليوم</button><a class="btn btn-ghost btn-block" style="margin-top:8px" href="#/room/${esc(room.code)}/edit">غيّر مقدار الورد أولاً</a><button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إلغاء</button>`,
    (m, close) => {
      const inp = $("#rsD", m), ok = $("#rsOk", m);
      const say = () => { const v = inp.value, good = v >= t && v <= S.addDays(t, 730), e = good && end(v); ok.disabled = !e; $("#rsN", m).textContent = e ? `${wirdsNom(n)} بمقدارها السابق وفي أيامك نفسها، وتختمه ${fWeekday.format(D(e))} ${fDayMonth.format(D(e))}.` : "اختر يوماً من اليوم فما بعده."; };
      inp.oninput = say;
      say();
      ok.onclick = async () => {
        setBusy(ok, true);
        try { await shelve(false, inp.value); close(); sfx.flip(); toast("أهلاً بعودتك، وردك جاهز"); } catch (e) { toast(e.message, true); setBusy(ok, false); }
      };
    });
}

function tabToday() {
  const { room } = state;
  const sched = room.schedule;
  const t = S.todayISO();
  const mine = myMember();
  const done = new Set(mine.done);
  const since = S.sinceOf(mine);
  const st = S.memberStats(sched, mine.done, t, since);
  const entry = sched.find((d) => d.date === t);
  const first = sched[0],
    last = sched[sched.length - 1];
  const { late, prior } = S.overdue(sched, mine.done, since, t);
  if (room.paused) return pausedHTML(st);
  let main = "";

  if (st.percent === 100) {
    main = `<div class="card today-card"><div class="today-top fin-top">
      <h2>ختمتَ الكتاب، بارك الله فيك</h2>
      <p class="muted">أتممت ${num(st.total)} صفحة من «${esc(room.book.title)}»</p>
      <button class="btn btn-gold" data-act="fincard">${I.share} بطاقة الختم</button></div></div><div id="nextB"></div>`;
  } else if (entry) {
    const isDone = done.has(entry.date);
    main = `<div class="card today-card">
      <div class="today-top">
        <div>
          <div class="today-label">ورد اليوم • ${esc(fWeekday.format(D(t)))} ${esc(hijri(t))}</div>
          ${spreadHTML(entry, isDone)}
          ${entry.label ? `<div class="chap-wrap"><span class="chap">${I.book} ${esc(entry.label)}</span></div>` : ""}
          ${room.book.shamela ? `<div class="chap-wrap row" style="gap:8px;margin-top:10px">${readerBtn(entry.date, "btn btn-gold btn-sm")}<a class="btn btn-soft btn-sm" href="${esc(shamelaLink(room.book.shamela, entry.from))}" target="_blank" rel="noopener">${ic("library", 17)} ${readerOn() ? "الشاملة" : "افتح ورد اليوم في الشاملة"} ${ic("external-link", 14)}</a></div>` : ""}
        </div>
        <button class="check-big ${isDone ? "done" : ""}" data-act="tick" data-d="${entry.date}" aria-pressed="${isDone}">
          ${I.checkBig}<span>${isDone ? "تمّ بحمد الله" : "أتممتُ الورد"}</span></button>
        ${isDone ? "" : sessionLink(room.code, entry)}
      </div>
      <div class="today-foot"><span>اليوم ${sched.indexOf(entry) + 1} من ${sched.length}</span><span>الختم المتوقع: ${esc(fDayMonth.format(D(last.date)))}</span>${st.streak > 1 ? `<span style="color:var(--gold-ink);font-weight:800">${I.fire} ${st.streak} أوراد متتالية</span>` : ""}</div>
    </div>`;
  } else if (t < first.date) {
    const n = S.daysBetween(t, first.date);
    main = `<div class="card today-card"><div class="today-top"><div>
      <div class="today-label">لم تبدأ القراءة بعد</div>
      <div class="pages"><span>تبدأ بعد</span><b>${n}</b><span>${n === 1 ? "يوم" : n === 2 ? "يومين" : n <= 10 ? "أيام" : "يوماً"}</span></div>
      <div class="muted">${esc(fWeekday.format(D(first.date)))} ${esc(fDayMonth.format(D(first.date)))} — أول ورد: من صفحة ${first.from} إلى ${first.to}</div>
      </div>${pic("books", 76, "round")}</div></div>`;
  } else if (t > last.date) {
    main = `<div class="card today-card"><div class="today-top"><div>
      <div class="today-label">انتهى جدول القراءة</div><h2 style="margin:6px 0">بقي عليك ${pagesWord(st.total - st.donePages)}</h2>
      <div class="muted">أكمل الأوراد المتبقية لتختم الكتاب</div></div>${pic("hourglass", 76, "round")}</div></div>`;
  } else {
    const nx = sched.find((d) => d.date > t);
    main = `<div class="card today-card"><div class="today-top"><div>
      <div class="today-label">${esc(fWeekday.format(D(t)))} ${esc(hijri(t))}</div><h2 style="margin:6px 0">اليوم يوم راحة</h2>
      <div class="muted">${nx ? `الورد القادم ${esc(fWeekday.format(D(nx.date)))}: من صفحة ${nx.from} إلى ${nx.to}` : ""}</div>
      ${late.length ? `<div class="tiny" style="margin-top:6px;color:var(--gold-ink);font-weight:700">فرصة هادئة لما سبق من أوراد</div>` : ""}</div>${pic("dallah", 76, "round")}</div></div>`;
  }

  const plan = st.percent < 100 ? planView(room.code, late) : null;
  const lateHTML = plan
    ? `<div class="plan-box">${planCard(room.code, "", plan)}</div>`
    : late.length
    ? `<div class="alert calm" style="flex-direction:column;align-items:stretch">
        <div class="row between"><div><b>${lateWord(late.length)}</b><div class="tiny">علّم ما قرأته منها، والباقي على مهلك. لا يراها غيرك وغير المشرف.</div></div>
        ${late.length > 1 ? `<div class="row" style="gap:8px"><button class="btn btn-sm btn-gold" data-act="plan">رتّبها لي على أيام</button><button class="btn btn-sm btn-ghost" style="background:var(--field)" data-act="tickall">قرأتها كلها</button></div>` : ""}</div>
        <div class="day-list" style="margin-top:6px">${late
          .slice(-4)
          .reverse()
          .map((d) => dayRow(d, done, t))
          .join("")}</div>
        ${late.length > 4 ? `<button class="btn btn-sm btn-ghost" style="background:var(--field)" data-act="gotoTab" data-t="schedule">عرضها كلها (${late.length})</button>` : ""}
        ${room.private && late.length > 2 ? `<button class="link-btn tiny" style="min-height:40px" data-act="shelve">مشغول هذه الأيام؟ أجّل الكتاب</button>` : ""}
      </div>`
    : st.doneDays > 0 && st.percent < 100
      ? `<div class="alert ok">${I.check}<div><b>أنت على الموعد</b><div class="tiny">لا شيء سابق ينتظرك.</div></div></div>`
      : "";
  const priorHTML = prior.length
    ? `<div class="prior-line"><span>${prior.length === 1 ? "ورد واحد" : wirdsNom(prior.length)} ${beforeWord()}، ${prior.length === 1 ? "لا يُحسب" : "لا تُحسب"} عليك.</span><button class="link-btn tiny" data-act="tickprior">${prior.length === 1 ? "قرأته من قبل" : "قرأتها من قبل"}</button></div>`
    : "";

  const composer = entry && state.notes !== null ? pauseCard(entry, done.has(entry.date)) : "";
  return `${main}${composer}${gather.html()}${lateHTML}${priorHTML}
    ${room.private ? "" : dutiesCard()}
    <div class="stats">
      <div class="stat good"><b>${st.percent}%</b><span>نسبة الإنجاز</span></div>
      <div class="stat"><b>${num(st.donePages)}<small class="muted" style="font-size:13px"> / ${num(st.total)}</small></b><span>صفحة مقروءة</span></div>
      <div class="stat"><b>${st.doneDays}<small class="muted" style="font-size:13px"> / ${st.days}</small></b><span>ورد مكتمل</span></div>
      <div class="stat"><b>${st.streak}</b><span>أوراد متتالية</span></div>
    </div>
    ${myBadgesCard()}
    ${room.private ? "" : groupMini()}
    ${inspireHTML(room.code.charCodeAt(0))}`;
}

async function sessionDone(s) {
  if (state.room?.code === s.code && location.hash.startsWith("#/room/") && !myMember().done.includes(s.date)) return toggleDay(s.date);
  return saveSession(s);
}
/* ---------- الختم: بطاقته وما بعده ---------- */
function openFinish() {
  const { room } = state, m = myMember(), sched = room.schedule, st = S.memberStats(sched, m.done);
  const from = sched[0].date, to = m.finishedAt ? S.toISO(new Date(m.finishedAt)) : S.todayISO();
  const mates = state.members.filter((x) => x.username !== m.username && x.finishedAt).map((x) => x.displayName);
  reading.card({ title: cleanTitle(room.book.title), author: room.book.author || "", name: state.user.displayName, from: hijri(from), to: hijri(to < from ? from : to, true), days: daysWord(Math.max(1, S.daysBetween(from, to) + 1)), pages: st.total, wirds: sched.length }, mates);
}
// «نكمل معًا»: كتب للمؤلف نفسه أو من الفن نفسه. المشرف يفتح غرفة بإعدادات غرفته، وغيره يبدأ قراءة لنفسه
async function fillNext() {
  const box = () => $("#nextB"), { room, me } = state, id = room.book.shamela?.id;
  let C;
  try { C = await loadCatalog(); } catch { return; }
  if (!box() || state.room !== room) return;
  const b = id && C.byId[id], nt = normAr(cleanTitle(room.book.title)), au = b?.a || Object.values(C.authors).find((a) => room.book.author && a.n === normAr(room.book.author))?.id;
  const ok = (x) => x.id !== id && !normAr(cleanTitle(x.name)).includes(nt) && (!x.p || x.p < 1200);
  const top = (l) => l.filter(ok).sort((x, y) => popScore(y) - popScore(x) || Math.abs((x.p || 300) - (b?.p || 200)) - Math.abs((y.p || 300) - (b?.p || 200)));
  const same = au ? top(C.books.filter((x) => x.a === au)) : [], kin = b ? top(C.books.filter((x) => x.c === b.c && x.a !== au)) : top(C.books.filter((x) => FEATURED_SET.has(x.id)));
  const list = [...same.slice(0, 2), ...kin].filter((x, i, l) => l.findIndex((y) => cleanTitle(y.name) === cleanTitle(x.name)) === i).slice(0, 3);
  if (!list.length) return;
  const lead = !room.private && me.isAdmin;
  box().innerHTML = `<div class="card nextb"><h3>${lead ? "نكمل معاً؟" : "ما كتابك التالي؟"}</h3><p class="muted tiny">${lead ? "اختر كتاباً، وتُفتح غرفة جديدة بأيام غرفتكم وإجازاتها، ثم ترسل رابطها لرفقتك." : b ? "كتب للمؤلف نفسه أو من الفن نفسه." : "كتب مختارة من المكتبة."}</p>
      <div class="nb-list">${list.map((x) => `<div>${catCover(x, C.authors[x.a]?.name || "")}<span><b>${esc(cleanTitle(x.name))}</b><small>${esc(C.authors[x.a]?.name || "")}${x.p ? `، ${pagesWord(x.p)}` : ""}</small></span><a class="btn btn-soft btn-sm" href="${lead ? `#/new?sh=${x.id}&from=${esc(room.code)}` : `#/new/personal?sh=${x.id}`}">${lead ? "نكمل به" : "ابدأه"}</a></div>`).join("")}</div>
      <a class="link-btn" href="#/library">اختر غيرها من المكتبة</a></div>`;
}

function groupMini() {
  const t = S.todayISO();
  const entry = state.room.schedule.find((d) => d.date === t);
  const members = state.members;
  if (members.length < 2) {
    return `<div class="card" style="margin-top:16px"><div class="row between"><div><b>ادعُ صحبتك للقراءة معك</b><div class="muted tiny">القراءة الجماعية أعون على الاستمرار</div></div><button class="btn btn-gold btn-sm" data-act="share">${I.share} دعوة</button></div></div>`;
  }
  const doneToday = entry ? members.filter((m) => m.done.includes(entry.date)) : [];
  // هدف واحد للجميع: مجموع الصفحات نحو الختم. يُذكر من أتمّ ولا يُذكر من بقي
  const read = members.reduce((a, m) => a + S.memberStats(state.room.schedule, m.done).donePages, 0);
  const all = pagesOf(state.room.schedule) * members.length, avg = (read * 100) / all;
  const mark = [[25, "ربع الطريق"], [50, "نصف الطريق"], [75, "ثلاثة أرباع الطريق"], [100, "الختم"]].find(([p]) => read < (all * p) / 100);
  return `<div class="card rafeeq" style="margin-top:16px"><div class="row between">
      <div><b>${read ? `قرأتم معاً ${pagesWord(read)}` : "بداية الطريق معاً"}</b><div class="muted tiny">${mark ? `بقيت لكم ${pagesWord(Math.ceil((all * mark[0]) / 100) - read)} إلى ${mark[1]}` : "ختمتم الكتاب جميعاً، بارك الله فيكم"}${doneToday.length ? `، و${doneToday.length === 1 ? "واحد منكم أتمّ" : doneToday.length === 2 ? "اثنان منكم أتمّا" : `${doneToday.length} منكم أتمّوا`} ورد اليوم` : ""}</div></div>
      <div class="row" style="gap:0">${doneToday
        .slice(0, 6)
        .map((m) => `<span style="margin-inline-start:-8px">${avatar(m.displayName, "")}</span>`)
        .join("")}</div>
      <button class="btn btn-soft btn-sm" data-act="gotoTab" data-t="members">لوحة الهمم</button></div>
      <div class="bar way" style="margin-top:14px"><i style="width:${Math.max(read ? 1.5 : 0, avg)}%"></i>${[25, 50, 75].map((p) => `<u class="${avg >= p ? "on" : ""}" style="inset-inline-start:${p}%"></u>`).join("")}</div></div>`;
}

function dayRow(d, done, t) {
  const isDone = done.has(d.date);
  const cls = [d.date === t ? "today" : "", isDone ? "done" : d.date < t ? (d.date < S.sinceOf(myMember()) ? "prior" : "late") : ""].join(" ");
  const dt = D(d.date);
  return `<div class="day ${cls}">
    <div class="dnum"><b>${dt.getDate()}</b><span>${esc(fWeekday.format(dt))}</span></div>
    <div class="dinfo"><div class="p">ص ${d.from} – ${d.to} <span class="muted tiny" style="font-weight:500">(${d.to - d.from + 1})</span></div>
      <div class="hij">${esc(hijri(d.date))}${d.date === t ? " • اليوم" : cls.includes("prior") ? " • " + beforeWord() : ""}</div>
      ${d.label ? `<div class="l">${esc(d.label)}</div>` : ""}${state.room?.book?.shamela ? `<div class="row" style="gap:6px">${readerBtn(d.date)}<a class="sh-link" href="${esc(shamelaLink(state.room.book.shamela, d.from))}" target="_blank" rel="noopener">الشاملة ${ic("external-link", 14)}</a></div>` : ""}</div>
    <button class="tick ${isDone ? "on" : ""}" data-act="tick" data-d="${d.date}" aria-label="تم ورد ${esc(d.date)}" aria-pressed="${isDone}">${I.check}</button>
  </div>`;
}

function tabSchedule() {
  const { room } = state;
  const t = S.todayISO();
  const done = new Set(myMember().done);
  const f = state.schedFilter;
  const since = S.sinceOf(myMember());
  const lateList = S.overdue(room.schedule, myMember().done, since, t).late;
  const lateCount = lateList.length;
  let list = room.schedule;
  if (f === "left") list = list.filter((d) => !done.has(d.date));
  if (f === "late") list = lateList;
  const groups = [];
  for (const d of list) {
    const key = d.date.slice(0, 7);
    if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, items: [] });
    groups[groups.length - 1].items.push(d);
  }
  return `<div class="row between">
      <div class="seg">
        <button class="${f === "all" ? "on" : ""}" data-act="filter" data-f="all">الكل (${room.schedule.length})</button>
        <button class="${f === "left" ? "on" : ""}" data-act="filter" data-f="left">المتبقي</button>
        <button class="${f === "late" ? "on" : ""}" data-act="filter" data-f="late">المتأخر${lateCount ? ` (${lateCount})` : ""}</button>
      </div>
      <span class="muted tiny">اضغط ${ic("circle-check", 15)} عند إتمام الورد</span></div>
    ${
      list.length
        ? groups
            .map(
              (g) =>
                `<div class="month-h">${esc(fMonth.format(D(g.key + "-01")))} <span class="muted tiny" style="font-weight:600">${esc(hijri(g.items[0].date, true))}</span></div><div class="day-list">${g.items
                  .map((d) => dayRow(d, done, t))
                  .join("")}</div>`,
            )
            .join("")
        : `<div class="card empty">${pic("leaves", 72, "round")}<h3>لا شيء هنا</h3><p class="muted">${f === "late" ? "لا يوجد عليك أي ورد متأخر" : "أتممت كل الأوراد"}</p></div>`
    }`;
}

function canManage(username) {
  const { room, me } = state;
  if (!me?.isAdmin || username === me.username || username === room.owner) return false;
  if ((room.admins || []).includes(username) && !me.isOwner) return false;
  return true;
}

function memberRows() {
  const { room } = state;
  const t = S.todayISO();
  return state.members
    .map((m) => {
      const st = S.memberStats(room.schedule, m.done, t, S.sinceOf(m));
      return { ...m, st, badges: badgesFor(m, st) };
    })
    .sort((a, b) => b.st.percent - a.st.percent || b.st.doneDays - a.st.doneDays || a.st.behind - b.st.behind);
}

function roleBadge(username) {
  const { room } = state;
  if (username === room.owner) return `<span class="badge">المنشئ</span>`;
  if ((room.admins || []).includes(username)) return `<span class="badge" style="background:var(--ink-3)">مشرف</span>`;
  return "";
}

function tabMembers() {
  const { room, me } = state;
  const t = S.todayISO();
  const entry = room.schedule.find((d) => d.date === t);
  const rows = memberRows();
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.st.percent, 0) / rows.length) : 0;
  const finished = rows.filter((r) => r.st.percent === 100).length;
  const doneToday = entry ? rows.filter((r) => r.done.includes(entry.date)).length : 0;
  const groupPages = rows.reduce((a, r) => a + r.st.donePages, 0);
  return `<div class="card group-card">
      ${ring(avg, "المجموعة", true, 96)}
      <div style="flex:1;min-width:200px"><h3 style="margin:0">لوحة الهمم</h3>
        <div class="muted tiny">قرأتم معاً ${num(groupPages)} صفحة</div>
        <div class="row" style="margin-top:10px;gap:8px">
          ${entry && me.isAdmin ? `<span class="badge ok">أتمّ ورد اليوم ${doneToday} من ${rows.length}</span>` : doneToday ? `<span class="badge ok">${doneToday === 1 ? "واحد أتمّ" : doneToday === 2 ? "اثنان أتمّا" : `${doneToday} أتمّوا`} ورد اليوم</span>` : ""}
          ${finished ? `<span class="badge" style="background:var(--gold);color:var(--ink)">${ic("trophy", 13)} ${finished} ختموا</span>` : ""}
        </div></div>
      <div class="row">${me.isAdmin ? `<button class="btn btn-soft btn-sm" data-act="report">${ic("clipboard-list", 17)} تقرير الأسبوع</button>` : ""}<button class="btn btn-gold btn-sm" data-act="share">${I.share} دعوة</button></div>
    </div>
    ${me.isAdmin ? adminMembers(rows, entry) : peerMembers(rows, entry)}
    <p class="muted tiny" style="text-align:center;margin-top:14px">اضغط <a href="#" data-act="badges">الأوسمة</a> لمعرفة شروط كل وسام</p>`;
}

const byName = (a, b) => a.displayName.localeCompare(b.displayName, "ar");
// ما يراه القارئ: تقدمه هو، ورفقته بأسمائهم مرتبة هجائياً، ومن أتمّ اليوم أو ختم. لا نسب للآخرين ولا ترتيب
function peerMembers(rows, entry) {
  const { me } = state;
  const mine = rows.find((r) => r.username === me.username);
  const others = rows.filter((r) => r !== mine).sort(byName);
  return `${mine ? `<div class="leader" style="margin-top:14px">${memberCard(mine, entry)}</div>` : ""}
    ${others.length ? `<div class="card peers" style="margin-top:12px"><b>رفقتك في القراءة</b>${others
      .map((r) => `<div class="peer">${avatar(r.displayName)}<span class="nm">${esc(r.displayName)} ${roleBadge(r.username)}</span>${r.st.percent === 100 ? `<span class="badge ok">${ic("trophy", 13)} ختم الكتاب</span>` : entry && r.done.includes(entry.date) ? `<span class="badge ok">${ic("check", 13)} ورد اليوم</span>` : ""}</div>`)
      .join("")}</div>` : ""}`;
}
// ما يراه المشرف وحده: من لم يُسجّل بعد أولاً، ثم البقية
const readersN = (n) => (n === 1 ? "قارئ واحد" : n === 2 ? "قارئان" : n <= 10 ? `${n} قرّاء` : `${n} قارئاً`);
function adminMembers(rows, entry) {
  const mine = rows.filter((r) => r.username === state.me.username);
  rows = rows.filter((r) => r.username !== state.me.username);
  const need = rows.filter((r) => r.st.behind > 0).sort((a, b) => b.st.behind - a.st.behind || byName(a, b));
  const ok = rows.filter((r) => !r.st.behind).sort(byName);
  const sec = (t, sub, list) => (list.length ? `<div class="mem-sec"><b>${t}</b><span class="muted tiny">${sub}</span></div><div class="leader">${list.map((r) => memberCard(r, entry)).join("")}</div>` : "");
  return `<div class="only-you">${I.key}<span>هذا التفصيل يظهر للمشرفين وحدهم. القارئ يرى تقدمه وأسماء رفقته فقط.</span></div>
    ${weekForAdmin(rows, mine)}
    ${mine.length ? `<div class="leader" style="margin-top:14px">${mine.map((r) => memberCard(r, entry)).join("")}</div>` : ""}
    ${sec("تنفعهم كلمة طيبة", readersN(need.length), need)}
    ${sec("على الموعد", readersN(ok.length), ok)}`;
}
// أسبوع الغرفة للمشرف: ما قُرئ، ومن أتمّ أوراده ليُشكر. ومن تنفعه كلمة طيبة في القسم الذي يليه
function weekForAdmin(rows, mine) {
  const t = S.todayISO(), ws = weekStart(t), all = [...mine, ...rows], sched = state.room.schedule;
  const due = sched.filter((d) => d.date >= ws && d.date <= t);
  const sum = (a, b) => all.reduce((n, r) => n + pagesOf(sched.filter((d) => d.date >= a && d.date <= b && r.done.includes(d.date))), 0);
  const cur = sum(ws, t), prev = sum(S.addDays(ws, -7), S.addDays(t, -7));
  const full = rows.filter((r) => { const l = due.filter((d) => d.date >= S.sinceOf(r) && (d.date < t || r.done.includes(d.date))); return l.length && l.every((d) => r.done.includes(d.date)); }).sort(byName);
  const notes = (state.notes || []).filter((n) => !isQ(n) && n.date >= ws && n.date <= t).length;
  return `<div class="card wk-room"><b>أسبوع الغرفة</b>
      <p class="muted" style="margin:6px 0 0">${cur ? `قرأتم معاً ${pagesWord(cur)} من أوراد هذا الأسبوع${prev ? (cur > prev ? "، أكثر من الأسبوع الماضي" : cur === prev ? "، مثل الأسبوع الماضي" : `، وكانت ${num(prev)} في مثل هذا اليوم من الأسبوع الماضي`) : ""}` : due.length ? "لم تُسجَّل أوراد هذا الأسبوع بعد" : "لا أوراد في الجدول منذ بداية الأسبوع"}${notes ? `، وكُتبت ${notes === 1 ? "فائدة واحدة" : notes === 2 ? "فائدتان" : `${notes} ${notes <= 10 ? "فوائد" : "فائدة"}`}` : ""}.</p>
      ${full.length ? `<div class="wk-full"><small>أتمّوا أوراد الأسبوع حتى الآن. اضغط الاسم لتشكره:</small><div>${full.map((r) => `<button data-act="msg" data-k="thanks" data-u="${esc(r.username)}">${esc(r.displayName)}</button>`).join("")}</div></div>` : ""}</div>`;
}
// رسالة خاصة جاهزة، يعدّلها المشرف ويرسلها بنفسه. لا يرسل التطبيق شيئاً
function openMsg(u, kind) {
  const m0 = state.members.find((m) => m.username === u);
  if (!m0) return;
  const book = state.room.book.title, link = `${APP_URL}#/room/${state.room.code}`;
  const text = kind === "thanks"
    ? `السلام عليكم ${m0.displayName}\nما شاء الله، أتممت أورادك هذا الأسبوع في «${book}». بارك الله في وقتك، وثباتك يعين من معك.`
    : `السلام عليكم ${m0.displayName}\nنسأل عنك، ونرجو أنك بخير. ورد «${book}» ينتظرك متى تيسّر لك، ولا بأس بما فات: ابدأ من ورد اليوم، وزر «رتّبها لي» يوزّع الباقي على أيام خفيفة.\n${link}`;
  openModal(`<h2>${kind === "thanks" ? "كلمة شكر" : "كلمة طيبة"} إلى ${esc(m0.displayName)}</h2>
      <p class="muted tiny" style="margin:0 0 8px">عدّلها بأسلوبك، ثم أرسلها إليه على الخاص.</p>
      <textarea class="textarea" id="msgT" style="min-height:170px">${esc(text)}</textarea>
      <div class="grid-2" style="margin-top:12px"><button class="btn btn-ghost" id="msgC">${I.copy} نسخ</button><button class="btn btn-gold" id="msgW">إرسال عبر واتساب</button></div>
      <button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إغلاق</button>`,
    (m) => {
      $("#msgC", m).onclick = () => copyText($("#msgT", m).value, "نُسخت الرسالة");
      $("#msgW", m).onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent($("#msgT", m).value)}`, "_blank");
    });
}
function memberCard(r, entry) {
  const { me } = state;
  const isMe = r.username === me.username;
  const todayDone = entry && r.done.includes(entry.date);
  return `<div class="card member ${isMe ? "me" : ""}">
        ${avatar(r.displayName)}
        <div style="min-width:0">
          <div class="nm">${esc(r.displayName)} ${isMe ? `<span class="badge soft">أنت</span>` : ""}${roleBadge(r.username)}</div>
          <div class="bar green" style="margin-top:8px"><i style="width:${r.st.percent}%"></i></div>
          <div class="sub"><span>${num(r.st.donePages)} / ${num(r.st.total)} صفحة</span><span>${r.st.doneDays} ورد</span>
            ${todayDone ? `<span class="badge ok">${ic("check", 13)} ورد اليوم</span>` : ""}
            ${r.st.behind ? `<span class="badge soft">${r.st.behind === 1 ? "ورد سابق" : wirdsNom(r.st.behind)}</span>` : ""}
            ${r.st.streak > 2 ? `<span style="color:var(--gold-ink)">${I.fire} ${r.st.streak}</span>` : ""}</div>
          ${r.badges.length ? `<div class="medals">${r.badges.map((b) => `<span title="${esc(b.name + " — " + b.desc)}">${badgeArt(b, 26)}</span>`).join("")}</div>` : ""}
        </div>
        <div class="row" style="gap:6px;flex-direction:column;align-items:flex-end"><div class="pct">${r.st.percent}%</div>
          ${me.isAdmin && !isMe && r.st.behind ? `<button class="btn btn-gold btn-sm" style="padding:4px 14px" data-act="msg" data-k="kind" data-u="${esc(r.username)}">راسله</button>` : ""}
          ${canManage(r.username) ? `<button class="btn btn-soft btn-sm" style="padding:4px 10px" data-act="member" data-u="${esc(r.username)}" aria-label="إدارة العضو">إدارة ⋯</button>` : ""}</div>
        </div>`;
}

function bookLinksHTML(room) {
  const links = [];
  if (room.book.libId) links.push(`<a class="btn btn-soft btn-sm" href="#/library/${esc(room.book.libId)}">${ic("landmark", 17)} صفحة الكتاب في المكتبة</a>`);
  if (room.book.shamela) links.push(`<a class="btn btn-soft btn-sm" href="${esc(room.book.shamela.url || `https://shamela.ws/book/${room.book.shamela.id}`)}" target="_blank" rel="noopener">${ic("library", 17)} الكتاب في الشاملة ${ic("external-link", 14)}</a>`);
  return links.length ? `<div class="row" style="margin-top:12px">${links.join("")}</div>` : "";
}

function personalTab() {
  const { room } = state;
  const sched = room.schedule;
  const total = sched.reduce((a, d) => a + d.to - d.from + 1, 0);
  const st = S.memberStats(sched, myMember().done);
  return `<div class="card"><div class="row" style="flex-wrap:nowrap;gap:16px">${coverHTML(room)}
      <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(room.book.title)}</h3><div class="muted">${esc(room.book.author || "")}</div>
      <div class="tiny" style="margin-top:6px">ص ${sched[0].from}–${sched[sched.length - 1].to} • ${num(total)} صفحة • ${daysWord(sched.length)} • أنجزت ${st.percent}%</div>
      ${bookLinksHTML(room)}</div></div></div>
    <div class="card" style="margin-top:16px">
      <div class="stack" style="gap:8px">
        ${room.paused ? `<div><b>مؤجّل منذ:</b> ${esc(fWeekday.format(D(room.paused)))} ${esc(fFull.format(D(room.paused)))}</div>` : `<div><b>البداية:</b> ${esc(fWeekday.format(D(sched[0].date)))} ${esc(fFull.format(D(sched[0].date)))}</div>
        <div><b>الختم:</b> ${esc(fWeekday.format(D(sched[sched.length - 1].date)))} ${esc(fFull.format(D(sched[sched.length - 1].date)))} <span class="muted tiny">(${esc(hijri(sched[sched.length - 1].date, true))})</span></div>`}
        <div><b>متوسط الورد:</b> ${Math.round(total / sched.length)} صفحة</div>
      </div>
      ${st.percent >= 100 ? "" : room.paused ? `<button class="btn btn-gold btn-block" style="margin-top:16px" data-act="resume">${I.book} أكمل القراءة</button>` : `<button class="btn btn-soft btn-block" style="margin-top:16px" data-act="shelve">${ic("bookmark", 17)} أجّل الكتاب</button>`}
      <div class="grid-2" style="margin-top:8px"><a class="btn btn-primary" href="#/room/${esc(room.code)}/edit">${ic("pencil", 17)} تعديل الخطة</a><button class="btn btn-danger" data-act="del">${I.trash} حذف القراءة</button></div>
    </div>`;
}

function tabRoom() {
  const { room, me } = state;
  if (room.private) return personalTab();
  const p = room.plan || {};
  const sched = room.schedule;
  const total = sched.reduce((a, d) => a + d.to - d.from + 1, 0);
  const wd = (p.weekdays || []).map((i) => WEEKDAYS[i]).join("، ");
  const hol = (p.holidays || []).filter((h) => h.from);
  const nameOfUser = (u) => state.members.find((m) => m.username === u)?.displayName || u;
  const admins = (room.admins || []).map(nameOfUser);
  return `<div class="card stack">
      <div class="card-title"><span class="ic">${I.key}</span><div><h3>رمز الغرفة</h3><div class="muted tiny">${room.locked ? "الانضمام موقوف حالياً" : "شاركه مع من تريد أن يقرأ معك"}</div></div></div>
      <div class="code-show">${esc(room.code)}</div>
      <div class="grid-2"><button class="btn btn-primary" data-act="share">${I.share} مشاركة رابط الدعوة</button><button class="btn btn-ghost" data-act="copycode">${I.copy} نسخ الرمز</button></div>
    </div>
    ${
      me.isAdmin
        ? `<div class="card" style="margin-top:16px">
      <div class="card-title"><span class="ic">${ic("wrench", 20)}</span><div><h3>أدوات المشرف</h3><div class="muted tiny">${me.isCreator ? "أنت منشئ الغرفة" : me.isSiteAdmin ? "صلاحيتك: مدير الموقع" : "أنت مشرف في هذه الغرفة"}</div></div></div>
      <div class="tools">
        <button class="tool" data-act="report"><b>${ic("clipboard-list", 24)}</b><span>تقرير أسبوعي للواتساب</span></button>
        <button class="tool" data-act="duties"><b>${ic("calendar-days", 24)}</b><span>المسؤولون الأسبوعيون</span></button>
        ${gather.tools()}
        <button class="tool" data-act="csv"><b>${ic("file-spreadsheet", 24)}</b><span>تصدير الإنجاز Excel</span></button>
        <a class="tool" href="#/room/${esc(room.code)}/edit"><b>${ic("pencil", 24)}</b><span>تعديل الكتاب والخطة</span></a>
        <button class="tool" data-act="gotoTab" data-t="members"><b>${ic("users", 24)}</b><span>إدارة الأعضاء</span></button>
        <button class="tool" data-act="lock" data-v="${room.locked ? "0" : "1"}"><b>${ic(room.locked ? "lock-open" : "lock", 24)}</b><span>${room.locked ? "فتح الانضمام بالرمز" : "إيقاف الانضمام بالرمز"}</span></button>
      </div>
      <div class="muted tiny" style="margin-top:12px">المشرفون: ${esc([nameOfUser(room.owner) + " (المنشئ)", ...admins].join("، "))}${me.isOwner ? " — امنح الإشراف من «إدارة ⋯» بجانب اسم العضو" : ""}</div>
      ${
        (room.banned || []).length
          ? `<div style="margin-top:14px"><b class="tiny">الممنوعون من العودة:</b><div class="row" style="margin-top:6px">${room.banned
              .map((u) => `<span class="chip" style="display:inline-flex;gap:6px;align-items:center">${esc(u)}<button class="btn btn-sm btn-ghost" style="padding:2px 8px" data-act="unban" data-u="${esc(u)}">رفع المنع</button></span>`)
              .join("")}</div></div>`
          : ""
      }
    </div>`
        : ""
    }
    <div class="card" style="margin-top:16px">
      <div class="card-title"><span class="ic">${I.book}</span><h3>خطة القراءة</h3></div>
      ${room.description ? `<p style="margin-top:0">${esc(room.description)}</p>` : ""}
      ${bookLinksHTML(room)}
      <div class="summary">
        <div class="stat"><b>${sched[0].from}–${sched[sched.length - 1].to}</b><span>نطاق الصفحات</span></div>
        <div class="stat"><b>${num(total)}</b><span>مجموع الصفحات</span></div>
        <div class="stat"><b>${sched.length}</b><span>يوم قراءة</span></div>
        <div class="stat"><b>${Math.round(total / sched.length)}</b><span>متوسط الورد</span></div>
      </div>
      <div class="stack" style="margin-top:16px;gap:8px">
        <div><b>البداية:</b> ${esc(fWeekday.format(D(sched[0].date)))} ${esc(fFull.format(D(sched[0].date)))} <span class="muted tiny">(${esc(hijri(sched[0].date, true))})</span></div>
        <div><b>الختم:</b> ${esc(fWeekday.format(D(sched[sched.length - 1].date)))} ${esc(fFull.format(D(sched[sched.length - 1].date)))} <span class="muted tiny">(${esc(hijri(sched[sched.length - 1].date, true))})</span></div>
        ${wd ? `<div><b>أيام القراءة:</b> ${esc(wd)}</div>` : ""}
        ${hol.length ? `<div><b>الإجازات:</b> ${hol.map((h) => `${esc(h.name || "إجازة")} (${esc(fDayMonth.format(D(h.from)))}${h.to && h.to !== h.from ? " – " + esc(fDayMonth.format(D(h.to))) : ""})${h.read ? " — يُقرأ فيها" : ""}`).join("، ")}</div>` : ""}
        ${p.chapters?.length ? `<div><b>الفهرس:</b> ${p.chapters.length} عنواناً${p.useChapters ? " — التقسيم يراعي حدود الفصول" : ""}</div>` : ""}
      </div>
    </div>
    <div class="card" style="margin-top:16px">
      ${
        me.isOwner
          ? `<button class="btn btn-danger btn-block" data-act="del">${I.trash} حذف الغرفة نهائياً</button>${me.isMember && !me.isCreator ? `<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="leave">مغادرة الغرفة</button>` : ""}`
          : `<button class="btn btn-danger btn-block" data-act="leave">مغادرة الغرفة</button>`
      }
    </div>`;
}

async function toggleDay(date) {
  if (state.demo) return askSignup(whyShow("tick"));
  const mine = state.members.find((m) => m.username === state.user.username);
  if (!mine) return toast("انضم إلى الغرفة أولاً لتسجيل إنجازك", true);
  const was = mine.done.includes(date), n = (mine.n = (mine.n || 0) + 1);
  const before = S.memberStats(state.room.schedule, mine.done).percent;
  mine.done = was ? mine.done.filter((d) => d !== date) : [...mine.done, date].sort();
  drawRoom(false);
  const after = S.memberStats(state.room.schedule, mine.done).percent;
  if (!was) {
    sfx.stamp();
    confetti(after === 100 ? 260 : 120);
    toast(after === 100 ? "ختمت الكتاب! بارك الله في همتك" : CHEERS[Math.floor(Math.random() * CHEERS.length)], false, 3200);
  }
  try {
    const r = await api(`rooms/${state.room.code}/progress`, { method: "POST", body: { date, done: !was } });
    if (mine.n === n) mine.done = r.done; // ردّ ضغطة أقدم لا يمحو ما بعدها
  } catch (e) {
    mine.done = was ? [...mine.done, date].sort() : mine.done.filter((d) => d !== date);
    drawRoom(false);
    toast(e.message, true);
  }
  void before;
}

const myLate = () => S.overdue(state.room.schedule, myMember().done, S.sinceOf(myMember())).late;
async function tickRoomCatch() {
  const mine = state.members.find((m) => m.username === state.user.username), v = mine && planView(state.room.code, myLate());
  if (!v || v.wait) return;
  const on = !v.done, was = mine.done, dates = (on ? v.open : v.items).map((x) => x.date).filter((d) => state.room.schedule.some((x) => x.date === d));
  if (!dates.length) return;
  mine.done = on ? [...new Set([...was, ...dates])].sort() : was.filter((d) => !dates.includes(d));
  tracker.plans.effort(on);
  drawRoom(false);
  if (on) {
    sfx.stamp();
    confetti(v.left ? 40 : 160);
    toast(v.left ? "أحسنت، خطوة أقرب إلى الموعد" : "لحقت بالموعد، زادك الله همة", false, 3000);
  }
  try {
    mine.done = (await api(`rooms/${state.room.code}/progress`, { method: "POST", body: { dates, done: on } })).done;
  } catch (e) {
    mine.done = was;
    tracker.plans.effort(!on);
    drawRoom(false);
    toast(e.message, true);
  }
}

async function markAllLate(prior = false) {
  const t = S.todayISO();
  const mine = state.members.find((m) => m.username === state.user.username);
  const split = S.overdue(state.room.schedule, mine.done, S.sinceOf(mine), t);
  const late = split[prior ? "prior" : "late"].map((d) => d.date);
  if (!late.length) return;
  if (!(await confirmBox(prior ? `أوراد ${beforeWord()}` : "قرأت ما فات؟", `نسجّل لك ${wirdsWord(late.length)} على أنك قرأتها.`, "نعم، قرأتها"))) return;
  try {
    const r = await api(`rooms/${state.room.code}/progress`, { method: "POST", body: { dates: late, done: true } });
    mine.done = r.done;
    drawRoom(false);
    confetti(160);
    toast(prior ? `سجّلنا ما قرأته ${beforeWord()}` : "أحسنت، عدت إلى الموعد");
  } catch (e) {
    toast(e.message, true);
  }
}

async function kickMember(u, n, ban = false) {
  const ok = ban
    ? await confirmBox("طرد ومنع", `سيُطرد «${n}» من الغرفة ويُحذف إنجازه فيها، ولن يستطيع العودة بالرمز حتى يُرفع عنه المنع.`, "طرد", true)
    : await confirmBox("إزالة مشارك", `هل تريد إزالة «${n}» من الغرفة؟ سيُحذف إنجازه فيها، ويمكنه العودة بالرمز.`, "إزالة", true);
  if (!ok) return;
  try {
    await api(`rooms/${state.room.code}/members/${encodeURIComponent(u)}${ban ? "?ban=1" : ""}`, { method: "DELETE" });
    if (ban) state.room.banned = [...(state.room.banned || []), u];
    state.members = state.members.filter((m) => m.username !== u);
    drawRoom(false);
    toast("تمت الإزالة");
  } catch (e) {
    toast(e.message, true);
  }
}
async function leaveRoom() {
  if (!(await confirmBox("مغادرة الغرفة", "سيُحذف إنجازك في هذه الغرفة. يمكنك العودة بالرمز لاحقاً لكن بإنجاز جديد.", "مغادرة", true))) return;
  try {
    await api(`rooms/${state.room.code}/leave`, { method: "POST" });
    toast("غادرت الغرفة");
    location.hash = "#/";
  } catch (e) {
    toast(e.message, true);
  }
}
async function deleteRoom() {
  const msg = state.room.private ? `ستُحذف قراءة «${state.room.name}» وإنجازك وفوائدك فيها نهائياً.` : `ستُحذف غرفة «${state.room.name}» وكل إنجاز المشاركين فيها نهائياً.`;
  if (!(await confirmBox(state.room.private ? "حذف القراءة" : "حذف الغرفة", msg, "حذف نهائي", true))) return;
  try {
    await api(`rooms/${state.room.code}`, { method: "DELETE" });
    toast("حُذفت الغرفة");
    state.room = null;
    location.hash = "#/";
  } catch (e) {
    toast(e.message, true);
  }
}

/* ================= معالج الإنشاء والتعديل ================= */
function defaultStart() {
  return S.todayISO();
}
function newDraft() {
  return {
    name: "",
    description: "",
    book: { title: "", author: "" },
    coverData: null,
    coverUrl: null,
    removeCover: false,
    plan: {
      startPage: 1,
      endPage: "",
      startDate: defaultStart(),
      mode: "days",
      days: 30,
      ppd: 10,
      endDate: S.addDays(defaultStart(), 30),
      weekdays: [0, 1, 2, 3, 4],
      holidays: [],
      chapters: [],
      useChapters: true,
      chapterStrength: "flex",
      chapterLevel: "1",
    },
    schedule: [],
  };
}

let W = null; // حالة المعالج

// كتاب يتبع كتاباً في الغرفة نفسها: الاسم والأيام والإجازات من الغرفة السابقة
async function afterRoom(from) {
  if (!from) return;
  try {
    if (state.room?.code !== from) await loadRoom(from);
    const p = state.room.plan || {};
    W.after = { code: from, title: state.room.book.title, n: state.members.length };
    W.d.name = state.room.name;
    if (p.weekdays?.length) W.d.plan.weekdays = [...p.weekdays];
    W.d.plan.mode = "ppd"; // بمتوسط وِرد الغرفة السابقة، فالكتاب الجديد قد يختلف حجمه
    W.d.plan.ppd = Math.max(1, Math.round(pagesOf(state.room.schedule) / state.room.schedule.length));
    W.d.plan.holidays = (p.holidays || []).filter((h) => (h.to || h.from) >= S.todayISO());
  } catch {}
}
async function renderWizard(code, personal = false) {
  W = { step: 1, code: code ? code.toUpperCase() : null, d: newDraft(), warnings: [], aiBusy: false, showPaste: false, personal, src: "shamela", results: null, busy: false, addToLibrary: true, secBusy: false };
  if (W.code) {
    try {
      if (state.room?.code !== W.code) await loadRoom(W.code);
      if (!state.me?.isAdmin) {
        toast("التعديل لمشرفي الغرفة فقط", true);
        location.hash = `#/room/${W.code}`;
        return;
      }
      const r = state.room;
      W.personal = !!r.private;
      W.src = r.book?.shamela ? "shamela" : r.book?.libId ? "library" : "manual";
      W.d = {
        ...newDraft(),
        name: r.name,
        description: r.description || "",
        book: { ...r.book },
        coverUrl: r.coverV || null,
        plan: { ...newDraft().plan, ...(r.plan || {}) },
      };
      if (!W.d.plan.endPage) W.d.plan.endPage = r.schedule[r.schedule.length - 1].to;
      W.keep = { key: planKey(W.d.plan), schedule: r.schedule };
    } catch (e) {
      toast(e.message, true);
      location.hash = "#/";
      return;
    }
  } else if (state.query?.get("sh")) {
    const id = +state.query.get("sh"), from = state.query.get("from");
    await afterRoom(from);
    await loadCatalog().catch(() => {});
    const b = CATALOG?.byId[id];
    W.results = b ? [{ id, title: cleanTitle(b.name), author: CATALOG.authors[b.a]?.name || "" }] : [];
    await pickShamela(id);
    return;
  } else if (state.query?.get("title")) {
    // كتاب فاز في تصويت الغرفة: يُبحث عنه، وتأتي خطة الغرفة السابقة معه
    await afterRoom(state.query.get("from"));
    await runBookSearch(state.query.get("title").slice(0, 90));
    return;
  } else if (state.query?.get("lib")) {
    drawWizard();
    await pickLibrary(state.query.get("lib"));
    return;
  }
  drawWizard();
}

const STEPS = ["الكتاب", "الصفحات والفهرس", "الأيام والإجازات", "التقسيم الذكي"];

function drawWizard() {
  const s = W.step;
  app.innerHTML = `${topbar()}<main class="wrap"><div class="wizard view">
    <div class="row between"><h2 style="margin:0">${W.code ? (W.personal ? "تعديل القراءة" : "تعديل الغرفة") : W.personal ? "قراءة فردية جديدة" : "غرفة قراءة جديدة"}</h2>
      <a class="btn btn-ghost btn-sm" href="${W.code ? `#/room/${W.code}` : "#/"}">إلغاء</a></div>
    <div class="steps">${STEPS.map((t, i) => `<div class="step ${i + 1 === s ? "on" : i + 1 < s ? "done" : ""}"><i></i><span>${t}</span></div>`).join("")}</div>
    <div id="wbody">${[step1, step2, step3, step4][s - 1]()}</div>
  </div></main>
  <div class="wiz-foot"><div class="in">
    ${s > 1 ? `<button class="btn btn-ghost" data-act="prev">${I.back} السابق</button>` : "<span></span>"}
    ${s < 4 ? `<button class="btn btn-primary" data-act="next">التالي ${I.next}</button>` : `<button class="btn btn-gold" data-act="submit">${W.code ? "حفظ التعديلات" : W.personal ? "ابدأ القراءة" : "إنشاء الغرفة"} ${I.check}</button>`}
  </div></div>`;
  bindWizard();
}

function bookSourceHTML() {
  const d = W.d;
  const linked = d.book.shamela || d.book.libId;
  if (linked) {
    return `<div class="card linked-book"><div class="row" style="flex-wrap:nowrap;gap:14px">
      <span class="ic" style="width:42px;height:42px;border-radius:12px;background:var(--gold-soft);display:grid;place-items:center;color:var(--gold-ink)">${ic(d.book.shamela ? "library" : "landmark", 22)}</span>
      <div style="flex:1;min-width:0"><b>${esc(d.book.title)}</b><div class="muted tiny">${esc(d.book.author || "")}${d.book.shamela ? " • من المكتبة الشاملة" : " • من المكتبة العامة"} • ص ${esc(d.plan.startPage)}–${esc(d.plan.endPage)} • ${d.plan.chapters.length} عنواناً في الفهرس</div>
      ${d.book.shamela ? `<a class="tiny" href="${esc(d.book.shamela.url || `https://shamela.ws/book/${d.book.shamela.id}`)}" target="_blank" rel="noopener">فتح الكتاب في الشاملة ${ic("external-link", 13)}</a>` : ""}</div>
      ${W.code ? "" : `<button class="btn btn-ghost btn-sm" data-act="unlink">تغيير</button>`}</div></div>`;
  }
  const tabs = [
    ["shamela", `${ic("library", 16)} من الشاملة`],
    ["library", `${ic("landmark", 16)} من المكتبة العامة`],
    ["manual", `${ic("pen-line", 16)} إدخال يدوي`],
  ];
  const res = W.results;
  return `<div class="card stack">
    <div class="card-title" style="margin:0"><span class="ic">${I.book}</span><div><h3>اختر الكتاب</h3><div class="muted tiny">ابحث في الشاملة أو المكتبة العامة لتأتي الصفحات والفهرس جاهزة</div></div></div>
    <div class="seg" style="width:100%">${tabs.map(([k, l]) => `<button class="${W.src === k ? "on" : ""}" style="flex:1" data-act="src" data-v="${k}">${l}</button>`).join("")}</div>
    ${
      W.src === "manual"
        ? `<div class="muted tiny">اكتب بيانات الكتاب بالأسفل، وأدخل الصفحات والفهرس في الخطوة التالية.</div>`
        : `<form id="bookSearch" class="row" style="flex-wrap:nowrap"><input class="input" name="q" placeholder="${W.src === "shamela" ? "اسم الكتاب في الشاملة، مثل: رياض الصالحين" : "ابحث في كتب المكتبة العامة"}" value="${esc(W.lastQ || "")}" required minlength="2"><button class="btn btn-primary" ${W.busy ? "disabled" : ""}>${W.busy ? `<span class="spin"></span>` : "بحث"}</button></form>
           ${
             res === null
               ? ""
               : res.length
                 ? `<div class="results">${res
                     .map(
                       (r, i) => `<button class="result" data-act="pick" data-i="${i}">${W.src === "library" ? coverHTML({ code: "", book: { title: r.title }, coverV: null, ...r, libCover: r.coverV ? r.id : null }) : `<span class="r-ic">${ic("book-open", 20)}</span>`}
                     <span style="flex:1;min-width:0;text-align:right"><b>${esc(r.title)}</b><small>${esc(r.author || "")}${r.pages ? ` • ${num(r.pages)} صفحة` : ""}${r.readers ? ` • ${r.readers} قارئ` : ""}</small></span>${I.next}</button>`,
                     )
                     .join("")}</div>`
                 : `<div class="muted tiny">لا نتائج — جرّب اسماً أقصر أو اختر «إدخال يدوي»</div>`
           }`
    }
  </div>`;
}

function step1() {
  const d = W.d;
  const cover = d.coverData || (!d.removeCover && d.coverUrl);
  return `${bookSourceHTML()}
  <div class="card stack" style="margin-top:16px">
    <label class="field"><span>${W.personal ? "اسم القراءة" : "اسم الغرفة"}</span><input class="input" data-bind="name" value="${esc(d.name)}" maxlength="80" placeholder="${W.personal ? "مثال: ختمة الرحيق المختوم" : "مثال: حلقة السيرة النبوية"}"></label>
    <div class="grid-2">
      <label class="field"><span>عنوان الكتاب</span><input class="input" data-bind="book.title" value="${esc(d.book.title)}" maxlength="120" placeholder="مثال: الرحيق المختوم" ${d.book.libId ? "readonly" : ""}></label>
      <label class="field"><span>المؤلف <small>(اختياري)</small></span><input class="input" data-bind="book.author" value="${esc(d.book.author)}" maxlength="120" placeholder="مثال: صفي الرحمن المباركفوري" ${d.book.libId ? "readonly" : ""}></label>
    </div>
    ${W.personal ? "" : `<label class="field"><span>وصف أو هدف القراءة <small>(اختياري)</small></span><textarea class="textarea" style="min-height:80px" data-bind="description" maxlength="400" placeholder="مثال: نقرأ السيرة معاً ونلتقي أسبوعياً لمدارسة ما قرأناه">${esc(d.description)}</textarea></label>`}
    <div class="field"><span>صورة غلاف الكتاب</span>
      <label class="drop">
        <input type="file" accept="image/*" id="coverIn">
        <div class="cover" id="covPrev">${cover ? `<img src="${esc(cover)}" alt="">` : (printedCover(shIdOf(d.book)) ? `<img src="${printedCover(shIdOf(d.book))}" alt="">` : genCoverInner(d.book.title || "الغلاف", d.book.author || "", shIdOf(d.book) || d.book.title))}</div>
        <div><b>${cover ? "تغيير صورة الغلاف" : "اختر صورة الغلاف"}</b><div class="muted tiny">صوّر غلاف الكتاب أو اختر صورة من جهازك</div>
        ${cover ? `<button type="button" class="btn btn-sm btn-ghost" style="margin-top:8px" data-act="rmcover">${I.trash} إزالة</button>` : ""}</div>
      </label>
    </div>
    ${
      !W.code && !d.book.libId
        ? `<label class="row" style="gap:10px"><span class="switch"><input type="checkbox" id="addLib" ${W.addToLibrary ? "checked" : ""}><i></i></span><span class="tiny"><b>إضافة الكتاب إلى المكتبة العامة</b> ليستفيد غيرك من فهرسه</span></label>`
        : ""
    }
  </div>`;
}

async function runBookSearch(q) {
  W.lastQ = q;
  W.busy = true;
  drawWizard();
  try {
    if (W.src === "shamela") W.results = (await api(`shamela/search?q=${encodeURIComponent(q)}`)).books;
    else W.results = (await api(`library?q=${encodeURIComponent(q)}`)).books;
  } catch (e) {
    toast(e.message, true);
    W.results = [];
  }
  W.busy = false;
  drawWizard();
}

function applyBook(b) {
  const d = W.d;
  d.book.title = b.title;
  d.book.author = b.author || "";
  d.book.libId = b.libId || null;
  d.book.shamela = b.shamela || null;
  d.plan.startPage = b.startPage || 1;
  d.plan.endPage = b.endPage || b.pages || "";
  d.plan.chapters = (b.toc || []).map((t) => ({ title: t.title, page: t.page, level: t.level || 1 }));
  d.plan.useChapters = true;
  d.plan.chapterLevel = "all";
  if (b.coverV && b.libId && !d.coverData) {
    d.coverUrl = b.coverV;
    d.removeCover = false;
  }
  if (!d.name) d.name = W.personal ? `قراءة ${b.title}` : b.title;
  W.results = null;
}

async function pickShamela(id) {
  W.busy = true;
  drawWizard();
  try {
    const hit = (W.results || []).find((x) => x.id === id) || {};
    const r = await api(`shamela/book/${id}?title=${encodeURIComponent(hit.title || "")}&author=${encodeURIComponent(hit.author || "")}`);
    const bk = r.book;
    applyBook({
      title: bk.title, author: bk.author, startPage: bk.startPage, endPage: bk.endPage, toc: bk.toc, libId: r.libId, coverV: r.coverV,
      shamela: { id: bk.id, url: bk.url, pageMode: bk.pageMode, map: bk.map },
    });
    toast(bk.pageMode === "printed" ? `جُلب «${bk.title}» بفهرسه من الشاملة` : `جُلب «${bk.title}» — الترقيم حسب صفحات الشاملة لأنه متعدد الأجزاء`, false, 4000);
  } catch (e) {
    toast(e.message, true);
  }
  W.busy = false;
  drawWizard();
}

async function pickLibrary(id) {
  W.busy = true;
  try {
    const r = await api(`library/${encodeURIComponent(id)}`);
    const l = r.book;
    W.src = l.shamela ? "shamela" : "library";
    applyBook({ title: l.title, author: l.author, startPage: l.startPage, endPage: l.endPage, toc: l.toc, libId: l.id, coverV: l.coverV, shamela: l.shamela ? { id: l.shamela.id, url: l.shamela.url, pageMode: l.shamela.pageMode, map: l.shamela.map } : null });
  } catch (e) {
    toast(e.message, true);
  }
  W.busy = false;
  drawWizard();
}

// قراءة صور الفهرس بالذكاء متوقفة على الخادم؛ يُعاد إظهار أزرارها بتغيير هذه القيمة
const AI_TOC = false;
function step2() {
  const p = W.d.plan;
  const total = +p.endPage >= +p.startPage && +p.startPage > 0 ? p.endPage - p.startPage + 1 : 0;
  const ch = p.chapters;
  return `<div class="card stack">
      <div class="card-title"><span class="ic">${I.book}</span><div><h3>نطاق القراءة</h3><div class="muted tiny">من أي صفحة نبدأ وإلى أين نختم</div></div></div>
      <div class="grid-3">
        <label class="field"><span>أول صفحة</span><input class="input" type="number" inputmode="numeric" min="1" data-bind="plan.startPage" data-num value="${esc(p.startPage)}"></label>
        <label class="field"><span>آخر صفحة</span><input class="input" type="number" inputmode="numeric" min="1" data-bind="plan.endPage" data-num value="${esc(p.endPage)}" placeholder="مثال: 480"></label>
        <div class="stat" style="box-shadow:none"><b id="totalP">${total ? num(total) : "—"}</b><span>صفحة للقراءة</span></div>
      </div>
    </div>
    <div class="card stack" style="margin-top:16px">
      <div class="row between"><div class="card-title" style="margin:0"><span class="ic">${I.spark}</span><div><h3>الفهرس <small class="muted" style="font-weight:500">(اختياري)</small></h3><div class="muted tiny">${ch.length ? "نهايات الأوراد تقف عند حدود الفصول ما أمكن" : AI_TOC ? "ارفع صورة الفهرس فيستخرج الذكاء الفصول، ويجعل نهايات الأوراد عند حدودها" : "الصق الفهرس نصاً لتقف الأوراد عند نهايات الفصول، أو تجاوزه"}</div></div></div></div>
      ${ch.length ? `<div class="toc-ready">${I.check}<span>الفهرس جاهز: <b>${num(ch.length)}</b> عنواناً</span></div>` : ""}
      <div class="row">
        ${AI_TOC && !ch.length ? `<label class="btn btn-primary" style="position:relative">${W.aiBusy ? `<span class="spin"></span> يقرأ الذكاء الفهرس…` : `${I.image} رفع صور الفهرس`}
          <input type="file" accept="image/*" multiple id="tocIn" style="position:absolute;inset:0;opacity:0;cursor:pointer" ${W.aiBusy ? "disabled" : ""}></label>` : ""}
        <button class="btn btn-ghost${ch.length ? " btn-sm" : ""}" data-act="paste">${ch.length ? "لصق فهرس آخر" : "لصق الفهرس نصاً"}</button>
        ${ch.length ? `<button class="btn btn-ghost btn-sm" data-act="addch">${I.plus} عنوان</button><button class="btn btn-ghost btn-sm" data-act="clrch">${I.trash} مسح</button>` : ""}
      </div>
      ${
        W.showPaste
          ? `<div class="stack" style="gap:8px"><textarea class="textarea" id="tocText" placeholder="الصق الفهرس هنا، كل عنوان في سطر ومعه رقم صفحته، مثل:\nالمقدمة ..... 5\nالباب الأول: نسبه ومولده ..... 23"></textarea>
             <div class="row"><button class="btn btn-soft btn-sm" data-act="parsetxt">تحليل تلقائي</button>${AI_TOC ? `<button class="btn btn-soft btn-sm" data-act="aitxt">${I.spark} تحليل بالذكاء</button>` : ""}</div></div>`
          : ""
      }
      ${
        ch.length
          ? `<details class="toc-fold" ${W.tocOpen || ch.length <= 8 ? "open" : ""}><summary>راجع العناوين وعدّلها</summary><div class="toc-table">${ch
              .slice(0, W.showAllToc ? ch.length : 30)
              .map(
                (c, i) => `<div class="toc-row">
              <input class="input" data-ch="${i}" data-k="title" value="${esc(c.title)}" placeholder="العنوان">
              <input class="input" type="number" min="1" data-ch="${i}" data-k="page" value="${esc(c.page)}" placeholder="ص">
              <select class="select lvl" data-ch="${i}" data-k="level"><option value="1" ${c.level !== 2 ? "selected" : ""}>رئيس</option><option value="2" ${c.level === 2 ? "selected" : ""}>فرعي</option></select>
              <button class="btn btn-soft btn-icon" data-act="delch" data-i="${i}" aria-label="حذف">${I.trash}</button></div>`,
              )
              .join("")}</div>
            ${ch.length > 30 && !W.showAllToc ? `<button class="btn btn-ghost btn-sm btn-block" data-act="alltoc">عرض كل العناوين (${ch.length})</button>` : ""}</details>
            <div class="row between" style="padding:10px 12px;border-radius:14px;background:var(--soft-4)">
              <label class="row" style="gap:10px"><span class="switch"><input type="checkbox" data-bind="plan.useChapters" ${p.useChapters ? "checked" : ""}><i></i></span><b class="tiny">مراعاة حدود الفصول في التقسيم</b></label>
              <div class="seg"><button class="${p.chapterStrength !== "strong" ? "on" : ""}" data-act="set" data-k="chapterStrength" data-v="flex">مرن</button><button class="${p.chapterStrength === "strong" ? "on" : ""}" data-act="set" data-k="chapterStrength" data-v="strong">قوي</button></div>
              <div class="seg"><button class="${p.chapterLevel !== "all" ? "on" : ""}" data-act="set" data-k="chapterLevel" data-v="1">الرئيسة</button><button class="${p.chapterLevel === "all" ? "on" : ""}" data-act="set" data-k="chapterLevel" data-v="all">كل العناوين</button></div>
            </div>`
          : `<div class="muted tiny">بدون فهرس تُقسَّم الصفحات بالتساوي على أيام القراءة.</div>`
      }
    </div>`;
}

function liveInfo() {
  const p = W.d.plan;
  const dates = S.readingDates(p);
  const total = +p.endPage >= +p.startPage && +p.startPage > 0 ? p.endPage - p.startPage + 1 : 0;
  if (!dates.length) return `<span style="color:var(--red)">لا توجد أيام قراءة بهذه الإعدادات</span>`;
  const n = Math.min(dates.length, total || dates.length);
  return `<b>${n}</b> يوم قراءة${total ? ` • نحو <b>${Math.round(total / n)}</b> صفحة يومياً` : ""} • الختم <b>${esc(fDayMonth.format(D(dates[n - 1])))}</b>`;
}

function step3() {
  const p = W.d.plan;
  return `<div class="card stack">
      <div class="card-title"><span class="ic">${I.cal}</span><div><h3>المدة</h3><div class="muted tiny">حدّد البداية ثم اختر طريقة تحديد مدة القراءة</div></div></div>
      <label class="field"><span>تاريخ البداية</span><input class="input" type="date" data-bind="plan.startDate" value="${esc(p.startDate)}"></label>
      <div class="seg">
        <button class="${p.mode === "days" ? "on" : ""}" data-act="set" data-k="mode" data-v="days">عدد أيام القراءة</button>
        <button class="${p.mode === "endDate" ? "on" : ""}" data-act="set" data-k="mode" data-v="endDate">تاريخ الختم</button>
        <button class="${p.mode === "ppd" ? "on" : ""}" data-act="set" data-k="mode" data-v="ppd">صفحات في اليوم</button>
      </div>
      ${
        p.mode === "days"
          ? `<label class="field"><span>عدد أيام القراءة</span><input class="input" type="number" min="1" max="1500" data-bind="plan.days" data-num value="${esc(p.days)}"></label>`
          : p.mode === "ppd"
            ? `<label class="field"><span>عدد الصفحات في كل ورد</span><input class="input" type="number" min="1" data-bind="plan.ppd" data-num value="${esc(p.ppd)}"></label>`
            : `<label class="field"><span>تاريخ الختم</span><input class="input" type="date" data-bind="plan.endDate" value="${esc(p.endDate)}"></label>`
      }
    </div>
    <div class="card stack" style="margin-top:16px">
      <div class="card-title" style="margin:0"><span class="ic">${I.today}</span><div><h3>أيام القراءة في الأسبوع</h3><div class="muted tiny">الأيام غير المحددة تكون أيام راحة بلا ورد</div></div></div>
      <div class="chips">${WEEKDAYS.map((w, i) => `<button class="chip ${p.weekdays.includes(i) ? "on" : ""}" data-act="wd" data-i="${i}">${w}</button>`).join("")}</div>
      <div class="row tiny"><button class="btn btn-sm btn-soft" data-act="wdpreset" data-v="0,1,2,3,4">الأحد – الخميس</button><button class="btn btn-sm btn-soft" data-act="wdpreset" data-v="0,1,2,3,4,5,6">كل الأيام</button><button class="btn btn-sm btn-soft" data-act="wdpreset" data-v="5,6">نهاية الأسبوع</button></div>
    </div>
    <div class="card stack" style="margin-top:16px">
      <div class="row between"><div class="card-title" style="margin:0"><span class="ic">${ic("tree-palm", 20)}</span><div><h3>الإجازات</h3><div class="muted tiny">حدّد الإجازات، وفعّل «نقرأ فيها» إن أردت أن تدخل في القراءة يومياً</div></div></div>
      <button class="btn btn-soft btn-sm" data-act="addhol">${I.plus} إجازة</button></div>
      ${
        p.holidays.length
          ? p.holidays
              .map(
                (h, i) => `<div class="holiday">
          <input class="input nm" data-hol="${i}" data-k="name" value="${esc(h.name)}" placeholder="اسم الإجازة">
          <input class="input" type="date" data-hol="${i}" data-k="from" value="${esc(h.from)}" aria-label="من">
          <input class="input" type="date" data-hol="${i}" data-k="to" value="${esc(h.to)}" aria-label="إلى">
          <label class="rd"><span class="switch"><input type="checkbox" data-hol="${i}" data-k="read" ${h.read ? "checked" : ""}><i></i></span>نقرأ فيها</label>
          <button class="btn btn-soft btn-icon" data-act="delhol" data-i="${i}" aria-label="حذف">${I.trash}</button></div>`,
              )
              .join("")
          : `<div class="muted tiny">لا توجد إجازات — أضف مثلاً إجازة منتصف الفصل أو العيد.</div>`
      }
    </div>
    <div class="alert info" id="live">${I.spark}<div>${liveInfo()}</div></div>`;
}

/** رقم صفحة الشاملة لرقم صفحة مطبوعة */
function shamelaPid(sh, page) {
  if (!sh) return null;
  const map = sh.map || [];
  if (sh.pageMode === "shamela" || !map.length) return page;
  if (page <= map[0][1]) return Math.max(1, page + (map[0][0] - map[0][1]));
  for (let i = 0; i < map.length - 1; i++) {
    const a = map[i],
      b = map[i + 1];
    if (page >= a[1] && page <= b[1]) return b[1] === a[1] ? a[0] : Math.max(1, Math.round(a[0] + ((page - a[1]) * (b[0] - a[0])) / (b[1] - a[1])));
  }
  const l = map[map.length - 1];
  return Math.max(1, page + (l[0] - l[1]));
}
const shamelaLink = (sh, page) => (sh ? `https://shamela.ws/book/${sh.id}/${shamelaPid(sh, page)}` : null);

/* ================= القارئ المدمج (اختياري، يُفعَّل من الإعدادات) =================
   يعرض نص ورد اليوم من الكتاب صفحةً صفحة (من تراث/الشاملة)، ويحفظ موضع القارئ،
   وفي آخر صفحة زر «أتممت الورد». لا يظهر إلا لمن فعّله. */
const readerOn = () => LS.get("reader", false);
const readerBtn = (date, cls = "sh-link") =>
  readerOn() && state.room?.book?.shamela ? `<button class="${cls} rd-open" data-act="read" data-d="${esc(date)}">${I.book} اقرأ هنا</button>` : "";

const RD = { cache: new Map() };
async function rdFetch(bookId, pid) {
  const k = `${bookId}:${pid}`;
  if (!RD.cache.has(k)) RD.cache.set(k, api(`shamela/page/${bookId}?pid=${pid}`).catch((e) => (RD.cache.delete(k), Promise.reject(e))));
  return RD.cache.get(k);
}
/** تنسيق نص الصفحة: فقرات، وأبيات بشطرين، وفواصل */
function rdFormat(text) {
  return String(text || "")
    // عناوين الفصول تأتي وسوماً داخل النص: تتحول إلى عناوين، وتُحذف بقية الوسوم
    .replace(/([٠-٩0-9]+\s*-\s*)?(فصل\s*:?\s*)?<span[^>]*data-type=["']?title["']?[^>]*>([\s\S]*?)<\/span>\s*[.:]?/g, (m, n, f, t) => `\n§§${n ? n.trim() + " " : ""}${f ? f.trim() + " " : ""}${t}\n`)
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      if (/^[\*\s]+$/.test(l)) return `<div class="rd-sep">۞</div>`;
      if (/^[.،:\s]+$/.test(l)) return "";
      if (/\.{4,}|…{2,}/.test(l)) {
        // بيت شعر بنقاط بين الشطرين
        const hs = l.split(/\s*(?:\.{4,}|…{2,})\s*/).filter(Boolean);
        return `<div class="rd-verse ${hs.length < 2 ? "one" : ""}">${hs.map((h) => `<span>${esc(h)}</span>`).join("")}</div>`;
      }
      if (l.startsWith("§§")) return `<h4 class="rd-h2">${esc(l.slice(2).trim())}</h4>`;
      const parts = l.split(/\s+…\s+|\s+\.\.\.\s+/);
      if (parts.length === 2 && l.length < 160) return `<div class="rd-verse"><span>${esc(parts[0])}</span><span>${esc(parts[1])}</span></div>`;
      return `<p>${esc(l).replace(/([٠-٩]+)(?=[\s.،:؛]|$)/g, (m, d, i, s) => (i > 0 && /[^\s(٠-٩-]/.test(s[i - 1]) ? `<sup>${d}</sup>` : m))}</p>`;
    })
    .join("");
}

function openReader(date) {
  const room = state.room;
  const sh = room?.book?.shamela;
  const entry = room?.schedule?.find((d) => d.date === date);
  if (!sh || !entry) return;
  const pidFrom = shamelaPid(sh, entry.from);
  const pidTo = Math.max(pidFrom, shamelaPid(sh, entry.to));
  const posKey = `rdpos.${room.code}.${date}`;
  let pid = Math.min(Math.max(LS.get(posKey, pidFrom), pidFrom), pidTo + 40);
  let size = LS.get("rdsize", 1);
  const SIZES = [17, 19, 21, 24, 27];
  const mine = myMember();
  const host = document.createElement("div");
  host.className = "reader";
  host.setAttribute("role", "dialog");
  host.setAttribute("aria-label", "القارئ");
  host.innerHTML = `
    <header class="rd-top">
      <button class="rd-icon" data-r="close" aria-label="إغلاق القارئ">${ic("x", 20)}</button>
      <div class="rd-title"><b>${esc(room.book.title)}</b><small id="rdSub"></small></div>
      <button class="rd-icon" data-r="size" aria-label="حجم الخط">أ<small>أ</small></button>
    </header>
    <div class="rd-progress"><i id="rdBar"></i></div>
    <div class="rd-scroll" id="rdScroll"><article class="rd-page" id="rdPage"></article></div>
    <footer class="rd-nav">
      <button class="btn btn-ghost" data-r="prev">${I.back} السابقة</button>
      <span class="rd-pno" id="rdPno"></span>
      <button class="btn btn-primary" data-r="next" id="rdNext">التالية ${I.next}</button>
    </footer>`;
  document.body.appendChild(host);
  document.documentElement.classList.add("reading");
  const page = $("#rdPage", host);
  const setSize = () => host.style.setProperty("--rd-size", SIZES[size] + "px");
  setSize();

  const total = pidTo - pidFrom + 1;
  async function show(dir = 0) {
    LS.set(posKey, pid);
    const idx = pid - pidFrom + 1;
    $("#rdSub", host).textContent = idx <= total ? `ورد ${hijri(date)} · صفحة ${num(idx)} من ${num(total)}` : `قراءة إضافية بعد الورد`;
    $("#rdBar", host).style.width = Math.min(100, (idx / total) * 100) + "%";
    const isLast = pid >= pidTo;
    const doneAlready = mine?.done?.includes(date);
    const nb = $("#rdNext", host);
    nb.innerHTML = isLast && idx <= total ? (doneAlready ? `${I.check} تمّ الورد` : `${I.check} أتممت الورد`) : `التالية ${I.next}`;
    nb.className = "btn " + (isLast && idx <= total ? "btn-gold" : "btn-primary");
    $('[data-r="prev"]', host).disabled = pid <= 1;
    page.classList.remove("turn-next", "turn-prev");
    page.innerHTML = `<div class="rd-loading"><span class="spin"></span></div>`;
    try {
      const d = await rdFetch(sh.id, pid);
      if (d.end) {
        page.innerHTML = `<div class="rd-empty">انتهى الكتاب ۞</div>`;
        return;
      }
      const body = rdFormat(d.text);
      const heads = (d.headings || []).filter((h) => normAr(h) !== normAr(room.book.title) && !normAr(room.book.title).startsWith(normAr(h)) && !body.includes(esc(h)));
      page.innerHTML = `${heads.slice(-1).map((h) => `<h3 class="rd-h">${esc(h)}</h3>`).join("")}<div class="rd-text">${body || `<p class="muted">صفحة فارغة</p>`}</div>
        ${isLast && idx <= total ? `<div class="rd-end">۞ هنا ينتهي ورد اليوم ۞${idx <= total ? `<button class="rd-more" data-r="more">تابع القراءة بعد الورد</button>` : ""}</div>` : ""}`;
      $("#rdPno", host).textContent = d.page ? `ص ${num(d.page)}${d.vol && d.vol !== "1" ? ` · ج${d.vol}` : ""}` : "";
      if (dir) {
        void page.offsetWidth;
        page.classList.add(dir > 0 ? "turn-next" : "turn-prev");
        sfx.flip();
      }
      $("#rdScroll", host).scrollTop = 0;
      // تجهيز الصفحة التالية مسبقاً
      rdFetch(sh.id, pid + 1).catch(() => {});
    } catch (e) {
      page.innerHTML = `<div class="rd-empty">${esc(e.message)}<br><button class="btn btn-soft btn-sm" data-r="retry" style="margin-top:12px">إعادة المحاولة</button>
        <a class="btn btn-ghost btn-sm" style="margin-top:12px" href="${esc(shamelaLink(sh, entry.from))}" target="_blank" rel="noopener">افتح في الشاملة ${ic("external-link", 14)}</a></div>`;
    }
  }
  const close = () => {
    host.classList.add("leaving");
    document.documentElement.classList.remove("reading");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => host.remove(), 220);
  };
  const next = async () => {
    if (pid >= pidTo && pid - pidFrom + 1 <= total) {
      if (!mine?.done?.includes(date)) {
        close();
        await toggleDay(date);
        LS.set(posKey, pidFrom);
      } else close();
      return;
    }
    pid++;
    show(1);
  };
  const prev = () => {
    if (pid > 1) {
      pid--;
      show(-1);
    }
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") next();
    if (e.key === "ArrowRight") prev();
  };
  document.addEventListener("keydown", onKey);
  host.addEventListener("click", (e) => {
    const r = e.target.closest("[data-r]")?.dataset.r;
    if (r === "close") { sfx.close(); close(); }
    if (r === "next") next();
    if (r === "prev") prev();
    if (r === "retry") show();
    if (r === "more") {
      pid++;
      show(1);
    }
    if (r === "size") {
      size = (size + 1) % SIZES.length;
      LS.set("rdsize", size);
      setSize();
    }
  });
  // السحب: في الكتاب العربي تُقلب الصفحة التالية من اليسار إلى اليمين
  let sx = null,
    sy = 0;
  host.addEventListener("touchstart", (e) => ((sx = e.touches[0].clientX), (sy = e.touches[0].clientY)), { passive: true });
  host.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx,
      dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) dx > 0 ? next() : prev();
  });
  show();
}

async function fetchShamelaLabels(manual) {
  const sh = W.d.book.shamela;
  if (!sh || !W.d.schedule.length || W.secBusy) return;
  if (W.d.schedule.length > 120) {
    if (manual) toast("الجدول طويل؛ عناوين الشاملة تُجلب لـ 120 يوماً كحد أعلى", true);
    return;
  }
  W.secBusy = true;
  if (W.step === 4) drawWizard();
  try {
    const ids = W.d.schedule.map((d) => shamelaPid(sh, d.from));
    const { titles } = await api("shamela/sections", { method: "POST", body: { id: sh.id, pageIds: ids } });
    let n = 0;
    W.d.schedule.forEach((d, i) => {
      const t = titles[ids[i]];
      if (t) {
        d.label = t;
        n++;
      }
    });
    W.labelsFromShamela = n > 0;
    if (manual) toast(n ? `أُضيفت عناوين الموضوعات لـ ${n} يوماً من الشاملة` : "لم تُوجد عناوين إضافية", !n);
  } catch (e) {
    if (manual) toast(e.message, true);
  }
  W.secBusy = false;
  if (W.step === 4) drawWizard();
}

const planKey = (p) => JSON.stringify([+p.startPage, +p.endPage, p.startDate, p.mode, p.mode === "days" ? +p.days : p.mode === "ppd" ? +p.ppd : p.endDate, p.weekdays, p.holidays.filter((h) => h.from), p.useChapters, p.chapterStrength, p.chapterLevel, p.chapters.filter((c) => c.title?.trim() && +c.page > 0).sort((a, b) => a.page - b.page).map((c) => [c.title, +c.page, c.level])]);
function regenerate(force = false) {
  W.labelsFromShamela = false;
  if (!force && W.keep?.key === planKey(W.d.plan)) { // عُدّل الاسم أو الغلاف وحده: يبقى الجدول كما هو
    W.d.schedule = W.keep.schedule.map((d) => ({ ...d }));
    W.warnings = [];
    return;
  }
  const r = S.buildSchedule(W.d.plan);
  W.d.schedule = r.schedule;
  W.warnings = r.warnings;
}

function step4() {
  const sch = W.d.schedule;
  if (!sch.length) return `<div class="alert">${esc(W.warnings[0] || "تعذّر التقسيم، راجع الخطوات السابقة")}</div>`;
  const sizes = sch.map((d) => d.to - d.from + 1);
  const total = sizes.reduce((a, b) => a + b, 0);
  const p = W.d.plan;
  const usedChapters = p.useChapters && p.chapters.length;
  const t = S.todayISO();
  return `<div class="row between" style="margin-bottom:14px"><span class="ai-badge">${I.spark} تقسيم ذكي${usedChapters ? " حسب الفهرس" : ""}</span>
      <div class="row">${W.d.book.shamela ? `<button class="btn btn-soft btn-sm" data-act="shsec" ${W.secBusy ? "disabled" : ""}>${W.secBusy ? `<span class="spin"></span> عناوين الشاملة…` : `${ic("library", 17)} عناوين الموضوعات من الشاملة`}</button>` : ""}<button class="btn btn-soft btn-sm" data-act="regen">أعد التقسيم</button></div></div>
    ${W.labelsFromShamela ? `<div class="alert ok" style="margin:0 0 12px">${I.check}<div>عناوين الموضوعات لكل يوم مأخوذة من الشاملة، ولكل ورد رابط يفتح صفحته فيها.</div></div>` : ""}
    ${W.warnings.map((w) => `<div class="alert info" style="margin:0 0 12px">${esc(w)}</div>`).join("")}
    ${W.code ? `<div class="alert info" style="margin:0 0 12px">يبقى إنجاز المشاركين محفوظاً للأيام التي بقي تاريخها في الجدول الجديد.</div>` : ""}
    <div class="summary">
      <div class="stat"><b>${sch.length}</b><span>يوم قراءة</span></div>
      <div class="stat"><b>${Math.round(total / sch.length)}</b><span>متوسط الصفحات</span></div>
      <div class="stat"><b>${Math.min(...sizes)}–${Math.max(...sizes)}</b><span>أقل وأكثر ورد</span></div>
      <div class="stat good"><b style="font-size:17px">${esc(fDayMonth.format(D(sch[sch.length - 1].date)))}</b><span>يوم الختم</span></div>
    </div>
    <div class="preview" style="margin-top:14px"><table>
      <thead><tr><th class="hn">#</th><th>اليوم</th><th>الصفحات</th><th>العدد</th>${usedChapters || W.labelsFromShamela ? "<th>الموضوع</th>" : ""}</tr></thead>
      <tbody>${sch
        .map(
          (d, i) => `<tr ${d.date === t ? 'style="background:var(--field)"' : ""}><td class="muted hn">${i + 1}</td>
        <td><b>${esc(fWeekday.format(D(d.date)))}</b> <span class="muted tiny">${esc(fDayMonth.format(D(d.date)))}</span><div class="tiny" style="color:#8a6516">${esc(hijri(d.date))}</div></td>
        <td class="pg">${d.from} – ${d.to}</td><td>${d.to - d.from + 1}</td>${usedChapters || W.labelsFromShamela ? `<td class="lb">${esc(d.label)}</td>` : ""}</tr>`,
        )
        .join("")}</tbody></table></div>`;
}

function setPath(obj, path, val) {
  const ks = path.split(".");
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
  o[ks[ks.length - 1]] = val;
}

function refreshLive() {
  const live = $("#live div");
  if (live) live.innerHTML = liveInfo();
  const tp = $("#totalP");
  if (tp) {
    const p = W.d.plan;
    const total = +p.endPage >= +p.startPage && +p.startPage > 0 ? p.endPage - p.startPage + 1 : 0;
    tp.textContent = total ? num(total) : "—";
  }
}

function bindWizard() {
  const body = $("#wbody");
  body.oninput = body.onchange = (e) => {
    const el = e.target;
    if (el.dataset.bind) {
      const v = el.type === "checkbox" ? el.checked : el.dataset.num !== undefined ? (el.value === "" ? "" : +el.value) : el.value;
      setPath(W.d, el.dataset.bind, v);
      if (el.dataset.bind === "book.title" && !W.d.coverData && !W.d.coverUrl) {
        const ph = $("#covPrev .ph");
        if (ph) ph.textContent = el.value || "الغلاف";
      }
      refreshLive();
    } else if (el.dataset.ch !== undefined) {
      const c = W.d.plan.chapters[+el.dataset.ch];
      const k = el.dataset.k;
      c[k] = k === "title" ? el.value : +el.value;
    } else if (el.dataset.hol !== undefined) {
      const h = W.d.plan.holidays[+el.dataset.hol];
      const k = el.dataset.k;
      h[k] = el.type === "checkbox" ? el.checked : el.value;
      if (k === "from" && (!h.to || h.to < h.from)) {
        h.to = h.from;
        const toEl = body.querySelector(`[data-hol="${el.dataset.hol}"][data-k="to"]`);
        if (toEl) toEl.value = h.to;
      }
      refreshLive();
    }
  };
  const bs = $("#bookSearch");
  if (bs)
    bs.onsubmit = (e) => {
      e.preventDefault();
      runBookSearch(e.target.q.value.trim());
    };
  const addLib = $("#addLib");
  if (addLib) addLib.onchange = () => (W.addToLibrary = addLib.checked);
  const coverIn = $("#coverIn");
  if (coverIn)
    coverIn.onchange = async () => {
      const f = coverIn.files?.[0];
      if (!f) return;
      try {
        W.d.coverData = await resizeImage(f, 600, 900, 0.82);
        W.d.removeCover = false;
        drawWizard();
      } catch {
        toast("تعذّر قراءة الصورة", true);
      }
    };
  const tocIn = $("#tocIn");
  if (tocIn)
    tocIn.onchange = async () => {
      const files = [...(tocIn.files || [])].slice(0, 5);
      if (!files.length) return;
      try {
        const images = await Promise.all(files.map((f) => resizeImage(f, 1600, 1600, 0.8)));
        await runAiToc({ images });
      } catch (e) {
        toast(e.message || "تعذّر قراءة الصور", true);
      }
    };

  actions = {
    src: (el) => {
      W.src = el.dataset.v;
      W.results = null;
      drawWizard();
    },
    pick: (el) => {
      const r = W.results?.[+el.dataset.i];
      if (!r) return;
      if (W.src === "shamela") pickShamela(r.id);
      else pickLibrary(r.id);
    },
    unlink: () => {
      W.d.book = { title: "", author: "" };
      W.d.plan.chapters = [];
      W.d.plan.endPage = "";
      W.d.coverUrl = null;
      drawWizard();
    },
    shsec: () => fetchShamelaLabels(true),
    alltoc: () => {
      W.tocOpen = true;
      W.showAllToc = true;
      drawWizard();
    },
    next: () => {
      const err = validateStep(W.step);
      if (err) return toast(err, true);
      W.step++;
      if (W.step === 4) {
        regenerate();
        if (W.d.book.shamela) setTimeout(() => fetchShamelaLabels(false), 0);
      }
      drawWizard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    prev: () => {
      W.step--;
      drawWizard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    rmcover: (el, e) => {
      e.stopPropagation();
      W.d.coverData = null;
      W.d.removeCover = true;
      drawWizard();
    },
    set: (el) => {
      W.d.plan[el.dataset.k] = el.dataset.v;
      drawWizard();
    },
    wd: (el) => {
      const i = +el.dataset.i;
      const w = W.d.plan.weekdays;
      W.d.plan.weekdays = w.includes(i) ? w.filter((x) => x !== i) : [...w, i].sort();
      el.classList.toggle("on");
      refreshLive();
    },
    wdpreset: (el) => {
      W.d.plan.weekdays = el.dataset.v.split(",").map(Number);
      drawWizard();
    },
    addhol: () => {
      W.d.plan.holidays.push({ name: "", from: "", to: "", read: false });
      drawWizard();
    },
    delhol: (el) => {
      W.d.plan.holidays.splice(+el.dataset.i, 1);
      drawWizard();
    },
    paste: () => {
      W.showPaste = !W.showPaste;
      drawWizard();
    },
    parsetxt: () => {
      const list = S.parseTocText($("#tocText")?.value);
      if (!list.length) return toast("لم أجد أسطراً فيها عنوان ورقم صفحة", true);
      W.d.plan.chapters = list;
      W.d.plan.useChapters = true;
      W.showPaste = false;
      drawWizard();
      toast(`استُخرج ${list.length} عنواناً`);
    },
    aitxt: () => {
      const text = $("#tocText")?.value?.trim();
      if (!text) return toast("الصق نص الفهرس أولاً", true);
      runAiToc({ text });
    },
    addch: () => {
      W.tocOpen = true;
      const last = W.d.plan.chapters[W.d.plan.chapters.length - 1];
      W.d.plan.chapters.push({ title: "", page: last ? last.page + 1 : +W.d.plan.startPage || 1, level: 1 });
      drawWizard();
    },
    delch: (el) => {
      W.tocOpen = true;
      W.d.plan.chapters.splice(+el.dataset.i, 1);
      drawWizard();
    },
    clrch: () => {
      W.d.plan.chapters = [];
      drawWizard();
    },
    regen: () => {
      regenerate(true);
      drawWizard();
      toast("أُعيد التقسيم");
    },
    submit: (el) => submitWizard(el),
  };
}

function validateStep(s) {
  const d = W.d,
    p = d.plan;
  if (s === 1) {
    if (!d.name.trim()) return "اكتب اسم الغرفة";
    if (!d.book.title.trim()) return "اكتب عنوان الكتاب";
  }
  if (s === 2) {
    if (!(+p.startPage >= 1)) return "أول صفحة يجب أن تكون 1 أو أكثر";
    if (!(+p.endPage >= +p.startPage)) return "آخر صفحة يجب أن تكون بعد أول صفحة";
    p.chapters = p.chapters.filter((c) => c.title?.trim() && +c.page > 0).sort((a, b) => a.page - b.page);
  }
  if (s === 3) {
    if (!p.startDate) return "حدّد تاريخ البداية";
    if (p.mode === "endDate" && (!p.endDate || p.endDate < p.startDate)) return "تاريخ الختم يجب أن يكون بعد البداية";
    if (p.mode === "days" && !(+p.days >= 1)) return "حدّد عدد الأيام";
    if (p.mode === "ppd" && !(+p.ppd >= 1)) return "حدّد عدد الصفحات اليومية";
    p.holidays = p.holidays.filter((h) => h.from);
    if (!S.readingDates(p).length) return "لا توجد أيام قراءة — اختر أياماً في الأسبوع أو عدّل الإجازات";
  }
  return null;
}

async function runAiToc(payload) {
  W.aiBusy = true;
  drawWizard();
  try {
    const r = await api("ai/toc", { method: "POST", body: { ...payload, startPage: W.d.plan.startPage, endPage: W.d.plan.endPage } });
    W.d.plan.chapters = r.chapters;
    W.d.plan.useChapters = true;
    W.showPaste = false;
    toast(`استخرج الذكاء ${r.chapters.length} عنواناً — راجعها وعدّل ما يلزم`, false, 4000);
    const maxPage = Math.max(...r.chapters.map((c) => c.page));
    if (!W.d.plan.endPage || +W.d.plan.endPage < maxPage) W.d.plan.endPage = W.d.plan.endPage || maxPage;
  } catch (e) {
    toast(e.message, true, 5000);
    if (/الصق/.test(e.message)) W.showPaste = true;
  }
  W.aiBusy = false;
  drawWizard();
}

async function submitWizard(btn) {
  const d = W.d;
  if (!d.schedule.length) return toast("لا يوجد جدول للحفظ", true);
  setBusy(btn, true, "جارٍ الحفظ…");
  const payload = {
    name: d.name,
    description: d.description,
    book: d.book,
    plan: d.plan,
    schedule: d.schedule,
    cover: d.coverData || undefined,
    removeCover: d.removeCover && !d.coverData ? true : undefined,
    private: W.personal,
    addToLibrary: !d.book.libId && W.addToLibrary,
  };
  try {
    if (W.code) {
      await api(`rooms/${W.code}`, { method: "PUT", body: payload });
      state.roomSig = "";
      state.room = null;
      toast("حُفظت التعديلات");
      location.hash = `#/room/${W.code}`;
    } else {
      const r = await api("rooms", { method: "POST", body: payload });
      state.rooms = null;
      confetti(180);
      if (W.personal) {
        toast("بدأت قراءتك — بارك الله لك فيها", false, 3200);
        location.hash = `#/room/${r.code}`;
        return;
      }
      openModal(
        `<div style="text-align:center">${pic("books", 84, "round")}<h2>${W.after ? "نكمل معاً" : "أُنشئت الغرفة!"}</h2><p class="muted">${W.after ? "أرسل الرابط في مجموعتكم، ليدخل رفقتك الغرفة الجديدة" : "شارك هذا الرمز مع صحبتك ليدخلوا الغرفة"}</p></div>
         <div class="code-show">${esc(r.code)}</div>
         <div class="stack" style="gap:10px"><button class="btn btn-gold" id="shr">${I.share} مشاركة الدعوة</button><button class="btn btn-primary" id="go">ادخل الغرفة</button></div>`,
        (m, close) => {
          $("#shr", m).onclick = () => shareRoom({ code: r.code, name: d.name, book: d.book });
          $("#go", m).onclick = () => {
            close();
            location.hash = `#/room/${r.code}`;
          };
        },
      );
    }
  } catch (e) {
    toast(e.message, true);
    setBusy(btn, false);
  }
}

/* ================= الصور ================= */
function resizeImage(file, maxW, maxH, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
      const w = Math.round(img.naturalWidth * scale),
        h = Math.round(img.naturalHeight * scale);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("صيغة الصورة غير مدعومة"));
    };
    img.src = url;
  });
}

/* ================= احتفال ================= */
function confetti(count = 120) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = $("#confetti");
  const ctx = cv.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ["#d9ad52", "#f0cf85", "#1f9d6b", "#0c2a29", "#39c08a", "#ffffff"];
  const ps = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    r: Math.random() * 6 + 3,
    c: colors[(Math.random() * colors.length) | 0],
    rot: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.3,
    shape: Math.random() < 0.5,
  }));
  const start = performance.now();
  (function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t / 2400);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      if (p.shape) ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r / 2.4, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
    if (t < 2400) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(start);
}

/* ================= الحساب والإعدادات ================= */
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h) => (h === 0 ? "12 منتصف الليل" : h < 12 ? `${h} صباحاً` : h === 12 ? "12 ظهراً" : `${h - 12} ${h < 18 ? "عصراً" : "مساءً"}`);

/* ---------- الثيمات: نهار (الافتراضي)، سِفر (ورق دافئ للقراءة)، ليل ---------- */
const THEMES = [
  { id: "day", name: "نهار", color: "#0c2a29" },
  { id: "sepia", name: "سِفر", color: "#3b2a17" },
  { id: "night", name: "ليل", color: "#07191a" },
];
const curTheme = () => document.documentElement.dataset.theme || "day";
function applyTheme(t) {
  if (!THEMES.some((x) => x.id === t)) t = "day";
  const root = document.documentElement;
  root.classList.add("theme-fade");
  root.dataset.theme = t;
  LS.set("theme", t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEMES.find((x) => x.id === t).color);
  setTimeout(() => root.classList.remove("theme-fade"), 450);
}
const prefSwitch = (k, def, label, hint) =>
  `<label class="pref"><span><b>${label}</b><small>${hint}</small></span><span class="switch"><input type="checkbox" data-pref="${k}" ${LS.get(k, def) ? "checked" : ""}><i></i></span></label>`;

function openProfile() {
  const u = state.user;
  openModal(
    `<div class="row" style="gap:14px">${avatar(u.displayName)}<div><h2 style="margin:0">${esc(u.displayName)}</h2><div class="muted tiny" dir="ltr" style="text-align:right">@${esc(u.username)}</div></div></div>
     <div class="psec"><h4>الاسم الظاهر</h4>
       <form id="pf" class="row" style="flex-wrap:nowrap"><input class="input" name="displayName" value="${esc(u.displayName)}" maxlength="60" required><button class="btn btn-primary">حفظ</button></form></div>
     <div class="psec"><h4>${ic("palette")} المظهر والقراءة</h4>
       <div class="theme-pick" role="radiogroup" aria-label="مظهر الموقع">${THEMES.map((t) => `<button type="button" class="theme-opt ${curTheme() === t.id ? "on" : ""}" data-theme-id="${t.id}" role="radio" aria-checked="${curTheme() === t.id}"><span class="sw sw-${t.id}"></span>${t.name}</button>`).join("")}</div>
       ${prefSwitch("reader", false, "القارئ المدمج", "زر «اقرأ هنا» لقراءة ورد اليوم داخل الموقع (للكتب المرتبطة بالشاملة)")}
       ${prefSwitch("splash", true, "شاشة الترحيب", "تظهر مرة واحدة عند فتح الموقع")}
       ${prefSwitch("sound", true, "المؤثرات الصوتية", "أصوات الورق والقلم في الموقع وشاشة الترحيب")}
     </div>
     <div class="psec"><h4>${ic("sparkles")} شرح الأنِيس</h4><div class="row" style="gap:8px"><button type="button" class="btn btn-soft btn-sm" data-intro="site">فكرة الموقع</button><button type="button" class="btn btn-soft btn-sm" data-intro="track">المتابعة والعادات</button><button type="button" class="btn btn-soft btn-sm" data-splash>شاشة الترحيب</button></div></div>
     <div class="psec"><h4>${ic("smartphone")} التطبيق على جوالك</h4><div id="instBox">${installBoxHTML()}</div></div>
     <div class="psec"><h4>${ic("bell")} التذكيرات والرسائل</h4><a class="nt-link" href="#/notify" data-close><span>${esc(notify.summary())}</span><b>ضبط ${I.next}</b></a><a class="nt-link" style="margin-top:8px" href="#/widget" data-close><span>ودجت الشاشة الرئيسية</span><b>إضافة ${I.next}</b></a></div>
     ${authKind() === "google" ? `<div class="psec"><h4>${ic("key-round")} الدخول</h4><div class="muted tiny">حسابك مرتبط بحساب Google، فتدخل به من أي جهاز بلا كلمة مرور.</div></div>` : `<div class="psec"><h4>${ic("key-round")} كلمة المرور</h4>
       <form id="pwf" class="stack" style="gap:8px">
         <input class="input" type="password" name="currentPassword" placeholder="كلمة المرور الحالية" autocomplete="current-password" required>
         <input class="input" type="password" name="newPassword" placeholder="كلمة المرور الجديدة (6 خانات على الأقل)" minlength="6" autocomplete="new-password" required>
         <button class="btn btn-soft">تغيير كلمة المرور</button></form></div>`}
     ${
       state.isSiteAdmin
         ? `<div class="psec"><h4>${ic("shield-check")} مدير الموقع</h4><a class="btn btn-soft btn-block" href="#/admin">فتح لوحة المدير</a></div>`
         : `<details class="psec"><summary class="muted tiny" style="cursor:pointer">إدارة الموقع</summary>
            <form id="clf" class="stack" style="gap:8px;margin-top:10px"><span class="muted tiny">تُمنح لأول من يفعّلها فقط، ثم يمنحها المدير لغيره من لوحته.</span><button class="btn btn-primary">تفعيل إدارة الموقع</button></form></details>`
     }
     <button class="btn btn-ghost btn-block" style="margin-top:16px" id="lo">${I.logout} تسجيل الخروج</button>`,
    (m, close) => {
      const clf = $("#clf", m);
      if (clf)
        clf.onsubmit = async (e) => {
          e.preventDefault();
          try {
            await api("admin/claim", { method: "POST", body: {} });
            state.isSiteAdmin = true;
            LS.set("siteAdmin", true);
            close();
            toast("أصبحت مدير الموقع");
            location.hash = "#/admin";
          } catch (err) {
            toast(err.message, true);
          }
        };
      $("#pf", m).onsubmit = async (e) => {
        e.preventDefault();
        try {
          const r = await api("me", { method: "PUT", body: Object.fromEntries(new FormData(e.target)) });
          saveAuth(state.token, r.user);
          close();
          toast("تم حفظ الاسم");
          router();
        } catch (err) {
          toast(err.message, true);
        }
      };
      if ($("#pwf", m)) $("#pwf", m).onsubmit = async (e) => {
        e.preventDefault();
        try {
          const r = await api("me/password", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
          saveAuth(r.token, state.user);
          e.target.reset();
          toast("تم تغيير كلمة المرور");
        } catch (err) {
          toast(err.message, true);
        }
      };
      $("#lo", m).onclick = () => {
        close();
        signOut();
      };
      m.addEventListener("click", (e) => {
        if (e.target.closest("#instBtn")) installApp();
        const iv = e.target.closest("[data-intro]");
        if (iv) return close(), playIntro(iv.dataset.intro);
        if (e.target.closest("[data-splash]")) return close(), window.aneesSplash?.play();
        const tb = e.target.closest("[data-theme-id]");
        if (tb) {
          applyTheme(tb.dataset.themeId);
          m.querySelectorAll("[data-theme-id]").forEach((b) => (b.classList.toggle("on", b === tb), b.setAttribute("aria-checked", b === tb)));
        }
      });
      m.querySelectorAll("[data-pref]").forEach((inp) =>
        inp.addEventListener("change", () => {
          LS.set(inp.dataset.pref, inp.checked);
          if (inp.dataset.pref === "sound" && inp.checked) sfx.flip();
          if (inp.dataset.pref === "reader") {
            toast(inp.checked ? "فُعّل القارئ: ستجد زر «اقرأ هنا» بجانب ورد كل يوم" : "أُخفي القارئ المدمج");
            if (state.room) drawRoom(false);
          }
        }),
      );
    },
  );
}

function forceChangePassword() {
  sessionStorage.removeItem("anees.mustChange");
  openModal(
    `<h2>اختر كلمة مرور جديدة</h2><p class="muted tiny">دخلت بكلمة مرور مؤقتة من مشرف الغرفة، فاختر كلمة مرور خاصة بك.</p>
     <form id="fcp" class="stack" style="margin-top:12px"><input class="input" type="password" name="newPassword" minlength="6" required placeholder="كلمة المرور الجديدة" autocomplete="new-password">
     <button class="btn btn-primary">حفظ</button></form>`,
    (m, close) => {
      $("#fcp", m).onsubmit = async (e) => {
        e.preventDefault();
        try {
          const r = await api("me/password", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
          saveAuth(r.token, state.user);
          close();
          toast("تم حفظ كلمة المرور الجديدة");
        } catch (err) {
          toast(err.message, true);
        }
      };
    },
    { locked: true },
  );
}

/* ---------- التثبيت على الجوال ---------- */
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.installEvt = e;
  const box = $("#instBox");
  if (box) box.innerHTML = installBoxHTML();
  if (location.hash === "" || location.hash === "#/") {
    const slot = $("#installSlot");
    if (slot) slot.outerHTML = installBanner();
  }
});
window.addEventListener("appinstalled", () => {
  state.installEvt = null;
  toast("ثُبّت الأنِيس على جهازك");
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

function installBoxHTML() {
  if (isStandalone()) return `<div class="muted tiny">${ic("circle-check", 15)} التطبيق مثبّت وتفتحه الآن من الشاشة الرئيسية.</div>`;
  if (state.installEvt) return `<button class="btn btn-gold btn-block" id="instBtn">تثبيت الأنِيس على الجهاز</button>`;
  if (isIOS())
    return `<div class="ios-steps"><div>1. اضغط زر المشاركة <b>${ic("square-arrow-up", 17)}</b> أسفل متصفح سفاري</div><div>2. اختر <b>«إضافة إلى الشاشة الرئيسية»</b></div><div>3. اضغط <b>«إضافة»</b> — وسيظهر الأنِيس كتطبيق</div></div>`;
  return `<div class="muted tiny">افتح قائمة المتصفح (⋮) ثم اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</div>`;
}

function installBanner() {
  if (isStandalone()) return "";
  const hidden = LS.get("installHidden", 0);
  if (hidden && Date.now() - hidden < 14 * 864e5) return `<span id="installSlot"></span>`;
  if (!state.installEvt && !isIOS()) return `<span id="installSlot"></span>`;
  return `<div class="card install-card" id="installSlot">
    <div class="install-ic"><img src="icons/icon-192.png" alt=""></div>
    <div style="flex:1;min-width:0"><b>ثبّت الأنِيس على جوالك</b><div class="muted tiny">${state.installEvt ? "افتحه بضغطة من الشاشة الرئيسية، ووصلك تذكير الورد يومياً" : `على الآيفون: زر المشاركة ${ic("square-arrow-up", 16)} ثم «إضافة إلى الشاشة الرئيسية»`}</div></div>
    ${state.installEvt ? `<button class="btn btn-gold btn-sm" data-act="install">تثبيت</button>` : ""}
    <button class="btn btn-ghost btn-sm btn-icon" data-act="hideinstall" aria-label="إخفاء">${ic("x", 18)}</button></div>`;
}

async function installApp() {
  if (!state.installEvt) {
    openModal(`<h2>تثبيت الأنِيس</h2>${installBoxHTML()}<button class="btn btn-primary btn-block" style="margin-top:16px" data-close>حسناً</button>`);
    return;
  }
  state.installEvt.prompt();
  const { outcome } = await state.installEvt.userChoice;
  state.installEvt = null;
  if (outcome === "accepted") toast("جارٍ التثبيت…");
  router();
}

/* ---------- الإشعارات ---------- */
function urlB64ToUint8Array(base64) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function enablePush(hour, extra = {}) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("لم يُسمح بالإشعارات على هذا الجهاز");
  const { publicKey } = await api("push/key");
  if (!publicKey) throw new Error("الإشعارات غير مفعّلة على الخادم");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(publicKey) });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Riyadh";
  await api("push/subscribe", { method: "POST", body: { subscription: sub.toJSON(), hour, tz, ...extra } });
}
async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api("push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint } });
    await sub.unsubscribe().catch(() => {});
  } else await api("push/settings", { method: "POST", body: { enabled: false } });
}

function downloadICS(time) {
  const d = new Date();
  const ymd = S.toISO(d).replace(/-/g, "");
  const [hh, mm] = time.split(":"), end = `${String((+hh + (+mm >= 45 ? 1 : 0)) % 24).padStart(2, "0")}${String((+mm + 15) % 60).padStart(2, "0")}00`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Al-Anees//AR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:anees-daily-${Date.now()}@al-anees`, `DTSTAMP:${ymd}T000000`, `DTSTART:${ymd}T${hh}${mm}00`, `DTEND:${ymd}T${end}`,
    "RRULE:FREQ=DAILY", "SUMMARY:ورد الأنِيس", `DESCRIPTION:وقت ورد القراءة — ${APP_URL}`, `URL:${APP_URL}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:ورد القراءة", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "anees-reminder.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ================= الأوسمة ================= */
const BADGES = [
  { id: "start", art: ["bronze", "sprout"], name: "البداية المباركة", desc: "أتمّ أول ورد", test: (c) => c.doneDays >= 1 },
  { id: "s3", art: ["bronze", "flame"], name: "ثلاثة متتالية", desc: "3 أوراد متتالية دون انقطاع", test: (c) => c.bestStreak >= 3 },
  { id: "s7", art: ["silver", "zap"], name: "أسبوع الهمّة", desc: "7 أوراد متتالية", test: (c) => c.bestStreak >= 7 },
  { id: "s21", art: ["green", "gem"], name: "عادة راسخة", desc: "21 ورداً متتالياً", test: (c) => c.bestStreak >= 21 },
  { id: "q", art: ["bronze", "book-open", 0.25], name: "ربع الطريق", desc: "أنجز 25% من الكتاب", test: (c) => c.percent >= 25 },
  { id: "h", art: ["silver", "book-open", 0.5], name: "نصف الطريق", desc: "أنجز 50% من الكتاب", test: (c) => c.percent >= 50 },
  { id: "f", art: ["gold", "book-check", 1], name: "الخاتم", desc: "ختم الكتاب كاملاً", test: (c) => c.percent >= 100 },
  { id: "first", art: ["gold", "crown"], name: "أول الخاتمين", desc: "أول من ختم الكتاب في الغرفة", test: (c) => c.first },
  { id: "ontime", art: ["silver", "alarm-clock-check"], name: "على الموعد", desc: "7 أيام فأكثر بلا أي ورد متأخر", test: (c) => c.dueDays >= 7 && c.behind === 0 },
  { id: "n5", art: ["silver", "feather"], name: "صاحب فوائد", desc: "شارك 5 فوائد", test: (c) => c.notes >= 5 },
  { id: "n20", art: ["gold", "scroll-text"], name: "جامع الفوائد", desc: "شارك 20 فائدة", test: (c) => c.notes >= 20 },
];

function badgesFor(m, st) {
  const first = state.members.filter((x) => x.finishedAt).sort((a, b) => a.finishedAt - b.finishedAt)[0];
  const ctx = { ...st, notes: m.notesCount || 0, first: !!first && first.username === m.username };
  return BADGES.filter((b) => b.test(ctx));
}

const badgeArt = (b, size, on = true) => medal(b.art[0], b.art[1], { size, on, part: b.art[2] || 0 });
function myBadgesCard() {
  const bdg = (b) => `<div class="bdg ${got.has(b.id) ? "on" : ""}" title="${esc(b.desc)}"><span>${badgeArt(b, 58, got.has(b.id))}</span><small>${esc(b.name)}</small></div>`;
  const m = myMember();
  const st = S.memberStats(state.room.schedule, m.done, undefined, S.sinceOf(m));
  const got = new Set(badgesFor(m, st).map((b) => b.id));
  return `<div class="card" style="margin-top:16px"><div class="row between"><div class="card-title" style="margin:0"><span class="ic">${ic("medal", 20)}</span><div><h3>أوسمتي</h3><div class="muted tiny">${got.size} من ${BADGES.length}</div></div></div>
    <button class="btn btn-soft btn-sm" data-act="badges">الشروط</button></div>
    ${got.size ? `<div class="badge-grid">${BADGES.filter((b) => got.has(b.id)).map(bdg).join("")}</div>` : `<p class="muted tiny" style="margin:10px 0 0">أول وسام بعد أول ورد تتمّه.</p>`}
    ${got.size < BADGES.length ? `<details class="more-bdg"><summary>بقية الأوسمة (${BADGES.length - got.size})</summary><div class="badge-grid">${BADGES.filter((b) => !got.has(b.id)).map(bdg).join("")}</div></details>` : ""}</div>`;
}

function openBadges() {
  const m = myMember();
  const got = new Set(badgesFor(m, S.memberStats(state.room.schedule, m.done, undefined, S.sinceOf(m))).map((b) => b.id));
  openModal(
    `<h2>الأوسمة</h2><p class="muted tiny">تُمنح تلقائياً حسب إنجازك في هذه الغرفة</p>
     <div class="stack" style="gap:8px;margin-top:12px">${BADGES.map(
       (b) => `<div class="row" style="flex-wrap:nowrap;opacity:${got.has(b.id) ? 1 : 0.7}">${badgeArt(b, 50, got.has(b.id))}<div style="flex:1"><b>${esc(b.name)}</b><div class="muted tiny">${esc(b.desc)}</div></div>${got.has(b.id) ? `<span class="badge ok">${ic("check", 13)} حصلت عليه</span>` : ""}</div>`,
     ).join("")}</div>
     <button class="btn btn-primary btn-block" style="margin-top:16px" data-close>حسناً</button>`,
  );
}

/* ================= المسؤولون الأسبوعيون ================= */
const DEFAULT_ROLES = ["إدارة اللقاء", "القراءة", "التلخيص"];
const weekStart = (iso) => S.addDays(iso, -S.fromISO(iso).getDay());
const memberName = (v) => state.members.find((m) => m.username === v)?.displayName || v;

function dutiesCard() {
  const { room, me } = state;
  const roles = room.duties?.roles || [];
  const wk = weekStart(S.todayISO());
  const assign = room.duties?.weeks?.[wk] || {};
  const filled = roles.filter((r) => assign[r]);
  if (!filled.length) {
    return me.isAdmin
      ? `<div class="card duty-card" style="margin-top:16px"><div class="row between"><div><b>${ic("calendar-days")} المسؤولون الأسبوعيون</b><div class="muted tiny">حدّد من يدير اللقاء ومن يقرأ ومن يلخّص هذا الأسبوع</div></div><button class="btn btn-soft btn-sm" data-act="duties">تحديد</button></div></div>`
      : "";
  }
  return `<div class="card duty-card" style="margin-top:16px">
    <div class="row between"><div class="card-title" style="margin:0"><span class="ic">${ic("calendar-days", 20)}</span><div><h3>مسؤولو هذا الأسبوع</h3><div class="muted tiny">من ${esc(fDayMonth.format(D(wk)))} إلى ${esc(fDayMonth.format(D(S.addDays(wk, 6))))}</div></div></div>
    ${me.isAdmin ? `<button class="btn btn-soft btn-sm" data-act="duties">تعديل</button>` : ""}</div>
    <div class="duties">${filled
      .map((r) => {
        const isMe = assign[r] === state.user.username;
        return `<div class="duty ${isMe ? "me" : ""}"><span>${esc(r)}</span><b>${esc(memberName(assign[r]))}${isMe ? " (أنت)" : ""}</b></div>`;
      })
      .join("")}</div></div>`;
}

function openDutiesEditor() {
  const room = state.room;
  const roles = [...(room.duties?.roles?.length ? room.duties.roles : DEFAULT_ROLES)];
  const weeks = JSON.parse(JSON.stringify(room.duties?.weeks || {}));
  let wk = weekStart(S.todayISO());
  const members = [...state.members].sort((a, b) => a.joinedAt - b.joinedAt);
  openModal(`<div id="dEd"></div>`, (m, close) => {
    const draw = () => {
      const a = weeks[wk] || {};
      const thisWk = weekStart(S.todayISO());
      const lbl = wk === thisWk ? "هذا الأسبوع" : wk === S.addDays(thisWk, 7) ? "الأسبوع القادم" : wk === S.addDays(thisWk, -7) ? "الأسبوع الماضي" : "";
      $("#dEd", m).innerHTML = `<h2>المسؤولون الأسبوعيون</h2>
        <div class="field" style="margin-top:10px"><span>المهام</span>
          <div class="chips">${roles.map((r, i) => `<span class="chip on" style="display:inline-flex;gap:6px;align-items:center">${esc(r)}<button type="button" data-rm="${i}" style="border:0;background:none;color:inherit;padding:0 2px" aria-label="حذف">${ic("x", 14)}</button></span>`).join("")}</div>
          <form id="addRole" class="row" style="flex-wrap:nowrap;margin-top:6px"><input class="input" name="r" maxlength="40" placeholder="مهمة جديدة، مثل: الدعاء أو الإشراف على القراءة" style="padding:9px 12px"><button class="btn btn-soft btn-sm">إضافة</button></form></div>
        <div class="row between" style="margin:16px 0 8px;flex-wrap:nowrap">
          <button class="btn btn-ghost btn-sm" id="wPrev">${I.back}</button>
          <div style="text-align:center"><b>${esc(lbl || "الأسبوع")}</b><div class="muted tiny">${esc(fDayMonth.format(D(wk)))} – ${esc(fDayMonth.format(D(S.addDays(wk, 6))))}</div></div>
          <button class="btn btn-ghost btn-sm" id="wNext">${I.next}</button></div>
        <div class="stack" style="gap:8px">${roles
          .map(
            (r) => `<label class="row between" style="flex-wrap:nowrap"><span style="font-weight:700;font-size:14px">${esc(r)}</span>
          <select class="select" data-role="${esc(r)}" style="max-width:60%"><option value="">—</option>${members.map((mm) => `<option value="${esc(mm.username)}" ${a[r] === mm.username ? "selected" : ""}>${esc(mm.displayName)}</option>`).join("")}</select></label>`,
          )
          .join("")}</div>
        <button class="btn btn-soft btn-block" id="auto" style="margin-top:12px">${ic("refresh-cw", 17)} توزيع تلقائي بالتناوب لـ 8 أسابيع</button>
        <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary" id="dSave">حفظ</button></div>`;
      $$("[data-close]", m).forEach((b) => (b.onclick = close));
      $$("[data-rm]", m).forEach(
        (b) =>
          (b.onclick = () => {
            roles.splice(+b.dataset.rm, 1);
            draw();
          }),
      );
      $("#addRole", m).onsubmit = (e) => {
        e.preventDefault();
        const v = e.target.r.value.trim();
        if (v && !roles.includes(v) && roles.length < 8) roles.push(v);
        draw();
      };
      $$("[data-role]", m).forEach(
        (sel) =>
          (sel.onchange = () => {
            weeks[wk] ??= {};
            if (sel.value) weeks[wk][sel.dataset.role] = sel.value;
            else delete weeks[wk][sel.dataset.role];
          }),
      );
      $("#wPrev", m).onclick = () => {
        wk = S.addDays(wk, -7);
        draw();
      };
      $("#wNext", m).onclick = () => {
        wk = S.addDays(wk, 7);
        draw();
      };
      $("#auto", m).onclick = () => {
        if (!members.length || !roles.length) return;
        for (let i = 0; i < 8; i++) {
          const w = S.addDays(wk, i * 7);
          weeks[w] = {};
          roles.forEach((r, j) => (weeks[w][r] = members[(i * roles.length + j) % members.length].username));
        }
        draw();
        toast("وُزّعت المهام بالتناوب — راجعها ثم احفظ");
      };
      $("#dSave", m).onclick = async (e) => {
        setBusy(e.currentTarget, true);
        try {
          const r = await api(`rooms/${room.code}/settings`, { method: "POST", body: { duties: { roles, weeks } } });
          state.room.duties = r.room.duties;
          close();
          drawRoom(false);
          toast("حُفظ المسؤولون الأسبوعيون");
        } catch (err) {
          toast(err.message, true);
          setBusy(e.currentTarget, false);
        }
      };
    };
    draw();
  });
}

/* ================= فوائد الورد ================= */
async function loadNotes(redraw) {
  const code = state.room?.code;
  if (!code) return false;
  try {
    const r = await api(`rooms/${code}/notes`);
    if (state.room?.code !== code) return false;
    // اللقاءات والتصويت والردود عليها تصل مع الفوائد، وتُعرض وحدها
    const list = r.notes.filter((n) => !isGather(n)), extra = r.notes.filter(isGather);
    const changed = JSON.stringify([list, extra]) !== JSON.stringify([state.notes, state.gather]);
    state.notes = list;
    state.gather = extra;
    if (redraw && changed && !$("#modal-root").innerHTML && !(document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName))) drawRoom(false);
    return changed;
  } catch {
    return false;
  }
}

/* ---------- وقفة الورد: فوائد كل ورد وسؤاله، تظهر لمن أتمّه ---------- */
// سؤال الورد لا يُعتمد إلا من مشرف الغرفة
const isQ = (n) => n.kind === "q" && (n.username === state.room.owner || (state.room.admins || []).includes(n.username));
const questionOf = (date) => (state.notes || []).find((n) => isQ(n) && n.date === date);
// يُفتح الورد لمن أتمّه، وللمشرف، ولما سبق انضمام القارئ فلا يُطالب به
const openWird = (date) => state.room.private || state.me.isAdmin || state.me.isMember === false || myMember().done.includes(date) || date < S.sinceOf(myMember());
const notesN = (n) => (n === 1 ? "فائدة واحدة" : n === 2 ? "فائدتان" : `${n} ${n <= 10 ? "فوائد" : "فائدة"}`);
const qHTML = (q, del, ans) => `<div class="wq"><small>سؤال الورد، كتبه ${esc(q.displayName)}</small><p>${esc(q.text)}</p>${ans ? `<button class="btn btn-soft btn-sm" data-act="answer" data-id="${esc(q.id)}">أجب</button> ` : ""}${del ? `<button class="link-btn tiny" data-act="delnote" data-id="${esc(q.id)}">حذف السؤال</button>` : ""}</div>`;
function noteCard(n, brief = false) {
  const me = state.user.username, liked = n.likes.includes(me);
  const canDel = !brief && (n.username === me || state.me.isAdmin);
  return `<article class="${brief ? "" : "card "}note">
          <div class="row" style="flex-wrap:nowrap">${avatar(n.displayName)}<div style="flex:1;min-width:0"><b>${esc(n.displayName)}</b>${n.re && questionOf(n.date)?.id === n.re ? `<div class="muted tiny">جواب السؤال</div>` : ""}</div>
            ${canDel ? `<button class="btn btn-ghost btn-sm btn-icon" data-act="delnote" data-id="${esc(n.id)}" aria-label="حذف">${I.trash}</button>` : ""}</div>
          <p class="note-text">${esc(n.text)}</p>
          <div class="row">${state.room.private ? "" : `<button class="like ${liked ? "on" : ""}" data-act="like" data-id="${esc(n.id)}" title="${esc(n.likes.map(memberName).join("، "))}">${ic("heart", 16)} استفدت${n.likes.length ? ` · ${n.likes.length}` : ""}</button>`}
            ${!brief && n.username === me && state.room.book?.libId ? `<button class="like ${n.shared ? "on" : ""}" data-act="sharenote" data-id="${esc(n.id)}">${n.shared ? `${ic("globe", 15)} مشاركة في المكتبة` : `${ic("lock", 15)} خاصة — مشاركة؟`}</button>` : ""}</div>
        </article>`;
}
// في «ورد اليوم»: قبل الإتمام سطر يشوّق، وبعده السؤال والكتابة ثم فوائد الرفقة
function pauseCard(entry, done) {
  const { room } = state, me = state.user.username;
  const all = state.notes.filter((n) => n.date === entry.date && !isQ(n)), q = questionOf(entry.date);
  const others = all.filter((n) => n.username !== me), mine = all.some((n) => n.username === me);
  if (!done) {
    if (room.private || (!q && !others.length)) return "";
    return `<div class="pause-hint">${I.feather}<span>${q ? "سؤال المشرف" : ""}${q && others.length ? " و" : ""}${others.length ? notesN(others.length) + " من رفقتك" : ""}، ${others.length ? "تظهر" : "يظهر"} لك بعد إتمام الورد.</span></div>`;
  }
  const answered = q && (q.username === me || all.some((n) => n.username === me && n.re === q.id));
  const write = q ? !answered : !mine;
  return `<div class="card pause" style="margin-top:16px"><div class="card-title"><span class="ic">${I.feather}</span><div><h3>وقفة مع ورد اليوم</h3><div class="muted tiny">${room.private ? "ما أبرز فائدة؟ احفظها لنفسك، وترجع إليها في «فوائدي»" : q && write ? "أجب إن شئت، ثم اقرأ ما كتبه رفقتك" : q ? "وصل جوابك، بارك الله فيك" : write ? "ما أبرز فائدة خرجت بها؟" : "كتبت فائدتك، بارك الله فيك"}</div></div></div>
      ${q ? qHTML(q) : ""}
      ${write ? noteComposer(entry.date, true, q) : ""}
      ${others.length ? `<div class="pause-list">${others.slice(0, 3).map((n) => noteCard(n, true)).join("")}</div>` : !room.private && !write ? `<p class="muted tiny" style="margin:4px 0 0">أنت أول من كتب. تظهر هنا فوائد رفقتك إذا أتمّوا.</p>` : ""}
      ${others.length > 3 || mine ? `<button class="link-btn" data-act="gotoTab" data-t="notes">${room.private ? "فوائدي كلها" : "كل فوائد الغرفة"}</button>` : ""}</div>`;
}
// المشرف يكتب سؤالاً لورد اليوم أو لورد قادم، سؤال واحد لكل ورد
function openAsk(date) {
  const t = S.todayISO(), L = state.room.schedule, i = L.findIndex((d) => d.date >= t), from = i < 0 ? L.length : i;
  const days = L.slice(Math.max(0, from - 2), from + 14);
  const free = days.find((d) => d.date === date && !questionOf(d.date)) || days.find((d) => d.date >= t && !questionOf(d.date)) || days.find((d) => !questionOf(d.date));
  if (!free) return toast("لكل الأوراد القريبة أسئلة", true);
  openModal(`<h2>سؤال الورد</h2><p class="muted" style="margin-top:-4px">يظهر للقارئ بعد أن يتمّ الورد، ومعه أجوبة رفقته.</p>
      <label class="field"><span>لأي ورد؟</span><select class="select" id="askD">${days.map((d) => { const has = questionOf(d.date); return `<option value="${d.date}" ${d === free ? "selected" : ""} ${has ? "disabled" : ""}>${esc(fWeekday.format(D(d.date)))} ${esc(fDayMonth.format(D(d.date)))}، ص ${d.from}–${d.to}${has ? " (له سؤال)" : ""}</option>`; }).join("")}</select></label>
      <label class="field" style="margin-top:10px"><span>السؤال</span><textarea class="textarea" id="askT" maxlength="300" style="min-height:90px" placeholder="مثال: ما المعنى الذي تودّ أن تعمل به من هذا الورد؟"></textarea></label>
      <button class="btn btn-gold btn-block" id="askOk" style="margin-top:14px">أضف السؤال</button><button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إلغاء</button>`,
    (m, close) => {
      $("#askOk", m).onclick = async (e) => {
        const text = $("#askT", m).value.trim(), btn = e.currentTarget;
        if (text.length < 3) return toast("اكتب السؤال أولاً", true);
        setBusy(btn, true);
        try {
          const r = await api(`rooms/${state.room.code}/notes`, { method: "POST", body: { text, date: $("#askD", m).value, kind: "q" } });
          state.notes = [r.note, ...(state.notes || [])];
          close();
          drawRoom(false);
          toast("أُضيف السؤال، ويراه من أتمّ الورد");
        } catch (err) {
          toast(err.message, true);
          setBusy(btn, false);
        }
      };
    });
}

function noteComposer(defDate, compact = false, q = null) {
  if (q) return `<div class="stack composer" style="gap:8px">
    <textarea class="textarea" id="noteText" maxlength="600" aria-label="جوابك" placeholder="جوابك…" style="min-height:80px"></textarea><input type="hidden" id="noteDate" value="${esc(q.date)}"><input type="hidden" id="noteRe" value="${esc(q.id)}">
    <div class="row between"><span class="muted tiny">يقرؤه من أتمّ هذا الورد</span><button class="btn btn-primary btn-sm" data-act="postnote">${I.feather} أرسل الجواب</button></div></div>`;
  const t = S.todayISO();
  const opts = state.room.schedule.filter((d) => d.date <= t).slice(-21).reverse();
  if (!opts.length) opts.push(state.room.schedule[0]);
  return `<div class="stack composer" style="gap:8px">
    <textarea class="textarea" id="noteText" maxlength="600" placeholder="اكتب فائدة أو معنى استوقفك في ورد اليوم…" style="min-height:${compact ? 80 : 100}px"></textarea>
    <div class="row between">
      <select class="select" id="noteDate" style="width:auto;padding:8px 10px;font-size:13.5px">${opts
        .map((d) => `<option value="${d.date}" ${d.date === defDate ? "selected" : ""}>${esc(fWeekday.format(D(d.date)))} ${esc(fDayMonth.format(D(d.date)))} — ص ${d.from}–${d.to}</option>`)
        .join("")}</select>
      <button class="btn btn-primary btn-sm" data-act="postnote">${I.feather} ${state.room.private ? "حفظ الفائدة" : "نشر الفائدة"}</button></div>
    ${state.room.book?.libId ? `<label class="row tiny" style="gap:8px"><input type="checkbox" id="noteShare" ${LS.get("shareNotes", false) ? "checked" : ""}> مشاركة الفائدة في صفحة الكتاب بالمكتبة العامة</label>` : ""}</div>`;
}

function tabNotes() {
  const t = S.todayISO();
  const entry = state.room.schedule.find((d) => d.date === t);
  const def = entry?.date || state.room.schedule.filter((d) => d.date <= t).pop()?.date || state.room.schedule[0].date;
  if (state.notes === null) {
    loadNotes(true);
    return `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`;
  }
  const f = state.notesFilter, me = state.user.username, admin = state.me.isAdmin && !state.room.private;
  const notes = state.notes.filter((n) => !isQ(n));
  const list = f === "mine" ? notes.filter((n) => n.username === me) : notes;
  // كل ورد في مجموعة: سؤاله ثم فوائده. ولا يرى القارئ ما كتبه غيره في ورد لم يتمّه، ولا سؤالاً لورد قادم
  const dates = new Set(list.map((n) => n.date));
  if (f !== "mine") state.notes.filter((n) => isQ(n) && (admin || n.date <= t)).forEach((n) => dates.add(n.date));
  const groups = [...dates].sort().reverse().map((date) => {
    const d = state.room.schedule.find((x) => x.date === date), l = list.filter((n) => n.date === date), q = f === "mine" ? null : questionOf(date), open = openWird(date);
    const seen = open ? l : l.filter((n) => n.username === me), hid = l.length - seen.length;
    return `<section class="wird-notes"><h3>${date > t ? "قادم: " : ""}${esc(fWeekday.format(D(date)))} ${esc(hijri(date))}${d ? `<small>ص ${d.from}–${d.to}</small>` : l[0]?.from ? `<small>ص ${l[0].from}–${l[0].to}</small>` : ""}</h3>
      ${q && open ? qHTML(q, admin, q.username !== me && state.me.isMember !== false && !l.some((n) => n.username === me && n.re === q.id)) : ""}${seen.map((n) => noteCard(n)).join("")}
      ${hid || (q && !open) ? `<div class="pause-hint">${I.feather}<span>${q ? "سؤال المشرف" : ""}${q && hid ? " و" : ""}${hid ? notesN(hid) + " من رفقتك" : ""}، ${hid ? "تظهر" : "يظهر"} لك بعد إتمام هذا الورد.</span>${d && date <= t ? `<button class="link-btn" data-act="tick" data-d="${date}">أتممته</button>` : ""}</div>` : ""}</section>`;
  });
  return `<div class="card"><div class="card-title"><span class="ic">${I.feather}</span><div><h3>فوائد الورد</h3><div class="muted tiny">${state.room.private ? "دوّن ما استفدته لترجع إليه" : "دوّن ما استفدته، ويقرؤه من أتمّ الورد معك"}</div></div></div>${state.room.paused && !state.room.schedule.some((d) => d.date <= t) ? "" : noteComposer(def)}</div>
    <div class="row between" style="margin:18px 0 10px"><div class="seg"><button class="${f === "all" ? "on" : ""}" data-act="nfilter" data-f="all">كل الفوائد (${notes.length})</button><button class="${f === "mine" ? "on" : ""}" data-act="nfilter" data-f="mine">فوائدي</button></div>${admin ? `<button class="btn btn-soft btn-sm" data-act="ask">${I.plus} سؤال الورد</button>` : ""}</div>
    ${groups.length ? groups.join("") : `<div class="card empty">${pic("pen", 72, "round")}<h3>${f === "mine" ? "لم تكتب فوائد بعد" : "لا توجد فوائد بعد"}</h3><p class="muted">كن أول من يشارك فائدة من ورد اليوم</p></div>`}`;
}

async function postNote(btn) {
  if (state.me.isMember === false) return toast("انضم إلى الغرفة أولاً", true);
  const box = btn.closest(".composer"), ta = $("#noteText", box);
  const text = ta?.value.trim();
  if (!text || text.length < 3) return toast("اكتب الفائدة أولاً", true);
  setBusy(btn, true);
  try {
    const share = !!$("#noteShare", box)?.checked, re = $("#noteRe", box)?.value;
    if ($("#noteShare", box)) LS.set("shareNotes", share);
    const r = await api(`rooms/${state.room.code}/notes`, { method: "POST", body: { text, date: $("#noteDate", box).value, share, re } });
    state.notes = [r.note, ...(state.notes || [])];
    const mine = state.members.find((m) => m.username === state.user.username);
    if (mine) mine.notesCount = (mine.notesCount || 0) + 1;
    ta.value = "";
    insights.stale();
    if (box.closest("#modal-root")) $("#modal-root").innerHTML = "";
    drawRoom(false);
    confetti(70);
    toast(re ? "وصل جوابك، نفع الله به" : state.room.private ? "حُفظت فائدتك، نفعك الله بها" : "نُشرت فائدتك، نفع الله بها");
  } catch (e) {
    toast(e.message, true);
    setBusy(btn, false);
  }
}

async function toggleLike(id) {
  const n = state.notes?.find((x) => x.id === id);
  if (!n) return;
  const me = state.user.username;
  const like = !n.likes.includes(me);
  n.likes = like ? [...n.likes, me] : n.likes.filter((u) => u !== me);
  drawRoom(false);
  try {
    await api(`rooms/${state.room.code}/notes/${encodeURIComponent(id)}/like`, { method: "POST", body: { like } });
  } catch (e) {
    n.likes = !like ? [...n.likes, me] : n.likes.filter((u) => u !== me);
    drawRoom(false);
    toast(e.message, true);
  }
}

async function deleteNote(id) {
  const isQuestion = state.notes.find((x) => x.id === id)?.kind === "q";
  if (!(await confirmBox(isQuestion ? "حذف السؤال" : "حذف الفائدة", isQuestion ? "يُحذف السؤال، وتبقى أجوبة القرّاء في فوائد الورد." : "هل تريد حذف هذه الفائدة؟", "حذف", true))) return;
  try {
    await api(`rooms/${state.room.code}/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
    const n = state.notes.find((x) => x.id === id);
    state.notes = state.notes.filter((x) => x.id !== id);
    const owner = state.members.find((m) => m.username === n?.username);
    if (owner && n.kind !== "q") owner.notesCount = Math.max(0, (owner.notesCount || 1) - 1);
    drawRoom(false);
    toast(isQuestion ? "حُذف السؤال" : "حُذفت الفائدة");
  } catch (e) {
    toast(e.message, true);
  }
}

/* ================= إدارة الأعضاء ================= */
function openMemberMenu(username) {
  const { room, me } = state;
  const m = state.members.find((x) => x.username === username);
  if (!m) return;
  const isAdm = (room.admins || []).includes(username);
  openModal(
    `<div class="row" style="gap:14px;flex-wrap:nowrap">${avatar(m.displayName)}<div><h2 style="margin:0">${esc(m.displayName)}</h2><div class="muted tiny"><span dir="ltr">@${esc(username)}</span> • ${isAdm ? "مشرف" : "عضو"}</div></div></div>
     <div class="stack" style="gap:10px;margin-top:18px" id="mm">
       ${me.isOwner ? `<button class="btn btn-soft" data-x="promote">${isAdm ? `${ic("arrow-down-to-line")} سحب صلاحية الإشراف` : `${ic("star")} منحه صلاحية الإشراف`}</button>` : ""}
       ${me.isOwner ? `<button class="btn btn-soft" data-x="owner">${ic("crown")} نقل ملكية الغرفة إليه</button>` : ""}
       <button class="btn btn-ghost" data-x="remove">إزالة من الغرفة</button>
       <button class="btn btn-danger" data-x="ban">طرد ومنع من العودة</button>
     </div>
     <p class="muted tiny" style="margin-top:12px">${me.isOwner ? "المشرف يستطيع: تعديل الخطة، إدارة الأعضاء، المسؤولين الأسبوعيين والتقرير. " : ""}الإزالة: يخرج ويستطيع العودة بالرمز. الطرد: يخرج ولا يعود حتى يُرفع عنه المنع.</p>`,
    (mm, close) => {
      mm.addEventListener("click", async (e) => {
        const x = e.target.closest("[data-x]")?.dataset.x;
        if (!x) return;
        if (x === "promote") {
          try {
            const r = await api(`rooms/${room.code}/admins`, { method: "POST", body: { username, admin: !isAdm } });
            state.room.admins = r.admins;
            close();
            drawRoom(false);
            toast(isAdm ? "سُحبت صلاحية الإشراف" : `أصبح ${m.displayName} مشرفاً`);
          } catch (err) {
            toast(err.message, true);
          }
        }
        if (x === "owner") {
          close();
          if (!(await confirmBox("نقل الملكية", `سيصبح «${m.displayName}» منشئ الغرفة بكل صلاحياته${me.isCreator ? "، وتصبح أنت مشرفاً" : ""}.`, "نقل الملكية"))) return;
          try {
            const r = await api(`rooms/${room.code}/owner`, { method: "POST", body: { username } });
            state.room.owner = r.owner;
            state.room.admins = r.admins;
            await loadRoom(room.code);
            drawRoom(false);
            toast(`أصبح ${m.displayName} منشئ الغرفة`);
          } catch (err) {
            toast(err.message, true);
          }
        }
        if (x === "remove" || x === "ban") {
          close();
          kickMember(username, m.displayName, x === "ban");
        }
      });
    },
  );
}

async function setLock(locked) {
  try {
    const r = await api(`rooms/${state.room.code}/settings`, { method: "POST", body: { locked } });
    state.room.locked = r.room.locked;
    drawRoom(false);
    toast(locked ? "أُوقف الانضمام بالرمز" : "فُتح الانضمام بالرمز");
  } catch (e) {
    toast(e.message, true);
  }
}
async function unban(u) {
  try {
    const r = await api(`rooms/${state.room.code}/settings`, { method: "POST", body: { unban: u } });
    state.room.banned = r.room.banned;
    drawRoom(false);
    toast("رُفع المنع");
  } catch (e) {
    toast(e.message, true);
  }
}

/* ================= التقرير الأسبوعي والتصدير ================= */
function buildReport() {
  const { room } = state;
  const t = S.todayISO();
  const ws = weekStart(t),
    we = S.addDays(ws, 6);
  const weekEntries = room.schedule.filter((d) => d.date >= ws && d.date <= we);
  const dueWeek = weekEntries.filter((d) => d.date <= t);
  const rows = memberRows();
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.st.percent, 0) / rows.length) : 0;
  const todayEntry = room.schedule.find((d) => d.date === t);
  const L = [];
  L.push(`*تقرير الأسبوع — ${room.name}*`);
  L.push(`${room.book.title}${room.book.author ? " — " + room.book.author : ""}`);
  L.push(`من ${fDayMonth.format(D(ws))} إلى ${fDayMonth.format(D(we))} (${hijri(ws)} – ${hijri(we)})`);
  L.push("");
  L.push(`• إنجاز المجموعة: *${avg}%*`);
  if (todayEntry) L.push(`• أتمّ ورد اليوم: ${rows.filter((r) => r.done.includes(t)).length} من ${rows.length}`);
  if (weekEntries.length) L.push(`• ورد هذا الأسبوع: من ص ${weekEntries[0].from} إلى ص ${weekEntries[weekEntries.length - 1].to}`);
  L.push("");
  // للمجموعة كلها: مجموع الصفحات والختمات فقط، بلا ترتيب ولا أسماء من لم يُسجّل
  const weekPages = rows.reduce((a, r) => a + dueWeek.filter((d) => r.done.includes(d.date)).reduce((x, d) => x + d.to - d.from + 1, 0), 0);
  const allPages = rows.reduce((a, r) => a + r.st.donePages, 0);
  L.push(`• قرأتم معاً هذا الأسبوع: *${num(weekPages)}* صفحة${allPages > weekPages ? `، ومنذ البداية ${num(allPages)}` : ""}`);
  const finished = rows.filter((r) => r.st.percent === 100);
  if (finished.length) L.push(`• ختموا الكتاب: ${finished.map((r) => r.displayName).join("، ")}`);
  L.push("ومن فاته شيء فالعودة سهلة: يفتح ورد اليوم ويبدأ منه.");
  const roles = room.duties?.roles || [];
  const assign = room.duties?.weeks?.[ws] || {};
  const filled = roles.filter((r) => assign[r]);
  if (filled.length) {
    L.push("");
    L.push("*مسؤولو هذا الأسبوع:*");
    filled.forEach((r) => L.push(`• ${r}: ${memberName(assign[r])}`));
  }
  const nextWs = S.addDays(ws, 7);
  const nextAssign = room.duties?.weeks?.[nextWs] || {};
  const nextFilled = roles.filter((r) => nextAssign[r]);
  if (nextFilled.length) L.push(`الأسبوع القادم: ${nextFilled.map((r) => `${r}: ${memberName(nextAssign[r])}`).join(" • ")}`);
  const weekNotes = (state.notes || []).filter((n) => !isQ(n) && !n.re && n.date >= ws && n.date <= we).sort((a, b) => b.likes.length - a.likes.length);
  if (weekNotes.length) {
    const top = weekNotes[0];
    L.push("");
    L.push(`*فائدة الأسبوع* (${weekNotes.length} فوائد هذا الأسبوع):`);
    L.push(`«${top.text.length > 220 ? top.text.slice(0, 220) + "…" : top.text}» — ${top.displayName}`);
  }
  const v = pickDaily(BOOK_VERSES, 5);
  L.push("");
  v.v.forEach(([a, b]) => L.push(`${a} … ${b}`));
  L.push(`— ${v.by}`);
  L.push("");
  L.push(`الغرفة: ${APP_URL}?join=${room.code}`);
  return L.join("\n");
}

async function openReport() {
  if (state.notes === null) await loadNotes(false);
  const text = buildReport();
  const need = memberRows().filter((r) => r.st.behind > 0).sort((a, b) => b.st.behind - a.st.behind);
  openModal(
    `<h2>تقرير الأسبوع</h2>
     ${need.length ? `<details class="for-you"><summary><b>لك وحدك: ${need.length === 1 ? "قارئ تنفعه" : need.length === 2 ? "قارئان تنفعهما" : `${need.length} ${need.length <= 10 ? "قرّاء" : "قارئاً"} تنفعهم`} كلمة طيبة</b></summary><p class="tiny">${need.map((r) => `${esc(r.displayName)} (${wirdsNom(r.st.behind)})`).join("، ")}</p><p class="muted tiny" style="margin:0">لا يدخل هذا في الرسالة. راسلهم على الخاص.</p></details>` : ""}
     <p class="muted tiny" style="margin:10px 0 0">رسالة المجموعة، جاهزة للنسخ أو الإرسال. عدّلها كما تشاء:</p>
     <textarea class="textarea" id="rep" style="min-height:300px;font-size:14px;margin-top:8px">${esc(text)}</textarea>
     <div class="grid-2" style="margin-top:12px"><button class="btn btn-ghost" id="rCopy">${I.copy} نسخ</button><button class="btn btn-gold" id="rWa">إرسال عبر واتساب</button></div>
     <button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إغلاق</button>`,
    (m) => {
      $("#rCopy", m).onclick = () => copyText($("#rep", m).value, "نُسخ التقرير، الصقه في مجموعتكم");
      $("#rWa", m).onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent($("#rep", m).value)}`, "_blank");
    },
  );
}

function exportCSV() {
  const { room } = state;
  const rows = memberRows();
  const head = ["الاسم", "اسم المستخدم", "الدور", "نسبة الإنجاز %", "الصفحات المقروءة", "الأوراد المكتملة", "الأوراد المتأخرة", "أطول سلسلة", "الفوائد", "الأوسمة", ...room.schedule.map((d) => `${d.date} (ص${d.from}-${d.to})`)];
  const role = (u) => (u === room.owner ? "المنشئ" : (room.admins || []).includes(u) ? "مشرف" : "عضو");
  const lines = [head, ...rows.map((r) => [r.displayName, r.username, role(r.username), r.st.percent, r.st.donePages, r.st.doneDays, r.st.behind, r.st.bestStreak, r.notesCount || 0, r.badges.map((b) => b.name).join(" | "), ...room.schedule.map((d) => (r.done.includes(d.date) ? "✓" : ""))])];
  const csv = "﻿" + lines.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `الأنيس-${room.name}-${S.todayISO()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("نُزّل ملف الإنجاز — يفتح في Excel");
}


/* ================= لوحة مدير الموقع ================= */
async function renderAdmin() {
  if (!state.isSiteAdmin) {
    toast("هذه الصفحة لمدير الموقع فقط", true);
    location.hash = "#/";
    return;
  }
  let data = null,
    q = "";
  state.adminTab ??= "rooms";
  const t = S.todayISO();
  const shell = () => {
    if (!data) {
      app.innerHTML = `${topbar()}<main class="wrap view"><div class="card empty" style="margin-top:22px"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div></main>`;
      return;
    }
    const active = data.rooms.filter((r) => r.startDate <= t && r.endDate >= t).length;
    const memberships = data.rooms.reduce((a, r) => a + r.memberCount, 0);
    const tab = state.adminTab;
    app.innerHTML = `${topbar()}<main class="wrap view">
      <section class="home-hero"><div class="date">${ic("shield-check", 16)} لوحة مدير الموقع</div><h1>إدارة الأنِيس</h1>
        <div style="color:rgba(255,255,255,.7)">كل الغرف والمستخدمين في مكان واحد — لك صلاحيات المنشئ في أي غرفة</div></section>
      <div class="stats">
        <div class="stat"><b>${data.users.length}</b><span>مستخدم</span></div>
        <div class="stat"><b>${data.rooms.length}</b><span>غرفة قراءة</span></div>
        <div class="stat good"><b>${active}</b><span>غرفة نشطة الآن</span></div>
        <div class="stat"><b>${memberships}</b><span>اشتراك في الغرف</span></div>
      </div>
      <div class="row between" style="margin:22px 0 12px">
        <div class="seg">
          <button class="${tab === "rooms" ? "on" : ""}" data-act="atab" data-t="rooms">الغرف (${data.rooms.length})</button>
          <button class="${tab === "users" ? "on" : ""}" data-act="atab" data-t="users">المستخدمون (${data.users.length})</button>
          <button class="${tab === "admins" ? "on" : ""}" data-act="atab" data-t="admins">المدراء (${data.admins.length})</button>
        </div>
        ${tab !== "admins" ? `<input class="input" id="aq" placeholder="بحث…" value="${esc(q)}" style="max-width:260px">` : ""}
      </div>
      <div id="alist">${list()}</div>
    </main>${footer()}`;
    const aq = $("#aq");
    if (aq)
      aq.oninput = () => {
        q = aq.value.trim().toLowerCase();
        $("#alist").innerHTML = list();
      };
    const af = $("#addAdm");
    if (af)
      af.onsubmit = async (e) => {
        e.preventDefault();
        await setSiteAdmin(e.target.u.value.trim(), true);
      };
  };
  const match = (...xs) => !q || xs.some((x) => String(x || "").toLowerCase().includes(q));
  const list = () => {
    const tab = state.adminTab;
    if (tab === "rooms") {
      const rooms = data.rooms.filter((r) => match(r.name, r.book?.title, r.ownerName, r.owner, r.code));
      if (!rooms.length) return `<div class="card empty"><p class="muted">لا توجد غرف</p></div>`;
      return `<div class="stack" style="gap:10px">${rooms
        .map((r) => {
          const status = r.endDate < t ? "انتهت" : r.startDate > t ? "لم تبدأ" : "نشطة";
          return `<div class="card admin-row">${coverHTML(r)}
          <div style="flex:1;min-width:0"><b>${esc(r.name)}</b> <span class="badge ${status === "نشطة" ? "ok" : ""}" style="${status !== "نشطة" ? "background:rgba(12,42,41,.08);color:var(--muted)" : ""}">${status}</span>${r.locked ? ` <span class="badge late">الانضمام موقوف</span>` : ""}
            <div class="muted tiny">${esc(r.book?.title || "")}</div>
            <div class="tiny" style="margin-top:4px">المنشئ: <b>${esc(r.ownerName)}</b> • ${r.memberCount} مشارك • ${daysWord(r.days)} • ${num(r.totalPages)} صفحة</div>
            <div class="muted tiny">${esc(fDayMonth.format(D(r.startDate)))} إلى ${esc(fDayMonth.format(D(r.endDate)))} • الرمز <span dir="ltr">${esc(r.code)}</span></div></div>
          <a class="btn btn-soft btn-sm" href="#/room/${esc(r.code)}">فتح</a></div>`;
        })
        .join("")}</div>`;
    }
    if (tab === "users") {
      const users = data.users.filter((u) => match(u.displayName, u.username));
      if (!users.length) return `<div class="card empty"><p class="muted">لا يوجد مستخدمون</p></div>`;
      return `<div class="stack" style="gap:8px">${users
        .map(
          (u) => `<div class="card admin-row">${avatar(u.displayName)}
          <div style="flex:1;min-width:0"><b>${esc(u.displayName)}</b> ${u.isSiteAdmin ? `<span class="badge">${ic("shield-check", 12)} مدير</span>` : ""}
            <div class="muted tiny"><span dir="ltr">@${esc(u.username)}</span> • ${u.roomCount} غرفة • انضم ${esc(fFull.format(new Date(u.createdAt)))}</div></div>
          ${
            u.username === state.user.username
              ? `<span class="muted tiny">أنت</span>`
              : `<div class="row" style="gap:6px">${u.isSiteAdmin ? "" : `<button class="btn btn-soft btn-sm" data-act="mkadmin" data-u="${esc(u.username)}">جعله مديراً</button>`}
                 ${u.isSiteAdmin ? "" : `<button class="btn btn-danger btn-sm" data-act="deluser" data-u="${esc(u.username)}" data-n="${esc(u.displayName)}">حذف</button>`}</div>`
          }</div>`,
        )
        .join("")}</div>`;
    }
    const nameOf = (u) => data.users.find((x) => x.username === u)?.displayName || u;
    return `<div class="card"><div class="card-title"><span class="ic">${ic("shield-check", 20)}</span><div><h3>مدراء الموقع</h3><div class="muted tiny">يرى المدير كل الغرف ويملك فيها صلاحيات المنشئ، ويدير المستخدمين</div></div></div>
      <div class="stack" style="gap:8px">${data.admins
        .map(
          (u) => `<div class="row between" style="padding:10px 12px;border-radius:14px;background:var(--soft-4)"><div class="row">${avatar(nameOf(u))}<div><b>${esc(nameOf(u))}</b><div class="muted tiny" dir="ltr" style="text-align:right">@${esc(u)}</div></div></div>
          ${u === state.user.username ? `<span class="muted tiny">أنت</span>` : `<button class="btn btn-ghost btn-sm" data-act="rmadmin" data-u="${esc(u)}">سحب الصلاحية</button>`}</div>`,
        )
        .join("")}</div>
      <form id="addAdm" class="row" style="flex-wrap:nowrap;margin-top:14px"><input class="input" name="u" placeholder="اسم المستخدم لإضافته مديراً" dir="ltr" required><button class="btn btn-primary">إضافة</button></form></div>`;
  };
  async function load() {
    try {
      data = await api("admin/overview");
      shell();
    } catch (e) {
      toast(e.message, true);
      if (/لمدير الموقع/.test(e.message)) {
        state.isSiteAdmin = false;
        LS.set("siteAdmin", false);
        location.hash = "#/";
      }
    }
  }
  async function setSiteAdmin(u, admin) {
    try {
      const r = await api("admin/admins", { method: "POST", body: { username: u, admin } });
      data.admins = r.admins;
      data.users.forEach((x) => (x.isSiteAdmin = r.admins.includes(x.username)));
      shell();
      toast(admin ? "أُضيف مدير للموقع" : "سُحبت صلاحية المدير");
    } catch (e) {
      toast(e.message, true);
    }
  }
  actions = {
    atab: (el) => {
      state.adminTab = el.dataset.t;
      q = "";
      shell();
    },
    mkadmin: async (el) => {
      if (await confirmBox("مدير جديد", `سيرى «${el.dataset.u}» كل الغرف والمستخدمين ويملك صلاحيات كاملة.`, "تأكيد")) setSiteAdmin(el.dataset.u, true);
    },
    rmadmin: (el) => setSiteAdmin(el.dataset.u, false),
    deluser: async (el) => {
      if (!(await confirmBox("حذف حساب", `سيُحذف حساب «${el.dataset.n}» ويُزال من كل الغرف مع إنجازه وفوائده. لا يمكن التراجع.`, "حذف نهائي", true))) return;
      try {
        await api(`admin/users/${encodeURIComponent(el.dataset.u)}`, { method: "DELETE" });
        data.users = data.users.filter((x) => x.username !== el.dataset.u);
        shell();
        toast("حُذف الحساب");
      } catch (e) {
        toast(e.message, true);
      }
    },
  };
  shell();
  load();
}


/* ================= كتبي ================= */
async function renderBooks() {
  const live = here();
  let me = null,
    shelf = null;
  // أول رف فيه كتب، ما لم يختر القارئ رفاً بنفسه
  const firstShelf = () => (state.rooms?.some((r) => r.myPercent < 100 && !r.paused) ? "now" : shelf?.want?.length ? "want" : shelf?.done?.length || state.rooms?.length ? "done" : "now");
  const draw = () => {
    const rooms = (me?.rooms || state.rooms || []).slice();
    const now = rooms.filter((r) => r.myPercent < 100 && !r.paused), later = rooms.filter((r) => r.paused);
    const doneRooms = rooms.filter((r) => r.myPercent >= 100);
    const libById = Object.fromEntries((shelf?.books || []).map((b) => [b.id, b]));
    const doneLib = (shelf?.done || []).map((id) => libById[id]).filter(Boolean).filter((b) => !doneRooms.some((r) => r.libId === b.id));
    const want = (shelf?.want || []).map((id) => libById[id]).filter(Boolean);
    const pagesRead = rooms.reduce((a, r) => a + Math.round((r.myPercent / 100) * r.totalPages), 0);
    const tab = state.shelfTab === "later" && !later.length ? firstShelf() : state.shelfTab || firstShelf();
    const libCard = (b, kind) => `<div class="card room-card">${coverHTML({ ...b, libCover: b.id })}
      <div class="info"><h3>${esc(b.title)}</h3><div class="book">${esc(b.author || "")}</div>
      <div class="meta"><span>${num(b.pages)} صفحة</span>${b.tocCount ? `<span>فهرس ${b.tocCount}</span>` : ""}</div>
      <div class="row" style="margin-top:8px;gap:6px">${
        kind === "want"
          ? `<a class="btn btn-primary btn-sm" href="#/new/personal?lib=${esc(b.id)}">ابدأ قراءته</a><button class="btn btn-ghost btn-sm" data-act="unshelf" data-id="${esc(b.id)}">إزالة</button>`
          : `<a class="btn btn-soft btn-sm" href="#/library/${esc(b.id)}">صفحة الكتاب</a><button class="btn btn-ghost btn-sm" data-act="unshelf" data-id="${esc(b.id)}">إزالة</button>`
      }</div></div></div>`;
    const empty = (t, sub, btn) => `<div class="card empty">${pic("shelf", 76, "round")}<h3>${t}</h3><p class="muted">${sub}</p>${btn || ""}</div>`;
    let list = "";
    if (!me) list = `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`;
    else if (tab === "now") list = now.length ? `<div class="rooms">${now.map(roomCard).join("")}</div>` : empty("لا تقرأ كتاباً الآن", "اختر كتاباً وابدأ قراءة فردية أو ادخل غرفة جماعية", `<a class="btn btn-primary" href="#/new/personal">${I.book} قراءة فردية</a>`);
    else if (tab === "done") list = doneRooms.length || doneLib.length ? `<div class="rooms">${doneRooms.map(roomCard).join("")}${doneLib.map((b) => libCard(b, "done")).join("")}</div>` : empty("لم تختم كتاباً بعد", "حين تختم كتاباً يظهر هنا — ويمكنك أيضاً إضافة كتب قرأتها من قبل من المكتبة");
    else if (tab === "later") list = `<p class="muted tiny" style="margin:0 4px 10px">كتب أوقفتها حتى تتفرّغ لها. افتح أيها شئت لتكمل من حيث وقفت.</p><div class="rooms">${later.map(roomCard).join("")}</div>`;
    else list = want.length ? `<div class="rooms">${want.map((b) => libCard(b, "want")).join("")}</div>` : empty("قائمة «أريد قراءته» فارغة", "أضف كتباً من المكتبة العامة لتقرأها لاحقاً", `<a class="btn btn-primary" href="#/library">تصفّح المكتبة</a>`);
    app.innerHTML = `${topbar()}<main class="wrap view with-nav">
      ${booksTabs("mine")}
      <section class="home-hero"><h1>رفّ كتبي</h1>
        <div class="row" style="gap:18px;margin-top:8px;color:rgba(255,255,255,.8)"><span><b style="color:var(--gold-2);font-size:22px">${now.length}</b> أقرؤه الآن</span><span><b style="color:var(--gold-2);font-size:22px">${doneRooms.length + doneLib.length}</b> أنهيته</span><span><b style="color:var(--gold-2);font-size:22px">${num(pagesRead)}</b> صفحة مقروءة</span></div>
        <div class="bk-go"><a href="#/stats">${ic("calendar-days", 20)}<span>حصيلتي<small>تقويم قراءتك وأرقامها</small></span></a><a href="#/notebook">${ic("feather", 20)}<span>دفتر الفوائد<small>فوائدك ومراجعتها</small></span></a></div></section>
      <div class="seg" style="margin:22px 0 14px;width:100%">
        <button style="flex:1" class="${tab === "now" ? "on" : ""}" data-act="stab" data-t="now">${later.length ? "الآن" : "أقرؤه الآن"} (${now.length})</button>
        <button style="flex:1" class="${tab === "done" ? "on" : ""}" data-act="stab" data-t="done">أنهيته (${doneRooms.length + doneLib.length})</button>
        <button style="flex:1" class="${tab === "want" ? "on" : ""}" data-act="stab" data-t="want">${later.length ? "أريده" : "أريد قراءته"} (${want.length})</button>${later.length ? `
        <button style="flex:1" class="${tab === "later" ? "on" : ""}" data-act="stab" data-t="later">أجّلته (${later.length})</button>` : ""}
      </div>
      ${list}
      ${me ? tracker.garden.shelf() : ""}
    </main>${footer()}${navBar("books")}`;
  };
  actions = {
    stab: (el) => {
      state.shelfTab = el.dataset.t;
      draw();
    },
    unshelf: async (el) => {
      try {
        const r = await api("shelf", { method: "POST", body: { libId: el.dataset.id, shelf: null } });
        shelf.want = r.want;
        shelf.done = r.done;
        draw();
      } catch (e) {
        toast(e.message, true);
      }
    },
  };
  draw();
  try {
    [me, shelf] = await Promise.all([api("me"), api("shelf")]);
    state.rooms = me.rooms;
    if (live()) draw();
  } catch (e) {
    toast(e.message, true);
  }
}

/* ================= المكتبة العامة ================= */
/* ================= فهرس الشاملة: المؤلفون والتصنيفات والمختارات ================= */
let CATALOG = null;
const normAr = (s) =>
  String(s || "")
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

async function loadCatalog() {
  if (CATALOG) return CATALOG;
  const raw = await (await fetch("catalog.json")).json();
  const authors = {};
  for (const [id, [name, death]] of Object.entries(raw.authors)) authors[id] = { id: +id, name, death, n: normAr(name), count: 0 };
  const cats = {};
  for (const [id, name, count] of raw.cats) cats[id] = { id, name, count };
  const books = raw.books.map(([id, name, a, c, p]) => {
    if (authors[a]) authors[a].count++;
    return { id, name, a, c, p, n: normAr(name) };
  });
  const byId = Object.fromEntries(books.map((b) => [b.id, b]));
  CATALOG = { authors, cats, books, byId, source: raw.source };
  return CATALOG;
}

// كتب مختارة (أرقامها في الشاملة)
const FEATURED_BOOKS = [98093, 18612, 12028, 38114, 9820, 2348, 199, 197, 212, 18128, 11302, 1144, 949, 1956, 42, 9884];
// أشهر المؤلفين (أرقامهم في الشاملة/تراث)
const FAMOUS_AUTHORS = [14, 51, 54, 44, 184, 362, 3, 202, 128, 57, 67];
const FAMOUS_SET = new Set(FAMOUS_AUTHORS);
const FEATURED_SET = new Set(FEATURED_BOOKS);

const PALETTES = 8;
const cleanTitle = (t) => String(t || "").replace(/\s*-\s*(ط|ت)\s.*$/, "").trim();
function paletteFor(seed) {
  if (typeof seed === "number" && seed > 0) return seed % PALETTES;
  let h = 0;
  for (const ch of String(seed || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % PALETTES;
}
/** غلاف مُولَّد بهوية الأنِيس: لون حسب التصنيف، وإطار زخرفي، والعنوان والمؤلف */
function genCoverInner(title, author, seed) {
  const t = cleanTitle(title);
  const size = t.length > 38 ? "xs" : t.length > 22 ? "sm" : "";
  return `<div class="ph p${paletteFor(seed)}"><span class="ph-orn">✦</span><span class="ph-t ${size}">${esc(t)}</span>${author ? `<span class="ph-a">${esc(author)}</span>` : ""}</div>`;
}

function catCover(b, au, inLib) {
  const src = coverSrc(inLib?.coverV) || printedCover(b.id);
  return `<div class="cover">${src ? `<img src="${src}" alt="غلاف ${esc(cleanTitle(b.name))}" loading="lazy">` : genCoverInner(b.name, au, b.id)}</div>`;
}
function catBookCard(b, lib) {
  const C = CATALOG;
  const au = C?.authors[b.a]?.name || "";
  const cat = C?.cats[b.c]?.name || "";
  const inLib = lib?.[`sh${b.id}`];
  const cover = catCover(b, au, inLib);
  return `<a class="card lib-card" href="#/library/sh${b.id}">${cover}
    <div class="lib-info"><b>${esc(cleanTitle(b.name))}</b><small>${esc(au)}</small>
    <div class="lib-meta">${cat ? `<span>${esc(cat)}</span>` : ""}${b.p ? `<span>${num(b.p)} ص</span>` : ""}${inLib ? `<span>${ic("users", 14)} ${inLib.readers}</span>` : ""}</div>
    ${inLib ? `<span class="sh-badge">في مكتبة الأنِيس</span>` : ""}</div></a>`;
}
function miniCard(b, lib) {
  const C = CATALOG;
  const au = C?.authors[b.a]?.name || "";
  const inLib = lib?.[`sh${b.id}`];
  return `<a class="mini" href="#/library/sh${b.id}">${catCover(b, au, inLib)}<b>${esc(cleanTitle(b.name))}</b><small>${esc(au)}</small></a>`;
}

/** ترتيب «الأشهر»: الأكثر قراءة في الأنِيس، ثم المختارات، ثم كتب أشهر المؤلفين */
function popScore(b, lib) {
  const inLib = lib?.[`sh${b.id}`];
  return (inLib ? 1000 + inLib.readers * 100 + inLib.notes * 10 : 0) + (FEATURED_SET.has(b.id) ? 500 : 0) + (FAMOUS_SET.has(b.a) ? 50 : 0) + (COVERS[b.id] !== undefined ? (COVERS[b.id] === -1 ? 2 : 5) : 0);
}

async function renderLibrary() {
  const live = here();
  const qp = state.query || new URLSearchParams();
  const view = qp.get("author") ? "author" : qp.get("cat") ? "cat" : "home";
  let lib = null,
    libList = [],
    total = 0,
    shown = 40;
  state.libMode ??= "all";
  let q = state.libQ || "";
  const spinner = `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`;

  const searchResults = () => {
    const C = CATALOG;
    const nq = normAr(q);
    if (!C) return spinner;
    const mode = state.libMode;
    const authors = mode !== "title" ? Object.values(C.authors).filter((a) => a.n.includes(nq)).sort((x, y) => (FAMOUS_SET.has(y.id) - FAMOUS_SET.has(x.id)) || y.count - x.count).slice(0, 12) : [];
    let books = [];
    if (mode !== "author") books = C.books.filter((b) => b.n.includes(nq));
    else {
      const ids = new Set(authors.map((a) => a.id));
      books = C.books.filter((b) => ids.has(b.a));
    }
    const manual = libList.filter((l) => !l.shamelaId && normAr(l.title + " " + l.author).includes(nq));
    books.sort((x, y) => popScore(y, lib) - popScore(x, lib) || x.name.length - y.name.length);
    return `${authors.length ? `<div class="section-title"><h2>المؤلفون</h2><span class="muted tiny">${authors.length}</span></div><div class="chips">${authors.map((a) => `<a class="chip author-chip" href="#/library?author=${a.id}">${esc(a.name)} <small>${a.death ? `ت ${a.death}هـ · ` : ""}${a.count} كتاب</small></a>`).join("")}</div>` : ""}
      <div class="section-title"><h2>الكتب</h2><span class="muted tiny">${num(books.length + manual.length)}</span></div>
      ${books.length || manual.length ? `<div class="lib-grid">${manual.map(libCard).join("")}${books.slice(0, shown).map((b) => catBookCard(b, lib)).join("")}</div>${books.length > shown ? `<button class="btn btn-ghost btn-block" style="margin-top:12px" data-act="more">عرض المزيد (${num(books.length - shown)})</button>` : ""}` : `<div class="card empty"><p class="muted">لا نتائج — جرّب كلمة أقصر</p></div>`}`;
  };

  const libCard = (b) => `<a class="card lib-card" href="#/library/${esc(b.id)}">${coverHTML({ ...b, libCover: b.id }, "lib")}
    <div class="lib-info"><b>${esc(b.title)}</b><small>${esc(b.author || "")}</small>
    <div class="lib-meta"><span>${num(b.pages)} ص</span>${b.tocCount ? `<span>فهرس ${b.tocCount}</span>` : ""}<span>${ic("users", 14)} ${b.readers}</span>${b.notes ? `<span>${ic("pen-line", 14)} ${b.notes}</span>` : ""}</div>
    <span class="sh-badge">في مكتبة الأنِيس</span></div></a>`;

  const homeHTML = () => {
    const C = CATALOG;
    const popular = [...libList].sort((a, b) => b.readers - a.readers || b.notes - a.notes).filter((b) => b.readers > 0).slice(0, 12);
    const featured = C ? FEATURED_BOOKS.map((id) => C.byId[id]).filter(Boolean) : [];
    const famous = C ? FAMOUS_AUTHORS.map((id) => C.authors[id]).filter(Boolean) : [];
    const cats = C ? Object.values(C.cats).sort((a, b) => b.count - a.count) : [];
    return `${popular.length ? `<div class="section-title"><h2>${ic("book-open", 22)} الأكثر قراءة في الأنِيس</h2></div><div class="hscroll">${popular.map((b) => `<a class="mini" href="#/library/${esc(b.id)}">${coverHTML({ ...b, libCover: b.id })}<b>${esc(b.title)}</b><small>${b.readers} قارئ</small></a>`).join("")}</div>` : ""}
      <div class="section-title"><h2>${ic("star", 22)} كتب مختارة</h2></div>
      ${C ? `<div class="hscroll">${featured.map((b) => miniCard(b, lib)).join("")}</div>` : spinner}
      <div class="section-title"><h2>${ic("signature", 22)} أشهر المؤلفين</h2></div>
      ${C ? `<div class="authors-grid">${famous.map((a) => `<a class="card author-card" href="#/library?author=${a.id}"><span class="av" style="background:linear-gradient(150deg,#1d524d,#0c2a29);color:var(--gold-2)">${esc(a.name.replace(/^(ابن|أبو)\s/, "")[0])}</span><b>${esc(a.name)}</b><small>${a.death ? `ت ${a.death}هـ · ` : ""}${booksWord(a.count)}</small></a>`).join("")}</div>` : ""}
      <div class="section-title"><h2>${ic("folders", 22)} التصنيفات</h2></div>
      ${C ? `<div class="cats-grid">${cats.map((c) => `<a class="cat-tile p${paletteFor(c.id)}" href="#/library?cat=${c.id}"><b>${esc(c.name)}</b><small>${num(c.count)} كتاب</small></a>`).join("")}</div>` : ""}
      ${libList.length ? `<div class="section-title"><h2>${ic("landmark", 22)} كتب مكتبة الأنِيس</h2><span class="muted tiny">${libList.length}</span></div><div class="lib-grid">${[...libList].sort((a, b) => b.createdAt - a.createdAt).slice(0, 24).map(libCard).join("")}</div>` : ""}
      <p class="muted tiny" style="text-align:center;margin-top:24px">بيانات الكتب والمؤلفين والتصنيفات من المكتبة الشاملة عبر منصة تراث.</p>`;
  };

  const listView = () => {
    const C = CATALOG;
    if (!C) return spinner;
    let books, head;
    if (view === "author") {
      const a = C.authors[qp.get("author")];
      if (!a) return `<div class="card empty"><p class="muted">المؤلف غير موجود</p></div>`;
      books = C.books.filter((b) => b.a === a.id);
      head = `<div class="card author-head"><span class="av" style="width:58px;height:58px;font-size:24px;background:linear-gradient(150deg,#1d524d,#0c2a29);color:var(--gold-2)">${esc(a.name.replace(/^(ابن|أبو)\s/, "")[0])}</span><div><h2 style="margin:0">${esc(a.name)}</h2><div class="muted">${a.death ? `توفي سنة ${a.death}هـ · ` : ""}${booksWord(books.length)} في الشاملة</div></div></div>`;
    } else {
      const c = C.cats[qp.get("cat")];
      if (!c) return `<div class="card empty"><p class="muted">التصنيف غير موجود</p></div>`;
      books = C.books.filter((b) => b.c === c.id);
      const topAuthors = Object.entries(books.reduce((m, b) => ((m[b.a] = (m[b.a] || 0) + 1), m), {}))
        .map(([id, n]) => ({ a: C.authors[id], n }))
        .filter((x) => x.a)
        .sort((x, y) => (FAMOUS_SET.has(y.a.id) - FAMOUS_SET.has(x.a.id)) || y.n - x.n)
        .slice(0, 10);
      head = `<div class="card cat-head p${paletteFor(c.id)}"><h2 style="margin:0">${esc(c.name)}</h2><div>${booksWord(books.length)}</div></div>
        <div class="section-title"><h2>أشهر المؤلفين في هذا التصنيف</h2></div><div class="chips">${topAuthors.map((x) => `<a class="chip author-chip" href="#/library?author=${x.a.id}">${esc(x.a.name)} <small>${x.n}</small></a>`).join("")}</div>`;
    }
    const nq = normAr(q);
    if (nq) books = books.filter((b) => b.n.includes(nq));
    books.sort((x, y) => popScore(y, lib) - popScore(x, lib) || x.name.length - y.name.length);
    return `${head}<div class="section-title"><h2>${view === "cat" ? "الأشهر في هذا التصنيف" : "كتبه"}</h2><span class="muted tiny">${num(books.length)}</span></div>
      <div class="lib-grid">${books.slice(0, shown).map((b) => catBookCard(b, lib)).join("")}</div>
      ${books.length > shown ? `<button class="btn btn-ghost btn-block" style="margin-top:12px" data-act="more">عرض المزيد (${num(books.length - shown)})</button>` : ""}`;
  };

  const body = () => (view !== "home" ? listView() : q.trim().length >= 2 ? searchResults() : homeHTML());
  const draw = () => {
    const C = CATALOG;
    app.innerHTML = `${topbar()}<main class="wrap view with-nav">
      ${booksTabs("lib")}
      <section class="home-hero"><h1>${view === "home" ? "مكتبة الأنِيس" : view === "author" ? "كتب المؤلف" : "تصفّح التصنيف"}</h1>
        <div style="color:rgba(255,255,255,.75)">${C ? `${booksWord(C.books.length)} من الشاملة · ${num(Object.keys(C.authors).length)} مؤلفاً · ${Object.keys(C.cats).length} تصنيفاً` : "كتب الشاملة بفهارسها، وكتب أضافها القرّاء"}${libList.length ? ` · ${libList.length} في مكتبة الأنِيس` : ""}</div>
        <div class="home-actions">${view !== "home" ? `<a class="btn btn-on-dark" href="#/library">${I.back} المكتبة</a>` : ""}<button class="btn btn-gold" data-act="addbook">${I.plus} إضافة كتاب يدوياً</button></div></section>
      <div class="lib-search">
        <input class="input" id="libq" placeholder="${view === "author" ? "ابحث في كتب المؤلف…" : view === "cat" ? "ابحث في هذا التصنيف…" : state.libMode === "author" ? "اسم المؤلف، مثل: ابن القيم" : "عنوان الكتاب أو اسم المؤلف…"}" value="${esc(q)}">
        ${view === "home" ? `<div class="seg"><button class="${state.libMode === "all" ? "on" : ""}" data-act="lmode" data-v="all">الكل</button><button class="${state.libMode === "title" ? "on" : ""}" data-act="lmode" data-v="title">العنوان</button><button class="${state.libMode === "author" ? "on" : ""}" data-act="lmode" data-v="author">المؤلف</button></div>` : ""}
        ${view === "home" && C ? `<select class="select" id="libcat" style="width:auto"><option value="">كل التصنيفات</option>${Object.values(C.cats).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>` : ""}
      </div>
      <div id="libbody">${body()}</div>
    </main>${footer()}${navBar("library")}`;
    let t;
    $("#libq").oninput = (e) => {
      q = e.target.value;
      state.libQ = q;
      shown = 40;
      clearTimeout(t);
      t = setTimeout(() => ($("#libbody").innerHTML = body()), 180);
    };
    const sel = $("#libcat");
    if (sel) sel.onchange = () => sel.value && (location.hash = `#/library?cat=${sel.value}`);
  };
  actions = {
    addbook: () => openAddBook(),
    lmode: (el) => {
      state.libMode = el.dataset.v;
      draw();
      $("#libq")?.focus();
    },
    more: () => {
      shown += 60;
      $("#libbody").innerHTML = body();
    },
  };
  if (view !== "home") q = "";
  draw();
  const [libRes] = await Promise.all([api("library").catch(() => ({ books: [], total: 0 })), loadCatalog().catch(() => null)]);
  libList = libRes.books || [];
  total = libRes.total || 0;
  lib = Object.fromEntries(libList.map((b) => [b.id, b]));
  if (live()) draw();
}

function openAddBook() {
  let tab = "shamela",
    results = null,
    busy = false,
    toc = [];
  openModal(`<div id="ab"></div>`, (m, close) => {
    const draw = () => {
      $("#ab", m).innerHTML = `<h2>إضافة كتاب إلى المكتبة</h2>
        <div class="seg" style="width:100%;margin:10px 0 14px"><button style="flex:1" class="${tab === "shamela" ? "on" : ""}" data-t="shamela">${ic("library", 16)} من الشاملة</button><button style="flex:1" class="${tab === "manual" ? "on" : ""}" data-t="manual">${ic("pen-line", 16)} يدوياً</button></div>
        ${
          tab === "shamela"
            ? `<form id="abq" class="row" style="flex-wrap:nowrap"><input class="input" name="q" placeholder="اسم الكتاب" required minlength="2"><button class="btn btn-primary" ${busy ? "disabled" : ""}>${busy ? `<span class="spin"></span>` : "بحث"}</button></form>
               <div class="results" style="margin-top:10px">${(results || []).map((r, i) => `<button class="result" data-i="${i}"><span class="r-ic">${ic("book-open", 20)}</span><span style="flex:1;min-width:0;text-align:right"><b>${esc(r.title)}</b><small>${esc(r.author)}</small></span>${I.next}</button>`).join("")}${results && !results.length ? `<div class="muted tiny">لا نتائج</div>` : ""}</div>`
            : `<form id="abm" class="stack" style="gap:10px">
                <input class="input" name="title" placeholder="عنوان الكتاب" required maxlength="160">
                <input class="input" name="author" placeholder="المؤلف" maxlength="120">
                <div class="grid-2"><input class="input" name="startPage" type="number" min="1" value="1" placeholder="أول صفحة"><input class="input" name="endPage" type="number" min="1" placeholder="آخر صفحة" required></div>
                <textarea class="textarea" name="toc" placeholder="الفهرس (اختياري): كل عنوان في سطر ومعه رقم صفحته"></textarea>
                <label class="drop" style="padding:10px"><input type="file" accept="image/*" id="abCover"><span class="muted tiny" id="abCovTxt">${ic("camera", 16)} صورة الغلاف (اختياري)</span></label>
                <button class="btn btn-primary">إضافة إلى المكتبة</button></form>`
        }`;
      $$("[data-t]", m).forEach((b) => (b.onclick = () => ((tab = b.dataset.t), (results = null), draw())));
      const f = $("#abq", m);
      if (f)
        f.onsubmit = async (e) => {
          e.preventDefault();
          busy = true;
          draw();
          try {
            results = (await api(`shamela/search?q=${encodeURIComponent(e.target.q.value.trim())}`)).books;
          } catch (err) {
            toast(err.message, true);
            results = [];
          }
          busy = false;
          draw();
        };
      $$(".result", m).forEach(
        (b) =>
          (b.onclick = async () => {
            const r = results[+b.dataset.i];
            b.innerHTML = `<span class="spin"></span> جارٍ جلب الكتاب وفهرسه…`;
            try {
              const x = await api(`shamela/book/${r.id}?title=${encodeURIComponent(r.title || "")}&author=${encodeURIComponent(r.author || "")}`);
              close();
              toast(`أُضيف «${x.book.title}» إلى المكتبة`);
              location.hash = `#/library/${x.libId}`;
            } catch (err) {
              toast(err.message, true);
              draw();
            }
          }),
      );
      const mf = $("#abm", m);
      let cover = null;
      const ci = $("#abCover", m);
      if (ci)
        ci.onchange = async () => {
          try {
            cover = await resizeImage(ci.files[0], 600, 900, 0.82);
            $("#abCovTxt", m).textContent = "اختيرت صورة الغلاف";
          } catch {}
        };
      if (mf)
        mf.onsubmit = async (e) => {
          e.preventDefault();
          const fd = Object.fromEntries(new FormData(e.target));
          try {
            const r = await api("library", { method: "POST", body: { ...fd, toc: S.parseTocText(fd.toc), cover } });
            close();
            toast("أُضيف الكتاب إلى المكتبة");
            location.hash = `#/library/${r.id}`;
          } catch (err) {
            toast(err.message, true);
          }
        };
    };
    draw();
  });
}

async function renderLibBook(id) {
  const live = here();
  let d = null;
  const draw = () => {
    if (!live()) return;
    if (!d) {
      app.innerHTML = `${topbar()}<main class="wrap view with-nav"><div class="card empty" style="margin-top:22px"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div></main>${navBar("library")}`;
      return;
    }
    const b = d.book;
    const sh = b.shamela;
    const toc = b.toc || [];
    app.innerHTML = `${topbar()}
    <section class="room-hero" style="padding-bottom:40px"><div class="wrap"><div class="room-head">
      ${coverHTML({ ...b, libCover: b.id }, "lg")}
      <div class="t"><h1>${esc(b.title)}</h1>${b.author ? (b.authorId ? `<a class="bk" style="text-decoration:none" href="#/library?author=${b.authorId}">${esc(b.author)}</a>` : `<div class="bk">${esc(b.author)}</div>`) : ""}${b.publisher ? `<div class="au">${esc(b.publisher)}</div>` : ""}
        ${b.catId && CATALOG?.cats[b.catId] ? `<a class="chip" style="margin-top:8px;display:inline-block;background:rgba(255,255,255,.08);color:#fff;border-color:rgba(255,255,255,.15)" href="#/library?cat=${b.catId}">${ic("folders", 14)} ${esc(CATALOG.cats[b.catId].name)}</a>` : ""}
        <div class="row" style="margin-top:12px;gap:14px;color:rgba(255,255,255,.8);font-size:14px"><span>${ic("file-text", 15)} ${num(b.pages)} صفحة</span><span>${ic("list-tree", 15)} ${toc.length} عنواناً</span><span>${ic("users", 15)} ${b.readers} قارئ</span><span>${ic("pen-line", 15)} ${d.notes.length} فائدة</span></div>
        ${sh ? `<a class="btn btn-on-dark btn-sm" style="margin-top:12px" href="${esc(sh.url)}" target="_blank" rel="noopener">${ic("library", 17)} افتح الكتاب في الشاملة ${ic("external-link", 14)}</a>` : ""}
      </div></div></div></section>
    <main class="wrap view with-nav" style="padding-top:18px">
      <div class="card"><div class="lib-actions">
        <a class="btn btn-gold" href="#/new/personal?lib=${esc(b.id)}">${I.book} ابدأ قراءة فردية</a>
        <a class="btn btn-primary" href="#/new?lib=${esc(b.id)}">${I.users} أنشئ غرفة جماعية</a>
        <button class="btn ${d.shelf === "want" ? "btn-soft" : "btn-ghost"}" data-act="shelfset" data-v="${d.shelf === "want" ? "" : "want"}">${d.shelf === "want" ? `${ic("check", 17)} في «أريد قراءته»` : `${ic("bookmark", 17)} أريد قراءته`}</button>
        <button class="btn ${d.shelf === "done" ? "btn-soft" : "btn-ghost"}" data-act="shelfset" data-v="${d.shelf === "done" ? "" : "done"}">${d.shelf === "done" ? `${ic("check", 17)} قرأته` : `${ic("book-check", 17)} قرأته من قبل`}</button>
        ${d.canEdit ? `<button class="btn btn-ghost" data-act="editlib">${ic("pencil", 17)} تعديل</button>` : ""}
        ${state.isSiteAdmin ? `<button class="btn btn-danger" data-act="dellib">${I.trash} حذف</button>` : ""}
      </div>${sh && sh.pageMode === "printed" ? `<div class="muted tiny" style="margin-top:10px">أرقام الصفحات حسب الطبعة المطبوعة، وروابط الشاملة تفتح أقرب صفحة لها.</div>` : sh ? `<div class="muted tiny" style="margin-top:10px">الكتاب متعدد الأجزاء؛ أرقام الصفحات هنا حسب ترقيم الشاملة المتصل.</div>` : ""}</div>
      <div class="card" style="margin-top:16px"><div class="card-title"><span class="ic">${ic("list-tree", 20)}</span><div><h3>الفهرس</h3><div class="muted tiny">${toc.length ? `${toc.length} عنواناً` : "لا يوجد فهرس بعد"}</div></div></div>
        ${
          toc.length
            ? `<ol class="toc-list">${toc
                .slice(0, state.tocAll ? 400 : 25)
                .map((t) => `<li class="${t.level === 2 ? "sub" : ""}"><span>${esc(t.title)}</span>${sh ? `<a href="${esc(shamelaLink(sh, t.page))}" target="_blank" rel="noopener">ص ${t.page} ${ic("external-link", 12)}</a>` : `<b>ص ${t.page}</b>`}</li>`)
                .join("")}</ol>${toc.length > 25 && !state.tocAll ? `<button class="btn btn-ghost btn-sm btn-block" data-act="tocall">عرض كل الفهرس (${toc.length})</button>` : ""}`
            : d.canEdit
              ? `<button class="btn btn-soft btn-sm" data-act="editlib">أضف الفهرس</button>`
              : ""
        }</div>
      <div class="section-title"><h2>فوائد القرّاء</h2><span class="muted tiny">${d.notes.length}</span></div>
      ${
        d.notes.length
          ? `<div class="stack" style="gap:10px">${d.notes
              .map(
                (n) => `<article class="card note"><div class="row" style="flex-wrap:nowrap">${avatar(n.displayName)}<div style="flex:1;min-width:0"><b>${esc(n.displayName)}</b>
              <div class="muted tiny">${n.from ? `ص ${n.from}–${n.to} • ` : ""}${esc(fFull.format(new Date(n.createdAt)))}</div></div>
              ${n.username === state.user?.username || state.isSiteAdmin ? `<button class="btn btn-ghost btn-sm btn-icon" data-act="dellibnote" data-id="${esc(n.noteId)}" data-u="${esc(n.username)}" aria-label="حذف">${I.trash}</button>` : ""}</div>
              <p class="note-text">${esc(n.text)}</p></article>`,
              )
              .join("")}</div>`
          : `<div class="card empty">${pic("pen", 72, "round")}<p class="muted">لم يشارك أحد فائدة من هذا الكتاب بعد — اقرأه وشارك ما تستفيده</p></div>`
      }
    </main>${footer()}${navBar("library")}`;
  };
  actions = {
    shelfset: async (el) => {
      try {
        await api("shelf", { method: "POST", body: { libId: id, shelf: el.dataset.v || null } });
        d.shelf = el.dataset.v || null;
        draw();
        toast(d.shelf === "want" ? "أُضيف إلى «أريد قراءته»" : d.shelf === "done" ? "أُضيف إلى «أنهيته»" : "أُزيل من رفوفك");
      } catch (e) {
        toast(e.message, true);
      }
    },
    tocall: () => {
      state.tocAll = true;
      draw();
    },
    editlib: () => openEditLib(d, load),
    dellib: async () => {
      if (!(await confirmBox("حذف الكتاب من المكتبة", "سيُحذف الكتاب من المكتبة العامة. لن تتأثر القراءات القائمة.", "حذف", true))) return;
      try {
        await api(`library/${id}`, { method: "DELETE" });
        toast("حُذف الكتاب");
        location.hash = "#/library";
      } catch (e) {
        toast(e.message, true);
      }
    },
    dellibnote: async (el) => {
      if (!(await confirmBox("إزالة الفائدة", "ستُزال الفائدة من صفحة الكتاب (تبقى في قراءتك).", "إزالة", true))) return;
      try {
        await api(`library/${id}/notes/${encodeURIComponent(el.dataset.id)}?u=${encodeURIComponent(el.dataset.u)}`, { method: "DELETE" });
        load();
      } catch (e) {
        toast(e.message, true);
      }
    },
  };
  async function load() {
    try {
      d = await api(`library/${encodeURIComponent(id)}`);
      draw();
    } catch (e) {
      if (!live()) return;
      const m = /^sh(\d+)$/.exec(id);
      if (m && /غير موجود/.test(e.message)) {
        // كتاب من فهرس الشاملة لم يُضف بعد: يُجلب بفهرسه ثم يُعرض
        app.querySelector(".card.empty")?.insertAdjacentHTML("beforeend", `<p class="muted tiny" style="margin-top:10px">جارٍ جلب الكتاب وفهرسه من الشاملة…</p>`);
        try {
          const C = await loadCatalog().catch(() => null);
          const cb = C?.byId[+m[1]];
          await api(`shamela/book/${m[1]}?title=${encodeURIComponent(cb?.name || "")}&author=${encodeURIComponent(C?.authors[cb?.a]?.name || "")}`);
          d = await api(`library/${encodeURIComponent(id)}`);
          draw();
          return;
        } catch (e2) {
          toast(e2.message, true);
        }
      } else toast(e.message, true);
      location.hash = "#/library";
    }
  }
  state.tocAll = false;
  loadCatalog().catch(() => {});
  draw();
  load();
}

function openEditLib(d, reload) {
  const b = d.book;
  const tocText = (b.toc || []).map((t) => `${t.title} .... ${t.page}`).join("\n");
  openModal(
    `<h2>تعديل الكتاب</h2>
     <form id="el" class="stack" style="gap:10px;margin-top:10px">
       <input class="input" name="title" value="${esc(b.title)}" required maxlength="160" ${b.shamela ? "readonly" : ""}>
       <input class="input" name="author" value="${esc(b.author || "")}" maxlength="120" placeholder="المؤلف" ${b.shamela ? "readonly" : ""}>
       <div class="grid-2"><input class="input" name="startPage" type="number" min="1" value="${esc(b.startPage || 1)}"><input class="input" name="endPage" type="number" min="1" value="${esc(b.endPage || b.pages || "")}"></div>
       <textarea class="textarea" name="toc" style="min-height:180px" placeholder="كل عنوان في سطر ومعه رقم صفحته">${esc(tocText)}</textarea>
       <label class="drop" style="padding:10px"><input type="file" accept="image/*" id="elCover"><span class="muted tiny" id="elCovTxt">${ic("camera", 16)} ${b.coverV ? "تغيير" : "إضافة"} صورة الغلاف</span></label>
       <div class="row" style="justify-content:flex-end"><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">حفظ</button></div>
     </form>`,
    (m, close) => {
      let cover = null;
      $("#elCover", m).onchange = async (e) => {
        try {
          cover = await resizeImage(e.target.files[0], 600, 900, 0.82);
          $("#elCovTxt", m).textContent = "اختيرت صورة الغلاف";
        } catch {}
      };
      $("#el", m).onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target));
        try {
          await api(`library/${b.id}`, { method: "PUT", body: { ...fd, toc: S.parseTocText(fd.toc), cover: cover || undefined } });
          close();
          toast("حُفظ الكتاب");
          reload();
        } catch (err) {
          toast(err.message, true);
        }
      };
    },
  );
}


Promise.race([loadCovers(), new Promise((r) => setTimeout(r, 1500))]).finally(router);
// العودة من الدخول بحساب Google عبر إعادة التوجيه
if (!state.token) googleRedirectResult().then((r) => r && authDone(r, true));
