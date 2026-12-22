/**
 * تذكيرات الأنِيس على Google Apps Script
 * تعمل كل عشر دقائق بحساب مالك مشروع Firebase، فلا تحتاج ملف مفتاح ولا سرًا في GitHub.
 * مفتاح الإشعارات (VAPID) يولّده السكربت بنفسه ويحفظه في خصائصه، ولا ينشر إلا الجزء العام منه.
 *   install()   مرة واحدة: يولّد المفتاح وينشر العام ويشغّل المؤقّت
 *   run()       ما يشغّله المؤقّت
 *   uninstall() يوقف المؤقّت
 */
const PROJECT = "al-anees-854a6";
const BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
const QUOTES = [
  "أعزُّ مكانٍ في الدُّنا سَرْجُ سابحٍ … وخيرُ جليسٍ في الزمانِ كتابُ (المتنبي)",
  "وإني أُخبرُ عن حالي: ما أشبعُ من مطالعةِ الكتب، وإذا رأيتُ كتاباً لم أرَه، فكأنّي وقعتُ على كنز. (ابن الجوزي)",
  "فليُكثرْ من المطالعة؛ فإنه يرى من علوم القوم وعلوِّ هممهم ما يشحذُ خاطرَه، ويحرّكُ عزيمتَه للجِدّ. (ابن الجوزي)",
  "كان ابن المبارك يُكثر الجلوسَ في بيته، فقيل له: ألا تستوحش؟ فقال: كيف أستوحشُ وأنا مع النبيِّ ﷺ وأصحابِه؟ (نُعيم بن حماد)",
  "من سلكَ طريقاً يلتمسُ فيه علماً سهّلَ اللهُ له به طريقاً إلى الجنة. (النبي ﷺ)",
  "لا يتعلّمُ العلمَ مُستحيٍ ولا مُستكبر. (مجاهد)",
  "تفقّهوا قبلَ أن تُسوَّدوا. (عمر بن الخطاب رضي الله عنه)",
  "لا أعلمُ شيئاً أنفعَ للحفظِ من نَهمةِ الرجل، ومداومةِ النظر. (الإمام البخاري)",
  "من لم يتحمّلْ ذُلَّ التعلُّمِ ساعةً بقيَ في ذُلِّ الجهلِ أبداً. (الأصمعي)",
  "حبُّ السلامةِ يَثني عزمَ صاحبِهِ … عن المعالي ويُغري المرءَ بالكسلِ (الطغرائي)",
  "من علامةِ كمالِ العقلِ علوُّ الهمّة، والراضي بالدُّونِ دنيء. (ابن الجوزي)",
  "لا بدّ للسالك من همّةٍ تسيّره وترقّيه، وعلمٍ يبصّره ويهديه. (ابن القيم)",
  "أجمعَ عقلاءُ كلِّ أمّةٍ على أنّ النعيمَ لا يُدركُ بالنعيم، وأنّ من آثرَ الراحةَ فاتته الراحة. (ابن القيم)",
  "احرصْ على ما ينفعك، واستعنْ بالله ولا تعجزْ. (النبي ﷺ)",
  "والوقتُ أنفسُ ما عُنيتَ بحفظِهِ … وأراهُ أسهلَ ما عليكَ يضيعُ (الوزير يحيى بن هبيرة)",
  "نعمتانِ مغبونٌ فيهما كثيرٌ من الناس: الصحةُ والفراغ. (النبي ﷺ)",
  "إذا أمسيتَ فلا تنتظرِ الصباح، وإذا أصبحتَ فلا تنتظرِ المساء، وخذْ من صحتك لمرضك، ومن حياتك لموتك. (عبد الله بن عمر رضي الله عنهما)",
  "إنّ الليل والنهار يعملان فيك، فاعملْ فيهما. (يُنسب إلى عمر بن عبد العزيز)",
  "ينبغي للإنسان أن يعرفَ شرفَ زمانه وقدرَ وقته، فلا يضيّعُ منه لحظةً في غير قُربة. (ابن الجوزي)",
  "ابنَ آدم، إنما أنت أيام، كلما ذهب يومٌ ذهب بعضُك. (الحسن البصري)",
  "أدركتُ أقواماً كان أحدُهم أشحَّ على عمره منه على دراهمه ودنانيره. (الحسن البصري)",
  "ما ندمتُ على شيءٍ ندمي على يومٍ غربتْ شمسُه، نقصَ فيه أجلي ولم يزدْ فيه عملي. (يُنسب إلى عبد الله بن مسعود)",
  "إضاعةُ الوقت أشدُّ من الموت؛ لأن إضاعةَ الوقت تقطعك عن الله والدار الآخرة، والموتُ يقطعك عن الدنيا وأهلها. (ابن القيم)",
  "إني لأمقتُ الرجلَ أن أراه فارغاً، ليس في شيءٍ من عمل الدنيا ولا عمل الآخرة. (عبد الله بن مسعود رضي الله عنه)",
  "لأستسهلنَّ الصعبَ أو أُدركَ المُنى … فما انقادتِ الآمالُ إلا لصابرِ (شاهد نحوي لا يُعرف قائله)",
  "والنفسُ راغبةٌ إذا رغّبتَها … وإذا تُردُّ إلى قليلٍ تقنعُ (أبو ذؤيب الهذلي)",
  "اكلَفوا من العملِ ما تُطيقون، فإنّ اللهَ لا يملُّ حتى تملّوا، وإنّ أحبَّ العملِ إلى اللهِ أدومُه وإن قلّ. (النبي ﷺ)",
  "لا يُستطاعُ العلمُ براحةِ الجسم. (يحيى بن أبي كثير)",
  "نفسُك إن لم تشغلها بالحقّ شغلتك بالباطل. (نقله الإمام الشافعي عمّن صحبهم)"
];
// لا يُرسل إلا لخدمات الإشعارات المعروفة، لأن عنوان الاشتراك يكتبه المستخدم
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]*push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;

