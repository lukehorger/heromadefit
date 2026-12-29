// Coach Tom features behind flags (Luke, 25 Dec 2026: "build as much of the roadmap as possible now; if Tom doesn't
// want something, it gets switched off"). The Apps Script decides who sees each one (FLAG_* in Code.gs):
//   'off'  nobody;  'luke'  only Luke's own client account, and Tom's dashboard only with &preview=1 in its address;
//   'all'  every client and Tom.
// The client page (index.html) gets plain true/false per feature in its result (features, checkin); the dashboard
// (coach.html) gets the flag words in coach_list (features) and, while one is 'luke', which client is Luke's (owner),
// because Tom's actions for the new features only save for that client then.
// This file only keeps that answer (and a copy per link, so the page draws offline). Each feature is its own file:
// seenreply.js, checkin.js, draftweek.js, ideas.js.
(function (g) {
  "use strict";
  var KEY = "hmf-tom:";
  var T = { features: {}, checkin: null, away: null, living: null, link: "" };
  function load(link) {
    T.link = String(link || "");
    if (!T.link) return;
    try { var c = JSON.parse(localStorage.getItem(KEY + T.link) || "null"); if (c) { T.features = c.features || {}; T.checkin = c.checkin || null; T.away = c.away || null; T.living = c.living || null; } } catch (e) {}
  }
  // The script's answer to "result": returns true when something the page shows changed.
  function take(reply) {
    if (!reply || !reply.ok) return false;
    var f = reply.features && typeof reply.features === "object" ? reply.features : {};
    var ci = reply.checkin && typeof reply.checkin === "object" && Array.isArray(reply.checkin.questions) ? reply.checkin : null;
    var aw = reply.away && typeof reply.away === "object" && reply.away.until ? reply.away : null;  // Tom's away note (flag away)
    var lr = reply.living_rank && typeof reply.living_rank === "object" && typeof reply.living_rank.power === "number" ? reply.living_rank : null;  // rankstore.js
    var was = JSON.stringify([T.features, T.checkin, T.away, T.living]);
    T.features = f; T.checkin = ci; T.away = aw; T.living = lr; T.fresh = true;  // fresh: the script's own answer this visit (livingrank.js waits for it)
    var now = JSON.stringify([T.features, T.checkin, T.away, T.living]);
    if (T.link) try { localStorage.setItem(KEY + T.link, JSON.stringify({ features: f, checkin: ci, away: aw, living: lr })); } catch (e) {}
    return was !== now;
  }
  // Client page: is this feature on for this person?
  function on(name) { return name === "checkin" ? !!T.checkin : name === "away" ? !!T.away : T.features[name] === true; }

  // Tom's dashboard: shown when 'all', or 'luke' with &preview=1 (Luke looking, Tom never sees it).
  var PREVIEW = /(^|[#&?])preview=1(&|$)/.test(location.hash) || /(^|[?&])preview=1(&|$)/.test(location.search);
  var C = { features: {} };
  function coachTake(reply) { C.features = reply && reply.features && typeof reply.features === "object" ? reply.features : {}; }
  function coachOn(name) { var f = C.features[name]; return f === "all" || (f === "luke" && PREVIEW); }
  // Will Tom's action for this client save? Under 'luke' only for Luke's own account (it.owner).
  function coachMay(name, it) { var f = C.features[name]; return f === "all" || (f === "luke" && !!(it && it.owner)); }
  // The line shown (only in Luke's preview) where an action wouldn't save for this made-up or real client.
  var PREVIEW_NOTE = "Preview: this saves only on your own client account until it's switched on.";

  g.HMFTom = { load: load, take: take, on: on, state: T, coachTake: coachTake, coachOn: coachOn, coachMay: coachMay,
    preview: PREVIEW, previewNote: PREVIEW_NOTE };
})(window);
