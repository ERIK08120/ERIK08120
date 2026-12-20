// Streak Tracker: glossy black, several streaks at once. Each counts its days in a row and shows this week's kept days.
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

// Several streaks. Until the person changes the list, it holds the 5 below; the old single streak (state.log) becomes Training.
// New streaks take the next free name of PRESETS (a widget has no text input); ask Claude to rename them or add names.
const PRESETS = ["Training", "Skill lernen", "6k Schritte", "8 h Schlaf", "Kein Alkohol", "Lesen", "Meditation", "Wasser"], START = 5, MAX = 8;
// A list that is still the single "Streak" of the version before also becomes the 5, its days kept as Training.
const fresh = log => PRESETS.slice(0, START).map((name, i) => ({ name, log: i === 0 ? log : {} }));
const all = ctx => { const a = ctx.state.streaks; return !a ? fresh(ctx.state.log ?? {}) : a.length === 1 && a[0].name === "Streak" ? fresh(a[0].log ?? {}) : a; };
const own = ctx => (ctx.state.streaks = all(ctx));
const nextName = a => PRESETS.find(p => !a.some(s => s.name === p)) ?? "Streak " + (a.length + 1);
const selIndex = ctx => Math.min(ctx.state.sel ?? 0, all(ctx).length - 1);
const cur = ctx => all(ctx)[selIndex(ctx)];
const pick = (ctx, name) => { const a = own(ctx); return name == null ? a[selIndex(ctx)] : a.find(s => s.name === name); };   // a stale name finds nothing
const isDone = (s, d) => s.log[d] === true;

const info = (ctx, s) => {
  const t = dayOf(ctx.now, ctx.timeZone), mark = d => (isDone(s, d) ? true : undefined);
  const logged = Object.keys(s.log).map(Number).filter(d => d <= t), week = weekOf(t, 1);
  return { s, t, today: isDone(s, t), n: streak(mark, t), week, kept: week.filter(d => isDone(s, d)).length,
    best: logged.length ? bestStreak(mark, Math.min(...logged), t) : 0, total: logged.length };
};

// Parts
const head = f => HStack({ spacing: 6, ...LEFT }, Icon("fire", { font: 17, style: "fill", color: S.ink }), S.second(f.s.name, 15, { minScale: 0.8 }));
const hero = (f, font, o = {}) => S.t(days(f.n), font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...LEFT, ...o });
// A day: its letter over a circle. Kept = solid with a tick, today open = a ring, the rest = an empty disc.
const weekRow = (f, size) => HStack({ spacing: 0, maxWidth: "infinity" }, f.week.map((d, i) => {
  const on = isDone(f.s, d), now = d === f.t, later = d > f.t;
  const disc = ZStack({ maxWidth: "infinity", height: size + 8, label: LONG[i] + (on ? ", geschafft" : later ? ", kommt noch" : now ? ", heute offen" : ", verpasst") },
    Circle({ fill: on ? S.ink : { color: "#FFFFFF", opacity: later ? 0.08 : 0.16 }, width: size, height: size }),
    now && !on ? Circle({ stroke: S.ink, lineWidth: 2, width: size - 2, height: size - 2 }) : null,
    on ? Icon("check", { font: Math.round(size * 0.5), weight: "bold", color: "#000000" }) : null);
  return VStack({ spacing: 2, maxWidth: "infinity" },
    S.t(SHORT[i], 15, now ? "bold" : "regular", { color: now ? S.ink : S.muted }),
    later ? disc : Button({ action: "toggle", args: { day: d, name: f.s.name }, maxWidth: "infinity" }, disc));
}));
const pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, S.t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
const button = (f, o = {}, icon = true) => Button({ action: f.today ? "undo" : "check", args: { name: f.s.name } },
  pill(f.today ? "Rückgängig" : "Geschafft", f.today ? S.ink : "#000000",
    { icon: icon ? (f.today ? "arrow-bend-up-left" : "check") : undefined, height: 36, maxWidth: "infinity", padding: { horizontal: 12 }, background: f.today ? { color: "#FFFFFF", opacity: 0.16 } : S.ink, ...o }));
