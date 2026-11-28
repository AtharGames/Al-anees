// الربط مع المكتبة الشاملة: البحث عبر خدمتها الرسمية (Shamela MCP، للقراءة فقط)
// وبيانات الكتاب من صفحته العامة، مع حفظ النتائج لتقليل الطلبات وربط كل ورد بصفحته في الشاملة
import { db } from "./core.mts";

const MCP_URL = "https://mcp.shamela.ws/";
const ua = { "user-agent": "Al-Anees reading tracker (+https://al-anees-app.netlify.app)" };

export const toW = (s: string) =>
  String(s ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

async function mcp(name: string, args: any) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...ua },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`shamela ${res.status}`);
  let raw = await res.text();
  if (/^(event|data):/m.test(raw)) {
    const lines = raw.split(/\r?\n/).filter((l) => l.startsWith("data:"));
    raw = lines[lines.length - 1].slice(5).trim();
  }
  const j = JSON.parse(raw);
  if (j.error) throw new Error(j.error.message || "shamela error");
  const r = j.result || {};
  if (r.isError) throw new Error("shamela tool error");
  if (r.structuredContent) return r.structuredContent;
  const txt = (r.content || []).find((c: any) => c.type === "text")?.text;
  return txt ? JSON.parse(txt) : r;
}

/** "(ص ١٧١)" أو "(٢/ ٦٦٣)" من رابط الاستشهاد */
export function parseCitation(md: string): { vol: number | null; page: number } | null {
  const m = /\(([^()]*)\)\]\(https?:/.exec(md || "");
  if (!m) return null;
  const inner = toW(m[1]);
  const vp = /(\d+)\s*\/\s*(\d+)/.exec(inner);
  if (vp) return { vol: +vp[1], page: +vp[2] };
  const p = /(\d+)/.exec(inner);
  return p ? { vol: null, page: +p[1] } : null;
}

const norm = (s: string) =>
  String(s || "")
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();

export async function searchBooks(q: string) {
  const key = `shamela/search/${Buffer.from(norm(q)).toString("hex").slice(0, 400)}`;
  const cached: any = await db().get(key, { type: "json" });
  if (cached && cached.at > Date.now() - 3 * 864e5) return cached.books;
  const out = await mcp("shamela_find", { keywords: [q], book_queries: [q], difficulty: "easy" });
  const seen = new Set<number>();
  const books: any[] = [];
  const nq = norm(q);
  const all = (out.layers || []).flatMap((l: any) => l.results || []);
  const ranked = [...all.filter((r: any) => r.named), ...all.filter((r: any) => !r.named && norm(r.title).includes(nq))];
  for (const r of ranked) {
    if (!r.book_id || seen.has(r.book_id)) continue;
    seen.add(r.book_id);
    books.push({ id: r.book_id, title: String(r.title || "").slice(0, 200), author: String(r.author || "").slice(0, 160), url: `https://shamela.ws/book/${r.book_id}` });
    if (books.length >= 12) break;
  }
  await db().setJSON(key, { at: Date.now(), books });
  return books;
}

function strip(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}
const field = (txt: string, label: string, stops: string[]) => {
  const i = txt.indexOf(label);
  if (i < 0) return "";
  let rest = txt.slice(i + label.length);
  let end = rest.length;
  for (const s of stops) {
    const k = rest.indexOf(s);
    if (k >= 0 && k < end) end = k;
  }
  return rest.slice(0, end).trim();
};

