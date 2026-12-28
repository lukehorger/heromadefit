// Daily habit (Luke approved 26 Dec 2026; Coach Tom backs daily dead hangs). A DAILY HABIT card at the top of the Plan
// tab, apart from the day's workout. Shown only when the script's result carries `habits` (flag habits in Code.gs:
// 'luke' = only Luke's own link for now). Kinds: 'timed' (a big Start/Stop stopwatch; several hangs a day, each kept in
// seconds), 'minutes' (log minutes, or just Done) and 'check' (Done only). Every kind has a plain Done that keeps the
// streak with no time. The streak counts days in a row; today not done yet doesn't break it until the day ends, and
// yesterday can still be marked. Progress: the longest hang per day for 30 days (inline SVG), "New best" when today's
// longest beats every earlier day, and this month's total, behind "See progress" (closed by default, kept per phone).
// Compact: once today is done the card is one line per habit ("Dead hang ✓ · 3 hangs · longest 45 s · 🔥 7 days · Open").
// The stopwatch keeps only its start time (here and in localStorage) and works out the time from Date.now(), so it
// keeps going with the app in the background, the screen locked or the page reloaded.
// Sync: each change marks that habit's day as waiting; the whole day goes to the script (habit_log) and stops waiting
// once it lands. With no connection it waits in localStorage and goes later (on the next check, or back online), so the
// streak is the same in the app and on the web. Tom sees nothing of it: no dashboard, no notifications, no reports.
// Mobility routine (Luke, 27 Dec 2026: "mobility routine stretches. I can stopwatch or log how much time and also... I
// select 1-5 of Tom's sections depending on the ones I did"): a 'minutes' habit with two options from the script's list:
// clock: true (a Start/Stop stopwatch whose time adds to the day's minutes; its start time sits in its own localStorage
// key, so a hang can run at the same time and an older page never sees it) and sections: 'cooldowns' (tappable chips,
// one per pack in HMF_COACH.packs.cooldowns, coach.js, by name; any of them for the day, kept as names in the entry's
// sections). Picking a section counts the day as done. An entry with sections is {mark, sets, minutes, sections}; only
// such a habit sends `sections`, and only when this page wrote the day (an older page's day goes without it, and the
// script keeps the sections it has). Progress adds how many of the last 30 days each section was done.
(function (g) {
  "use strict";
  var OFF = false;  // page-side kill switch: true hides the card and sends nothing, whatever the script says

  var KINDS = ["timed", "minutes", "check"];
  var MAX_SETS = 50, MAX_SET_S = 3600, MAX_MIN = 1440, CHART_DAYS = 30;
  var MAX_SECTIONS = 8, MAX_CLOCK_S = 3 * 3600, MIN_CLOCK_S = 30;  // sections a day; a routine's stopwatch: 30 s to 3 hours
  var KEY = "hmf-habit:", PROG_KEY = "hmf-habit-prog:", CLK_KEY = "hmf-habit-clock:";

  // --- Day and streak math (no page needed: the node harness runs these) -------------------------------------------
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  // This phone's own date, YYYY-MM-DD.
  function dayKey(t) { var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  // Calendar arithmetic on YYYY-MM-DD (in UTC, so summer time never skips or repeats a day).
  function addDays(day, n) {
    var p = String(day).split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) + n * 86400000);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }
  function sum(a) { return (a || []).reduce(function (s, n) { return s + n; }, 0); }
  function max(a) { return (a || []).reduce(function (s, n) { return Math.max(s, n); }, 0); }
  // An entry: {mark: Done tapped, sets: [seconds], minutes, sections: [names]}. Done if any of them.
  function isDone(e) { return !!e && (!!e.mark || (e.sets || []).length > 0 || (e.minutes || 0) > 0 || (e.sections || []).length > 0); }
  // entries: {day: entry} for one habit. {n: days in a row, today: done today}. Today not done yet: count from yesterday.
  function streak(entries, today) {
    var t = isDone(entries[today]), d = t ? today : addDays(today, -1), n = 0;
    while (isDone(entries[d]) && n < 5000) { n++; d = addDays(d, -1); }
    return { n: n, today: t };
  }
  // Today's longest hang, when it beats every earlier day's (and there is an earlier one); else 0.
  function newBest(entries, today) {
    var b = max((entries[today] || {}).sets), before = 0, any = false;
    Object.keys(entries).forEach(function (d) { if (d < today) { var m = max(entries[d].sets); if (m > 0) { any = true; before = Math.max(before, m); } } });
    return any && b > before ? b : 0;
  }
  // This month (today's) so far: seconds for 'timed', minutes for 'minutes', days done for 'check'.
  function monthTotal(entries, today, kind) {
    var m = today.slice(0, 7), t = 0;
    Object.keys(entries).forEach(function (d) {
      if (d.slice(0, 7) !== m || d > today) return;
      var e = entries[d];
      t += kind === "timed" ? sum(e.sets) : kind === "minutes" ? (e.minutes || 0) : isDone(e) ? 1 : 0;
    });
    return t;
  }
  // The last n days to today: [{day, v, done}], v the longest hang (timed) or the minutes (minutes).
  function series(entries, today, kind, n) {
    var out = [];
    for (var i = (n || CHART_DAYS) - 1; i >= 0; i--) {
      var d = addDays(today, -i), e = entries[d];
      out.push({ day: d, v: e ? (kind === "timed" ? max(e.sets) : e.minutes || 0) : 0, done: isDone(e) });
    }
    return out;
  }
  // 0:45, 1:05, 12:30 (the stopwatch and each hang).
  function clock(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + pad(s % 60); }
  // 52 s under a minute, else 1:05.
  function short(s) { return s < 60 ? Math.round(s) + " s" : clock(s); }
  // 45 s, 14 min 20 s, 1 h 5 min.
  function long(s) {
    s = Math.round(s);
    if (s < 60) return s + " s";
    if (s < 3600) return Math.floor(s / 60) + " min" + (s % 60 ? " " + (s % 60) + " s" : "");
    return Math.floor(s / 3600) + " h" + (Math.floor(s % 3600 / 60) ? " " + Math.floor(s % 3600 / 60) + " min" : "");
  }
  function days(n) { return n + (n === 1 ? " day" : " days"); }
  function cleanList(l) {
    var used = {}, out = [];
    (Array.isArray(l) ? l : []).forEach(function (x) {
      var id = String((x && x.id) || ""), name = String((x && x.name) || "").trim();
      if (!id || !name || used[id]) return;
      var o = { id: id, name: name, kind: KINDS.indexOf(x.kind) !== -1 ? x.kind : "check" };
      if (o.kind === "minutes" && x.clock === true) o.clock = true;  // a stopwatch adds to the minutes
      if (o.kind === "minutes" && typeof x.sections === "string" && /^[a-z][a-z0-9_]{0,23}$/.test(x.sections)) o.sections = x.sections;  // a pack list in coach.js
      used[id] = true; out.push(o);
    });
    return out;
  }
  // Names, trimmed, unique, at most MAX_SECTIONS: what a day keeps.
  function cleanSections(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { var t = typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 40) : ""; if (t && out.indexOf(t) === -1 && out.length < MAX_SECTIONS) out.push(t); });
    return out;
  }
  // The chips for a habit with sections: the pack names from coach.js (HMF_COACH.packs[hb.sections]), never a copy here.
  function sectionNames(hb) {
    var c = g.HMF_COACH, l = hb && hb.sections && c && c.packs && c.packs[hb.sections];
    return cleanSections((Array.isArray(l) ? l : []).map(function (p) { return Array.isArray(p) ? p[0] : ""; }));
  }
  // How many of the last n days each section was done: [{name, n}], the coach.js names first (in their order), then any
  // older name still in the days (a pack renamed later keeps its count under the name it had).
  function sectionCounts(entries, today, names, n) {
    var cnt = {}, extra = [], from = addDays(today, -((n || CHART_DAYS) - 1));
    Object.keys(entries).forEach(function (d) {
      if (d < from || d > today) return;
      cleanSections(entries[d].sections).forEach(function (s) { cnt[s] = (cnt[s] || 0) + 1; if (names.indexOf(s) === -1 && extra.indexOf(s) === -1) extra.push(s); });
    });
    return names.concat(extra.sort()).map(function (s) { return { name: s, n: cnt[s] || 0 }; });
  }
  function validDay(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")); }
  // A day from the script: {day, habit, done, total, best, sets, minutes} → an entry.
  function fromServer(d) {
    var sets = (Array.isArray(d.sets) ? d.sets : []).map(Number).filter(function (n) { return n > 0; });
    var minutes = Number(d.minutes) || 0, sections = cleanSections(d.sections);
    return { mark: !!d.done && !sets.length && !minutes && !sections.length, sets: sets, minutes: minutes, sections: sections };
  }

  // --- State: one copy per link in localStorage --------------------------------------------------------------------
  // S.days: {"habit|day": entry}; S.dirty: {"habit|day": version} still to send; S.run: {habit, start} while timing.
  // S.clk: {habit: start} for a routine's stopwatch (clock habits), kept in its own key (CLK_KEY).
  var S = { link: "", list: [], days: {}, dirty: {}, run: null, ver: 0, post: null, redraw: null, net: true, note: "", undo: null, open: {}, prog: {}, edit: null,
    clk: {}, hmsg: {}, typing: {}, dmin: {} };  // dmin: minutes typed but not yet added, per habit (kept across redraws)
  // Typed minutes not yet added go into x (an entry of today) — so tapping a section or Close never loses them (Luke 27 Dec).
  function takeDraft(id, x) { var n = Math.round(Number(S.dmin[id])); delete S.dmin[id]; if (n >= 1) { x.minutes = Math.min(MAX_MIN, (x.minutes || 0) + n); S.typing[id] = false; S.hmsg[id] = ""; return true; } return false; }
  function hasLS() { try { return typeof localStorage !== "undefined" && !!localStorage; } catch (e) { return false; } }
  function save() {
    if (!S.link || !hasLS()) return;
    try { localStorage.setItem(KEY + S.link, JSON.stringify({ list: S.list, days: S.days, dirty: S.dirty, run: S.run, ver: S.ver })); } catch (e) {}
    try { if (Object.keys(S.clk).length) localStorage.setItem(CLK_KEY + S.link, JSON.stringify(S.clk)); else localStorage.removeItem(CLK_KEY + S.link); } catch (e) {}
  }
  function init(link, post, redraw) {
    S.link = String(link || ""); S.post = post || null; S.redraw = redraw || null;
    if (S.link && hasLS()) try {
      var c = JSON.parse(localStorage.getItem(KEY + S.link) || "null");
      if (c) { S.list = cleanList(c.list); S.days = c.days || {}; S.dirty = c.dirty || {}; S.run = c.run && c.run.start ? c.run : null; S.ver = c.ver || 0; }
    } catch (e) {}
    if (S.link && hasLS()) try { S.prog = JSON.parse(localStorage.getItem(PROG_KEY + S.link) || "{}") || {}; } catch (e) { S.prog = {}; }
    S.clk = {};
    if (S.link && hasLS()) try {
      var k = JSON.parse(localStorage.getItem(CLK_KEY + S.link) || "{}") || {};
      Object.keys(k).forEach(function (id) { if (Number(k[id]) > 0) S.clk[id] = Number(k[id]); });
    } catch (e) {}
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("online", function () { S.net = true; flush(); });
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") tick(); });
    }
    if (S.run || Object.keys(S.clk).length) startTicker();
    setTimeout(flush, 0);
  }
  function wipe(link) {
    try { ["", PROG_KEY, CLK_KEY].forEach(function (p) { localStorage.removeItem((p || KEY) + String(link || S.link)); }); } catch (e) {}
    S.list = []; S.days = {}; S.dirty = {}; S.run = null; S.clk = {};
  }
  function entriesOf(id) {
    var out = {};
    Object.keys(S.days).forEach(function (k) { var i = k.lastIndexOf("|"); if (k.slice(0, i) === id) out[k.slice(i + 1)] = S.days[k]; });
    return out;
  }
  function entry(id, day) { var e = S.days[id + "|" + day]; return e ? { mark: !!e.mark, sets: (e.sets || []).slice(), minutes: e.minutes || 0, sections: cleanSections(e.sections) } : { mark: false, sets: [], minutes: 0, sections: [] }; }
  function habitOf(id) { for (var i = 0; i < S.list.length; i++) if (S.list[i].id === id) return S.list[i]; return null; }
  function put(id, day, e) { var k = id + "|" + day; S.days[k] = e; S.dirty[k] = ++S.ver; save(); flush(); }

  // The script's answer to "result": returns true when the card changed. No habits in it: no card.
  function take(reply) {
    if (OFF || !reply || !reply.ok || !S.link) return false;
    var hb = reply.habits && typeof reply.habits === "object" && Array.isArray(reply.habits.list) ? reply.habits : null;
    var was = JSON.stringify([S.list, S.days]);
    S.list = hb ? cleanList(hb.list) : [];
    if (hb) {
      var next = {};
      (Array.isArray(hb.days) ? hb.days : []).forEach(function (d) { if (d && validDay(d.day) && d.habit) next[d.habit + "|" + d.day] = fromServer(d); });
      Object.keys(S.dirty).forEach(function (k) { if (S.days[k]) next[k] = S.days[k]; });  // this phone's changes still on their way win
      S.days = next;
    }
    save();
    setTimeout(flush, 0);
    return was !== JSON.stringify([S.list, S.days]);
  }

  // Send what waits, one day at a time. A refusal a resend can't fix (bad, off, test phone) stops waiting; no answer
  // or a busy script keeps it for the next try.
  var flushing = false, retry = 0;
  function flush() {
    if (OFF || flushing || !S.post || !Object.keys(S.dirty).length) return;
    flushing = true;
    (function next() {
      var keys = Object.keys(S.dirty);
      if (!keys.length) { flushing = false; redraw(); return; }
      var k = keys[0], ver = S.dirty[k], e = S.days[k] || { sets: [], minutes: 0 }, i = k.lastIndexOf("|"), hb = habitOf(k.slice(0, i));
      var body = { action: "habit_log", habit: k.slice(0, i), day: k.slice(i + 1), done: isDone(e) ? "1" : "0",
        sets: JSON.stringify(e.sets || []), minutes: String(e.minutes || 0) };
      // Sections only for a habit that has them, and only from a day this page wrote (an older page's day has none: the
      // script then keeps what it has).
      if (hb && hb.sections && Array.isArray(e.sections)) body.sections = JSON.stringify(cleanSections(e.sections));
      S.post(body).then(function (r) {
        S.net = true;
        if (r && (r.ok || r.bad || r.off || r.test)) {
          if (S.dirty[k] === ver) delete S.dirty[k];
          S.note = r.ok ? "" : r.bad ? r.error || "" : S.note;  // why a change didn't save, until the next one does
          save(); next(); return;
        }
        flushing = false; later();
      }, function () { S.net = false; flushing = false; redraw(); });
    })();
  }
  function later() { clearTimeout(retry); retry = setTimeout(flush, 30000); }
  function redraw() { if (S.redraw) S.redraw(); }

  // --- The stopwatch -----------------------------------------------------------------------------------------------
  var ticker = 0;
  function elapsed() { return S.run ? Math.max(0, (Date.now() - S.run.start) / 1000) : 0; }
  function clkElapsed(id) { return S.clk[id] ? Math.max(0, (Date.now() - S.clk[id]) / 1000) : 0; }
  // data-hb-clock="1": the hang's stopwatch (S.run); any other value: that habit's routine stopwatch (S.clk).
  function tick() {
    if (typeof document === "undefined") return;
    var els = document.querySelectorAll("[data-hb-clock]");
    for (var i = 0; i < els.length; i++) {
      var w = els[i].getAttribute("data-hb-clock"), t = clock(w === "1" ? elapsed() : clkElapsed(w));
      if (els[i].textContent !== t) els[i].textContent = t;
    }
  }
  function startTicker() { if (!ticker && typeof setInterval !== "undefined") ticker = setInterval(tick, 250); }
  function stopTicker() { clearInterval(ticker); ticker = 0; }
  function maybeStopTicker() { if (!S.run && !Object.keys(S.clk).length) stopTicker(); }
  function start(id) {
    if (S.run) return;
    S.run = { habit: id, start: Date.now() }; S.undo = null; S.msg = ""; S.edit = null; save(); startTicker(); redraw();
  }
  function stop() {
    if (!S.run) return;
    var r = S.run, secs = Math.round((Date.now() - r.start) / 1000), day = dayKey(r.start);
    S.run = null; maybeStopTicker();
    var today = dayKey(), e = entry(r.habit, day);
    if (secs < 1) S.msg = "Too short to save.";
    else if (secs > MAX_SET_S || (day !== today && day !== addDays(today, -1))) S.msg = "That was over an hour, so it wasn't saved.";
    else if (e.sets.length >= MAX_SETS) S.msg = "That's the most one day holds.";
    else { e.sets.push(secs); put(r.habit, day, e); saved(); S.msg = ""; try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {} }
    save(); redraw();
  }
  function cancel() { S.run = null; maybeStopTicker(); save(); redraw(); }
  // A routine's stopwatch (clock habits): its time goes into the day's minutes (rounded; 30 s at least, 3 hours at most),
  // on the day it started (today or yesterday). Several sessions a day add up.
  function clkStart(id) {
    if (S.clk[id]) return;
    S.clk[id] = Date.now(); S.hmsg[id] = ""; S.typing[id] = false; save(); startTicker(); redraw();
  }
  function clkStop(id) {
    var st = S.clk[id]; if (!st) return;
    var secs = Math.round((Date.now() - st) / 1000), day = dayKey(st), today = dayKey();
    delete S.clk[id]; maybeStopTicker();
    var e = entry(id, day), add = Math.max(1, Math.round(secs / 60));
    if (secs < MIN_CLOCK_S) S.hmsg[id] = "Under 30 seconds, so no time was added.";
    else if (secs > MAX_CLOCK_S || (day !== today && day !== addDays(today, -1))) S.hmsg[id] = "That ran over 3 hours, so it wasn't saved. Type the minutes instead.";
    else if (e.minutes >= MAX_MIN) S.hmsg[id] = "That's the most one day holds.";
    else {
      e.minutes = Math.min(MAX_MIN, e.minutes + add); put(id, day, e); keepOpen(id);
      S.hmsg[id] = "Added " + add + " min" + (day !== today ? " to yesterday." : ".");
      try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {}
    }
    save(); redraw();
  }
  function clkCancel(id) { delete S.clk[id]; S.hmsg[id] = ""; maybeStopTicker(); save(); redraw(); }

  // --- The card ----------------------------------------------------------------------------------------------------
  var styled = false;
  function css() {
    if (styled || typeof document === "undefined") return;
    styled = true;
    var st = document.createElement("style");
    st.textContent =
      ".hb-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 0 10px}" +
      ".hb-h b{font:700 18px var(--body);color:var(--text)}" +
      ".hb-fire{flex:none;font:700 16px var(--body);color:var(--gold);white-space:nowrap}" +
      ".hb-fire.zero{font:500 12px var(--mono);color:var(--muted)}" +
      ".hb-best{display:inline-block;margin:0 0 10px;padding:4px 10px;border:1px solid var(--gold);background:rgba(255,202,87,.14);color:var(--gold);font:700 13px var(--body)}" +
      ".hb-clock{display:block;text-align:center;font:500 52px/1.05 var(--mono);font-variant-numeric:tabular-nums;color:var(--muted);margin:0 0 10px;letter-spacing:.02em}" +
      ".hb-clock.on{color:var(--gold);text-shadow:0 0 18px rgba(255,202,87,.35)}" +
      ".hb-go{display:block;width:100%;min-height:56px;border:1px solid var(--gold);background:var(--gold);color:#03050b;font:800 20px var(--body);letter-spacing:.04em;cursor:pointer}" +
      ".hb-go.stop{background:var(--warn);border-color:var(--warn);color:#fff}" +
      ".hb-go:disabled{opacity:.45;cursor:default}" +
      ".hb-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}" +
      ".hb-btn{min-height:44px;padding:0 14px;background:none;border:1px solid var(--gold-dim);color:var(--text);font:600 15px var(--body);cursor:pointer}" +
      ".hb-btn.wide{flex:1 1 auto}" +
      ".hb-link{min-height:44px;padding:0 4px;background:none;border:0;color:var(--ice);font:600 14px var(--body);text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left}" +
      ".hb-sets{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}" +
      ".hb-set{min-height:44px;min-width:64px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:rgba(77,186,255,.08);border:1px solid var(--frame-dim);color:var(--text);font:600 15px var(--mono);cursor:pointer}" +
      ".hb-set i{font-style:normal;color:var(--muted);font:600 13px var(--body)}" +
      ".hb-set.top{border-color:var(--gold-dim)}" +
      ".hb-stats{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0 0;font:500 13px var(--mono);color:var(--muted)}" +
      ".hb-stats b{color:var(--text);font-weight:600}" +
      ".hb-msg{margin:8px 0 0;font:600 13px var(--body);color:var(--muted)}" +
      ".hb-min{display:flex;gap:10px;align-items:stretch}" +
      ".hb-min input{width:6.5em;min-height:48px;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:0 10px;font:400 18px var(--body)}" +
      ".hb-min .hb-btn{flex:1 1 auto;min-height:48px;border-color:var(--gold);color:var(--gold)}" +
      ".hb-edit{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 0;padding:10px;border:1px solid var(--gold-dim);background:rgba(255,202,87,.06)}" +
      ".hb-edit-t{flex:1 0 100%;font:600 13px var(--body);color:var(--muted)}" +
      ".hb-edit label{display:inline-flex;align-items:center;gap:6px;font:500 13px var(--body);color:var(--muted)}" +
      ".hb-edit input{width:4.2em;min-height:48px;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:0 8px;font:400 18px var(--mono);text-align:center}" +
      ".hb-edit .hb-btn{min-height:48px;border-color:var(--gold);color:var(--gold)}" +
      ".hb-chart{margin:4px 0 0}" +
      ".hb-chart-h{display:flex;justify-content:space-between;gap:8px;font:600 12px var(--body);color:var(--muted);margin:0 0 6px}" +
      ".hb-chart svg{display:block;width:100%;height:72px}" +
      ".hb-axis{display:flex;justify-content:space-between;font:500 11px var(--mono);color:var(--muted);margin-top:3px}" +
      ".hb-month{margin:8px 0 0;font:600 13px var(--body);color:var(--text)}" +
      ".hb-sep{border-top:1px solid var(--frame-dim);margin:14px 0}.hb-sep.thin{margin:0}" +
      ".win.hb-thin{padding:2px 12px}" +
      ".hb-line{display:flex;align-items:center;gap:8px;min-height:44px}" +
      ".hb-line-t{flex:1 1 auto;min-width:0;font:500 14px/1.35 var(--body);color:var(--muted)}" +
      ".hb-line-t b{color:var(--text);font-weight:700}.hb-line-t i{font-style:normal;color:var(--done);font-weight:700}" +
      ".hb-line .hb-link{flex:none}" +
      ".hb-links{display:flex;flex-wrap:wrap;column-gap:14px;margin-top:2px}" +
      ".hb-foot{display:flex;justify-content:space-between;gap:12px;border-top:1px solid var(--frame-dim);margin-top:6px}" +
      ".hb-prog{color:var(--muted);text-decoration:none}.hb-links .hb-prog{margin-left:auto}.hb-nw{white-space:nowrap}" +
      ".hb-check{display:block;width:100%;min-height:52px;border-color:var(--gold);color:var(--gold)}" +
      ".hb-clock.sm{font-size:40px;margin:0 0 8px}" +
      ".hb-secs-t{margin:12px 0 6px;font:600 13px var(--body);color:var(--muted)}" +
      ".hb-chips{display:flex;flex-wrap:wrap;gap:8px}" +
      ".hb-chip{min-height:44px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;background:none;border:1px solid var(--frame-dim);color:var(--text);font:600 14px var(--body);cursor:pointer;border-radius:22px}" +
      ".hb-chip[aria-pressed=true]{background:rgba(95,237,187,.14);border-color:var(--done);color:var(--done)}" +
      ".hb-chip[aria-pressed=true]::before{content:'✓';font-weight:800}" +
      ".hb-bars{display:grid;grid-template-columns:auto 1fr auto;gap:6px 10px;align-items:center;margin:12px 0 0;font:500 13px var(--body);color:var(--text)}" +
      ".hb-bars-h{grid-column:1/-1;font:600 12px var(--body);color:var(--muted)}" +
      ".hb-bar{height:10px;background:rgba(135,150,179,.18)}.hb-bar i{display:block;height:100%;background:var(--done);opacity:.8}" +
      ".hb-bars b{font:600 12px var(--mono);color:var(--muted);text-align:right;white-space:nowrap}" +
      ".hb-go:focus-visible,.hb-btn:focus-visible,.hb-link:focus-visible,.hb-set:focus-visible,.hb-chip:focus-visible{outline:2px solid var(--ice);outline-offset:2px}";
    document.head.appendChild(st);
  }

  function shortDate(day) { var p = day.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function chart(h, hb, entries, today) {
    if (hb.kind === "check") return null;
    var pts = series(entries, today, hb.kind, CHART_DAYS), top = max(pts.map(function (p) { return p.v; }));
    if (!top) return null;
    var W = 300, H = 72, bw = W / pts.length, svg = "";
    pts.forEach(function (p, i) {
      var x = (i * bw + 1).toFixed(1), w = (bw - 2).toFixed(1);
      if (p.v > 0) { var bh = Math.max(3, Math.round(p.v / top * (H - 4))); svg += '<rect x="' + x + '" y="' + (H - bh) + '" width="' + w + '" height="' + bh + '" fill="' + (p.day === today ? "#ffca57" : "#4dbaff") + '" opacity="' + (p.day === today ? 1 : .75) + '"/>'; }
      else if (p.done) svg += '<rect x="' + x + '" y="' + (H - 3) + '" width="' + w + '" height="3" fill="#5fedbb" opacity=".7"/>';
      else svg += '<rect x="' + x + '" y="' + (H - 1) + '" width="' + w + '" height="1" fill="#8796b3" opacity=".35"/>';
    });
    var unit = hb.kind === "timed" ? short : function (m) { return m + " min"; };
    var box = h("div", { class: "hb-chart" }, [
      h("div", { class: "hb-chart-h" }, [h("span", { text: hb.kind === "timed" ? "Longest hang, last 30 days" : "Minutes, last 30 days" }), h("span", { text: "Top " + unit(top) })]),
      h("div", { role: "img", "aria-label": (hb.kind === "timed" ? "Longest hang each day for the last 30 days. Top: " : "Minutes each day for the last 30 days. Top: ") + unit(top) + "." }),
      h("div", { class: "hb-axis" }, [h("span", { text: shortDate(pts[0].day) }), h("span", { text: "Today" })])]);
    box.children[1].innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true">' + svg + "</svg>";
    return box;
  }

  // How often each section was done in the last 30 days: a bar per section (out of 30 days). Null when none was.
  function sectionBars(h, hb, entries, today) {
    var rows = sectionCounts(entries, today, sectionNames(hb), CHART_DAYS);
    if (!rows.some(function (r) { return r.n > 0; })) return null;
    var kids = [h("span", { class: "hb-bars-h", text: "Sections, last 30 days" })];
    rows.forEach(function (r) {
      kids.push(h("span", { text: r.name }), h("span", { class: "hb-bar", role: "img", "aria-label": r.name + ": " + days(r.n) + " of the last 30" },
        [h("i", { style: "width:" + Math.round(r.n / CHART_DAYS * 100) + "%" })]), h("b", { text: days(r.n) }));
    });
    return h("div", { class: "hb-bars" }, kids);
  }

  // Compact (Luke, via Fit X review 26 Dec 2026: no tall cards to scroll past on Plan). Before today is done: name,
  // streak, stopwatch, Start and small links. Done: one line with an Open link; open stays open until the next save
  // (a hang, Done, minutes) or Close. Running: always open. The chart and month total sit behind "See progress",
  // closed by default and remembered on this phone.
  function saved() { S.open = {}; }
  // A habit with sections stays open after a save (time, Done), so the sections can still be picked; Close folds it.
  function keepOpen(id) { saved(); S.open[id] = true; }
  function afterSave(hb) { if (hb.sections) keepOpen(hb.id); else saved(); }
  function setProg(id, on) {
    S.prog[id] = on; if (!on) delete S.prog[id];
    try { localStorage.setItem(PROG_KEY + S.link, JSON.stringify(S.prog)); } catch (e) {}
    redraw();
  }
  function summary(hb, e, sk, nb) {
    var p = [];
    if (hb.kind === "timed" && e.sets.length) p.push(e.sets.length + (e.sets.length === 1 ? " hang" : " hangs"), (nb ? "new best " : "longest ") + short(max(e.sets)));
    else if (hb.kind === "minutes" && e.minutes) p.push(e.minutes + " min");
    else if (hb.kind !== "check" && !(e.sections || []).length) p.push("done, no time");
    if (hb.sections && (e.sections || []).length) p.push(e.sections.join(", "));
    return { text: p.join(" · "), fire: sk.n ? "🔥 " + days(sk.n) : "" };
  }
  // Edit or log a hang by hand (Luke, 26 Dec 2026: "I did a dead hang for 20 seconds. By the time I let go of the bar and
  // got to my phone, it said 27"; and a plank timed on another clock). i = the hang's place today, or -1 for a new one.
  function delHang(hb, today, i) {
    var x = entry(hb.id, today); var gone = x.sets.splice(i, 1); S.edit = null;
    S.undo = { habit: hb.id, day: today, i: i, s: gone[0], at: Date.now() }; put(hb.id, today, x); redraw();
    setTimeout(function () { if (S.undo && Date.now() - S.undo.at >= 6000) { S.undo = null; redraw(); } }, 6100);
  }
  function openEdit(hb, i) {
    S.edit = { habit: hb.id, i: i }; S.undo = null; S.msg = ""; redraw();
    setTimeout(function () { var el = typeof document !== "undefined" && document.querySelector("[data-hb-sec]"); if (el) { el.focus(); if (el.select) el.select(); } }, 0);
  }
  function editor(h, hb, today, i) {
    var cur = i >= 0 ? entry(hb.id, today).sets[i] || 0 : 0, m = Math.floor(cur / 60), sec = cur % 60;
    var mi = h("input", { type: "number", inputmode: "numeric", min: "0", max: "60", placeholder: "0", value: i >= 0 ? String(m) : "", "aria-label": "Minutes" });
    var se = h("input", { type: "number", inputmode: "numeric", min: "0", placeholder: "0", value: i >= 0 ? String(sec) : "", "aria-label": "Seconds", "data-hb-sec": "1" });
    function keep() {
      var n = (Math.round(Number(mi.value)) || 0) * 60 + (Math.round(Number(se.value)) || 0);
      if (!(n >= 1)) { S.msg = "Enter a time of at least 1 second."; redraw(); return; }
      if (n > MAX_SET_S) { S.msg = "That's over an hour, so it wasn't saved."; redraw(); return; }
      var x = entry(hb.id, today);
      if (i >= 0 && i < x.sets.length) x.sets[i] = n;
      else if (x.sets.length >= MAX_SETS) { S.msg = "That's the most one day holds."; S.edit = null; redraw(); return; }
      else x.sets.push(n);
      S.edit = null; S.msg = ""; put(hb.id, today, x); if (i < 0) saved(); redraw();
    }
    function enter(ev) { if (ev.key === "Enter") { ev.preventDefault(); keep(); } }
    mi.addEventListener("keydown", enter); se.addEventListener("keydown", enter);
    var kids = [h("span", { class: "hb-edit-t", text: i >= 0 ? "Change this hang to the time you really did" : "Log a time you did without the stopwatch" }),
      h("label", {}, [mi, "min"]), h("label", {}, [se, "sec"]),
      h("button", { type: "button", class: "hb-btn", text: "Save", onclick: keep })];
    if (i >= 0) kids.push(h("button", { type: "button", class: "hb-link", text: "Delete", onclick: function () { delHang(hb, today, i); } }));
    kids.push(h("button", { type: "button", class: "hb-link", text: "Cancel", onclick: function () { S.edit = null; S.msg = ""; redraw(); } }));
    return h("div", { class: "hb-edit", role: "group", "aria-label": i >= 0 ? "Change a hang" : "Log a time" }, kids);
  }
  function section(h, hb, today) {
    var entries = entriesOf(hb.id), e = entry(hb.id, today), sk = streak(entries, today), yest = addDays(today, -1), ye = entry(hb.id, yest);
    // running: the hang's stopwatch on this habit, or this routine's own stopwatch.
    var running = (S.run && S.run.habit === hb.id) || !!(hb.clock && S.clk[hb.id]), done = isDone(e), open = running || !done || !!S.open[hb.id], kids = [];
    var nb = hb.kind === "timed" ? newBest(entries, today) : 0;
    if (!open) {
      var sm = summary(hb, e, sk, nb);
      return { compact: true, kids: [h("div", { class: "hb-line" }, [h("span", { class: "hb-line-t" }, [h("b", { text: hb.name }), h("i", { text: " ✓" }),
        sm.text ? " · " + sm.text : "", sm.fire ? " · " : "", sm.fire ? h("span", { class: "hb-nw", text: sm.fire }) : null]),
        h("button", { type: "button", class: "hb-link", text: "Open", "aria-label": "Open " + hb.name, onclick: function () { S.open[hb.id] = true; redraw(); } })])] };
    }
    kids.push(h("div", { class: "hb-h" }, [h("b", { text: hb.name + (done ? " ✓" : "") }),
      sk.n ? h("span", { class: "hb-fire", "aria-label": "Streak: " + days(sk.n) + " in a row", text: "🔥 " + days(sk.n) }) : h("span", { class: "hb-fire zero", text: "No streak yet" })]));
    if (nb) kids.push(h("div", { class: "hb-best", text: "New best: " + short(nb) }));

    if (hb.kind === "timed") {
      var full = e.sets.length >= MAX_SETS;
      kids.push(h("span", { class: "hb-clock" + (running ? " on" : ""), "data-hb-clock": running ? "1" : null, role: "timer", "aria-live": "off", text: clock(running ? elapsed() : 0) }));
      if (running) {
        kids.push(h("button", { type: "button", class: "hb-go stop", text: "Stop", onclick: function () { stop(); } }));
        kids.push(h("div", { class: "hb-row" }, [h("button", { type: "button", class: "hb-link", text: "Cancel (don't save)", onclick: function () { cancel(); } })]));
      } else {
        kids.push(h("button", { type: "button", class: "hb-go", text: "Start", disabled: full || (S.run && S.run.habit !== hb.id) ? true : null, onclick: function () { start(hb.id); } }));
      }
      if (S.msg && !running) kids.push(h("p", { class: "hb-msg", role: "status", text: S.msg }));
      if (e.sets.length && !running) {
        var top = max(e.sets);
        kids.push(h("div", { class: "hb-sets", role: "group", "aria-label": "Today's hangs (tap one to change or delete it)" }, e.sets.map(function (s, i) {
          return h("button", { type: "button", class: "hb-set" + (s === top ? " top" : ""), "aria-label": "Change or delete the " + clock(s) + " hang", title: "Change or delete",
            onclick: function () { openEdit(hb, i); } }, [clock(s), h("i", { text: "✎" })]);
        })));
        kids.push(h("div", { class: "hb-stats" }, [h("span", {}, ["Hangs ", h("b", { text: String(e.sets.length) })]),
          h("span", {}, ["Longest ", h("b", { text: short(top) })]), h("span", {}, ["Total ", h("b", { text: long(sum(e.sets)) })])]));
      }
      var ed = S.edit && S.edit.habit === hb.id && !running ? S.edit : null;
      if (ed && ed.i >= e.sets.length) ed = S.edit = null;
      if (ed) kids.push(editor(h, hb, today, ed.i));
      if (S.undo && S.undo.habit === hb.id && S.undo.day === today) kids.push(h("div", { class: "hb-row" }, [h("span", { class: "hb-msg", style: "margin:0", text: "Hang deleted." }),
        h("button", { type: "button", class: "hb-link", text: "Undo", onclick: function () { var u = S.undo, x = entry(hb.id, today); S.undo = null; x.sets.splice(Math.min(u.i, x.sets.length), 0, u.s); put(hb.id, today, x); redraw(); } })]));
    } else if (hb.kind === "minutes") {
      if (hb.clock) {  // the routine's stopwatch: Start/Stop; the time adds to today's minutes
        kids.push(h("span", { class: "hb-clock sm" + (running ? " on" : ""), "data-hb-clock": running ? hb.id : null, role: "timer", "aria-live": "off", text: clock(running ? clkElapsed(hb.id) : 0) }));
        if (running) {
          kids.push(h("button", { type: "button", class: "hb-go stop", text: "Stop", "aria-label": "Stop the " + hb.name + " stopwatch", onclick: function () { clkStop(hb.id); } }));
          kids.push(h("div", { class: "hb-row" }, [h("button", { type: "button", class: "hb-link", text: "Cancel (don't save)", onclick: function () { clkCancel(hb.id); } })]));
        } else kids.push(h("button", { type: "button", class: "hb-go", text: "Start", "aria-label": "Start the " + hb.name + " stopwatch", disabled: e.minutes >= MAX_MIN ? true : null, onclick: function () { clkStart(hb.id); } }));
        if (S.hmsg[hb.id] && !running) kids.push(h("p", { class: "hb-msg", role: "status", text: S.hmsg[hb.id] }));
      }
      if (e.minutes && !running) kids.push(h("div", { class: "hb-row", style: hb.clock ? "margin:8px 0 0" : "margin:0 0 6px" }, [h("span", { class: "hb-stats", style: "margin:0" }, ["Today ", h("b", { text: e.minutes + " min" })]),
        h("button", { type: "button", class: "hb-link", text: "Clear", "aria-label": "Clear today's minutes", onclick: function () { var x = entry(hb.id, today); x.minutes = 0; S.hmsg[hb.id] = ""; put(hb.id, today, x); redraw(); } })]));
      if (!running && (!hb.clock || S.typing[hb.id])) {  // with a stopwatch, typing minutes sits behind "Type minutes"
        var inp = h("input", { type: "number", inputmode: "numeric", min: "1", max: String(MAX_MIN), placeholder: "Minutes", "aria-label": "Minutes of " + hb.name, "data-hb-min": hb.id, value: S.dmin[hb.id] || "" });
        inp.addEventListener("input", function () { if (inp.value) S.dmin[hb.id] = inp.value; else delete S.dmin[hb.id]; });
        var addMin = function () {
          var n = Math.round(Number(inp.value)); if (!(n >= 1)) { inp.focus(); return; }
          delete S.dmin[hb.id]; var x = entry(hb.id, today); x.minutes = Math.min(MAX_MIN, x.minutes + n); S.typing[hb.id] = false; S.hmsg[hb.id] = ""; put(hb.id, today, x); afterSave(hb); redraw(); };
        inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); addMin(); } });
        kids.push(h("div", { class: "hb-min", style: hb.clock ? "margin-top:10px" : null }, [inp, h("button", { type: "button", class: "hb-btn", text: "Add minutes", onclick: addMin }),
          hb.clock ? h("button", { type: "button", class: "hb-link", text: "Cancel", onclick: function () { S.typing[hb.id] = false; delete S.dmin[hb.id]; redraw(); } }) : null]));
      }
      var names = hb.sections ? sectionNames(hb) : [];
      e.sections.forEach(function (x) { if (names.indexOf(x) === -1) names.push(x); });  // a name renamed since stays tappable
      if (names.length) {
        kids.push(h("p", { class: "hb-secs-t", text: "Sections done today" }));
        kids.push(h("div", { class: "hb-chips", role: "group", "aria-label": "Sections of " + hb.name + " done today" }, names.map(function (nm) {
          var on = e.sections.indexOf(nm) !== -1;
          return h("button", { type: "button", class: "hb-chip", "aria-pressed": on ? "true" : "false", text: nm, onclick: function () {
            var x = entry(hb.id, today), at = x.sections.indexOf(nm); takeDraft(hb.id, x);
            if (at !== -1) x.sections.splice(at, 1); else if (x.sections.length < MAX_SECTIONS) x.sections.push(nm);
            put(hb.id, today, x); keepOpen(hb.id); redraw(); } });
        })));
      }
    } else if (!done) {
      kids.push(h("button", { type: "button", class: "hb-btn hb-check", text: "Mark done today", onclick: function () { var x = entry(hb.id, today); x.mark = true; put(hb.id, today, x); saved(); redraw(); } }));
    }
    // Small links: a plain Done (the day counts with no time), yesterday, and the progress toggle.
    var links = [];
    if (hb.kind === "timed" && !running && !(S.edit && S.edit.habit === hb.id) && e.sets.length < MAX_SETS) links.push(h("button", { type: "button", class: "hb-link", text: "Log a time",
      onclick: function () { S.open[hb.id] = true; openEdit(hb, -1); } }));
    if (hb.clock && !running && !S.typing[hb.id]) links.push(h("button", { type: "button", class: "hb-link", text: "Type minutes",
      onclick: function () { S.typing[hb.id] = true; S.open[hb.id] = true; S.hmsg[hb.id] = ""; redraw();
        setTimeout(function () { var el = typeof document !== "undefined" && document.querySelector('[data-hb-min="' + hb.id + '"]'); if (el) el.focus(); }, 0); } }));
    if (!done && !running && hb.kind !== "check") links.push(h("button", { type: "button", class: "hb-link", text: "Done (no time)", "aria-label": "Done (no time): " + hb.name,
      onclick: function () { var x = entry(hb.id, today); if (!takeDraft(hb.id, x)) x.mark = true; put(hb.id, today, x); afterSave(hb); redraw(); } }));
    if (done && e.mark && !e.sets.length && !e.minutes && !e.sections.length) links.push(h("button", { type: "button", class: "hb-link", text: "Undo done today",
      onclick: function () { var x = entry(hb.id, today); x.mark = false; put(hb.id, today, x); redraw(); } }));
    if (!running && !isDone(ye)) links.push(h("button", { type: "button", class: "hb-link", text: "Forgot yesterday? Mark it done",
      onclick: function () { var x = entry(hb.id, yest); x.mark = true; put(hb.id, yest, x); saved(); redraw(); } }));
    else if (!running && ye.mark && !ye.sets.length && !ye.minutes && !ye.sections.length) links.push(h("button", { type: "button", class: "hb-link", text: "Undo yesterday",
      onclick: function () { var x = entry(hb.id, yest); x.mark = false; put(hb.id, yest, x); redraw(); } }));
    var ch = null, mt = 0, po = !!S.prog[hb.id], foot = [], sb = null;
    if (!running) {
      ch = chart(h, hb, entries, today); mt = monthTotal(entries, today, hb.kind); sb = hb.sections ? sectionBars(h, hb, entries, today) : null;
      if (ch || mt || sb) foot.push(h("button", { type: "button", class: "hb-link hb-prog", "aria-expanded": po ? "true" : "false", text: po ? "Hide progress ▴" : "See progress ▾", "aria-label": (po ? "Hide progress: " : "See progress: ") + hb.name,
        onclick: function () { setProg(hb.id, !po); } }));
      if (done) foot.push(h("button", { type: "button", class: "hb-link", text: "Close", "aria-label": "Close " + hb.name, onclick: function () { var x = entry(hb.id, today); if (takeDraft(hb.id, x)) put(hb.id, today, x); delete S.open[hb.id]; redraw(); } }));
    }
    if (!done) { links = links.concat(foot); foot = []; }  // before it's done: one row of small links
    if (links.length) kids.push(h("div", { class: "hb-links" }, links));
    if (!running) {
      if (foot.length) kids.push(h("div", { class: "hb-foot" }, foot));
      if (po && ch) kids.push(ch);
      if (po && mt) kids.push(h("p", { class: "hb-month", text: "This month: " + (hb.kind === "timed" ? long(mt) : hb.kind === "minutes" ? mt + " min" : days(mt)) }));
      if (po && sb) kids.push(sb);
    }
    return { compact: false, kids: kids };
  }

  // card(h): the DAILY HABIT window, or null (no habits for this link, or switched off). All done and closed: thin lines.
  function card(h) {
    if (OFF || !S.list.length) return null;
    css();
    var today = dayKey(), secs = S.list.map(function (hb) { return section(h, hb, today); });
    var thin = secs.every(function (x) { return x.compact; }), kids = thin ? [] : [h("h2", { text: S.list.length > 1 ? "DAILY HABITS" : "DAILY HABIT" })];
    secs.forEach(function (x, i) { if (i) kids.push(h("div", { class: thin ? "hb-sep thin" : "hb-sep" })); kids = kids.concat(x.kids); });
    var waiting = Object.keys(S.dirty).length;
    if (waiting && (!S.net || (typeof navigator !== "undefined" && navigator.onLine === false))) kids.push(h("p", { class: "note", style: "margin:6px 0 0", text: "Saved on this phone. It syncs when you're back online." }));
    else if (S.note) kids.push(h("p", { class: "note", style: "margin:6px 0 0", text: S.note }));
    if (S.run || Object.keys(S.clk).length) startTicker();
    // The day changes at midnight: draw again then, so "today" moves on.
    clearTimeout(card.mid); var n = new Date(); n.setHours(24, 0, 2, 0);
    card.mid = setTimeout(redraw, Math.min(n.getTime() - Date.now(), 2147483000));
    return h("div", { class: "win hb" + (thin ? " hb-thin" : ""), id: "habit" }, kids);
  }

  var api = { init: init, take: take, card: card, flush: flush, wipe: wipe, state: S, OFF: OFF,
    math: { dayKey: dayKey, addDays: addDays, isDone: isDone, streak: streak, newBest: newBest, monthTotal: monthTotal, series: series,
      clock: clock, short: short, long: long, fromServer: fromServer, cleanList: cleanList,
      cleanSections: cleanSections, sectionNames: sectionNames, sectionCounts: sectionCounts } };
  g.HMFHabit = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
