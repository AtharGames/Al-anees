// الأنِيس — صفحة الودجت: اختيار التصميم، والرابط السري، وحفظ الملخص الذي يقرؤه الآيفون
import { KINDS, SKINS, SIZE, draw, fit, estWidth } from "./widget.js?v=31";
import { ic } from "./art.js?v=31";

const STORE = "https://apps.apple.com/app/scriptable/id1405459188";
const FAMS = { small: "الصغير", medium: "المتوسط", large: "الكبير" };

/* ---------- محوّل الرسم على Canvas ---------- */
const FONT = `-apple-system, "SF Arabic", Tajawal, sans-serif`, WT = { heavy: 800, bold: 700, semi: 600, normal: 400 };
function canvasG(c, k, pics) {
  c.setTransform(k, 0, 0, k, 0, 0);
  c.lineJoin = "round";
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };
  const path = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  return {
    bg(w, h, [a, b]) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); },
    rect(x, y, w, h, r, col) { rr(x, y, w, h, r); c.fillStyle = col; c.fill(); },
    frame(x, y, w, h, r, col, lw) { rr(x, y, w, h, r); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); },
    line(pts, col, lw) { path(pts); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); },
    curve(l, col) { c.beginPath(); c.moveTo(...l[0]); for (const s of l.slice(1)) c.bezierCurveTo(...s); c.closePath(); c.fillStyle = col; c.fill(); },
    text(t, x, y, w, size, wt, col, al) { c.font = `${WT[wt]} ${size}px ${FONT}`; c.fillStyle = col; c.direction = "rtl"; c.textAlign = al; c.textBaseline = "alphabetic"; c.fillText(fit(t, w, size, wt), al === "right" ? x + w : al === "left" ? x : x + w / 2, y + size * 0.97); },
    icon(n, x, y, s) { const im = pics.get(n); if (!im) return false; c.drawImage(im, x, y, s, s); return true; },
    width: estWidth,
  };
}