/** بيانات الكتاب وفهرسه وجدول تحويل رقم صفحة الشاملة إلى رقم الطبعة */
export async function bookDetails(id: number, hint: { title?: string; author?: string } = {}) {
  const key = `shamela/book/${id}`;
  const cached: any = await db().get(key, { type: "json" });
  if (cached && cached.v === 9 && cached.toc?.length && (!cached.approxToc || Date.now() - cached.fetchedAt < 3600e3)) return cached;

  // ١) منصة تراث (نفس أرقام كتب الشاملة) — فهرس كامل وجدول صفحات دقيق
  const viaTurath = await bookDetailsViaTurath(id).catch((e) => {
    console.error("turath error", (e as Error).message);
    return null;
  });
  if (viaTurath) return viaTurath;

  // ٢) صفحة الكتاب في الشاملة، مع إعادة المحاولة
  let html = "";
  for (let attempt = 0; attempt < 3 && !html; attempt++) {
    try {
      if (attempt) await new Promise((r) => setTimeout(r, 700 * attempt));
      const res = await fetch(`https://shamela.ws/book/${id}`, { headers: ua, signal: AbortSignal.timeout(10000) });
      if (res.ok) html = await res.text();
      else console.error("book page status", res.status);
    } catch (e) {
      console.error("book page error", (e as Error).message);
    }
  }
  if (!html.includes("فهرس الموضوعات") && !html.includes("الكتاب:")) return await bookDetailsViaMcp(id, hint);
  const txt = strip(html);
  const STOPS = ["المؤلف:", "المحقق:", "الناشر:", "الطبعة:", "عام النشر:", "عدد الصفحات:", "عدد الأجزاء:", "[", "صفحة المؤلف", "فهرس الموضوعات", "أعده للشاملة", "تاريخ النشر"];
  const title = field(txt, "الكتاب:", STOPS) || (/<title>\s*كتاب\s*([^<]*?)\s*-\s*المكتبة الشاملة/.exec(html)?.[1] ?? "");
  const author = field(txt, "المؤلف:", [...STOPS, "تعليق", "تحقيق", "حققه", "شرح:", "("]).replace(/\(ت.*?\)/g, "").trim().slice(0, 90);
  const publisher = field(txt, "الناشر:", STOPS);
  const pagesCount = +toW(field(txt, "عدد الصفحات:", STOPS)).replace(/\D/g, "") || 0;
  const volumes = +toW(field(txt, "عدد الأجزاء:", STOPS)).replace(/\D/g, "") || 1;
  const printedMatch = txt.includes("موافق للمطبوع");

  // الفهرس: المستوى الظاهر في صفحة الكتاب
  const tocStart = html.indexOf("فهرس الموضوعات");
  const tocHtml = tocStart >= 0 ? html.slice(tocStart, tocStart + 200000) : "";
  const re = new RegExp(`<a href="https?://shamela\\.ws/book/${id}/(\\d+)"[^>]*>([\\s\\S]*?)</a>`, "g");
  const tocIds: { title: string; pid: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(tocHtml)) && tocIds.length < 400) {
    const t = strip(m[2]).trim();
    if (t) tocIds.push({ title: t.slice(0, 160), pid: +m[1] });
  }

  // عيّنات لتحويل أرقام صفحات الشاملة إلى أرقام المطبوع
  const pids = [...new Set([1, ...tocIds.map((x) => x.pid)])].sort((a, b) => a - b);
  const spread = (arr: number[], n: number) =>
    arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]);
  const batches: number[][] = [spread(pids, 8)];
  if (pagesCount > 20) {
    const last = Math.max(2, Math.floor(pagesCount * 0.97));
    batches.push([...new Set(Array.from({ length: 8 }, (_, i) => Math.max(1, Math.round(((i + 1) * last) / 8))))]);
  }
  const samples: [number, number][] = [];
  let multiVolume = volumes > 1;
  for (const batch of batches) {
    try {
      const r = await mcp("shamela_open_many", { pages: batch.map((p) => ({ book_id: id, page_id: p, max_chars: 500 })), context: 0 });
      for (const s of r.sources || []) {
        const c = parseCitation(s.citation?.markdown);
        if (!c) continue;
        if (c.vol) multiVolume = true;
        samples.push([s.page_id, c.page]);
      }
    } catch (e) {
      console.error("sample error", (e as Error).message);
    }
  }
  const uniq = [...new Map(samples.map((s) => [s[0], s])).values()].sort((a, b) => a[0] - b[0]);
  const usePrinted = !multiVolume && uniq.length > 0;
  const map = usePrinted ? monotonic(uniq) : [];
  const toPrinted = (pid: number) => idToPrinted(map, pid);
  const lastPid = Math.max(pagesCount, ...pids, ...uniq.map((u) => u[0]));
  const toc = tocIds.map((t) => ({ title: t.title, page: usePrinted ? toPrinted(t.pid) : t.pid, level: 1, pid: t.pid }));
  const endPage = usePrinted ? Math.max(pagesCount || 0, toPrinted(lastPid)) : lastPid;
  const startPage = usePrinted ? Math.max(1, toPrinted(1)) : 1;

  const book = {
    v: 9,
    id,
    url: `https://shamela.ws/book/${id}`,
    title: title.slice(0, 200),
    author: author.slice(0, 160),
    publisher: publisher.slice(0, 200),
    pages: pagesCount || endPage,
    startPage,
    endPage,
    printedMatch,
    multiVolume,
    pageMode: usePrinted ? "printed" : "shamela",
    map,
    toc,
    fetchedAt: Date.now(),
  };
  await db().setJSON(key, book);
  return book;
}