function install() {
  const P = PropertiesService.getScriptProperties();
  if (!P.getProperty("VAPID_PRIVATE")) P.setProperty("VAPID_PRIVATE", b64u(bigToBytes(randScalar())));
  const pub = b64u(pubBytes(vapidPriv()));
  const cur = fsGet("config/push");
  if (!cur || cur.publicKey !== pub) fsPatch("config/push", { publicKey: pub });
  uninstall();
  ScriptApp.newTrigger("run").timeBased().everyMinutes(10).create();
  console.log("جاهز. المفتاح العام: " + pub.slice(0, 12) + "…");
  run();
}
function uninstall() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === "run") ScriptApp.deleteTrigger(t); });
}

function run() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const subs = fsQuery("push", "enabled", true);
    let total = 0, failed = 0;
    for (const { id, data } of subs) {
      try { total += remind(id, data, new Date()); } catch (e) { failed++; console.error("تعذّر تذكير مشترك: " + String(e.message).slice(0, 200)); }
    }
    console.log("المشتركون " + subs.length + "، أُرسل " + total + (failed ? "، تعذّر " + failed : ""));
  } finally { lock.releaseLock(); }
}

/* ---------- من يُذكَّر وبماذا ---------- */
function localHM(tz, d) {
  let s;
  try { s = Utilities.formatDate(d, tz, "yyyy-MM-dd HH mm"); } catch (e) { s = Utilities.formatDate(d, "Asia/Riyadh", "yyyy-MM-dd HH mm"); }
  const [date, h, m] = s.split(" ");
  return { date, hour: +h, min: +h * 60 + +m, wd: new Date(date + "T12:00:00Z").getUTCDay() };
}
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const slotOf = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || "")); return m ? +m[1] * 60 + +m[2] : -1; };
// يُرسل في نصف الساعة التالية لوقته، فيغطي تشغيلاً فائتاً
const inWindow = (slot, now) => slot >= 0 && now >= slot && now < slot + 30;

