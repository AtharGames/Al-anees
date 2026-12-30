// صور العادات وأيقونات الواجهة. لا رموز تعبيرية في الموقع: الصور من Unsplash (رخصتها تتيح الاستعمال والتعديل بلا نسبة)،
// والأيقونات الخطية من Lucide (رخصة ISC)، والأوسمة مرسومة هنا.
const V = 3; // زده إن تغيّرت أيقونة في مجلد pics

/* ---------- أيقونات خطية ---------- */
const PATHS = {
  "shield-check": `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>`,
  "book-open": `<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>`,
  "library": `<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>`,
  "landmark": `<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>`,
  "pencil": `<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>`,
  "pen-line": `<path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>`,
  "feather": `<path d="M14.086 18.412A2 2 0 0 1 12.67 19H5v-7.672a2 2 0 0 1 .586-1.414L11.75 3.75a6 6 0 1 1 8.49 8.49z"/><path d="M16 8 2 22"/><path d="M17.488 15H9"/>`,
  "trophy": `<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>`,
  "timer": `<path d="M10 2h4"/><path d="m12 14 3-3"/><circle cx="12" cy="14" r="8"/>`,
  "sprout": `<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/>`,
  "flame": `<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>`,
  "zap": `<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>`,
  "gem": `<path d="M10.5 3 8 9l4 13 4-13-2.5-6"/><path d="M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z"/><path d="M2 9h20"/>`,
  "medal": `<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/>`,
  "alarm-clock-check": `<circle cx="12" cy="13" r="8"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/><path d="m9 13 2 2 4-4"/>`,
  "scroll-text": `<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>`,
  "lock": `<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`,
  "lock-open": `<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>`,
  "globe": `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`,
  "clipboard-list": `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>`,
  "calendar-days": `<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>`,
  "calendar-plus": `<path d="M16 18h6"/><path d="M16 2v3"/><path d="M19 15v6"/><path d="M21 11.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.3"/><path d="M3 9h18"/><path d="M8 2v3"/>`,
  "users": `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>`,
  "crown": `<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>`,
  "star": `<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>`,
  "file-text": `<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
  "folders": `<path d="M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z"/><path d="M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1"/>`,
  "camera": `<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>`,
  "list-tree": `<path d="M8 5h13"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="M3 10a2 2 0 0 0 2 2h3"/><path d="M3 5v12a2 2 0 0 0 2 2h3"/>`,
  "bookmark": `<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>`,
  "sparkles": `<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>`,
  "palette": `<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>`,
  "smartphone": `<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>`,
  "bell": `<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>`,
  "key-round": `<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>`,
  "heart": `<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>`,
  "square-arrow-up": `<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m16 12-4-4-4 4"/><path d="M12 16V8"/>`,
  "x": `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`,
  "wrench": `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>`,
  "file-spreadsheet": `<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>`,
  "refresh-cw": `<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>`,
  "arrow-down-to-line": `<path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/>`,
  "leaf": `<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20"/><path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>`,
  "tree-palm": `<path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"/><path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"/><path d="M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35"/><path d="M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"/>`,
  "mountain": `<path d="M9.895 2.553a1 1 0 0 0-1.777-.021l-.061.135-6 17A1 1 0 0 0 3 21h18a1 1 0 0 0 .942-1.336l-5-14a1 1 0 0 0-1.717-.296l-1.208 1.993a1 1 0 0 1-1.752-.067z"/>`,
  "target": `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>`,
  "ban": `<circle cx="12" cy="12" r="10"/><path d="M4.929 4.929 19.07 19.071"/>`,
  "external-link": `<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>`,
  "circle-check": `<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>`,
  "check": `<path d="M20 6 9 17l-5-5"/>`,
  "signature": `<path d="m21 17-2.156-1.868A.5.5 0 0 0 18 15.5v.5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1c0-2.545-3.991-3.97-8.5-4a1 1 0 0 0 0 5c4.153 0 4.745-11.295 5.708-13.5a2.5 2.5 0 1 1 3.31 3.284"/><path d="M3 21h18"/>`,
  "book-check": `<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="m9 9.5 2 2 4-4"/>`,
  "rotate-ccw": `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>`,
};
export const ic = (name, size = 18, cls = "") => `<svg class="lx ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || PATHS.leaf}</svg>`;

