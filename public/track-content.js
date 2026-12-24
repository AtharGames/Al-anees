import { BANK, TOPICS } from "./content.js?v=27";
// رسائل المتابعة: أقوال وأبيات في الهمة والوقت والعمل والمداومة، مربوطة بسياق ظهورها
// ctx: start بداية اليوم، done عند الإنجاز، streak عند الحفاظ على السلسلة، stumble عند التعثر والعودة
// ما كانت نسبته مشهورة غير قطعية كُتب قبله «يُنسب إلى»

export const CONTEXTS = {
  start: "بداية اليوم",
  done: "عند الإنجاز",
  streak: "الحفاظ على السلسلة",
  stumble: "عند التعثر والعودة",
};
// النصوص كلها في content.js، وهنا أسماء قديمة تبقى لمن يستعملها
export const TQ = BANK;
export { TOPICS };

// parts: خانات اليوم الواحد، لكل خانة علامتها. all: لا يُحتسب اليوم إلا بتمامها (كالصلوات المفروضة)
export const PRAYERS = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
// قائمة المهام الشائعة: يختار منها المستخدم ما يتابعه (key ثابت لمعرفة المضاف)
export const HABIT_GROUPS = [
  { name: "القرآن", items: [
    { key: "wird", slot: "am", name: "الورد اليومي", icon: "quran", mini: "وجه واحد" },
    { key: "hifz", name: "حفظ وجه", icon: "mushaf2", mini: "خمس آيات" },
    { key: "muraja", slot: "pm", name: "مراجعة المحفوظ", icon: "mushaf", mini: "وجه واحد" },
    { key: "tadabbur", name: "تدبّر آية", icon: "rihal", mini: "" },
    { key: "kahf", name: "سورة الكهف", icon: "cave", freq: "weekly", times: 1, mini: "" },
  ] },
  { name: "العبادة والذكر", items: [
    { key: "salah", name: "الصلاة في وقتها", icon: "kaaba", mini: "", parts: PRAYERS, all: true },
    { key: "masjid", name: "الصلاة في المسجد", icon: "masjid", mini: "", parts: PRAYERS, all: true },
    { key: "rawatib", name: "السنن الرواتب", icon: "sajjada", mini: "", parts: ["قبل الفجر", "قبل الظهر", "بعد الظهر", "بعد المغرب", "بعد العشاء"] },
    { key: "adhkar-am", slot: "am", name: "أذكار الصباح", icon: "sunrise", mini: "آية الكرسي والمعوذات" },
    { key: "adhkar-pm", slot: "pm", name: "أذكار المساء", icon: "sunset", mini: "آية الكرسي والمعوذات" },
    { key: "witr", slot: "pm", name: "صلاة الوتر", icon: "moon", mini: "ركعة واحدة" },
    { key: "qiyam", slot: "pm", name: "قيام الليل", icon: "mihrab", mini: "ركعتان" },
    { key: "duha", slot: "am", name: "صلاة الضحى", icon: "duha", mini: "ركعتان" },
    { key: "istighfar", qty: { n: 100, unit: "مرة" }, name: "الاستغفار", icon: "misbaha", mini: "مئة مرة" },
    { key: "sawm", name: "صيام الاثنين والخميس", icon: "dates", freq: "weekly", times: 2, mini: "" },
    { key: "sadaqa", name: "صدقة", icon: "coins", freq: "weekly", times: 1, mini: "ولو قليلة" },
  ] },
  { name: "الصحة", items: [
    { key: "exercise", qty: { n: 20, unit: "دقيقة" }, name: "التمرين", icon: "dumbbell", mini: "عشر دقائق" },
    { key: "walk", qty: { n: 20, unit: "دقيقة" }, name: "المشي", icon: "path", mini: "عشر دقائق" },
    { key: "water", qty: { n: 8, unit: "أكواب" }, name: "شرب الماء", icon: "water", mini: "أربعة أكواب" },
    { key: "sleep", slot: "pm", name: "نوم مبكر", icon: "bed", mini: "" },
    { key: "nosugar", name: "بلا سكريات", icon: "apple", mini: "" },
    { key: "screen", name: "تقليل الجوال", icon: "phone", mini: "ساعة بلا جوال" },
  ] },
  { name: "العلم والإنتاج", items: [
    { key: "read", qty: { n: 10, unit: "صفحات" }, name: "القراءة", icon: "shelf", mini: "خمس صفحات" },
    { key: "matn", name: "حفظ متن", icon: "manuscript", mini: "سطر واحد" },
    { key: "lesson", name: "درس علمي", icon: "headphones", mini: "ربع ساعة" },
    { key: "skill", name: "تعلّم مهارة", icon: "tools", mini: "خمس عشرة دقيقة" },
    { key: "lang", name: "تعلّم لغة", icon: "earth", mini: "عشر كلمات" },
    { key: "study", name: "مذاكرة", icon: "notes", mini: "نصف ساعة" },
    { key: "plan", slot: "am", name: "تخطيط اليوم", icon: "checklist", mini: "" },
    { key: "review", name: "مراجعة الأسبوع", icon: "calendar", freq: "weekly", times: 1, mini: "" },
  ] },
  { name: "الأسرة والناس", items: [
    { key: "parents", name: "برّ الوالدين", icon: "flowers", mini: "اتصال أو جلسة قصيرة" },
    { key: "rahim", name: "صلة رحم", icon: "coffee", freq: "weekly", times: 2, mini: "رسالة قصيرة" },
    { key: "family", name: "وقت مع الأسرة", icon: "home", mini: "" },
    { key: "kind", name: "عمل خير", icon: "seedlings", mini: "" },
  ] },
];
// للتوافق: القوالب القديمة = كل عناصر القائمة
export const HABIT_TEMPLATES = HABIT_GROUPS.flatMap((g) => g.items);

export const PHASES = [
  { name: "التأسيس", hint: "ثلاثون يوماً تكسر فيها مقاومة البداية. الأهم: لا تترك يومين متتاليين." },
  { name: "الثبات", hint: "العادة صارت مألوفة، والخطر الآن هو الملل. حافظ على الحد الأدنى في الأيام الصعبة." },
  { name: "الرسوخ", hint: "العادة تصير جزءاً منك. فكّر بما ستبنيه فوقها بعد التسعين." },
];

export const TERMS = {
  short: { name: "قصيرة المدى", hint: "من أسبوع إلى شهر" },
  mid: { name: "متوسطة", hint: "من شهر إلى ستة أشهر" },
  big: { name: "كبرى", hint: "سنة فأكثر" },
};

// باقات جاهزة: بداية صغيرة تُضاف بضغطة
export const PACKS = [
  { name: "بداية هادئة", hint: "ثلاث عادات خفيفة", keys: ["wird", "adhkar-am", "read"] },
  { name: "طالب علم", hint: "قراءة وحفظ ومراجعة", keys: ["read", "matn", "muraja", "lesson"] },
  { name: "بدن ونفس", hint: "حركة ونوم وماء", keys: ["walk", "water", "sleep"] },
  { name: "أهل ورحم", hint: "بر وصلة", keys: ["parents", "rahim", "family"] },
];
export const SLOTS = { am: "الصباح", day: "خلال اليوم", pm: "المساء" };
