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
//   HMFPrivate.weekBox(h, ctx)    Plan tab: "My week", the person's own week built from the tracks' workouts, or null.
//   HMFPrivate.viewToggle(h, render)  "Tom's plan / My week" for someone who also has Tom's plan; HMFPrivate.view().
// My week (25 Dec 2026, Luke: "You can start week planner"): "Add to my week" on each track workout picks weekdays; the
// Plan tab then shows those days as cards like a plan from Tom, and "Save workout" keeps the report on this phone (and
// Luke's Mac), exactly as a track's report. The week is kept on this device (hmf-my-week: workout ids per weekday) and
// drawn from the tracks' offline copy, so it opens offline too. Each track workout links its lesson in Tom's free Skool
// community (tracks.json: track.course_url, workout.lesson; only skool.com/bodyimprovementclub links are used).
// Track workouts use plancards.js as Tom's plans do (cards, set logger, rest timer, report), but a track's report is
// saved on this phone and copied to Luke's Mac. It never goes to the Apps Script, so it never reaches Tom's dashboard.
// The tracks (not the clips) are kept on this device after a live load, so a workout still opens offline at the gym.
// Custom workouts (25 Dec 2026, Luke: his own Saturday "Power + grip" and Sunday "Judo intervals", written by his training
// thread; Coach Tom has NOT seen or approved them). custom.json comes from the same Mac, after the tracks, and is kept on
// the phone like them. They show only in My week, on their days, in a purple card under a bold "CUSTOM WORKOUT · made by
// Luke, not part of Coach Tom's plan" banner, plus one line under Tom's plan on those days ("Your own workout today: …").
// Logs live under their own keys (hmf-cw:<id>:w<Monday>:, never the plan's hmf-tp: keys), so a new plan from Tom leaves
// them alone, and nothing of Tom's plan counts them. Optional each week: an undone one shows nothing. A finished one
// ends with "Send to Coach Tom" (CUSTOM_SEND_DEFAULT, Luke 25 Dec 2026: primary) and "Save for me" (kept on this phone
// for Progress, sends nothing). A sent one always starts with CUSTOM_LINE (checked here and again by the page).
//   HMFPrivate.customToday(h, render)  the line under Tom's plan, or null.  HMFPrivate.customBox(h)  Progress list.
//   HMFPrivate.customReports()   those reports as messages (custom: true), for the charts, "last time" and PRs.
// From your Garmin (25 Dec 2026): garmin.json (the Mac's fitcoach sync writes Luke's last 30 days of activities: type,
// date, minutes, distance, average heart rate, name; no GPS) comes after custom.json and is kept on the phone the same
// way. HMFPrivate.garminBox(h) lists it on Progress; the Sunday custom card offers that day's run ("Use these numbers"),
// which fills its minutes, distance and heart rate. Luke-only like the rest: nobody else's page asks for it.
// Demo library (25 Dec 2026, call card "demo-library"): every exercise video this phone can play, Tom's clips
// (clips.json) and the stand-ins (youtube.json), marked "Coach Tom" or "Another coach's demo",
// grouped Push / Pull / Legs / Core / Mobility / Conditioning / Other (the Progress tab's groups, HMFCanon), with search
// and the same inline players as under an exercise (two demos side by side where a stand-in is marked "also"). Entries
// with "easier" / "harder" (an exercise name or a list) get "Too hard? Try…" / "Too easy? Try…"; empty shows nothing.
// Across devices (26 Dec 2026, rankstore.js): claiming a rank-up calls HMFPrivate.onClaim(L) (index.html sends rank_up);
// the script keeps it and every device shows it. Without rank.json, the result's own rank_inputs are used if present.
// Living rank (25 Dec 2026, call card "rank-trials"; Luke: rank-ups are automatic, Tom doesn't confirm). Behind LIVING_RANK
// and Luke-only: rank.json (the Mac's fitcoach sync: his assessment's parts, scores and, for the parts a log can raise,
// the answer and the percentile anchors demo.score() used) comes after garmin.json. livingResult(r, msgs) recomputes the
// stats from his best logged sets (push-ups, pull-ups, bench, back squat, deadlift; the longest run from Garmin and his
// custom cardio logs) with the assessment's own scale, and returns his result with the higher rank. It never goes down:
// each part keeps the higher of the assessment and the best kept so far (hmf-rank-best, a year). A rank above the one he
// has seen gets "Rank-up ready: C → B" on Plan, Progress and Profile; tapping it celebrates and opens his updated card.
//   HMFPrivate.livingResult(r, msgs)  HMFPrivate.rankBanner(h, r, msgs, open)  HMFPrivate.rankBox(h, r, msgs)
// 28 Dec 2026: livingrank.js does this for everyone now, from bests the client confirms. While the script sends its flag,
// these three step aside.
//   HMFPrivate.demosButton(h, render)  the button on Plan and Progress, or null.  HMFPrivate.demosOpen() / demosBox(h, render).
// PUBLIC MEDIA (XI-FREE, 28 Dec 2026; Tom on the 28 Dec call: his demo clips for free members AND 1:1 clients, the free
// tracks from his courses with "Full lessons in Body Improvement Club" links, and free members building their own week).
// With window.HMF_PUBLIC_MEDIA === true (media-config.js) every member's page loads media/clips.json (the approved
// clips, streamed from media/clips/ on tap) and media/tracks.json from this site: no Mac, no tailnet. HMFPrivate.pub is
// then true, and the tracks, My week and (HMF_PUBLIC_LIBRARY) the demo library show for everyone. HMFPrivate.on still
// means Luke's own device only: his custom workouts, Garmin, living rank and the plan wordings that find a demo come from his
// Mac over Tailscale exactly as before, merged in. 29 Dec 2026 (Luke: "My say lets them go on"): all 107 clips are public,
// and so are other coaches' YouTube stand-ins (media/youtube.json, switch HMF_PUBLIC_YOUTUBE). The public
// lists are kept on the phone under their own keys (hmf-pub-*), never the Luke-only ones, so a copy can't switch on
// anything of Luke's. HMF_PUBLIC_MEDIA false: everything is as before this change, and the kept public lists are forgotten.
// media-config.js missing (it didn't load, e.g. offline with no saved copy): the kept public lists, if any, nothing fetched.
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
  var WEEK_KEY = "hmf-my-week", VIEW_KEY = "hmf-week-view";
  // XI-FREE (review L6): kept per link number (start → keyByLink), so two people on one phone (or one person with two
  // links) don't share them. See keyByLink / moveUnkeyed / wipe.
  var CUSTOM_KEY = "hmf-private-custom", CUSTOM_REPORTS_KEY = "hmf-custom-reports", GARMIN_KEY = "hmf-private-garmin";
  var LIVING_RANK = true;  // the flag for the living rank (Luke-only either way: rank.json exists only on his Mac)
  var RANK_KEY = "hmf-private-rank", RANK_BEST_KEY = "hmf-rank-best", RANK_SEEN_KEY = "hmf-rank-seen";
  // Which button leads when a custom workout is finished: "send" (Send to Coach Tom) or "save" (Save for me).
  var CUSTOM_SEND_DEFAULT = "send";  // Luke, 25 Dec 2026
  var CUSTOM_LINE = "\u26A0\uFE0F CUSTOM WORKOUT · made by Luke, not part of Coach Tom's plan";  // first line of every custom report
  var CUSTOM_BANNER = "CUSTOM WORKOUT · made by Luke, not part of Coach Tom's plan";
  // A workout's own label (Luke, 28 Dec 2026: Sunday's judo HIIT is Tom's exercises with Luke's own start): custom.json
  // "label" replaces the words after "CUSTOM WORKOUT · ", so a report never says more or less than is true. Still starts
  // with CUSTOM WORKOUT, so every check (CUSTOM_RX) treats it the same.
  function lineFor(cw) {
    var w = cw && String(cw.label || "").replace(/\s+/g, " ").trim().slice(0, 140);
    return w ? "\u26A0\uFE0F CUSTOM WORKOUT · " + w : CUSTOM_LINE;
  }
  function bannerFor(cw) {
    return lineFor(cw).replace(/^\u26A0\uFE0F /, "");
  }
  var P = window.HMFPrivate = { on: false, own: false, pub: false, clips: false, tracks: null, custom: null, start: start, section: section, reportsBox: reportsBox, reports: reports,
    weekBox: weekBox, viewToggle: viewToggle, demosButton: demosButton, demosBox: demosBox, demosOpen: function () { return demosOn && libOn() && !!library().length; }, view: view, mine: mine, customToday: customToday, customBox: customBox, restBox: restBox, sections: sections, ownOn: ownOn, customReports: customReports, garmin: null, garminBox: garminBox, rank: null, livingResult: livingResult, rankBanner: rankBanner, rankBox: rankBox,
    customLine: CUSTOM_LINE, labelled: labelled, free: free, weekKey: function () { return WEEK_KEY; }, linkKey: function (b) { return linkKey(b); }, wipe: wipe, blocked: blocked, youtube: youtube };
  var started = false;
  // XI-FREE (28 Dec 2026): the public clips and tracks (see the top). PUB_DIR is relative to this page (club/v3/).
  var PUB_DIR = "media/", PUB_CLIPS_KEY = "hmf-pub-clips", PUB_TRACKS_KEY = "hmf-pub-tracks", PUB_YT_KEY = "hmf-pub-yt";
  var PUB_FAIL = "Couldn't load this video. Check your connection, then try again.";
  var pubClips = null, srvClips = null, pubYt = null, srvYt = null;
  // On (true), or the switch file didn't load at all (undefined: offline with no saved copy) and this phone kept the public
  // lists: those are used, nothing is fetched (review 2 L4). Explicitly false: off.
  function pubOn() { return window.HMF_PUBLIC_MEDIA === true || (window.HMF_PUBLIC_MEDIA === undefined && pubKept()); }
  function pubKept() { var c = stored(PUB_CLIPS_KEY), t = stored(PUB_TRACKS_KEY); return !!((Array.isArray(c) && c.length) || goodTracks(t)); }
  // The tracks and My week: Luke's device (P.on) or the public lists (P.pub). P.on alone still gates everything of Luke's.
  function free() { return !!(P.on || P.pub); }
  // The demo library: Luke's device, or everyone when the public library is switched on.
  function libOn() { return !!(P.on || (P.pub && window.HMF_PUBLIC_LIBRARY === true)); }

  // The YouTube stand-ins for everyone (29 Dec 2026). A missing switch (media-config.js didn't load) uses a kept list, as pubOn.
  function pubYtOn() { return pubOn() && (window.HMF_PUBLIC_YOUTUBE === true || (window.HMF_PUBLIC_YOUTUBE === undefined && Array.isArray(pubYt || stored(PUB_YT_KEY)))); }
  // Stand-ins and the "Search YouTube" link under an exercise (plancards.js): Luke's device, or everyone.
  function youtube() { return !!(P.on || (P.pub && pubYtOn())); }

  // Review 5: after Luke's "Delete my data" (wipe), a Mac answer still on its way can't write his extras back.
  var wiped = false, WIPED_KEYS = {};
  // Review 6: a link whose data was deleted gets a permanent marker (hmf-wiped:<link>); every tab of it then writes
  // nothing but the public lists.
  function isWiped() { try { return !!(LINK && localStorage.getItem("hmf-wiped:" + LINK) != null); } catch (e) { return false; } }
  function store(k, v) { if (v != null && ((wiped && WIPED_KEYS[k]) || (k !== PUB_CLIPS_KEY && k !== PUB_TRACKS_KEY && k !== PUB_YT_KEY && isWiped()))) return; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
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

  // custom.json: {version, workouts: [{id, day 0-6 (0 = Sunday), name, minutes, kind "sets" (lines) | "cardio" (segments), …}]}
  function goodCustom(c) {
    if (!c || typeof c !== "object") return null;
    var list = (Array.isArray(c.workouts) ? c.workouts : []).filter(function (w) {  // XI-WARM: sections alone are a file too
      return w && /^[a-z0-9-]{1,40}$/.test(w.id || "") && w.name && typeof w.day === "number" && w.day >= 0 && w.day <= 6 &&
        ((w.kind === "sets" && Array.isArray(w.lines) && w.lines.length && w.lines.every(function (l) { return typeof l === "string"; })) ||
         (w.kind === "cardio" && Array.isArray(w.segments) && w.segments.length));
    });
    // XI-WARM (29 Dec 2026): + Luke's own warm-up and cooldown sections, kept with the workouts (goodSections).
    var secs = goodSections(c.sections);
    var rest = goodRest(c.rest_reminders);
    if (!list.length && !secs && !rest) return null;
    var out = { version: String(c.version || "1"), workouts: list };
    if (secs) out.sections = secs;
    if (rest) out.rest_reminders = rest;
    return out;
  }
  // Rest-day reminders (Luke, 31 Dec 2026, his own link only): "rest_reminders": [{id, name, note, days: [0-6, 0 = Sunday],
  // dates: one-time extra days, hour}] in his private custom.json. A small card with one Done at the top of Plan on those weekdays, nothing on the
  // others (restBox); the Mac sends the notification at that hour (fitcoach/restday.py reads the same list). The words are
  // only in his file, never here.
  function goodRest(x) {
    var l = (Array.isArray(x) ? x : []).filter(function (q) {
      return q && /^[a-z0-9-]{1,30}$/.test(q.id || "") && typeof q.name === "string" && q.name.trim() && Array.isArray(q.days) && q.days.length &&
        q.days.every(function (d) { return d === Math.floor(d) && d >= 0 && d <= 6; });
    }).slice(0, 5).map(function (q) { var o = { id: q.id, name: q.name.trim().slice(0, 40), note: String(q.note || "").slice(0, 120), days: q.days.slice(0, 7) },
      dates = (Array.isArray(q.dates) ? q.dates : []).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(0, 20);  // one-time extra days ("2027-01-04")
      if (dates.length) o.dates = dates;
      return o; });
    return l.length ? l : null;
  }
  // XI-WARM (29 Dec 2026, Luke): "sections": {"<weekday 0-6>": {"warmup": {name, lines}, "cooldown": {name, lines}}}. Lines
  // are plan lines as in Coach Tom's packs (coach.js); plancards.js draws them at the top and bottom of that day of Coach
  // Tom's plan, on this device only (P.on), never in the report. Anything else in the file ("extra", notes) is left out.
  function goodSections(x) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return null;
    var out = {}, any = false;
    Object.keys(x).forEach(function (d) {
      if (!/^[0-6]$/.test(d) || !x[d] || typeof x[d] !== "object") return;
      ["warmup", "cooldown"].forEach(function (w) {
        var s = x[d][w], ls = s && Array.isArray(s.lines) ? s.lines.filter(function (l) { return typeof l === "string" && l.trim(); }) : [];
        if (!ls.length || ls.length !== s.lines.length) return;
        ls = ls.slice(0, 30);  // review L6: a longer list is cut, not dropped
        (out[d] = out[d] || {})[w] = { name: String(s.name || "").slice(0, 60), lines: ls.map(function (l) { return l.slice(0, 300); }) };
        any = true;
      });
    });
    return any ? out : null;
  }
  // The sections for weekday d (0 = Sunday), on Luke's device only, else null.
  // 29 Dec 2026: P.own: his other devices, off his tailnet too, with the copy his account keeps (tracksync.js "own").
  function ownOn() { return !!(P.on || P.own); }
  function sections(d) { return ownOn() && P.custom && P.custom.sections && P.custom.sections[d] || null; }
  // garmin.json: {version, generated, days, activities: [{id, type, sport, name, date, start, minutes, distance_m, avg_hr}]}
  function goodGarmin(g) {
    if (!g || !Array.isArray(g.activities)) return null;
    var list = g.activities.filter(function (a) { return a && /^\d{4}-\d{2}-\d{2}$/.test(a.date || "") && a.type; }).slice(0, 200).map(function (a) {
      var num = function (v, lo, hi) { return typeof v === "number" && v > lo && v < hi ? v : null; };
      return { id: String(a.id || "").slice(0, 20), type: String(a.type).slice(0, 30), sport: String(a.sport || "").slice(0, 40), name: String(a.name || "").slice(0, 80),
        date: a.date, start: String(a.start || "").slice(0, 19), minutes: num(a.minutes, 0, 2000), distance_m: num(a.distance_m, 0, 1000000), avg_hr: num(a.avg_hr, 30, 250) };
    });
    return { generated: String(g.generated || ""), days: g.days || 30, activities: list };
  }
  function goodRank(r) {
    return r && Array.isArray(r.stats) && Array.isArray(r.bands) && r.bands.length && Array.isArray(r.stat_at) && r.stat_at.length === 6 &&
      Array.isArray(r.percentiles) && r.percentiles.length === 6 && typeof r.power === "number" && r.rank ? r : null;
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function sha(text) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); }
  // Is this Luke's own link? The same CHECK, on the phone, with no request (25 Dec 2026: form-check videos are Luke-only
  // until the privacy wording is approved; they work at the gym with the tailnet off, so this doesn't wait for the Mac).
  function mine(link, done) {
    if (!link || !window.crypto || !crypto.subtle || !window.TextEncoder) return done(false);
    sha("hmf-private-check:" + link).then(function (h) { done(hex(h) === CHECK); }, function () { done(false); });
  }
  // XI-FREE (review L6, review 2 L1/L2/L5): everything a person logs here is kept per link number: track reports, My week,
  // the track picks, the plan/My week toggle, the free first week (starter.js) and the set logs (hmf-tk:<n>:…, hmf-wk:<n>:…).
  var LINK = "";
  var PER_LINK = ["hmf-track-reports", "hmf-my-week", "hmf-track-pick", "hmf-week-view", "hmf-starter", "hmf-sync"];
  function linkNo(link) { return String(link || "").split(".")[0].replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40); }
  function linkKey(base) { return LINK ? base + ":" + LINK : base; }
  function tkPre() { return LINK ? "hmf-tk:" + LINK + ":" : "hmf-tk:"; }
  function wkPre() { return LINK ? "hmf-wk:" + LINK + ":" : "hmf-wk:"; }
  function keyByLink(link) {
    LINK = linkNo(link);
    REPORTS_KEY = linkKey("hmf-track-reports"); WEEK_KEY = linkKey("hmf-my-week"); PICK_KEY = linkKey("hmf-track-pick"); VIEW_KEY = linkKey("hmf-week-view");
  }
  // Before the tracks were public only Luke's own link had any of this, so the old unkeyed values are his. They are copied
  // to his link after the check confirms it (start), never overwriting what his link already has, and NEVER deleted (review 3
  // L1: an old tab may still be open and writing them). Once per link (hmf-keyed-moved:<link>): every per-link value, and of
  // the set logs only this week's (older weeks only fed their own week's day badges). Then on every start: track reports an
  // old tab saved since are merged in by id, and My week days it added by day. The flag remembers which report ids and week
  // items were already taken, so something removed on this link never comes back from the old copy.
  // Other links leave the unkeyed values alone.
  function weekItems(raw) {
    var out = {}, w; try { w = JSON.parse(raw || "null"); } catch (e) { w = null; }
    if (w && w.days && typeof w.days === "object") Object.keys(w.days).forEach(function (d) {
      if (/^[0-6]$/.test(d) && Array.isArray(w.days[d])) w.days[d].forEach(function (x) { if (x && x.t && x.w) out[d + "|" + x.t + "|" + x.w] = { d: d, t: x.t, w: x.w }; });
    });
    return out;
  }
  function moveUnkeyed() {
    if (!LINK) return false;
    var changed = false, flagKey = "hmf-keyed-moved:" + LINK, flag = null;
    try {
      flag = JSON.parse(localStorage.getItem(flagKey) || "null");
      if (!flag || typeof flag !== "object") {
        flag = { at: new Date().toISOString(), rep: [], week: "" };
        var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        var wk = ":w" + d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + ":";
        var vers = {};
        [stored(PUB_TRACKS_KEY), stored(TRACKS_KEY)].forEach(function (t) { if (t && t.version != null) vers[String(t.version)] = 1; });
        PER_LINK.forEach(function (base) {  // copy, unless this link has its own (reports and My week merge below)
          var old = localStorage.getItem(base), key = base + ":" + LINK;
          if (old != null && localStorage.getItem(key) == null) { localStorage.setItem(key, old); changed = true; }
        });
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
        keys.forEach(function (k) {
          var m = /^hmf-(tk|wk):([^:]+):/.exec(k || "");
          if (!m || !vers[m[2]] || k.indexOf(wk) < 0) return;  // only the old layout (hmf-tk:<version>:…), this week
          var to = "hmf-" + m[1] + ":" + LINK + k.slice(("hmf-" + m[1]).length);
          if (localStorage.getItem(to) == null) { localStorage.setItem(to, localStorage.getItem(k)); changed = true; }
        });
      }
      // Work out the merges first; the writes come at the end (lists, then the flag: review 5).
      // Track reports: any unkeyed report not taken before (by id) joins this link's list, replacing a report of the same
      // track, workout and day if it is the later one (as save() does for "Send an update"); an earlier one is skipped.
      var oldR = stored("hmf-track-reports"), seen = {}, mine = null, repChanged = false;
      (flag.rep || []).forEach(function (id) { seen[id] = 1; });
      if (Array.isArray(oldR) && oldR.length) {
        mine = reportList();
        var have = {};
        mine.forEach(function (r) { if (r && r.id) have[r.id] = 1; });
        oldR.filter(function (r) { return r && r.id && r.at && !seen[r.id] && !have[r.id]; }).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }).forEach(function (r) {
          var day = String(r.at).slice(0, 10), same = function (x) { return x && x.track === r.track && x.workout === r.workout && String(x.at).slice(0, 10) === day; };
          if (mine.some(function (x) { return same(x) && x.at >= r.at; })) return;  // this link already has a later one
          mine = mine.filter(function (x) { return !same(x); }).concat([r]); repChanged = true;
        });
        flag.rep = Object.keys(seen).concat(oldR.map(function (r) { return r && r.id; }).filter(function (id) { return id && !seen[id]; })).slice(-400);
      }
      // My week: against the snapshot of the old copy taken last time, items it gained are added here and items it lost
      // (removed or moved in the old tab) are removed here. Anything this link did on its own stays.
      var rawW = localStorage.getItem("hmf-my-week"), w = null, weekChanged = false;
      if (rawW != null && rawW !== flag.week) {
        var now = weekItems(rawW), before = weekItems(flag.week);
        w = week();
        Object.keys(before).forEach(function (k) {
          var x = before[k];
          if (now[k] || !has(w.days[x.d], x.t, x.w)) return;
          w.days[x.d] = w.days[x.d].filter(function (y) { return !(y && y.t === x.t && y.w === x.w); }); weekChanged = true;
        });
        Object.keys(now).forEach(function (k) {
          var x = now[k];
          if (before[k] || has(w.days[x.d], x.t, x.w)) return;
          (w.days[x.d] = w.days[x.d] || []).push({ t: x.t, w: x.w }); weekChanged = true;
        });
        flag.week = rawW;
      }
      // Review 5: the lists first, each with a write that throws when storage is full, and the flag only after both: if a
      // list can't be written, nothing is marked as taken and the next start does the same merge again (it is idempotent:
      // ids and week items already here are skipped).
      // Review 6: all or nothing: if the flag can't be written, both lists go back to what they were.
      var prevR = localStorage.getItem(REPORTS_KEY), prevW = localStorage.getItem(WEEK_KEY);
      var undo = function () {
        try { if (prevR == null) localStorage.removeItem(REPORTS_KEY); else localStorage.setItem(REPORTS_KEY, prevR); } catch (e2) {}
        try { if (prevW == null) localStorage.removeItem(WEEK_KEY); else localStorage.setItem(WEEK_KEY, prevW); } catch (e3) {}
        changed = false;
      };
      try {
      if (repChanged) { localStorage.setItem(REPORTS_KEY, JSON.stringify(mine.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }).slice(-200))); changed = true; }
      if (weekChanged) {
        Object.keys(w.days).forEach(function (dd) { if (!w.days[dd].length) delete w.days[dd]; });
        localStorage.setItem(WEEK_KEY, JSON.stringify(w)); changed = true;
      }
      localStorage.setItem(flagKey, JSON.stringify(flag));
      } catch (e1) { undo(); }
    } catch (e) {}
    return changed;
  }
  // A set log in the layout before link numbers: hmf-tk:<version>:<track>:<workout>:w<Monday>:… (3 parts before the week) or
  // hmf-wk:<version>:<day>:<track>:<workout>:w<Monday>:… (4). The per-link layout has one part more.
  function oldLayout(k) {
    var m = /^hmf-(tk|wk):(.*?):w\d{4}-\d{2}-\d{2}:/.exec(k || "");
    return !!m && m[2].split(":").length === (m[1] === "tk" ? 3 : 4);
  }
  // A link's own keys: its per-link values and its set logs (hmf-tk:<n>:…, hmf-wk:<n>:…). Returns the keys seen.
  function clearLink(no) {
    var keys = [];
    try {
      PER_LINK.forEach(function (base) { localStorage.removeItem(base + ":" + no); });
      for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      keys.forEach(function (k) { if (k && (k.indexOf("hmf-tk:" + no + ":") === 0 || k.indexOf("hmf-wk:" + no + ":") === 0)) localStorage.removeItem(k); });
    } catch (e) {}
    return keys;
  }
  // Review 7: plancards.js asks before it writes a set log: nothing for a deleted link (hmf-wiped:<n>), from any tab.
  function blocked(key) {
    if (/^hmf-cw(:|-rounds:)/.test(key || "")) return isWiped();  // review 8: Luke's custom-workout logs (not keyed by link)
    if (/^hmf-tp(-moved)?:/.test(key || "")) return isWiped();  // review 9: Coach Tom's plan logs on this page's deleted link
    var lm = /^hmf-log:([^:]+):/.exec(key || "");  // review 13: the training log of a deleted link
    if (lm) { try { return localStorage.getItem("hmf-wiped:" + lm[1]) != null; } catch (e) { return false; } }
    var m = /^hmf-(?:tk|wk):([^:]+):/.exec(key || "");
    try { return !!(m && localStorage.getItem("hmf-wiped:" + m[1]) != null); } catch (e) { return false; }
  }
  // Review 7: on every load, whatever a still-open old tab wrote for a deleted link since is cleared again.
  function purgeWiped() {
    try {
      var marks = [];
      for (var i = 0; i < localStorage.length; i++) { var m = /^hmf-wiped:(.+)$/.exec(localStorage.key(i) || ""); if (m) marks.push(m[1]); }
      // Review 15: the older per-browser training log is never shown by this release; any deletion on this phone removes it.
      if (marks.length) { localStorage.removeItem("hmf-log:fb"); localStorage.removeItem("hmf-log:t"); }
      marks.forEach(function (no) {
        clearLink(no);
        // Review 8 (b): the page's own keys for that link too (habit, outbox, saved copy, Tom's features, reminder hour).
        WIPE_TOO.forEach(function (base) { localStorage.removeItem(base + no); });
        // Review 13 L5: the sign-up time ("hmf-sent-<full link>") and the training log's keys ("hmf-log:<n>:…").
        var lk = []; for (var q = 0; q < localStorage.length; q++) lk.push(localStorage.key(q));
        lk.forEach(function (k) { if (k && (k.indexOf("hmf-sent-" + no + ".") === 0 || k.indexOf("hmf-log:" + no + ":") === 0)) localStorage.removeItem(k); });
        // Review 10: a sign-up page's copies under the empty number, when their token is this link's.
        var orphan = stored("hmf-saved:"), ob = stored("hmf-outbox:"); ob = Array.isArray(ob) ? ob : [];
        var oMine = !!(orphan && String(orphan.tok || "").split(".")[0] === no);
        // Review 12: its items (tagged with its number, or untagged when the empty-number copy is its) go; others' stay.
        var keepOb = ob.filter(function (it) { return it && (it.tok ? String(it.tok) !== no : !oMine); });
        if (oMine) localStorage.removeItem("hmf-saved:");
        if (keepOb.length !== ob.length) {
          if (keepOb.length) localStorage.setItem("hmf-outbox:", JSON.stringify(keepOb));
          else ["hmf-outbox:", "hmf-outbox-sent:", "hmf-outbox-lock:", "hmf-outbox-ids:"].forEach(function (k) { localStorage.removeItem(k); });
        } else if (oMine && !ob.length) ["hmf-outbox-sent:", "hmf-outbox-lock:", "hmf-outbox-ids:"].forEach(function (k) { localStorage.removeItem(k); });
        // and, for the link that took the old unkeyed data (Luke's: its marker says so), his custom-workout logs and copies.
        var mk = markOf(no);
        if (mk && mk.luke) {
          LUKE_KEYS().forEach(function (k) { localStorage.removeItem(k); });
          // Review 15: what wipe() removes for him too: the old unkeyed per-link values and set logs of the old layout.
          PER_LINK.forEach(function (base) { localStorage.removeItem(base); });
          var ok2 = []; for (var o = 0; o < localStorage.length; o++) ok2.push(localStorage.key(o));
          ok2.forEach(function (k) { if (oldLayout(k)) localStorage.removeItem(k); });
        }
        // Review 9: its plan logs by send time, except a send time a live link's saved copy also has.
        if (mk && mk.tp.length) {
          var live = {}, all = [];
          for (var a = 0; a < localStorage.length; a++) all.push(localStorage.key(a));
          all.forEach(function (k) {
            var lm = /^hmf-saved:(.+)$/.exec(k || ""); if (!lm || marks.indexOf(lm[1]) >= 0) return;
            var o = stored(k); if (!o) return;
            if (o.result && o.result.training && o.result.training.sent_at) live[o.result.training.sent_at] = 1;
            (o.earlier || []).forEach(function (p) { if (p && p.sent_at) live[p.sent_at] = 1; });
          });
          var tp = mk.tp.filter(function (sa) { return !live[sa]; });
          all.forEach(function (k) { if (k && tp.some(function (sa) { return k.indexOf("hmf-tp:" + sa + ":") === 0 || k === "hmf-tp-moved:" + sa; })) localStorage.removeItem(k); });
        }
      });
      if (marks.some(function (no) { var mk = markOf(no); return mk && mk.luke; })) {
        var keys = []; for (var j = 0; j < localStorage.length; j++) keys.push(localStorage.key(j));
        keys.forEach(function (k) { if (/^hmf-cw(:|-rounds:)/.test(k || "")) localStorage.removeItem(k); });
      }
    } catch (e) {}
  }
  var WIPE_TOO = ["hmf-habit:", "hmf-habit-prog:", "hmf-habit-clock:", "hmf-habit-draft:", "hmf-outbox:", "hmf-outbox-sent:", "hmf-outbox-lock:",
    "hmf-outbox-ids:", "hmf-saved:", "hmf-tom:", "hmf-remind-hour:"];
  function LUKE_KEYS() { return [CUSTOM_REPORTS_KEY, CUSTOM_KEY, GARMIN_KEY, RANK_KEY, RANK_BEST_KEY, RANK_SEEN_KEY, "hmf-cw-unit"]; }
  // "Delete my data" (index.html forgetLink): this link's keys go.
  // The marker (review 6, 8, 9): {at, tp: the link's own plan send times, luke: true for the link that took the old unkeyed
  // data}. Older markers were a plain time ("… luke" for Luke's); markOf reads both.
  function markOf(no) {
    var raw = null; try { raw = localStorage.getItem("hmf-wiped:" + no); } catch (e) {}
    if (raw == null) return null;
    var m = null; try { m = JSON.parse(raw); } catch (e) {}
    if (!m || typeof m !== "object") m = { at: String(raw), luke: /luke/.test(String(raw)) };
    m.tp = Array.isArray(m.tp) ? m.tp.filter(function (x) { return typeof x === "string" && x; }) : [];
    return m;
  }
  function wipe(link, tp) {
    var no = linkNo(link) || LINK;  // review 3 L2: "" (a link made in this session) → this page's own link
    if (!no) return;
    try {  // review 6: permanent; review 9: with the link's plan send times, so every load can clear its plan logs again
      var was = markOf(no) || {};
      localStorage.setItem("hmf-wiped:" + no, JSON.stringify({ at: new Date().toISOString(), tp: (was.tp || []).concat(Array.isArray(tp) ? tp : []).filter(function (x, i, a) { return typeof x === "string" && x && a.indexOf(x) === i; }), luke: !!was.luke }));
    } catch (e) {}
    if (no === LINK) wiped = true;
    var luke = (P.on || P.own || !!BASE) && no === LINK;  // BASE: this link passed his check
    // Review 7: this page's own link: nothing of it stays in memory either (rank, custom, Garmin; Luke's gate off).
    if (no === LINK) { P.rank = P.custom = P.garmin = null; P.on = P.own = false; }
    try {
      var keys = clearLink(no);
      // The link that took the old unkeyed values (Luke's) asked for its data to go: the old copies go too.
      if (localStorage.getItem("hmf-keyed-moved:" + no) != null || luke) {
        PER_LINK.forEach(function (base) { localStorage.removeItem(base); });
        keys.forEach(function (k) { if (oldLayout(k)) localStorage.removeItem(k); });  // set logs of any older track version
        // and his own extras kept on the phone: custom-workout reports and their logs, Garmin, the living rank's copies.
        // Stop the Mac retries and any answer still on its way from writing these back (review 5).
        wiped = true; tries = MAX_TRIES; pubTries = MAX_TRIES; live = true; clearInterval(retryTimer);
        [CUSTOM_REPORTS_KEY, CUSTOM_KEY, GARMIN_KEY, RANK_KEY, RANK_BEST_KEY, RANK_SEEN_KEY, "hmf-cw-unit", CLIPS_KEY, YT_KEY, TRACKS_KEY, REPORTS_KEY, WEEK_KEY, PICK_KEY, VIEW_KEY].forEach(function (k) { WIPED_KEYS[k] = 1; });
        [CUSTOM_REPORTS_KEY, CUSTOM_KEY, GARMIN_KEY, RANK_KEY, RANK_BEST_KEY, RANK_SEEN_KEY, "hmf-cw-unit"].forEach(function (k) { localStorage.removeItem(k); });
        keys.forEach(function (k) { if (/^hmf-cw(:|-rounds:)/.test(k || "")) localStorage.removeItem(k); });
        localStorage.removeItem("hmf-keyed-moved:" + no);
        var mk = markOf(no) || { tp: [] }; mk.luke = true; localStorage.setItem("hmf-wiped:" + no, JSON.stringify(mk));  // review 8: purgeWiped clears his custom logs too
      }
    } catch (e) {}
  }
  function start(done, link) {
    if (started || !window.fetch || !window.Promise) return;
    started = true;
    keyByLink(link);
    if (isWiped()) { wiped = true; return; }  // review 6: this link's data was deleted: nothing starts, nothing moves
    // Review 4: switched off on purpose: forget the kept lists too, so a later visit where media-config.js doesn't load
    // can't bring them back (a missing switch uses kept lists: pubOn).
    if (window.HMF_PUBLIC_MEDIA === false) { store(PUB_CLIPS_KEY, null); store(PUB_TRACKS_KEY, null); }
    if (window.HMF_PUBLIC_MEDIA === false || window.HMF_PUBLIC_YOUTUBE === false) store(PUB_YT_KEY, null);
    if (pubOn()) pubStart(done);  // XI-FREE: everyone, from this site
    if (!link || !window.crypto || !crypto.subtle || !window.TextEncoder) return;
    sha("hmf-private-check:" + link).then(function (h) {
      if (hex(h) !== CHECK) throw new Error("not mine");
      return sha("hmf-private-key:" + link).then(function (k) {
        var key = new Uint8Array(k), out = "";
        for (var i = 0; i < CIPHER.length / 2; i++) out += String.fromCharCode(parseInt(CIPHER.substr(i * 2, 2), 16) ^ key[i % key.length]);
        BASE = out;
        if (!/^https:\/\/[a-z0-9.-]+\/[a-z0-9-]+\/$/.test(BASE)) throw new Error("bad");
        var kept = goodCustom(stored(CUSTOM_KEY)); if (kept && !P.custom) { P.custom = kept; P.own = true; if (P.pub && done) done(); }
        if (moveUnkeyed() && P.pub && done) done();  // review 2 L2: Luke's own link only, then redraw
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
  function goodClip(c) { return c && c.name && /^[a-z0-9][a-z0-9-]*\.mp4$/.test(c.file || ""); }
  function clipItem(c, base, fail) {
    var o = { name: String(c.name), aliases: Array.isArray(c.aliases) ? c.aliases.map(String) : [], kind: c.kind || "exercise", url: base + encodeURIComponent(c.file),
      note: c.note ? String(c.note).slice(0, 400) : "", easier: ladder(c.easier), harder: ladder(c.harder) };
    if (fail) o.fail = fail;  // plancards.js: what the player says when the video can't load
    return o;
  }
  // XI-FREE: the public clips first (this site), then any of Luke's Mac's clips the public list doesn't have (his device
  // only; the clips Tom hasn't approved yet). Without public media: the Mac's list, exactly as before.
  function applyClips() {
    var out = [], seen = {};
    (pubOn() && Array.isArray(pubClips) ? pubClips : []).filter(goodClip).forEach(function (c) { var o = clipItem(c, PUB_DIR + "clips/", PUB_FAIL); seen[c.file] = o; out.push(o); });
    (Array.isArray(srvClips) ? srvClips : []).filter(goodClip).forEach(function (c) {
      var o = seen[c.file];
      if (!o) return out.push(clipItem(c, BASE, ""));
      // Review M1: the public list has short names only; Luke's device keeps every alias his Mac has (plan wordings).
      (Array.isArray(c.aliases) ? c.aliases : []).forEach(function (a) { a = String(a); if (o.aliases.indexOf(a) < 0) o.aliases.push(a); });
    });
    window.HMF_CLIPS = out;
  }
  function useClips(list) {
    srvClips = Array.isArray(list) ? list : [];
    applyClips();
    P.on = true; P.clips = true;
  }
  // Stand-in YouTube videos (Luke, 24 Dec 2026): [{exercise, aliases, video_id, title, channel, start}]. 25 Dec 2026:
  // also: true shows it beside a matching Tom clip (not instead of it); label: the short name on its button when both
  // show (else the name up to any "("); note: one calm line under the buttons.
  // "easier" / "harder" (the demo library): a name or a list of up to 3 names; anything else is none.
  function ladder(v) { return (typeof v === "string" ? [v] : Array.isArray(v) ? v : []).filter(function (x) { return typeof x === "string" && x.trim(); }).slice(0, 3).map(function (x) { return x.trim().slice(0, 80); }); }
  function goodYt(y) { return !!(y && y.exercise && /^[A-Za-z0-9_-]{11}$/.test(y.video_id || "")); }
  function useYt(list) { srvYt = Array.isArray(list) ? list : []; applyYt(); }
  // 29 Dec 2026: Luke's Mac's list first (his plan's wordings and notes), then the public ones it doesn't have. Everyone else:
  // the public list. Neither: HMF_YT stays unset.
  function applyYt() {
    var low = function (a) { return String(a).trim().toLowerCase(); }, namesOf = function (y) { return [y.exercise].concat(Array.isArray(y.aliases) ? y.aliases : []); };
    var mac = (srvYt || []).filter(goodYt).map(function (y) { return Object.assign({}, y, { aliases: namesOf(y).slice(1).map(String) }); }), seen = {}, taken = {};
    mac.forEach(function (y) { seen[y.video_id] = seen[y.video_id] || y; namesOf(y).forEach(function (a) { taken[low(a)] = 1; }); });
    var pub = (pubYtOn() && Array.isArray(pubYt) ? pubYt : []).filter(goodYt).filter(function (y) {
      var m = seen[y.video_id]; if (!m) return true;
      // The same video on both lists: the names only the public one has still find it on his device (as applyClips does).
      namesOf(y).forEach(function (a) { if (!taken[low(a)]) { taken[low(a)] = 1; m.aliases.push(String(a)); } });
      return false; });
    if (!srvYt && !pub.length) { window.HMF_YT = undefined; return; }
    window.HMF_YT = mac.concat(pub).map(function (y) {
      return { name: String(y.exercise), aliases: Array.isArray(y.aliases) ? y.aliases.map(String) : [], id: y.video_id, title: String(y.title || ""),
        channel: String(y.channel || ""), start: y.start > 0 ? Math.floor(y.start) : 0, also: y.also === true,
        label: String(y.label || "").slice(0, 40), note: y.note ? String(y.note).slice(0, 400) : "", easier: ladder(y.easier), harder: ladder(y.harder) }; });
  }
  function go(done) {
    doneFn = done;
    attempt(true);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") attempt(false); });
    window.addEventListener("pageshow", function () { attempt(false); });  // the app or tab resumed (HMFApp.onRefresh has one slot: the page's)
    retryTimer = setInterval(function () { if (document.visibilityState !== "hidden") attempt(false); }, 60000);
  }
  function attempt(first) {
    if (live || busy || wiped) return;
    if (tries >= MAX_TRIES) { clearInterval(retryTimer); return; }
    tries++; busy = true;
    var had = !!P.on;
    get("clips.json").then(function (list) {
      if (!Array.isArray(list)) throw new Error("list");
      live = true; clearInterval(retryTimer);
      useClips(list); store(CLIPS_KEY, list);
      var yt = get("youtube.json").then(function (l) { if (Array.isArray(l)) { useYt(l); store(YT_KEY, l); } }, function () {
        if (!srvYt) useYt(stored(YT_KEY));
      });
      return yt.then(function () {
        if (pubOn()) return null;  // XI-FREE: the tracks come from this site (pubStart), as for everyone
        return get("tracks.json").then(function (t) {
          P.tracks = goodTracks(t); store(TRACKS_KEY, P.tracks);
        }, function (e) {
          if (e && e.status === 404) store(TRACKS_KEY, null);  // taken down on the Mac: forget the copy too
          else P.tracks = goodTracks(stored(TRACKS_KEY));
        });
      }).then(function () { return get("custom.json"); }).then(function (c) {  // Luke's own workouts (25 Dec 2026)
        if (wiped) return;  // review 6: deleted meanwhile
        P.custom = goodCustom(c); store(CUSTOM_KEY, P.custom); ownLive = P.custom;
        if (window.HMFSync) HMFSync.touch(500);  // to his other devices
      }, function (e) {
        if (wiped) return;
        if (e && e.status === 404) { P.custom = null; store(CUSTOM_KEY, null); ownLive = null; }
        else P.custom = goodCustom(stored(CUSTOM_KEY));
      }).then(function () { return get("garmin.json"); }).then(function (g) {  // Luke's recent Garmin activities (25 Dec 2026)
        if (wiped) return;
        P.garmin = goodGarmin(g); store(GARMIN_KEY, P.garmin);
      }, function (e) {
        if (wiped) return;
        if (e && e.status === 404) { P.garmin = null; store(GARMIN_KEY, null); }
        else P.garmin = goodGarmin(stored(GARMIN_KEY));
      }).then(function () { return LIVING_RANK ? get("rank.json") : null; }).then(function (k) {  // living rank inputs (25 Dec 2026)
        if (wiped) return;
        P.rank = LIVING_RANK ? goodRank(k) : null; store(RANK_KEY, P.rank);
      }, function (e) {
        if (wiped) return;
        if (e && e.status === 404) { P.rank = null; store(RANK_KEY, null); }
        else P.rank = LIVING_RANK ? goodRank(stored(RANK_KEY)) : null;
      }).then(function () { return true; });
    }, function () {
      // Not on Luke's tailnet: every client, Tom, and Luke's own phone offline (or Tailscale paused). Only a device that
      // loaded the lists live before has copies (Luke's); there the buttons and tracks still show, from the copies.
      if (!first) return false;
      var c = stored(CLIPS_KEY), t = goodTracks(stored(TRACKS_KEY));
      if (Array.isArray(c) && c.length) { useClips(c); useYt(stored(YT_KEY)); }
      if (t) { if (!pubOn() || !P.tracks) P.tracks = t; P.on = true; }  // XI-FREE: the public tracks, when there, win
      if (P.on && !wiped) { P.custom = goodCustom(stored(CUSTOM_KEY)); P.garmin = goodGarmin(stored(GARMIN_KEY)); P.rank = LIVING_RANK ? goodRank(stored(RANK_KEY)) : null; }
      return P.on;
    }).then(function (changed) {
      busy = false;
      if (!P.on) return;
      if (live) flush();
      if ((changed || !had) && doneFn) doneFn();
    }).catch(function () { busy = false; });
  }

  // --- XI-FREE (28 Dec 2026): Coach Tom's approved clips and free tracks from this site, for every member ---------------
  // The kept copies first (so the tracks open offline at the gym), then the live lists (?v= HMF_MEDIA_V, so a new list
  // isn't held back by a cache). A failed live load is tried again when the page is back on screen or online (10 tries).
  // Only the lists are kept on the phone; the videos stream from media/clips/ on tap (sw.js leaves them alone).
  var pubLive = false, pubBusy = false, pubTries = 0, pubDone = null;
  function pubGet(name) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null, t;
    return Promise.race([
      fetch(PUB_DIR + name + "?v=" + encodeURIComponent(String(window.HMF_MEDIA_V || "1")), { credentials: "same-origin", signal: ctl ? ctl.signal : undefined }),
      new Promise(function (_, no) { t = setTimeout(function () { if (ctl) ctl.abort(); no(new Error("slow")); }, 8000); })
    ]).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error("http"); e.status = r.status; throw e; } return r.json(); },
      function (e) { clearTimeout(t); throw e; });
  }
  function pubUse(clips, tracks, yt) {
    var was = JSON.stringify([pubClips, P.pub ? P.tracks : null, pubYt]), any = false;
    if (Array.isArray(yt) && yt.filter(goodYt).length) { pubYt = yt.filter(goodYt); applyYt(); }  // on its own it switches nothing on
    if (Array.isArray(clips) && clips.filter(goodClip).length) { pubClips = clips.filter(goodClip); applyClips(); any = true; }
    var t = goodTracks(tracks);
    if (t) { P.tracks = t; any = true; }
    if (any) P.pub = true;
    return (any || P.pub) && JSON.stringify([pubClips, P.tracks, pubYt]) !== was;
  }
  function pubDrop(clips, tracks, yt) {
    var hadTracks = !!(P.pub && P.tracks), was = !!(clips && pubClips) || !!(tracks && hadTracks) || !!(yt && pubYt);
    if (yt) { store(PUB_YT_KEY, null); pubYt = null; applyYt(); }
    if (clips) { store(PUB_CLIPS_KEY, null); pubClips = null; applyClips(); }
    if (tracks) { store(PUB_TRACKS_KEY, null); if (hadTracks) P.tracks = P.on ? goodTracks(stored(TRACKS_KEY)) : null; hadTracks = false; }
    P.pub = !!((Array.isArray(pubClips) && pubClips.length) || hadTracks);
    return was;
  }
  function pubStart(done) {
    pubDone = done;
    if (pubUse(stored(PUB_CLIPS_KEY), stored(PUB_TRACKS_KEY), pubYtOn() ? stored(PUB_YT_KEY) : null) && done) done();
    pubAttempt();
    var again = function () { if (document.visibilityState !== "hidden") pubAttempt(); };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("pageshow", again);
    window.addEventListener("online", again);
  }
  function pubAttempt() {
    if (pubLive || pubBusy || wiped || pubTries >= MAX_TRIES || window.HMF_PUBLIC_MEDIA !== true) return;  // kept copies only when the switch is missing
    pubTries++; pubBusy = true;
    var c = null, t = null, y = null, goneC = false, goneT = false, goneY = false, wantY = window.HMF_PUBLIC_YOUTUBE === true;
    // Review L5: a list taken down (404) or emptied clears the kept copy and the page, as the Mac path does.
    Promise.all([
      pubGet("clips.json").then(function (l) { if (Array.isArray(l) && l.filter(goodClip).length) c = l; else goneC = true; },
        function (e) { if (e && e.status === 404) goneC = true; }),
      pubGet("tracks.json").then(function (x) { if (goodTracks(x)) t = x; else goneT = true; },
        function (e) { if (e && e.status === 404) goneT = true; }),
      wantY ? pubGet("youtube.json").then(function (l) { if (Array.isArray(l) && l.filter(goodYt).length) y = l; else goneY = true; },
        function (e) { if (e && e.status === 404) goneY = true; }) : null
    ]).then(function () {
      pubBusy = false;
      if ((c || goneC) && (t || goneT) && (y || goneY || !wantY)) pubLive = true;
      if (y) store(PUB_YT_KEY, y);
      if (c) store(PUB_CLIPS_KEY, c);
      if (t) store(PUB_TRACKS_KEY, t);
      var dropped = pubDrop(goneC, goneT, goneY);
      if ((pubUse(c, t, y) || dropped) && pubDone) pubDone();
    }).catch(function () { pubBusy = false; });
  }

  // --- Track reports: on this phone, copied to Luke's Mac (data/private/tom-tracks/reports.jsonl) ---------------------
  function reportList() { var l = stored(REPORTS_KEY); return Array.isArray(l) ? l : []; }
  function reports() {
    if (!free()) return [];
    return reportList().map(function (r) { return { id: r.id, from: "client", text: r.text, at: r.at, track: true, away: !!r.away, stretch: stretchTrack(r.track) }; });  // away: saved on another device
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
    var gone = [];
    l = l.filter(function (r) { var same = r.track === track && r.workout === workout && String(r.at).slice(0, 10) === at.slice(0, 10); if (same) gone.push(r.id); return !same; });
    l.push(item); store(REPORTS_KEY, l.slice(-200));
    push(item);
    if (window.HMFSync) HMFSync.saved(gone);  // 29 Dec 2026: to the person's other devices (tracksync.js)
    if (window.HMFLiving && HMFLiving.reportSent) HMFLiving.reportSent();  // the living rank asks about its new bests now
    return { ok: true };
  }
  function push(item) {
    if (!P.clips) return;
    fetch(BASE + "track-report", { method: "POST", mode: "cors", credentials: "omit", headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ id: item.id, at: item.at, track: item.track, workout: item.workout, text: item.text }) })
      .then(function (r) { if (!r.ok) return; var l = reportList(); l.forEach(function (x) { if (x.id === item.id) x.synced = true; }); store(REPORTS_KEY, l); })
      .catch(function () {});
  }
  // Track workouts and My week on every device (29 Dec 2026, tracksync.js): the kept values, read and written here so the
  // deleted-link checks (store) hold for it too. put* answer whether the value really landed (storage can be full).
  function putStored(k, v) { store(k, v); try { return localStorage.getItem(k) === (v == null ? null : JSON.stringify(v)); } catch (e) { return false; } }
  P.startFor = startFor;
  var ownLive;  // custom.json as the Mac just gave it on this visit; null: taken down there; undefined: not asked, or no answer
  function secNotes() { return linkKey("hmf-sec-note") + ":"; }  // plancards.js secNote: a standing note per section line
  P.sync = {
    own: function () { return ownLive; },
    putOwn: function (c) { c = goodCustom(c); if (!putStored(CUSTOM_KEY, c)) return false; P.custom = c; P.own = !!c; if (ownLive !== undefined) ownLive = c; return true; },
    customs: customList, putCustoms: function (l) { return putStored(CUSTOM_REPORTS_KEY, l.slice(-200)); },
    notes: function () { var o = {}, p = secNotes(); try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(p) === 0) o[k.slice(p.length)] = localStorage.getItem(k); } } catch (e) {} return o; },
    putNotes: function (n) { var p = secNotes(), was = P.sync.notes(); try {
      Object.keys(was).forEach(function (k) { if (!(k in n)) localStorage.removeItem(p + k); });
      Object.keys(n).forEach(function (k) { if (/^[a-z0-9-]{1,40}$/.test(k) && typeof n[k] === "string" && n[k] !== was[k]) localStorage.setItem(p + k, n[k].slice(0, 120)); }); return true; } catch (e) { return false; } },
    link: function () { return LINK; }, wiped: function () { return isWiped(); }, pre: function () { return [tkPre(), wkPre()]; },
    reports: reportList, putReports: function (l) { return putStored(REPORTS_KEY, l.slice(-200)); },
    week: function () { return stored(WEEK_KEY) ? week() : null; }, putWeek: function (w) { return putStored(WEEK_KEY, w); },
    pick: function () { var p = stored(PICK_KEY); return p && typeof p === "object" ? String(p.t || "") : null; },
    putPick: function (t) { var p = pick(); p.t = t; return putStored(PICK_KEY, p); }
  };
  function syncNote() {  // what isn't on their other devices (tracksync.js note)
    var n = syncOn() ? HMFSync.note() : "";
    return n === "wait" ? " The latest isn't there yet; it's sent when you're back online." : n === "full" ? " This device's storage is full, so the latest isn't on your other devices." :
      n === "big" ? " One workout is too long to copy, so it stays on this device." : "";
  }
  function syncOn() { return !!(window.HMFSync && HMFSync.on()); }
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
      ".tk-pick .tk-start { color: var(--gold); font-weight: 600; } .tk-from { margin: 0 0 10px; padding: 10px; border: 1px solid var(--gold); background: rgba(255,200,80,.06); } .tk-from p { margin: 0; font: 400 14px/1.5 var(--body); color: var(--text); } .tk-from b { color: var(--gold); } .tk-from button { margin-top: 10px; }",
      ".tk-about { font: 400 14px/1.5 var(--body); color: var(--muted); margin: 0 0 8px; }",
      ".tk-next { margin: 10px 0 4px; padding: 8px 10px; border-left: 3px solid var(--gold); font: 500 13px/1.45 var(--body); color: var(--text); }",
      ".tk-ph { font: 500 12px/1.45 var(--body); color: var(--warn, #ffb86b); margin: 0 0 8px; }",
      // My week (25 Dec 2026): 44 px targets throughout.
      ".wk-add { display: grid; gap: 8px; margin: 2px 0 10px; }",
      ".wk-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }",
      ".wk-btn { min-height: 44px; padding: 0 14px; background: rgba(255,202,87,.1); border: 1.5px solid var(--gold); color: var(--gold); font: 700 14px var(--body); cursor: pointer; border-radius: 999px; }",
      ".wk-btn.on { background: var(--gold); color: #03050b; }",
      ".wk-btn.quiet { background: none; border: 1px solid var(--frame-dim); color: var(--ice); font-weight: 600; border-radius: 0; }",
      ".wk-chips { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }",
      ".wk-chip { min-height: 44px; min-width: 0; padding: 0; background: rgba(3,5,11,.5); border: 1px solid var(--frame-dim); color: var(--text); font: 700 13px var(--body); cursor: pointer; }",
      ".wk-chip.on { background: var(--gold); border-color: var(--gold); color: #03050b; }",
      ".wk-chip[disabled] { opacity: .35; cursor: default; }",
      ".wk-hint { font: 500 12px/1.4 var(--body); color: var(--muted); margin: 0; }",
      ".wk-skool { display: inline-flex; align-items: center; min-height: 44px; color: var(--ice); font: 600 14px var(--body); text-decoration: underline; text-underline-offset: 3px; }",
      ".wk-empty { margin: 0; padding: 14px 12px; border: 1px dashed var(--frame-dim); color: var(--text); font: 500 15px/1.5 var(--body); }",
      ".wk-empty small { display: block; margin-top: 4px; color: var(--muted); font: 400 13px/1.45 var(--body); }",
      ".wk-item { padding: 10px 0 4px; } .wk-item + .wk-item { border-top: 1px dashed var(--frame-dim); margin-top: 8px; }",
      ".wk-ih { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin: 0 0 4px; }",
      ".wk-ih b { display: block; font: 700 15px/1.35 var(--body); color: var(--gold); }",
      ".wk-ih span { display: block; font: 500 13px/1.4 var(--body); color: var(--muted); }",
      ".wk-tools { display: flex; gap: 6px; flex: none; }",
      ".wk-tools button { min-height: 44px; min-width: 44px; padding: 0 10px; background: none; border: 1px solid var(--frame-dim); color: var(--ice); font: 600 13px var(--body); cursor: pointer; }",
      ".wk-gone { font: 500 13px/1.45 var(--body); color: var(--muted); margin: 0 0 6px; }",
      ".wk-view { display: grid; grid-template-columns: 1fr 1fr; gap: 0; margin: 0 0 12px; border: 1.5px solid var(--gold); border-radius: 999px; overflow: hidden; }",
      ".wk-view button { min-height: 44px; background: none; border: 0; color: var(--gold); font: 700 14px var(--body); cursor: pointer; }",
      ".wk-view button.on { background: var(--gold); color: #03050b; }",
      ".wk-btn:focus-visible, .wk-chip:focus-visible, .wk-tools button:focus-visible, .wk-view button:focus-visible, .wk-skool:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      // Custom workouts (25 Dec 2026): purple, so they never look like Tom's plan (gold / blue).
      ".cw-card { margin: 8px 0 6px; padding: 0 10px 10px; border: 2px solid #c58bff; background: rgba(197,139,255,.06); scroll-margin-top: 70px; }",
      ".cw-banner { margin: 0 -10px 10px; padding: 9px 10px; background: #c58bff; color: #12051f; font: 800 13px/1.35 var(--body); letter-spacing: .03em; }",
      ".cw-ih b { display: block; font: 700 16px/1.35 var(--body); color: #e6ccff; } .cw-ih span { display: block; font: 500 13px/1.4 var(--body); color: var(--muted); }",
      ".cw-about { margin: 6px 0 8px; font: 400 14px/1.5 var(--body); color: var(--text); }",
      ".cw-note { margin: 0 0 10px; padding: 8px 10px; border-left: 3px solid #c58bff; font: 600 14px/1.45 var(--body); color: #e6ccff; }",
      ".cw-segs { display: grid; gap: 6px; margin: 0 0 10px; padding: 0; list-style: none; counter-reset: cw; }",
      ".cw-segs li { padding: 10px; border: 1px solid var(--frame-dim); background: rgba(3,5,11,.35); font: 500 15px/1.45 var(--body); color: var(--text); }",
      ".cw-segs li b { color: #e6ccff; } .cw-segs li small { display: block; color: var(--muted); font: 500 13px/1.4 var(--body); }",
      ".cw-step { display: grid; grid-template-columns: 44px 1fr 44px; gap: 6px; align-items: center; }",
      ".cw-step button { min-height: 44px; background: none; border: 1px solid var(--frame-dim); color: var(--text); font: 700 18px var(--body); cursor: pointer; }",
      ".cw-step output { text-align: center; font: 700 15px var(--body); color: var(--text); }",
      ".cw-pair { display: grid; grid-template-columns: 1fr 96px; gap: 6px; }",
      ".rd-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; } .rd-row + .rd-row { margin-top: 10px; } .rd-t { min-width: 0; }",
      ".rd-t b { display: block; color: var(--text); font: 700 16px/1.35 var(--body); overflow-wrap: anywhere; } .rd-t small { display: block; margin-top: 2px; color: var(--muted); font: 400 14px/1.4 var(--body); } .rd-t small[hidden] { display: none; }",
      ".rd-done { flex: none; min-height: 44px; min-width: 92px; padding: 0 16px; border: 1.5px solid var(--gold); background: rgba(255,202,87,.1); color: var(--gold); font: 700 15px var(--body); cursor: pointer; }",
      ".rd-row.is-done .rd-done { border-color: var(--frame-dim); background: none; color: var(--done); } .rd-row.is-done .rd-t b { color: var(--muted); }",
      ".rd-done:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      ".cw-today { display: block; width: 100%; min-height: 44px; margin: 0 0 12px; padding: 10px 12px; text-align: left; border: 1.5px dashed #c58bff; background: rgba(197,139,255,.08); color: #e6ccff; font: 500 14px/1.4 var(--body); cursor: pointer; }",
      ".cw-today b { font-weight: 800; } .cw-today small { color: var(--muted); font: 500 13px var(--body); }",
      ".cw-step button:focus-visible, .cw-today:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      // Living rank (25 Dec 2026): the banner, the celebration and the Progress window, gold like a rank.
      ".rk-ready { display: grid; grid-template-columns: auto auto auto 1fr; gap: 8px; align-items: center; width: 100%; min-height: 56px; margin: 0 0 12px; padding: 10px 12px; text-align: left; background: linear-gradient(90deg, rgba(255,202,87,.22), rgba(255,202,87,.06)); border: 2px solid var(--gold); color: var(--text); cursor: pointer; animation: rk-pulse 2s ease-in-out infinite; }",
      ".rk-ready b { display: block; font: 800 15px/1.3 var(--body); color: var(--gold); } .rk-ready small { display: block; font: 500 12px/1.4 var(--body); color: var(--muted); }",
      ".rk-hex { display: inline-grid; place-items: center; width: 34px; height: 38px; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: var(--frame-dim); color: var(--text); font: 900 18px var(--wide); }",
      ".rk-hex.new { background: var(--gold); color: #03050b; } .rk-arrow { color: var(--gold); font: 800 18px var(--body); }",
      "@keyframes rk-pulse { 0%, 100% { box-shadow: 0 0 0 rgba(255,202,87,0); } 50% { box-shadow: 0 0 18px rgba(255,202,87,.45); } }",
      ".rk-cele { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 20px; background: rgba(3,5,11,.82); animation: rk-fade .25s ease-out; }",
      ".rk-card { position: relative; width: min(360px, 100%); padding: 22px 18px 18px; border: 2px solid var(--gold); background: #0b1224; text-align: center; overflow: hidden; }",
      ".rk-kick { margin: 0; font: 900 14px var(--wide); letter-spacing: .3em; color: var(--gold); }",
      ".rk-big { display: flex; justify-content: center; align-items: center; gap: 14px; margin: 14px 0 8px; }",
      ".rk-big .rk-hex { width: 64px; height: 72px; font-size: 34px; } .rk-big .rk-hex.new { animation: rk-pop .7s cubic-bezier(.2,1.6,.4,1) .2s both; } .rk-big .rk-arrow { font-size: 28px; }",
      ".rk-line { margin: 0 0 8px; font: 800 18px var(--body); color: var(--text); }",
      ".rk-why { margin: 0 0 8px; padding: 0; list-style: none; font: 500 13px/1.5 var(--body); color: var(--muted); } .rk-why li::before { content: '▲ '; color: var(--done); }",
      ".rk-small { margin: 0 0 12px; font: 500 12px/1.4 var(--body); color: var(--muted); }",
      ".rk-sparks { position: absolute; left: 50%; top: 92px; width: 0; height: 0; pointer-events: none; }",
      ".rk-sparks i { position: absolute; width: 6px; height: 6px; border-radius: 50%; background: var(--gold); transform: rotate(var(--a)) translateY(0); opacity: 0; animation: rk-spark .9s ease-out var(--d) .35s both; }",
      ".rk-sparks i:nth-child(3n) { background: var(--done); } .rk-sparks i:nth-child(3n+1) { background: var(--ice); }",
      "@keyframes rk-spark { 0% { opacity: 1; transform: rotate(var(--a)) translateY(0); } 100% { opacity: 0; transform: rotate(var(--a)) translateY(-120px); } }",
      "@keyframes rk-pop { 0% { transform: scale(.2) rotate(-30deg); } 100% { transform: scale(1) rotate(0); } }",
      "@keyframes rk-fade { from { opacity: 0; } to { opacity: 1; } }",
      "@media (prefers-reduced-motion: reduce) { .rk-ready, .rk-big .rk-hex.new, .rk-sparks i, .rk-cele { animation: none !important; } .rk-sparks { display: none; } }",
      ".rk-now { margin: 0 0 4px; font: 500 15px/1.45 var(--body); color: var(--muted); } .rk-now b { color: var(--gold); font: 800 17px var(--body); }",
      ".rk-list { margin: 0; padding: 0; list-style: none; } .rk-list li { display: grid; gap: 2px; padding: 8px 0; border-top: 1px solid var(--frame-dim); }",
      ".rk-list b { font: 700 14px var(--body); color: var(--text); } .rk-list span { font: 500 13px/1.4 var(--body); color: var(--muted); } .rk-list small { font: 600 12px var(--mono); color: var(--ice); }",
      ".rk-list li.up span { color: var(--done); }",
      ".rk-ready:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      // Demo library (25 Dec 2026)
      ".dl-open { display: block; width: 100%; min-height: 48px; margin: 0 0 12px; padding: 10px 12px; text-align: left; background: rgba(77,186,255,.08); border: 1.5px solid var(--ice); color: var(--ice); font: 700 15px/1.4 var(--body); cursor: pointer; }",
      ".dl-open small { color: var(--muted); font: 500 13px var(--body); }",
      ".dl-search { margin: 0 0 10px; min-height: 44px; }",
      ".dl-group + .dl-group { margin-top: 6px; }",
      ".dl-row { display: grid; gap: 4px; padding: 10px 0; border-top: 1px solid var(--frame-dim); transition: background .3s; }",
      ".dl-row b { font: 700 16px/1.35 var(--body); color: var(--text); } .dl-row.dl-hi { background: rgba(77,186,255,.12); }",
      ".dl-tags { display: flex; flex-wrap: wrap; gap: 6px; }",
      ".dl-tag { padding: 2px 8px; border-radius: 999px; font: 700 11px/1.5 var(--mono); letter-spacing: .04em; }",
      ".dl-tag.tom { background: var(--gold); color: #03050b; } .dl-tag.other { border: 1px solid var(--frame-dim); color: var(--muted); font-weight: 600; letter-spacing: 0; font-family: var(--body); }",
      ".dl-btns .tc-btn { margin-top: 2px; }",
      ".dl-row .tc-player { grid-column: 1 / -1; }",
      ".dl-ladder { margin: 2px 0 0; font: 500 14px/1.45 var(--body); color: var(--text); }",
      ".dl-link { min-height: 44px; padding: 0 2px; background: none; border: 0; color: var(--ice); font: 600 14px var(--body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }",
      ".dl-open:focus-visible, .dl-link:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
      // From your Garmin (25 Dec 2026)
      ".cw-garmin { display: grid; gap: 6px; margin: 0 0 10px; padding: 10px; border: 1px dashed var(--ice); background: rgba(77,186,255,.06); }",
      ".cw-garmin p { margin: 0; font: 500 14px/1.45 var(--body); color: var(--text); } .cw-garmin small { display: block; color: var(--muted); font: 500 12px/1.4 var(--body); }",
      ".cw-garmin .wk-btn { justify-self: start; }",
      ".cw-glist { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }",
      ".cw-glist li { display: grid; grid-template-columns: 92px 1fr; gap: 8px; padding: 8px 0; border-top: 1px solid var(--frame-dim); font: 400 14px/1.4 var(--body); }",
      ".cw-glist b { display: block; font: 600 14px/1.4 var(--body); color: var(--text); } .cw-glist small { display: block; color: var(--muted); font: 500 12px/1.4 var(--body); }",
      ".cw-gd { font: 600 12px/1.6 var(--mono); color: var(--ice); }",
      ".cw-unit { grid-auto-columns: 44px; } .cw-unit button { min-height: 44px; }"
    ].join("\n");
    document.head.appendChild(st);
  }
  function pick() { var p = stored(PICK_KEY); return p && typeof p === "object" ? p : { t: "", open: {} }; }
  function history(ctx) {
    var own = reports(), base = ctx.history ? ctx.history() || [] : [];
    return own.length ? base.concat(own).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }) : base;
  }
  // Where to start (29 Dec 2026, Luke: "How will they know which level to select for push or pull?"): the free assessment
  // asks for push-ups in a row and strict pull-ups, and Coach Tom's own pass tests are in reps, so the result picks the
  // level: the first one whose test they haven't passed. [reps from, track, workout], best first. A suggestion only: a
  // test's other parts (a hang, dumbbells) aren't known. Gone once they've saved a workout of that kind.
  var STARTS = {
    push: { part: "Push-ups", one: "push-up", more: "push-ups", words: " in a row", at: [[40, "push-yb", "l40"], [35, "push-yb", "l35"], [30, "push-yb", "l30"], [25, "push-yb", "l25"], [18, "push-wb", "l20"], [16, "push-wb", "l15"], [12, "push-wb", "l10"], [5, "push-wb", "l5"], [0, "push-wb", "l1"]] },
    pull: { part: "Pull-ups", one: "strict pull-up", more: "strict pull-ups", words: "", at: [[15, "pull-yb", "l40"], [12, "pull-yb", "l35"], [10, "pull-yb", "l30"], [8, "pull-yb", "l25"], [5, "pull-wb", "l20"], [3, "pull-wb", "l15"], [1, "pull-wb", "l10"], [0, "pull-wb", "l1"]] }
  };
  function startFor(trackId, result, tracks) {
    var kind = String(trackId || "").split("-")[0], S = Object.prototype.hasOwnProperty.call(STARTS, kind) ? STARTS[kind] : null, n = null;
    if (!S || !result || !Array.isArray(result.stats)) return null;
    result.stats.forEach(function (st) { ((st && Array.isArray(st.parts)) ? st.parts : []).forEach(function (p) {
      var m = p && p.name === S.part && /^(\d{1,3}) (?:in a row|strict)\b/.exec(String(p.measured || "")); if (m) n = +m[1]; }); });
    if (n === null || reportList().some(function (r) { return r && String(r.track).split("-")[0] === kind; })) return null;
    var hit = S.at.filter(function (x) { return n >= x[0]; })[0], t = (tracks || []).filter(function (x) { return x.id === hit[1]; })[0];
    var w = t && t.workouts.filter(function (x) { return x.id === hit[2]; })[0];
    return w ? { track: t, workout: w, did: n + " " + (n === 1 ? S.one : S.more) + S.words } : null;
  }
  // ctx: {history() → the page's messages, assessed() → the assessment result, render(), hasPlan}
  function section(h, ctx) {
    if (!free() || !P.tracks || !window.HMFPlan || !HMFPlan(h).workout) return null;
    css();
    var co = window.HMF_COACH || { title: "Coach Tom", name: "Tom", poss: function (n) { return n + "'s"; } };
    var data = P.tracks, pk = pick(), track = data.tracks.filter(function (t) { return t.id === pk.t; })[0];
    var kids = [h("h2", { text: "WORKOUT TRACKS" }), P.pub ? null : h("span", { class: "tk-flag", text: "PREVIEW · ONLY YOUR DEVICES SEE THIS" })];  // XI-FREE: no preview flag once public
    var res = ctx.assessed ? ctx.assessed() : null, startAt = function (t) { var x = startFor(t.id, res, data.tracks); return x && x.track === t ? x : null; };
    if (!track) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: (ctx.hasPlan ? "Extra training from " : "Train with ") + co.poss(co.title) + " course tracks: pick one, log each set and save a report. Your progress charts grow with every workout." }),
        h("div", { class: "tk-list" }, data.tracks.map(function (t) {
          return h("button", { type: "button", class: "tk-pick", onclick: function () { var p = pick(); p.t = t.id; store(PICK_KEY, p); if (window.HMFSync) HMFSync.touch(1000); ctx.render(); } },
            [h("b", { text: t.name }), startAt(t) ? h("span", { class: "tk-start", text: "Start here: " + startAt(t).workout.name + " · you did " + startAt(t).did }) : null, h("span", { text: t.about || "" }), h("small", { text: t.workouts.length + (t.workouts.length === 1 ? " workout" : " workouts") + (t.placeholder ? " · some numbers are placeholders" : t.suggested ? " · some numbers are suggested starting points" : "") })]);
        })));
      return h("div", { class: "win tk-win" }, kids);
    }
    var st0 = startFor(track.id, res, data.tracks), here = st0 && st0.track === track ? st0.workout.id : "";
    var openId = (pk.open || {})[track.id] || here || track.workouts[0].id, ver = String(data.version || "1");
    kids.push(h("div", { class: "tk-head" }, [h("h3", { text: track.name.toUpperCase() }),
      h("button", { type: "button", class: "tk-change", text: "Change track", onclick: function () { var p = pick(); p.t = ""; store(PICK_KEY, p); ctx.render(); } })]));
    if (track.about) kids.push(h("p", { class: "tk-about", text: track.about }));
    if (track.placeholder) kids.push(h("p", { class: "tk-ph", text: "Numbers that say \"placeholder\" are our best guess until " + co.title + " confirms them." }));
    // Review 6 (content): the public tracks say "suggested starting point: adjust to your level" (publish.py), never a
    // note meant for Tom; the flag is "suggested" there.
    else if (track.suggested) kids.push(h("p", { class: "tk-ph", text: "Numbers marked \"suggested starting point\" are a place to start: adjust them to your level." }));
    if (st0) kids.push(h("div", { class: "tk-from" }, [
      h("p", {}, [h("b", { text: "Start here: " + (here ? "" : st0.track.name + ", ") + st0.workout.name + ". " }), "You did " + st0.did + " in your assessment. " +
        (/^l1$/.test(st0.workout.id) ? "Move up when you pass its test." : "If it's too hard, drop one level. Move up when you pass its test.")]),
      here ? null : h("button", { type: "button", class: "tk-change", text: "Open " + st0.track.name, onclick: function () { var p = pick(); p.t = st0.track.id; store(PICK_KEY, p); if (window.HMFSync) HMFSync.touch(1000); ctx.render(); } })]));
    track.workouts.forEach(function (w) {
      var prefix = tkPre() + ver + ":" + track.id + ":" + w.id + ":", plan = HMFPlan(h, {
        send: function (text) { return Promise.resolve(save(text, track.id, w.id)); },
        sent: function () { setTimeout(ctx.render, 0); },
        history: function () { return history(ctx); },
        assessed: ctx.assessed,
        track: (track.short || track.name) + " " + w.name });
      var key = plan.weekKey(prefix), st = plan.state(key);
      var box = h("details", { class: "tp-day" + (st === "done" ? " is-done" : ""), ontoggle: function () {
        if (!box.open) return; var p = pick(); p.open = p.open || {}; p.open[track.id] = w.id; store(PICK_KEY, p); } },
        [h("summary", {}, [w.name, st === "done" ? h("span", { class: "tp-state done", text: "✓ DONE" }) : st === "going" ? h("span", { class: "tp-state going", text: "IN PROGRESS" }) : w.id === here ? h("span", { class: "tp-state going", text: "START HERE" }) : null,
          w.focus ? h("span", { class: "tp-focus", text: w.focus }) : null]),
          w.focus ? h("p", { class: "tp-sub", text: w.focus + (w.about ? " · " + w.about : "") }) : w.about ? h("p", { class: "tp-sub", text: w.about }) : null,
          addRow(h, track, w, ctx)]
          .concat(plan.workout(w.lines, key), w.next ? [h("p", { class: "tk-next", text: w.next })] : []));
      if (w.id === openId) box.open = true;
      kids.push(box);
    });
    if (data.source) kids.push(h("p", { class: "note", style: "margin:10px 0 0", text: data.source }));
    return h("div", { class: "win tk-win" }, kids);
  }
  // --- My week (25 Dec 2026) -------------------------------------------------------------------------------------------
  // hmf-my-week: {v: 1, days: {"1": [{t: track id, w: workout id}], …}} with JavaScript's weekday numbers (0 = Sunday).
  var DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], ORDER = [1, 2, 3, 4, 5, 6, 0];
  var SKOOL = "https://www.skool.com/bodyimprovementclub/classroom", SKOOL_OK = /^https:\/\/www\.skool\.com\/bodyimprovementclub\/classroom(?:\/[a-z0-9]+)?(?:\?md=[a-f0-9]+)?$/;
  var pickerOpen = "", moveOpen = "";
  function week() {
    var w = stored(WEEK_KEY);
    if (!w || typeof w !== "object" || !w.days || typeof w.days !== "object") w = { v: 1, days: {} };
    Object.keys(w.days).forEach(function (d) { if (!Array.isArray(w.days[d]) || !/^[0-6]$/.test(d)) delete w.days[d]; });
    return w;
  }
  function saveWeek(w) { Object.keys(w.days).forEach(function (d) { if (!w.days[d].length) delete w.days[d]; }); store(WEEK_KEY, w); if (window.HMFSync) HMFSync.touch(1000); }
  function has(list, t, id) { return (list || []).some(function (x) { return x && x.t === t && x.w === id; }); }
  function daysOf(t, id) { var w = week(); return ORDER.filter(function (d) { return has(w.days[d], t, id); }); }
  function toggleDay(t, id, d) {
    var w = week(), list = w.days[d] = w.days[d] || [];
    if (has(list, t, id)) w.days[d] = list.filter(function (x) { return !(x.t === t && x.w === id); }); else list.push({ t: t, w: id });
    saveWeek(w);
  }
  function moveItem(from, idx, to) {
    var w = week(), list = w.days[from] || [], it = list[idx];
    if (!it || from === to) return;
    list.splice(idx, 1);
    if (!has(w.days[to], it.t, it.w)) (w.days[to] = w.days[to] || []).push(it);
    saveWeek(w);
  }
  function removeItem(d, idx) { var w = week(); if (w.days[d]) { w.days[d].splice(idx, 1); saveWeek(w); } }
  function find(t, id) {
    var track = ((P.tracks && P.tracks.tracks) || []).filter(function (x) { return x.id === t; })[0];
    var wk = track && track.workouts.filter(function (x) { return x.id === id; })[0];
    return wk ? { track: track, w: wk } : null;
  }
  function label(track, w) { return (track.short || track.name) + " · " + w.name; }
  // A redraw grows or shrinks My week above the tracks; keep the control that was tapped where the finger left it.
  function steady(id, change, render) {
    var el = document.getElementById(id), top = el ? el.getBoundingClientRect().top : null;
    change(); render();
    var now = document.getElementById(id);
    if (now && top != null) { window.scrollBy(0, now.getBoundingClientRect().top - top); try { now.focus({ preventScroll: true }); } catch (e) {} }
  }
  // "Full lessons in Body Improvement Club ↗": the lesson in Tom's free Skool community, else the course, else the classroom.
  function lessonLink(h, track, w) {
    var url = [w && w.lesson, track && track.course_url].filter(function (u) { return SKOOL_OK.test(String(u || "")); })[0] || SKOOL;
    var co = (window.HMF_COACH && HMF_COACH.title) || "Coach Tom";
    return h("a", { class: "wk-skool", href: url, target: "_blank", rel: "noopener", text: "Full lessons in Body Improvement Club ↗",
      "aria-label": "Full lessons in Body Improvement Club, " + co + "'s free community (opens outside the app)" });
  }
  // On a track workout: "+ Add to my week", then Mon–Sun chips (each toggles that day at once).
  function addRow(h, track, w, ctx) {
    var keepOpen = function () { var p = pick(); p.open = p.open || {}; p.open[track.id] = w.id; store(PICK_KEY, p); };  // this workout stays unfolded after the redraw
    var me = track.id + ":" + w.id, on = daysOf(track.id, w.id), open = pickerOpen === me, id = "wk-add-" + track.id + "-" + w.id;
    var names = on.map(function (d) { return DAYN[d].slice(0, 3); }).join(", ");
    var btn = h("button", { type: "button", id: id, class: "wk-btn" + (on.length ? " on" : ""), "aria-expanded": open ? "true" : "false",
      text: on.length ? "✓ On my week: " + names : "+ Add to my week", onclick: function () {
        steady(id, function () { keepOpen(); pickerOpen = open ? "" : me; }, ctx.render); } });
    var kids = [h("div", { class: "wk-row" }, [btn, lessonLink(h, track, w)])];
    if (open) kids.push(h("p", { class: "wk-hint", text: "Pick the days for " + label(track, w) + ". Tap a day again to take it off." }),
      h("div", { class: "wk-chips", role: "group", "aria-label": "Days for " + label(track, w) }, ORDER.map(function (d) {
        var sel = on.indexOf(d) >= 0, cid = id + "-" + d;
        return h("button", { type: "button", id: cid, class: "wk-chip" + (sel ? " on" : ""), "aria-pressed": sel ? "true" : "false", "aria-label": DAYN[d],
          text: DAYN[d].slice(0, 3), onclick: function () { steady(cid, function () { keepOpen(); toggleDay(track.id, w.id, d); }, ctx.render); } });
      })));
    return h("div", { class: "wk-add" }, kids);
  }
  function view() { var v = ""; try { v = localStorage.getItem(VIEW_KEY) || ""; } catch (e) {} return /^"?mine"?$/.test(v) ? "mine" : "tom"; }
  // For someone who also has Tom's plan: his plan stays the default; My week only when they pick it.
  function viewToggle(h, render) {
    if (!free() || !P.tracks) return null;
    css();
    var co = window.HMF_COACH || { title: "Coach Tom", poss: function (n) { return n + "'s"; } }, v = view();
    var b = function (val, text) { return h("button", { type: "button", class: v === val ? "on" : null, "aria-pressed": v === val ? "true" : "false", text: text,
      onclick: function () { if (view() === val) return; store(VIEW_KEY, val); render(); window.scrollTo(0, 0); } }); };
    return h("div", { class: "wk-view", role: "group", "aria-label": "Which week to show" }, [b("tom", co.poss(co.title) + " plan"), b("mine", "My week")]);  // XI-FREE: client text says Coach Tom
  }
  // The person's own week: one card per day, like a plan from Tom (TODAY, ✓ DONE, IN PROGRESS, SAVE WORKOUT).
  function weekBox(h, ctx) {
    if (!free() || !P.tracks || !window.HMFPlan || !HMFPlan(h).workout) return null;
    css();
    var co = window.HMF_COACH || { title: "Coach Tom" }, w = week(), today = new Date().getDay(), ver = String(P.tracks.version || "1");
    var kids = [h("h2", { text: "MY WEEK" }), P.pub ? null : h("span", { class: "tk-flag", text: "PREVIEW · ONLY YOUR DEVICES SEE THIS" })];  // XI-FREE
    var anyTrack = ORDER.some(function (d) { return (w.days[d] || []).length; });
    var days = ORDER.filter(function (d) { return (w.days[d] || []).length || customOn(d).length; });
    if (!anyTrack) {
      kids.push(h("p", { class: "wk-empty" }, ["Pick workouts from the tracks below and add them to your week.",
        h("small", { text: "Mix levels as you like: an easier day, a harder one. Each workout says which days it's on." })]));
      if (!days.length) return h("div", { class: "win wk-win" }, kids);
    } else kids.push(h("p", { class: "note", style: "margin:0 0 6px", text: "Built from " + ((co.poss && co.poss(co.title)) || "Coach Tom's") + " tracks. " + (syncOn() ? "Your week and track workouts are saved to your page, so they're on every device you open it on; they aren't sent to " : "Saved workouts stay on this phone; they aren't sent to ") + co.title + "." +
      syncNote() }));
    days.forEach(function (d) {
      var states = [], focus = [], body = [], cdone = false, jumpHere = false;
      // Custom workouts first (25 Dec 2026). They don't feed the day's IN PROGRESS / SAVE WORKOUT badge: optional, no nag.
      customOn(d).forEach(function (cw) {
        body.push(customCard(h, ctx, cw, d)); focus.push("Custom: " + cw.name);
        if (HMFPlan(h).state(customKey(h, cw)) === "done") cdone = true;
        if (jump === cw.id) jumpHere = true;
      });
      (w.days[d] || []).forEach(function (it, idx) {
        var f = find(it.t, it.w), mid = "wk-mv-" + d + "-" + idx, me = d + ":" + it.t + ":" + it.w;
        if (!f) {  // a workout the tracks no longer have
          body.push(h("div", { class: "wk-item" }, [h("p", { class: "wk-gone", text: "A workout here isn't in the tracks any more." }),
            h("div", { class: "wk-tools" }, [h("button", { type: "button", text: "Remove", onclick: function () { removeItem(d, idx); ctx.render(); } })])]));
          return;
        }
        var plan = HMFPlan(h, {
          send: function (text) { return Promise.resolve(save(text, f.track.id, f.w.id)); },
          sent: function () { setTimeout(ctx.render, 0); },
          history: function () { return history(ctx); },
          assessed: ctx.assessed,
          track: (f.track.short || f.track.name) + " " + f.w.name });
        var key = plan.weekKey(wkPre() + ver + ":" + d + ":" + f.track.id + ":" + f.w.id + ":");
        states.push(plan.state(key)); focus.push(label(f.track, f.w));
        var moving = moveOpen === me;
        var tools = h("div", { class: "wk-tools" }, [
          h("button", { type: "button", id: mid, "aria-expanded": moving ? "true" : "false", "aria-label": "Move " + label(f.track, f.w) + " to another day", text: "Move",
            onclick: function () { steady(mid, function () { moveOpen = moving ? "" : me; }, ctx.render); } }),
          h("button", { type: "button", "aria-label": "Remove " + label(f.track, f.w) + " from " + DAYN[d], text: "Remove", onclick: function () { removeItem(d, idx); ctx.render(); } })]);
        var item = [h("div", { class: "wk-ih" }, [h("div", {}, [h("b", { text: label(f.track, f.w) }), f.w.focus ? h("span", { text: f.w.focus }) : null]), tools])];
        if (moving) item.push(h("p", { class: "wk-hint", text: "Move it to:" }), h("div", { class: "wk-chips", role: "group", "aria-label": "Move to which day" }, ORDER.map(function (to) {
          return h("button", { type: "button", class: "wk-chip" + (to === d ? " on" : ""), disabled: to === d ? "" : null, "aria-label": to === d ? DAYN[to] + " (now)" : "Move to " + DAYN[to],
            text: DAYN[to].slice(0, 3), onclick: function () { moveOpen = ""; moveItem(d, idx, to); ctx.render(); } }); })));
        item.push(lessonLink(h, f.track, f.w));
        body.push(h("div", { class: "wk-item" }, item.concat(plan.workout(f.w.lines, key, DAYN[d]), f.w.next ? [h("p", { class: "tk-next", text: f.w.next })] : [])));
      });
      var st = !states.length ? (cdone ? "done" : "") : states.every(function (x) { return x === "done"; }) ? "done" : states.some(function (x) { return x === "done" || x === "going"; }) ? "going" : "";
      if (st === "going" && (d + 6) % 7 < (today + 6) % 7) st = "unsent";  // a past day this week with sets ticked but not saved
      var box = h("details", { class: "tp-day" + (st === "done" ? " is-done" : "") }, [h("summary", {}, [DAYN[d], d === today ? h("small", { text: "TODAY" }) : null,
        st === "done" ? h("span", { class: "tp-state done", text: "✓ DONE" }) : st === "going" ? h("span", { class: "tp-state going", text: "IN PROGRESS" })
          : st === "unsent" ? h("span", { class: "tp-state going", text: "SAVE WORKOUT" }) : null,
        focus.length ? h("span", { class: "tp-focus", text: focus.join(" + ") }) : null])].concat(body));
      if (d === today || moveOpen.indexOf(d + ":") === 0 || jumpHere) box.open = true;
      kids.push(box);
    });
    if (anyTrack) kids.push(h("p", { class: "note", style: "margin:10px 0 0", text: "Add more from the tracks below, or move a workout to another day." }));
    return h("div", { class: "win wk-win" }, kids);
  }

  // --- Custom workouts (25 Dec 2026) ----------------------------------------------------------------------------------
  var jump = "";  // a custom workout to scroll to after "Your own workout today" switched to My week
  function customOn(d) { return ((P.custom && P.custom.workouts) || []).filter(function (cw) { return cw.day === d; }); }
  function customKey(h, cw) { return HMFPlan(h).weekKey("hmf-cw:" + cw.id + ":"); }  // its own keys, fresh each Monday
  // The label always comes first; an older or edited label line is replaced, never doubled.
  function labelled(text, cw) {
    var l = String(text || "").split("\n"), line = lineFor(cw);
    if (l[0] !== line) { if (/^\u26A0\uFE0F?\s*CUSTOM WORKOUT\b/.test(l[0])) l.shift(); l.unshift(line); }
    return l.join("\n");
  }
  function customList() { var l = stored(CUSTOM_REPORTS_KEY); return Array.isArray(l) ? l : []; }
  // Kept on this phone only (sends nothing). Today's earlier copy of the same workout is replaced.
  function saveCustom(text, cw, sent) {
    var l = customList(), at = new Date().toISOString(), was = false, gone = [];
    l = l.filter(function (r) { var same = r.w === cw.id && String(r.at).slice(0, 10) === at.slice(0, 10); if (same) gone.push(r.id); if (same && r.sent) was = true; return !same; });
    l.push({ id: "cw-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: at, w: cw.id, name: cw.name, text: labelled(text, cw), sent: !!sent || was });
    store(CUSTOM_REPORTS_KEY, l.slice(-200));
    if (window.HMFSync) HMFSync.saved(gone);
    if (window.HMFLiving && HMFLiving.reportSent) HMFLiving.reportSent();  // the living rank asks about its new bests now
    return { ok: true };
  }
  // R4-X3 (27 Dec 2026): an update passes on the id of the report it replaces (plancards.js replacesId), as the plan's
  // and the packs' sends do; the page posts it as "replaces".
  function sendCustom(text, cw, ctx, replaces) {
    var t = labelled(text, cw);
    return ctx.coach(t, replaces || "").then(function (reply) { if (reply && reply.ok) saveCustom(t, cw, true); return reply; });
  }
  function customReports() {
    if (!ownOn()) return [];
    return customList().map(function (r) {
      return { id: r.id, from: "client", text: String(r.text).split("\n").slice(1).join("\n"), at: r.at, custom: true, away: !!r.away }; });
  }
  function customHistory(ctx) {
    return history(ctx).concat(customReports()).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
  }
  function customOpts(ctx, cw) {
    return { label: lineFor(cw), name: cw.name, primary: CUSTOM_SEND_DEFAULT,
      save: function (t) { return saveCustom(t, cw, false); },
      coach: ctx.coach ? function (t, replaces) { return sendCustom(t, cw, ctx, replaces); } : null,
      queued: ctx.queued, sent: function (reply) { if (ctx.coachSent) ctx.coachSent(reply); else setTimeout(ctx.render, 0); },
      saved: function () { setTimeout(ctx.render, 0); } };
  }
  function dayMonth(iso) { var p = String(iso || "").split("-"); return p.length === 3 ? new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""; }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function customCard(h, ctx, cw, d) {
    var key = customKey(h, cw);
    var kids = [h("p", { class: "cw-banner", role: "note", text: bannerFor(cw) }),
      h("div", { class: "cw-ih" }, [h("b", { text: cw.name }), h("span", { text: [cw.minutes ? "About " + cw.minutes + " min" : "", cw.activity || "", "your own workout"].filter(Boolean).join(" · ") })])];
    if (cw.about) kids.push(h("p", { class: "cw-about", text: cw.about }));
    if (cw.note) kids.push(h("p", { class: "cw-note", text: cw.note }));
    if (cw.kind === "sets") {
      var plan = HMFPlan(h, { send: function (t) { return Promise.resolve(saveCustom(t, cw, false)); }, custom: customOpts(ctx, cw),
        history: function () { return customHistory(ctx); }, assessed: ctx.assessed, sentId: ctx.sentId });  // R5-3: updates replace a queued report
      kids = kids.concat(plan.workout(cw.lines, key, DAYN[d]));
    } else kids = kids.concat(cardio(h, ctx, cw, key, d));
    return h("div", { class: "cw-card", id: "cw-" + cw.id, "data-custom": "1" }, kids);
  }
  // Cardio (Sunday's intervals): the plan as phases, then rounds, minutes, distance, heart rate, feel and a note instead of
  // sets × reps. cw.segments ([{kind "steady", label, min} | {kind "intervals", rounds, rounds_goal, work_min, work,
  // rest_min, rest}]) drive the interval timer (25 Dec 2026, Luke): plancards.js's rest-timer bar with a big countdown,
  // beeps and buzzes at each switch, the round, Pause / Next / End. When it ends it fills fb.rounds and fb.mins below.
  function phasesOf(cw, rounds) {
    var out = [];
    cw.segments.forEach(function (sg) {
      if (sg.kind === "intervals") for (var r = 1; r <= rounds; r++) {
        out.push({ label: String(sg.work || "hard").toUpperCase(), secs: Math.round(sg.work_min * 60), kind: "work", round: r, of: rounds });
        out.push({ label: String(sg.rest || "easy").toUpperCase(), secs: Math.round(sg.rest_min * 60), kind: "rest", round: r, of: rounds });
      } else if (sg.min > 0) out.push({ label: String(sg.label || "Easy").toUpperCase(), secs: Math.round(sg.min * 60), kind: "easy" });
    });
    return out;
  }
  function timerBox(h, ctx, cw, fb, key, goal) {
    // The log may have been redrawn (and typed in) while the timer ran: always read and write the latest copy.
    function edit(fn) { var f; try { f = JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}; } catch (e) { f = {}; } fn(f); if (isWiped()) return; try { localStorage.setItem(key + "fb", JSON.stringify(f)); } catch (e) {} if (window.HMFSync) HMFSync.touch(8000); }  // review 8: not for a deleted link
    if (!window.HMFPlan || !HMFPlan.intervals || !goal) return null;
    var rk = "hmf-cw-rounds:" + cw.id, n = +stored(rk) || goal, out = h("output", { "aria-live": "polite" });
    function show() { out.textContent = n + (n === 1 ? " round" : " rounds"); go.textContent = "▶ Start the timer · " + Math.round(phasesOf(cw, n).reduce(function (t, p) { return t + p.secs; }, 0) / 60) + " min"; }
    function step(d) { n = Math.max(1, Math.min(10, n + d)); store(rk, n); show(); }
    var said = h("p", { class: "wk-hint", role: "status", text: fb.timer || "" }); said.hidden = !fb.timer;
    var go = h("button", { type: "button", class: "cw-btn main cw-go", onclick: function () {
      edit(function (f) { f.timer = ""; }); said.hidden = true;
      HMFPlan.intervals(phasesOf(cw, n), { end: function (r) {
        if (r.secs < 30 && !r.rounds) return;  // started by mistake: nothing to fill in
        var mins = String(Math.max(1, Math.round(r.secs / 60)));
        edit(function (f) { f.rounds = r.rounds; f.mins = mins;
          f.timer = (r.finished ? "Timer done: " : "Timer stopped: ") + r.rounds + " of " + n + " rounds, " + mins + " min. Filled in below; change anything you like."; });
        setTimeout(ctx.render, 0);
      } });
    } });
    show();
    return h("div", { class: "fb-box cw-timer" }, [h("p", { class: "fb-h" }, ["INTERVAL TIMER ", h("small", { text: "· optional" })]),
      h("div", { class: "fb-row" }, ["Rounds today", h("div", { class: "cw-step" }, [
        h("button", { type: "button", "aria-label": "One round less", text: "−", onclick: function () { step(-1); } }), out,
        h("button", { type: "button", "aria-label": "One round more", text: "+", onclick: function () { step(1); } })])]),
      go, h("p", { class: "wk-hint", style: "margin-top:6px", text: "Beeps and buzzes at each switch. Pause, skip a part or end it on the bar at the bottom. When it ends, it fills in your rounds and minutes." }), said]);
  }
  function segText(sg) {
    if (sg.kind === "intervals") return { b: sg.work_min + " min " + (sg.work || "hard") + " / " + sg.rest_min + " min " + (sg.rest || "easy") + " × " + sg.rounds + " rounds",
      small: sg.rounds_goal && sg.rounds_goal > sg.rounds ? "Build to " + sg.rounds_goal + " rounds over time" : "" };
    return { b: (sg.label || "Easy") + " · " + sg.min + " min", small: "" };
  }
  function roundsOf(cw) { var s = cw.segments.filter(function (x) { return x.kind === "intervals"; })[0]; return s ? s : null; }
  function cardio(h, ctx, cw, key, d) {
    var fb; try { fb = JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}; } catch (e) { fb = {}; }
    function keep() { if (isWiped()) return; try { localStorage.setItem(key + "fb", JSON.stringify(fb)); } catch (e) {} if (window.HMFSync) HMFSync.touch(8000); }  // review 8
    var iv = roundsOf(cw), goal = iv ? iv.rounds : 0;
    var segs = h("ol", { class: "cw-segs", "data-segments": JSON.stringify(cw.segments) }, cw.segments.map(function (sg) {
      var t = segText(sg); return h("li", {}, [h("b", { text: t.b }), t.small ? h("small", { text: t.small }) : null]); }));
    var out = h("output", { "aria-live": "polite" });
    function showRounds() { out.textContent = fb.rounds == null || fb.rounds === "" ? "– of " + goal + " rounds" : fb.rounds + " of " + goal + " rounds"; }
    function step(n) { var v = (+fb.rounds || 0) + n; fb.rounds = Math.max(0, Math.min(20, v)); keep(); showRounds(); }
    showRounds();
    function num(k, place, label, max) {
      var el = h("input", { class: "fb-in", type: "number", inputmode: k === "dist" ? "decimal" : "numeric", min: "0", max: String(max), step: k === "dist" ? "0.01" : "1",
        placeholder: place, "aria-label": label, oninput: function (e) { fb[k] = e.target.value; keep(); } });
      el.value = fb[k] || ""; return el;
    }
    function seg(k, choices, label) {
      var btns = choices.map(function (c) { return h("button", { type: "button", class: fb[k] === c ? "on" : null, "aria-pressed": fb[k] === c ? "true" : "false", text: c, onclick: function () {
        fb[k] = fb[k] === c && k !== "unit" ? "" : c; keep();
        btns.forEach(function (b) { var on = b.textContent === fb[k]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); } }); });
      return h("div", { class: "fb-seg", role: "group", "aria-label": label }, btns);
    }
    if (!fb.unit) fb.unit = (stored("hmf-cw-unit") === "mi") ? "mi" : "km";
    var note = h("textarea", { class: "fb-in", rows: "2", maxlength: "300", placeholder: "Anything to remember? How the legs felt, the weather", "aria-label": "Note",
      oninput: function (e) { fb.note = e.target.value; keep(); } });
    note.value = fb.note || "";
    var msg = h("div", { class: "fb-msg", hidden: true }), sendBtn, saveBtn;
    var at = function (iso) { var d = new Date(iso); return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    var co = (window.HMF_COACH && HMF_COACH.title) || "Coach Tom";
    function waiting() {
      if (!fb.queued || !ctx.queued) return false;
      var q = ctx.queued(fb.queued); if (q === "waiting") return true;
      if (q) fb.sent_at = q; delete fb.queued; keep(); return false;
    }
    function line() {
      var said = [];
      if (waiting()) said.push("Waiting to send to " + co + " — it goes when you're back online.");
      else if (fb.sent_at) said.push("Sent to " + co + " · " + at(fb.sent_at) + ", marked as your own workout.");
      if (fb.saved_at && !fb.sent_at && !fb.queued) said.push("Saved for you · " + at(fb.saved_at) + ". It's on the Progress tab; nothing was sent.");
      msg.className = "fb-msg ok"; msg.hidden = !said.length; msg.textContent = said.join(" ");
      saveBtn.textContent = fb.saved_at ? "Save the changes for me" : "Save for me";
      if (sendBtn) sendBtn.textContent = fb.sent_at || fb.queued ? "Send an update to " + co : "Send to " + co;
    }
    function clean(v, n) { return String(v || "").replace(/\s*\n\s*/g, " ").replace(/\|/g, "/").replace(/^["“”\s]+|["“”\s]+$/g, "").slice(0, n); }
    function text() {
      var mins = parseInt(fb.mins, 10), dist = parseFloat(String(fb.dist || "").replace(",", ".")), hr = parseInt(fb.hr, 10), r = fb.rounds;
      if (!(mins > 0) && !(r > 0)) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = "Add the rounds you did or the total minutes first."; return ""; }
      var d = new Date(), head = "✅ TRAINING LOG · " + d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) + " · Custom: " + cw.name.replace(/·/g, "-");
      var main = [cw.name.replace(/·/g, "-")].concat(mins > 0 && mins <= 600 ? [mins + " min"] : [], fb.felt ? [fb.felt] : []).join(" · ");
      var extra = [r != null && r !== "" ? "Rounds: " + r + " of " + goal + (iv ? " (" + iv.work_min + " min " + (iv.work || "hard") + " / " + iv.rest_min + " min " + (iv.rest || "easy") + ")" : "") : "",
        dist > 0 && dist < 1000 ? "Distance: " + (Math.round(dist * 100) / 100) + " " + fb.unit : "", hr > 30 && hr < 250 ? "Avg HR: " + hr + " bpm" : ""].filter(Boolean).join(" · ");
      var t = [lineFor(cw), head, main].concat(extra ? [extra] : [], clean(fb.note, 300) ? ["\"" + clean(fb.note, 300) + "\""] : []);
      return t.join("\n");
    }
    function fail(btn, e) { btn.disabled = false; line(); msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = (e && e.message) || "That didn't go through. Try again."; }
    saveBtn = h("button", { type: "button", class: "cw-btn" + (CUSTOM_SEND_DEFAULT === "save" || !ctx.coach ? " main" : ""), onclick: function () {
      var t = text(); if (!t) return;
      saveCustom(t, cw, false); fb.saved_at = new Date().toISOString(); keep(); line(); setTimeout(ctx.render, 0);
    } });
    sendBtn = ctx.coach ? h("button", { type: "button", class: "cw-btn" + (CUSTOM_SEND_DEFAULT === "save" ? "" : " main"), onclick: function () {
      var t = text(); if (!t) return;
      sendBtn.disabled = true; sendBtn.textContent = "Sending…";
      sendCustom(t, cw, ctx).then(function (reply) {
        if (!reply || !reply.ok) throw new Error((reply && reply.error) || "");
        if (reply.queued) fb.queued = reply.cid; else { fb.sent_at = new Date().toISOString(); delete fb.queued; }
        keep(); sendBtn.disabled = false; line();
        if (ctx.coachSent) ctx.coachSent(reply); else setTimeout(ctx.render, 0);
      }).catch(function (e) { fail(sendBtn, e); });
    } }) : null;
    line();
    var unitSeg = seg("unit", ["km", "mi"], "Distance unit");
    unitSeg.addEventListener("click", function () { store("hmf-cw-unit", fb.unit); });
    var btns = CUSTOM_SEND_DEFAULT === "save" ? [saveBtn, sendBtn] : [sendBtn, saveBtn];
    return [segs, timerBox(h, ctx, cw, fb, key, goal), h("div", { class: "fb-box cw-log" }, [garminOffer(h, ctx, cw, key, d),h("p", { class: "fb-h" }, ["LOG YOUR RUN ", h("small", { text: "· all optional" })]),
      h("div", { class: "fb-row" }, ["Rounds done", h("div", { class: "cw-step" }, [
        h("button", { type: "button", "aria-label": "One round less done", text: "−", onclick: function () { step(-1); } }), out,
        h("button", { type: "button", "aria-label": "One round more done", text: "+", onclick: function () { step(1); } })])]),
      h("div", { class: "fb-row" }, ["Total minutes", num("mins", "e.g. " + (cw.minutes || 35), "Total minutes", 600)]),
      h("div", { class: "fb-row" }, ["Distance", h("div", { class: "cw-pair" }, [num("dist", "optional", "Distance (optional)", 999), unitSeg])]),
      h("div", { class: "fb-row" }, ["Avg heart rate", num("hr", "optional, bpm", "Average heart rate (optional)", 250)]),
      h("div", { class: "fb-row" }, ["How it felt", seg("felt", ["Easy", "Normal", "Hard"], "How it felt")]),
      note,
      h("p", { class: "note", style: "margin:8px 0" }, ["Your own workout: it never counts toward " + co + "'s plan. Skip it any week and nothing nags you."]),
      h("div", { class: "cw-btns" }, btns.filter(Boolean)), msg])];
  }
  // --- From your Garmin (25 Dec 2026) ----------------------------------------------------------------------------------
  function gUnit() { return stored("hmf-cw-unit") === "mi" ? "mi" : "km"; }
  function gDist(m, u) { return m ? (Math.round(m / (u === "mi" ? 1609.344 : 1000) * 100) / 100) : null; }
  function gLine(a, u) {
    var dd = gDist(a.distance_m, u);
    var t = a.minutes >= 60 ? Math.floor(a.minutes / 60) + " h" + (a.minutes % 60 ? " " + (a.minutes % 60) + " min" : "") : a.minutes + " min";
    return [a.type].concat(a.minutes ? [t] : [], dd ? [(Math.round(dd * 10) / 10) + " " + u] : [], a.avg_hr ? ["avg HR " + a.avg_hr] : []).join(" · ");
  }
  function gDay(iso) { var p = iso.split("-"); return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", ""); }
  function isoOf(dt) { return dt.getFullYear() + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + ("0" + dt.getDate()).slice(-2); }
  // This week's date for weekday d (weeks start on Monday, like My week).
  function dateOfWeekday(d) { var t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + ((d + 6) % 7)); return isoOf(t); }
  function isRun(a) { return /run/i.test(a.type + " " + a.sport); }
  // On a cardio card: that day's longest run from Garmin, with "Use these numbers" (minutes, distance, heart rate).
  function garminOffer(h, ctx, cw, key, d) {
    if (!P.garmin || d == null) return null;
    var day = dateOfWeekday(d), runs = P.garmin.activities.filter(function (a) { return a.date === day && isRun(a); });
    if (!runs.length) return null;
    var a = runs.reduce(function (b, x) { return (x.minutes || 0) > (b.minutes || 0) ? x : b; }), u;
    try { u = (JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}).unit || gUnit(); } catch (e) { u = gUnit(); }
    var used = false; try { used = (JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}).garmin === a.id; } catch (e) {}
    return h("div", { class: "cw-garmin" }, [h("p", {}, [h("b", { text: "Garmin: " }), gLine(a, u) + " (" + gDay(a.date) + ")", a.name ? h("small", { text: a.name }) : null]),
      h("button", { type: "button", class: "wk-btn quiet", text: used ? "✓ Garmin numbers used · use again" : "Use these numbers", onclick: function () {
        var f; try { f = JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}; } catch (e) { f = {}; }
        var uu = f.unit || gUnit();
        if (a.minutes) f.mins = String(a.minutes);
        if (a.distance_m) { f.unit = uu; f.dist = String(gDist(a.distance_m, uu)); }
        if (a.avg_hr) f.hr = String(a.avg_hr);
        f.garmin = a.id;
        if (!isWiped()) try { localStorage.setItem(key + "fb", JSON.stringify(f)); } catch (e) {}  // review 8
        ctx.render();
      } })]);
  }
  // Progress tab: the last 30 days from Luke's watch, newest first.
  function garminBox(h, render) {
    if (!P.on || !P.garmin) return null;
    css();
    var list = P.garmin.activities, u = gUnit();
    var unitBtns = ["km", "mi"].map(function (x) { return h("button", { type: "button", class: x === u ? "on" : null, "aria-pressed": x === u ? "true" : "false", text: x,
      onclick: function () { store("hmf-cw-unit", x); if (render) render(); } }); });
    var kids = [h("div", { class: "tk-head" }, [h("h2", { style: "margin:0", text: "FROM YOUR GARMIN" }), h("div", { class: "fb-seg cw-unit", role: "group", "aria-label": "Distance unit" }, unitBtns)]),
      h("span", { class: "tk-flag", text: "ONLY YOUR DEVICES SEE THIS" })];
    if (!list.length) kids.push(h("p", { class: "note", style: "margin:0", text: "No activities from your watch in the last " + (P.garmin.days || 30) + " days." }));
    else kids.push(h("p", { class: "note", style: "margin:0 0 8px", text: "Last " + (P.garmin.days || 30) + " days from your watch, newest first. Synced on your Mac" +
        (P.garmin.generated ? " · " + new Date(P.garmin.generated).toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + new Date(P.garmin.generated).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "") + "." }),
      h("ul", { class: "cw-glist" }, list.map(function (a) {
        return h("li", {}, [h("span", { class: "cw-gd", text: gDay(a.date) }), h("span", {}, [h("b", { text: gLine(a, u) }), a.name ? h("small", { text: a.name }) : null])]); })));
    return h("div", { class: "win cw-gwin" }, kids);
  }

  // --- Living rank (25 Dec 2026) ----------------------------------------------------------------------------------------
  // stats.place() on the phone: a measurement → {score 0-100+, pct label}, from the anchors at the 50th … 99.99th.
  function placeV(value, a, K) {
    var lower = a[0] > a[a.length - 1], v = lower ? -value : value, x = lower ? a.map(function (n) { return -n; }) : a;
    if (v <= x[0]) {
      var floor = x[0] - (x[1] - x[0]) * 2; if (!lower) floor = Math.max(0, floor);
      return { score: Math.round(Math.max(0, (v - floor) / (x[0] - floor)) * 20), pct: "below the 50th percentile" };
    }
    for (var i = 1; i < x.length; i++) if (v <= x[i]) {
      var f = (v - x[i - 1]) / (x[i] - x[i - 1]);
      return { score: Math.round(K.stat_at[i - 1] + f * (K.stat_at[i] - K.stat_at[i - 1])), pct: "about the " + ordinal(K.percentiles[i - 1] + f * (K.percentiles[i] - K.percentiles[i - 1])) + " percentile" };
    }
    return { score: Math.round(100 + (v - x[x.length - 1]) / (x[x.length - 1] - x[x.length - 2]) * 10), pct: "world class" };
  }
  function ordinal(p) {
    if (p >= 99) return p.toFixed(1) + "th";
    var n = Math.round(p), s = n % 100 >= 10 && n % 100 <= 20 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[n % 10] || "th";
    return n + s;
  }
  function bandOf(p, bands) { var name = bands[0][1]; bands.forEach(function (b) { if (p >= b[0]) name = b[1]; }); return name; }
  function rankIdx(rank, bands) { for (var i = 0; i < bands.length; i++) if (bands[i][1] === rank) return i; return -1; }
  function rankWord(r) { return r === "National Level" ? "World class" : r; }
  function shortDay(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
  // The best logged value per input, kept on the phone for a year so a cleared report list or Garmin's 30-day window
  // never lowers it: {pushups|pullups|bench|squat|deadlift|longest_run|longest_ride|longest_swim: {v, at, src, set}}.
  function keptBests(msgs) {
    var kept = stored(RANK_BEST_KEY) || {}, yearAgo = new Date(Date.now() - 365 * 86400000).toISOString(), changed = false;
    Object.keys(kept).forEach(function (k) { if (!kept[k] || !(kept[k].at >= yearAgo)) { delete kept[k]; changed = true; } });
    function offer(k, v, at, src, set) {
      if (!(v > 0) || !at || at < yearAgo) return;
      if (!kept[k] || v > kept[k].v + 1e-9) { kept[k] = { v: v, at: at, src: src, set: set || "" }; changed = true; }
    }
    var b = window.HMFPlan && HMFPlan(function () {}).bests ? HMFPlan(function () {}).bests(msgs || []) : {};
    var bw = P.rank && P.rank.bodyweight_lb;
    var one = function (n) { return b[n] || null; };
    var pu = one("Push-ups"); if (pu) offer("pushups", pu.reps, pu.repsAt, "logged");
    [one("Pull-ups"), one("Weighted pull-ups")].forEach(function (x) { if (x) offer("pullups", x.reps, x.repsAt, "logged"); });
    [["bench", "Bench press"], ["squat", "Back squat"], ["deadlift", "Deadlift"]].forEach(function (l) {
      var x = one(l[1]); if (x && x.e1rm > 0 && bw > 0) offer(l[0], x.e1rm / bw, x.e1rmAt, "logged", x.set + " → about " + Math.round(x.e1rm) + " lb max");
    });
    ((P.garmin && P.garmin.activities) || []).forEach(function (a) {
      if (!a.distance_m) return;
      var kind = /run/i.test(a.type + " " + a.sport) ? "run" : /ride|bik|cycl/i.test(a.type + " " + a.sport) ? "ride" : /swim/i.test(a.type + " " + a.sport) ? "swim" : "";
      if (kind) offer("longest_" + kind, a.distance_m / 1609.344, a.date + "T12:00:00", "Garmin");
    });
    customList().forEach(function (r) {  // custom cardio logs: "Distance: 5.4 km"
      var m = /Distance: (\d+(?:\.\d+)?) (km|mi)/.exec(r.text || "");
      if (m) offer("longest_run", parseFloat(m[1]) / (m[2] === "km" ? 1.609344 : 1), r.at, "logged");
    });
    if (changed) store(RANK_BEST_KEY, kept);
    return kept;
  }
  // The assessment's stats with each part a log can raise at the higher of its answer and the best kept; null when off.
  function computeRank(msgs) {
    var K = P.rank;
    if (!LIVING_RANK || !P.on || !K) return null;
    var kept = keptBests(msgs), changes = [];
    var stats = K.stats.map(function (s) {
      var parts = s.parts.map(function (p) {
        var q = { name: p.name, score: p.score, measured: p.measured, changed: false };
        if (!p.measure || p.score == null) return q;
        var best = null, val = null, anchors = p.anchors, src = null;
        if (p.measure === "longest") {
          var top = null;
          Object.keys(p.anchors || {}).forEach(function (k) {
            var mine = Math.max((p.value || {})[k] || 0, kept["longest_" + k] ? kept["longest_" + k].v : 0);
            if (!mine) return;
            var pl = placeV(mine, p.anchors[k], K);
            if (!top || pl.score > top.pl.score) top = { k: k, v: mine, pl: pl, from: kept["longest_" + k] && kept["longest_" + k].v > ((p.value || {})[k] || 0) ? kept["longest_" + k] : null };
          });
          if (top && top.from && top.pl.score > p.score) {
            q.score = top.pl.score; q.changed = true; q.pct = top.pl.pct; q.anyone = true;  // distance anchors aren't by sex or age
            q.measured = "Longest " + top.k + " in the past year: " + (Math.round(top.v * 10) / 10) + " mi (" + (top.from.src === "Garmin" ? "Garmin" : "logged") + ", " + shortDay(top.from.at) + ")";
            changes.push({ stat: s.key, part: p.name, from: p.score, to: q.score, text: q.measured });
          }
          return q;
        }
        best = kept[p.measure]; val = p.value;
        if (!best || !(best.v > val) || !Array.isArray(anchors)) return q;
        var pl = placeV(best.v, anchors, K);
        if (pl.score <= p.score) return q;
        q.score = pl.score; q.changed = true; q.pct = pl.pct;
        var when = " (logged " + shortDay(best.at) + ")";
        q.measured = p.measure === "pushups" ? best.v + " in a row" + when : p.measure === "pullups" ? best.v + " strict" + when
          : (best.set ? best.set + " = " : "") + best.v.toFixed(2) + "× bodyweight" + when;
        changes.push({ stat: s.key, part: p.name, from: p.score, to: q.score, text: p.name + ": " + q.measured });
        return q;
      });
      var scored = parts.filter(function (q) { return q.score != null; });
      var value = scored.length ? Math.max(1, Math.round(scored.reduce(function (t, q) { return t + q.score; }, 0) / scored.length)) : s.value;
      if (!parts.some(function (q) { return q.changed; })) value = s.value;  // untouched stats keep the Mac's number exactly
      return { key: s.key, name: s.name, value: Math.max(value, s.value), in_rank: s.in_rank, parts: parts, changed: value > s.value };
    });
    // Skill counts only when it helps (as demo.score): left out of the rank if it would lower it.
    var sk = stats.filter(function (s) { return s.key === "SKL" && s.parts.length && s.value > 0; })[0];
    var others = stats.filter(function (s) { return s.in_rank && s.key !== "SKL"; });
    if (sk && others.length) sk.in_rank = sk.value >= others.reduce(function (t, s) { return t + s.value; }, 0) / others.length;
    var ranked = stats.filter(function (s) { return s.in_rank; });
    var power = ranked.length ? Math.round(ranked.reduce(function (t, s) { return t + s.value; }, 0) / ranked.length) : K.power;
    power = Math.max(power, K.power);  // never down
    var rank = bandOf(power, K.bands);
    if (rankIdx(rank, K.bands) < rankIdx(K.rank, K.bands)) rank = K.rank;
    stats.forEach(function (s) { s.rank = s.in_rank || s.value ? bandOf(s.value, K.bands) : "–"; });
    var nx = K.bands.filter(function (b) { return b[0] > power; })[0];
    return { from: K.rank, to: rank, power0: K.power, power: power, group: K.group, stats: stats, changes: changes, next: nx ? { rank: nx[1], power: nx[0] } : null };
  }
  // The page's result with the living rank: rank, power, next rank, and each raised stat (its value, letter and parts).
  // livingrank.js owns the living rank once the script sends its flag at all (v64: features.living_rank, true or false);
  // before that (the script deployed first, then the page: review round 3, L7) this file's Luke-only path still works.
  function shared() { var T = window.HMFTom && window.HMFTom.state; return !!(window.HMFLiving && T && T.features && Object.prototype.hasOwnProperty.call(T.features, "living_rank")); }
  function livingResult(r, msgs) {
    if (!r || !r.rank || shared()) return r;
    // 26 Dec 2026: rank.json not loaded here (first visit off the tailnet): the same inputs ride on the result (sync
    // webform.result_card, RANK_INPUTS_IN_RESULT), so this device can still work it out.
    if (LIVING_RANK && P.on && !P.rank && goodRank(r.rank_inputs)) P.rank = r.rank_inputs;
    var L = computeRank(msgs);
    if (!L || L.from !== r.rank || L.power0 !== r.power || !L.changes.length) return r;  // rank.json is for another assessment: leave it
    var by = {}; L.stats.forEach(function (s) { by[s.key] = s; });
    var stats = (r.stats || []).map(function (x) {
      var s = by[x.key]; if (!s || !s.changed) return x;
      var pb = {}; s.parts.forEach(function (q) { pb[q.name] = q; });
      return Object.assign({}, x, { value: s.value, rank: s.rank, in_rank: s.in_rank, next: null, top: null, raised: true,
        parts: (x.parts || []).map(function (p) { var q = pb[p.name]; return q && q.changed ? Object.assign({}, p, { measured: q.measured, percentile: /^below/.test(q.pct) ? null : q.pct + (q.anyone ? "" : " for " + L.group), raised: true }) : p; }) });
    });
    return Object.assign({}, r, { rank: L.to, power: L.power, stats: stats, next_rank: L.next, living: L });
  }
  // "Rank-up ready: C → B" while the living rank is above the last one he saw (first visit: the assessment's).
  function rankBanner(h, r, msgs, open) {
    if (shared()) return null;
    var L = r && (r.living || livingResult(r, msgs).living);  // r may already be the living result (Profile)
    if (!L || !P.rank) return null;
    var seen = stored(RANK_SEEN_KEY);
    if (!seen || rankIdx(seen, P.rank.bands) < 0) { seen = L.from; store(RANK_SEEN_KEY, seen); }
    if (rankIdx(L.to, P.rank.bands) <= rankIdx(seen, P.rank.bands)) return null;
    css();
    return h("button", { type: "button", class: "rk-ready", onclick: function () { celebrate(h, seen, L, open); } },
      [h("span", { class: "rk-hex", text: rankWord(seen) === "World class" ? "W" : seen }), h("span", { class: "rk-arrow", text: "→" }), h("span", { class: "rk-hex new", text: L.to === "National Level" ? "W" : L.to }),
        h("span", { class: "rk-txt" }, [h("b", { text: "Rank-up ready: " + rankWord(seen) + " → " + rankWord(L.to) }), h("small", { text: "From what you've logged. Tap to claim it." })])]);
  }
  function celebrate(h, seen, L, open) {
    var old = document.querySelector(".rk-cele"); if (old) old.remove();
    var done = function () { store(RANK_SEEN_KEY, L.to); box.remove(); if (P.onClaim) try { P.onClaim(L); } catch (e) {} if (open) open(); };  // onClaim: rank_up (26 Dec 2026)
    try { if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]); } catch (e) {}
    var sparks = h("div", { class: "rk-sparks", "aria-hidden": "true" }, Array.apply(null, Array(18)).map(function (_, i) {
      var s = h("i"); s.style.setProperty("--a", (i * 20) + "deg"); s.style.setProperty("--d", (i % 3) * 0.08 + "s"); return s; }));
    var box = h("div", { class: "rk-cele", role: "dialog", "aria-modal": "true", "aria-label": "Rank up" }, [h("div", { class: "rk-card" }, [sparks,
      h("p", { class: "rk-kick", text: "RANK UP" }),
      h("div", { class: "rk-big" }, [h("span", { class: "rk-hex", text: seen === "National Level" ? "W" : seen }), h("span", { class: "rk-arrow", text: "→" }),
        h("span", { class: "rk-hex new", text: L.to === "National Level" ? "W" : L.to })]),
      h("p", { class: "rk-line", text: (L.to === "National Level" ? "World class hero" : L.to + "-rank hero") + " · power " + L.power }),
      h("ul", { class: "rk-why" }, L.changes.slice(0, 4).map(function (c) { return h("li", { text: c.text }); })),
      h("p", { class: "rk-small", text: "Earned from your logged workouts. Your rank never goes down on its own." }),
      h("button", { type: "button", class: "cw-btn main", text: "See your hero card", onclick: done })])]);
    box.addEventListener("click", function (e) { if (e.target === box) done(); });
    document.body.appendChild(box);
    setTimeout(function () { var b = box.querySelector("button"); if (b) b.focus(); }, 50);
  }
  // Progress tab: where the rank stands, which logged results count, and what only a retest can change.
  function rankBox(h, r, msgs) {
    var r0 = r && r.living ? { rank: r.living.from, power: r.living.power0 } : r;
    if (shared()) return null;
    if (!r0 || !r0.rank || !P.rank || !LIVING_RANK || !P.on || P.rank.rank !== r0.rank || P.rank.power !== r0.power) return null;
    css();
    var L = computeRank(msgs), K = P.rank, kept = stored(RANK_BEST_KEY) || {};
    var nx = L.next, kids = [h("h2", { text: "LIVING RANK" }), h("span", { class: "tk-flag", text: "PREVIEW · ONLY YOUR DEVICES SEE THIS" }),
      h("p", { class: "rk-now" }, [h("b", { text: rankWord(L.to) + (L.to === "National Level" ? "" : "-rank") + " · power " + L.power }),
        L.to !== L.from ? " (assessment: " + rankWord(L.from) + ", power " + L.power0 + ")" : " (from your assessment)"]),
      h("p", { class: "note", style: "margin:0 0 8px", text: nx ? "Next: " + rankWord(nx.rank) + " at power " + nx.power + ", " + (nx.power - L.power) + " to go. Beat your assessment numbers below in a logged workout and it rises by itself; it never goes down." : "Top of the scale." })];
    var rows = [];
    K.stats.forEach(function (s) { s.parts.forEach(function (p) {
      if (!p.measure) return;
      var cur = L.stats.filter(function (x) { return x.key === s.key; })[0].parts.filter(function (q) { return q.name === p.name; })[0];
      rows.push(h("li", { class: cur.changed ? "up" : null }, [h("b", { text: p.name }), h("span", { text: cur.changed ? cur.measured : "Assessment: " + p.measured }),
        h("small", { text: s.name + " " + cur.score + (cur.changed ? " (was " + p.score + ")" : "") })]));
    }); });
    if (rows.length) kids.push(h("h3", { class: "pg-gh", text: "COUNTS FROM YOUR LOGS" }), h("ul", { class: "rk-list" }, rows));
    var fixed = []; K.stats.forEach(function (s) { s.parts.forEach(function (p) { if (!p.measure && p.score != null) fixed.push(p.name); }); });
    if (fixed.length) kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "Stays at your assessment until you retest: " + fixed.join(", ") + "." }));
    return h("div", { class: "win rk-win" }, kids);
  }

  // --- Demo library (25 Dec 2026) --------------------------------------------------------------------------------------
  var demosOn = false, demoQuery = "";
  // The same exact-name match as plancards.js uses for "Watch Coach Tom" (exKey).
  function exKey(n) { return String(n || "").toLowerCase().replace(/^warm\s*-?\s*up\s*[:,\-]?\s*/, "").replace(/\([^)]*\)/g, " ").replace(/[^a-z ]/g, " ").replace(/\b(\w+?)s\b/g, "$1").replace(/\s+/g, " ").trim(); }
  function names(x) { return [x.name].concat(x.aliases || []); }
  var LIB_GROUPS = [["push", "PUSH"], ["pull", "PULL"], ["legs", "LEGS"], ["core", "CORE"], ["mobility", "MOBILITY"], ["cond", "CONDITIONING"], ["other", "OTHER"]];
  var MOBILE = /\b(stretch(?:es|ing)?|mobility|foam[\s-]?roll\w*|cool[\s-]?down|warm[\s-]?up|yoga|breath\w*)\b/i;
  // [{name, key, group, clip, stand, keys}]: one per exercise. A stand-in joins a clip of Tom's only when marked "also"
  // (as under an exercise); otherwise Tom's clip is the one shown.
  function library() {
    var clips = Array.isArray(window.HMF_CLIPS) ? window.HMF_CLIPS : [], yts = Array.isArray(window.HMF_YT) ? window.HMF_YT : [], out = [];
    var groupOf = function (name, stretch) {
      if (stretch || MOBILE.test(name)) return "mobility";
      var g = window.HMFCanon ? HMFCanon(name).group : "other"; return g || "other";
    };
    clips.forEach(function (c) {
      if (!c || !c.url) return;
      var ks = names(c).map(exKey).filter(Boolean);
      var y = yts.filter(function (x) { return x.also && names(x).some(function (a) { return ks.indexOf(exKey(a)) >= 0; }); })[0] || null;
      out.push({ name: c.name, clip: c, stand: y, keys: ks, group: groupOf(c.name, c.kind === "stretch"), easier: c.easier || [], harder: c.harder || [] });
    });
    yts.forEach(function (y) {
      var ks = names(y).map(exKey).filter(Boolean);
      if (out.some(function (e) { return e.clip && e.keys.some(function (k) { return ks.indexOf(k) >= 0; }); })) return;  // Tom's clip wins
      out.push({ name: y.name, clip: null, stand: y, keys: ks, group: groupOf(y.name, false), easier: y.easier || [], harder: y.harder || [] });
    });
    out.forEach(function (e) { if (e.clip && e.stand) { e.easier = e.easier.length ? e.easier : (e.stand.easier || []); e.harder = e.harder.length ? e.harder : (e.stand.harder || []); } });
    return out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  }
  function demosButton(h, render) {
    if (!libOn() || !window.HMFPlan || !HMFPlan(h).demo) return null;
    var n = library().length;
    if (!n) return null;
    css();
    return h("button", { type: "button", class: "dl-open", onclick: function () { demosOn = true; render(); window.scrollTo(0, 0); } },
      ["▶ Exercise demos", h("small", { text: " · " + n + " videos · search, watch" + (library().some(function (e) { return e.easier.length || e.harder.length; }) ? ", easier and harder options" : "") })]);  // review L3
  }
  function demosBox(h, render) {
    var lib = library();
    if (!libOn() || !lib.length || !window.HMFPlan) return null;
    css();
    var co = (window.HMF_COACH && HMF_COACH.title) || "Coach Tom", plan = HMFPlan(h);
    var nTom = lib.filter(function (e) { return e.clip; }).length, nOther = lib.filter(function (e) { return e.stand; }).length;
    var rows = [], heads = [];
    var empty = h("p", { class: "note", hidden: true, text: "No demo matches that. Try another word, e.g. squat, plank, row." });
    function find(name) { var k = exKey(name); return lib.filter(function (e) { return e.keys.indexOf(k) >= 0; })[0] || null; }
    function filter() {
      var q = exKey(demoQuery), any = false;
      rows.forEach(function (r) { var hit = !q || r.hay.indexOf(q) >= 0; r.el.hidden = !hit; if (hit) any = true; });
      heads.forEach(function (g) { g.el.hidden = !g.rows.some(function (r) { return !r.el.hidden; }); });
      empty.hidden = any;
    }
    var search = h("input", { class: "fb-in dl-search", type: "search", placeholder: "Search demos, e.g. push-ups", "aria-label": "Search exercise demos", enterkeyhint: "search",
      oninput: function (e) { demoQuery = e.target.value; filter(); } });
    search.value = demoQuery;
    function go(name) {
      var e = find(name);
      demoQuery = e ? e.name : name; search.value = demoQuery; filter();
      var row = rows.filter(function (r) { return r.e === e; })[0];
      if (row) { row.el.scrollIntoView({ block: "center" }); row.el.classList.add("dl-hi"); setTimeout(function () { row.el.classList.remove("dl-hi"); }, 1600); }
    }
    function ladderLine(label, list) {
      if (!list || !list.length) return null;
      return h("p", { class: "dl-ladder" }, [label + " "].concat([].concat.apply([], list.map(function (nm, i) {
        var hit = find(nm), sep = i ? (i === list.length - 1 ? " or " : ", ") : "";
        return [sep, hit ? h("button", { type: "button", class: "dl-link", text: hit.name, onclick: function () { go(nm); } }) : nm];
      }))));
    }
    var kids = [h("div", { class: "tk-head" }, [h("h2", { style: "margin:0", text: "EXERCISE DEMOS" }),
        h("button", { type: "button", class: "tk-change", text: "‹ Back", onclick: function () { demosOn = false; render(); window.scrollTo(0, 0); } })]),
      P.pub ? null : h("span", { class: "tk-flag", text: "PREVIEW · ONLY YOUR DEVICES SEE THIS" }),  // XI-FREE
      h("p", { class: "note", style: "margin:0 0 8px", text: nOther ? lib.length + " exercises · " + nTom + " from " + co + " · " + nOther + " from other coaches, until " + co + " records his own."
        : nTom + " exercises, each shown by " + co + "." }),  // XI-FREE: with the YouTube demos switched off, everyone else has Tom's clips only
      search, empty];
    var seq = 0;
    LIB_GROUPS.forEach(function (g) {
      var list = lib.filter(function (e) { return e.group === g[0]; });
      if (!list.length) return;
      var gr = { rows: [] };
      gr.el = h("div", { class: "dl-group" }, [h("h3", { class: "pg-gh" }, [g[1], h("small", { text: " · " + list.length })])].concat(list.map(function (e) {
        var d = plan.demo(e.clip, e.stand, "demo:" + (++seq) + ":"), tags = [];
        if (e.clip) tags.push(h("span", { class: "dl-tag tom", text: co.toUpperCase() }));
        if (e.stand) tags.push(h("span", { class: "dl-tag other", text: "Another coach's demo" }));
        var el = h("div", { class: "dl-row" }, [h("b", { text: e.name }), h("div", { class: "dl-tags" }, tags), h("div", { class: "dl-btns" }, d.btns), d.note,
          ladderLine("Too hard? Try", e.easier), ladderLine("Too easy? Try", e.harder)].concat(d.boxes).filter(Boolean));
        var r = { el: el, e: e, hay: " " + e.keys.join(" ") + " " + exKey(e.name) + " " + (e.stand ? exKey(e.stand.channel || "") : "") };
        rows.push(r); gr.rows.push(r);
        return el;
      })));
      heads.push(gr); kids.push(gr.el);
    });
    var box = h("div", { class: "win dl-win" }, kids);
    setTimeout(filter, 0);
    return box;
  }

  // Under Tom's plan on a custom workout's day: one line that opens it in My week.
  function customToday(h, render) {
    if (!ownOn() || !P.tracks || !P.custom || !window.HMFPlan) return null;
    var cw = customOn(new Date().getDay())[0];
    if (!cw) return null;
    css();
    var later = cw.from && todayIso() < cw.from;
    return h("button", { type: "button", class: "cw-today", "aria-label": "Your own workout today: " + cw.name + ". Opens it in My week.", onclick: function () {
      store(VIEW_KEY, "mine"); jump = cw.id; render();
      var el = document.getElementById("cw-" + cw.id); if (el) el.scrollIntoView({ block: "start" });
      jump = "";
    } }, ["Your own workout today: ", h("b", { text: cw.name }), later ? h("small", { text: " · from the week of " + dayMonth(cw.from) }) : null, " ›"]);
  }
  // Plan tab, first: today's rest-day reminders (goodRest), or null. Done keeps today's date as a standing note
  // (hmf-sec-note:<link>:rest-<id>), so it is on his other phone too (tracksync.js notes) and Delete my data clears it.
  // Tap again to undo. Each new day starts open.
  function restBox(h) {
    if (!ownOn() || !P.custom || !P.custom.rest_reminders || isWiped()) return null;
    var dow = new Date().getDay(), list = P.custom.rest_reminders.filter(function (q) { return q.days.indexOf(dow) >= 0 || (q.dates || []).indexOf(todayIso()) >= 0; });
    if (!list.length) return null;
    css();
    return h("div", { class: "win rd-win" }, [h("h2", { text: "REST DAY" })].concat(list.map(function (q) {
      var k = secNotes() + "rest-" + q.id;
      function did() { try { return localStorage.getItem(k) === todayIso(); } catch (e) { return false; } }
      var b = h("button", { type: "button", class: "rd-done", onclick: function () {
        var on = !did(); try { if (on) localStorage.setItem(k, todayIso()); else localStorage.removeItem(k); } catch (e) {}
        if (window.HMFSync) HMFSync.touch(1000);
        paint(); } });
      var note = q.note ? h("small", { text: q.note }) : null;
      var row = h("div", { class: "rd-row" }, [h("div", { class: "rd-t" }, [h("b", { text: q.name }), note]), b]);
      function paint() { var on = did(); row.className = "rd-row" + (on ? " is-done" : ""); if (note) note.hidden = on; b.textContent = on ? "\u2713 Done" : "Done";
        b.setAttribute("aria-pressed", on ? "true" : "false"); b.setAttribute("aria-label", q.name + (on ? ": done today. Tap to undo" : ": mark done today")); }
      paint();
      return row; })));
  }
  // Progress tab: the custom workouts kept on this phone, newest first, each under its banner.
  function customBox(h) {
    if (!ownOn() || !window.HMFPlan) return null;
    var list = customList().slice(-30).reverse();
    if (!list.length) return null;
    var stamp = function (at) { var d = new Date(at); return d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    var co = (window.HMF_COACH && HMF_COACH.title) || "Coach Tom";
    return h("div", { class: "win" }, [h("h2", { text: "YOUR CUSTOM WORKOUTS" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: "Your own workouts, " + (window.HMFSync && HMFSync.has("hmf-cw:") ? "saved to your page" : "kept on this phone") + ", newest first. Not part of " + co + "'s plan." }),
      h("div", { class: "thread reports" }, list.map(function (r) {
        return h("div", { class: "bubble me report" }, [HMFPlan(h).report(r.text, { at: r.at, history: customReports() }) || r.text,
          h("small", { text: (r.sent ? "Sent to " + co + " · " : "Saved for you · ") + stamp(r.at) })]); }))]);
  }

  // Progress tab: the track workouts saved on this phone, newest first (Tom's reports have their own window).
  function reportsBox(h) {
    var list = reports().slice(-30).reverse();
    if (!list.length || !window.HMFPlan) return null;
    var stamp = function (at) { var d = new Date(at); return d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    return h("div", { class: "win" }, [h("h2", { text: "YOUR TRACK WORKOUTS" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: (syncOn() ? "Saved to your page, newest first, on every device you open it on. Not sent to " : "Saved on this phone, newest first. Not sent to ") + ((window.HMF_COACH && HMF_COACH.title) || "your coach") + "." + syncNote() }),
      h("div", { class: "thread reports" }, list.map(function (m) {
        return h("div", { class: "bubble me report" }, [HMFPlan(h).report(m.text, { at: m.at, history: reports() }) || m.text, h("small", { text: "Saved " + stamp(m.at) })]); }))]);
  }
  purgeWiped();  // review 7: on load
})();