/* ---------- أيقونات العادات ---------- */
export const PICS = {
  salah: "مصلٍّ في المحراب", masjid: "المسجد", rawatib: "السجود", duhaa: "صلاة الضحى", witr: "دعاء القنوت", qiyam: "قيام الليل", kaaba: "الكعبة", madinah: "المسجد النبوي", mihrab: "المحراب", sajjada: "سجادة الصلاة",
  quran: "المصحف المفتوح", hifz: "وجه محفوظ", muraja: "مراجعة المحفوظ", tadabbur: "التدبر", cave: "الكهف", mushaf: "مصحف مذهّب", mushaf2: "مصحف أخضر", rihal: "رحل المصحف",
  dhikram: "أذكار الصباح", dhikrpm: "أذكار المساء", dua: "الدعاء والاستغفار", misbaha: "المسبحة", iftar: "إفطار الصائم", dates: "النخلة", box: "صندوق الصدقة", coins: "المال",
  dumbbell: "التمرين", shoe: "المشي", path: "الطريق", water: "الماء", bed: "النوم", nosugar: "بلا سكريات", apple: "تفاحة", fruits: "فواكه", phone: "تقليل الجوال", medicine: "دواء", ball: "كرة القدم", bike: "دراجة", swim: "سباحة", horse: "خيل",
  reading: "القراءة", matn: "حفظ متن", lesson: "درس علمي", skill: "تعلّم مهارة", lang: "تعلّم لغة", notes: "مذاكرة", checklist: "تخطيط اليوم", calendar: "مراجعة الأسبوع", shelf: "رفوف الكتب", books: "كتب", manuscript: "مخطوط", pen: "كتابة", headphones: "سماعة", code: "برمجة", tools: "أدوات", earth: "الأرض",
  parents: "الوالدان", rahim: "صلة الرحم", home: "البيت والأسرة", kind: "عمل خير", flowers: "زهور", dallah: "دلة القهوة", coffee: "ضيافة",
  sunrise: "الشروق", duha: "الشمس", sunset: "الغروب", moon: "الهلال", stars: "نجوم الليل", alarm: "منبّه", hourglass: "ساعة رملية", seedlings: "غرس", leaves: "ورق أخضر", mountain: "قمة",
};
// العادات المحفوظة قبل الأيقونات تحمل رمزاً، فيُعرض مكانه ما يقابله. لا يتغير المحفوظ حتى يعدّله صاحبه
const TPL = {
  wird: "quran", hifz: "hifz", muraja: "muraja", tadabbur: "tadabbur", kahf: "cave", salah: "salah", masjid: "masjid", rawatib: "rawatib", "adhkar-am": "dhikram", "adhkar-pm": "dhikrpm", witr: "witr", qiyam: "qiyam", duha: "duhaa", istighfar: "dua", sawm: "iftar", sadaqa: "box", exercise: "dumbbell", walk: "shoe", water: "water", sleep: "bed", nosugar: "nosugar", screen: "phone", read: "reading", matn: "matn", lesson: "lesson", skill: "skill", lang: "lang", study: "notes", plan: "checklist", review: "calendar", parents: "parents", rahim: "rahim", family: "home", kind: "kind",
};
const OLD = {
  "📖": "quran", "🧠": "hifz", "🔁": "muraja", "💡": "tadabbur", "🕌": "masjid", "🕋": "salah", "✨": "rawatib", "🌅": "dhikram", "🌄": "sunrise", "🌇": "dhikrpm", "🌆": "dhikrpm", "🌙": "moon", "🌌": "stars", "☀": "duhaa", "🌞": "duha", "📿": "dua", "🌾": "iftar", "🌴": "iftar",
  "🤲": "dua", "🏋": "dumbbell", "💪": "dumbbell", "🚶": "shoe", "🏃": "shoe", "💧": "water", "😴": "bed", "🛌": "bed", "🍎": "apple", "🥗": "fruits", "📵": "phone", "📱": "phone", "📚": "reading", "📕": "books", "📗": "books", "📘": "books", "📜": "matn", "🎧": "lesson", "🛠": "skill",
  "🔧": "tools", "💻": "code", "🗣": "lang", "🌍": "earth", "✏": "notes", "✍": "pen", "📝": "checklist", "✅": "checklist", "🗓": "calendar", "📅": "calendar", "❤": "parents", "🌹": "flowers", "📞": "rahim", "☕": "dallah", "🏡": "home", "🏠": "home", "🌱": "kind", "🌿": "leaves", "⏰": "alarm", "⏳": "hourglass", "⚽": "ball", "🚴": "bike", "🏊": "swim", "🐎": "horse", "💊": "medicine", "💰": "coins", "🏔": "mountain", "🎯": "mountain",
};
// كلمات كاملة لا أجزاء، فلا يلتقط «وتر» كلمة «كمبيوتر» ولا «كره» كلمة «فكره». الأخص أولاً
const W = (list) => new RegExp(`(?:^|[^\\p{L}])(?:و|ب|ل|لل)?(?:ال)?(?:${list})(?=$|[^\\p{L}])`, "u");
const WORDS = [
  ["كهف", "cave"], ["متن|متون|منظومه", "matn"], ["حفظ|تسميع", "hifz"], ["تدبر|تفسير|تامل", "tadabbur"], ["قران|مصحف|سوره|جزء|تلاوه|ورد|وجه", "quran"], ["كعبه|عمره|حج", "kaaba"], ["قيام|تهجد", "qiyam"], ["وتر|قنوت", "witr"], ["ضحى|ضحي", "duhaa"], ["سنن|سنه|رواتب|راتبه|نافله|نوافل", "rawatib"],
  ["مسجد|جماعه|جمعه", "masjid"], ["صلاه|صلوات|فجر|ظهر|عصر|مغرب|عشاء", "salah"], ["مساء", "dhikrpm"], ["اذكار|صباح", "dhikram"], ["دعاء|استغفار|استغفر|تسبيح|ذكر", "dua"], ["صيام|صوم|افطار", "iftar"], ["صدقه|تبرع|زكاه", "box"], ["ادخار|مال|توفير", "coins"],
  ["تمرين|تمارين|رياضه|نادي|حديد", "dumbbell"], ["مشي|جري|ركض", "shoe"], ["ماء|شرب|مويه", "water"], ["نوم", "bed"], ["استيقاظ|بكور", "alarm"], ["سكر|سكريات|حلا|حلويات", "nosugar"], ["اكل|غذاء|فاكهه|فواكه", "fruits"], ["جوال|شاشه|تواصل", "phone"], ["دواء|علاج|فيتامين", "medicine"], ["كره", "ball"], ["دراجه", "bike"], ["سباحه", "swim"], ["خيل|فروسيه", "horse"],
  ["تخطيط|مهام|خطه", "checklist"], ["قراءه|كتاب|كتب", "reading"], ["درس|دروس|محاضره|بودكاست", "lesson"], ["برمجه|كود|تطوير", "code"], ["لغه|انجليزي|انجليزيه", "lang"], ["مذاكره|واجب|واجبات|دراسه|بحث", "notes"], ["كتابه|خط|تدوين", "pen"], ["مهاره|مهارات", "skill"], ["مراجعه", "muraja"],
  ["والدين|والدي|والدتي|امي|ابي|بر", "parents"], ["رحم|ارحام|زياره|اقارب", "rahim"], ["اسره|اهل|عائله|بيت|ترتيب", "home"], ["خير|تطوع|مساعده", "kind"], ["قهوه", "dallah"], ["زرع|زراعه", "seedlings"],
].map(([w, k]) => [W(w), k]);
const plain = (s) => String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه");
export const picOf = (h) => {
  const v = String(h?.icon || "");
  if (PICS[v]) return v;
  if (TPL[h?.tpl || h?.key]) return TPL[h.tpl || h.key];
  const e = OLD[v.replace(/[\uFE0F\u200D].*$/u, "").replace(/\uFE0F/g, "")];
  if (e) return e;
  const n = plain(h?.name);
  return WORDS.find(([r]) => r.test(n))?.[1] || null;
};
export const pic = (key, size = 44, cls = "") => `<img class="pic ${cls}" src="pics/${key}.svg?v=${V}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" draggable="false">`;
// ما لا صورة له يأخذ أول حرف من اسمه
export const habitPic = (h, size = 44, cls = "") => {
  const k = picOf(h);
  return k ? pic(k, size, cls) : `<span class="pic mono ${cls}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px" aria-hidden="true">${(plain(h?.name).replace(/^ال/, "").match(/[\p{L}\p{N}]/u) || ["ع"])[0]}</span>`;
};

