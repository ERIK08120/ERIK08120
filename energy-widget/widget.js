// Energy battery: starts each day full, drains with what you log.
const KINDS = {
  sleep: { name: "Bad sleep", icon: "moon", d: -30 },
  gym: { name: "Gym", icon: "barbell", d: -25 },
  activity: { name: "Activity", icon: "person-simple-run", d: -10 },
  recharge: { name: "Recharge", icon: "lightning", d: 15 },
};
const ORDER = ["sleep", "gym", "activity", "recharge"];

const GROUND = "#0B0D10", WELL = "#23272E", INK = "#FFFFFF", GRAY = "#FFFFFFB3", MUTED = "#FFFFFF8C";
const TRACK = { color: INK, opacity: 0.16 }, NUB = { color: INK, opacity: 0.3 }, INK25 = { color: INK, opacity: 0.25 };
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// from start.js, as they are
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
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));

// The model
const keyOf = day => new Date(day * DAY).toISOString().slice(0, 10);
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const logOf = (ctx, day = todayOf(ctx)) => ctx.state.log[keyOf(day)] ?? [];
const energyOf = log => log.reduce((e, [k]) => Math.max(0, Math.min(100, e + (KINDS[k]?.d ?? 0))), 100);
const colorOf = e => (e >= 50 ? "#30D158" : e >= 20 ? "#FFD60A" : "#FF453A");
const verdictOf = e => (e === 100 ? "Full" : e >= 70 ? "Good" : e >= 50 ? "Okay" : e >= 20 ? "Low" : e > 0 ? "Very low" : "Empty");
const signed = d => (d > 0 ? "+" : "−") + Math.abs(d);
const sayTime = (ctx, at) => formatOf(ctx.locale, { timeZone: ctx.timeZone, hour: "numeric", minute: "2-digit", hourCycle: ctx.units.hours === 12 ? "h12" : "h23" }).format(new Date(at));
const lastLine = (ctx, log) => { const last = log[log.length - 1]; return last ? KINDS[last[0]].name + " · " + sayTime(ctx, last[1]) : "Resets at midnight"; };

// Parts
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const g = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const pct = (e, font) => t(e + "%", font, "bold", { contentTransition: "numericText", accentable: true, privacy: true, minScale: 0.8 });

function battery(e, w, h) {
  const nub = Math.max(5, Math.round(h * 0.035)), body = h - nub - 3;
  return VStack({ spacing: 3, width: w, height: h },
    Capsule({ fill: NUB, width: Math.round(w * 0.42), height: nub }),
    ZStack({ align: "bottom", width: w, height: body, cornerRadius: Math.round(Math.min(w * 0.26, 24)), label: "Battery, " + e + " percent", privacy: true },
      Rectangle({ fill: TRACK }),
      Rectangle({ fill: colorOf(e), height: body * e / 100, maxWidth: "infinity", accentable: true })));
}

const undo = n => Button({ action: "undo", hidden: n === 0 }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, weight: "semibold", color: GRAY, width: 32, height: 32 }));
const iconBtn = k => Button({ action: "log", args: { k } },
  Icon(KINDS[k].icon, { label: KINDS[k].name + " " + signed(KINDS[k].d), font: 17, weight: "semibold", color: INK, maxWidth: "infinity", height: 40, background: WELL, clip: "capsule" }));
const rowBtn = k => Button({ action: "log", args: { k } },
  HStack({ spacing: 6, height: 40, padding: { horizontal: 14 }, maxWidth: "infinity", background: WELL, clip: "capsule" },
    Icon(KINDS[k].icon, { font: 17, weight: "semibold", color: INK }),
    t(KINDS[k].name, 15, "semibold", LEFT),
    g(signed(KINDS[k].d), 15, { monospacedDigit: true })));
const mainBtn = k => Button({ action: "log", args: { k } },
  t(KINDS[k].name, 15, "semibold", { color: GROUND, height: 40, maxWidth: "infinity", background: INK, clip: "capsule" }));

// Large's hero column: percent, verdict, last entry, then the 4 log buttons
function column(ctx, e, log, withLast) {
  return VStack({ spacing: 0, ...FULL },
    HStack({ align: "top", spacing: 8 },
      VStack({ align: "leading", spacing: 2, ...LEFT },
        g("Energy"), pct(e, 48), g(verdictOf(e), 15, { privacy: true }),
        withLast ? t(lastLine(ctx, log), 13, "regular", { color: MUTED, padding: { top: 4 } }) : null),
      undo(log.length)),
    Spacer({ minLength: 16 }),
    VStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, ORDER.map(rowBtn)));
}

