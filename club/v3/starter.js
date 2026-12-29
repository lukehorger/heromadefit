// Coach Tom's free first week (call card "free-starter", 26 Dec 2026: "free members also get something from Tom").
// After the assessment, a free member (no plan from Tom) can tap "Start Coach Tom's free first week": three workouts from
// his free tracks (the ones My week already offers: private.js, tracks.json) go straight into their My week, each with a
// cooldown from his full-body stretching routine:
//   Monday     Pushing White Belt · Level 1   + stretching Part 5 (shoulders)
//   Wednesday  Legs White Belt · Workout 1    + stretching Part 1 (legs)
//   Friday     Pulling White Belt · Level 1   + stretching Part 3 (core and torso)
// Added to whatever is already in their week (nothing removed); they can move or drop any of it there, as usual.
// FLAG: the free tracks themselves are Luke-only today (private.js: his link, his Mac), so this is too. ALL = false also
// keeps it off for free members once the tracks open up, until Tom agrees. Luke has Tom's plan, so on his link
// ?preview=free shows it as a free member would see it (and then shows My week instead of Tom's plan).
//   HMFStarter.card(h, {free, hasPlan, render})  → the offer, a short "it's in My week" note after, or null.
(function () {
  "use strict";
  var ALL = false;  // ← after Tom agrees (and the free tracks are open to free members): true
  // XI-FREE (review L6, review 2 L1): My week, the plan/My week toggle and this card's own mark are kept per link number;
  // private.js says which keys.
  function weekKey() { return window.HMFPrivate && HMFPrivate.weekKey ? HMFPrivate.weekKey() : "hmf-my-week"; }
  function lk(base) { return window.HMFPrivate && HMFPrivate.linkKey ? HMFPrivate.linkKey(base) : base; }
  var WEEK = [[1, [["push-wb", "l1"], ["stretch", "p5"]]], [3, [["legs-wb", "w1"], ["stretch", "p1"]]], [5, [["pull-wb", "l1"], ["stretch", "p3"]]]];
  var DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var previewFree = /[?&]preview=free(&|$)/.test(location.search);
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // XI-FREE (28 Dec 2026): the tracks are public now (P.pub), so ALL = true alone opens this for free members.
  function tracks() { var P = window.HMFPrivate; return P && (P.on || P.pub) && P.tracks && Array.isArray(P.tracks.tracks) ? P.tracks.tracks : null; }
  function find(t, w) { var tr = (tracks() || []).filter(function (x) { return x.id === t; })[0]; var wk = tr && tr.workouts.filter(function (x) { return x.id === w; })[0]; return wk ? { track: tr, w: wk } : null; }
  // The week's lines that exist in this phone's tracks: [[day, [{t, w, label}]]].
  function plan() {
    return WEEK.map(function (d) { return [d[0], d[1].map(function (x) { var f = find(x[0], x[1]); return f ? { t: x[0], w: x[1], label: (f.track.short || f.track.name) + " · " + f.w.name } : null; }).filter(Boolean)]; })
      .filter(function (d) { return d[1].length; });
  }
  function start(hasPlan) {
    var w = get(weekKey());
    if (!w || typeof w !== "object" || !w.days || typeof w.days !== "object") w = { v: 1, days: {} };
    plan().forEach(function (d) {
      var list = w.days[d[0]] = Array.isArray(w.days[d[0]]) ? w.days[d[0]] : [];
      d[1].forEach(function (x) { if (!list.some(function (y) { return y && y.t === x.t && y.w === x.w; })) list.push({ t: x.t, w: x.w }); });
    });
    put(weekKey(), w);
    if (hasPlan) put(lk("hmf-week-view"), "mine");  // Luke's ?preview=free: show My week, where the week went
    put(lk("hmf-starter"), { at: new Date().toISOString() });
  }
  function card(h, ctx) {
    var CO = window.HMF_COACH;
    if (!CO || !tracks() || !(ctx.free || previewFree)) return null;  // tracks() is Luke-only today (private.js)
    if (!ALL && !(window.HMFPrivate && HMFPrivate.on)) return null;
    var p = plan(); if (p.length < 3) return null;  // the tracks changed: don't offer half a week
    var done = get(lk("hmf-starter")), name = CO.poss(CO.title);
    if (done) {
      if (Date.now() - Date.parse(done.at) > 7 * 86400000) return null;
      return h("div", { class: "win" }, [h("h2", { text: name.toUpperCase() + " FREE FIRST WEEK" }),
        h("p", { class: "promise", style: "margin:0", text: "It's in My week on the Plan tab: " + p.map(function (d) { return DAYN[d[0]].slice(0, 3) + " " + d[1][0].label.split(" · ")[0]; }).join(", ") + ". Move a day or drop one there any time." })]);
    }
    return h("div", { class: "win" }, [h("h2", { text: name.toUpperCase() + " FREE FIRST WEEK" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: "Three workouts from " + name + " free courses, each with a short cooldown from " + CO.his + " stretching routine. They go straight into your week; log each set and see your progress." }),
      h("ul", { class: "howto", style: "color:var(--text);margin:0 0 12px" }, p.map(function (d) { return h("li", { text: DAYN[d[0]] + ": " + d[1].map(function (x) { return x.label; }).join(" + ") }); })),
      previewFree && ctx.hasPlan ? h("p", { class: "note", style: "margin:0 0 10px;color:var(--gold)", text: "Preview: this adds them to your own My week." }) : null,
      h("button", { type: "button", class: "btn", text: "Start " + name + " free first week", onclick: function () { start(ctx.hasPlan); ctx.render(); window.scrollTo(0, 0); } })]);
  }
  window.HMFStarter = { card: card, plan: plan };
})();
