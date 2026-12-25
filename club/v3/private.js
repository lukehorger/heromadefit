// LUKE-ONLY UNTIL COACH TOM AGREES (24 Dec 2026, Luke: "Go ahead with both"). Tom's videos and his course tracks are
// private until he says yes, so none of them is in this public site. They live on Luke's Mac and are reachable only
// inside Luke's own tailnet (Tailscale Serve, tailnet only, never Funnel; tools/private-clips/server.py). Only Luke's
// phone, iPad and Macs are on it. Everyone else's device can't even resolve the address, so the one request below
// fails at once (or after WAIT_MS) and nothing on the page changes: no button, no tracks, no message.
//   HMFPrivate.start(done)  index.html, once, on a results page (never ?preview, friend links or Google's test phones).
//                           If the clip list loads: window.HMF_CLIPS (so plancards.js shows "▶ Watch Coach Tom" under
//                           matching exercises), then window.HMF_YT (a chosen YouTube stand-in, embedded on tap, where Tom
//                           has no clip yet; a quiet "Search YouTube" link under the rest), then the workout tracks,
//                           then done() redraws. A failed first load is tried again (back on screen, every 60 s, up to 10
//                           tries), and the lists kept from a live load show meanwhile (25 Dec 2026). The clips themselves
//                           stream from the Mac on tap: never saved by the
//                           page or the service worker (sw.js leaves other hosts alone).
//   HMFPrivate.section(h, ctx)    Plan tab: "Workout tracks" (free-member tracks from Tom's courses), or null.
//   HMFPrivate.reportsBox(h)      Progress tab: the track workouts saved on this phone, or null.
//   HMFPrivate.reports()          those reports as messages, for the progress charts, "last time" and PRs.
// Track workouts use plancards.js as Tom's plans do (cards, set logger, rest timer, report), but a track's report is
// saved on this phone and copied to Luke's Mac. It never goes to the Apps Script, so it never reaches Tom's dashboard.
// The tracks (not the clips) are kept on this device after a live load, so a workout still opens offline at the gym.
(function () {
  "use strict";
  // Only Luke's own link opens this (25 Dec 2026): CHECK is SHA-256("hmf-private-check:" + link), and the Mac's address
  // is stored XOR-ed with SHA-256("hmf-private-key:" + link). Any other link makes no request at all and learns nothing.
  var CHECK = "84c1766c44cc33bb1be9e4d3269d0ee56c5741e32e27e5e1cb629ed142c9a2ed";
  var CIPHER = "626d328afd65913d10604173e98922ea61eec860420548dc8561be91d9c686ca32217fd4fa2c907c1961057ef7c262e86eaacb6718";
  var BASE = "";
  var WAIT_MS = 4000;
  var TRACKS_KEY = "hmf-private-tracks", REPORTS_KEY = "hmf-track-reports", PICK_KEY = "hmf-track-pick";
  var CLIPS_KEY = "hmf-private-clips", YT_KEY = "hmf-private-yt";  // the lists only, never the videos (25 Dec 2026)
  var P = window.HMFPrivate = { on: false, clips: false, tracks: null, start: start, section: section, reportsBox: reportsBox, reports: reports };
  var started = false;

  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function stored(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function get(path) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null, t;
    return Promise.race([
      fetch(BASE + path, { mode: "cors", credentials: "omit", cache: "no-store", redirect: "error", signal: ctl ? ctl.signal : undefined }),
      new Promise(function (_, no) { t = setTimeout(function () { if (ctl) ctl.abort(); no(new Error("slow")); }, WAIT_MS); })
    ]).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error("http"); e.status = r.status; throw e; } return r.json(); },
      function (e) { clearTimeout(t); throw e; });
  }
  function goodTracks(t) {
    return t && Array.isArray(t.tracks) && t.tracks.length && t.tracks.every(function (k) {
      return k && k.id && k.name && Array.isArray(k.workouts) && k.workouts.every(function (w) { return w && w.id && w.name && Array.isArray(w.lines); }); }) ? t : null;
  }

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function sha(text) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); }
  function start(done, link) {
    if (started || !window.fetch || !window.Promise || !link || !window.crypto || !crypto.subtle || !window.TextEncoder) return;
    started = true;
    sha("hmf-private-check:" + link).then(function (h) {
      if (hex(h) !== CHECK) throw new Error("not mine");
      return sha("hmf-private-key:" + link).then(function (k) {
        var key = new Uint8Array(k), out = "";
        for (var i = 0; i < CIPHER.length / 2; i++) out += String.fromCharCode(parseInt(CIPHER.substr(i * 2, 2), 16) ^ key[i % key.length]);
        BASE = out;
        if (!/^https:\/\/[a-z0-9.-]+\/[a-z0-9-]+\/$/.test(BASE)) throw new Error("bad");
        go(done);
      });
    }).catch(function () {});
  }
  // Clips and stand-ins (25 Dec 2026, Luke: the videos vanished on his iPhone one morning; iOS had paused Tailscale when the
  // page opened, and the one try failed). Now: a failed first load is tried again when the page comes back on screen and
  // every 60 s while it's on screen, up to 10 tries; once it loads it's kept for the visit. The lists (clips.json and
  // youtube.json, never the videos) are kept on this device after a live load, like the tracks, so the buttons still show
  // while the Mac is out of reach; a Tom clip that then can't load says so under the player (plancards.js).
  var MAX_TRIES = 10, tries = 0, live = false, busy = false, retryTimer = 0, doneFn = null;
  function useClips(list) {
    window.HMF_CLIPS = (Array.isArray(list) ? list : []).filter(function (c) { return c && c.name && /^[a-z0-9][a-z0-9-]*\.mp4$/.test(c.file || ""); }).map(function (c) {
      return { name: String(c.name), aliases: Array.isArray(c.aliases) ? c.aliases.map(String) : [], kind: c.kind || "exercise", url: BASE + encodeURIComponent(c.file) }; });
    P.on = true; P.clips = true;
  }
  // Stand-in YouTube videos (Luke, 24 Dec 2026): [{exercise, aliases, video_id, title, channel, start}].
  function useYt(list) {
    window.HMF_YT = (Array.isArray(list) ? list : []).filter(function (y) { return y && y.exercise && /^[A-Za-z0-9_-]{11}$/.test(y.video_id || ""); }).map(function (y) {
      return { name: String(y.exercise), aliases: Array.isArray(y.aliases) ? y.aliases.map(String) : [], id: y.video_id, title: String(y.title || ""),
        channel: String(y.channel || ""), start: y.start > 0 ? Math.floor(y.start) : 0 }; });
  }
  function go(done) {
    doneFn = done;
    attempt(true);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") attempt(false); });
    window.addEventListener("pageshow", function () { attempt(false); });  // the app or tab resumed (HMFApp.onRefresh has one slot: the page's)
    retryTimer = setInterval(function () { if (document.visibilityState !== "hidden") attempt(false); }, 60000);
  }
  function attempt(first) {
    if (live || busy) return;
    if (tries >= MAX_TRIES) { clearInterval(retryTimer); return; }
    tries++; busy = true;
    var had = !!P.on;
    get("clips.json").then(function (list) {
      if (!Array.isArray(list)) throw new Error("list");
      live = true; clearInterval(retryTimer);
      useClips(list); store(CLIPS_KEY, list);
      var yt = get("youtube.json").then(function (l) { if (Array.isArray(l)) { useYt(l); store(YT_KEY, l); } }, function () {
        if (!window.HMF_YT) useYt(stored(YT_KEY));
      });
      return yt.then(function () { return get("tracks.json"); }).then(function (t) {
        P.tracks = goodTracks(t); store(TRACKS_KEY, P.tracks);
      }, function (e) {
        if (e && e.status === 404) store(TRACKS_KEY, null);  // taken down on the Mac: forget the copy too
        else P.tracks = goodTracks(stored(TRACKS_KEY));
      }).then(function () { return true; });
    }, function () {
      // Not on Luke's tailnet: every client, Tom, and Luke's own phone offline (or Tailscale paused). Only a device that
      // loaded the lists live before has copies (Luke's); there the buttons and tracks still show, from the copies.
      if (!first) return false;
      var c = stored(CLIPS_KEY), t = goodTracks(stored(TRACKS_KEY));
      if (Array.isArray(c) && c.length) { useClips(c); useYt(stored(YT_KEY)); }
      if (t) { P.tracks = t; P.on = true; }
      return P.on;
    }).then(function (changed) {
      busy = false;
      if (!P.on) return;
      if (live) flush();
      if ((changed || !had) && doneFn) doneFn();
    }).catch(function () { busy = false; });
  }

  // --- Track reports: on this phone, copied to Luke's Mac (data/private/tom-tracks/reports.jsonl) ---------------------
  function reportList() { var l = stored(REPORTS_KEY); return Array.isArray(l) ? l : []; }
  function reports() {
    if (!P.on) return [];
    return reportList().map(function (r) { return { id: r.id, from: "client", text: r.text, at: r.at, track: true, stretch: stretchTrack(r.track) }; });
  }
  // A stretching, mobility or cool-down track (25 Dec 2026, Luke): its workouts stay in the reports but not in the charts.
  function stretchTrack(id) {
    var t = ((P.tracks && P.tracks.tracks) || []).filter(function (x) { return x.id === id; })[0];
    return !!(t && t.kind === "stretch") || /stretch|mobility|cool[\s-]?down|warm[\s-]?up/i.test(String(id || "") + " " + (t ? t.name : ""));
  }
  function save(text, track, workout) {
    var l = reportList(), at = new Date().toISOString();
    var item = { id: "tk-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: at, track: track, workout: workout, text: text, synced: false };
    // An update to the same workout today replaces the earlier copy (as "Send an update" does for Tom's plans).
    l = l.filter(function (r) { return !(r.track === track && r.workout === workout && String(r.at).slice(0, 10) === at.slice(0, 10)); });
    l.push(item); store(REPORTS_KEY, l.slice(-200));
    push(item);
    return { ok: true };
  }
  function push(item) {
    if (!P.clips) return;
    fetch(BASE + "track-report", { method: "POST", mode: "cors", credentials: "omit", headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ id: item.id, at: item.at, track: item.track, workout: item.workout, text: item.text }) })
      .then(function (r) { if (!r.ok) return; var l = reportList(); l.forEach(function (x) { if (x.id === item.id) x.synced = true; }); store(REPORTS_KEY, l); })
      .catch(function () {});
  }
  function flush() { reportList().filter(function (r) { return !r.synced; }).forEach(push); }

  // --- The Plan tab section -------------------------------------------------------------------------------------------
  var cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true;
    var st = document.createElement("style");
    st.textContent = [
      ".tk-flag { display: inline-block; margin: 0 0 10px; padding: 3px 8px; border: 1px solid var(--ice); color: var(--ice); font: 700 10px var(--mono); letter-spacing: .1em; }",
      ".tk-list { display: grid; gap: 8px; }",
      ".tk-pick { display: grid; gap: 3px; width: 100%; min-height: 44px; text-align: left; padding: 12px; background: rgba(3,5,11,.35); border: 1px solid var(--frame-dim); color: var(--text); font: 400 14px/1.45 var(--body); cursor: pointer; }",
      ".tk-pick b { font: 700 16px/1.3 var(--body); } .tk-pick small { color: var(--muted); font: 500 12px var(--mono); }",
      ".tk-pick:focus-visible, .tk-change:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      ".tk-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 0 0 6px; }",
      ".tk-head h3 { margin: 0; font: 700 13px/1.3 var(--body); letter-spacing: .12em; color: var(--gold); }",
      ".tk-change { min-height: 44px; background: none; border: 1px solid var(--frame-dim); color: var(--ice); font: 600 13px var(--body); padding: 0 12px; cursor: pointer; }",
      ".tk-about { font: 400 14px/1.5 var(--body); color: var(--muted); margin: 0 0 8px; }",
      ".tk-next { margin: 10px 0 4px; padding: 8px 10px; border-left: 3px solid var(--gold); font: 500 13px/1.45 var(--body); color: var(--text); }",
      ".tk-ph { font: 500 12px/1.45 var(--body); color: var(--warn, #ffb86b); margin: 0 0 8px; }"
    ].join("\n");
    document.head.appendChild(st);
  }
  function pick() { var p = stored(PICK_KEY); return p && typeof p === "object" ? p : { t: "", open: {} }; }
  function history(ctx) {
    var own = reports(), base = ctx.history ? ctx.history() || [] : [];
    return own.length ? base.concat(own).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }) : base;
  }
  // ctx: {history() → the page's messages, assessed() → the assessment result, render(), hasPlan}
  function section(h, ctx) {
    if (!P.on || !P.tracks || !window.HMFPlan || !HMFPlan(h).workout) return null;
    css();
    var co = window.HMF_COACH || { title: "Coach Tom", name: "Tom", poss: function (n) { return n + "'s"; } };
    var data = P.tracks, pk = pick(), track = data.tracks.filter(function (t) { return t.id === pk.t; })[0];
    var kids = [h("h2", { text: "WORKOUT TRACKS" }), h("span", { class: "tk-flag", text: "PREVIEW · ONLY YOUR DEVICES SEE THIS" })];
    if (!track) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: (ctx.hasPlan ? "Extra training from " : "Train with ") + co.poss(co.title) + " course tracks: pick one, log each set and save a report. Your progress charts grow with every workout." }),
        h("div", { class: "tk-list" }, data.tracks.map(function (t) {
          return h("button", { type: "button", class: "tk-pick", onclick: function () { var p = pick(); p.t = t.id; store(PICK_KEY, p); ctx.render(); } },
            [h("b", { text: t.name }), h("span", { text: t.about || "" }), h("small", { text: t.workouts.length + (t.workouts.length === 1 ? " workout" : " workouts") + (t.placeholder ? " · some numbers are placeholders" : "") })]);
        })));
      return h("div", { class: "win tk-win" }, kids);
    }
    var openId = (pk.open || {})[track.id] || track.workouts[0].id, ver = String(data.version || "1");
    kids.push(h("div", { class: "tk-head" }, [h("h3", { text: track.name.toUpperCase() }),
      h("button", { type: "button", class: "tk-change", text: "Change track", onclick: function () { var p = pick(); p.t = ""; store(PICK_KEY, p); ctx.render(); } })]));
    if (track.about) kids.push(h("p", { class: "tk-about", text: track.about }));
    if (track.placeholder) kids.push(h("p", { class: "tk-ph", text: "Numbers that say \"placeholder\" are our best guess until " + co.title + " confirms them." }));
    track.workouts.forEach(function (w) {
      var prefix = "hmf-tk:" + ver + ":" + track.id + ":" + w.id + ":", plan = HMFPlan(h, {
        send: function (text) { return Promise.resolve(save(text, track.id, w.id)); },
        sent: function () { setTimeout(ctx.render, 0); },
        history: function () { return history(ctx); },
        assessed: ctx.assessed,
        track: (track.short || track.name) + " " + w.name });
      var key = plan.weekKey(prefix), st = plan.state(key);
      var box = h("details", { class: "tp-day" + (st === "done" ? " is-done" : ""), ontoggle: function () {
        if (!box.open) return; var p = pick(); p.open = p.open || {}; p.open[track.id] = w.id; store(PICK_KEY, p); } },
        [h("summary", {}, [w.name, st === "done" ? h("span", { class: "tp-state done", text: "✓ DONE" }) : st === "going" ? h("span", { class: "tp-state going", text: "IN PROGRESS" }) : null,
          w.focus ? h("span", { class: "tp-focus", text: w.focus }) : null]),
          w.focus ? h("p", { class: "tp-sub", text: w.focus + (w.about ? " · " + w.about : "") }) : w.about ? h("p", { class: "tp-sub", text: w.about }) : null]
          .concat(plan.workout(w.lines, key), w.next ? [h("p", { class: "tk-next", text: w.next })] : []));
      if (w.id === openId) box.open = true;
      kids.push(box);
    });
    if (data.source) kids.push(h("p", { class: "note", style: "margin:10px 0 0", text: data.source }));
    return h("div", { class: "win tk-win" }, kids);
  }
  // Progress tab: the track workouts saved on this phone, newest first (Tom's reports have their own window).
  function reportsBox(h) {
    var list = reports().slice(-30).reverse();
    if (!list.length || !window.HMFPlan) return null;
    var stamp = function (at) { var d = new Date(at); return d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    return h("div", { class: "win" }, [h("h2", { text: "YOUR TRACK WORKOUTS" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: "Saved on this phone, newest first. Not sent to " + ((window.HMF_COACH && HMF_COACH.title) || "your coach") + "." }),
      h("div", { class: "thread reports" }, list.map(function (m) {
        return h("div", { class: "bubble me report" }, [HMFPlan(h).report(m.text, { at: m.at, history: reports() }) || m.text, h("small", { text: "Saved " + stamp(m.at) })]); }))]);
  }
})();
