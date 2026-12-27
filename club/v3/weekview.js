// Coach Tom's "This week" view of one client (Luke, 27 Dec 2026: "It would be cool if he pulls open his coach dashboard
// and looks at my data real time... what about a combined last week of Luke data view?"). One full-width page per
// client: the last 7 days (or the 7 before), from what the dashboard already loads for them (their messages and workout
// reports, Tom's training plans now and earlier, check-ins, form videos). Nothing new is fetched or saved.
//   · Tom's plan days against what was done: done, done on another day (moved), skipped, today.
//   · Every workout in those days, each exercise with each set (weight × reps, RIR), effort, above / below plan, PRs and
//     first times, their notes, pain, and the form videos with the dashboard's own players.
//   · Totals: sessions, sets, total weight moved; their check-in answers and messages from those days.
// Plan completion (F36, same file): planned sessions done in the last 7 days and the last 4 weeks, on each client card.
// Each part has its own switch below: false hides it everywhere, nothing else changes.
(function (g) {
  "use strict";
  var ON_WEEK = true;  // the "Last 7 days" buttons and view
  var ON_RATE = true;  // "Plan done · 7 days 3 of 4 · 4 weeks 11 of 16" on each client card (F36)
  var DAY = 86400000;
  var DOWS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  var R = null;  // plancards.js's plan and report readers (read-only)
  function rd(h) { if (!R && g.HMFPlan) g.HMFPlan(h, { read: function (x) { R = x; } }); return R; }

  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".wk-open{display:block;width:100%;text-align:right;background:rgba(7,14,30,.7);border:1px solid rgba(77,186,255,.35);border-top:0;color:var(--ice);" +
        "font:700 13px var(--body);padding:9px 14px;cursor:pointer}" +
      ".wk-open:hover,.wk-open:focus-visible{background:rgba(77,186,255,.12);outline:none}" +
      ".wk-open.big{text-align:center;border-top:1px solid rgba(77,186,255,.35);font-size:15px;padding:12px}" +
      ".wk-rate{display:block;color:var(--text);font:600 12px/1.5 var(--mono)}.wk-rate i{font-style:normal;color:var(--muted);font-weight:500}" +
      ".wv{display:grid;gap:18px}" +
      ".wv-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px}" +
      ".wv-seg{display:inline-grid;grid-auto-flow:column;border:1px solid var(--gold-dim)}" +
      ".wv-seg button{background:none;border:0;color:var(--muted);padding:10px 14px;font:600 14px var(--body);cursor:pointer;min-height:44px}" +
      ".wv-seg button.on{background:rgba(255,202,87,.16);color:var(--text)}" +
      ".wv-tot{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:10px}" +
      ".wv-tot div{border:1px solid var(--frame-dim);padding:10px 12px;background:rgba(3,5,11,.45)}" +
      ".wv-tot b{display:block;font:700 24px var(--mono);color:var(--text)}.wv-tot span{font:500 11px var(--mono);letter-spacing:.06em;color:var(--muted);text-transform:uppercase}" +
      ".wv-tot .warn b{color:var(--warn)}.wv-tot .ice b{color:var(--ice)}" +
      ".wv-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}" +
      ".wv-day{border:1px solid var(--frame-dim);padding:8px;min-height:92px;background:rgba(3,5,11,.35);display:flex;flex-direction:column;gap:5px}" +
      ".wv-day.today{border-color:var(--gold)}" +
      ".wv-day h4{margin:0;font:700 12px var(--mono);letter-spacing:.04em;color:var(--muted)}.wv-day.today h4{color:var(--gold)}" +
      ".wv-chip{font:600 12px/1.35 var(--body);padding:4px 6px;border:1px solid var(--frame-dim);color:var(--text)}" +
      ".wv-chip small{display:block;font:500 11px var(--mono);color:var(--muted)}.wv-chip.wv-done small{color:var(--muted)}" +
      ".wv-chip.wv-done{border-color:rgba(95,237,187,.6);color:var(--done)}.wv-chip.wv-moved{border-color:var(--gold-dim);color:var(--gold)}" +
      ".wv-chip.wv-skip{border-color:rgba(255,85,104,.5);color:var(--warn)}.wv-chip.wv-wait{border-style:dashed;color:var(--muted)}" +
      ".wv-chip.wv-extra{border-color:var(--frame-dim);color:var(--text)}" +
      ".wv-plan{display:grid;gap:6px;margin:0;padding:0;list-style:none}" +
      ".wv-plan li{display:grid;grid-template-columns:minmax(7rem,12rem) 1fr;gap:10px;padding:7px 0;border-top:1px solid var(--frame-dim);font:400 14px/1.45 var(--body)}" +
      ".wv-plan li:first-child{border-top:0}.wv-plan b{font-weight:700}" +
      ".wv-st{font:700 12px var(--mono);letter-spacing:.04em}.wv-st.wv-done{color:var(--done)}.wv-st.wv-moved{color:var(--gold)}.wv-st.wv-skip{color:var(--warn)}.wv-st.wv-wait{color:var(--muted)}" +
      ".wv-ses{border:1px solid rgba(77,186,255,.3);background:rgba(7,14,30,.55);padding:12px 14px}" +
      ".wv-ses h3{margin:0;font:700 16px var(--body);color:var(--text)}.wv-ses h3 small{font:500 12px var(--mono);color:var(--muted);margin-left:8px}" +
      ".wv-line{margin:6px 0 0;font:400 14px/1.45 var(--body);color:var(--muted)}.wv-line b{color:var(--text);font-weight:600}" +
      ".wv-q{margin:6px 0 0;font:italic 400 14px/1.45 var(--body);color:var(--text);border-left:2px solid var(--gold-dim);padding-left:8px}" +
      ".wv-ex{display:grid;grid-template-columns:1.6rem minmax(9rem,15rem) minmax(0,1fr) 4.6rem;gap:4px 10px;align-items:start;padding:8px 0;border-top:1px solid var(--frame-dim)}" +
      ".wv-ex:first-of-type{border-top:0}.wv-ex.wv-skip{opacity:.6}" +
      ".wv-n{font:700 13px var(--mono);color:var(--muted)}.wv-nm{font:700 14px/1.35 var(--body)}" +
      ".wv-sets{display:flex;flex-wrap:wrap;gap:5px}" +
      ".wv-set{font:600 13px var(--mono);border:1px solid var(--frame-dim);padding:2px 7px;white-space:nowrap}.wv-set i{font-style:normal;color:var(--muted);font-weight:500}" +
      ".wv-eff{font:700 11px var(--mono);letter-spacing:.05em;text-align:right;color:var(--muted)}.wv-eff.hard{color:var(--warn)}.wv-eff.easy{color:var(--done)}" +
      ".wv-fl{grid-column:2 / -1;display:flex;flex-direction:column;gap:3px;font:500 13px/1.4 var(--body)}" +
      ".wv-fl .wv-up{color:var(--gold)}.wv-fl .wv-down{color:var(--ice)}.wv-fl .wv-pr{color:var(--done);font-weight:700}.wv-fl .wv-pain{color:var(--warn);font-weight:600}" +
      ".wv-fl .wv-note{color:var(--text);font-style:italic}.wv-fl .wv-vid{color:var(--ice)}" +
      ".wv-sec h2{margin-bottom:8px}.wv-msg{padding:7px 0;border-top:1px solid var(--frame-dim);font:400 14px/1.45 var(--body);white-space:pre-line;overflow-wrap:anywhere}" +
      ".wv-msg:first-of-type{border-top:0}.wv-msg small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      ".wv-ci{display:grid;grid-template-columns:minmax(8rem,14rem) 1fr;gap:4px 12px;font:400 14px/1.45 var(--body)}.wv-ci dt{color:var(--muted)}.wv-ci dd{margin:0}" +
      "@media (max-width:760px){.wv-days{grid-template-columns:1fr}.wv-day{min-height:0;flex-direction:row;flex-wrap:wrap;align-items:center}" +
        ".wv-day h4{width:5.5rem}.wv-ex{grid-template-columns:1.4rem minmax(0,1fr) 3.8rem}.wv-ex .wv-n,.wv-ex .wv-nm,.wv-ex .wv-eff{grid-row:1}.wv-ex .wv-eff{grid-column:3}.wv-ex .wv-sets{grid-column:2 / -1}" +
        ".wv-plan li{grid-template-columns:1fr}.wv-ci{grid-template-columns:1fr}.wv-ci dd{margin-bottom:6px}}";
    document.head.appendChild(st);
  })();

  // --- Dates ---------------------------------------------------------------------------------------------------------
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  // back 0: today and the 6 days before it (each weekday once); back 1: the 7 days before those.
  function span(back, now) {
    var end = dayStart(now || Date.now()) + DAY - 7 * DAY * (back || 0);
    return { a: end - 7 * DAY, b: end };
  }
  function ms(iso) { var t = Date.parse(iso || ""); return isNaN(t) ? 0 : t; }
  function dShort(t) { return new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); }
  function dDay(t) { return new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" }); }
  function clockOf(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }

  // --- What happened -------------------------------------------------------------------------------------------------
  var CUSTOM = /^\u26A0\uFE0F?\s*CUSTOM WORKOUT\b/;
  // Their workout reports and other training, each with the day it was done (the report's own date), oldest first.
  function sessions(h, it) {
    var r = rd(h);
    return (it.messages || []).filter(function (m) { return m && m.from === "client"; }).map(function (m) {
      var lines = String(m.text || "").split("\n"), custom = CUSTOM.test(lines[0]) && lines.length > 1;
      var text = custom ? lines.slice(1).join("\n") : String(m.text || "");
      var kind = /^📋 WORKOUT REPORT/.test(text) ? "report" : /^✅ TRAINING LOG/.test(text) ? "log" : "";
      if (!kind) return null;
      var at = ms(r ? r.doneAt({ at: m.at, text: text }) : m.at) || ms(m.at);
      var head = text.split("\n")[0], dm = /·\s*([A-Za-z]+)'s plan\b/.exec(head);
      return { it: it, m: m, text: text, kind: kind, custom: custom, at: at, sentAt: ms(m.at), planDay: dm ? dm[1] : "",
        items: kind === "report" && r ? r.reportItems(text) : [] };
    }).filter(Boolean).sort(function (x, y) { return x.at - y.at; });
  }
  // Tom's training plans over time: {text, from, to} (to 0 = still current), oldest first. Texts a Fix replaced aren't here.
  function plans(it) {
    var list = (it.earlier || []).filter(function (p) { return p && p.kind === "training" && !p.fix && p.text; })
      .map(function (p) { return { text: String(p.text), from: ms(p.sent_at), to: ms(p.replaced_at) }; });
    if (it.training && it.training.plan) list.push({ text: String(it.training.plan), from: ms(it.training.sent_at), to: 0, current: true });
    list.sort(function (a, b) { return a.from - b.from; });
    // A plan replaced within 30 minutes (sent again with a fix, 27 Dec 2026) is the same plan: only the later one counts.
    list = list.filter(function (p, i) { var nx = list[i + 1]; return !(nx && nx.from - p.from < SAME_PLAN); });
    list.forEach(function (p, i) { var nx = list[i + 1]; if (nx && (!p.to || p.to > nx.from)) p.to = nx.from; });
    return list;
  }
  var SAME_PLAN = 30 * 60000;
  function liveAt(p, t) { return t >= p.from && (!p.to || t < p.to); }
  function exLines(lines) { return (lines || []).filter(function (l) { return /[a-z]{3}/i.test(l) && !/^\s*(?:rest|take)\b.*\d/i.test(l); }); }
  // Planned sessions in [a, b): one per named day of the plan in effect that day (each weekday falls once in 7 days), or
  // one for a plan without day names (sent in the window, or still open from before it).
  function slots(h, it, a, b, ses) {
    var r = rd(h), out = [];
    if (!r) return out;
    plans(it).forEach(function (p) {
      if (p.from >= b || (p.to && p.to <= a)) return;
      var days = r.planDays(p.text).filter(function (d) { return d.dow >= 0; });
      if (!days.length) {
        var lines = r.planLines(p.text), one = lines.length > 1 ? r.dayLine(lines[0]) : null;
        if (one && one.dow >= 0) days = [{ name: one.name, dow: one.dow, sub: one.sub, lines: one.lines.concat(lines.slice(1)) }];
        else {
          var ex = exLines(lines);
          if (!ex.length) return;
          if (p.from < a) {  // from before the window: only while not yet done (a workout reported while it was the plan)
            var doneBefore = ses.some(function (s) { return s.kind === "report" && !s.custom && s.at < a && liveAt(p, s.at); });
            if (doneBefore) return;
          }
          out.push({ plan: p, day: "", dow: -1, sub: one ? one.name : "", lines: ex, date: Math.max(dayStart(p.from), a), one: true });
          return;
        }
      }
      days.forEach(function (d) {
        for (var t = a; t < b; t += DAY) {
          var dd = new Date(t + DAY / 2);
          if (dd.getDay() !== d.dow) continue;
          var s0 = dayStart(dd.getTime()), s1 = s0 + DAY;
          if (p.from < s1 && (!p.to || p.to > s0)) out.push({ plan: p, day: d.name, dow: d.dow, sub: d.sub, lines: exLines(d.lines), date: s0 });
        }
      });
    });
    // A day two plans both cover (replaced that day): keep the newer plan's slot.
    var seen = {};
    out = out.sort(function (x, y) { return x.date - y.date || y.plan.from - x.plan.from; }).filter(function (s) {
      if (s.one) return true;
      var k = s.date + ":" + s.dow; if (seen[k]) return false; seen[k] = 1; return true;
    });
    return out;
  }
  // How many of these plan lines the report did. A report names each exercise as its card does (exName), "A1 " first in a superset.
  function overlap(r, s, lines) {
    var done = s.items.filter(function (x) { return x.did && x.did !== "not done"; }).map(function (x) { return String(x.name).replace(/^[A-H]\d\s+/, ""); });
    return lines.filter(function (l) { var nm = r.exName ? r.exName(l) : l; return done.some(function (x) { return r.sameEx(x, nm) || r.sameEx(x, l); }); }).length;
  }
  // Each report to at most one planned session: the day it names ("Monday's plan") first, then the most exercises in
  // common (at least half the day's), then the nearest day. Custom workouts and other training never count toward the plan.
  function match(h, sl, ses) {
    var r = rd(h);
    sl.forEach(function (s) { s.by = null; });
    ses.filter(function (s) { return s.kind === "report" && !s.custom; }).forEach(function (s) {
      var best = null, bestScore = 0;
      sl.forEach(function (x) {
        if (x.by) return;
        var named = s.planDay && x.day && s.planDay.toLowerCase() === x.day.toLowerCase() && s.at >= x.plan.from - DAY && (!x.plan.to || s.at < x.plan.to + 7 * DAY);
        // A plan without day names: any workout reported while it was the plan is its session (27 Dec 2026).
        var live = x.one && !s.planDay && liveAt(x.plan, s.at);
        var hit = x.lines.length ? overlap(r, s, x.lines) : 0, need = Math.max(1, Math.ceil(x.lines.length / 2));
        if (!named && !live && hit < need) return;
        var score = (named ? 1000 : 0) + (live ? 500 : 0) + (x.lines.length ? 100 * hit / x.lines.length : 0) - Math.abs(s.at - x.date) / DAY;
        if (score > bestScore || !best) { best = x; bestScore = score; }
      });
      if (best) { best.by = s; s.slot = best; return; }
      // A day of the plan that came before the plan did (sent Wednesday: Monday and Tuesday weren't planned this week), done
      // later anyway ("Tuesday's plan" on Friday): it counts as planned and done, shown as moved to the day it was done.
      var p = plans(s.it).filter(function (q) { return liveAt(q, s.at); })[0];
      if (!p) return;
      var days = r.planDays(p.text).filter(function (d) { return d.dow >= 0; }), d = null;
      if (s.planDay) d = days.filter(function (x) { return x.name.toLowerCase() === s.planDay.toLowerCase(); })[0];
      if (!d) d = days.filter(function (x) { var ls = exLines(x.lines); return ls.length && overlap(r, s, ls) >= Math.max(1, Math.ceil(ls.length / 2)); })[0];
      if (!d || sl.some(function (x) { return x.plan.from === p.from && x.dow === d.dow; })) return;
      var late = { plan: p, day: d.name, dow: d.dow, sub: d.sub, lines: exLines(d.lines), date: dayStart(s.at), late: true, by: s };
      sl.push(late); s.slot = late;
    });
    sl.sort(function (x, y) { return x.date - y.date || x.dow - y.dow; });
  }
  // A plan day's name for Tom: "Tuesday · Leg squat focus", or for a plan without day names (or a day without a focus
  // of its own) its focus from the exercises, grouped as Progress groups them (HMFCanon in plancards.js): the group with
  // the most exercises, warm-ups and cool-downs left out ("Push focus"); no clear leader: "Full body".
  var FOCUS = { push: "Push focus", pull: "Pull focus", legs: "Legs focus", core: "Core focus", cond: "Conditioning" };
  function focusOf(r, lines) {
    var n = {}, total = 0;
    (lines || []).forEach(function (l) {
      if (/^\s*(?:warm[\s-]?up|cool[\s-]?down)\b/i.test(l)) return;
      var nm = r && r.exName ? r.exName(l) : l, gp = g.HMFCanon ? g.HMFCanon(nm).group : "other";
      if (gp === "other") return;
      n[gp] = (n[gp] || 0) + 1; total++;
    });
    var top = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
    if (!top.length) return "Workout";
    return n[top[0]] / total >= 0.5 && (top.length < 2 || n[top[0]] > n[top[1]]) ? FOCUS[top[0]] : "Full body";
  }
  function planFocus(r, x) { return x.focus || (x.focus = focusOf(r, x.lines)); }
  function slotLabel(r, x) { return x.one ? planFocus(r, x) : x.day + " · " + (x.sub || planFocus(r, x)); }
  // The small note under a planned session done on another day.
  function movedNote(x) {
    if (!x.by) return "";
    if (x.late) return "done after your plan came (" + dDay(x.plan.from) + ")";
    if (!x.one && dayStart(x.by.at) !== x.date) return "moved from " + dDay(x.date);
    return "";
  }
  // The 7 days as cards (the view's strip; the tests read it): per day, what was DONE that day, one card per workout
  // (kind "done": a planned session, with a small note when it moved; "extra": outside the plan), then the plan days
  // planned that day and not done ("skip" not done, "wait" today, not logged yet).
  function dayCards(r, sl, ses, sp, now) {
    var out = [];
    for (var t = sp.a; t < sp.b; t += DAY) (function (t0) {
      var cards = [];
      ses.filter(function (s) { return dayStart(s.at) === t0; }).forEach(function (s) {
        var x = s.slot;
        if (x) cards.push({ kind: "done", label: slotLabel(r, x) + " ✓", note: movedNote(x), slot: x, s: s });
        else cards.push({ kind: "extra", label: s.kind === "log" ? logTitle(s) : s.custom ? "Own workout" : "Extra workout",
          note: s.custom ? "not your plan" : s.kind === "log" ? "other training" : "not in your plan", s: s });
      });
      sl.filter(function (x) { return !x.by && x.date === t0; }).forEach(function (x) {
        var st = slotState(x, now);
        cards.push({ kind: st, label: slotLabel(r, x), note: st === "skip" ? "not done" : "not logged yet", slot: x });
      });
      out.push({ t: t0, today: t0 === dayStart(now), cards: cards });
    })(t);
    return out;
  }
  function slotState(x, now) {
    if (x.late) return "moved";
    if (x.by) return dayStart(x.by.at) === x.date || x.one ? "done" : "moved";
    var today = dayStart(now || Date.now());
    return x.date < today ? "skip" : "wait";
  }
  // One window's numbers: planned sessions and how many were done.
  function window_(h, it, a, b, all) {
    var ses = all || sessions(h, it), sl = slots(h, it, a, b, ses), inWin = ses.filter(function (s) { return s.at >= a && s.at < b; });
    match(h, sl, inWin);
    return { slots: sl, ses: inWin, done: sl.filter(function (x) { return x.by; }).length };
  }

  // --- Sets --------------------------------------------------------------------------------------------------------------
  // "95 lb × 7, 8, 5 · RIR 2, 1, 0", "95 lb × 7; 100 lb × 5", "bodyweight × 8, 8", "7, 8, 5 reps", "30, 30 sec each side".
  function setsOf(did) {
    var t = String(did || ""), rir = [], m = /\s·\s*RIR\s+(.+)$/.exec(t), out = [];
    if (m) { rir = m[1].split(/,\s*/); t = t.slice(0, m.index); }
    t = t.trim();
    var kind = /sec each side$/.test(t) ? "each" : /\bsec$/.test(t) ? "sec" : "reps";
    if (/ × /.test(t)) t.split(/;\s*/).forEach(function (grp) {
      var x = /^(\d+(?:\.\d+)?|bodyweight)\s*(lb|kg)?\s*×\s*(.+)$/.exec(grp.trim());
      if (x) x[3].split(/,\s*/).forEach(function (r) { out.push({ w: x[1] === "bodyweight" ? 0 : parseFloat(x[1]), u: x[2] || "lb", r: r.trim() }); });
    });
    else if (/\d\s*×\s*\d/.test(t)) {
      var u = /\bkg\b/.test(t) ? "kg" : "lb";
      (t.match(/\d+(?:\.\d+)?\s*×\s*\d+/g) || []).forEach(function (x) { var p = x.split(/\s*×\s*/); out.push({ w: parseFloat(p[0]), u: u, r: p[1] }); });
    } else if (/^[\d✓.,\s]+(?:reps|sec each side|sec)$/.test(t)) t.replace(/\s*(?:reps|sec each side|sec)$/, "").split(/,\s*/).forEach(function (r) { if (r.trim()) out.push({ w: 0, u: "", r: r.trim() }); });
    out.forEach(function (s, i) { s.rir = rir[i] && rir[i] !== "–" ? rir[i] : ""; });
    return { sets: out, kind: kind };
  }
  function lbs(s) { var n = parseFloat(s.r); return s.w > 0 && n > 0 ? (s.u === "kg" ? s.w * 2.20462 : s.w) * n : 0; }
  // An exercise Tom planned as all-out (AMRAP, to failure, max reps): never above or below plan.
  var ALLOUT = /AMRAP\b|\bmax(?:imum)?\s+(?:set|reps?|effort)\b|\bmax\s+out\b|\b(?:to|till|til|until)\s+(?:complete\s+|total\s+|full\s+)?failure\b|\bas\s+many\s+(?:reps\s+)?as\s+(?:possible|you\s+can)\b/i;
  function allOut(r, name, slot) {
    var line = slot ? slot.lines.filter(function (l) { return r.sameEx(name, l); })[0] : "";
    var t = String(line || name);
    return ALLOUT.test(t) && !/\b(?:last|final)\s+set\b|\bthen\b|\bplus\b|\+/i.test(t);
  }
  // The rest of a report line: effort, note, flags, PR, pain, videos.
  function parts(text) {
    return String(text || "").split("\n").slice(1).map(function (l) { return /^(\d+)\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
      var p = m[2].split(" | "), o = { n: parseInt(m[1], 10), name: p[0], did: p[1] || "", eff: "", note: "", above: "", below: "", pr: "", first: false, pain: "", vids: 0, other: [] };
      p.slice(2).forEach(function (x) {
        if (/^📝 /.test(x)) o.note = x.slice(3); else if (/^⚠ Pain: /.test(x)) o.pain = x.replace(/^⚠ Pain: /, "");
        else if (/^⬆ Above plan: /.test(x)) o.above = x.replace(/^⬆ Above plan: /, ""); else if (/^⬇ Below plan: /.test(x)) o.below = x.replace(/^⬇ Below plan: /, "");
        else if (/^🏆 PR: /.test(x)) o.pr = x.replace(/^🏆 PR: /, ""); else if (/^🆕 First time$/.test(x)) o.first = true;
        else if (/^🎥 \d+ form videos?$/.test(x)) o.vids = parseInt(x.replace(/^🎥 /, ""), 10);
        else if (/^(Easy|Normal|Hard|Right)$/.test(x)) o.eff = x === "Right" ? "Normal" : x; else if (x.trim()) o.other.push(x.trim());
      });
      return o;
    });
  }

  // --- The view ------------------------------------------------------------------------------------------------------
  // o: {it, name, back, setBack(n), close(), video(m) → the dashboard's form-video hooks for one report, or null}
  function view(h, o) {
    var it = o.it, nm = o.name, r = rd(h), now = Date.now(), sp = span(o.back, now), all = sessions(h, it), w = window_(h, it, sp.a, sp.b, all);
    var ses = w.ses, sl = w.slots;
    var reps = ses.filter(function (s) { return s.kind === "report"; }), logs = ses.filter(function (s) { return s.kind === "log"; });
    // Totals.
    var nSets = 0, moved = 0, nPr = 0, nPain = 0, nVid = 0, nEx = 0;
    reps.forEach(function (s) { parts(s.text).forEach(function (x) {
      if (x.did && x.did !== "not done") nEx++;
      var st = setsOf(x.did).sets; nSets += st.length; st.forEach(function (q) { moved += lbs(q); });
      if (x.pr || x.first) nPr++; if (x.pain) nPain++; nVid += x.vids;
    }); });
    var vids = (it.videos || []).filter(function (v) { return v.msg_ids && ses.some(function (s) { return v.msg_ids.indexOf(s.m.id) !== -1; }); });
    if (vids.length > nVid) nVid = vids.length;
    var cis = (it.checkins || []).filter(function (c) { var t = ms(c.at); return t >= sp.a && t < sp.b; });
    var msgs = (it.messages || []).filter(function (m) { var t = ms(m.at); return m.from === "client" && t >= sp.a && t < sp.b && !/^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !CUSTOM.test(m.text || ""); });
    var tot = function (v, label, cls) { return h("div", { class: cls || "" }, [h("b", { text: String(v) }), h("span", { text: label })]); };

    var top = h("div", { class: "wv-top" }, [
      h("div", {}, [h("div", { class: "area", text: o.back ? "The 7 days before" : "Last 7 days" }),
        h("h1", { text: nm + " · " + (o.back ? "the week before" : "this week") }),
        h("p", { class: "sub", text: dShort(sp.a) + " to " + dShort(sp.b - DAY) + (o.back ? "" : " · updates by itself every minute") })]),
      h("div", { class: "wv-seg", role: "group", "aria-label": "Which week" }, [
        h("button", { type: "button", class: o.back ? "" : "on", "aria-pressed": o.back ? "false" : "true", text: "Last 7 days", onclick: function () { o.setBack(0); } }),
        h("button", { type: "button", class: o.back ? "on" : "", "aria-pressed": o.back ? "true" : "false", text: "The 7 days before", onclick: function () { o.setBack(1); } })])]);

    var planned = sl.length;
    var totals = h("div", { class: "wv-tot" }, [
      tot(planned ? w.done + " of " + planned : String(reps.filter(function (s) { return !s.custom; }).length), planned ? "Planned sessions done" : "Workouts"),
      tot(reps.length + logs.length, "Sessions logged"),
      tot(nSets, "Sets"),
      tot(moved ? Math.round(moved).toLocaleString("en-US") + " lb" : "–", "Total weight moved"),
      tot(nPr, "PRs and firsts"),
      tot(nPain, "Pain notes", nPain ? "warn" : ""),
      tot(nVid, "Form videos", nVid ? "ice" : "")]);

    // The 7 days, each with Tom's plan day (if any) and what was done.
    // The 7 days: what was DONE each day, one card per workout on the day it was done (Luke, 27 Dec 2026: a plan day done
    // on another day showed on both days and read as two workouts). Green = a planned session done, with a small note when
    // it moved; plan days not done stay where they were planned; workouts outside the plan in a neutral colour.
    var days = dayCards(r, sl, ses, sp, now).map(function (d) {
      return h("div", { class: "wv-day" + (d.today ? " today" : "") }, [h("h4", { text: dDay(d.t) + (d.today ? " · today" : "") })].concat(d.cards.map(function (c) {
        return h("div", { class: "wv-chip wv-" + c.kind }, [c.label, c.note ? h("small", { text: c.note }) : null]); })));
    });

    // Tom's plan, day by day.
    var planBox = null;
    if (sl.length) {
      var changed = plans(it).filter(function (p) { return p.from >= sp.a && p.from < sp.b; });
      planBox = h("div", { class: "win wv-sec" }, [h("h2", { text: "YOUR PLAN AGAINST WHAT " + nm.toUpperCase() + " DID" }),
        h("ul", { class: "wv-plan" }, sl.map(function (x) {
          var st = slotState(x, now), mv = movedNote(x);
          var said = x.by ? "✓ Done " + dShort(x.by.at) : st === "skip" ? "Not done" : "Today · not logged yet";
          return h("li", {}, [h("span", {}, [h("b", { text: x.one ? planFocus(r, x) : x.day + (x.late ? "" : " " + dDay(x.date).replace(/^\w+\s/, "")) }),
              h("span", { class: "note", text: " · " + (x.one ? "plan of " + dShort(x.plan.from) : x.sub || planFocus(r, x)) })]),
            h("span", {}, [h("span", { class: "wv-st wv-" + (x.by ? "done" : st), text: said }),
              h("span", { class: "note", style: "display:block", text: (mv ? mv + " · " : "") + (x.by ? x.by.items.filter(function (y) { return y.did && y.did !== "not done"; }).length + " of " + x.by.items.length + " exercises done"
                : x.lines.length + (x.lines.length === 1 ? " exercise" : " exercises")) })])]);
        })),
        changed.length ? h("p", { class: "note", style: "margin:8px 0 0", text: (changed.length === 1 ? "New plan sent " : "New plans sent ") + changed.map(function (p) { return dShort(p.from); }).join(", ") + "." } ) : null]);
    } else planBox = h("p", { class: "note", style: "margin:0", text: it.training ? "Your plan has no set days for these dates, so each workout is listed as it came." : "No training plan sent yet." });

    // Every session, oldest first.
    var detail = ses.length ? ses.map(function (s) { return s.kind === "log" ? logCard(h, s) : sessionCard(h, r, s, o); })
      : [h("p", { class: "note", style: "margin:0", text: "No workouts logged in these 7 days." })];

    var ciBox = cis.length ? h("div", { class: "win wv-sec" }, [h("h2", { text: "CHECK-IN" + (cis.length > 1 ? "S" : "") })].concat(cis.map(function (c) {
      return h("div", {}, [h("p", { class: "note", style: "margin:0 0 6px", text: dShort(ms(c.at)) }),
        h("dl", { class: "wv-ci" }, [].concat.apply([], (c.answers || []).filter(function (a) { return a && String(a.a == null ? "" : a.a).trim(); }).map(function (a) {
          return [h("dt", { text: a.q || a.id }), h("dd", { text: String(a.a) + (a.unit ? " " + a.unit : "") + (a.kind === "scale" ? " of 5" : "") })]; })))]);
    }))) : null;
    var msgBox = msgs.length ? h("div", { class: "win wv-sec" }, [h("h2", { text: "THEIR MESSAGES" })].concat(msgs.slice(-12).map(function (m) {
      return h("div", { class: "wv-msg" }, [m.text, h("small", { text: dShort(ms(m.at)) + ", " + clockOf(ms(m.at)) })]); }))) : null;

    return h("div", { class: "wv" }, [
      h("button", { type: "button", class: "back", text: o.backLabel || "← Back", onclick: o.close }),
      top, totals,
      h("div", { class: "wv-days", "aria-label": "The seven days" }, days),
      planBox,
      h("div", { class: "win wv-sec" }, [h("h2", { text: "EVERY WORKOUT · " + ses.length })].concat(detail.map(function (d) { return h("div", { style: "margin-top:10px" }, [d]); }))),
      ciBox, msgBox,
      h("p", { class: "note", style: "margin:0", text: "From " + nm + "'s workout reports, check-ins and messages. Weights are in lb." })]);
  }
  function logTitle(s) { var p = s.text.split("\n")[0].replace(/^✅\s*TRAINING LOG\s*·\s*/, "").split(" · "); return (p[1] || p[0] || "Training").slice(0, 30); }
  function logCard(h, s) {
    var lines = s.text.split("\n"), head = lines[0].replace(/^✅\s*/, "");
    return h("div", { class: "wv-ses" }, [h("h3", {}, [dShort(s.at), h("small", { text: "Other training" })]), h("p", { class: "wv-line", text: head })]
      .concat(lines.slice(1).filter(function (l) { return l.trim(); }).map(function (l) { var q = /^"(.*)"$/.exec(l); return q ? h("p", { class: "wv-q", text: "“" + q[1] + "”" }) : h("p", { class: "wv-line", text: l }); })));
  }
  function sessionCard(h, r, s, o) {
    var lines = s.text.split("\n"), head = lines[0], x = s.slot, hooks = o.video ? o.video(s.m) : null;
    var what = s.custom ? "Their own workout · not your plan" : x ? (x.one ? planFocus(r, x) + " · plan of " + dDay(x.plan.from) : slotLabel(r, x)) + (movedNote(x) ? " · " + movedNote(x) : "") : s.planDay ? s.planDay + "'s plan" : "Not matched to a plan day";
    var kids = [h("h3", {}, [dShort(s.at), h("small", { text: what })])];
    if (dayStart(s.sentAt) !== dayStart(s.at)) kids.push(h("p", { class: "wv-line", text: "Sent " + dShort(s.sentAt) + ", " + clockOf(s.sentAt) }));
    lines.slice(1).forEach(function (l) {
      if (/^(Sleep|Energy): /.test(l)) kids.push(h("p", { class: "wv-line" }, [h("b", { text: "Coming in · " }), l]));
      var q = /^Before: "(.*)"$/.exec(l); if (q) kids.push(h("p", { class: "wv-q", text: "Before: “" + q[1] + "”" }));
    });
    parts(s.text).forEach(function (e) {
      var skip = !e.did || e.did === "not done", st = setsOf(e.did), fl = [], ao = allOut(r, e.name, x);
      var sets = skip ? [h("span", { class: "wv-set", text: "not done" })] : st.sets.length ? st.sets.map(function (q, i) {
        var main = (q.w > 0 ? q.w + " " + q.u + " × " : "") + q.r + (st.kind === "reps" ? (q.w > 0 ? "" : " reps") : st.kind === "each" ? " sec each side" : " sec");
        return h("span", { class: "wv-set", title: "Set " + (i + 1) }, [main, q.rir ? h("i", { text: " · RIR " + q.rir }) : null]);
      }) : [h("span", { class: "wv-set", text: e.did })];
      if (e.above && !ao) fl.push(h("span", { class: "wv-up", text: "⬆ Above plan: " + e.above }));
      if (e.below && !ao) fl.push(h("span", { class: "wv-down", text: "⬇ Below plan: " + e.below }));
      if (e.pr) fl.push(h("span", { class: "wv-pr", text: "🏆 PR · " + e.pr })); else if (e.first) fl.push(h("span", { class: "wv-pr", text: "🆕 First time" }));
      if (e.pain) fl.push(h("span", { class: "wv-pain", text: "⚠ Pain: " + e.pain }));
      if (e.note) fl.push(h("span", { class: "wv-note", text: "“" + e.note + "”" }));
      if (e.other.length) fl.push(h("span", { class: "wv-note", text: e.other.join(" · ") }));
      if (e.vids) fl.push((hooks && hooks.videoBox && hooks.videoBox(e.n, e.vids, e.name, e.did)) || h("span", { class: "wv-vid", text: "🎥 " + e.vids + " form video" + (e.vids === 1 ? "" : "s") + " (no longer kept)" }));
      kids.push(h("div", { class: "wv-ex" + (skip ? " wv-skip" : "") }, [h("span", { class: "wv-n", text: String(e.n) }), h("span", { class: "wv-nm", text: e.name }),
        h("span", { class: "wv-sets" }, sets), h("span", { class: "wv-eff " + e.eff.toLowerCase(), text: e.eff.toUpperCase() }),
        fl.length ? h("div", { class: "wv-fl" }, fl) : null]));
    });
    lines.slice(1).forEach(function (l) {
      if (/^Overall: /.test(l)) kids.push(h("p", { class: "wv-line" }, [h("b", { text: "Overall · " }), l.replace(/^Overall: /, "")]));
      var q = /^After: "(.*)"$/.exec(l); if (q) kids.push(h("p", { class: "wv-q", text: "After: “" + q[1] + "”" }));
    });
    return h("div", { class: "wv-ses" }, kids);
  }

  // --- Buttons and the plan-completion line ----------------------------------------------------------------------------
  function openBtn(h, name, go, big) {
    if (!ON_WEEK) return null;
    return h("button", { type: "button", class: "wk-open" + (big ? " big" : ""), "aria-label": "Last 7 days for " + name, text: big ? "📅 Last 7 days · everything in one view" : "📅 Last 7 days ▸", onclick: go });
  }
  function rateOf(h, it, now) {
    var all = sessions(h, it), a7 = span(0, now), a28 = { a: a7.b - 28 * DAY, b: a7.b };
    var w7 = window_(h, it, a7.a, a7.b, all), w28 = window_(h, it, a28.a, a28.b, all);
    return { d7: w7.done, t7: w7.slots.length, d28: w28.done, t28: w28.slots.length };
  }
  function rate(h, it) {
    if (!ON_RATE || !it.training || !rd(h)) return null;
    var x = rateOf(h, it);
    if (!x.t28) return null;
    return h("span", { class: "wk-rate", title: "Planned sessions done" }, [h("i", { text: "Plan done · " }), "7 days " + x.d7 + " of " + x.t7,
      h("i", { text: " · " }), "4 weeks " + x.d28 + " of " + x.t28]);
  }

  g.HMFWeek = { on: function () { return ON_WEEK; }, view: view, openBtn: openBtn, rate: rate,
    _t: { dayCards: dayCards, focusOf: focusOf, slotLabel: slotLabel, span: span, setsOf: setsOf, slots: slots, sessions: sessions, match: match, window: window_, rateOf: rateOf, parts: parts, plans: plans, allOut: allOut } };
})(window);