const stat = (label, value) => VStack({ align: "leading", spacing: 4, ...LEFT }, S.second(label, 15, LEFT), S.t(value, 20, "bold", { minScale: 0.8, ...LEFT }));
const CELL = 20, D = 122, MONTH = 196;
const detail = f => VStack({ align: "leading", spacing: 4, height: D, maxWidth: "infinity" }, head(f), hero(f, 34), weekRow(f, 24));
const month = f => {
  const p = partsOf(f.t), grid = monthGrid(p.year, p.month, 1).flat(), w = Math.round(CELL * 8.8);
  const data = grid.map(c => (c.inMonth ? (isDone(f.s, c.day) ? 1 : 0) : null)), inMonth = grid.filter(c => c.inMonth && c.day <= f.t && isDone(f.s, c.day)).length;
  const rows = grid.length / 7;
  return HStack({ align: "top", spacing: 16, maxWidth: "infinity", height: MONTH },
    VStack({ align: "leading", spacing: 6, width: w },
      S.t(sayDay(f.t, LOCALE, { month: "long" }), 15, "semibold", LEFT),
      HStack({ spacing: 0, width: w }, SHORT.map(s => S.t(s, 13, "regular", { color: S.muted, maxWidth: "infinity", textAlign: "center" }))),
      Dots({ data, columns: 7, gap: 0.3, color: S.ink, empty: { color: "#FFFFFF", opacity: 0.14 }, today: grid.findIndex(c => c.day === f.t), width: w, height: Math.round(CELL * (rows + 0.3 * (rows - 1))), label: "Dieser Monat: " + days(inMonth) + " geschafft" })),
    VStack({ align: "leading", spacing: 16, maxWidth: "infinity", padding: { top: 26 } },
      stat("Rekord", days(f.best)), stat("Insgesamt", days(f.total)), stat("Im Monat", days(inMonth))));
};

// The list of all streaks: name and days, this week's dots, and a tick for today. The pencil switches to edit mode.
const tick = f => ZStack({ width: 32, height: 32 },
  Circle({ fill: f.today ? S.ink : { color: "#FFFFFF", opacity: 0.1 }, width: 32, height: 32 }),
  f.today ? Icon("check", { font: 17, weight: "bold", color: "#000000" }) : Circle({ stroke: S.ink, lineWidth: 2, width: 30, height: 30 }));
const row = (f, h, edit, sel, only) => HStack({ id: f.s.name, spacing: 10, height: h, maxWidth: "infinity" },
  Button({ action: "select", args: { name: f.s.name }, label: f.s.name + ", " + days(f.n) + (sel ? ", ausgewählt" : ""), ...LEFT }, VStack({ align: "leading", spacing: 0, ...LEFT },
    S.t(f.s.name, 15, sel ? "bold" : "regular", { minScale: 0.8, ...LEFT }), S.second(days(f.n), 13, LEFT))),
  Dots({ data: f.week.map(d => (isDone(f.s, d) ? 1 : 0)), columns: 7, gap: 0.3, color: S.ink, empty: { color: "#FFFFFF", opacity: 0.16 }, today: f.week.indexOf(f.t), width: 84, height: 12, hidden: edit, label: f.s.name + ": " + f.kept + " von 7 in dieser Woche" }),
  edit ? Button({ action: "remove", args: { name: f.s.name }, label: "Löschen: " + f.s.name, hidden: only, width: 32, height: 32 }, Icon("trash", { font: 17, color: S.ink, width: 32, height: 32 }))
    : Button({ action: f.today ? "undo" : "check", args: { name: f.s.name }, label: (f.today ? "Rückgängig: " : "Geschafft: ") + f.s.name, width: 32, height: 32 }, tick(f)));
const streakList = (ctx, h) => {
  const a = all(ctx), edit = ctx.state.edit === true, sel = selIndex(ctx);
  const rows = a.map((s, i) => row(info(ctx, s), h, edit, i === sel, a.length < 2));
  return ZStack({ align: "topTrailing", ...FULL },
    List({ id: "streaks", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, edit && a.length < MAX
      ? HStack({ maxWidth: "infinity" }, Button({ action: "add", width: 130 }, HStack({ spacing: 6, height: 32, width: 130 }, Icon("plus", { font: 17, weight: "semibold", color: S.ink }), S.t("Neu: " + nextName(a), 15, "semibold", { minScale: 0.8 }))), Spacer())
      : S.t(edit ? "Maximal " + MAX : count(a.length, "Streak"), 15, "semibold", { minScale: 0.8, ...LEFT })), rows),
    Button({ action: "edit", width: 32, height: 32, label: edit ? "Fertig" : "Bearbeiten" }, Icon(edit ? "check" : "pencil-simple", { font: 17, color: S.gray, width: 32, height: 32 })));
};
const rowH = (ctx, space, n) => Math.max(32, Math.min(56, Math.floor((space - 32) / n)));