function remind(username, rec, nowDate) {
  if (!rec.subs || !rec.subs.length) return 0;
  const L = localHM(rec.tz || "Asia/Riyadh", nowDate), patch = {}, out = [];
  if (rec.readOn !== false && L.hour === Number(rec.hour === undefined ? 20 : rec.hour) && rec.lastSent !== L.date) {
    patch.lastSent = L.date;
    const due = dueToday(username, L.date);
    if (due.length) out.push(readingPayload(due));
  }
  const T = fsGet("track/" + username);
  if (T) {
    const same = rec.trk && rec.trk.date === L.date, sent = same ? (rec.trk.sent || []).slice() : [], before = same ? sent.length : -1;
    trackerDue(T, L.date, L.min, L.wd, sent).forEach((p) => out.push(p));
    if (sent.length !== before) patch.trk = { date: L.date, sent };
  }
  // يُسجَّل قبل الإرسال، فلا يتكرر التذكير إن انقطع التشغيل
  if (Object.keys(patch).length) fsPatch("push/" + username, patch);
  let n = 0;
  for (const p of out) n += sendAll(username, rec, p);
  return n;
}
function dueToday(username, date) {
  const u = fsGet("users/" + username), out = [];
  for (const code of (u && u.rooms) || []) {
    const room = fsGet("rooms/" + code), mem = room && fsGet("rooms/" + code + "/members/" + username);
    if (!room || !mem) continue;
    const e = (room.schedule || []).find((d) => d.date === date);
    if (e && !(mem.done || []).includes(date)) out.push({ code, name: room.name, from: e.from, to: e.to });
  }
  return out;
}
function readingPayload(due) {
  if (due.length === 1) { const d = due[0]; return { title: "ورد اليوم: " + d.name, body: "من صفحة " + d.from + " إلى " + d.to, url: "#/room/" + d.code, tag: "anees-daily" }; }
  return { title: "أوراد اليوم", body: "لديك ورد في " + (due.length === 2 ? "غرفتين" : due.length <= 10 ? due.length + " غرف" : due.length + " غرفة") + ": " + due.map((d) => d.name).join("، "), url: "#/", tag: "anees-daily" };
}
function trackerDue(T, date, now, wd, sent) {
  const out = [], day = (T.days && T.days[date]) || {}, log = (h, d) => h.log && h.log[d];
  const alive = (h) => !h.archivedAt && h.created <= date;
  const scheduled = (h) => h.freq !== "weekly" && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd);
  const weekLeft = (h) => { const s = addDays(date, -wd); let n = 0; for (let i = 0; i < 7; i++) if (log(h, addDays(s, i))) n++; return n < (h.times || 1); };
  const open = (T.habits || []).filter((h) => alive(h) && !log(h, date) && (scheduled(h) || (h.freq === "weekly" && weekLeft(h))));
  if (!day.rest) {
    const at = (T.habits || []).filter((h) => h.remind && !sent.includes("h:" + h.id) && inWindow(slotOf(h.remind), now) && alive(h));
    const due = at.filter((h) => open.includes(h));
    at.forEach((h) => sent.push("h:" + h.id));
    if (due.length === 1) { const h = due[0]; out.push({ title: (h.icon ? h.icon + " " : "") + "حان وقت: " + h.name, body: h.mini ? "ولو بالحد الأدنى: " + h.mini : "«أحبُّ الأعمال إلى الله أدومُها وإن قلّ» متفق عليه", url: "#/track", tag: "anees-habit-" + h.id }); }
    else if (due.length) out.push({ title: "حان وقت عاداتك", body: due.map((x) => x.name).join("، "), url: "#/track", tag: "anees-habits" });
  }
  for (const r of (T.settings && T.settings.reminders) || []) {
    if (r.on === false || sent.includes("d:" + r.id) || !inWindow(slotOf(r.time), now)) continue;
    sent.push("d:" + r.id);
    if (day.rest && r.kind !== "custom") continue;
    let p = null;
    if (r.kind === "start") p = { title: "ابدأ يومك بنيّة", body: (day.top ? "أولويتك: " + day.top : "اكتب أولوية اليوم التي لا تقبل التأجيل") + (QUOTES.length ? "\n" + QUOTES[Math.floor(Date.parse(date) / 864e5) % QUOTES.length] : ""), tag: "anees-start" };
    else if (r.kind === "left") {
      if (!open.length && (!day.top || day.topDone)) continue;
      const n = open.length;
      p = { title: n ? "بقي لك " + (n === 1 ? "عادة واحدة" : n === 2 ? "عادتان" : n <= 10 ? n + " عادات" : n + " عادة") + " اليوم" : "أولوية اليوم تنتظرك", body: n ? open.map((h) => h.name).join("، ") : day.top, tag: "anees-left" };
    } else if (r.kind === "review") { if (day.rating) continue; p = { title: "كيف كان يومك؟", body: "قيّم يومك واكتب سطراً: ماذا تعلمت، وما الذي تحسّنه غداً؟", tag: "anees-review" }; }
    else if (r.kind === "custom" && r.text) p = { title: "الأنِيس", body: String(r.text).slice(0, 160), tag: "anees-custom-" + r.id };
    if (p) { p.url = "#/track"; out.push(p); }
  }
  return out;
}

