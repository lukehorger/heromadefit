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
// One clear save (Luke, 27 Dec 2026: the card mixed three save paths and was unclear; "Add those"). A minutes habit has
// one minutes box (today's total: what is typed, or the saved minutes with the stopwatch's time added) and one primary
// "Save today" button that saves the box with the picked areas and folds the card to the done line ("Mobility routine ✓
// · 15 min · Hips, Legs · 🔥 3 days"). A typed number is a draft until then, kept on this phone (its own localStorage key,
// today only) so a reload or a chip tap never loses it; a chip still saves the day on tap (with the box's number), so
// nothing is lost offline, and Save today is the finish. Reopening a saved day shows the box and chips as saved, to
// change and Save again. Every save shows a short "Saved ✓ …" line (role=status), e.g. "Saved ✓ 0:42 · today 3 hangs".
// Daily goal (28 Dec 2026, Coach Tom on the call: Luke's dead hangs are 3 minutes a day in all, in sets through the day):
// a timed habit may carry goal_s (seconds a day, from the script). The card says how far today's hangs are
// ("Goal 3 min a day, in sets · 1 min 52 s so far", "Goal reached ✓"). It never changes what counts as done: any hang
// keeps the streak, as before.
(function (g) {
  "use strict";
  var OFF = false;  // page-side kill switch: true hides the card and sends nothing, whatever the script says

  var KINDS = ["timed", "minutes", "check"];
  var MAX_SETS = 50, MAX_SET_S = 3600, MAX_MIN = 1440, CHART_DAYS = 30;
  var MAX_SECTIONS = 8, MAX_CLOCK_S = 3 * 3600, MIN_CLOCK_S = 30;  // sections a day; a routine's stopwatch: 30 s to 3 hours
  var KEY = "hmf-habit:", PROG_KEY = "hmf-habit-prog:", CLK_KEY = "hmf-habit-clock:", DRAFT_KEY = "hmf-habit-draft:";
  var FLASH_MS = 8000;  // how long "Saved ✓ …" shows after a save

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
      if (o.kind === "timed" && typeof x.goal_s === "number" && Math.floor(x.goal_s) === x.goal_s && x.goal_s >= 10 && x.goal_s <= 3600) o.goal_s = x.goal_s;  // 28 Dec 2026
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
    clk: {}, hmsg: {}, dmin: {}, flash: {} };
  // S.dmin: {habit: {day, v}} the minutes box's number typed but not saved yet (today's total, as typed), kept across
  // redraws and reloads (DRAFT_KEY). S.flash: {habit: {at, text}} the "Saved ✓ …" line after a save.
  function hasLS() { try { return typeof localStorage !== "undefined" && !!localStorage; } catch (e) { return false; } }
  function draftOf(id, day) { var d = S.dmin[id]; return d && d.day === day ? d.v : null; }
  function saveDrafts() {
    if (!S.link || !hasLS()) return;
    try { if (Object.keys(S.dmin).length) localStorage.setItem(DRAFT_KEY + S.link, JSON.stringify(S.dmin)); else localStorage.removeItem(DRAFT_KEY + S.link); } catch (e) {}
  }
  function setDraft(id, day, v) { if (v == null) delete S.dmin[id]; else S.dmin[id] = { day: day, v: String(v).slice(0, 8) }; saveDrafts(); }
  // The box's text as whole minutes: "" is 0 (the box was emptied); -1 when it isn't 0-1440.
  function draftMin(v) { var t = String(v == null ? "" : v).trim(); if (t === "") return 0; var n = Number(t); return n >= 0 && n <= MAX_MIN ? Math.round(n) : -1; }
  // The typed number goes into x (an entry of that day) as its minutes — so a chip tap, the stopwatch or Done never
  // loses it (Luke 27 Dec). True when it did.
  function takeDraft(id, x, day) { var v = draftOf(id, day), n = draftMin(v); if (v == null || n < 0) return false; x.minutes = n; setDraft(id, day, null); return true; }
  // R8-3: when the line's time is up only that line goes (no redraw: a whole-page redraw reset a hang being corrected
  // and closed the keyboard on a set's reps). Not while a hang is being edited; the editor's own Save/Cancel redraws.
  function flash(id, text) { S.flash[id] = { at: Date.now(), text: text }; setTimeout(function () { unflash(id); }, FLASH_MS + 100); }
  function unflash(id) {
    if (S.edit || flashOf(id)) return;  // a newer flash has its own timer
    delete S.flash[id];
    if (typeof document === "undefined") return;
    var els = document.querySelectorAll(".hb-saved");
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute("data-hb-saved") === id && els[i].parentNode) els[i].parentNode.removeChild(els[i]);
  }
  // R8-3: Enter in a habit box saves and closes the keyboard (the page holds a redraw while a box has focus).
  function unfocus() {
    if (typeof document === "undefined" || !document.getElementById) return;
    var a = document.activeElement, box = document.getElementById("habit");
    if (a && box && box !== a && box.contains(a) && a.blur) a.blur();
  }
  function flashOf(id) { var f = S.flash[id]; return f && Date.now() - f.at < FLASH_MS ? f.text : ""; }
  function hangs(n) { return n + (n === 1 ? " hang" : " hangs"); }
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
    S.dmin = {};  // typed minutes not saved yet: today's only (an older day's draft is dropped)
    if (S.link && hasLS()) try {
      var dr = JSON.parse(localStorage.getItem(DRAFT_KEY + S.link) || "{}") || {}, td = dayKey();
      Object.keys(dr).forEach(function (id) { if (dr[id] && dr[id].day === td && typeof dr[id].v === "string") S.dmin[id] = { day: td, v: dr[id].v.slice(0, 8) }; });
      saveDrafts();
    } catch (e) {}
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("online", function () { S.net = true; flush(); });
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") tick(); });
    }
    if (S.run || Object.keys(S.clk).length) startTicker();
    setTimeout(flush, 0);
  }
  function wipe(link) {
    try { ["", PROG_KEY, CLK_KEY, DRAFT_KEY].forEach(function (p) { localStorage.removeItem((p || KEY) + String(link || S.link)); }); } catch (e) {}
    S.list = []; S.days = {}; S.dirty = {}; S.run = null; S.clk = {}; S.dmin = {}; S.flash = {};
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
    S.run = { habit: id, start: Date.now() }; S.undo = null; S.msg = ""; S.edit = null; delete S.flash[id]; save(); startTicker(); redraw();
  }
  function stop() {
    if (!S.run) return;
    var r = S.run, secs = Math.round((Date.now() - r.start) / 1000), day = dayKey(r.start);
    S.run = null; maybeStopTicker();
    var today = dayKey(), e = entry(r.habit, day);
    if (secs < 1) S.msg = "Too short to save.";
    else if (secs > MAX_SET_S || (day !== today && day !== addDays(today, -1))) S.msg = "That was over an hour, so it wasn't saved.";
    else if (e.sets.length >= MAX_SETS) S.msg = "That's the most one day holds.";
    else {
      e.sets.push(secs); put(r.habit, day, e); saved(); S.msg = "";
      flash(r.habit, "Saved ✓ " + clock(secs) + " · " + (day === today ? "today " : "yesterday ") + hangs(e.sets.length));
      try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {}
    }
    save(); redraw();
  }
  function cancel() { S.run = null; maybeStopTicker(); save(); redraw(); }
  // A routine's stopwatch (clock habits): its time goes into the day's minutes (rounded; 30 s at least, 3 hours at most),
  // on the day it started (today or yesterday). Several sessions a day add up.
  function clkStart(id) {
    if (S.clk[id]) return;
    S.clk[id] = Date.now(); S.hmsg[id] = ""; delete S.flash[id]; save(); startTicker(); redraw();
  }
  // Stop saves the time at once (added to the day's minutes, with any number typed in the box first) and keeps the card
  // open, so the areas can be picked before Save today.
  function clkStop(id) {
    var st = S.clk[id]; if (!st) return;
    var secs = Math.round((Date.now() - st) / 1000), day = dayKey(st), today = dayKey(), hb = habitOf(id);
    delete S.clk[id]; maybeStopTicker();
    var e = entry(id, day), add = Math.max(1, Math.round(secs / 60));
    if (secs < MIN_CLOCK_S) S.hmsg[id] = "Under 30 seconds, so no time was added.";
    else if (secs > MAX_CLOCK_S || (day !== today && day !== addDays(today, -1))) S.hmsg[id] = "That ran over 3 hours, so it wasn't saved. Type the minutes instead.";
    else if (e.minutes >= MAX_MIN) S.hmsg[id] = "That's the most one day holds.";
    else {
      takeDraft(id, e, day);
      e.minutes = Math.min(MAX_MIN, e.minutes + add); put(id, day, e); keepOpen(id);
      S.hmsg[id] = day !== today ? "Added " + add + " min to yesterday (" + e.minutes + " min)."
        : "Added " + add + " min · today " + e.minutes + " min. " + (hb && hb.sections ? "Pick the areas you did, then press Save today." : "Press Save today to finish.");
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
      ".hb-btn{min-height:48px;padding:0 14px;background:none;border:1px solid var(--gold-dim);color:var(--text);font:600 15px var(--body);cursor:pointer}" +
      ".hb-btn.wide{flex:1 1 auto}" +
      ".hb-link{min-height:48px;padding:0 4px;background:none;border:0;color:var(--ice);font:600 14px var(--body);text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left}" +
      ".hb-sets{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}" +
      ".hb-set{min-height:48px;min-width:64px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:rgba(77,186,255,.08);border:1px solid var(--frame-dim);color:var(--text);font:600 15px var(--mono);cursor:pointer}" +
      ".hb-set i{font-style:normal;color:var(--muted);font:600 13px var(--body)}" +
      ".hb-set.top{border-color:var(--gold-dim)}" +
      ".hb-stats{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0 0;font:500 13px var(--mono);color:var(--muted)}" +
      ".hb-stats b{color:var(--text);font-weight:600}" +
      ".hb-goal{margin:0 0 8px;font:500 13px var(--mono);color:var(--muted)}" +
      ".hb-msg{margin:8px 0 0;font:600 13px var(--body);color:var(--muted)}" +
      ".hb-min{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0 0;font:600 14px var(--body);color:var(--muted)}" +
      ".hb-min input{width:5.5em;min-height:48px;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:0 10px;font:400 18px var(--body)}" +
      ".hb-min-u{color:var(--muted)}.hb-unsaved{font:600 12px var(--body);color:var(--gold)}" +
      ".hb-now{margin:0 0 10px;font:500 13px/1.4 var(--body);color:var(--muted)}.hb-now b{color:var(--text);font-weight:600}" +
      ".hb-saved{margin:0 0 8px;font:700 13px/1.4 var(--body);color:var(--done)}.hb-line+.hb-saved{margin:-6px 0 6px}" +
      ".hb-sw{display:flex;gap:12px;align-items:center}.hb-sw .hb-clock{flex:none;margin:0;min-width:3.1em;font-size:34px;text-align:left}" +
      ".hb-sw .hb-btn{flex:1 1 auto;border-color:var(--gold);color:var(--gold)}" +
      ".hb-go.save{margin-top:14px}" +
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
      ".hb-line{display:flex;align-items:center;gap:8px;min-height:48px}" +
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
      ".hb-chip{min-height:48px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;background:none;border:1px solid var(--frame-dim);color:var(--text);font:600 14px var(--body);cursor:pointer;border-radius:24px}" +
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
    var kids = [h("span", { class: "hb-bars-h", text: "Areas, last 30 days" })];
    rows.forEach(function (r) {
      kids.push(h("span", { text: r.name }), h("span", { class: "hb-bar", role: "img", "aria-label": r.name + ": " + days(r.n) + " of the last 30" },
        [h("i", { style: "width:" + Math.round(r.n / CHART_DAYS * 100) + "%" })]), h("b", { text: days(r.n) }));
    });
    return h("div", { class: "hb-bars" }, kids);
  }

  // Compact (Luke, via Fit X review 26 Dec 2026: no tall cards to scroll past on Plan). Before today is done: name,
  // streak, stopwatch, Start and small links. Done: one line with an Open link; open stays open until the next save
  // (a hang, Done, Save today) or Close. Running: always open. The chart and month total sit behind "See progress",
  // closed by default and remembered on this phone.
  function saved() { S.open = {}; }
  // Stays open after the routine's stopwatch or a chip, so the areas can still be picked; Save today folds it.
  function keepOpen(id) { saved(); S.open[id] = true; }
  // Save today (a minutes habit): the box's number becomes the day's minutes, with the areas as picked (a chip saves on
  // tap already); then the card folds to its done line and says "Saved ✓ …". Nothing logged: says what to do instead.
  function saveToday(hb, today, inp) {
    unfocus();
    var x = entry(hb.id, today), was = JSON.stringify(x), v = inp ? inp.value : draftOf(hb.id, today);
    if (v == null) v = x.minutes ? String(x.minutes) : "";
    var n = draftMin(v);
    if (n < 0) { S.hmsg[hb.id] = "Type whole minutes, from 0 to " + MAX_MIN + "."; redraw(); return; }
    x.minutes = n; setDraft(hb.id, today, null);
    var changed = JSON.stringify(x) !== was;
    if (!isDone(x)) {
      if (changed) put(hb.id, today, x);
      S.hmsg[hb.id] = changed ? "Today's minutes are cleared. Nothing is logged for today."
        : "Nothing to save yet. Type the minutes" + (hb.sections ? ", pick the areas you did" : "") + " or tap Done (no time).";
      redraw(); return;
    }
    if (changed) put(hb.id, today, x);
    S.hmsg[hb.id] = ""; delete S.open[hb.id];
    // The done line names the areas; the Saved line counts them (short, and what a screen reader announces).
    var sv = []; if (x.minutes) sv.push(x.minutes + " min"); if (x.sections.length) sv.push(x.sections.length + (x.sections.length === 1 ? " area" : " areas"));
    flash(hb.id, "Saved ✓ " + (sv.join(" · ") || "done, no time"));
    try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
    redraw();
  }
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
    if (hb.kind === "timed" && hb.goal_s && e.sets.length) p.push(goalWord(hb, e));  // 28 Dec 2026: the daily goal
    if (hb.sections && (e.sections || []).length) p.push(e.sections.join(", "));
    return { text: p.join(" · "), fire: sk.n ? "🔥 " + days(sk.n) : "" };
  }
  // 28 Dec 2026: today's total against the daily goal: "1 min 52 s of 3 min" or "goal reached ✓".
  function goalWord(hb, e) { var t = sum(e.sets); return t >= hb.goal_s ? "goal reached ✓" : long(t) + " of " + long(hb.goal_s); }
  // The open card's goal line: what the goal is, and how far today is.
  function goalLine(hb, e) {
    var t = sum(e.sets);
    return "Goal " + long(hb.goal_s) + " a day, in sets through the day · " + (t >= hb.goal_s ? "reached ✓ (" + long(t) + " today)" : t ? long(t) + " so far" : "nothing yet today");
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
      unfocus();
      var n = (Math.round(Number(mi.value)) || 0) * 60 + (Math.round(Number(se.value)) || 0);
      if (!(n >= 1)) { S.msg = "Enter a time of at least 1 second."; redraw(); return; }
      if (n > MAX_SET_S) { S.msg = "That's over an hour, so it wasn't saved."; redraw(); return; }
      var x = entry(hb.id, today);
      if (i >= 0 && i < x.sets.length) x.sets[i] = n;
      else if (x.sets.length >= MAX_SETS) { S.msg = "That's the most one day holds."; S.edit = null; redraw(); return; }
      else x.sets.push(n);
      S.edit = null; S.msg = ""; put(hb.id, today, x); if (i < 0) saved();
      flash(hb.id, "Saved ✓ " + clock(n) + (i < 0 ? " · today " + hangs(x.sets.length) : " (changed)")); redraw();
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
    // R8-18: minutes typed but not saved keep the card open (folded, the done line hid them and they were never sent).
    var dv0 = hb.kind === "minutes" ? draftOf(hb.id, today) : null, unsaved = dv0 != null && draftMin(dv0) !== e.minutes;
    var running = (S.run && S.run.habit === hb.id) || !!(hb.clock && S.clk[hb.id]), done = isDone(e), open = running || !done || unsaved || !!S.open[hb.id], kids = [];
    var nb = hb.kind === "timed" ? newBest(entries, today) : 0;
    if (!open) {
      var sm = summary(hb, e, sk, nb);
      return { compact: true, kids: [h("div", { class: "hb-line" }, [h("span", { class: "hb-line-t" }, [h("b", { text: hb.name }), h("i", { text: " ✓" }),
        sm.text ? " · " + sm.text : "", sm.fire ? " · " : "", sm.fire ? h("span", { class: "hb-nw", text: sm.fire }) : null]),
        h("button", { type: "button", class: "hb-link", text: "Open", "aria-label": "Open " + hb.name, onclick: function () { S.open[hb.id] = true; delete S.flash[hb.id]; redraw(); } })]),
        flashOf(hb.id) ? h("p", { class: "hb-saved", role: "status", "data-hb-saved": hb.id, text: flashOf(hb.id) }) : null] };
    }
    kids.push(h("div", { class: "hb-h" }, [h("b", { text: hb.name + (done ? " ✓" : "") }),
      sk.n ? h("span", { class: "hb-fire", "aria-label": "Streak: " + days(sk.n) + " in a row", text: "🔥 " + days(sk.n) }) : h("span", { class: "hb-fire zero", text: "No streak yet" })]));
    if (nb) kids.push(h("div", { class: "hb-best", text: "New best: " + short(nb) }));
    if (!running && flashOf(hb.id)) kids.push(h("p", { class: "hb-saved", role: "status", "data-hb-saved": hb.id, text: flashOf(hb.id) }));

    if (hb.kind === "timed") {
      var full = e.sets.length >= MAX_SETS;
      if (hb.goal_s) kids.push(h("p", { class: "hb-goal", "data-hb-goal": hb.id, text: goalLine(hb, e) }));  // 28 Dec 2026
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
      // What is saved for today, so a reopened day shows it plainly (the box and chips below are what Save today keeps).
      var dv = draftOf(hb.id, today), boxVal = dv != null ? dv : e.minutes ? String(e.minutes) : "";
      if (done) kids.push(h("p", { class: "hb-now" }, ["Saved today: ", h("b", { text: summary(hb, e, sk, 0).text })]));
      if (hb.clock) {  // the routine's stopwatch: Start/Stop; Stop saves its time into today's minutes (the box)
        if (running) {
          kids.push(h("span", { class: "hb-clock sm on", "data-hb-clock": hb.id, role: "timer", "aria-live": "off", text: clock(clkElapsed(hb.id)) }));
          kids.push(h("button", { type: "button", class: "hb-go stop", text: "Stop", "aria-label": "Stop the " + hb.name + " stopwatch", onclick: function () { clkStop(hb.id); } }));
          kids.push(h("div", { class: "hb-row" }, [h("button", { type: "button", class: "hb-link", text: "Cancel (don't save)", onclick: function () { clkCancel(hb.id); } })]));
        } else kids.push(h("div", { class: "hb-sw" }, [h("span", { class: "hb-clock sm", role: "timer", "aria-live": "off", text: clock(0) }),
          h("button", { type: "button", class: "hb-btn", text: "Start stopwatch", "aria-label": "Start the " + hb.name + " stopwatch", disabled: e.minutes >= MAX_MIN ? true : null, onclick: function () { clkStart(hb.id); } })]));
      }
      if (S.hmsg[hb.id] && !running) kids.push(h("p", { class: "hb-msg", role: "status", text: S.hmsg[hb.id] }));
      var inp = null;
      if (!running) {  // one box: today's minutes (typed, or the saved minutes with the stopwatch's time added)
        inp = h("input", { type: "number", inputmode: "numeric", min: "0", max: String(MAX_MIN), placeholder: "0", "aria-label": "Minutes of " + hb.name + " today", "data-hb-min": hb.id, value: boxVal });
        var un = h("span", { class: "hb-unsaved", text: dv != null && draftMin(dv) !== e.minutes ? "Not saved yet" : "" });
        inp.addEventListener("input", function () {
          var same = draftMin(inp.value) === e.minutes && (inp.value !== "" || !e.minutes);
          setDraft(hb.id, today, same ? null : inp.value); un.textContent = same ? "" : "Not saved yet";
        });
        inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); saveToday(hb, today, inp); } });
        kids.push(h("label", { class: "hb-min" }, [h("span", { text: "Minutes today" }), inp, h("span", { class: "hb-min-u", text: "min" }), un]));
      }
      var names = hb.sections ? sectionNames(hb) : [];
      e.sections.forEach(function (x) { if (names.indexOf(x) === -1) names.push(x); });  // a name renamed since stays tappable
      if (names.length) {
        kids.push(h("p", { class: "hb-secs-t", text: "Areas done today" }));
        // A chip saves the day on tap (with the box's number, so it's never lost) and keeps the card open for Save today.
        kids.push(h("div", { class: "hb-chips", role: "group", "aria-label": "Areas of " + hb.name + " done today" }, names.map(function (nm) {
          var on = e.sections.indexOf(nm) !== -1;
          return h("button", { type: "button", class: "hb-chip", "aria-pressed": on ? "true" : "false", text: nm, onclick: function () {
            var x = entry(hb.id, today), at = x.sections.indexOf(nm); takeDraft(hb.id, x, today);
            if (at !== -1) x.sections.splice(at, 1); else if (x.sections.length < MAX_SECTIONS) x.sections.push(nm);
            S.hmsg[hb.id] = ""; put(hb.id, today, x); keepOpen(hb.id); redraw(); } });
        })));
      }
      if (!running) kids.push(h("button", { type: "button", class: "hb-go save", text: "Save today", "aria-label": "Save today: " + hb.name, onclick: function () { saveToday(hb, today, inp); } }));
    } else if (!done) {
      kids.push(h("button", { type: "button", class: "hb-btn hb-check", text: "Mark done today", onclick: function () { var x = entry(hb.id, today); x.mark = true; put(hb.id, today, x); saved(); flash(hb.id, "Saved ✓ done today"); redraw(); } }));
    }
    // Small links: a plain Done (the day counts with no time), yesterday, and the progress toggle.
    var links = [];
    if (hb.kind === "timed" && !running && !(S.edit && S.edit.habit === hb.id) && e.sets.length < MAX_SETS) links.push(h("button", { type: "button", class: "hb-link", text: "Log a time",
      onclick: function () { S.open[hb.id] = true; openEdit(hb, -1); } }));
    // Done (no time): not done yet and no minutes in the box (with minutes typed, Save today is the way).
    if (!done && !running && hb.kind !== "check" && !(hb.kind === "minutes" && draftMin(draftOf(hb.id, today)) > 0)) links.push(h("button", { type: "button", class: "hb-link", text: "Done (no time)", "aria-label": "Done (no time): " + hb.name,
      onclick: function () { var x = entry(hb.id, today); takeDraft(hb.id, x, today); if (!x.minutes) x.mark = true; put(hb.id, today, x); S.hmsg[hb.id] = ""; saved();
        flash(hb.id, "Saved ✓ " + (x.minutes ? x.minutes + " min" : "done, no time")); redraw(); } }));
    if (done && e.mark && !e.sets.length && !e.minutes && !e.sections.length) links.push(h("button", { type: "button", class: "hb-link", text: "Undo done today",
      onclick: function () { var x = entry(hb.id, today); x.mark = false; put(hb.id, today, x); redraw(); } }));
    if (!running && !isDone(ye)) links.push(h("button", { type: "button", class: "hb-link", text: "Forgot yesterday? Mark it done",
      onclick: function () { var x = entry(hb.id, yest); x.mark = true; put(hb.id, yest, x); saved(); flash(hb.id, "Saved ✓ yesterday marked done"); redraw(); } }));
    else if (!running && ye.mark && !ye.sets.length && !ye.minutes && !ye.sections.length) links.push(h("button", { type: "button", class: "hb-link", text: "Undo yesterday",
      onclick: function () { var x = entry(hb.id, yest); x.mark = false; put(hb.id, yest, x); redraw(); } }));
    var ch = null, mt = 0, po = !!S.prog[hb.id], foot = [], sb = null;
    if (!running) {
      ch = chart(h, hb, entries, today); mt = monthTotal(entries, today, hb.kind); sb = hb.sections ? sectionBars(h, hb, entries, today) : null;
      if (ch || mt || sb) foot.push(h("button", { type: "button", class: "hb-link hb-prog", "aria-expanded": po ? "true" : "false", text: po ? "Hide progress ▴" : "See progress ▾", "aria-label": (po ? "Hide progress: " : "See progress: ") + hb.name,
        onclick: function () { setProg(hb.id, !po); } }));
      // Close folds a reopened hang or check (nothing to save there); a minutes habit folds with Save today instead.
      if (done && hb.kind !== "minutes") foot.push(h("button", { type: "button", class: "hb-link", text: "Close", "aria-label": "Close " + hb.name, onclick: function () { delete S.open[hb.id]; redraw(); } }));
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
      clock: clock, short: short, long: long, fromServer: fromServer, cleanList: cleanList, goalWord: goalWord, goalLine: goalLine,
      cleanSections: cleanSections, sectionNames: sectionNames, sectionCounts: sectionCounts } };
  g.HMFHabit = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