function interp(map: [number, number][], x: number, fi: 0 | 1) {
  const ti = fi === 0 ? 1 : 0;
  if (!map.length) return x;
  if (x <= map[0][fi]) return Math.round(x + (map[0][ti] - map[0][fi]));
  for (let i = 0; i < map.length - 1; i++) {
    const a = map[i],
      b = map[i + 1];
    if (x >= a[fi] && x <= b[fi]) return b[fi] === a[fi] ? a[ti] : Math.round(a[ti] + ((x - a[fi]) * (b[ti] - a[ti])) / (b[fi] - a[fi]));
  }
  const l = map[map.length - 1];
  return Math.round(x + (l[ti] - l[fi]));
}
/** يبقي العينات متزايدة في الرقمين معاً */
export function monotonic(map: [number, number][]) {
  const out: [number, number][] = [];
  for (const m of [...map].sort((a, b) => a[0] - b[0])) if (!out.length || m[1] > out[out.length - 1][1]) out.push(m);
  return out;
}
export function idToPrinted(map: [number, number][], pid: number) {
  return Math.max(1, interp(map, pid, 0));
}
export function printedToId(map: [number, number][], p: number) {
  return Math.max(1, interp(map, p, 1));
}

/** عناوين الموضوعات عند صفحات معيّنة (لوصف ورد كل يوم) */
export async function sectionTitles(id: number, pageIds: number[]) {
  const key = `shamela/sections/${id}`;
  const store: any = ((await db().get(key, { type: "json" })) as any) || { ranges: [] };
  const ranges: { s: number; e: number; t: string }[] = store.ranges;
  const find = (p: number) => ranges.find((r) => p >= r.s && p <= r.e)?.t;
  const missing = [...new Set(pageIds)].filter((p) => !find(p)).slice(0, 64);
  for (let i = 0; i < missing.length; i += 8) {
    const batch = missing.slice(i, i + 8).filter((p) => !find(p));
    if (!batch.length) continue;
    try {
      const r = await mcp("shamela_open_many", { pages: batch.map((p) => ({ book_id: id, page_id: p, scope: "section", max_chars: 500 })), context: 0 });
      for (const s of r.sources || []) {
        const sec = s.section;
        if (sec?.title && sec.start_page_id && sec.end_page_id && !ranges.some((x) => x.s === sec.start_page_id && x.e === sec.end_page_id))
          ranges.push({ s: sec.start_page_id, e: sec.end_page_id, t: String(sec.title).replace(/[:：]\s*$/, "").slice(0, 160) });
      }
    } catch (e) {
      console.error("sections error", (e as Error).message);
    }
  }
  store.ranges = ranges.slice(-3000);
  await db().setJSON(key, store);
  const out: Record<number, string> = {};
  for (const p of pageIds) {
    const t = find(p);
    if (t) out[p] = t;
  }
  return out;
}