// The week: each day's energy at its end, today as it is now
function week(ctx, h) {
  const today = todayOf(ctx), days = weekOf(today, 1), labels = weekdayLabels(ctx.locale, 1);
  return VStack({ spacing: 0, ...FULL },
    t("This week", 17, "semibold", { ...LEFT, height: 32 }),
    Spacer({ minLength: 8 }),
    HStack({ spacing: 0, align: "bottom" }, days.map((day, i) => {
      const log = logOf(ctx, day), has = day === today || (day < today && log.length > 0), v = energyOf(log);
      return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 32 },
        VStack({ spacing: 0, width: 20, height: h, label: labels[i] + (has ? ", " + v + " percent" : ", no entry"), privacy: true },
          Spacer({ minLength: 0 }),
          Capsule({ fill: has ? colorOf(v) : INK25, width: 20, height: has ? Math.max(20, v / 100 * h) : 20 })),
        t(labels[i], 13, day === today ? "semibold" : "regular", { color: day === today ? INK : GRAY }))];
    })));
}

widget = {
  layout: 2,
  initialState: { log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    log(ctx, args) {
      const k = KINDS[args?.k] ? args.k : "activity", today = todayOf(ctx), key = keyOf(today);
      ctx.state.log[key] = [...(ctx.state.log[key] ?? []).slice(-39), [k, ctx.now]];
      for (const old of Object.keys(ctx.state.log)) if (old < keyOf(today - 13)) delete ctx.state.log[old];
    },
    undo(ctx) { const l = ctx.state.log[keyOf(todayOf(ctx))]; if (l?.length) l.pop(); },
  },
  render(ctx) {
    const f = ctx.family, log = logOf(ctx), e = energyOf(log), n = log.length;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: colorOf(e), color: INK, design: "rounded", lineGap: 3, padding: 4, ...FULL };
    if (f === "small") return VStack({ ...root, spacing: 0 },
      HStack({ align: "top", spacing: 12 }, battery(e, 34, 70),
        VStack({ align: "leading", spacing: 2, ...LEFT }, g("Energy"), pct(e, 28), g(verdictOf(e), 13, { privacy: true }))),
      Spacer({ minLength: 8 }),
      HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, mainBtn("activity"), undo(n)));
    if (f === "medium") return HStack({ ...root, align: "top", spacing: 16 }, battery(e, 50, 122),
      VStack({ spacing: 0, ...FULL },
        HStack({ align: "top", spacing: 8 },
          VStack({ align: "leading", spacing: 2, ...LEFT }, g("Energy · " + verdictOf(e), 15, { privacy: true }), pct(e, 34)),
          undo(n)),
        Spacer({ minLength: 8 }),
        HStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, ORDER.map(iconBtn))));
    if (f === "extraLarge") return VStack({ ...root, spacing: 16 },
      HStack({ align: "top", spacing: 16, height: 302 }, battery(e, 92, 302), column(ctx, e, log, false)),
      week(ctx, 110));
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 },
      HStack({ align: "top", spacing: 16, ...FULL }, battery(e, 92, 318), column(ctx, e, log, true)),
      week(ctx, 220));
    return HStack({ ...root, align: "top", spacing: 16 }, battery(e, 92, 318), column(ctx, e, log, true));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const e = energyOf(logOf(ctx)); return Gauge({ value: e, min: 0, max: 100, valueLabel: String(e), label: "Energy", style: "circularCapacity", privacy: true }); },
    rectangular: ctx => { const e = energyOf(logOf(ctx)); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("lightning", { font: 14, style: "fill" }), Text("Energy", { font: 15, weight: "semibold" })),
      Text(e + "% · " + verdictOf(e), { font: 15, lineLimit: 1, minScale: 0.6, privacy: true }),
      Progress({ value: e, total: 100, privacy: true })); },
    inline: ctx => Text("Energy " + energyOf(logOf(ctx)) + "%", { privacy: true }),
  },
  control: ctx => ({ title: "Log activity", value: energyOf(logOf(ctx)) + "% energy", icon: "person-simple-run", action: "log", args: { k: "activity" }, privacy: true }),
};