export function createWidget(K) {
  const { $, $$, esc, toast, confirmBox, topbar, navBar, footer, I, state, app, tracker, api, copyText, hijriDay } = K;
  const LS = K.LS, pics = new Map(), isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let kind = LS.get("wkind", "today"), busy = false, data = null;
  const base = location.origin + location.pathname.replace(/[^/]*$/, "");
  const conf = () => tracker.cfg.get().widget || null;
  const skin = () => tracker.cfg.get().widgetSkin || "night";
  const K_ = () => KINDS.find((k) => k.id === kind) || KINDS[2];
  const paramOf = () => `${K_().param} ${SKINS[skin()].name}`;

  /* ---------- المزامنة: يُكتب الملخص بعد كل تغيير في المتابعة أو القراءة ---------- */
  let tm = null, last = "";
  async function push() {
    clearTimeout(tm); tm = null;
    const w = state.token && !state.demo && state.user ? conf() : null;
    if (!w?.id || !state.rooms) return;
    const d = JSON.stringify(tracker.widgetData());
    if (d === last) return;
    await api(`widget/${w.id}`, { method: "PUT", body: { d } });
    last = d;
  }
  const queue = () => { if (!state.token || state.demo) return; clearTimeout(tm); tm = setTimeout(() => push().catch(() => {}), 3500); };
  document.addEventListener("visibilitychange", () => document.hidden && tm && push().catch(() => {}));
  // إتمام ورد يصل إلى الملخص دون انتظار تحديث الغرف كلها
  function progress(code, done) {
    const r = state.rooms?.find((x) => x.code === code), has = new Set(done || []);
    if (!r) return;
    for (const x of r.near || []) x[3] = has.has(x[0]) ? 1 : 0;
    if (state.room?.code === code) { const s = state.room.schedule, n = (l) => l.reduce((a, d) => a + d.to - d.from + 1, 0); r.myPercent = Math.round((n(s.filter((d) => has.has(d.date))) / n(s)) * 100); }
    queue();
  }

  /* ---------- الرسم ---------- */
  const loadPics = async () => { const need = ["_mark", "_app", "books", ...data.h.map((h) => h.i)].filter((n) => n && !pics.has(n)); await Promise.all(need.map((n) => new Promise((ok) => { const im = new Image(); im.onload = () => { pics.set(n, im); ok(); }; im.onerror = ok; im.src = `widget/${n}.png?v=1`; }))); };
  function paintCanvas(el, id) {
    const [w, h] = SIZE[KINDS.find((x) => x.id === id).fam], k = (el.clientWidth || w) / w, dpr = Math.min(3, devicePixelRatio || 1);
    el.width = Math.round(w * k * dpr); el.height = Math.round(h * k * dpr);
    draw(canvasG(el.getContext("2d"), k * dpr, pics), id, data, skin(), new Date(), hijriDay());
  }
  const paintAll = () => $$("#wg canvas").forEach((c) => paintCanvas(c, c.dataset.k));

  /* ---------- الصفحة ---------- */
  async function render() {
    app.innerHTML = `${topbar()}<main class="wrap view with-nav trk nt" id="wg">
      <a class="nt-back" href="#/track">${I.next} المتابعة</a>
      <div class="trk-head"><h1>ودجت الشاشة الرئيسية</h1></div>
      <p class="muted" style="margin:4px 0 14px">وردك وعاداتك ومعدل إنجازك على شاشة الآيفون، دون أن تفتح الموقع.</p>
      ${K.demoNote("widget")}<div id="wg-panel"><div class="muted tiny">جارٍ التحميل…</div></div></main>${footer()}${navBar("track")}`;
    $("#wg").addEventListener("click", onClick);
    await Promise.all([tracker.cfg.pull(), state.rooms ? null : K.loadRooms().catch(() => {}), document.fonts?.ready]);
    if (!$("#wg")) return;
    data = tracker.widgetData();
    await loadPics();
    paint();
  }
  function paint() {
    const p = $("#wg-panel"), k = K_(), w = conf(), [W] = SIZE[k.fam];
    if (!p) return;
    p.innerHTML = `
      <section class="wg-stage" aria-label="معاينة ${esc(k.name)}"><canvas data-k="${k.id}" class="wg-${k.fam}" style="aspect-ratio:${SIZE[k.fam].join("/")};width:min(100%,${W}px)" role="img" aria-label="${esc(k.name)}: ${esc(k.hint)}"></canvas><small>${esc(k.name)}، المقاس ${FAMS[k.fam]}</small></section>
      <div class="wg-kinds" role="radiogroup" aria-label="التصميم">${KINDS.map((x) => `<button role="radio" aria-checked="${x.id === k.id}" class="${x.id === k.id ? "on" : ""}" data-w="kind" data-k="${x.id}"><canvas data-k="${x.id}" class="wg-${x.fam}" style="aspect-ratio:${SIZE[x.fam].join("/")}" aria-hidden="true"></canvas><b>${esc(x.name)}</b><small>${esc(x.hint)}</small></button>`).join("")}</div>
      <div class="seg wg-skins" role="radiogroup" aria-label="المظهر">${Object.entries(SKINS).map(([id, s]) => `<button role="radio" aria-checked="${skin() === id}" class="${skin() === id ? "on" : ""}" data-w="skin" data-k="${id}">${s.name}</button>`).join("")}</div>
      <p class="muted tiny wg-lock">${ic("lock", 15)} وعلى شاشة القفل: حلقة الإنجاز، أو سطر الورد مع شريط اليوم.</p>
      ${isApple || state.demo ? "" : `<div class="demo-note">${ic("smartphone", 20)}<span>الودجت للآيفون والآيباد. افتح هذه الصفحة من آيفونك لتضيفه.</span></div>`}
      <section class="trk-card wg-steps"><div class="trk-title"><h3>أضفه إلى شاشتك</h3><span class="muted tiny">مرة واحدة</span></div>
        <p class="muted tiny" style="margin:0 0 6px">لا تسمح Apple للمواقع بإضافة ودجت مباشرة، فنستعين بتطبيق مجاني اسمه Scriptable.</p>
        <ol>
          <li><b>ثبّت Scriptable</b><span>من متجر التطبيقات، مجاناً وبلا حساب.</span><a class="btn btn-soft btn-sm" href="${STORE}" target="_blank" rel="noopener">فتح المتجر ${ic("external-link", 14)}</a></li>
          <li><b>انسخ رمز الودجت</b><span>${w ? "رمز خاص بك. الصقه في Scriptable كما هو." : "نجهّز لك رابطاً سرياً يقرأ منه الودجت ملخصك."}</span>${w ? `<button class="btn btn-gold btn-sm" data-w="copy">${I.copy} انسخ الرمز</button>` : `<button class="btn btn-gold btn-sm" data-w="on">${ic("sparkles", 16)} جهّز رمزي</button>`}</li>
          <li><b>ألصقه في Scriptable</b><span>اضغط + في أعلى التطبيق، ثم الصق. اضغط على الاسم في الأعلى واجعله «الأنيس»، ثم Done.</span>${w ? `<a class="btn btn-soft btn-sm" href="scriptable:///add">فتح Scriptable</a>` : ""}</li>
          <li><b>أضف الودجت</b><span>اضغط مطولاً على الشاشة الرئيسية، ثم تعديل، ثم إضافة أداة، واختر Scriptable والمقاس ${FAMS[k.fam]}.</span></li>
          <li><b>اختر التصميم</b><span>اضغط على الودجت مطولاً ثم «تعديل الأداة». في Script اختر «الأنيس»، وفي Parameter اكتب:</span><button class="wg-param" data-w="param" aria-label="نسخ ${esc(paramOf())}">${esc(paramOf())} ${I.copy}</button></li>
        </ol></section>
      ${w ? `<section class="trk-card"><div class="trk-title"><h3>رابطك السري</h3><span class="badge ok">${ic("check", 13)} يعمل</span></div>
        <p class="muted" style="margin:0 0 12px;font-size:14.5px;line-height:1.8">يقرأ الودجت منه ملخصك فقط: اسمك الأول، وعاداتك، وأهدافك، وأسماء كتبك وأورادك. لا يستطيع تعديل شيء، ولا يظهر فيه رمز غرفة ولا أحد من رفقتك. لا ترسل الرمز لغيرك، لأن من يحمله يرى ملخصك.</p>
        <div class="row" style="gap:8px"><button class="btn btn-ghost btn-sm" data-w="renew">رابط جديد</button><button class="btn btn-ghost btn-sm" data-w="off">إيقاف الودجت</button></div></section>` : ""}
      ${K.demoEnd("track")}`;
    requestAnimationFrame(paintAll);
    const on = $(".wg-kinds .on"), box = on?.parentElement;
    if (box) box.scrollLeft += on.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - on.clientWidth) / 2;
  }
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  async function setLink(id) {
    const old = conf()?.id;
    if (id) await api(`widget/${id}`, { method: "PUT", body: { d: JSON.stringify(tracker.widgetData()) } });
    if (old) await api(`widget/${old}`, { method: "DELETE" });
    tracker.cfg.get().widget = id ? { id } : null; // تُقرأ الوثيقة بعد الانتظار لأنها قد تتغير في أثنائه
    last = "";
    tracker.cfg.save();
  }
  // ما يُلصق في الآيفون: سطران ثابتان ثم قارئ يجلب الودجت من الموقع، فتصل التحسينات وحدها
  const script = () => `// ودجت الأنِيس: ${state.user.displayName.split(/\s/)[0]}
// رمز خاص بك، لا ترسله لغيرك
const ID = "${conf().id}";
const BASE = "${base}";
const fm = FileManager.local(), file = fm.joinPath(fm.cacheDirectory(), "anees-widget.js");
let code = "";
try {
  const r = new Request(BASE + "widget.js"); r.timeoutInterval = 12;
  code = await r.loadString();
  if (!code.includes("ANEES-WIDGET-" + "END")) throw new Error("incomplete");
  fm.writeString(file, code);
} catch (e) { code = fm.fileExists(file) ? fm.readString(file) : ""; }
if (code) {
  const Run = Object.getPrototypeOf(async function () {}).constructor;
  await new Run("ID", "BASE", code.replace(/^export /gm, "") + "\\nawait runOnPhone(ID, BASE);")(ID, BASE);
} else {
  const w = new ListWidget(); w.addText("افتح الإنترنت ثم شغّل الودجت مرة أخرى");
  config.runsInWidget ? Script.setWidget(w) : await w.presentSmall();
  Script.complete();
}
`;
  async function onClick(e) {
    const b = e.target.closest("[data-w]");
    if (!b || busy) return;
    const a = b.dataset.w;
    if (a === "kind") { kind = b.dataset.k; LS.set("wkind", kind); paint(); $(`.wg-kinds [data-k="${kind}"]`)?.focus({ preventScroll: true }); return K.sfx.tick(); }
    if (a === "skin") { const T = tracker.cfg.get(); T.widgetSkin = b.dataset.k; data.s = b.dataset.k; tracker.cfg.save(); return paint(); }
    if (a === "param") return copyText(paramOf(), "نُسخ، والصقه في Parameter");
    if (a === "copy") return copyText(script(), "نُسخ الرمز، والصقه في Scriptable");
    if (a === "off" && !(await confirmBox("إيقاف الودجت", "يُحذف ملخصك ويتوقف الودجت على شاشتك. تستطيع تجهيزه من جديد متى شئت.", "أوقفه"))) return;
    if (a === "renew" && !(await confirmBox("رابط جديد", "يتوقف الرابط القديم، فتحتاج إلى نسخ الرمز الجديد ولصقه مكان القديم في Scriptable.", "جهّز رابطاً جديداً"))) return;
    busy = true;
    b.disabled = true;
    try {
      await setLink(a === "off" ? null : newId());
      toast(a === "off" ? "توقف الودجت وحُذف ملخصه" : "جاهز. انسخ الرمز الآن");
    } catch (err) {
      toast(err.status === 403 ? "خدمة الودجت لم تُفعَّل بعد، حاول لاحقاً" : err.message, true, 4000);
    }
    busy = false;
    paint();
  }
  return { render, queue, progress };
}