/** بديل يعتمد على خدمة الشاملة الرسمية وحدها إن تعذّر فتح صفحة الكتاب */
async function bookDetailsViaMcp(id: number, hint: { title?: string; author?: string }) {
  const samples: [number, number][] = [];
  let multiVolume = false;
  let citedTitle = "";
  const probe = async (ids: number[]) => {
    const r = await mcp("shamela_open_many", { pages: ids.map((p) => ({ book_id: id, page_id: p, max_chars: 500 })), context: 0 });
    const ok = new Set<number>();
    for (const s of r.sources || []) {
      ok.add(s.page_id);
      const md = s.citation?.markdown || "";
      const ct = (/^\[([^\]]*?)\s*\(/.exec(md)?.[1] || "").trim();
      if (ct && !citedTitle) citedTitle = ct;
      const c = parseCitation(md);
      if (c) {
        if (c.vol) multiVolume = true;
        samples.push([s.page_id, c.page]);
      }
    }
    return ok;
  };
  // آخر صفحة: بحث أُسّي ثم تضييق
  let lo = 1,
    hi = 0;
  let ok = await probe([1, 64, 128, 256, 512, 1024, 2048, 4096]);
  for (const p of [1, 64, 128, 256, 512, 1024, 2048, 4096]) {
    if (ok.has(p)) lo = Math.max(lo, p);
    else if (!hi || p < hi) hi = p;
  }
  if (!hi) hi = 16384;
  for (let round = 0; round < 3 && hi - lo > 1; round++) {
    const step = (hi - lo) / 9;
    const pts = [...new Set(Array.from({ length: 8 }, (_, i) => Math.round(lo + step * (i + 1))))].filter((p) => p > lo && p < hi);
    if (!pts.length) break;
    ok = await probe(pts);
    for (const p of pts) {
      if (ok.has(p)) lo = Math.max(lo, p);
      else if (p < hi) hi = p;
    }
  }
  const lastPid = lo;
  // فهرس تقريبي من عناوين الموضوعات على امتداد الكتاب
  const ranges = new Map<number, string>();
  const pts = [...new Set(Array.from({ length: 32 }, (_, i) => Math.max(1, Math.round(1 + (i * (lastPid - 1)) / 31))))];
  for (let i = 0; i < pts.length; i += 8) {
    try {
      const r = await mcp("shamela_open_many", { pages: pts.slice(i, i + 8).map((p) => ({ book_id: id, page_id: p, scope: "section", max_chars: 500 })), context: 0 });
      for (const s of r.sources || []) {
        const sec = s.section;
        if (sec?.title && sec.start_page_id && !ranges.has(sec.start_page_id)) ranges.set(sec.start_page_id, String(sec.title).replace(/[:：]\s*$/, "").slice(0, 160));
        const c = parseCitation(s.citation?.markdown || "");
        if (c && !c.vol) samples.push([s.page_id, c.page]);
      }
    } catch (e) {
      console.error("mcp toc error", (e as Error).message);
    }
  }
  const uniq = [...new Map(samples.map((s) => [s[0], s])).values()].sort((a, b) => a[0] - b[0]);
  const usePrinted = !multiVolume && uniq.length > 0;
  const map = usePrinted ? monotonic(uniq) : [];
  const conv = (pid: number) => (usePrinted ? idToPrinted(map, pid) : pid);
  const toc = [...ranges.entries()].sort((a, b) => a[0] - b[0]).map(([pid, t]) => ({ title: t, page: conv(pid), level: 1, pid }));
  const endPage = conv(lastPid);
  const title = citedTitle || hint.title || "";
  const book = {
    v: 9, id, url: `https://shamela.ws/book/${id}`, title: title.slice(0, 200), author: String(hint.author || "").slice(0, 160), publisher: "",
    pages: endPage - Math.max(1, conv(1)) + 1, startPage: Math.max(1, conv(1)), endPage, printedMatch: false, multiVolume,
    pageMode: usePrinted ? "printed" : "shamela", map, toc, approxToc: true, fetchedAt: Date.now(),
  };
  await db().setJSON(`shamela/book/${id}`, book);
  return book;
}

/** يختصر جدول الصفحات مع بقاء الخطأ في التحويل ضمن صفحة واحدة */
export function simplifyMap(points: [number, number][], maxPoints = 240) {
  for (const tol of [1, 2, 3, 5, 8]) {
    const out: [number, number][] = [];
    let i = 0;
    while (i < points.length) {
      out.push(points[i]);
      let j = i + 1;
      while (j < points.length) {
        const a = points[i],
          b = points[j];
        let ok = true;
        for (let k = i + 1; k < j; k++) {
          const p = points[k];
          const pred = b[0] === a[0] ? a[1] : a[1] + ((p[0] - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
          if (Math.abs(pred - p[1]) > tol) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
        j++;
      }
      i = j - 1 > i ? j - 1 : i + 1;
      if (i === points.length - 1) {
        out.push(points[i]);
        break;
      }
    }
    const uniq = [...new Map(out.map((x) => [x[0], x])).values()];
    if (uniq.length <= maxPoints) return uniq;
  }
  return points.filter((_, i) => i % Math.ceil(points.length / maxPoints) === 0);
}

async function bookDetailsViaTurath(id: number) {
  let data: any = null;
  for (let attempt = 0; attempt < 3 && !data; attempt++) {
    try {
      if (attempt) await new Promise((r) => setTimeout(r, 600 * attempt));
      const res = await fetch(`https://api.turath.io/book?id=${id}&include=indexes&ver=3`, { headers: { accept: "application/json", ...ua }, signal: AbortSignal.timeout(15000) });
      if (res.ok) data = await res.json();
      else console.error("turath status", res.status);
    } catch (e) {
      console.error("turath fetch", (e as Error).message);
    }
  }
  const ix = data?.indexes;
  if (!data?.meta || !ix || !Array.isArray(ix.page_map) || !ix.page_map.length) return null;
  const info = String(data.meta.info || "");
  const line = (label: string) => (info.split("\n").find((l) => l.trim().startsWith(label)) || "").split(label)[1]?.trim() || "";
  const author = line("المؤلف:").replace(/\[.*?\]|\(ت.*?\)/g, "").trim().slice(0, 90);
  const publisher = line("الناشر:").slice(0, 200);
  const volumes = Array.isArray(ix.volumes) ? ix.volumes : [];
  const pm: (string | null)[] = ix.page_map;
  const printed: (number | null)[] = pm.map((v) => {
    const m = /^\s*([^,]*),\s*(\d+)/.exec(String(v ?? ""));
    return m ? +m[2] : null;
  });
  const multiVolume = volumes.length > 1 || new Set(pm.filter(Boolean).map((v) => String(v).split(",")[0])).size > 1;
  const pts: [number, number][] = [];
  let last = 0;
  printed.forEach((p, i) => {
    if (p && p > last) {
      pts.push([i + 1, p]);
      last = p;
    }
  });
  const usePrinted = !multiVolume && data.meta.printed !== "0" && pts.length > 1;
  const map = usePrinted ? simplifyMap(pts) : [];
  const printedAt = (pid: number) => {
    for (let k = Math.min(pid, printed.length) - 1; k >= 0; k--) if (printed[k]) return printed[k] as number;
    return pts[0]?.[1] ?? 1;
  };
  const headings = Array.isArray(ix.headings) ? ix.headings : [];
  const toc = headings
    .filter((h: any) => h && h.title && h.page > 0)
    .slice(0, 1000)
    .map((h: any) => ({ title: String(h.title).trim().slice(0, 160), page: usePrinted ? printedAt(h.page) : h.page, level: h.level > 1 ? 2 : 1, pid: h.page }));
  const startPage = usePrinted ? pts[0][1] : 1;
  const endPage = usePrinted ? pts[pts.length - 1][1] : pm.length;
  const book = {
    v: 9, id, url: `https://shamela.ws/book/${id}`, title: String(data.meta.name || "").slice(0, 200),
    author, publisher, pages: endPage - startPage + 1, startPage, endPage, printedMatch: data.meta.printed === "1", multiVolume,
    pageMode: usePrinted ? "printed" : "shamela", map, toc, source: "turath", fetchedAt: Date.now(),
    catId: +data.meta.cat_id || null, authorId: +data.meta.author_id || null,
  };
  await db().setJSON(`shamela/book/${id}`, book);
  return book;
}

/* ---------- القارئ المدمج: نص صفحة واحدة ----------
   المصدر الأول تراث (نص الصفحة برقم صفحة الشاملة)، والاحتياطي خدمة الشاملة الرسمية.
   النص لا يتغير، فيُحفظ في المخزن بلا انتهاء */
export async function readPage(bookId: number, pid: number) {
  const key = `shamela/page/${bookId}/${pid}`;
  const cached: any = await db().get(key, { type: "json" }).catch(() => null);
  if (cached?.v === 1) return cached;
  let out: any = null;
  for (let attempt = 0; attempt < 3 && !out; attempt++) {
    try {
      if (attempt) await new Promise((r) => setTimeout(r, 500 * attempt));
      const res = await fetch(`https://api.turath.io/page?book_id=${bookId}&pg=${pid}&ver=3`, { headers: { accept: "application/json", ...ua }, signal: AbortSignal.timeout(12000) });
      if (!res.ok) continue;
      const d: any = await res.json();
      if (!d || typeof d.text !== "string") {
        out = { v: 1, pid, end: true, text: "" };
        break;
      }
      const meta = typeof d.meta === "string" ? JSON.parse(d.meta) : d.meta || {};
      out = { v: 1, pid, page: +meta.page || null, vol: meta.vol ?? null, headings: (meta.headings || []).map((h: any) => String(h?.title ?? h ?? "")).filter(Boolean).slice(0, 6), text: d.text, src: "turath" };
    } catch (e) {
      console.error("turath page", (e as Error).message);
    }
  }
  if (!out) {
    // احتياطي: خدمة الشاملة الرسمية
    const r: any = await mcp("shamela_open", { book_id: bookId, page_id: pid, max_chars: 16000 });
    const text = String(r?.text ?? r?.page?.text ?? "");
    const cit = parseCitation(String(r?.citation?.markdown ?? ""));
    out = { v: 1, pid, page: cit?.page ?? null, vol: cit?.vol ?? null, headings: [], text, src: "shamela" };
  }
  if (out.text || out.end) await db().setJSON(key, out).catch(() => {});
  return out;
}
