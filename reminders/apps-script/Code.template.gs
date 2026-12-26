/**
 * تذكيرات الأنِيس على Google Apps Script
 * تعمل كل عشر دقائق بحساب مالك مشروع Firebase، فلا تحتاج ملف مفتاح ولا سرًا في GitHub.
 * لا يقرأ وثائق القارئ إلا حين يحين موعد له. المواعيد محفوظة في ذاكرة السكربت المؤقتة، وتُحدَّث حين يغيّرها القارئ.
 * مفتاح الإشعارات (VAPID) يولّده السكربت بنفسه ويحفظه في خصائصه، ولا ينشر إلا الجزء العام منه.
 *   install()   مرة واحدة: يولّد المفتاح وينشر العام ويشغّل المؤقّت
 *   run()       ما يشغّله المؤقّت
 *   uninstall() يوقف المؤقّت
 */
const PROJECT = "al-anees-854a6";
const BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
// تضع build.mjs هنا النصوص والقواعد من public/ حتى يتفق المرسل والموقع
const QUOTES = /*QUOTES*/[];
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
    const begin = Date.now(), S = agenda(), ids = Object.keys(S.subs), zones = {};
    let total = 0, failed = 0, due = 0, left = 0;
    try {
      for (const id of ids) {
        try {
          const A = S.subs[id], L = zones[A.tz] || (zones[A.tz] = localHM(A.tz, new Date(begin)));
          L.ms = begin;
          if (!alarmDue(A, L, A.trk && A.trk.date === L.date ? A.trk.sent : [])) continue;
          // حد التشغيل ست دقائق: من لم يصله الدور يُرسل له في التشغيل التالي، فالنافذة نصف ساعة
          if (Date.now() - begin > RUN_MS) { left++; continue; }
          due++;
          const [rec, T] = fsBatch(["push/" + id, "track/" + id]);
          if (!setEntry(S, id, rec, T)) continue;
          total += remind(id, rec, T, new Date());
          setEntry(S, id, rec, T);
        } catch (e) { failed++; console.error("تعذّر تذكير مشترك: " + String(e.message).slice(0, 200)); }
      }
    } finally { saveAgenda(S); }
    console.log("المشتركون " + ids.length + "، حان موعد " + due + "، أُرسل " + total + (left ? "، يُكمل لاحقاً " + left : "") + (failed ? "، تعذّر " + failed : ""));
  } finally { lock.releaseLock(); }
}

/* ---------- مواعيد المشتركين ---------- */
// محفوظة في ذاكرة السكربت المؤقتة (CacheService). إن ضاعت أو مضى FULL_MS تُبنى من جديد من قاعدة البيانات، فلا يضيع تذكير بضياعها
const RUN_MS = 4.5 * 60e3, FULL_MS = 6 * 3600e3, OVERLAP_MS = 2 * 60e3, PART = 90000; // حد القيمة الواحدة 100 كيلوبايت
function agenda() {
  const now = Date.now(); let S = loadAgenda();
  if (!S || now - S.full >= FULL_MS) {
    S = { full: now, at: now, subs: {} };
    const subs = fsQuery("push", "enabled", true).filter((x) => x.data.subs && x.data.subs.length);
    for (let i = 0; i < subs.length; i += 100) {
      const part = subs.slice(i, i + 100), T = fsBatch(part.map((x) => "track/" + x.id), ALARM_FIELDS);
      part.forEach((x, j) => setEntry(S, x.id, x.data, T[j]));
    }
    return S;
  }
  // ما تغيّر منذ آخر تشغيل فقط. sAt يكتبه الموقع بتوقيت الخادم حين يغيّر القارئ موعداً أو جهازاً
  const since = new Date(S.at - OVERLAP_MS), push = {}, track = {};
  fsSince("push", since).forEach((x) => { push[x.id] = x.data; });
  fsSince("track", since, ALARM_FIELDS).forEach((x) => { if (S.subs[x.id] || push[x.id]) track[x.id] = x.data; });
  for (const id of Object.keys(Object.assign({}, push, track))) {
    const rec = push[id] || fsGet("push/" + id), T = track[id] || fsBatch(["track/" + id], ALARM_FIELDS)[0];
    setEntry(S, id, rec, T);
  }
  S.at = now;
  return S;
}
const ALARM_FIELDS = ["settings", "habits"];
// يحفظ مواعيد المشترك أو يحذفه إن أوقف الإشعارات. ووثيقة تالفة عند قارئ واحد لا توقف تذكيرات غيره
function setEntry(S, id, rec, T) {
  delete S.subs[id];
  if (!rec || !rec.enabled || !rec.subs || !rec.subs.length) return false;
  try {
    const N = notifyPrefs(T && T.settings && T.settings.notify, rec), t = rec.trk;
    S.subs[id] = { tz: rec.tz || "Asia/Riyadh", pause: N.pause, days: N.days, list: alarmsOf(T, N), trk: t ? { date: t.date, sent: Array.isArray(t.sent) ? t.sent : [] } : null };
    return true;
  } catch (e) { console.error("وثيقة لا تُقرأ: " + String(e.message).slice(0, 160)); return false; }
}
function loadAgenda() {
  try {
    const C = CacheService.getScriptCache(), n = Number(C.get("ag.n"));
    if (!n) return null;
    let s = "";
    for (let i = 0; i < n; i++) { const p = C.get("ag." + i); if (!p) return null; s += p; }
    const S = JSON.parse(s);
    return S && S.subs ? S : null;
  } catch (e) { return null; }
}
function saveAgenda(S) {
  try {
    const C = CacheService.getScriptCache(), s = JSON.stringify(S).replace(/[\u0080-\uffff]/g, (c) => "\\u" + ("000" + c.charCodeAt(0).toString(16)).slice(-4)), n = Math.ceil(s.length / PART);
    C.remove("ag.n"); // لا يُقرأ نصف قديم ونصف جديد إن انقطع الحفظ
    for (let i = 0; i < n; i++) C.put("ag." + i, s.slice(i * PART, (i + 1) * PART), 21600);
    C.put("ag.n", String(n), 21600);
  } catch (e) { console.error("تعذّر حفظ المواعيد: " + String(e.message).slice(0, 160)); }
}

