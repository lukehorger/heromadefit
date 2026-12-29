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
  var ON_RATE = true;  // "This week: 3 workouts · 3 of 4 planned days done" and the last 4 weeks, on each client card (F36, D53)
  var ON_ONE_RATE = true;  // with the line above, the card's older "This week 4 of 4" pill goes (only "pain noted" stays)
  var ON_NO_BOOKINGS = true;  // "Their messages" leaves out the "📅 Booked a call / Cancelled our call" lines
  var DAY = 86400000;
  var DOWS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  var R = null;  // plancards.js's plan and report readers (read-only)
  function rd(h) { if (!R && g.HMFPlan) g.HMFPlan(h, { read: function (x) { R = x; } }); return R; }

  // D47 (27 Dec 2026): the report card's colours (plancards.js wr-tag, wr-ex): effort Easy ice, Normal green, Hard gold;
  // above plan and PRs gold, below plan and first times ice; a plan day not done ice. Red is for pain only.
  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".wk-open{display:block;width:100%;text-align:right;background:rgba(7,14,30,.7);border:1px solid rgba(77,186,255,.35);border-top:0;color:var(--ice);" +
        "font:700 13px var(--body);padding:9px 14px;cursor:pointer}" +
      ".wk-open:hover,.wk-open:focus-visible{background:rgba(77,186,255,.12);outline:none}" +
      ".wk-open.big{text-align:center;border-top:1px solid rgba(77,186,255,.35);font-size:15px;padding:12px}" +
      ".wk-rate{display:block;color:var(--text);font:600 12px/1.5 var(--mono)}.wk-rate i{font-style:normal;color:var(--muted);font-weight:500}.wk-rate .wk-rl{display:block}" +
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
      ".wv-chip.wv-skip{border-color:rgba(178,227,255,.55);color:var(--ice)}.wv-chip.wv-wait{border-style:dashed;color:var(--muted)}" +
      ".wv-chip.wv-extra{border-color:var(--frame-dim);color:var(--text)}" +
      ".wv-plan{display:grid;gap:6px;margin:0;padding:0;list-style:none}" +
      ".wv-plan li{display:grid;grid-template-columns:minmax(7rem,12rem) 1fr;gap:10px;padding:7px 0;border-top:1px solid var(--frame-dim);font:400 14px/1.45 var(--body)}" +
      ".wv-plan li:first-child{border-top:0}.wv-plan b{font-weight:700}" +
      ".wv-st{font:700 12px var(--mono);letter-spacing:.04em}.wv-st.wv-done{color:var(--done)}.wv-st.wv-moved{color:var(--gold)}.wv-st.wv-skip{color:var(--ice)}.wv-st.wv-wait{color:var(--muted)}" +
      ".wv-ses{border:1px solid rgba(77,186,255,.3);background:rgba(7,14,30,.55);padding:12px 14px}" +
      ".wv-ses h3{margin:0;font:700 16px var(--body);color:var(--text)}.wv-ses h3 small{font:500 12px var(--mono);color:var(--muted);margin-left:8px}" +
      ".wv-line{margin:6px 0 0;font:400 14px/1.45 var(--body);color:var(--muted)}.wv-line b{color:var(--text);font-weight:600}" +
      ".wv-q{margin:6px 0 0;font:italic 400 14px/1.45 var(--body);color:var(--text);border-left:2px solid var(--gold-dim);padding-left:8px}" +
      ".wv-ex{display:grid;grid-template-columns:1.6rem minmax(9rem,15rem) minmax(0,1fr) 4.6rem;gap:4px 10px;align-items:start;padding:8px 0;border-top:1px solid var(--frame-dim)}" +
      ".wv-ex:first-of-type{border-top:0}.wv-ex.wv-skip{opacity:.6}" +
      ".wv-n{font:700 13px var(--mono);color:var(--muted)}.wv-nm{font:700 14px/1.35 var(--body)}" +
      ".wv-sets{display:flex;flex-wrap:wrap;gap:5px}" +
      ".wv-set{font:600 13px var(--mono);border:1px solid var(--frame-dim);padding:2px 7px;white-space:nowrap}.wv-set i{font-style:normal;color:var(--muted);font-weight:500}" +
      ".wv-eff{font:700 11px var(--mono);letter-spacing:.05em;text-align:right;color:var(--muted)}.wv-eff.easy{color:var(--ice)}.wv-eff.normal{color:var(--done)}.wv-eff.hard{color:var(--gold)}" +
      ".wv-fl{grid-column:2 / -1;display:flex;flex-direction:column;gap:3px;font:500 13px/1.4 var(--body)}" +
      ".wv-fl .wv-up{color:var(--gold)}.wv-fl .wv-down{color:var(--ice)}.wv-fl .wv-pr{color:var(--gold);font-weight:700}.wv-fl .wv-pr.wv-first{color:var(--ice)}.wv-fl .wv-pain{color:var(--warn);font-weight:600}" +
      ".wv-fl .wv-note{color:var(--text);font-style:italic}.wv-fl .wv-vid{color:var(--ice)}" +
      ".wv-sec h2{margin-bottom:8px}.wv-msg{padding:7px 0;border-top:1px solid var(--frame-dim);font:400 14px/1.45 var(--body);white-space:pre-line;overflow-wrap:anywhere}" +
      ".wv-msg:first-of-type{border-top:0}.wv-msg small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      ".wv-ci{display:grid;grid-template-columns:minmax(8rem,14rem) 1fr;gap:4px 12px;font:400 14px/1.45 var(--body)}.wv-ci dt{color:var(--muted)}.wv-ci dd{margin:0}" +
      ".wv-pick{display:grid;gap:8px;justify-items:end}.wv-seg{grid-auto-flow:column}.wv-seg button:disabled{opacity:.4;cursor:default}" +
      ".wv-dates{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;font:600 13px var(--body);color:var(--muted)}" +
      ".wv-dates input{background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:8px;font:500 14px var(--mono);color-scheme:dark}" +
      ".wv-scroll{overflow-x:auto}.wv-tab{width:100%;border-collapse:collapse;font:500 14px var(--mono)}" +
      ".wv-tab th{text-align:left;font:700 11px var(--mono);letter-spacing:.06em;color:var(--muted);text-transform:uppercase;padding:6px 10px 6px 0;border-bottom:1px solid var(--frame-dim)}" +
      ".wv-tab td{padding:8px 10px 8px 0;border-bottom:1px solid rgba(77,186,255,.12);white-space:nowrap}.wv-tab td.wv-ok{color:var(--done)}.wv-tab td.wv-bad{color:var(--warn)}" +
      ".wv-cal{display:grid;gap:4px;max-width:34rem}.wv-cal-row{display:grid;grid-template-columns:4.2rem repeat(7,minmax(0,1fr));gap:4px;align-items:center}" +
      ".wv-cal-row.head span{font:700 11px var(--mono);color:var(--muted);text-align:center}.wv-cal-w{font:600 11px var(--mono);color:var(--muted)}" +
      ".wv-cal-d{display:flex;flex-direction:column;align-items:center;gap:2px;padding:5px 0;border:1px solid rgba(77,186,255,.12)}.wv-cal-d.out{opacity:.25}" +
      ".wv-cal-d small{font:500 10px var(--mono);color:var(--muted)}" +
      ".wv-cal-d i,.wv-key{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:middle}.wv-cal-d i.dot,.wv-key.dot{background:var(--done)}" +
      ".wv-cal-d i.miss,.wv-key.miss{border:2px solid var(--ice);width:8px;height:8px}" +
      ".wv-prog{list-style:none;margin:0;padding:0;display:grid;gap:4px}.wv-prog li{display:grid;grid-template-columns:minmax(10rem,16rem) 1fr auto;gap:10px;padding:7px 0;border-top:1px solid var(--frame-dim);font:500 14px var(--mono)}" +
      ".wv-prog li:first-child{border-top:0}.wv-prog b{font:700 14px var(--body)}.wv-prog .up{color:var(--done)}.wv-prog .down{color:var(--ice)}.wv-prog small{color:var(--muted);font:500 11px var(--mono)}" +
      ".wv>*{min-width:0}.wv-once{margin:6px 0 0;font:400 14px/1.6 var(--body);color:var(--text)}.wv-once b{font:700 11px var(--mono);letter-spacing:.06em;color:var(--muted)}" +
      ".wv-pre{opacity:.55}.wv-chip.wv-planned{border-style:dashed;color:var(--muted)}.wv-day.wv-future h4{opacity:.45}" +
      ".wv-call{margin:2px 0;padding-top:4px;border-top:2px dashed var(--gold);font:700 11px/1.35 var(--mono);color:var(--gold)}" +
      ".wv-day.wv-callday{border-left:2px dashed var(--gold)}" +
      ".wv-prenote{margin:-8px 0 0;font:500 12px var(--mono);color:var(--muted)}.wv-presub{margin:12px 0 4px;font:700 11px var(--mono);letter-spacing:.08em;color:var(--muted);text-transform:uppercase}" +
      ".wv-wk{margin-top:10px}.wv-wk>summary{cursor:pointer;font:700 13px var(--mono);color:var(--ice);padding:6px 0}" +
      "@media (max-width:760px){.wv-pick{justify-items:stretch}.wv-seg{grid-auto-flow:row;grid-template-columns:repeat(2,1fr)}.wv-seg button:last-child{grid-column:1 / -1}" +
        ".wv-prog li{grid-template-columns:1fr auto}.wv-prog li span{grid-column:1 / -1;grid-row:2}}" +
      "@media (max-width:760px){.wv-days{grid-template-columns:1fr}.wv-day{min-height:0;flex-direction:row;flex-wrap:wrap;align-items:center}" +
        ".wv-day h4{width:5.5rem}.wv-ex{grid-template-columns:1.4rem minmax(0,1fr) 3.8rem}.wv-ex .wv-n,.wv-ex .wv-nm,.wv-ex .wv-eff{grid-row:1}.wv-ex .wv-eff{grid-column:3}.wv-ex .wv-sets{grid-column:2 / -1}" +
        ".wv-plan li{grid-template-columns:1fr}.wv-ci{grid-template-columns:1fr}.wv-ci dd{margin-bottom:6px}}";
    document.head.appendChild(st);
  })();

  // --- Dates ---------------------------------------------------------------------------------------------------------
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function weekOf(t) { var d = new Date(dayStart(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }  // its Monday
  function addDays(t, n) { var d = new Date(t); d.setDate(d.getDate() + n); return dayStart(d.getTime()); }
  // back 0: today and the 6 days before it (each weekday once); back 1: the 7 days before those.
  function span(back, now) {
    var end = dayStart(now || Date.now()) + DAY - 7 * DAY * (back || 0);
    return { a: end - 7 * DAY, b: end };
  }
  function ms(iso) { var t = Date.parse(iso || ""); return isNaN(t) ? 0 : t; }
  // R1-5: the dashboard's one date style (coach.html day(): "Sat, Dec 26"); dDay is the same ("Mon 21" before).
  function dShort(t) { return new Date(t).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }); }
  function dDay(t) { return dShort(t); }
  // R4-10 (27 Dec 2026): "New plans sent Mon, Dec 28." once per date (two plans the same day repeated it); plan or plans
  // by the number of plans.
  function sentNote(ps) {
    var ds = []; ps.forEach(function (p) { var d = dShort(p.from); if (ds.indexOf(d) === -1) ds.push(d); });
    return (ps.length === 1 ? "New plan sent " : "New plans sent ") + ds.join(", ") + ".";
  }
  function clockOf(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }


  // --- Which days (Luke, 27 Dec 2026: "the default can be last 7 days and then 4 weeks before, but maybe he also has
  // other custom time ranges") -------------------------------------------------------------------------------------------
  // Since last call · This week (Monday to today) · Last week (Monday to Sunday) · Last 4 weeks · Custom (up to 12 weeks).
  // The first time: since their last call with Tom if it was in the last 21 days, else last week early in the week (Mon to
  // Wed) and this week later. Tom's last pick is kept in this browser ("hmf-wv-range", no client in it).
  var RANGE_KEY = "hmf-wv-range", MAX_CUSTOM = 84, CALL_DAYS = 21, SHORT_DAYS = 10;
  var MONS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  var BOOKED = /^📅 Booked a call: [A-Za-z]{3} (\d{1,2}) ([A-Za-z]{3}), (\d{1,2}):(\d{2}) ?(AM|PM)/i, CANCELLED = /^📅 Cancelled our call on [A-Za-z]{3} (\d{1,2}) ([A-Za-z]{3}), (\d{1,2}):(\d{2}) ?(AM|PM)/i;
  function callAt(m, x) {
    var mi = MONS.indexOf(x[2].toLowerCase()), sent = new Date(m.at);
    if (mi < 0 || isNaN(sent)) return 0;
    var d = new Date(sent.getFullYear(), mi, +x[1], (+x[3] % 12) + (/pm/i.test(x[5]) ? 12 : 0), +x[4]);
    if (d.getTime() < sent.getTime() - 60 * DAY) d.setFullYear(d.getFullYear() + 1);  // booked in December for January
    return d.getTime();
  }
  // Their last call with Tom before now. D29 (27 Dec 2026): the script sends their past calls that went ahead (it.calls:
  // not cancelled, not declined, exact times), so a declined call never counts and the time is the same in every time
  // zone. From an older script (no it.calls): the "📅 Booked a call" lines in their messages, less the cancelled ones.
  function lastCall(it, now) {
    if (Array.isArray(it.calls)) {
      return it.calls.map(function (c) { return ms(c && c.start); }).filter(function (t) { return t && t < now; }).sort(function (a, b) { return b - a; })[0] || 0;
    }
    var booked = {};
    (it.messages || []).filter(function (m) { return m && m.from === "client"; }).forEach(function (m) {
      var b = BOOKED.exec(m.text || ""), c = CANCELLED.exec(m.text || "");
      if (b) { var t = callAt(m, b); if (t) booked[t] = 1; }
      if (c) { var u = callAt(m, c); if (u) delete booked[u]; }
    });
    var past = Object.keys(booked).map(Number).filter(function (t) { return t < now; }).sort(function (a, b) { return b - a; });
    return past[0] || 0;
  }
  var picked = null;
  function savedPick() {
    if (picked) return picked;
    try { var x = JSON.parse(localStorage.getItem(RANGE_KEY) || "null"); if (x && /^(since|week|last|4w|custom)$/.test(x.kind)) picked = x; } catch (e) {}
    return picked;
  }
  function savePick(x) { picked = x; try { localStorage.setItem(RANGE_KEY, JSON.stringify(x)); } catch (e) {} }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function fromYmd(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; }
  function dayMonth(t) { return new Date(t).toLocaleDateString("en-US", { day: "numeric", month: "short" }); }  // "Dec 21"
  // → {kind, a, b (end, exclusive), area, title, call}
  function rangeOf(it, now, want) {
    var today = dayStart(now), end = addDays(today, 1), mon = weekOf(now), call = lastCall(it, now);
    var x = want || savedPick() || {};
    var kind = x.kind || (call && now - call <= CALL_DAYS * DAY ? "since" : new Date(now).getDay() >= 1 && new Date(now).getDay() <= 3 ? "last" : "week");
    if (kind === "since" && !call) kind = new Date(now).getDay() >= 1 && new Date(now).getDay() <= 3 ? "last" : "week";
    if (kind === "since") return { kind: kind, a: call, b: end, call: call, area: "Since your last call", title: "since your call on " + dShort(call) };
    if (kind === "last") return { kind: kind, a: addDays(mon, -7), b: mon, call: call, area: "Last week", title: "last week" };
    if (kind === "4w") return { kind: kind, a: addDays(mon, -21), b: end, call: call, area: "Last 4 weeks", title: "last 4 weeks" };
    if (kind === "custom") {
      var a = fromYmd(x.from) || addDays(today, -13), bb = fromYmd(x.to) || today;
      if (bb < a) { var tmp = a; a = bb; bb = tmp; }
      bb = Math.min(addDays(bb, 1), end); if (bb <= a) bb = addDays(a, 1);
      if (bb - a > MAX_CUSTOM * DAY) a = addDays(bb, -MAX_CUSTOM);
      var last = addDays(bb, -1), same = new Date(a).getMonth() === new Date(last).getMonth() && new Date(a).getFullYear() === new Date(last).getFullYear();
      return { kind: kind, a: a, b: bb, call: call, area: "Your dates", title: a === last ? dayMonth(a) : same ? dayMonth(a) + "–" + new Date(last).getDate() : dayMonth(a) + " – " + dayMonth(last) };
    }
    return { kind: "week", a: mon, b: end, call: call, area: "This week", title: "this week" };
  }

  // --- What happened -------------------------------------------------------------------------------------------------
  var CUSTOM = /^\u26A0\uFE0F?\s*CUSTOM WORKOUT\b/;
  // A report a later "Send an update" replaced isn't another workout (D19, plancards.js latestReports).
  function latest(msgs) { return g.HMFPlan && g.HMFPlan.latestReports ? g.HMFPlan.latestReports(msgs || []) : (msgs || []); }
  // Their workout reports and other training, each with the day it was done (the report's own date), oldest first.
  function sessions(h, it) {
    var r = rd(h);
    return latest(it.messages).filter(function (m) { return m && m.from === "client"; }).map(function (m) {
      var lines = String(m.text || "").split("\n"), custom = CUSTOM.test(lines[0]) && lines.length > 1;
      var text = custom ? lines.slice(1).join("\n") : String(m.text || "");
      var kind = /^📋 WORKOUT REPORT/.test(text) ? "report" : /^✅ TRAINING LOG/.test(text) ? "log" : "";
      if (!kind) return null;
      var at = ms(r ? r.doneAt({ at: m.at, text: text }) : m.at) || ms(m.at);
      var head = text.split("\n")[0], dm = /·\s*([A-Za-z]+)'s plan\b/.exec(head);
      var items = kind === "report" && r ? r.reportItems(text) : [];
      // R11-16 (28 Dec 2026): a report with every exercise "not done" and nothing else said (no note, pain or words after) is
      // no workout: one tap on an empty day (Tom had sent a new plan the same day) counted as one and filled the day.
      // R12-21: plancards.js's one test (emptyReport), so every count agrees; the same rule here without it.
      if (kind === "report" && (r && r.emptyReport ? r.emptyReport(text) : items.length && items.every(function (x) { return x.did === "not done" && !x.pain && !x.note; }) && !/^(?:After|Before): /m.test(text))) return null;
      // R13-8 (28 Dec 2026): a report with no exercise done that still says something (pain, a note, words after: "0 of 4 done
      // · 1 pain") is listed (its card, Their messages, Needs a look) but is no workout: it fills no plan day and no count.
      var noWork = kind === "report" && (r && r.noWork ? r.noWork(text) : items.length > 0 && items.every(function (x) { return x.did === "not done"; }));  // R17-5: plancards' one test
      return { it: it, m: m, text: text, kind: kind, custom: custom, at: at, sentAt: ms(m.at), planDay: dm ? dm[1] : "", items: items, noWork: noWork };
    }).filter(Boolean).sort(function (x, y) { return x.at - y.at; });
  }
  // Tom's training plans over time: {text, from, to} (to 0 = still current), oldest first. Texts a Fix replaced aren't here.
  function plans(it) {
    var list = (it.earlier || []).filter(function (p) { return p && p.kind === "training" && !p.fix && p.text; })
      .map(function (p) { return { text: String(p.text), from: ms(p.sent_at), to: ms(p.replaced_at) }; });
    if (it.training && it.training.plan) list.push({ text: String(it.training.plan), from: ms(it.training.sent_at), to: 0, current: true, fixedAt: ms(it.training.fixed_at) });  // R17-3: fixedAt
    list.sort(function (a, b) { return a.from - b.from; });
    // A plan replaced within 30 minutes (sent again with a fix, 27 Dec 2026) is the same plan: only the later one counts.
    list = list.filter(function (p, i) { var nx = list[i + 1]; return !(nx && nx.from - p.from < SAME_PLAN); });
    list.forEach(function (p, i) { var nx = list[i + 1]; if (nx && (!p.to || p.to > nx.from)) p.to = nx.from; });
    return list;
  }
  var SAME_PLAN = 30 * 60000;
  function liveAt(p, t) { return t >= p.from && (!p.to || t < p.to); }
  // D3 (27 Dec 2026): a plan without weekday names that is more than one session ("Day 1 / Day 2 / Day 3", "Workout A /
  // Workout B") or a weekly target ("do this 3 times a week") has no planned days to count: one workout read as the whole
  // week ("1 of 1"), or "0 of 0". Such a plan gives no slots; Tom sees the workouts logged instead. (Later: read "Day N"
  // as sessions and "x times a week" as a weekly target.) A single workout without day names still counts once.
  var SESSION_HEAD = /^\s*(?:day|session|workout)\s*(?:\d{1,2}|one|two|three|four|five|six|seven|[a-f])\b/i;
  var PER_WEEK = /\b(?:\d|one|two|three|four|five|six|seven)\s*(?:x|times|days|sessions|workouts)\s*(?:a|per|each|every|this)\s+week\b|\b(?:once|twice)\s+(?:a|per|each|every)\s+week\b/i;
  function unscheduled(r, text) {
    return r.planLines(text).filter(function (l) { return SESSION_HEAD.test(l); }).length >= 2 || PER_WEEK.test(String(text || ""));
  }
  // R8-8 (27 Dec 2026): a rest line is told apart by the client page's own test (plancards.js restLine, through
  // HMFPlanRest.line), so "Take a 16kg kettlebell and do 20 swings, rest 60 seconds" stays an exercise here as on the page.
  // (The older wide rule only where plancards.js isn't loaded.)
  function restLine(l) { var hr = g.HMFPlanRest; return hr && hr.line ? !!hr.line(l) : /^\s*(?:rest|take)\b.*\d/i.test(l); }
  // R17-13 (28 Dec 2026): a slot's exercises as the client's page counts its cards (plancards.js layout: Tom's notes and
  // headings out, a one-line superset as its parts), for the "N exercises" label; its lines when plancards.js isn't there.
  function exCount(r, x) { var ls = (x && x.lines) || []; return r && r.cards ? r.cards(ls) : ls.length; }
  function exLines(lines) { return (lines || []).filter(function (l) { return /[a-z]{3}/i.test(l) && !restLine(l); }); }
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
        else if (unscheduled(r, p.text)) return;  // D3: sessions without days, or a weekly target: nothing to count as planned
        else {
          var ex = exLines(lines);
          if (!ex.length) return;
          // R1-14: replaced before a workout was logged on it: never due, never missed (the newer plan takes over).
          if (p.to && !ses.some(function (s) { return s.kind === "report" && !s.custom && !s.noWork && liveAt(p, s.at); })) return;
          if (p.from < a) {  // from before the window: only while not yet done (a workout reported while it was the plan)
            var doneBefore = ses.some(function (s) { return s.kind === "report" && !s.custom && !s.noWork && s.at < a && liveAt(p, s.at); });
            if (doneBefore) return;
          }
          out.push({ plan: p, day: "", dow: -1, sub: one ? one.name : "", lines: ex, date: dayStart(Math.max(p.from, a)), one: true });
          return;
        }
      }
      // R4-X4 (27 Dec 2026): the client page's rule (plancards.js daySends): a day with no exercise cards whose heading
      // says rest ("Tuesday: Rest day") is not a planned day, so it is never "not done".
      if (r.dayPlanned) days = days.filter(function (d) { return r.dayPlanned(d); });
      days.forEach(function (d) {
        for (var t = dayStart(a); t < b; t += DAY) {
          var dd = new Date(t + DAY / 2);
          if (dd.getDay() !== d.dow) continue;
          var s0 = dayStart(dd.getTime()), s1 = s0 + DAY;
          if (s0 + DAY <= a) continue;  // a range from the time of a call: its day's plan day is kept, window_ decides (D21)
          // D24 (27 Dec 2026): the plan's own send day, when it went out after noon (next week's plan sent on Sunday evening
          // with a Sunday in it): only a workout that fills it makes it count (sentLate; window_ drops it otherwise).
          var noon = new Date(s0); noon.setHours(12, 0, 0, 0);
          if (p.from < s1 && (!p.to || p.to > s0)) out.push({ plan: p, day: d.name, dow: d.dow, sub: d.sub, lines: exLines(d.lines), date: s0, sentLate: p.from >= noon.getTime() });
        }
      });
    });
    // A day two plans both cover (replaced that day): keep the newer plan's slot, unless it came after noon (D24): then
    // the day was the older plan's.
    var seen = {};
    out = out.sort(function (x, y) { return x.date - y.date || (x.sentLate ? 1 : 0) - (y.sentLate ? 1 : 0) || y.plan.from - x.plan.from; }).filter(function (s) {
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
    ses.filter(function (s) { return s.kind === "report" && !s.custom && !s.noWork; }).forEach(function (s) {
      var best = null, bestScore = 0;
      sl.forEach(function (x) {
        if (x.by) return;
        // A plan day is done in its own week (Monday to Sunday), or up to 2 days later when the report names it (the app keeps
        // Sunday's log until Tuesday). Never before the plan came, and never by a workout from another week that only looks
        // like it (27 Dec 2026: the Friday of two weeks before had filled this Friday, so ranges disagreed).
        var sameWeek = weekOf(s.at) === weekOf(x.date), carry = s.at >= x.date && s.at - x.date < 3 * DAY;
        var named = s.planDay && x.day && s.planDay.toLowerCase() === x.day.toLowerCase() && s.at >= x.plan.from - DAY && (sameWeek || carry);
        // A plan without day names: any workout reported while it was the plan is its session (27 Dec 2026).
        // (A report naming a day — "Monday's plan" — still counts for it when no day of a plan fits; named days win.)
        var live = x.one && liveAt(x.plan, s.at);
        var hit = x.lines.length ? overlap(r, s, x.lines) : 0, need = Math.max(1, Math.ceil(x.lines.length / 2));
        var looks = !x.one && !s.planDay && hit >= need && s.at >= x.plan.from && sameWeek;
        if (!named && !live && !looks) return;
        var score = (named ? 1000 : 0) + (live ? (s.planDay ? 50 : 500) : 0) + (x.lines.length ? 100 * hit / x.lines.length : 0) - Math.abs(s.at - x.date) / DAY;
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
      if (!d || sl.some(function (x) { return x.plan.from === p.from && x.dow === d.dow && weekOf(x.date) === weekOf(s.at); })) return;
      var dd = addDays(weekOf(s.at), (d.dow + 6) % 7);
      // R8-25 (27 Dec 2026): a later day of this week's plan done ahead of it ("Tuesday's plan" sent on Monday): a range that
      // ends today has no slot for Tuesday yet, so it read "Extra workout · not in your plan" until Tuesday. It is that
      // day's session, done early (from Tuesday on, Tuesday's own slot takes it, as before).
      if (s.planDay && dd > dayStart(s.at) && dd >= dayStart(p.from)) {
        var early = { plan: p, day: d.name, dow: d.dow, sub: d.sub, lines: exLines(d.lines), date: dayStart(s.at), early: true, planned: dd, by: s };
        sl.push(early); s.slot = early; return;
      }
      if (addDays(weekOf(s.at), (d.dow + 6) % 7 + 1) > p.from) return;  // that day wasn't over when the plan came: not late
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
      var nm = r && r.exName ? r.exName(l) : l;
      if (/,\s.+,\s+and\s/.test(nm)) nm = nm.split(/,\s/)[0];  // R13-17: a rounds line named by every movement, grouped by its first
      var gp = g.HMFCanon ? g.HMFCanon(nm).group : "other";
      if (gp === "other") return;
      n[gp] = (n[gp] || 0) + 1; total++;
    });
    var top = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
    if (!top.length) return "Workout";
    if (n[top[0]] / total >= 0.5 && (top.length < 2 || n[top[0]] > n[top[1]])) return FOCUS[top[0]];
    // R17-19 (28 Dec 2026): push and pull level, no leg work, the two at least half the day: "Upper body" (Coach Tom's "Upper
    // body hybrid strength day" read "Full body" after R13-17's split).
    if (!n.legs && n.push && n.push === n.pull && (n.push + n.pull) / total >= 0.5) return "Upper body";
    return "Full body";
  }
  function planFocus(r, x) { return x.focus || (x.focus = focusOf(r, x.lines)); }
  function slotLabel(r, x) { return x.one ? planFocus(r, x) : x.day + " · " + (x.sub || planFocus(r, x)); }
  // The small note under a planned session done on another day.
  function movedNote(x) {
    if (!x.by) return "";
    if (x.late) return "done after your plan came (" + dDay(x.plan.from) + ")";
    if (x.early) return "done early · planned " + dDay(x.planned);  // R8-25
    if (!x.one && dayStart(x.by.at) !== x.date) return "moved from " + dDay(x.date);
    return "";
  }
  // The 7 days as cards (the view's strip; the tests read it): per day, what was DONE that day, one card per workout
  // (kind "done": a planned session, with a small note when it moved; "extra": outside the plan), then the plan days
  // planned that day and not done ("skip" not done, "wait" today, not logged yet).
  // call (since last call, 27 Dec 2026): workouts before it are marked pre ("before your call"), plan days before it are
  // never "not done" (at most "planned"), and the call's day says where the call falls among its cards (callAt: the
  // number of cards before it).
  function dayCards(r, sl, ses, sp, now, call) {
    var out = [];
    for (var t = dayStart(sp.a); t < sp.b; t = addDays(t, 1)) (function (t0) {
      var cards = [];
      ses.filter(function (s) { return dayStart(s.at) === t0; }).forEach(function (s) {
        var x = s.slot, pre = !!call && s.at < call, mv = x ? movedNote(x) : "";
        if (x) cards.push({ kind: "done", label: slotLabel(r, x) + " ✓", note: pre ? "before your call" + (mv ? " · " + mv : "") : mv, slot: x, s: s, pre: pre });
        else if (s.noWork) cards.push({ kind: "extra", label: "Report · nothing done", note: (pre ? "before your call · " : "") + (s.items.some(function (y) { return painOf(y); }) ? "pain noted" : "a note only"), s: s, pre: pre });  // R13-8
        else cards.push({ kind: "extra", label: s.kind === "log" ? logTitle(s) : s.custom ? "Own workout" : "Extra workout",
          note: pre ? "before your call" : s.custom ? "not your plan" : s.kind === "log" ? "other training" : "not in your plan", s: s, pre: pre });
      });
      sl.filter(function (x) { return !x.by && x.date === t0; }).forEach(function (x) {
        if (call && x.date < call) { cards.push({ kind: "planned", label: slotLabel(r, x), note: "planned · before your call", slot: x, pre: true }); return; }
        var st = slotState(x, now);
        if ((OWN || x.before1) && (st === "skip" || st === "wait")) { cards.push({ kind: "planned", label: slotLabel(r, x), note: "planned · " + (OWN ? OWN_WORDS : BEFORE_WORDS), slot: x }); return; }  // v65 review 8: never "not done"; review 9: nor "not logged yet"; review 10: before 1:1 began
        cards.push({ kind: st, label: slotLabel(r, x), note: st === "skip" ? "not done" : "not logged yet", slot: x });
      });
      var d = { t: t0, today: t0 === dayStart(now), future: t0 > dayStart(now), cards: cards, pre: !!call && addDays(t0, 1) <= call };
      if (call && dayStart(call) === t0) d.callAt = cards.filter(function (c) { return c.s && c.s.at < call; }).length;
      out.push(d);
    })(t);
    return out;
  }
  // For the tests: what "Since last call" shows (the whole weeks, the counts from the call, what came before it).
  function sinceView(h, it, now) {
    var sp = rangeOf(it, now, { kind: "since" }), all = sessions(h, it), w = window_(h, it, sp.a, sp.b, all);
    var S = { a: weekOf(sp.a), b: addDays(weekOf(now), 7) }, wAll = window_(h, it, S.a, Math.min(S.b, addDays(dayStart(now), 1)), all);
    return { sp: sp, w: w, S: S, days: dayCards(rd(h), wAll.slots, wAll.ses, S, now, sp.a), earlier: wAll.ses.filter(function (s) { return s.at < sp.a && !s.noWork; }).length };
  }
  function slotState(x, now) {
    if (x.late || x.early) return "moved";
    if (x.by) return dayStart(x.by.at) === x.date || x.one ? "done" : "moved";
    var today = x.t0 != null ? x.t0 : dayStart(now || Date.now());
    return x.date < today ? "skip" : "wait";
  }
  // D23 (27 Dec 2026): today's plan day, not trained yet, isn't "planned but not done": it counts once the day is over in
  // the client's own day (their time zone when the list carries it as it.tz, else this device's), or as soon as it's
  // done. Until then it shows as today ("wait"), never as missed. A plan without day names sent today: the same.
  function clientToday(it, now) {
    var tz = it && typeof it.tz === "string" ? it.tz : "";
    if (tz) try {
      var p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
      var t = fromYmd(p); if (t) return t;
    } catch (e) {}
    return dayStart(now);
  }
  // D21 (27 Dec 2026): a range from the time of a call ("Since last call"). The call day's plan day counts as after the
  // call when its workout was logged after the call (a morning call, an evening workout); not done, or done before the
  // call, it stays before it. Used by the counts (window_), the strip and Your plan (view), so all three agree.
  function afterFrom(x, a) { return x.date >= a || (x.date === dayStart(a) && !!x.by && x.by.at >= a); }
  function pending(x) { return !x.by && x.t0 != null && x.date >= x.t0; }
  // One window's numbers: planned sessions and how many were done.
  // Every range is read the same way (27 Dec 2026): plan days and reports are matched over whole weeks around it (from the
  // Monday a week before it starts, reports to 3 days after it ends), then the plan days in the range are counted. So the
  // same plan day reads the same in "Since last call", "This week" and "Last 4 weeks".
  function window_(h, it, a, b, all, now) {
    var ses = all || sessions(h, it), A = addDays(weekOf(a), -7), sl = slots(h, it, A, b, ses), t0 = clientToday(it, now || Date.now());
    match(h, sl, ses.filter(function (s) { return s.at >= A && s.at < b + 3 * DAY; }));
    var inWin = ses.filter(function (s) { return s.at >= a && s.at < b; });
    var mine = sl.filter(function (x) {
      if (x.sentLate && !x.by) return false;  // D24: its send day, after noon, not filled
      if (!x.one) return afterFrom(x, a) && x.date < b;
      if (x.by) return x.by.at >= a && x.by.at < b;  // a plan without day names: the range it was done in
      if (x.plan.from >= b || (x.plan.to && x.plan.to <= a)) return false;
      // Still open in this range. R5-12: a range that reaches today has it due today (not missed on its send day), so
      // This week, Since last call and Last 4 weeks agree; a range that ended before today keeps it on its send day.
      x.date = b > t0 ? Math.max(dayStart(a), t0) : Math.max(x.date, dayStart(a)); return true;
    });
    // v65 review 10 L2: a plan day before his tick or reopen (it.paid_since, that day included) and not done isn't counted
    // or marked: their workouts went to their own log then.
    // Review 11 L1: only days from plans sent before that, and (after an End) only from the End's day on: a tick from free
    // has no End (paid_gap_from ''), so every earlier day of those plans counts as before.
    var ps = Date.parse((it && it.paid_since) || ""), cut = isNaN(ps) ? null : dayStart(ps) + DAY;
    var gp = Date.parse((it && it.paid_gap_from) || ""), g0 = isNaN(gp) ? null : dayStart(gp);
    mine.forEach(function (x) { x.t0 = t0; x.before1 = cut != null && !x.by && x.date < cut && !!x.plan && x.plan.from < ps && (g0 == null || x.date >= g0); });
    var cnt = mine.filter(function (x) { return !x.before1; });
    var due = cnt.filter(pending).length;  // D23: today's, not done yet: neither planned-and-missed nor done
    // R13-8: n, the workouts logged (a report with nothing done is listed in ses but not counted).
    return { slots: mine, ses: inWin, n: inWin.filter(function (s) { return !s.noWork; }).length, done: cnt.filter(function (x) { return x.by; }).length, planned: cnt.length - due, today: due };
  }

  // --- Sets --------------------------------------------------------------------------------------------------------------
  // "95 lb × 7, 8, 5 · RIR 2, 1, 0", "95 lb × 7; 100 lb × 5", "bodyweight × 8, 8", "7, 8, 5 reps", "30, 30 sec each side".
  // D27 (27 Dec 2026): "12, 12 reps each side" and "20 lb × 15, 15 each side" (kind "side") count as sets; a loaded hold
  // ("20 lb × 30, 30 sec", plancards.js setsText) is timed (kind "sec"), never reps in the weight moved.
  function setsOf(did) {
    var t = String(did || ""), rir = [], m = /\s·\s*RIR\s+(.+)$/.exec(t), out = [];
    if (m) { rir = m[1].split(/,\s*/); t = t.slice(0, m.index); }
    t = t.trim();
    // R9-20 (27 Dec 2026): cardio minutes and a distance ("45 min", "50 lb × 40, 40 m") are their own unit: never reps, and
    // never weight moved. R9-38: a group with no weight entered has no label ("20, 20; 95 lb × 9"; it was "bodyweight × …").
    // R10-40 (27 Dec 2026): a distance each side too ("30, 30 m each side", plancards.js setsText): side.
    var un = /\s(min|m|km|mi|yd|cal)(\s+each\s+side)?$/.exec(t);
    var kind = un ? un[1] : /sec each side$/.test(t) ? "each" : /\bsec$/.test(t) ? "sec" : /\beach side$/.test(t) ? "side" : "reps";
    var body = t.replace(/\s*(?:sec each side|reps each side|(?:min|m|km|mi|yd|cal)\s+each side|each side|sec|reps|done|min|m|km|mi|yd|cal)$/, "");  // R5-10: "✓, ✓, ✓ done" (ticks only)
    if (/ × /.test(body)) body.split(/;\s*/).forEach(function (grp) {
      var x = /^(\d+(?:\.\d+)?|bodyweight)\s*(lb|kg)?\s*×\s*(.+)$/.exec(grp.trim()) || (/^[\d✓][\d✓,\s]*$/.test(grp.trim()) ? [grp, "bodyweight", "", grp.trim()] : null);
      if (x) x[3].split(/,\s*/).forEach(function (r) { out.push({ w: x[1] === "bodyweight" ? 0 : parseFloat(x[1]), u: x[2] || "lb", r: r.trim() }); });
    });
    else if (/\d\s*×\s*\d/.test(body)) {
      var u = /\bkg\b/.test(body) ? "kg" : "lb";
      (body.match(/\d+(?:\.\d+)?\s*×\s*\d+/g) || []).forEach(function (x) { var p = x.split(/\s*×\s*/); out.push({ w: parseFloat(p[0]), u: u, r: p[1] }); });
    } else if (body !== t && /^[\d✓.,\s]+$/.test(body)) body.split(/,\s*/).forEach(function (r) { if (r.trim()) out.push({ w: 0, u: "", r: r.trim() }); });
    out.forEach(function (s, i) { s.rir = rir[i] && rir[i] !== "–" ? rir[i] : ""; });
    return { sets: out, kind: kind, side: !!(un && un[2]) };
  }
  // Weight moved: weight × reps, for sets of reps only (a timed set's number is seconds, D27).
  function lbs(s, kind) { var n = parseFloat(s.r); return (kind === "reps" || kind === "side") && s.w > 0 && n > 0 ? (s.u === "kg" ? s.w * 2.20462 : s.w) * n : 0; }
  // A report from before loaded holds said "sec" ("20 lb × 30, 30"): Tom's plan line says it was timed.
  function kindOf(r, name, did, slot) {
    var st = setsOf(did);
    if (st.kind !== "reps" || !slot || !r.planOf) return st.kind;
    var line = slot.lines.filter(function (l) { return r.sameEx(name, l); })[0];
    return line && r.planOf(line).kind === "sec" ? (r.planOf(line).sides ? "each" : "sec") : st.kind;
  }
  // An exercise Tom planned as all-out (AMRAP, to failure, max reps) in every set: never above or below plan.
  // D25 (27 Dec 2026): the report card's rule (plancards.js amrapOf), so "2x20 with barbell 1xAMRAP with 95lb" (an extra
  // AMRAP set after the planned ones) keeps its below-plan flag here as on the report card and in Needs a look.
  var ALLOUT = /AMRAP\b|\bmax(?:imum)?\s+(?:set|reps?|effort)\b|\bmax\s+out\b|\b(?:to|till|til|until)\s+(?:complete\s+|total\s+|full\s+)?failure\b|\bas\s+many\s+(?:reps\s+)?as\s+(?:possible|you\s+can)\b/i;
  function allOut(r, name, slot) {
    var line = slot ? slot.lines.filter(function (l) { return r.sameEx(name, l); })[0] : "";
    var t = String(line || name);
    if (r.amrapOf && r.planOf) return r.amrapOf(t, line ? r.planOf(t).end : 0) === "all";
    return ALLOUT.test(t) && !/\b(?:last|final)\s+set\b|\bthen\b|\bplus\b|\+/i.test(t);
  }
  // The rest of a report line: effort, note, flags, PR, pain, videos.
  // R13-27 (28 Dec 2026): plan, the plan the report was sent on (a session's slot's), so the flags are by Tom's line.
  // R17-3 (28 Dec 2026): "" for a report sent before the plan's last Fix (the fixed text isn't what it was written against).
  function planOfSes(s) {
    if (!s || !s.slot) return "";
    var fx = s.slot.plan && s.slot.plan.fixedAt;
    if (fx > 0 && s.sentAt > 0 && s.sentAt < fx) return "";
    return s.slot.lines && s.slot.lines.length ? s.slot.lines.join("\n") : s.slot.plan && s.slot.plan.text || "";  // the day's lines
  }
  function parts(text, plan) {
    return String(text || "").split("\n").slice(1).map(function (l) { return /^(\d+)\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
      var p = m[2].split(" | "), o = { n: parseInt(m[1], 10), name: p[0], did: p[1] || "", eff: "", note: "", above: "", below: "", pr: "", first: false, pain: "", vids: 0, other: [] };
      p.slice(2).forEach(function (x) {
        if (/^📝 /.test(x)) o.note = x.slice(3); else if (/^⚠ Pain: /.test(x)) o.pain = x.replace(/^⚠ Pain: /, "");
        else if (/^⬆ Above plan: /.test(x)) o.above = x.replace(/^⬆ Above plan: /, ""); else if (/^⬇ Below plan: /.test(x)) o.below = x.replace(/^⬇ Below plan: /, "");
        else if (/^🏆 PR: /.test(x)) o.pr = x.replace(/^🏆 PR: /, ""); else if (/^🆕 First time$/.test(x)) o.first = true;
        else if (/^🎥 \d+ form videos?$/.test(x)) o.vids = parseInt(x.replace(/^🎥 /, ""), 10);
        else if (/^(Easy|Normal|Hard|Right)$/.test(x)) o.eff = x === "Right" ? "Normal" : x; else if (x.trim()) o.other.push(x.trim());
      });
      // Above / below plan by today's rules when the name is Tom's line (plancards.js liveFlags): a stale stored flag from
      // before the AMRAP fix isn't shown, as on the report card and in Needs a look.
      var lf = R && R.liveFlags ? R.liveFlags(o.name, o.did, plan && R.lineOf ? R.lineOf(o.name, plan) : "") : null;
      if (lf) { o.above = lf.above; o.below = lf.below; }
      return o;
    });
  }

  // D8 (27 Dec 2026): a note that reads as pain ("Lower back felt arched") counts as pain, as Needs a look counts it
  // (plancards.js notePain); not a PR when the planned reps were missed (a below-plan flag Tom sees).
  function painOf(x) { return !!x.pain || !!(x.note && g.HMFPlan && g.HMFPlan.notePain && g.HMFPlan.notePain(x.note)); }
  // D48: one PR definition with Progress (plancards.js isPr): the report's own 🏆 PR, not where planned reps were missed.
  function prOf(r, x, slot) { return !!x.pr && !(x.below && !allOut(r, x.name, slot)); }

  // --- The view ------------------------------------------------------------------------------------------------------
  // o: {it, name, back, setBack(n), close(), video(m) → the dashboard's form-video hooks for one report, or null}
  // v65 paid split (review 8): o.ownLog, a client Tom ended (or a free member) whose workouts go to their own log, so this
  // page can't see them: plan days aren't marked as missed or counted, and the notes say why. Set for one view only.
  var OWN = false, OWN_WORDS = "their workouts stay in their own log", BEFORE_WORDS = "before 1:1 began";  // BEFORE: review 10 L2
  var OWN_NOTE = "1:1 isn't on for them, so the workouts they log stay in their own log and don't show here. Plan days aren't counted or marked as missed. What you see came before, or was sent to you.";
  function view(h, o) {
    OWN = !!(o && o.ownLog);
    try { return view0(h, o); } finally { OWN = false; }
  }
  function view0(h, o) {
    var it = o.it, nm = o.name, r = rd(h), now = Date.now(), sp = rangeOf(it, now), all = sessions(h, it), w = window_(h, it, sp.a, sp.b, all);
    var long = sp.b - sp.a > SHORT_DAYS * DAY, redraw = function () { o.setBack(0); };
    // Since last call (Luke, 27 Dec 2026: "it doesn't look like I skipped on Monday"): the strip shows whole weeks, from the
    // Monday of the call's week to the end of this week, with the call marked; what came before the call shows muted and
    // isn't counted. The numbers still count from the call.
    var pre = null;
    if (sp.kind === "since") {
      var S = { a: weekOf(sp.a), b: addDays(weekOf(now), 7) }, wAll = window_(h, it, S.a, Math.min(S.b, addDays(dayStart(now), 1)), all);
      var inSince = function (x) { return x.one ? (x.by ? x.by.at >= sp.a : !x.plan.to || x.plan.to > sp.a) : afterFrom(x, sp.a); };
      pre = { call: sp.a, S: S, allSlots: wAll.slots, allSes: wAll.ses, slots: wAll.slots.filter(function (x) { return !inSince(x); }),
        ses: wAll.ses.filter(function (s) { return s.at < sp.a; }) };
      long = S.b - S.a > 21 * DAY;
    }
    var ses = w.ses, sl = w.slots;
    var reps = ses.filter(function (s) { return s.kind === "report"; });
    // Totals.
    var nSets = 0, moved = 0, nPr = 0, nFirst = 0, nPain = 0, nVid = 0, nEx = 0;
    reps.forEach(function (s) { parts(s.text, planOfSes(s)).forEach(function (x) {
      if (x.did && x.did !== "not done") nEx++;
      var st = setsOf(x.did).sets, kd = kindOf(r, x.name, x.did, s.slot); nSets += st.length; st.forEach(function (q) { moved += lbs(q, kd); });
      if (prOf(r, x, s.slot)) nPr++; else if (x.first) nFirst++; if (painOf(x)) nPain++; nVid += x.vids;
    }); });
    var vids = (it.videos || []).filter(function (v) { return v.msg_ids && ses.some(function (s) { return v.msg_ids.indexOf(s.m.id) !== -1; }); });
    if (vids.length > nVid) nVid = vids.length;
    var cis = (g.HMFTom && g.HMFTom.coachOn && g.HMFTom.coachOn("checkin") ? (it.checkins || []) : []).filter(function (c) { var t = ms(c.at); return t >= sp.a && t < sp.b; });
    var msgs = (it.messages || []).filter(function (m) { var t = ms(m.at); return m.from === "client" && t >= sp.a && t < sp.b && !/^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !CUSTOM.test(m.text || "")
      && !(ON_NO_BOOKINGS && /^📅 (?:Booked a call|Cancelled our call)\b/.test(m.text || "")); });
    var tot = function (v, label, cls) { return h("div", { class: cls || "" }, [h("b", { text: String(v) }), h("span", { text: label })]); };

    var top = h("div", { class: "wv-top" }, [
      h("div", {}, [h("div", { class: "area", text: sp.area }),
        h("h1", { text: nm + " · " + sp.title }),
        h("p", { class: "sub", text: (pre ? dDay(pre.S.a) + " – " + dShort(pre.S.b - 1) + " shown · counting from the call" : dShort(sp.a) + " to " + dShort(sp.b - 1)) + (sp.b > now ? " · updates by itself every minute" : "") })]),
      rangePicker(h, it, sp, now, redraw)]);

    var planned = w.planned, dueNow = w.today ? " · " + w.today + " due today" : "";
    var totals = h("div", { class: "wv-tot" }, [
      // D53: the card's words (rateLine); "Workouts logged" is the card's workout count (D28).
      OWN ? tot("–", "Planned days: " + OWN_WORDS) :  // v65 review 8
      planned ? tot(w.done + " of " + planned, "Planned days done" + dueNow) : w.today ? tot(w.today, plural(w.today, "planned day").replace(/^\d+ /, "") + " due today") : null,
      tot(w.n, "Workouts logged"),  // R13-8: a report with nothing done isn't counted
      tot(nSets, "Sets"),
      tot(moved ? Math.round(moved).toLocaleString("en-US") + " lb" : "–", "Total weight moved"),
      tot(nPr, nFirst ? "PRs · " + nFirst + (nFirst === 1 ? " first time" : " first times") : "PRs"),  // D48: PRs as Progress counts them; first times apart
      tot(nPain, "Pain notes", nPain ? "warn" : ""),
      tot(nVid, "Form videos", nVid ? "ice" : "")]);

    // The 7 days, each with Tom's plan day (if any) and what was done.
    // The 7 days: what was DONE each day, one card per workout on the day it was done (Luke, 27 Dec 2026: a plan day done
    // on another day showed on both days and read as two workouts). Green = a planned session done, with a small note when
    // it moved; plan days not done stay where they were planned; workouts outside the plan in a neutral colour.
    var days = long ? [] : dayCards(r, pre ? pre.allSlots : sl, pre ? pre.allSes : ses, pre ? pre.S : sp, now, pre && pre.call).map(function (d) {
      var kids = d.cards.map(function (c) { return h("div", { class: "wv-chip wv-" + c.kind + (c.pre ? " wv-pre" : "") }, [c.label, c.note ? h("small", { text: c.note }) : null]); });
      if (d.callAt != null) kids.splice(d.callAt, 0, h("div", { class: "wv-call", text: "📞 Your call · " + dDay(pre.call) + ", " + clockOf(pre.call) }));
      return h("div", { class: "wv-day" + (d.today ? " today" : "") + (d.pre ? " wv-preday" : "") + (d.future ? " wv-future" : "") + (d.callAt != null ? " wv-callday" : "") },
        [h("h4", { text: dDay(d.t) + (d.today ? " · today" : "") })].concat(kids));
    });
    var earlier = pre ? pre.ses.filter(function (s) { return !s.noWork; }).length : 0;
    var preNote = earlier ? h("p", { class: "wv-prenote", text: "+" + earlier + (earlier === 1 ? " workout" : " workouts") + " earlier " + (weekOf(pre.call) === weekOf(now) ? "this week" : "that week") + ", before your call" }) : null;

    // Tom's plan, day by day.
    var planBox = null;
    if (sl.length) {
      var changed = plans(it).filter(function (p) { return p.from >= sp.a && p.from < sp.b; });
      var planList = h("ul", { class: "wv-plan" }, sl.map(function (x) {
          var st = slotState(x, now), mv = movedNote(x);
          var said = x.by ? "✓ Done " + dShort(x.by.at) : (OWN || x.before1) && (st === "skip" || st === "wait") ? "Planned · " + (OWN ? OWN_WORDS : BEFORE_WORDS) : st === "skip" ? "Not done" : "Today · not logged yet";  // v65 review 8, 9, 10
          return h("li", {}, [h("span", {}, [h("b", { text: x.one ? planFocus(r, x) : x.day + (x.late ? "" : ", " + dayMonth(x.early ? x.planned : x.date)) }),
              h("span", { class: "note", text: " · " + (x.one ? "plan of " + dShort(x.plan.from) : x.sub || planFocus(r, x)) })]),
            h("span", {}, [h("span", { class: "wv-st wv-" + (x.by ? "done" : st), text: said }),
              h("span", { class: "note", style: "display:block", text: (mv ? mv + " · " : "") + (x.by ? x.by.items.filter(function (y) { return y.did && y.did !== "not done"; }).length + " of " + x.by.items.length + " exercises done"
                : exCount(r, x) + (exCount(r, x) === 1 ? " exercise" : " exercises")) })])]);
        }));
      planBox = h("div", { class: "win wv-sec" }, [h("h2", { text: "YOUR PLAN AGAINST WHAT " + nm.toUpperCase() + " DID" }),
        long ? h("details", {}, [h("summary", { class: "note", style: "cursor:pointer", text: "Every plan day, one by one (" + sl.length + ")" }), planList]) : planList,
        pre && pre.slots.length ? h("div", { class: "wv-pre" }, [h("p", { class: "wv-presub", text: "Before your call (" + dDay(pre.call) + ")" }), h("ul", { class: "wv-plan" }, pre.slots.map(function (x) {
          return h("li", {}, [h("span", {}, [h("b", { text: x.one ? planFocus(r, x) : x.day }), h("span", { class: "note", text: " · " + (x.one ? "plan of " + dShort(x.plan.from) : x.sub || planFocus(r, x)) })]),
            h("span", {}, [h("span", { class: "wv-st wv-" + (x.by ? "done" : "wait"), text: x.by ? "✓ Done " + dShort(x.by.at) : "Planned" }),
              h("span", { class: "note", style: "display:block", text: x.by ? x.by.items.filter(function (y) { return y.did && y.did !== "not done"; }).length + " of " + x.by.items.length + " exercises done" : "before your call, not counted" })])]);
        }))]) : null,
        changed.length ? h("p", { class: "note", style: "margin:8px 0 0", text: sentNote(changed) }) : null]);
    } else planBox = h("p", { class: "note", style: "margin:0", text: it.training ? "Your plan has no set days for these dates, so each workout is listed as it came." : "No training plan sent yet." });

    // Every session, oldest first (a long range: folded by week, the latest week open).
    var card = function (s) { return h("div", { style: "margin-top:10px" }, [s.kind === "log" ? logCard(h, s) : sessionCard(h, r, s, o)]); };
    var detail = !ses.length ? [h("p", { class: "note", style: "margin:0", text: OWN ? "No workouts here: " + OWN_WORDS + "." : "No workouts logged in these days." })]  // v65 review 8
      : !long ? ses.map(card) : weeksOf(sp).map(function (wk, i, all) {
        var mine = ses.filter(function (s) { return s.at >= wk.a && s.at < wk.b; });
        var nw = mine.filter(function (s) { return !s.noWork; }).length, nr = mine.length - nw;  // R13-8
        return mine.length ? h("details", { class: "wv-wk", open: i === all.length - 1 || null }, [h("summary", { text: "Week of " + dShort(wk.mon) + " · " + plural(nw, "workout") + (nr ? " · " + nr + (nr === 1 ? " report" : " reports") + " with nothing done" : "") })].concat(mine.map(card))) : null;
      }).filter(Boolean).reverse();
    if (pre && pre.ses.length) detail = detail.concat([h("div", { class: "wv-pre" }, [h("p", { class: "wv-presub", text: "Before your call (" + dDay(pre.call) + ")" })].concat(pre.ses.map(card)))]);

    var ciBox = cis.length ? h("div", { class: "win wv-sec" }, [h("h2", { text: "CHECK-IN" + (cis.length > 1 ? "S" : "") })].concat(cis.map(function (c) {
      return h("div", {}, [h("p", { class: "note", style: "margin:0 0 6px", text: dShort(ms(c.at)) }),
        h("dl", { class: "wv-ci" }, [].concat.apply([], (c.answers || []).filter(function (a) { return a && String(a.a == null ? "" : a.a).trim(); }).map(function (a) {
          return [h("dt", { text: a.q || a.id }), h("dd", { text: String(a.a) + (a.unit ? " " + a.unit : "") + (a.kind === "scale" ? " of 5" : "") })]; })))]);
    }))) : null;
    // Body weight (27 Dec 2026, weightchart.js; flag checkin): the line over these dates, with All for every weigh-in.
    var wChart = g.HMFWeight && g.HMFTom && g.HMFTom.coachOn && g.HMFTom.coachOn("checkin")
      ? g.HMFWeight.chart(h, { weights: it.weights, checkins: it.checkins, label: false, key: "wv:" + it.token + ":" + sp.kind + ":" + sp.a + ":" + sp.b,
        range: { a: sp.a, b: sp.b, label: sp.kind === "since" ? "Since your call" : sp.area } }) : null;
    var weightBox = wChart ? h("div", { class: "win wv-sec" }, [h("h2", { text: "BODY WEIGHT" }), wChart]) : null;
    var msgBox = msgs.length ? h("div", { class: "win wv-sec" }, [h("h2", { text: "THEIR MESSAGES" })].concat(msgs.slice(-12).map(function (m) {
      return h("div", { class: "wv-msg" }, [m.text, h("small", { text: dShort(ms(m.at)) + ", " + clockOf(ms(m.at)) })]); }))) : null;

    return h("div", { class: "wv" }, [
      h("button", { type: "button", class: "back", text: o.backLabel || "← Back", onclick: o.close }),
      top, totals, h("p", { class: "note", style: "margin:-8px 0 0", text: OWN ? OWN_NOTE : RATE_NOTE }), preNote,  // v65 review 8
      long ? null : h("div", { class: "wv-days", "aria-label": "Each day" }, days),
      long ? weekTable(h, r, sp, sl, ses) : null,
      long ? calendar(h, sp, sl, ses, now) : null,
      long ? progressBox(h, r, ses) : null,
      planBox,
      h("div", { class: "win wv-sec" }, [h("h2", { text: "EVERY WORKOUT · " + ses.filter(function (x) { return !x.noWork; }).length + (ses.some(function (x) { return x.noWork; }) ? " · " + ses.filter(function (x) { return x.noWork; }).length + " with nothing done" : "") })].concat(detail)),
      weightBox, ciBox, msgBox,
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
    // R3-7 (27 Dec 2026): shown 1, 2, 3… by place, as the report card numbers them (plancards.js report, shownNo); the
    // message's own number (e.n, which skips Tom's notes and block headers) still picks the form videos (videoBox).
    parts(s.text, planOfSes(s)).forEach(function (e, ei) {
      var skip = !e.did || e.did === "not done", st = setsOf(e.did), kd = kindOf(r, e.name, e.did, x), fl = [], ao = allOut(r, e.name, x);
      var sets = skip ? [h("span", { class: "wv-set", text: "not done" })] : st.sets.length ? st.sets.map(function (q, i) {
        var rp = q.r === "1" ? " rep" : " reps";  // D53: plurals right ("1 rep")
        var main = (q.w > 0 ? q.w + " " + q.u + " × " : "") + q.r + (kd === "reps" ? (q.w > 0 ? "" : rp) : kd === "side" ? (q.w > 0 ? "" : rp) + " each side" : kd === "each" ? " sec each side" : /^(?:min|m|km|mi|yd|cal)$/.test(kd) ? " " + kd + (st.side ? " each side" : "") : " sec");  // R9-20; R10-40
        if (q.r === "✓") main = q.w > 0 ? q.w + " " + q.u + " × ✓" : "✓ done";  // R5-10: a set only ticked has no reps to name
        return h("span", { class: "wv-set", title: "Set " + (i + 1) }, [main, q.rir ? h("i", { text: " · RIR " + q.rir }) : null]);
      }) : [h("span", { class: "wv-set", text: e.did })];
      if (e.above && !ao) fl.push(h("span", { class: "wv-up", text: "⬆ Above plan: " + e.above }));
      if (e.below && !ao) fl.push(h("span", { class: "wv-down", text: "⬇ Below plan: " + e.below }));
      if (prOf(r, e, x)) fl.push(h("span", { class: "wv-pr", text: "🏆 PR · " + e.pr })); else if (e.first) fl.push(h("span", { class: "wv-pr wv-first", text: "🆕 First time" }));
      if (e.pain) fl.push(h("span", { class: "wv-pain", text: "⚠ Pain: " + e.pain }));
      if (e.note) fl.push(h("span", { class: painOf(e) && !e.pain ? "wv-pain" : "wv-note", text: (painOf(e) && !e.pain ? "⚠ " : "") + "“" + e.note + "”" }));
      if (e.other.length) fl.push(h("span", { class: "wv-note", text: e.other.join(" · ") }));
      if (e.vids) fl.push((hooks && hooks.videoBox && hooks.videoBox(e.n, e.vids, e.name, e.did)) || h("span", { class: "wv-vid", text: "🎥 " + e.vids + " form video" + (e.vids === 1 ? "" : "s") + " (no longer kept)" }));
      kids.push(h("div", { class: "wv-ex" + (skip ? " wv-skip" : "") }, [h("span", { class: "wv-n", text: String(ei + 1) }), h("span", { class: "wv-nm", text: e.name }),
        h("span", { class: "wv-sets" }, sets), h("span", { class: "wv-eff " + e.eff.toLowerCase(), text: e.eff.toUpperCase() }),
        fl.length ? h("div", { class: "wv-fl" }, fl) : null]));
    });
    lines.slice(1).forEach(function (l) {
      if (/^Overall: /.test(l)) kids.push(h("p", { class: "wv-line" }, [h("b", { text: "Overall · " }), l.replace(/^Overall: /, "")]));
      var q = /^After: "(.*)"$/.exec(l); if (q) kids.push(h("p", { class: "wv-q", text: "After: “" + q[1] + "”" }));
    });
    return h("div", { class: "wv-ses" }, kids);
  }


  // --- The range picker and the long-range parts ------------------------------------------------------------------------
  function rangePicker(h, it, sp, now, redraw) {
    var opts = [["since", "Since last call"], ["week", "This week"], ["last", "Last week"], ["4w", "Last 4 weeks"], ["custom", "Custom"]];
    var call = lastCall(it, now);
    var seg = h("div", { class: "wv-seg", role: "group", "aria-label": "Which days" }, opts.map(function (x) {
      var on = sp.kind === x[0], off = x[0] === "since" && !call;
      return h("button", { type: "button", class: on ? "on" : null, "aria-pressed": on ? "true" : "false", disabled: off || null,
        title: off ? "No call with you yet" : null, text: x[1], onclick: function () {
          var cur = savedPick() || {};
          savePick(x[0] === "custom" ? { kind: "custom", from: cur.from || ymd(sp.a), to: cur.to || ymd(sp.b - 1) } : { kind: x[0] }); redraw(); } });
    }));
    if (sp.kind !== "custom") return h("div", { class: "wv-pick" }, [seg]);
    var cur = savedPick() || {};
    function set(field, v) { var c = savedPick() || { kind: "custom" }; var n = { kind: "custom", from: c.from || ymd(sp.a), to: c.to || ymd(sp.b - 1) }; n[field] = v; savePick(n); redraw(); }
    var max = ymd(now);
    return h("div", { class: "wv-pick" }, [seg, h("div", { class: "wv-dates" }, [
      h("label", {}, ["From ", h("input", { type: "date", value: cur.from || ymd(sp.a), max: max, onchange: function (e) { if (e.target.value) set("from", e.target.value); } })]),
      h("label", {}, ["to ", h("input", { type: "date", value: cur.to || ymd(sp.b - 1), max: max, onchange: function (e) { if (e.target.value) set("to", e.target.value); } })]),
      h("span", { class: "note", text: "Up to 12 weeks" })])]);
  }
  // The Monday-to-Sunday weeks a range touches, each cut to the range.
  function weeksOf(sp) {
    var out = [];
    for (var m = weekOf(sp.a); m < sp.b; m = addDays(m, 7)) out.push({ mon: m, a: Math.max(sp.a, m), b: Math.min(sp.b, addDays(m, 7)) });
    return out;
  }
  // (a) One row per week: planned sessions done, sessions, sets, weight moved, PRs and firsts, pain notes.
  function weekTable(h, r, sp, sl, ses) {
    var rows = weeksOf(sp).map(function (wk) {
      var ps = sl.filter(function (x) { return x.date >= wk.a && x.date < wk.b && !pending(x) && !x.before1; }), mine = ses.filter(function (s) { return s.at >= wk.a && s.at < wk.b; });  // v65 review 10: before1
      var sets = 0, lb = 0, pr = 0, pain = 0;
      mine.filter(function (s) { return s.kind === "report"; }).forEach(function (s) { parts(s.text, planOfSes(s)).forEach(function (x) {
        var st = setsOf(x.did).sets, kd = kindOf(r, x.name, x.did, s.slot); sets += st.length; st.forEach(function (q) { lb += lbs(q, kd); }); if (prOf(r, x, s.slot)) pr++; if (painOf(x)) pain++; }); });
      return { wk: wk, planned: ps.length, done: ps.filter(function (x) { return x.by; }).length, n: mine.filter(function (s) { return !s.noWork; }).length, sets: sets, lb: lb, pr: pr, pain: pain };
    });
    return h("div", { class: "win wv-sec" }, [h("h2", { text: "WEEK BY WEEK" }), h("div", { class: "wv-scroll" }, [h("table", { class: "wv-tab" }, [
      h("thead", {}, [h("tr", {}, ["Week of", "Planned days done", "Workouts", "Sets", "Weight moved", "PRs", "Pain"].map(function (t) { return h("th", { text: t }); }))]),
      h("tbody", {}, rows.map(function (x) {
        return h("tr", {}, [h("td", { text: dShort(x.wk.mon) }), h("td", { class: !OWN && x.planned && x.done === x.planned ? "wv-ok" : "", text: !OWN && x.planned ? x.done + " of " + x.planned : "–" }),  // v65 review 8
          h("td", { text: String(x.n) }), h("td", { text: String(x.sets) }), h("td", { text: x.lb ? Math.round(x.lb).toLocaleString("en-US") + " lb" : "–" }),
          h("td", { text: String(x.pr) }), h("td", { class: x.pain ? "wv-bad" : "", text: String(x.pain) })]);
      }))])])]);
  }
  // (b) Weeks × days: a green dot on each day trained, a red ring on a plan day not done.
  function calendar(h, sp, sl, ses, now) {
    var head = h("div", { class: "wv-cal-row head" }, [h("span", { text: "" })].concat(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(function (d) { return h("span", { text: d }); })));
    var rows = weeksOf(sp).map(function (wk) {
      var cells = [];
      for (var i = 0; i < 7; i++) {
        var d = addDays(wk.mon, i), inside = d + DAY > sp.a && d < sp.b && d <= now;
        var did = ses.some(function (s) { return dayStart(s.at) === d && !s.noWork; }), miss = !OWN && sl.some(function (x) { return !x.by && !x.before1 && x.date === d && slotState(x, now) === "skip"; });  // v65 review 8: OWN, never missed; review 10: nor before 1:1 began
        cells.push(h("span", { class: "wv-cal-d" + (inside ? "" : " out"), title: dShort(d) + (did ? ": trained" : miss ? ": plan day not done" : "") }, [
          h("i", { class: did ? "dot" : miss ? "miss" : "" }), h("small", { text: String(new Date(d).getDate()) })]));
      }
      return h("div", { class: "wv-cal-row" }, [h("span", { class: "wv-cal-w", text: dayMonth(wk.mon) })].concat(cells));
    });
    return h("div", { class: "win wv-sec" }, [h("h2", { text: "EACH DAY" }), h("div", { class: "wv-cal" }, [head].concat(rows)),
      h("p", { class: "note", style: "margin:8px 0 0" }, OWN ? [h("i", { class: "wv-key dot" }), " trained here · plan days aren't marked: " + OWN_WORDS]  // v65 review 8
        : [h("i", { class: "wv-key dot" }), " trained   ", h("i", { class: "wv-key miss" }), " plan day not done"])]);
  }
  // (c) Progress per main exercise: the best set of its first workout in the range against its latest (names matched as
  // Progress matches them: HMFCanon). Warm-ups and cool-downs left out; an exercise done once shows its best set.
  function bestSet(did) {
    var st = setsOf(did), best = null, sc = 0;
    var timed = st.kind === "sec" || st.kind === "each", own = /^(?:min|m|km|mi|yd|cal)$/.test(st.kind);  // D27: a loaded hold is judged by its seconds
    st.sets.forEach(function (q) { var n = parseFloat(q.r); if (!(n > 0)) return; var v = q.w > 0 && !timed ? (q.u === "kg" ? q.w * 2.20462 : q.w) * (1 + n / 30) : n;
      if (v > sc) { sc = v; best = q; } });
    if (!best) return null;
    return { score: sc, text: (best.w > 0 ? best.w + " " + best.u + " × " : "") + best.r + (timed ? " sec" : own ? " " + st.kind : best.w > 0 ? "" : " reps") + (st.kind === "side" || st.kind === "each" || st.side ? " each side" : "") };
  }
  function progressRows(r, ses) {
    var by = {}, order = [];
    ses.filter(function (s) { return s.kind === "report"; }).forEach(function (s) {
      parts(s.text, planOfSes(s)).forEach(function (x) {
        if (!x.did || x.did === "not done" || /^\s*(?:warm[\s-]?up|cool[\s-]?down)\b/i.test(x.name)) return;
        var b = bestSet(x.did); if (!b) return;
        // R17-20 (28 Dec 2026): keyed by the name as the page names it today (tidyName(exName)), so a report from before the
        // rename and one after are one row ("…, knuckle push ups, and fingertip push ups" and "Diamond push ups").
        var nm = r && r.tidyName && r.exName ? r.tidyName(r.exName(x.name)) || x.name : x.name;
        var c = g.HMFCanon ? g.HMFCanon(nm) : { key: nm.toLowerCase(), name: nm };
        if (!by[c.key]) { by[c.key] = { name: c.name, list: [] }; order.push(c.key); }
        by[c.key].list.push({ at: s.at, best: b });
      });
    });
    return order.map(function (k) { return by[k]; }).sort(function (a, b) { return b.list.length - a.list.length; }).slice(0, 16).map(function (e) {
      var f = e.list[0], l = e.list[e.list.length - 1];
      return { name: e.name, times: e.list.length, from: f.best.text, to: l.best.text, up: e.list.length > 1 ? l.best.score - f.best.score : 0 };
    });
  }
  function progressBox(h, r, ses) {
    var all = progressRows(r, ses), rows = all.filter(function (x) { return x.times > 1; }), once = all.filter(function (x) { return x.times === 1; });
    if (!all.length) return null;
    return h("div", { class: "win wv-sec" }, [h("h2", { text: "PROGRESS" }),
      rows.length ? h("ul", { class: "wv-prog" }, rows.map(function (x) {
        return h("li", {}, [h("b", { text: x.name }), h("span", { class: x.up > 0 ? "up" : x.up < 0 ? "down" : "", text: x.from + " → " + x.to }), h("small", { text: x.times + " workouts" })]);
      })) : h("p", { class: "note", style: "margin:0 0 6px", text: "Nothing to compare yet: each exercise was done once in these days." }),
      once.length ? h("p", { class: "wv-once" }, [h("b", { text: "DONE ONCE · BEST SET  " }), once.map(function (x) { return x.name + " " + x.to; }).join(" · ")]) : null,
      rows.length ? h("p", { class: "note", style: "margin:8px 0 0", text: "Best set of the first workout in these days, then of the latest." }) : null]);
  }

  // --- Buttons and the plan-completion line ----------------------------------------------------------------------------
  function openBtn(h, name, go, big) {
    if (!ON_WEEK) return null;
    return h("button", { type: "button", class: "wk-open" + (big ? " big" : ""), "aria-label": "Their training: " + name, text: big ? "📅 Their training · everything in one view" : "📅 Their training ▸", onclick: go });
  }
  // D22 (27 Dec 2026): the card counts over Their training's own ranges, This week (Monday to today) and Last 4 weeks,
  // through the same rangeOf and window_, so the card and the view one tap later give the same numbers (rolling 7 and 28
  // days gave 9 of 12 on the card and 7 of 10 in the view on a Monday). d7/t7: this week; d28/t28: the last 4 weeks.
  function rateOf(h, it, now) {
    now = now || Date.now();
    var all = sessions(h, it), wk = rangeOf(it, now, { kind: "week" }), m4 = rangeOf(it, now, { kind: "4w" });
    var w7 = window_(h, it, wk.a, wk.b, all, now), w28 = window_(h, it, m4.a, m4.b, all, now);
    // D28: n7/n28, the workouts logged in each range, as Their training's "Workouts logged" counts them (window_'s ses:
    // reports, custom workouts and other training, each on the day it was done).
    return { d7: w7.done, t7: w7.planned, d28: w28.done, t28: w28.planned, today: w7.today, n7: w7.n, n28: w28.n };
  }
  // D53 (27 Dec 2026): one wording on the card and in Their training, its meaning on screen (phones can't hover):
  // "This week: 2 workouts · 1 of 2 planned days done · 1 planned day due today". No "0 of 0"; plurals right.
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function rateLine(n, done, planned, today) {
    return [plural(n, "workout")].concat(planned ? [done + " of " + planned + " planned days done"] : [], today ? [plural(today, "planned day") + " due today"] : []).join(" · ");
  }
  var RATE_NOTE = "Planned days done: days in your plan with a workout logged for them. A day done on another day still counts, and today's counts once it's logged or the day is over. Workouts: every workout and other training they logged, their own workouts too.";
  function rateNote(h) { return ON_RATE ? h("p", { class: "note wk-note", style: "margin:8px 0 0", text: RATE_NOTE }) : null; }
  function rate(h, it) {
    if (!ON_RATE || !rd(h)) return null;
    var x = rateOf(h, it);
    if (!it.training && !x.n28) return null;
    return h("span", { class: "wk-rate" }, [
      h("span", { class: "wk-rl" }, [h("i", { text: "This week: " }), rateLine(x.n7, x.d7, x.t7, x.today)]),
      h("span", { class: "wk-rl" }, [h("i", { text: "Last 4 weeks: " }), rateLine(x.n28, x.d28, x.t28, 0)])]);
  }

  g.HMFWeek = { on: function () { return ON_WEEK; }, oneRate: function (h, it) { return !!(ON_ONE_RATE && ON_RATE && rate(h, it)); }, view: view, openBtn: openBtn, rate: rate,
    counts: function () { return ON_RATE; }, rateNote: rateNote,
    _t: { sessionCard: sessionCard, sinceView: sinceView, rangeOf: rangeOf, lastCall: lastCall, weeksOf: weeksOf, progressRows: progressRows, savePick: savePick, dayCards: dayCards, focusOf: focusOf, slotLabel: slotLabel, span: span, setsOf: setsOf, slots: slots, sessions: sessions, match: match, window: window_, rateOf: rateOf, parts: parts, planOfSes: planOfSes, exCount: exCount, plans: plans, allOut: allOut, painOf: painOf, prOf: prOf, lbs: lbs, kindOf: kindOf, clientToday: clientToday, slotState: slotState, sentNote: sentNote } };
})(window);
