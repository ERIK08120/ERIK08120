// Streak Tracker: glossy black, counts the days in a row and shows this week's kept days.
const LOCALE = "de-DE";

// Dates and counts, copied as they are from start.js
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };

// Type and grid, from start.js
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// Glossy black in both modes: a deep diagonal sheen, white ink.
const S = system({ ground: "#000000", well: "#1C1C1E", ink: "#FFFFFF", gray: "#FFFFFFB3", accent: "#FFFFFF", muted: "#FFFFFF8C" });
const GLOSS = { linear: ["#3A3A3C", "#141416", "#000000", "#0C0C0E"], from: "topLeading", to: "bottomTrailing" };
const ROOT = { ...S.root, containerBackground: GLOSS, design: "rounded", align: "leading", spacing: 0 };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const SHORT = weekdayLabels(LOCALE, 1), LONG = weekdayLabels(LOCALE, 1, "long");
const days = n => count(n, "Tag", "Tage");
const done = (ctx, d) => ctx.state.log?.[d] === true;

const facts = ctx => {
  const t = dayOf(ctx.now, ctx.timeZone), mark = d => (done(ctx, d) ? true : undefined);
  const logged = Object.keys(ctx.state.log ?? {}).map(Number).filter(d => d <= t);
  const week = weekOf(t, 1);
  return { t, today: done(ctx, t), n: streak(mark, t), week, kept: week.filter(d => done(ctx, d)).length,
    best: logged.length ? bestStreak(mark, Math.min(...logged), t) : 0, total: logged.length };
};

// Parts
const head = () => HStack({ spacing: 6, ...LEFT }, Icon("fire", { font: 17, style: "fill", color: S.ink }), S.second("Streak", 15));
const hero = (f, font, o = {}) => S.t(days(f.n), font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...LEFT, ...o });
const weekHead = (f, font) => HStack({ spacing: 8, maxWidth: "infinity" }, S.second("Diese Woche", font, LEFT), S.t(f.kept + " von 7", font, "semibold", { fixedSize: true, contentTransition: "numericText" }));
// A day: its letter over a circle. Kept = solid with a tick, today open = a ring, the rest = an empty disc.
// Past days and today take a tap, so a forgotten day can be added or a wrong one taken back.
const weekRow = (ctx, f, size) => HStack({ spacing: 0, maxWidth: "infinity" }, f.week.map((d, i) => {
  const on = done(ctx, d), now = d === f.t, later = d > f.t;
  const disc = ZStack({ maxWidth: "infinity", height: size + 8, label: LONG[i] + (on ? ", geschafft" : later ? ", kommt noch" : now ? ", heute offen" : ", verpasst") },
    Circle({ fill: on ? S.ink : { color: "#FFFFFF", opacity: later ? 0.08 : 0.16 }, width: size, height: size }),
    now && !on ? Circle({ stroke: S.ink, lineWidth: 2, width: size - 2, height: size - 2 }) : null,
    on ? Icon("check", { font: Math.round(size * 0.5), weight: "bold", color: "#000000" }) : null);
  return VStack({ spacing: 2, maxWidth: "infinity" },
    S.t(SHORT[i], 15, now ? "bold" : "regular", { color: now ? S.ink : S.muted }),
    later ? disc : Button({ action: "toggle", args: { day: d }, maxWidth: "infinity" }, disc));
}));
// The main button keeps its place and size: "Geschafft" (filled white) until today is kept, then "Rückgängig" (dim).
const pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, S.t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
const button = (f, o = {}, icon = true) => Button({ action: f.today ? "undo" : "check" },
  pill(f.today ? "Rückgängig" : "Geschafft", f.today ? S.ink : "#000000",
    { icon: icon ? (f.today ? "arrow-bend-up-left" : "check") : undefined, height: 36, maxWidth: "infinity", padding: { horizontal: 12 }, background: f.today ? { color: "#FFFFFF", opacity: 0.16 } : S.ink, ...o }));
const stat = (label, value) => VStack({ align: "leading", spacing: 4, ...LEFT }, S.second(label, 15, LEFT), S.t(value, 20, "bold", { minScale: 0.8, ...LEFT }));
const CELL = 20;
const month = (ctx, f) => {
  const p = partsOf(f.t), grid = monthGrid(p.year, p.month, 1).flat(), w = Math.round(CELL * 8.8);
  const data = grid.map(c => (c.inMonth ? (done(ctx, c.day) ? 1 : 0) : null)), inMonth = grid.filter(c => c.inMonth && c.day <= f.t && done(ctx, c.day)).length;
  const rows = grid.length / 7;
  return HStack({ align: "top", spacing: 16, maxWidth: "infinity" },
    VStack({ align: "leading", spacing: 6, width: w },
      S.t(sayDay(f.t, LOCALE, { month: "long" }), 15, "semibold", LEFT),
      HStack({ spacing: 0, width: w }, SHORT.map(s => S.t(s, 13, "regular", { color: S.muted, maxWidth: "infinity", textAlign: "center" }))),
      Dots({ data, columns: 7, gap: 0.3, color: S.ink, empty: { color: "#FFFFFF", opacity: 0.14 }, today: grid.findIndex(c => c.day === f.t), width: w, height: Math.round(CELL * (rows + 0.3 * (rows - 1))), label: "Dieser Monat: " + days(inMonth) + " geschafft" })),
    VStack({ align: "leading", spacing: 16, maxWidth: "infinity", padding: { top: 26 } },
      stat("Rekord", days(f.best)), stat("Insgesamt", days(f.total)), stat("Im Monat", days(inMonth))));
};