/* ---------- الأوسمة ---------- */
const METAL = { bronze: ["#F0C39A", "#B4703F", "#6E3C1C"], silver: ["#F6F8F8", "#A9B5B8", "#5E6C70"], gold: ["#FCE7AE", "#D9A441", "#8A5B14"], green: ["#BFEBD3", "#2F9C72", "#0F4B3A"] };
const star = (r, k, n = 8) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, q = i % 2 ? r * k : r; return `${(32 + q * Math.cos(a)).toFixed(2)},${(32 + q * Math.sin(a)).toFixed(2)}`; }).join(" ");
let mid = 0;
// metal: معدنه، glyph: أيقونته، part: قوس يبيّن ما قُطع من الكتاب (0 إلى 1)
export function medal(metal, glyph, { size = 56, on = true, part = 0 } = {}) {
  const id = "md" + ++mid, [a, b, c] = on ? METAL[metal] : ["#E3E0D8", "#BDB9AE", "#8F8B80"], C = 2 * Math.PI * 17.5;
  return `<svg class="medal ${on ? "on" : ""}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="${id}b" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="${id}c" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="${on ? "#21504F" : "#A9A59A"}"/><stop offset="1" stop-color="${on ? "#0B2B2C" : "#7D796F"}"/></radialGradient></defs>
    <polygon points="${star(30, 0.8)}" fill="url(#${id}a)" stroke="url(#${id}b)" stroke-width="1.6" stroke-linejoin="round"/><polygon points="${star(25.4, 0.83)}" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width=".9" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="19.4" fill="url(#${id}b)"/><circle cx="32" cy="32" r="17.5" fill="url(#${id}c)"/>
    ${part ? `<circle cx="32" cy="32" r="17.5" fill="none" stroke="${a}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${(C * part).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>` : ""}
    <g transform="translate(21.2 21.2) scale(.9)" fill="none" stroke="${on ? a : "#E9E6DE"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[glyph] || ""}</g></svg>`;
}
