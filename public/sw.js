// عامل الخدمة للأنِيس: تشغيل دون اتصال للواجهة + استقبال إشعارات التذكير
const VERSION = "anees-v35";
const SHELL = ["./", "app.js?v=35", "styles.css?v=35", "splash.css?v=35", "splash.js?v=35", "visits.js?v=35", "content.js?v=35", "art.js?v=35", "schedule.js?v=35", "track.js?v=35", "track-content.js?v=35", "notify.js?v=35", "showcase.js?v=35", "widget-page.js?v=35", "widget.js?v=35", "notify-rules.js?v=35", "backend.js?v=35", "motion.css?v=35", "track.css?v=35", "intro.js?v=35", "intro.css?v=35", "reading.js?v=35", "insights.js?v=35", "gather.js?v=35", "insights.css?v=35", "favicon.svg", "manifest.webmanifest", "icons/icon-192.png", "brand/mark.svg", "brand/logo.svg", "brand/word.svg", "sfx/splash.mp3", "sfx/tick.mp3", "sfx/stamp.mp3", "sfx/page.mp3", "sfx/slide.mp3"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== "anees-books").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return; // البيانات دائماً من الشبكة
  // الخطوط: من الذاكرة أولاً
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.href.startsWith("https://www.gstatic.com/firebasejs/")) {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }
  if (url.origin !== location.origin) return;
  // أيقونات العادات لا تتغير إلا برقم جديد في رابطها: من الذاكرة أولاً
  if (/\/pics\//.test(url.pathname)) {
    e.respondWith(caches.open(VERSION).then(async (c) => { const hit = await c.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }));
    return;
  }
  // ملفات التطبيق: من الشبكة أولاً ليصل كل تحديث، ومن الذاكرة عند انقطاع الاتصال
  e.respondWith(
    // no-cache: يسأل الخادم عن النسخة الأحدث، فلا تختلط ملفات إصدارين
    (req.mode === "navigate" ? fetch(req) : fetch(req.url, { cache: "no-cache", credentials: "same-origin" }))
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {}); } // تُنسخ قبل أن يقرأها المتصفح
        return res;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === "navigate" ? caches.match("./") : Response.error())),
  );
});

self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { body: e.data?.text() };
  }
  e.waitUntil(
    self.registration.showNotification(data.title || "الأنِيس", {
      body: data.body || "حان وقت ورد القراءة",
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      dir: "rtl",
      lang: "ar",
      tag: data.tag || "anees",
      renotify: true,
      silent: !!data.silent,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = new URL((e.notification.data?.url || "./").replace(/^\//, ""), self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).origin === self.location.origin) {
          c.navigate(target).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