widget = {
  layout: 2,
  initialState: { log: {}, streaks: null, sel: 0, edit: false },
  refreshMinutes: 720,
  // small has room only for the selected streak, its button and the switch to the next one
  leftOut: { small: ["toggle", "select", "edit", "add", "remove"], medium: ["toggle"] },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async check(ctx, a) { const s = pick(ctx, a?.name); if (s) s.log[dayOf(ctx.now, ctx.timeZone)] = true; },
    async undo(ctx, a) { const s = pick(ctx, a?.name); if (s) delete s.log[dayOf(ctx.now, ctx.timeZone)]; },
    async toggle(ctx, a) {
      const d = Number(a?.day), t = dayOf(ctx.now, ctx.timeZone), s = pick(ctx, a?.name);
      if (!s || !(d <= t) || t - d > 6) return;   // only the last 7 days, today included
      if (s.log[d] === true) delete s.log[d]; else s.log[d] = true;
    },
    async select(ctx, a) { ctx.state.sel = Math.max(0, own(ctx).findIndex(s => s.name === a?.name)); },
    async next(ctx) { ctx.state.sel = (selIndex(ctx) + 1) % own(ctx).length; },
    async edit(ctx) { ctx.state.edit = !ctx.state.edit; },
    async add(ctx) { const a = own(ctx); if (a.length >= MAX) return; a.push({ name: nextName(a), log: {} }); ctx.state.sel = a.length - 1; },
    async remove(ctx, a) { const list = own(ctx), i = list.findIndex(s => s.name === a?.name); if (list.length < 2 || i < 0) return; list.splice(i, 1); const sel = ctx.state.sel ?? 0; ctx.state.sel = Math.max(0, i < sel ? sel - 1 : Math.min(sel, list.length - 1)); },
  },
  render(ctx) {
    const f = info(ctx, cur(ctx)), fam = ctx.family, pad = { ...ROOT, padding: 0 };
    if (fam === "small") return VStack(ROOT,
      HStack({ spacing: 4, height: 32, ...LEFT }, S.second(f.s.name, 15, { minScale: 0.7, ...LEFT }),
        Button({ action: "next", hidden: all(ctx).length < 2, width: 32, height: 32, margin: { trailing: -4 }, label: "Nächste Streak" }, Icon("caret-right", { font: 17, color: S.gray, width: 32, height: 32, label: "Nächste Streak" }))),
      hero(f, 28, { padding: { top: 2 } }),
      Spacer({ minLength: 4 }),
      HStack({ spacing: 8, maxWidth: "infinity" },
        Dots({ data: f.week.map(d => (isDone(f.s, d) ? 1 : 0)), columns: 7, gap: 0.3, color: S.ink, empty: { color: "#FFFFFF", opacity: 0.16 }, today: f.week.indexOf(f.t), maxWidth: "infinity", label: "Diese Woche " + f.kept + " von 7 geschafft" }),
        S.t(f.kept + "/7", 15, "semibold", { fixedSize: true, monospacedDigit: true, contentTransition: "numericText" })),
      Spacer({ minLength: 8 }),
      button(f, { padding: { horizontal: 4 }, margin: { horizontal: -4, bottom: -4 } }, !f.today));
    if (fam === "medium") return VStack(pad, streakList(ctx, rowH(ctx, ctx.height - 40, 2)));
    if (fam === "large") return VStack({ ...pad, spacing: 8 }, detail(f), streakList(ctx, rowH(ctx, ctx.height - 40 - D - 8, 3)));
    if (fam === "extraWide") return HStack({ ...pad, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 0, ...FULL }, detail(f), Spacer({ minLength: 8 }), HStack({ spacing: 16, maxWidth: "infinity" }, stat("Rekord", days(f.best)), stat("Insgesamt", days(f.total)))),
      streakList(ctx, rowH(ctx, ctx.height - 40, 5)));
    return VStack({ ...pad, spacing: 8 }, detail(f), month(f), streakList(ctx, rowH(ctx, ctx.height - 40 - D - MONTH - 16, 3)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("fire", { font: 14, style: "fill" }), Text(String(info(ctx, cur(ctx)).n), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6, contentTransition: "numericText" })),
    rectangular: ctx => { const f = info(ctx, cur(ctx)); return VStack({ align: "leading", spacing: 0, ...LEFT },
      HStack({ spacing: 4 }, Icon("fire", { font: 14, style: "fill" }), Text(f.s.name, { font: 15, weight: "semibold", lineLimit: 1 })),
      Text(days(f.n) + (f.today ? " · heute ✓" : ""), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("Woche: " + f.kept + " von 7", { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const f = info(ctx, cur(ctx)); return Text(f.s.name + " " + days(f.n) + " · " + f.kept + "/7", { lineLimit: 1 }); },
  },
  control: ctx => ({ title: "Geschafft", value: cur(ctx).name.slice(0, 14), icon: "fire", action: "check" }),
};