/* ---------- الإرسال ---------- */
function sendAll(username, rec, payload) {
  const alive = []; let ok = 0;
  for (const sub of rec.subs) {
    let code = 0;
    try { code = sendPush(sub, JSON.stringify(payload)); } catch (e) { console.error("push: " + String(e.message).slice(0, 160)); }
    if (code >= 200 && code < 300) ok++; else if (code) console.error("push status " + code);
    if (code !== 404 && code !== 410) alive.push(sub); // اشتراك ملغى من الجهاز يُزال
  }
  if (alive.length !== rec.subs.length) { rec.subs = alive; fsPatch("push/" + username, { subs: alive, enabled: alive.length > 0 }); }
  return ok;
}
function sendPush(sub, text) {
  if (!PUSH_HOSTS.test(String(sub.endpoint))) throw new Error("عنوان اشتراك غير معروف");
  const aud = sub.endpoint.split("/").slice(0, 3).join("/"), priv = vapidPriv();
  const head = b64u(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" }))), claims = b64u(utf8(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://anees.athar-games.com" })));
  const jwt = head + "." + claims + "." + b64u(ecdsaSign(utf8(head + "." + claims), priv));
  return UrlFetchApp.fetch(sub.endpoint, {
    method: "post", contentType: "application/octet-stream", payload: signed(encrypt(utf8(text), unb64u(sub.keys.p256dh), unb64u(sub.keys.auth))),
    headers: { TTL: "21600", "Content-Encoding": "aes128gcm", Authorization: "vapid t=" + jwt + ", k=" + b64u(pubBytes(priv)) }, muteHttpExceptions: true, followRedirects: false,
  }).getResponseCode();
}

/* ---------- Firestore ---------- */
function api(method, url, body) {
  const o = { method, headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "x-goog-user-project": PROJECT }, muteHttpExceptions: true };
  if (body) { o.contentType = "application/json"; o.payload = JSON.stringify(body); }
  const r = UrlFetchApp.fetch(url, o), c = r.getResponseCode();
  if (c === 404 && method === "get") return null;
  if (c >= 300) throw new Error("Firestore " + c + ": " + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
}
const path = (p) => p.split("/").map(encodeURIComponent).join("/");
const fsGet = (p) => { const d = api("get", BASE + "/" + path(p)); return d && fromFields(d.fields); };
function fsPatch(p, data) { api("patch", BASE + "/" + path(p) + "?" + Object.keys(data).map((k) => "updateMask.fieldPaths=" + encodeURIComponent(k)).join("&"), { fields: toValue(data).mapValue.fields }); }
function fsQuery(col, field, value) {
  return api("post", BASE + ":runQuery", { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: toValue(value) } } } })
    .filter((x) => x.document).map((x) => ({ id: decodeURIComponent(x.document.name.split("/").pop()), data: fromFields(x.document.fields) }));
}
const fromFields = (f) => { const o = {}; for (const k in f || {}) o[k] = fromValue(f[k]); return o; };
function fromValue(v) {
  if ("integerValue" in v) return Number(v.integerValue);
  if ("nullValue" in v) return null;
  if ("mapValue" in v) return fromFields(v.mapValue.fields);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromValue);
  return Object.values(v)[0];
}
function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  const f = {}; for (const k in v) f[k] = toValue(v[k]);
  return { mapValue: { fields: f } };
}