widget = {
  layout: 2,
  initialState: { log: {} },
  refreshMinutes: 720,
  leftOut: { small: ["toggle"] },   // small has room only for today's button
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async check(ctx) { ctx.state.log = ctx.state.log ?? {}; ctx.state.log[dayOf(ctx.now, ctx.timeZone)] = true; },
    async undo(ctx) { if (ctx.state.log) delete ctx.state.log[dayOf(ctx.now, ctx.timeZone)]; },
    async toggle(ctx, args) {
      const d = Number(args?.day), t = dayOf(ctx.now, ctx.timeZone);
      if (!(d <= t) || t - d > 6) return;   // only the last 7 days, today included (the strip offers this week's)
      ctx.state.log = ctx.state.log ?? {};
      if (ctx.state.log[d] === true) delete ctx.state.log[d]; else ctx.state.log[d] = true;
    },
  },
  render(ctx) {
    const f = facts(ctx), fam = ctx.family, caption = S.second(f.today ? "Heute geschafft" : "Heute noch offen", 15, LEFT);
    if (fam === "small") return VStack(ROOT,
      head(), hero(f, 28, { padding: { top: 2 } }),
      Spacer({ minLength: 4 }),
      HStack({ spacing: 8, maxWidth: "infinity" },
        Dots({ data: f.week.map(d => (done(ctx, d) ? 1 : 0)), columns: 7, gap: 0.3, color: S.ink, empty: { color: "#FFFFFF", opacity: 0.16 }, today: f.week.indexOf(f.t), maxWidth: "infinity", label: "Diese Woche " + f.kept + " von 7 geschafft" }),
        S.t(f.kept + "/7", 15, "semibold", { fixedSize: true, monospacedDigit: true, contentTransition: "numericText" })),
      Spacer({ minLength: 8 }),
      button(f, { padding: { horizontal: 4 }, margin: { horizontal: -4, bottom: -4 } }, !f.today));
    if (fam === "medium") return VStack(ROOT,
      HStack({ align: "top", spacing: 8, maxWidth: "infinity" }, VStack({ align: "leading", spacing: 2, ...LEFT }, head(), hero(f, 34)),
        VStack({ align: "trailing", spacing: 6, width: 156 }, button(f, { maxWidth: undefined, padding: { horizontal: 16 }, margin: { top: -4, trailing: -4 } }), S.t("Woche " + f.kept + " von 7", 15, "semibold", { contentTransition: "numericText", maxWidth: "infinity", frameAlign: "trailing" }))),
      Spacer({ minLength: 6 }), weekRow(ctx, f, 24));
    const top = VStack({ align: "leading", spacing: 2, ...LEFT }, head(), hero(f, 48), caption);
    const week = VStack({ spacing: 8, maxWidth: "infinity" }, weekHead(f, 15), weekRow(ctx, f, 32));
    const big = button(f, { height: 44, margin: { horizontal: -4, bottom: -4 } });
    if (fam === "large") return VStack(ROOT, top, Spacer({ minLength: 16 }), week, Spacer({ minLength: 16 }),
      HStack({ spacing: 16, maxWidth: "infinity" }, stat("Rekord", days(f.best)), stat("Insgesamt", days(f.total))), Spacer({ minLength: 16 }), big);
    if (fam === "extraWide") return HStack({ ...ROOT, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 0, ...FULL }, top, Spacer({ minLength: 16 }), week, Spacer({ minLength: 16 }), big),
      VStack({ align: "leading", spacing: 0, ...FULL }, month(ctx, f), Spacer({ minLength: 0 })));
    return VStack(ROOT, top, Spacer({ minLength: 16 }), week, Spacer({ minLength: 16 }), month(ctx, f), Spacer({ minLength: 16 }), big);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("fire", { font: 14, style: "fill" }), Text(String(facts(ctx).n), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6, contentTransition: "numericText" })),
    rectangular: ctx => { const f = facts(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT },
      HStack({ spacing: 4 }, Icon("fire", { font: 14, style: "fill" }), Text("Streak", { font: 15, weight: "semibold" })),
      Text(days(f.n) + (f.today ? " · heute ✓" : ""), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("Woche: " + f.kept + " von 7", { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const f = facts(ctx); return Text("Streak " + days(f.n) + " · " + f.kept + "/7", { lineLimit: 1 }); },
  },
  control: ctx => ({ title: "Geschafft", value: "Streak " + facts(ctx).n, icon: "fire", action: "check" }),
};