/* ---------- من يُذكَّر وبماذا ---------- */
function localHM(tz, d) {
  let s;
  try { s = Utilities.formatDate(d, tz, "yyyy-MM-dd HH mm"); } catch (e) { s = Utilities.formatDate(d, "Asia/Riyadh", "yyyy-MM-dd HH mm"); }
  const [date, h, m] = s.split(" ");
  return { date, hour: +h, min: +h * 60 + +m, wd: new Date(date + "T12:00:00Z").getUTCDay() };
}
function remind(username, rec, T, nowDate) {
  const L = localHM(rec.tz || "Asia/Riyadh", nowDate); L.ms = nowDate.getTime();
  const N = notifyPrefs(T && T.settings && T.settings.notify, rec);
  if (notifyOff(N, L)) return 0;
  const same = rec.trk && rec.trk.date === L.date, sent = same ? (rec.trk.sent || []).slice() : [], before = sent.length;
  let out = [];
  if (needRooms(N, L, sent)) {
    const rooms = myRooms(username, rec.tz);
    out = readDue(N, rooms, L, sent, QUOTES).concat(weekDue(T, N, rooms, L, sent));
  }
  if (T) out = out.concat(trackDue(T, N, L, sent, QUOTES));
  // يُسجَّل قبل الإرسال، فلا يتكرر التذكير إن انقطع التشغيل
  if (sent.length !== before) { rec.trk = { date: L.date, sent }; fsPatch("push/" + username, { trk: rec.trk }); }
  let n = 0;
  for (const p of out) n += sendAll(username, rec, finishPayload(N, p));
  return n;
}
function myRooms(username, tz) {
  const u = fsGet("users/" + username), out = [];
  for (const code of (u && u.rooms) || []) {
    const room = fsGet("rooms/" + code), mem = room && fsGet("rooms/" + code + "/members/" + username);
    if (room && mem) out.push({ code, name: room.name, schedule: room.schedule || [], done: mem.done || [], since: mem.joinedAt ? localHM(tz || "Asia/Riyadh", new Date(mem.joinedAt)).date : "" });
  }
  return out;
}

/* ---------- قواعد التذكير: من public/notify-rules.js ---------- */
/*RULES*/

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
  return docsOf(api("post", BASE + ":runQuery", { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: toValue(value) } } } }));
}
// ما كُتب بعد لحظة معيّنة بتوقيت الخادم
function fsSince(col, date, fields) {
  const q = { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: "sAt" }, op: "GREATER_THAN", value: { timestampValue: date.toISOString() } } } };
  if (fields) q.select = { fields: fields.map((f) => ({ fieldPath: f })) };
  return docsOf(api("post", BASE + ":runQuery", { structuredQuery: q }));
}
const docsOf = (rows) => rows.filter((x) => x.document).map((x) => ({ id: decodeURIComponent(x.document.name.split("/").pop()), data: fromFields(x.document.fields) }));
// عدة وثائق في طلب واحد، بترتيب الطلب، وnull لما لا وجود له
function fsBatch(paths, fields) {
  if (!paths.length) return [];
  const name = (p) => BASE.split("/v1/")[1] + "/" + p, got = {}, body = { documents: paths.map(name) };
  if (fields) body.mask = { fieldPaths: fields };
  api("post", BASE + ":batchGet", body).forEach((x) => { if (x.found) got[x.found.name] = fromFields(x.found.fields); });
  return paths.map((p) => got[name(p)] || null);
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
