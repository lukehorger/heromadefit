// Track workouts and My week on every device (29 Dec 2026, Luke: "I think that's a really important thing to fix"; the
// script's flag app_sync). Before this, a member's saved track workouts, My week and the ticks of a workout under way lived
// in one browser only. Now each goes to the script (Code.gs app_sync, tab "App sync") and comes back on their other devices.
// Never to Coach Tom.
//
// What is kept, by key: "week" (My week), "pick" (the chosen track, only for a device that never chose one), "r:<id>" (one
// saved track workout) and "c:<log>" (one workout's ticks and typed sets for one week: every localStorage part of that log;
// this week and last only).
//
// How two devices never overwrite each other: for each key this device keeps the copy it last agreed on with the script (the
// base) and its rev. What differs from the base here is sent with that rev; the script refuses it if another device wrote
// since, and hands back its copy. Then the three are merged (what changed here + what changed there; the same thing changed
// on both: the later one) and sent again. A thing is never read as removed only because it isn't here: saved workouts go
// only by an explicit replacement (saved()), and a log whose every part is gone is left alone.
//
//   HMFSync.start({post, redraw, busy, tour})  index.html, once, for a real member's page. post(fields) → Promise<reply>
//   HMFSync.take(reply)                  every result reply: on when it carries app_sync {rev}; fetches when rev moved
//   HMFSync.touch(ms) / saved(goneIds)   something changed here (private.js, plancards.js): send it in ms / now
//   HMFSync.on() / note() / stop()       is it on; what isn't on their other devices; account being deleted
//   HMFSync.merge(base, mine, theirs)    for plancards.js: a card on screen whose log changed underneath it
(function (g) {
  "use strict";
  var MAX_OPS = 25, MAX_CHARS = 60000, MAX_VALUE = 20000, ROUNDS = 12;
  var env = null, timer = 0, due = 0, running = false, again = false, full = false, stopped = false, holdTimer = 0, tabTimer = 0;

  function api() { return g.HMFPrivate && g.HMFPrivate.sync || null; }
  function key() { var a = api(); return a && a.link() ? g.HMFPrivate.linkKey("hmf-sync") : ""; }
  // The welcome tour (tour.js) draws on made-up storage and holds every request: nothing is read, sent or put in place then.
  function live() { var a = api(); return !!(env && !stopped && a && a.link() && !a.wiped() && !(env.tour && env.tour())); }
  // {on, since, base: {key: {r: rev, v: value}} (a saved workout keeps no value: it never changes), hold: {key: {r, v}} (came
  // in, not put in place yet), gone: [ids of saved workouts replaced here], bad: {key: text the script can't take},
  // sent: {key: [{i: id, v: value} of the writes sent with no answer yet]}, fail: the last try got no answer, ask: that try was a write}
  function load() {
    var s = null; try { s = JSON.parse(localStorage.getItem(key()) || "null"); } catch (e) {}
    s = s && typeof s === "object" ? s : {};
    s.since = +s.since || 0; s.base = s.base || {}; s.hold = s.hold || {}; s.gone = Array.isArray(s.gone) ? s.gone : []; s.bad = s.bad || {}; s.sent = s.sent || {};
    return s;
  }
  // false: it didn't land (storage full). Then nothing is posted: without the kept revs the same things would go out again and again.
  function save(s) { var a = api(); if (!key() || !a || a.wiped()) return false; try { localStorage.setItem(key(), JSON.stringify(s)); return true; } catch (e) { return false; } }

  // The same text for the same value, whatever order its fields came in.
  function canon(v) {
    if (Array.isArray(v)) return "[" + v.map(function (x) { return x === undefined ? "null" : canon(x); }).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ":" + canon(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function same(a, b) { return canon(a) === canon(b); }
  // The ids are kept long, their values only for the newest 30,000 characters or so: storage is small.
  function trimSent(l) {
    var size = 0; l = l.slice(-300);
    for (var i = l.length - 1; i >= 0; i--) { size += JSON.stringify(l[i].v || 0).length; if (size > 30000 && i && i < l.length - 1) l[i] = { i: l[i].i }; }
    return l;
  }
  function opId() { var s = "o"; while (s.length < 13) s += "abcdefghijkmnpqrstuvwxyz23456789".charAt(Math.floor(Math.random() * 32)); return s; }
  function monday(back) {
    var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * (back || 0));
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  // "hmf-tk:<link>:<ver>:<track>:<workout>:w<Monday>:<part>" ↔ card "c:tk:<ver>:<track>:<workout>:w<Monday>", part "<part>"
  function cardOf(k, pre) {
    for (var i = 0; i < 2; i++) if (k.indexOf(pre[i]) === 0) {
      var m = /^([A-Za-z0-9:._-]{1,100}:w(\d{4}-\d{2}-\d{2})):([A-Za-z0-9:_-]{1,40})$/.exec(k.slice(pre[i].length));
      return m ? { c: "c:" + (i ? "wk" : "tk") + ":" + m[1], mon: m[2], part: m[3] } : null;
    }
    return null;
  }
  function cardPre(c, pre) { return (c.indexOf("c:wk:") === 0 ? pre[1] : pre[0]) + c.slice(5) + ":"; }

  // --- What this device has now: {key: value} --------------------------------------------------------------------------
  function mine() {
    var a = api(), out = {}, w = a.week(), t = a.pick(), pre = a.pre(), from = monday(1), i;
    if (w) out.week = { v: 1, days: w.days };
    if (t) out.pick = { t: t };
    a.reports().forEach(function (r) { if (r && r.id) out["r:" + r.id] = { id: r.id, at: r.at, track: r.track, workout: r.workout, text: r.text }; });
    try {
      for (i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), c = k ? cardOf(k, pre) : null;
        if (!c || c.mon < from) continue;
        (out[c.c] = out[c.c] || {})[c.part] = localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }
  function changes(s, now) {
    var ops = [], size = 0;
    var add = function (k, v) {
      var text = JSON.stringify(v), b = s.base[k];
      if (s.hold[k] || ops.length >= MAX_OPS || (ops.length && size + text.length > MAX_CHARS)) return;
      if (text.length > MAX_VALUE) s.bad[k] = text.length + ":" + canon(v).slice(0, 200);
      if (s.bad[k] === text.length + ":" + canon(v).slice(0, 200)) return;
      ops.push({ k: k, v: v, b: b ? b.r : 0 }); size += text.length;
    };
    s.gone.forEach(function (id) { var b = s.base["r:" + id]; if (b && !now["r:" + id]) add("r:" + id, null); });
    Object.keys(now).forEach(function (k) {
      var b = s.base[k];
      if (k === "pick" ? !b || !b.v || b.v.t !== now[k].t : k.charAt(0) === "r" ? !b : !b || !same(b.v, now[k])) add(k, now[k]);
    });
    return ops;
  }

  // --- Merging ------------------------------------------------------------------------------------------------------------
  function weekItems(w) {
    var out = {}, d = w && w.days || {};
    Object.keys(d).forEach(function (n) { if (/^[0-6]$/.test(n) && Array.isArray(d[n])) d[n].forEach(function (x) { if (x && x.t && x.w) out[n + "|" + x.t + "|" + x.w] = { d: n, t: String(x.t), w: String(x.w) }; }); });
    return out;
  }
  // Theirs, plus what was added here since the base, minus what was taken off here.
  function mergeWeek(base, here, there) {
    var b = weekItems(base), h = weekItems(here), t = weekItems(there), out = { v: 1, days: {} };
    var put = function (x) { (out.days[x.d] = out.days[x.d] || []).push({ t: x.t, w: x.w }); };
    Object.keys(t).forEach(function (k) { if (h[k] || !b[k]) put(t[k]); });
    Object.keys(h).forEach(function (k) { if (!t[k] && !b[k]) put(h[k]); });
    return out;
  }
  function plain(v) { return !!v && typeof v === "object"; }
  // Field by field, sets by position. newer: "h" or "t", which side wins where both changed the same field.
  function merge3(b, h, t, newer) {
    if (same(h, t) || same(t, b)) return h;
    if (same(h, b)) return t;
    if (plain(h) && plain(t) && Array.isArray(h) === Array.isArray(t)) {
      var B = plain(b) && Array.isArray(b) === Array.isArray(h) ? b : Array.isArray(h) ? [] : {}, out = Array.isArray(h) ? [] : {};
      if (Array.isArray(h)) {
        // Rows taken away on one side only (a shorter list than the base): that side's length holds.
        var n = h.length < B.length && t.length === B.length ? h.length : t.length < B.length && h.length === B.length ? t.length : Math.max(h.length, t.length);
        for (var i = 0; i < n; i++) out.push(i >= h.length ? t[i] : i >= t.length ? h[i] : merge3(B[i], h[i], t[i], newer));
        return out;
      }
      var ks = {}; [h, t].forEach(function (o) { Object.keys(o).forEach(function (k) { ks[k] = 1; }); });
      Object.keys(ks).forEach(function (k) { var v = merge3(B[k], h[k], t[k], newer); if (v !== undefined) out[k] = v; });
      return out;
    }
    return newer === "h" ? h : t;
  }
  function mergeCard(b, h, t) {
    b = b || {}; h = h || {};
    var out = {}, ks = {}, newer = (+h.t || 0) >= (+t.t || 0) ? "h" : "t";
    [h, t].forEach(function (o) { Object.keys(o).forEach(function (k) { ks[k] = 1; }); });
    Object.keys(ks).forEach(function (k) {
      var v;
      if (k === "t") v = String(Math.max(+h.t || 0, +t.t || 0));
      else if (k === "fb" && h.fb && t.fb && h.fb !== t.fb) {
        try { v = JSON.stringify(merge3(b.fb ? JSON.parse(b.fb) : undefined, JSON.parse(h.fb), JSON.parse(t.fb), newer)); } catch (e) { v = newer === "h" ? h.fb : t.fb; }
      } else v = merge3(b[k], h[k], t[k], newer);
      if (v !== undefined && v !== null) out[k] = v;
    });
    return out;
  }

  // --- Putting what came in in its place ------------------------------------------------------------------------------------
  // Never while someone types (env.busy): the card on screen holds its own copy of the log and would write over it. The
  // page is drawn again in the same go (redraw), so every card reads the new values. true: something on the page changed.
  function place(s) {
    var ks = Object.keys(s.hold), changed = false, a = api();
    if (!ks.length) return false;
    if (env.busy && env.busy()) { clearTimeout(holdTimer); holdTimer = setTimeout(function () { run(); }, 5000); return false; }
    var now = mine(), pre = a.pre(), reps = null, repKeys = [];
    ks.forEach(function (k) {
      var it = s.hold[k], v = it.v, b = s.base[k], ok = true;
      if (k === "week") {
        var w = !v ? null : now.week && !(b && same(b.v, now.week)) ? mergeWeek(b && b.v, now.week, v) : { v: 1, days: v.days || {} };
        if (w && !same(w, now.week)) { ok = a.putWeek(w); changed = changed || ok; }
      } else if (k === "pick") {
        if (v && v.t && a.pick() === null) { ok = a.putPick(String(v.t)); changed = changed || ok; }
        else if (now.pick) v = now.pick;  // this device made its own choice: neither side changes the other's
      } else if (k.indexOf("r:") === 0) {
        reps = reps || a.reports().slice(); repKeys.push(k);
        var id = k.slice(2), had = reps.some(function (r) { return r && r.id === id; });
        if (!v) reps = reps.filter(function (r) { return !(r && r.id === id); });
        else if (!had && s.gone.indexOf(id) === -1 && v.text) {
          // One copy per workout and day, as private.js save() keeps it: the later one stays, on every device.
          var twin = reps.filter(function (r) { return r && r.track === v.track && r.workout === v.workout && String(r.at).slice(0, 10) === String(v.at).slice(0, 10); });
          if (twin.some(function (r) { return r.at > v.at || (r.at === v.at && r.id > id); })) s.gone.push(id);
          else {
            twin.forEach(function (r) { s.gone.push(r.id); });
            reps = reps.filter(function (r) { return twin.indexOf(r) === -1; });
            reps.push({ id: id, at: String(v.at || ""), track: String(v.track || ""), workout: String(v.workout || ""), text: String(v.text), synced: false, away: true });
          }
        }
        return;  // written together below
      } else if (k.indexOf("c:") === 0) {
        var here = now[k], m = v ? here ? mergeCard(b && b.v, here, v) : v : null, p = cardPre(k, pre);
        if (m) try {
          Object.keys(here || {}).forEach(function (x) { if (!(x in m)) { localStorage.removeItem(p + x); changed = true; } });
          Object.keys(m).forEach(function (x) { if (/^[A-Za-z0-9:_-]{1,40}$/.test(x) && typeof m[x] === "string" && (!here || here[x] !== m[x])) { localStorage.setItem(p + x, m[x]); changed = true; } });
        } catch (e) { ok = false; }
      }
      if (ok) { s.base[k] = { r: it.r, v: v }; delete s.hold[k]; }
    });
    if (reps) {
      reps.sort(function (x, y) { return x.at < y.at ? -1 : x.at > y.at ? 1 : 0; });
      var diff = !same(reps, a.reports());
      if (!diff || a.putReports(reps)) { changed = changed || diff; repKeys.forEach(function (k) { s.base[k] = { r: s.hold[k].r }; delete s.hold[k]; }); }
    }
    return changed;
  }
  // Old weeks' logs and long-gone ids leave the state, so it stays small.
  function tidy(s) {
    var from = "c:", old = monday(3);
    Object.keys(s.base).concat(Object.keys(s.hold), Object.keys(s.sent), Object.keys(s.bad)).forEach(function (k) { var m = k.indexOf(from) === 0 && /:w(\d{4}-\d{2}-\d{2})$/.exec(k); if (m && m[1] < old) { delete s.base[k]; delete s.hold[k]; delete s.bad[k]; delete s.sent[k]; } });
    s.gone = s.gone.filter(function (id, i, l) { return l.indexOf(id) === i; }).slice(-300);
  }

  // --- The round trip -------------------------------------------------------------------------------------------------------
  function touch(ms) {
    if (!live() || !load().on) return;
    var at = Date.now() + (ms || 0);
    if (timer && due <= at) return;
    clearTimeout(timer); due = at; timer = setTimeout(function () { timer = 0; run(); }, ms || 0);
  }
  function saved(gone) {
    if (!live()) return;
    if (gone && gone.length) { var s = load(); s.gone = s.gone.concat(gone); save(s); }
    touch(300);
  }
  function run() {
    if (!live() || !load().on) return Promise.resolve();
    if (running) { again = true; return Promise.resolve(); }
    clearTimeout(timer); timer = 0; running = true; again = false;
    var link = api().link(), drawn = false;
    var lost = function () { if (!live()) return; var s = load(); if (!s.fail) { s.fail = true; save(s); drawn = true; } };
    var over = function () { running = false; if (drawn && env.redraw) env.redraw(); if (again) touch(500); };
    var step = function (n) {  // live() again after every wait: the tour, a deletion or another link may have come in between
      if (!live() || api().link() !== link) return;
      var s = load(); if (place(s)) drawn = true; tidy(s); save(s);
      if (drawn && env.redraw) { drawn = false; env.redraw(); }  // at once: a card still on screen must not write its old copy back
      // s.ask: the last write got no answer. First ask what the script has (it may have landed), then send: a phone offline
      // for a day keeps one unanswered write, not one for every try.
      var ops = s.ask ? [] : changes(s, mine());
      if (!ops.length && !s.pull && !s.ask) { if (s.fail) { s.fail = false; drawn = true; } full = !save(s); return; }
      // Kept before it goes: if the answer is lost, the script's copy is known as this device's own (below), so something
      // taken back since (a workout off My week, an untick) isn't put back by the merge.
      // By an id of its own on every write, never by value: another device may have written the same thing.
      ops.forEach(function (o) { o.o = opId(); if (o.k.charAt(0) !== "r") s.sent[o.k] = trimSent((s.sent[o.k] || []).concat([{ i: o.o, v: o.v }])); });
      if (ops.length) s.ask = true;
      if (!save(s)) { if (!full) drawn = true; full = true; return; }
      full = false;
      return env.post({ action: "app_sync", since: String(s.since), ops: ops.length ? JSON.stringify(ops) : "" }).then(function (r) {
        if (!live() || api().link() !== link) return;
        s = load();  // another tab, or a save made meanwhile
        if (!r || !r.ok) { if (r && r.off) { s.on = false; save(s); drawn = true; } else lost(); return; }
        s.ask = false;
        if (s.fail) { s.fail = false; drawn = true; }
        ops.forEach(function (o) {
          if (r.done && r.done[o.k] != null) { delete s.sent[o.k]; if (s.base[o.k] && s.base[o.k].r > r.done[o.k]) return; s.base[o.k] = o.k.charAt(0) === "r" ? { r: r.done[o.k] } : { r: r.done[o.k], v: o.v }; delete s.bad[o.k]; }
          else if ((r.bad || []).indexOf(o.k) !== -1) s.bad[o.k] = JSON.stringify(o.v).length + ":" + canon(o.v).slice(0, 200);
        });
        (r.items || []).forEach(function (it) {
          if (!it || !it.k || (s.base[it.k] && s.base[it.k].r >= it.r) || (s.hold[it.k] && s.hold[it.k].r >= it.r)) return;
          var mineSent = s.sent[it.k]; delete s.sent[it.k];
          var ids = String(it.o || "").split(" "), own = null;  // newest write first
          ids.some(function (id, j) { own = (mineSent || []).filter(function (x) { return x.i === id; })[0] || null; if (own) own.last = j === 0; return !!own; });
          if (own && !own.last && own.v !== undefined) s.base[it.k] = { r: (s.base[it.k] || { r: 0 }).r, v: own.v };  // it landed, and another device wrote on top of it: what changed here since is measured from it
          if (own && own.last) { s.base[it.k] = { r: it.r, v: it.v }; delete s.hold[it.k]; return; }  // this device's own, from a try whose answer was lost
          s.hold[it.k] = { r: it.r, v: it.v };
        });
        s.since = Math.max(s.since, +r.rev || 0); s.pull = !!r.more; s.gone = s.gone.filter(function (id) { return !(r.done && ("r:" + id) in r.done); });
        if (place(s)) drawn = true;
        tidy(s); full = !save(s);
        if (drawn && env.redraw) { drawn = false; env.redraw(); }
        if (n < ROUNDS && !full) return step(n + 1);
      });
    };
    return Promise.resolve().then(function () { return step(0); }).then(over, function () { lost(); over(); });
  }
  function take(reply) {
    if (!live()) return false;
    var s = load(), a = reply && reply.app_sync, was = !!s.on, on = !!(a && typeof a === "object");
    if (on && (+a.rev || 0) > s.since) s.pull = true;
    if (on !== was || s.pull) { s.on = on; save(s); }
    if (on && (s.pull || Object.keys(s.hold).length || changes(s, mine()).length)) touch(50);
    return on !== was;
  }
  function start(o) {
    if (env) return; env = o || {};
    if (g.document && document.addEventListener) document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && timer) run(); });
    if (g.addEventListener) g.addEventListener("storage", other);
    if (g.addEventListener) g.addEventListener("online", function () { touch(500); });
  }
  // What isn't on their other devices, for the notes under My week and the saved workouts: "" | "wait" | "full" | "big".
  function note() {
    if (!live()) return ""; var s = load(); if (!s.on) return "";
    if (full) return "full"; if (s.fail) return "wait";
    var bad = Object.keys(s.bad); if (!bad.length) return "";
    var now = mine(); return bad.some(function (k) { return k in now && s.bad[k] === JSON.stringify(now[k]).length + ":" + canon(now[k]).slice(0, 200); }) ? "big" : "";
  }
  // Another tab of the same browser changed something shown here: draw it, once nobody is typing.
  function other(e) {
    var a = api(), k = e && e.key || "", pre; if (!live() || !load().on) return;
    pre = a.pre(); if (k.indexOf(pre[0]) && k.indexOf(pre[1]) && k !== g.HMFPrivate.linkKey("hmf-my-week") && k !== g.HMFPrivate.linkKey("hmf-track-reports")) return;
    clearTimeout(tabTimer); var go = function () { if (!live()) return; if (env.busy && env.busy()) { tabTimer = setTimeout(go, 5000); return; } if (env.redraw) env.redraw(); };
    tabTimer = setTimeout(go, 800);
  }
  g.HMFSync = { start: start, take: take, touch: touch, saved: saved, run: run, stop: function () { stopped = true; clearTimeout(timer); clearTimeout(holdTimer); clearTimeout(tabTimer); },
    on: function () { return live() && !!load().on; }, note: note, merge: function (b, h, t) { return merge3(b, h, t, "h"); }, _: { merge3: merge3, mergeWeek: mergeWeek, mergeCard: mergeCard, canon: canon } };
})(typeof window !== "undefined" ? window : globalThis);