/* ---------- التشفير: RFC 8291 وRFC 8292 (P-256 وAES-128-GCM) ---------- */
const unsigned = (a) => Array.from(a, (x) => x & 255);
const signed = (a) => a.map((x) => (x > 127 ? x - 256 : x));
const utf8 = (s) => unsigned(Utilities.newBlob(s).getBytes());
const b64u = (a) => Utilities.base64EncodeWebSafe(signed(a)).replace(/=+$/, "");
const unb64u = (s) => { const t = String(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); return unsigned(Utilities.base64DecodeWebSafe(t + "===".slice((t.length + 3) % 4))); };
const sha256 = (a) => unsigned(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed(a)));
const hmac = (key, a) => unsigned(Utilities.computeHmacSha256Signature(signed(a), signed(key)));
const bytesToBig = (a) => BigInt("0x" + (a.map((x) => ("0" + x.toString(16)).slice(-2)).join("") || "0"));
const bigToBytes = (n) => { const h = n.toString(16).padStart(64, "0"); return Array.from({ length: 32 }, (_, i) => parseInt(h.substr(i * 2, 2), 16)); };
// أربعة معرّفات UUID عشوائية (أكثر من 480 بت) تُدمج بالتجزئة
const random32 = () => sha256(utf8([0, 1, 2, 3].map(() => Utilities.getUuid()).join("")));

const Pm = BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff"), Nn = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const Bc = BigInt("0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b");
const G = [BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296"), BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5")];
const B0 = BigInt(0), B1 = BigInt(1), B2 = BigInt(2), B3 = BigInt(3), B4 = BigInt(4), B8 = BigInt(8);
const mod = (a, m) => { const r = a % m; return r < B0 ? r + m : r; };
function inv(a, m) { let [x, y, u, v] = [mod(a, m), m, B1, B0]; while (x > B1) { const q = y / x; [y, x] = [x, y - q * x]; [v, u] = [u, v - q * u]; } return mod(u, m); }
function dbl([X, Y, Z]) {
  if (!Y || !Z) return [B0, B1, B0];
  const d = mod(Z * Z, Pm), g = mod(Y * Y, Pm), b = mod(X * g, Pm), a = mod(B3 * (X - d) * (X + d), Pm), X3 = mod(a * a - B8 * b, Pm);
  return [X3, mod(a * (B4 * b - X3) - B8 * g * g, Pm), mod((Y + Z) * (Y + Z) - g - d, Pm)];
}
function add(p, q) {
  if (!p[2]) return q; if (!q[2]) return p;
  const z1 = mod(p[2] * p[2], Pm), z2 = mod(q[2] * q[2], Pm), u1 = mod(p[0] * z2, Pm), u2 = mod(q[0] * z1, Pm), s1 = mod(p[1] * q[2] * z2, Pm), s2 = mod(q[1] * p[2] * z1, Pm);
  if (u1 === u2) return s1 === s2 ? dbl(p) : [B0, B1, B0];
  const h = mod(u2 - u1, Pm), r = mod(s2 - s1, Pm), h2 = mod(h * h, Pm), h3 = mod(h2 * h, Pm), v = mod(u1 * h2, Pm), x = mod(r * r - h3 - B2 * v, Pm);
  return [x, mod(r * (v - x) - s1 * h3, Pm), mod(h * p[2] * q[2], Pm)];
}
function mul(k, pt) {
  let r = [B0, B1, B0]; const p = [pt[0], pt[1], B1], bits = k.toString(2);
  for (const c of bits) { r = dbl(r); if (c === "1") r = add(r, p); }
  const z = inv(r[2], Pm), z2 = mod(z * z, Pm);
  return [mod(r[0] * z2, Pm), mod(r[1] * z2 * z, Pm)];
}
const pubBytes = (d) => { const [x, y] = mul(d, G); return [4].concat(bigToBytes(x), bigToBytes(y)); };
function parsePub(a) {
  if (a.length !== 65 || a[0] !== 4) throw new Error("مفتاح اشتراك غير صالح");
  const x = bytesToBig(a.slice(1, 33)), y = bytesToBig(a.slice(33));
  if (x >= Pm || y >= Pm || mod(y * y - (x * x * x - B3 * x + Bc), Pm) !== B0) throw new Error("مفتاح اشتراك غير صالح");
  return [x, y];
}
function randScalar() { for (;;) { const k = bytesToBig(random32()); if (k > B0 && k < Nn) return k; } }
const vapidPriv = () => { const s = PropertiesService.getScriptProperties().getProperty("VAPID_PRIVATE"); if (!s) throw new Error("شغّل install أولاً"); return bytesToBig(unb64u(s)); };
function ecdsaSign(msg, d) {
  const e = bytesToBig(sha256(msg));
  for (;;) {
    const k = randScalar(), r = mod(mul(k, G)[0], Nn), s = mod(inv(k, Nn) * (e + r * d), Nn);
    if (r && s) return bigToBytes(r).concat(bigToBytes(s));
  }
}
function encrypt(plain, uaPub, auth) {
  const e = randScalar(), asPub = pubBytes(e), secret = bigToBytes(mul(e, parsePub(uaPub))[0]), salt = random32().slice(0, 16);
  const ikm = hmac(hmac(auth, secret), utf8("WebPush: info").concat([0], uaPub, asPub, [1])), prk = hmac(salt, ikm);
  const cek = hmac(prk, utf8("Content-Encoding: aes128gcm").concat([0, 1])).slice(0, 16), iv = hmac(prk, utf8("Content-Encoding: nonce").concat([0, 1])).slice(0, 12);
  return salt.concat([0, 0, 16, 0], [65], asPub, gcm(cek, iv, plain.concat([2])));
}
const SBOX = (() => { // يُحسب بدل كتابة جدول
  const s = new Array(256); let p = 1, q = 1;
  do { p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const r = (n) => ((q << n) | (q >> (8 - n))) & 255; s[p] = q ^ r(1) ^ r(2) ^ r(3) ^ r(4) ^ 0x63; } while (p !== 1);
  s[0] = 0x63; return s;
})();
function expand(key) {
  const w = key.slice(); let rc = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [SBOX[t[1]] ^ rc, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; rc = (rc << 1) ^ (rc & 128 ? 0x11b : 0); }
    for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}
function aes(w, block) {
  const x2 = (b) => ((b << 1) ^ (b & 128 ? 0x1b : 0)) & 255; let s = block.map((b, i) => b ^ w[i]);
  for (let r = 1; r <= 10; r++) {
    const t = s.map((_, i) => SBOX[s[(i + 4 * (i % 4)) % 16]]);
    if (r < 10) for (let c = 0; c < 16; c += 4) { const [a, b, d, e] = t.slice(c, c + 4), m = a ^ b ^ d ^ e; t[c] = a ^ m ^ x2(a ^ b); t[c + 1] = b ^ m ^ x2(b ^ d); t[c + 2] = d ^ m ^ x2(d ^ e); t[c + 3] = e ^ m ^ x2(e ^ a); }
    s = t.map((b, i) => b ^ w[r * 16 + i]);
  }
  return s;
}
function gcm(key, iv, plain) {
  const w = expand(key), R = BigInt("0xe1000000000000000000000000000000"), big = (a) => bytesToBig(a), H = big(aes(w, new Array(16).fill(0)));
  const ctr = (n) => iv.concat([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const gm = (x) => { let z = B0, v = H; for (let i = 127; i >= 0; i--) { if ((x >> BigInt(i)) & B1) z ^= v; v = v & B1 ? (v >> B1) ^ R : v >> B1; } return z; };
  const c = [];
  for (let i = 0; i < plain.length; i += 16) { const k = aes(w, ctr(2 + i / 16)); plain.slice(i, i + 16).forEach((b, j) => c.push(b ^ k[j])); }
  let y = B0;
  for (let i = 0; i < c.length; i += 16) { const b = c.slice(i, i + 16); while (b.length < 16) b.push(0); y = gm(y ^ big(b)); }
  y = gm(y ^ BigInt(c.length * 8));
  const tag = bigToBytes(y).slice(16), k0 = aes(w, ctr(1));
  return c.concat(tag.map((b, i) => b ^ k0[i]));
}
