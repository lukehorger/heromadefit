// The living rank for everyone (28 Dec 2026; Coach Tom said yes on the call: rank-ups and stat increases need no OK from
// him; review 14: only bests the client confirms count). Free members and 1:1 clients alike. Behind ON (here) and the script's flag living_rank: the
// page asks HMFTom.on("living_rank"), for Luke's devices too. Deploy order: the script (v64, which sends
// features.living_rank) first, then this page. Until the script sends the flag at all, private.js keeps Luke's own
// Luke-only living rank (private.js shared()).
//
// What it does: the assessment's stats, power and rank are worked out again with the assessment's own scoring
// (sync/src/fitcoach/demo.py score(), stats.place(), norms.py: the numbers below are exported from norms.py and
// demo.LONGEST) whenever a best the client CONFIRMED beats an assessment answer: push-ups and pull-ups (most reps in one
// set), bench press, back squat and deadlift (best estimated max, Epley with reps capped at 12, ÷ bodyweight), and the
// longest run, ride or swim. Only parts the assessment scored can rise; nothing is added. A stat is the average of its parts
// and power the average of the ranked stats, as demo.score (Python's rounding, Skill counts only when it helps). It never
// goes down and never below the assessment: the script keeps the highest rank claimed (rank_up, rankstore.js) for the
// person's other devices and Coach Tom's dashboard.
//
// The evidence (review 14): the assessment is self-reported, and so is this, as explicitly. When a set just logged
// (plancards.js onSet) or a workout report holds a likely new best, the page asks there and then: "New best? 12 pull-ups in
// one set. Count it toward your rank?" [Yes, one set, good form] [No]. Only a Yes counts; a No isn't asked again. YOUR RANK
// has "Log a new best" (push-ups, pull-ups, bench / squat / deadlift weight × reps, longest run / ride / swim), confirmed the
// same way. Nothing is read from Coach Tom's plan text, and nothing counts by itself.
//
// Typo guard (Luke, 28 Dec 2026): since it never goes down, one slip mustn't raise it for good. A confirmed value counts when
// it's within a plausible step of the best before it (the best accepted, else the assessment answer): push-ups and pull-ups
// +50% or +5 reps, whichever is more; a lift's estimated max +25%; a distance +50%. A bigger jump counts only once another
// day confirms it too (a third day for 2.2×, a unit slip); a part's score rises at most 15 points a day. A Yes is claimed
// (rank_up) after a day (SETTLE_MS); until then YOUR RANK offers Undo on it.
//
// Inputs, best first: the result's rank_inputs (the Mac's exact block: scores, answers, bodyweight), Luke's rank.json
// (private.js HMFPrivate.rank), else the result card itself: each part's own "measured" words are read back and scored
// with the norms, and used only if that gives exactly the card's stats and power (the bodyweight, never on a card, is the
// heaviest one that does; the age group comes from the card's percentile lines, else every group that fits, lowest
// result kept). A card it can't read back exactly gets no living rank.
//
// After a Yes: "Pull-ups: 8 → 10 · now top 15% for your age" (a percentile only where norms.py has the measure, and from
// the 50th), "STRENGTH WENT UP · STR 34 → 36", and on a rank change "You ranked up: C → B" with the share card.
//   HMFLiving.on()                      is it on for this page
//   HMFLiving.result(r, msgs)           the result with the living rank (r itself when nothing is raised)
//   HMFLiving.notice(h, r, msgs, opts)  after a redraw: asks about a report's new best, says what went up, sends rank_up
//   HMFLiving.onSet(name, w, unit, reps, when)  plancards.js: a set that just made a PR (asks)
//   HMFLiving.box(h, r, msgs)           Progress: YOUR RANK, Log a new best, Undo
//   HMFLiving.onClaim = fn(L)           index.html: sends rank_up (HMFRankStore.claimFields); may return a promise
//   HMFLiving.redraw = fn()             index.html: draw the page again (after a Yes, No or Undo)

(function (g) {
  "use strict";
  var ON = true;       // the page's switch for the living rank (false: nothing here runs; the assessment's rank shows)
  var BOX_ON = true;   // the YOUR RANK window on Progress
  var NORMS = {"pushups":{"male":{"18-24":[24,33,42,52,67,100],"25-34":[20,30,40,50,65,100],"35-44":[16,25,33,42,55,85],"45-54":[12,20,27,35,47,75],"55-64":[10,17,23,30,41,65],"65+":[6,11,16,22,31,50]},"female":{"18-24":[8,14,20,26,36,60],"25-34":[7,13,19,25,34,58],"35-44":[5,11,16,22,30,52],"45-54":[3,8,13,19,27,46],"55-64":[2,7,11,16,23,40],"65+":[1,4,8,12,18,32]}},"pullups":{"male":{"18-24":[5,9,14,19,26,42],"25-34":[4,8,13,18,25,40],"35-44":[3,6,11,15,22,36],"45-54":[1.5,4,8,12,18,30],"55-64":[0.5,2,6,9,14,25],"65+":[0.5,1.5,3,6,10,20]},"female":{"18-24":[0.5,1.5,3,6,11,22],"25-34":[0.5,1.5,3,5,10,20],"35-44":[0.5,1,2,4,8,17],"45-54":[0.3,0.7,1.5,3,6,14],"55-64":[0.3,0.6,1,2,5,11],"65+":[0.2,0.4,0.8,1.5,3,8]}},"bench_bw":{"male":{"18-24":[0.7,0.95,1.2,1.47,1.86,2.5],"25-34":[0.7,0.95,1.2,1.5,1.9,2.6],"35-44":[0.64,0.87,1.1,1.38,1.75,2.39],"45-54":[0.58,0.79,1.0,1.25,1.58,2.16],"55-64":[0.52,0.7,0.89,1.11,1.41,1.92],"65+":[0.46,0.62,0.78,0.98,1.24,1.69]},"female":{"18-24":[0.43,0.59,0.76,0.96,1.24,1.7],"25-34":[0.43,0.59,0.76,0.98,1.27,1.77],"35-44":[0.4,0.54,0.7,0.9,1.17,1.63],"45-54":[0.36,0.49,0.63,0.81,1.05,1.47],"55-64":[0.32,0.44,0.56,0.73,0.94,1.31],"65+":[0.28,0.38,0.49,0.64,0.83,1.15]}},"squat_bw":{"male":{"18-24":[1.0,1.3,1.6,1.96,2.45,3.07],"25-34":[1.0,1.3,1.6,2.0,2.5,3.2],"35-44":[0.94,1.22,1.5,1.88,2.35,3.01],"45-54":[0.86,1.12,1.38,1.72,2.15,2.75],"55-64":[0.77,1.0,1.23,1.54,1.93,2.46],"65+":[0.66,0.86,1.06,1.32,1.65,2.11]},"female":{"18-24":[0.73,0.96,1.22,1.53,1.96,2.55],"25-34":[0.73,0.96,1.22,1.56,2.0,2.66],"35-44":[0.69,0.9,1.15,1.47,1.88,2.5],"45-54":[0.63,0.83,1.05,1.34,1.72,2.29],"55-64":[0.56,0.74,0.94,1.2,1.54,2.05],"65+":[0.48,0.63,0.81,1.03,1.32,1.76]}},"deadlift_bw":{"male":{"18-24":[1.25,1.6,2.0,2.35,2.84,3.65],"25-34":[1.25,1.6,2.0,2.4,2.9,3.8],"35-44":[1.18,1.5,1.88,2.26,2.73,3.57],"45-54":[1.08,1.38,1.72,2.06,2.49,3.27],"55-64":[0.96,1.23,1.54,1.85,2.23,2.93],"65+":[0.83,1.06,1.32,1.58,1.91,2.51]},"female":{"18-24":[0.91,1.18,1.52,1.83,2.27,3.02],"25-34":[0.91,1.18,1.52,1.87,2.32,3.15],"35-44":[0.86,1.11,1.43,1.76,2.18,2.96],"45-54":[0.78,1.01,1.31,1.61,2.0,2.71],"55-64":[0.7,0.91,1.17,1.44,1.79,2.43],"65+":[0.6,0.78,1.0,1.23,1.53,2.08]}},"broad_jump_in":{"male":{"18-24":[79,88,96,104,113,140],"25-34":[77,86,93,101,110,140],"35-44":[72,81,89,97,106,130],"45-54":[68,77,85,92,101,120],"55-64":[63,71,79,87,96,110],"65+":[56,65,73,80,89,100]},"female":{"18-24":[59,67,74,80,88,110],"25-34":[57,64,71,78,86,110],"35-44":[53,61,68,74,82,102],"45-54":[50,58,65,71,79,92],"55-64":[47,54,61,68,76,85],"65+":[41,49,56,63,71,78]}},"sprint_40yd_s":{"male":{"18-24":[5.8,5.35,5.0,4.75,4.5,4.22],"25-34":[6.0,5.5,5.1,4.8,4.55,4.25],"35-44":[6.3,5.8,5.4,5.1,4.85,4.5],"45-54":[6.8,6.2,5.8,5.45,5.2,4.8],"55-64":[7.4,6.8,6.3,5.9,5.6,5.2],"65+":[8.4,7.6,7.0,6.5,6.1,5.6]},"female":{"18-24":[6.8,6.3,5.85,5.5,5.2,4.8],"25-34":[7.0,6.45,6.0,5.6,5.3,4.85],"35-44":[7.4,6.8,6.3,5.9,5.6,5.1],"45-54":[8.0,7.3,6.8,6.3,6.0,5.5],"55-64":[8.7,7.9,7.3,6.8,6.4,5.9],"65+":[9.8,8.9,8.2,7.6,7.1,6.5]}},"sprint_100m_s":{"male":{"18-24":[14.6,13.5,12.6,12.0,11.3,9.95],"25-34":[15.0,13.8,12.9,12.2,11.5,10.0],"35-44":[15.8,14.5,13.6,12.9,12.2,10.6],"45-54":[17.0,15.6,14.6,13.8,13.0,11.2],"55-64":[18.4,16.9,15.8,14.9,14.0,11.9],"65+":[20.5,18.8,17.5,16.4,15.4,12.9]},"female":{"18-24":[17.0,15.7,14.7,13.9,13.0,11.0],"25-34":[17.4,16.0,15.0,14.2,13.3,11.1],"35-44":[18.3,16.8,15.8,14.9,14.0,11.8],"45-54":[19.6,18.0,16.9,15.9,14.9,12.6],"55-64":[21.2,19.4,18.2,17.1,16.0,13.5],"65+":[23.6,21.6,20.2,19.0,17.7,15.0]}},"vo2max":{"male":{"18-24":[48,52,56,60,65,82],"25-34":[44,49,54,58,64,82],"35-44":[38,44,50,54,61,76],"45-54":[33,38,44,48,54,70],"55-64":[27,32,37,41,47,62],"65+":[23,27,31,34,38,52]},"female":{"18-24":[37,42,46,50,55,72],"25-34":[33,38,43,46,52,72],"35-44":[28,32,37,41,46,66],"45-54":[25,29,33,36,40,58],"55-64":[22,25,28,30,34,50],"65+":[19,21,24,26,28,42]}},"age_grade":{"open_standard_s":{"1_mile":{"male":227,"female":253},"5k":{"male":769,"female":834}},"factor":{"1_mile":{"male":{"18-24":1.0,"25-34":1.0,"35-44":0.9358,"45-54":0.8664,"55-64":0.797,"65+":0.7196},"female":{"18-24":1.0,"25-34":1.0,"35-44":0.9797,"45-54":0.9082,"55-64":0.8111,"65+":0.7043}},"5k":{"male":{"18-24":1.0,"25-34":1.0,"35-44":0.9545,"45-54":0.8845,"55-64":0.8145,"65+":0.7353},"female":{"18-24":1.0,"25-34":0.9977,"35-44":0.9568,"45-54":0.8689,"55-64":0.7718,"65+":0.665}}},"anchors":[40,50,60,70,80,90]},"bands":[[18,24],[25,34],[35,44],[45,54],[55,64],[65,120]],"longest":{"run":[3,6,10,15,26.2,100],"ride":[10,20,30,45,80,300],"swim":[0.75,1.5,2.5,3.75,6.5,25]}};
  var PERCENTILES = [50, 75, 90, 97, 99.5, 99.99], STAT_AT = [20, 40, 60, 75, 90, 100];
  var BANDS = [[0, "E"], [20, "D"], [40, "C"], [60, "B"], [75, "A"], [90, "S"], [100, "National Level"]];  // stats.RANK_BANDS
  var LIFTS = { "Bench press": ["bench", "bench_bw"], "Back squat": ["squat", "squat_bw"], "Deadlift": ["deadlift", "deadlift_bw"] };
  var RUNS = { Mile: "1_mile", "5K": "5k" }, RUN_M = { "1_mile": 1609.344, "5k": 5000 };
  var STAT_WORD = { STR: "STRENGTH", END: "ENDURANCE", AGI: "AGILITY", SKL: "SKILL" };
  var SEEN_KEY = "hmf-lr-seen", SENT_KEY = "hmf-lr-sent";
  var LUKE_SEEN_KEY = "hmf-rank-seen";  // private.js's, read once so Luke's earlier rank isn't celebrated again

  // --- Scoring: stats.place, Python's round, demo.score's parts ------------------------------------------------------
  function pyRound(x) { var f = Math.floor(x), d = x - f; if (d === 0.5) return f % 2 === 0 ? f : f + 1; return Math.round(x); }
  function place(value, anchors) {
    var lower = anchors[0] > anchors[anchors.length - 1], v = lower ? -value : value, a = lower ? anchors.map(function (x) { return -x; }) : anchors, i, frac;
    if (v <= a[0]) {
      var floor = a[0] - (a[1] - a[0]) * 2; if (!lower) floor = Math.max(0, floor);
      frac = Math.max(0, (v - floor) / (a[0] - floor));
      return { score: pyRound(frac * 20), pct: null };
    }
    for (i = 1; i < a.length; i++) if (v <= a[i]) {
      frac = (v - a[i - 1]) / (a[i] - a[i - 1]);
      return { score: pyRound(STAT_AT[i - 1] + frac * (STAT_AT[i] - STAT_AT[i - 1])), pct: PERCENTILES[i - 1] + frac * (PERCENTILES[i] - PERCENTILES[i - 1]) };
    }
    return { score: pyRound(100 + (v - a[a.length - 1]) / (a[a.length - 1] - a[a.length - 2]) * 10), pct: 100 };
  }
  function bandOf(p) { var n = BANDS[0][1]; BANDS.forEach(function (b) { if (p >= b[0]) n = b[1]; }); return n; }
  function rankIdx(r) { for (var i = 0; i < BANDS.length; i++) if (BANDS[i][1] === r) return i; return -1; }
  function rankWord(r) { return r === "National Level" ? "World class" : r; }
  function hexText(r) { return r === "National Level" ? "W" : r; }
  function ordinal(p) {
    if (p >= 99) return p.toFixed(1) + "th";
    var n = pyRound(p), s = n % 100 >= 10 && n % 100 <= 20 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[n % 10] || "th";
    return n + s;
  }
  function topShown(pct) { var top = 100 - pct; return top >= 1 ? String(Math.max(1, pyRound(top))) : String(Math.max(0.1, Math.round(top * 10) / 10)); }
  function label(G) { return (G.sex === "male" ? "men" : "women") + " " + G.band.replace("-", "\u2013"); }
  // webform.top_line: "Top 22% of men aged 25–34" for a stat value; null below the median.
  function topLine(value, G) {
    if (!G || value < STAT_AT[0]) return null;
    var pct = PERCENTILES[PERCENTILES.length - 1];
    for (var i = 1; i < STAT_AT.length; i++) if (value <= STAT_AT[i]) { var f = (value - STAT_AT[i - 1]) / (STAT_AT[i] - STAT_AT[i - 1]); pct = PERCENTILES[i - 1] + f * (PERCENTILES[i] - PERCENTILES[i - 1]); break; }
    return "Top " + topShown(pct) + "% of " + (G.sex === "male" ? "men" : "women") + " aged " + G.band.replace("-", "\u2013");
  }
  function anchorsOf(m, G) { var t = NORMS[m]; return t && t[G.sex] ? t[G.sex][G.band] : null; }
  function runStandard(d, G) { var ag = NORMS.age_grade; return ag.open_standard_s[d][G.sex] / ag.factor[d][G.sex][G.band]; }
  function est(w, reps) { return reps > 1 ? w * (1 + Math.min(reps, 12) / 30) : w; }
  // One part's score (and percentile, for the parts norms.py has) for a value: what demo.score gives that answer.
  function scorePart(p, v, G, bw) {
    var a;
    if (p.m === "pushups" || p.m === "pullups") a = anchorsOf(p.m, G);
    else if (p.lift) { if (!(bw > 0)) return null; a = anchorsOf(p.lift[1], G); v = v / bw; }  // v: an estimated max in lb
    else if (p.m === "run") return place(runStandard(p.d, G) / v * 100, NORMS.age_grade.anchors);  // v: seconds
    else if (p.m === "longest") { var best = null; Object.keys(v).forEach(function (k) { var x = place(v[k], NORMS.longest[k]); x.k = k; if (!best || x.score > best.score) best = x; }); if (best) best.pct = null; return best; }
    else if (p.m === "vo2") a = anchorsOf("vo2max", G);
    else if (p.m === "jump") a = anchorsOf("broad_jump_in", G);
    else if (p.m === "sprint40") a = anchorsOf("sprint_40yd_s", G);
    else if (p.m === "sprint100") a = anchorsOf("sprint_100m_s", G);
    return a ? place(v, a) : null;
  }
  function statValue(scores) { return scores.length ? Math.max(1, pyRound(scores.reduce(function (t, x) { return t + x; }, 0) / scores.length)) : 0; }
  // demo.score's end: Skill counts only when it helps; power is the average of the ranked stats.
  function powerOf(stats) {
    var sk = stats.filter(function (s) { return s.key === "SKL" && s.scored; })[0];
    var others = stats.filter(function (s) { return s.in_rank && s.key !== "SKL"; }).map(function (s) { return s.value; });
    if (sk) sk.in_rank = !(others.length && sk.value < others.reduce(function (t, x) { return t + x; }, 0) / others.length);
    var ranked = stats.filter(function (s) { return s.in_rank; }).map(function (s) { return s.value; });
    return ranked.length ? pyRound(ranked.reduce(function (t, x) { return t + x; }, 0) / ranked.length) : 1;
  }

  // --- The assessment, as numbers this page can score again --------------------------------------------------------------
  // A part: {name, score, m (measure), v (its answer), lift, d (run distance), ...}. A stat: {key, name, value, in_rank,
  // scored, parts, frozen (can't be scored again here)}. A model: {stats, rank, power, G (age group), certain, bw, exact}.
  var GROUP_RX = /\b(?:for|of) (men|women) (?:aged )?(\d+)(?:[\u2013-](\d+)|\+)/;
  function groupFrom(text) {
    var m = GROUP_RX.exec(String(text || ""));
    if (!m) return null;
    var band = m[3] ? m[2] + "-" + m[3] : m[2] + "+";
    return NORMS.pushups.male[band] ? { sex: m[1] === "men" ? "male" : "female", band: band } : null;
  }
  function num(s) { return parseFloat(s); }
  // The card's own words for each part (demo.score's f-strings) → the answer behind it.
  function readPart(st, x) {
    var n = String(x.name || ""), t = String(x.measured || ""), m;
    var p = { name: n, measured: t, score: null, m: null };
    if (st.key === "SKL") { p.m = "skill"; return p; }
    if (n === "Push-ups" && (m = /^(\d+) in a row$/.exec(t))) { p.m = "pushups"; p.v = +m[1]; return p; }
    if (n === "Pull-ups" && (m = /^(\d+) strict$/.exec(t))) { p.m = "pullups"; p.v = +m[1]; return p; }
    if (LIFTS[n] && (m = /^(?:(\d+(?:\.\d+)?) lb|2 \u00d7 (\d+(?:\.\d+)?) lb dumbbells) \u00d7 (\d+) \u2192 about \d+ lb max = (\d+\.\d\d)\u00d7 bodyweight$/.exec(t))) {
      var w = m[1] ? num(m[1]) : num(m[2]) * 2, reps = +m[3];
      p.m = LIFTS[n][0]; p.lift = LIFTS[n]; p.e = est(w, reps); p.ratio = num(m[4]); return p;
    }
    if ((m = /^(Mile|5K) endurance$/.exec(n)) && (m = /^(?:Mile|5K) in (?:(\d+):)?(\d+):(\d\d) = \d+% age-graded$/.exec(t))) {
      p.m = "run"; p.d = RUNS[/^(Mile|5K)/.exec(n)[1]]; p.v = (m[1] ? +m[1] * 3600 : 0) + +m[2] * 60 + +m[3]; return p;
    }
    if (n === "Distance capacity" && (m = /^Longest (run|ride|swim) in the past year: (\d+(?:\.\d+)?(?:e[-+]?\d+)?) mi$/.exec(t))) { p.m = "longest"; p.v = {}; p.v[m[1]] = num(m[2]); return p; }
    if (n === "Aerobic engine (VO2 max)" && (m = /^Estimated VO2 max (\d+(?:\.\d+)?)/.exec(t))) { p.m = "vo2"; p.v = num(m[1]); return p; }
    if (n === "Broad jump" && (m = /^(\d+) ft (\d+) in$/.exec(t))) { p.m = "jump"; p.v = +m[1] * 12 + +m[2]; return p; }
    if (n === "40-yard sprint" && (m = /^(\d+(?:\.\d+)?) s$/.exec(t))) { p.m = "sprint40"; p.v = num(m[1]); return p; }
    if (n === "100 m sprint" && (m = /^(\d+(?:\.\d+)?) s$/.exec(t))) { p.m = "sprint100"; p.v = num(m[1]); return p; }
    return p;  // m null: unknown words, so this stat can't be scored again here
  }
  // The card read back for one age group: null unless every scored stat and the power come out exactly as on the card.
  function cardModel(r, G, certain) {
    var stats = (r.stats || []).filter(function (s) { return s && s.key !== "VIT"; }).map(function (s) {
      return { key: s.key, name: s.name, value: s.value, in_rank: !!s.in_rank, scored: s.value > 0 && (s.parts || []).length > 0,
        parts: (s.parts || []).map(function (x) { return readPart(s, x); }) };
    });
    // Bodyweight: every lift's "= 0.93× bodyweight" (two decimals) gives a range; the heaviest weight in it (0.1 lb
    // steps) that scores Strength exactly as the card is used, so a raised lift is never scored above the truth.
    var lo = 0, hi = Infinity, lifts = 0;
    stats.forEach(function (s) { s.parts.forEach(function (p) { if (p.lift) { lifts++; lo = Math.max(lo, p.e / (p.ratio + 0.005)); hi = Math.min(hi, p.ratio > 0.005 ? p.e / (p.ratio - 0.005) : Infinity); } }); });
    var bw = null;
    for (var si = 0; si < stats.length; si++) {
      var s = stats[si];
      if (!s.scored) continue;
      if (s.key === "SKL") { s.parts.forEach(function (p) { p.score = s.value; }); continue; }
      if (s.parts.some(function (p) { return !p.m; })) { if (s.in_rank && !certain) return null; s.frozen = true; continue; }
      var hasLift = s.parts.some(function (p) { return p.lift; });
      var tryBw = function (b) {
        var sc = s.parts.map(function (p) { var x = scorePart(p, p.lift ? p.e : p.v, G, b); return x ? x.score : null; });
        return sc.indexOf(null) < 0 && statValue(sc) === s.value ? sc : null;
      };
      var got = null;
      if (hasLift) {
        if (!(hi < Infinity) || hi <= lo) { s.frozen = true; continue; }
        for (var b = Math.floor(hi * 10) / 10; b > lo; b = Math.round((b - 0.1) * 10) / 10) if ((got = tryBw(b))) { bw = b; break; }
      } else got = tryBw(null);
      if (!got) { if (s.in_rank && !certain) return null; s.frozen = true; continue; }  // doesn't add up: not this group, or kept as on the card
      s.parts.forEach(function (p, i) { p.score = got[i]; });
    }
    var check = stats.map(function (s) { return { key: s.key, value: s.value, in_rank: s.in_rank, scored: s.scored }; });
    if (powerOf(check) !== r.power) return null;
    if (!lifts) bw = null;
    return { stats: stats, rank: r.rank, power: r.power, G: G, certain: certain, bw: bw, exact: false };
  }
  // rank_inputs (the Mac's block on the result, or Luke's rank.json): exact scores, answers and bodyweight.
  function exactModel(r, K) {
    if (!K || !Array.isArray(K.stats) || K.rank !== r.rank || K.power !== r.power) return null;
    var G = groupFrom("for " + K.group);
    if (!G) return null;
    var stats = K.stats.filter(function (s) { return s && s.key !== "VIT"; }).map(function (s) {
      var parts = (s.parts || []).map(function (q) {
        var p = { name: q.name, measured: q.measured, score: q.score, m: "fixed" };
        if (q.score == null) return p;
        if (q.measure === "pushups" || q.measure === "pullups") { p.m = q.measure; p.v = q.value; }
        else if (q.measure === "bench" || q.measure === "squat" || q.measure === "deadlift") {
          p.m = q.measure; p.lift = LIFTS[q.name] || [q.measure, q.measure + "_bw"]; p.e = q.value * (K.bodyweight_lb || 0);
        } else if (q.measure === "longest" && q.value && typeof q.value === "object") { p.m = "longest"; p.v = q.value; }
        else {
          var rp = readPart(s, { name: q.name, measured: q.measured });  // a run time: read from its words, scored with the norms
          if (rp.m === "run") { var chk = scorePart(rp, rp.v, G, null); if (chk && chk.score === q.score) { p.m = "run"; p.d = rp.d; p.v = rp.v; } }
        }
        return p;
      });
      return { key: s.key, name: s.name, value: s.value, in_rank: !!s.in_rank, scored: s.value > 0 && parts.length > 0, parts: parts };
    });
    return { stats: stats, rank: r.rank, power: r.power, G: G, certain: true, bw: K.bodyweight_lb > 0 ? K.bodyweight_lb : null, exact: true };
  }
  var modelCache = { key: "", list: null };
  function models(r) {
    var key = JSON.stringify([r.rank, r.power, r.stats, r.rank_inputs ? 1 : 0, g.HMFPrivate && g.HMFPrivate.rank ? g.HMFPrivate.rank.power : 0]);
    if (modelCache.key === key) return modelCache.list;
    var out = [], ex = exactModel(r, r.rank_inputs) || exactModel(r, g.HMFPrivate && g.HMFPrivate.on ? g.HMFPrivate.rank : null);
    if (ex) out = [ex];
    else {
      var G = null;
      (r.stats || []).forEach(function (s) { if (!G) G = groupFrom(s.top); (s.parts || []).forEach(function (x) { if (!G) G = groupFrom(x.percentile); }); });
      if (!G && r.top) G = groupFrom(r.top.line);
      if (G) { var m = cardModel(r, G, true); if (m) out = [m]; }
      else Object.keys(NORMS.pushups.male).forEach(function (band) { ["male", "female"].forEach(function (sex) { var m2 = cardModel(r, { sex: sex, band: band }, false); if (m2) out.push(m2); }); });
    }
    modelCache = { key: key, list: out };
    return out;
  }

  // --- Logged bests ------------------------------------------------------------------------------------------------------
  // Old Safari's private mode throws on every write: a copy in memory keeps this visit from repeating itself (L9).
  // Review 17 (1): localStorage is read every time (another tab of the page shares it); this visit's copy (MEM) is used only
  // for a key whose write failed (full, private mode) or when storage can't be read at all.
  var MEM = {}, MEM_ONLY = {};
  function store(k, v) {
    var t = v == null ? null : JSON.stringify(v); MEM[k] = t;
    try { if (t == null) localStorage.removeItem(k); else localStorage.setItem(k, t); delete MEM_ONLY[k]; } catch (e) { MEM_ONLY[k] = true; }
  }
  function stored(k) {
    var t = null;
    if (MEM_ONLY[k]) t = MEM[k];
    else try { t = localStorage.getItem(k); } catch (e) { t = k in MEM ? MEM[k] : null; }
    try { return JSON.parse(t || "null"); } catch (e) { return null; }
  }
  // Slots are kept per link (HMFLiving.link, set by index.html) and assessment, so wipe(link) takes only that link's (L9).
  // L4 (review 8): which assessment a result is (the script's resKey_): its assessed_at, else a short hash of its rank,
  // power, stat values and measured answers. A stored claim for another assessment (a retest with the same rank and power)
  // is never used.
  function keyOf(r) { return !r || typeof r !== "object" ? "" : r.assessed_at ? String(r.assessed_at) : hashOf(r); }
  function hashOf(r) {
    if (!r || typeof r !== "object") return "";
    var s = [r.rank, r.power].concat((Array.isArray(r.stats) ? r.stats : []).map(function (x) { return (x && x.key) + ":" + (x && x.value) + ":" + ((x && Array.isArray(x.parts)) ? x.parts : []).map(function (p) { return (p && p.measured) || ""; }).join(";"); })).join("|");
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return "h" + h.toString(36);
  }
  // M1 (review 9): a stored key names this result when it's its assessed_at or its content hash (a claim made before the card
  // carried assessed_at still matches it republished with it).
  function keyIs(k, r) { return !!k && !!r && ((!!r.assessed_at && String(k) === String(r.assessed_at)) || String(k) === hashOf(r)); }
  function sameAs(lr, r) { return !!(lr && r && lr.from_power === r.power && lr.from_rank === r.rank && (!lr.from_at || keyIs(lr.from_at, r))); }
  var CUR = null;  // the result compute() is working on (floorsOf)

  function sigOf(r) { return (g.HMFLiving && g.HMFLiving.link || "") + "#" + [r.first_name || "", r.rank, r.power].concat((r.stats || []).map(function (s) { return s.key + s.value; })).join("|"); }
  // Small maps keyed by the assessment (a retest starts afresh; two links on one phone keep their own), at most 3.
  function slot(key, sig) { var all = stored(key) || {}; return all && typeof all === "object" && all[sig] ? all[sig] : null; }
  function setSlot(key, sig, v) {
    var all = stored(key); if (!all || typeof all !== "object" || Array.isArray(all)) all = {};
    delete all[sig]; var keys = Object.keys(all); while (keys.length >= 3) delete all[keys.shift()];
    all[sig] = v; store(key, all);
  }
  var LOWER = { run_1_mile: true, run_5k: true };
  function beats(k, v, than) { return LOWER[k] ? v < than - 1e-9 : v > than + 1e-9; }

  var DAY_MS = 86400000;

  // The confirmed values per measure and day: {k: {"2026-12-28": [{v, at, src, set, from}, … best first, at most 4]}}. A day
  // is one session for the guard.
  function note(obs, k, day, v, at, src, set, from) {
    if (!(v > 0) || !isFinite(v) || !/^\d{4}-\d\d-\d\d$/.test(day || "")) return false;
    var d = obs[k] = obs[k] || {}, list = Array.isArray(d[day]) ? d[day] : [];
    if (list.some(function (o) { return Math.abs(o.v - v) < 1e-9; })) return false;
    list.push({ v: v, at: at || "", src: src || "confirmed", set: set || "", from: from || "m" });
    list.sort(function (a, b) { return beats(k, a.v, b.v) ? -1 : beats(k, b.v, a.v) ? 1 : 0; });
    d[day] = list.slice(0, 4); return true;
  }
  function ymd(t) { var d = new Date(t); return isNaN(d) ? "" : d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // The day a report or log was done: its heading's date ("📋 WORKOUT REPORT · Mon, Dec 28"), in the year it was sent;
  // else the day it was sent.
  function dayOf(m) {
    var h = /(?:REPORT|LOG) \u00b7 [A-Z][a-z]{2}, ([A-Z][a-z]{2}) (\d{1,2})\b/.exec(String(m.text || "")), sent = new Date(m.at);
    if (!h || isNaN(sent)) return ymd(m.at);
    var mo = MONTHS.indexOf(h[1]), best = null;
    if (mo < 0) return ymd(m.at);
    [-1, 0, 1].forEach(function (dy) {  // L1 (review 6): the year that puts the date nearest the send time
      var y = sent.getFullYear() + dy, t = new Date(y, mo, +h[2], 12).getTime(), dd = Math.abs(t - sent.getTime());
      if (!best || dd < best.dd) best = { y: y, dd: dd };
    });
    return best.y + "-" + ("0" + (mo + 1)).slice(-2) + "-" + ("0" + h[2]).slice(-2);
  }

  // Which assessment measure a logged exercise is, from its own name as written (brackets kept), after Coach Tom's
  // prescription or weight at the end ("Bench press 135lb", "Deadlift 1x5 @ 275", "Bench press - 3x5 @ 135", "Conventional
  // deadlift 2x10") and before it ("5 sets till failure", "Max") are taken off. Only these names, so a variant (band, knees,
  // incline, negatives, trap bar, dumbbells, a machine…) never counts. Unsure: it doesn't count. A plain "Squat(s)" is a
  // back squat only when the set carries a load ("squat?").
  // Review round 4: an allowed name at the start, then the end or a number / punctuation / one of Coach Tom's usual words
  // ("Bench press 3x5 RPE 8", "Deadlift top set 1x5", "Pull ups - as many as possible"), so his tails never hide the
  // exercise; whatever follows is still read for variant phrases (VARIANT), on the name and on his full line.
  var NAME_RX = [
    ["pushups", /^(?:strict |standard |regular |full |bodyweight |perfect |shoulder[- ]width )?push[- ]?ups?\b/],
    ["pullups", /^(?:strict |bodyweight |weighted |perfect |full |dead[- ]hang )?pull[- ]?ups?\b/],
    ["bench", /^(?:barbell |bb |flat |flat barbell )?bench(?: press(?:es)?)?\b/],
    ["squat", /^(?:(?:barbell|bb) )?back squats?\b|^(?:barbell|bb) squats?\b/],
    ["squat?", /^squats?\b/],
    ["deadlift", /^(?:barbell |bb |conventional )?deadlifts?\b/]
  ];
  var AFTER = /^(?:$|\s*(?:[\d,:;.\-\u2013\u2014(@\u00d7|/+&]|x\s*\d|x\b|(?:rpe|amrap|max|to|till|until|for|then|with|at|working|work|heavy|top|as|in|each|rest|sets?|reps?|of|from|using|on|keep|focus|slow|controlled|hit|do|light|moderate|easy|hard)\b))/i;
  // Words and phrases that make it another exercise or another load. Phrases, so Coach Tom's cues pass ("hip crease below
  // the knee", "hold the bar close", "hands under shoulders", "chin over the bar", "re-rack safely", "feet flat").
  var VARIANT = new RegExp([
    "\\b(?:on|from|to) (?:your |the |my )?knees?\\b", "\\bknee(?:ling)?[- ]?push", "\\bkneeling\\b", "\\(\\s*knees?\\s*\\)",
    "\\bhands? (?:up )?(?:on|elevated on) (?:a |an |the |your )?(?:bench|box|chair|step|wall|counter|table|couch|bar|ledge|sofa)",
    "\\bfeet (?:up )?(?:on|elevated(?: on)?) (?:a |the |your )?(?:bench|box|chair|step|couch|wall|sofa)", "\\belevat\\w*", "\\bincline\\w*", "\\bdecline\\w*",
    "\\bbands?\\b", "\\bbanded\\b", "\\bresistance\\b", "\\bassist\\w*",
    "\\bkettle ?bells?\\b", "\\bkbs?\\b", "\\bdumb?bells?\\b", "\\bdbs?\\b", "\\bsand ?bags?\\b", "\\bsmith\\b", "\\bmachines?\\b",
    "\\b(?:trap|hex|safety|ss|swiss|cambered) ?bar\\b", "\\btrap\\b", "\\bhex\\b", "\\bplates?\\b", "\\bvests?\\b", "\\bmed(?:icine)? ?balls?\\b", "\\bbackpack\\b",
    "\\bnegatives?\\b", "\\beccentrics? only\\b", "\\beccentric (?:pull|push|chin)", "\\bjump(?:ing)?\\b", "\\bkip(?:ping)?\\b", "\\bpartials?\\b", "\\bhalf (?:reps?|squats?|range|push)", "\\bdeficit\\b",
    "\\bbox (?:squats?|jumps?|pistols?)", "\\bsumo\\b", "\\bromanian\\b", "\\brdls?\\b", "\\bstiff[- ]leg", "\\bsingle[- ](?:leg|arm)", "\\bone[- ](?:arm|leg)", "\\barcher\\b", "\\brings?\\b", "\\baustralian\\b", "\\binverted\\b",
    "\\bgoblet\\b", "\\bfront squats?\\b", "\\bzercher\\b", "\\bhack\\b", "\\bjefferson\\b", "\\bsuitcase\\b", "\\bsplit squats?\\b", "\\bbulgarian\\b", "\\bpistols?\\b", "\\blandmine\\b",
    "\\bclose[- ]grip\\b", "\\bwide[- ]grip\\b", "\\bneutral[- ]grip\\b", "\\bdiamond\\b", "\\bchin[- ]?ups?\\b", "\\bscap\\w*", "\\bwall (?:push|squats?|sits?)", "\\bchairs?\\b", "\\bcounter (?:push|tops?)",
    "\\btotal\\b", "\\brack pulls?\\b", "\\bblock pulls?\\b", "\\bpin (?:press|squats?)", "\\bfloor press\\b", "\\btactical\\b", "\\bhindu\\b", "\\bair squats?\\b", "\\bbodyweight squats?\\b",
    // Review 5 (H1): an alternative offered makes the whole line not count ("Pull ups 3x8 (or lat pulldown)", "if needed").
    "\\bor\\b", "\\bsub(?:stitute|s)?\\b", "\\binstead\\b", "\\bif you can(?:no|')t\\b", "\\bif (?:needed|necessary|required)\\b", "\\bmodified\\b", "\\bok\\)", "\\b(?:are|is) (?:ok|fine)\\b",
    "\\blat pull ?downs?\\b", "\\bpull ?downs?\\b", "\\bleg press(?:es)?\\b",
    // M4: partial range or another movement.
    "\\bfrom (?:the )?(?:blocks?|pins?|boxes?)\\b", "\\b(?:half|quarter|1/2|1/4)[- ]depth\\b", "\\bto a (?:high |low )?box\\b", "\\bboards?\\b", "\\bchains?\\b", "\\baccommodating\\b"
  ].join("|"), "i");
  function norm(t) { return String(t || "").replace(/^\s*[A-H]\d\s*[.:)\-]?\s+/, "").replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim().toLowerCase(); }
  function measureOf(name) {
    var n = norm(name);
    if (VARIANT.test(n)) return "";
    n = n.replace(/^(?:\d+\s+sets?\s+(?:(?:till|to)\s+(?:complete\s+)?failure|of\s+max)\s+|max(?:imum)?(?:\s+effort)?\s+|(?:amrap|max)\s*:\s*)/, "").trim();
    for (var i = 0; i < NAME_RX.length; i++) { var m = NAME_RX[i][1].exec(n); if (m && AFTER.test(n.slice(m[0].length))) return NAME_RX[i][0]; }
    return "";
  }

  // A logged item's sets, read strictly: [{w: added lb (0 for none), r}], or null when anything is unclear. Reps
  // ("12, 10 reps", "1 rep", "✓, 12 reps"), "135 lb × 5, 5; 25, 25", "bodyweight × 8", with " · RIR …" after. A decimal comma
  // in a weight is read as a point ("102,5 kg"). A weight group that can't be read is left out; a negative weight is an
  // assisted set and is left out.
  var REPS = /^(?:\d+|\u2713)(?:,\s*(?:\d+|\u2713))*$/;
  var BW = 0;  // the bodyweight in lb for this compute (the assessment's, or the newest check-in's)
  function setsOf(did) {
    var segs = String(did || "").replace(/\u00a0/g, " ").split(" \u00b7 ");
    if (!segs[0] || segs.slice(1).some(function (x) { return !/^RIR [\d+\u2013\-, ]+$/.test(x.trim()); })) return null;
    var main = segs[0].trim().replace(/(\d),(\d{1,2})(?=\s*(?:kg|lb)\b)/g, "$1.$2").replace(/\s+(?:reps?|done)$/, ""), out = [];
    var reps = function (t, w, u) { t.split(/,\s*/).forEach(function (x) { if (/^\d+$/.test(x)) out.push({ w: w, r: +x, u: u || "" }); }); };
    if (REPS.test(main)) { reps(main, 0); return out; }
    if (!/\u00d7/.test(main)) return null;
    main.split(/;\s*/).forEach(function (gp) {
      gp = gp.trim();
      var m = /^(bodyweight|\d+(?:\.\d+)?)\s*(lb|kg)?\s*\u00d7\s*(\d+(?:,\s*\d+)*)$/.exec(gp);
      if (!m) { if (REPS.test(gp)) reps(gp, 0); return; }  // a negative (assisted) or unreadable weight: left out
      if (m[1] !== "bodyweight" && !m[2]) return;  // a weight with no unit: unsure
      reps(m[3], m[1] === "bodyweight" ? 0 : parseFloat(m[1]) * (m[2] === "kg" ? 2.2046 : 1), m[2]);
    });
    return out;
  }

  // Report lines: "1. Name | did | …" → [{name, did}].
  function itemsOf(text) {
    return String(text || "").split("\n").map(function (l) { return /^\d+\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
      var p = m[1].split(/\s*\|\s*/); return { name: p[0], did: p[1] || "" };
    });
  }
  // Only text shaped exactly as the client page writes a report (its heading first, then numbered "name | did | …" lines and
  // its own Sleep / Before / After / Overall lines), never chat that mentions one; a report an update replaced is left out.
  var HEAD = /^\ud83d\udccb WORKOUT REPORT \u00b7 [A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}(?: \u00b7 [^\n]+)?$/;
  var LINES = /^(?:\d+\. [^|\n]+ \| [^\n]*|Sleep: [^\n]*|Energy: [^\n]*|Before: "[^\n]*"|After: "[^\n]*"|Overall: [^\n]*)$/;
  function shaped(t) {
    var l = String(t || "").split("\n");
    if (!HEAD.test(l[0] || "")) return false;
    for (var j = 1; j < l.length; j++) if (l[j].trim() && !LINES.test(l[j])) return false;
    return true;
  }
  function latest(msgs) {
    var list = (msgs || []).filter(function (m) { return m && m.from === "client" && shaped(String(m.text || "")); }), gone = {};
    list.forEach(function (m) { if (m.replaces) gone[String(m.replaces)] = true; });
    return list.filter(function (m) { return !gone[String(m.id)]; });
  }
  // Is private.js on for this very assessment (Luke's own link, his rank.json for it)?
  function lukeFor(r) { var P = g.HMFPrivate; return !!(P && P.on && P.rank && r && P.rank.rank === r.rank && P.rank.power === r.power); }
  // The day the assessment was scored (the result's assessed_at from the Mac), if the result says.
  function sinceOf(r) { var t = r && (r.assessed_at || r.scored_at); return t ? ymd(t) : ""; }

  // --- The evidence: bests the client confirmed (review 14) ---------------------------------------------------------------
  // YES_KEY, per link and assessment: {list: [{id, k, v, day, at, src ("set" | "report" | "manual"), set, undone}], asked:
  // [{k, day, v, a ("yes" | "no")}]}. Answers are kept by measure, day and value (review 15): a question is already answered
  // when an answer on that day or a later one was for that value or more. A Yes claims after SETTLE_MS (a day); until then
  // it can be undone.
  var YES_KEY = "hmf-lr-yes", SETTLE_MS = DAY_MS, ASK_PER_VISIT = 2, VISIT_MS = 30 * 60000, VISIT_KEY = "hmf-lr-visit";
  // Review 16 (L1): the visit (questions asked, when the last was, and those put off with Escape) is kept per link and
  // assessment, so a reload doesn't start a new one; it ends 30 minutes after its last question.
  function visitOf(r) { var v = slot(VISIT_KEY, sigOf(r)); return v && Date.now() - (v.at || 0) <= VISIT_MS ? { n: v.n || 0, at: v.at || 0, later: Array.isArray(v.later) ? v.later : [] } : { n: 0, at: 0, later: [] }; }
  // Review 17 (5): report questions only right after the page loads or a report is sent (HMFLiving.reportSent, index.html),
  // never in the middle of a workout; each answer keeps the window open for the next one.
  // Review 18 (3): the page-load window is skipped while a workout is going (HMFLiving.busy, index.html: resume.js's today,
  // or a set ticked in the last 90 minutes), so a reload mid-workout asks nothing. "Not now" waits for the next report sent.
  var REPORT_WINDOW_MS = 2 * 60000, reportsUntil = Date.now() + REPORT_WINDOW_MS, windowFrom = "load", LATER_KEY = "hmf-lr-later";
  function reportSent() { reportsUntil = Date.now() + REPORT_WINDOW_MS; windowFrom = "sent"; store(LATER_KEY, null); }
  function reportsOpen() {
    if (Date.now() > reportsUntil) return false;
    if (windowFrom === "load" && typeof g.HMFLiving.busy === "function") { try { if (g.HMFLiving.busy()) return false; } catch (e) {} }
    return true;
  }
  function putOff(r) { var l = slot(LATER_KEY, sigOf(r)); return Array.isArray(l) ? l : []; }
  function saveVisit(r, v) { setSlot(VISIT_KEY, sigOf(r), { n: v.n, at: v.at, later: v.later.slice(-20) }); }
  function yesOf(sig) { var s = slot(YES_KEY, sig) || {}; return { list: Array.isArray(s.list) ? s.list : [], asked: Array.isArray(s.asked) ? s.asked : [] }; }
  function saveYes(sig, Y) { setSlot(YES_KEY, sig, { list: Y.list.slice(-300), asked: Y.asked.slice(-300) }); }
  // The confirmed bests as sessions (one per day per measure) for the guard; settled: only those older than SETTLE_MS.
  function obsOf(r, settled) {
    var Y = yesOf(sigOf(r)), since = sinceOf(r), obs = {}, now = Date.now();
    Y.list.forEach(function (y) {
      if (!y || y.undone || !(y.v > 0) || (since && y.day < since)) return;
      if (settled && !(now - Date.parse(y.at) > SETTLE_MS)) return;
      note(obs, y.k, y.day, y.v, y.at, y.src === "auto" ? "counted" : "confirmed", y.set || "", "m");
    });
    return obs;
  }
  var MEASURE_WORD = { pushups: "push-ups", pullups: "pull-ups", bench: "Bench press", squat: "Back squat", deadlift: "Deadlift" };
  // A logged item → a candidate {k, v, set, u} (push-ups / pull-ups: most reps in a set; a lift: its best estimated max in
  // lb, a plain "Squats" only with the empty bar's 45 lb or more; u: the unit it was typed in), or null.
  // Review 15 (L2): a timed, rounds or interval version ("Push-ups 3 x 30 sec", "5 rounds", "EMOM", "40 on, 20 off") isn't
  // reps in one set, so it's never asked about.
  var TIMED_NAME = /\d\s*(s|secs?|seconds?|mins?|minutes?|rounds?|m|km|mi)\b|\b(emom|amrap|tabata|intervals?|hold|for time)\b|\bon\b[^a-z]*\d*[^a-z]*\boff\b/i;
  function bestOf(name, did) {
    var k = measureOf(name), sets = k && !TIMED_NAME.test(String(name || "")) ? setsOf(did) : null, best = null;
    if (!sets || !sets.length) return null;
    if (k === "pushups" || k === "pullups") {
      sets.forEach(function (x) { if (x.r > 0 && x.r <= 300 && (!best || x.r > best.v)) best = { k: k, v: x.r, set: x.w > 0 ? Math.round(x.w) + " lb added" : "" }; });
      return best;
    }
    var minW = k === "squat?" ? 45 : 0; if (k === "squat?") k = "squat";
    sets.forEach(function (x) { if (x.w > 0 && x.w >= minW && x.r > 0 && x.r <= 30) { var e = est(x.w, x.r), shown = x.u === "kg" ? Math.round(x.w / 2.2046 * 2) / 2 : Math.round(x.w * 2) / 2; if (!best || e > best.v) best = { k: k, v: e, u: x.u || "lb", set: shown + " " + (x.u || "lb") + " \u00d7 " + x.r }; } });
    return best;
  }
  // What the guard has accepted per measure (the confirmed values it took, not a jump still held back), with the
  // assessment's answers and the scale's caps (review 15, M2).
  // A lift's max is read as a share of a heavier check-in body weight (withCheckin), so values here are in those terms;
  // f turns a max lifted now into them (1 without a heavier check-in).
  function standing(r) {
    var M = models(r)[0]; if (!M) return null;
    var bs = basesOf(M), ci = checkinBw(), B = accepted(withCheckin(obsOf(r, false), M, ci), bs.bases, bs.scorer, bs.caps);
    var f = ci && M.bw > 0 && ci.lb > M.bw && Date.now() >= Date.parse(ci.at) ? M.bw / ci.lb : 1;
    return { bases: bs.bases, caps: bs.caps, B: B, f: f, scorer: bs.scorer, names: bs.names, assumed: bs.assumed, F: floorsOf(M).F };
  }
  // Review 16 (L2): a value whose part score is no more than the script already holds for that part (from another device's
  // claim) changes nothing.
  function floored(S, k, v) { var fl = S.F[S.names[k]]; return fl != null && S.scorer(k, v) <= fl; }
  function effOf(S, k, v) { return /^(bench|squat|deadlift)$/.test(k) ? v * S.f : v; }
  function bestIn(S, k) { var b = S.bases[k]; if (b == null) return null; if (S.B[k] && (LOWER[k] ? S.B[k].v < b : S.B[k].v > b)) b = S.B[k].v; return b; }
  // The best known for a measure, as a max lifted today would have to beat it (lifts: over a heavier check-in), or null.
  function knownBest(r, k) { var S = standing(r), b = S ? bestIn(S, k) : null; return b == null ? null : effOf(S, k, 1) === 1 ? b : b / S.f; }
  // Answered already: a No that day or later for this value or more (review 16, L5: a held Yes covers only its own value,
  // so a lower one the guard can take is still asked), or any answer for exactly this value that day.
  // Review 17 (2, 3): a No hides a value no higher than its own only when that value came from the same report or set, or
  // already existed when the No was given; on a later day, only a firm No (not an Undo, not from a report since replaced)
  // does, so a value is asked then only when it beats the highest such No. Anything logged after the No on the same day
  // (a corrected report) is asked.
  function answered(r, c, replaced) {
    replaced = replaced || replacedIn(last.msgs);
    var cAt = Date.parse(c.at || "") || Date.now();
    return yesOf(sigOf(r)).asked.some(function (a) {
      if (!a || a.k !== c.k) return false;
      if (a.day === c.day && Math.abs(a.v - c.v) < 1e-9) return true;  // this value that day: answered either way
      if (a.a !== "no" || !(c.v <= a.v + 1e-9)) return false;
      if (c.mid && a.mid && c.mid === a.mid) return true;
      if (cAt <= (Date.parse(a.at || "") || 0)) return true;
      return c.day > a.day && !a.undo && !(a.mid && replaced[a.mid]);
    });
  }
  function replacedIn(msgs) { var o = {}; (msgs || []).forEach(function (m) { if (m && m.replaces) o[String(m.replaces)] = true; }); return o; }
  function askable(r, c, S, replaced) {
    var since = sinceOf(r); if (since && c.day && c.day < since && autoOn()) return false;  // review 1 (L3): a workout from before the assessment (flag off: as before)
    S = S || standing(r); var b = S ? bestIn(S, c.k) : null; if (b == null) return false;
    var v = effOf(S, c.k, c.v), cap = S.caps ? S.caps[c.k] : null;
    if (cap != null && v > cap + 1e-9) return false;  // past the top of the scale (world class): a slip, never asked
    return v > b + 1e-9 && !floored(S, c.k, v) && !answered(r, c, replaced);
  }
  function candId(c) { return c.k + ":" + c.day + ":" + Math.round(c.v * 10); }
  // Likely new bests in this phone's own latest reports since the assessment (review 15, M4: never a report another device
  // sent; index.html's HMFLiving.mine), not answered yet: per measure only the highest (the newest of equals).
  function reportCandidates(r, msgs) {
    var since = sinceOf(r), top = {}, mine = typeof g.HMFLiving.mine === "function" ? g.HMFLiving.mine : function () { return true; };
    var S = standing(r), later = visitOf(r).later.concat(putOff(r)), replaced = replacedIn(msgs);
    latest(msgs).forEach(function (m) {
      var d = dayOf(m); if ((since && d < since) || !mine(m)) return;
      itemsOf(m.text).forEach(function (it) {
        var b = bestOf(it.name, it.did); if (!b) return;
        b.day = d; b.src = "report"; b.name = it.name; b.id = candId(b); b.mid = String(m.id || m.at || ""); b.at = String(m.at || "");
        // Review 16 (M1): only candidates that can still be asked compete for the top of their measure.
        if (later.indexOf(b.id) !== -1 || !askable(r, b, S, replaced)) return;
        var t = top[b.k]; if (!t || b.v > t.v + 1e-9 || (Math.abs(b.v - t.v) < 1e-9 && b.day > t.day)) top[b.k] = b;
      });
    });
    return Object.keys(top).map(function (k) { return top[k]; });
  }

  // The typo guard (Luke, 28 Dec 2026; review rounds 1 and 2). A logged value counts when it's within a plausible step of
  // the best before it (the best accepted, else the assessment answer): push-ups and pull-ups +50% or +5 reps, whichever is
  // more; a lift's estimated max +25%; a distance +50%; a mile or 5K time 20% faster. Further than that, it counts only once
  // a later session (another day) reaches it too, at the lower of the two; a jump of 2.2× or more (a unit slip: kg for lb)
  // needs a third. A part's score rises at most 15 points a session; each later session at or just below that level raises
  // it again, up to that session's own score. (Review 14: every value here is one the client confirmed.)
  var SESSION_RISE = 15, UNIT_SLIP = 2.2;
  function within(k, best, v) {
    if (k === "pushups" || k === "pullups") return v <= Math.max(best * 1.5, best + 5) + 1e-9;
    if (/^longest_/.test(k)) return v <= best * 1.5 + 1e-9;
    if (LOWER[k]) return v >= best * 0.8 - 1e-9;
    return v <= best * 1.25 + 1e-9;  // a lift's estimated max
  }
  function ratio(k, v, best) { return best > 0 ? (LOWER[k] ? best / v : v / best) : Infinity; }
  // days: one list per session, oldest first, each best first. score(v): the part's score for a value. Worked out afresh
  // from every session each time. → {v, at, src, set, sc (the score reached so far, when below the value's own)} or null.
  function guard(k, base, days, score) {
    var best = base, cap = null, hit = null, pend = [];
    var now = function () { return cap != null ? cap : score(best); };
    days.forEach(function (vals0) {
      var vals = vals0.slice().sort(function (a, b) { return beats(k, a.v, b.v) ? -1 : beats(k, b.v, a.v) ? 1 : 0; }), o = vals[0];
      if (!o) return;
      var start = now();  // L1: at most one take a session, from the score it started at
      if (!beats(k, o.v, best)) {  // another session at or below the level reached: the score may rise toward this one's
        if (cap != null) { var mine = Math.min(score(o.v), score(best)); if (mine > cap) { cap = Math.min(mine, cap + SESSION_RISE); hit = Object.assign({}, hit); if (cap >= score(best)) { cap = null; delete hit.sc; } else hit.sc = cap; } }
        return;
      }
      var pick = null;
      if (within(k, best, o.v)) pick = o;
      else {
        // Sessions at or beyond a value: this one and the furthest ones held back before it (two in all; three for 2.2×).
        var far = pend.slice().sort(function (a, b) { return beats(k, a.v, b.v) ? -1 : beats(k, b.v, a.v) ? 1 : 0; });
        var level = function (n) { if (far.length < n) return null; var x = far[n - 1]; return beats(k, o.v, x.v) ? x : o; };
        var two = level(1), three = level(2);
        if (two && ratio(k, two.v, best) < UNIT_SLIP) pick = { v: two.v, at: o.at, src: o.src, set: two.set, disp: two.disp };
        else if (three) pick = { v: three.v, at: o.at, src: o.src, set: three.set, disp: three.disp };
        pend.push(o);
        // Or a plausible value from the same session (a slip in one set, the real number in another), the best of them.
        vals.slice(1).forEach(function (x) { if (beats(k, x.v, best) && within(k, best, x.v) && (!pick || beats(k, x.v, pick.v))) pick = x; });
      }
      if (!pick || !beats(k, pick.v, best)) return;
      var sc = score(pick.v);
      hit = { v: pick.v, at: pick.at, src: pick.src, set: pick.set };
      if (pick.disp != null) hit.disp = pick.disp;  // auto-count review 5 (L2): the lift as it was lifted (a heavier check-in)
      if (sc > start + SESSION_RISE) hit.sc = start + SESSION_RISE;
      best = pick.v; cap = hit.sc != null ? hit.sc : null;
    });
    return hit;
  }
  // The accepted best per measure for this assessment's answers (bases).
  function accepted(obs, bases, scorer, caps) {
    var B = {};
    Object.keys(bases).forEach(function (k) {
      // L10: a value past the top of the scale (world class) is a typing slip, left out before the guard looks at anything.
      var ok = function (o) { return !caps || caps[k] == null || (LOWER[k] ? o.v >= caps[k] : o.v <= caps[k]); };
      var list = Object.keys(obs[k] || {}).sort().map(function (d) { return obs[k][d].filter(ok); }).filter(function (l) { return l.length; });
      var got = guard(k, bases[k], list, function (v) { return scorer(k, v); });
      if (got) B[k] = got;
    });
    return B;
  }
  // The newest check-in's body weight in lb, if it has one (L7: lifts are divided by it when it's heavier).
  function checkinBw() {
    var ci = g.HMFTom && g.HMFTom.state && g.HMFTom.state.checkin, best = null;
    ((ci && ci.recent) || []).forEach(function (c) {
      var a = (c && c.answers || []).filter(function (x) { return x && (String(x.id) === "weight" || (x.kind === "number" && /weight/i.test(String(x.q || "")))); })[0];
      var v = a && Number(a.a), lb = v > 0 ? v * (a.unit === "kg" ? 2.2046 : 1) : 0;
      if (lb >= 70 && lb <= 600 && (!best || String(c.at) > best.at)) best = { at: String(c.at), lb: lb };
    });
    return best;
  }
  // L1 (review 5): a heavier check-in body weight applies to lifts logged on or after that check-in only (their max is read
  // as a share of it), so it never lowers a stat already shown from earlier workouts. disp keeps the max as lifted.
  function withCheckin(obs, M, ci) {
    if (!ci || !(M.bw > 0) || !(ci.lb > M.bw)) return obs;
    var since = Date.parse(ci.at), out = {};
    Object.keys(obs).forEach(function (k) {
      out[k] = {};
      Object.keys(obs[k]).forEach(function (d) {
        // L4 (review 6): by the time each was logged, not the day.
        out[k][d] = /^(bench|squat|deadlift)$/.test(k) ? obs[k][d].map(function (o) { return Date.parse(o.at) >= since ? Object.assign({}, o, { v: o.v * M.bw / ci.lb, disp: o.v }) : o; }) : obs[k][d];
      });
    });
    return out;
  }
  // What each measure is compared with first: the assessment's answer (a distance never given: its 50th-percentile mark),
  // and how a value scores for that part.
  function basesOf(M) {
    var b = {}, parts = {}, names = {}, assumed = {};  // names: each measure's "STAT|part" (the script's floors); assumed: no logged value
    M.stats.forEach(function (s) { if (!s.frozen) s.parts.forEach(function (p) {
      if (p.score == null) return;
      var nm = s.key + "|" + p.name;
      if (p.m === "pushups" || p.m === "pullups") { b[p.m] = p.v; parts[p.m] = p; names[p.m] = nm; }
      else if (p.lift && p.e > 0) { b[p.m] = p.e; parts[p.m] = p; names[p.m] = nm; }
      else if (p.m === "run") { b["run_" + p.d] = p.v; parts["run_" + p.d] = p; names["run_" + p.d] = nm; }
      else if (p.m === "longest") ["run", "ride", "swim"].forEach(function (k) { b["longest_" + k] = p.v[k] || NORMS.longest[k][0]; parts["longest_" + k] = k; names["longest_" + k] = nm; if (!p.v[k]) assumed["longest_" + k] = true; });
    }); });
    var scorer = function (k, v) {
      var p = parts[k];
      if (typeof p === "string") return place(v, NORMS.longest[p]).score;
      var x = p ? scorePart(p, v, M.G, M.bw) : null;
      return x ? x.score : 0;
    };
    // The top of each scale (world class, the 99.99th mark): a lift's max at that times bodyweight, a run time at 100% age-graded.
    var caps = {};
    Object.keys(parts).forEach(function (k) {
      var p = parts[k], a;
      if (typeof p === "string") caps[k] = NORMS.longest[p][5];
      else if (p.m === "pushups" || p.m === "pullups") { a = anchorsOf(p.m, M.G); if (a) caps[k] = a[5]; }
      else if (p.lift) { a = anchorsOf(p.lift[1], M.G); if (a && M.bw > 0) caps[k] = a[5] * M.bw; }
      else if (p.m === "run") caps[k] = runStandard(p.d, M.G);
    });
    return { bases: b, scorer: scorer, caps: caps, names: names, assumed: assumed };
  }

  // --- The living rank ---------------------------------------------------------------------------------------------------
  function day(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
  function clock(s) { s = Math.round(s); var hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (hh ? hh + ":" + (mm < 10 ? "0" : "") : "") + mm + ":" + (ss < 10 ? "0" : "") + ss; }
  function miles(v) { return String(Math.round(v * 10) / 10); }
  // The best logged value that beats this part's answer, as the part's measure wants it, or null. Values past the
  // world-class end of the scale are taken as a typing slip and left out.
  function better(p, B, M) {
    var x, cap;
    if (p.m === "pushups" || p.m === "pullups") { x = B[p.m]; cap = anchorsOf(p.m, M.G); return x && x.v > p.v && (!cap || x.v <= cap[5]) ? { v: x.v, from: x } : null; }
    if (p.lift) { x = B[p.m]; cap = anchorsOf(p.lift[1], M.G); return x && M.bw > 0 && x.v > p.e + 1e-9 && (!cap || x.v / M.bw <= cap[5]) ? { v: x.v, from: x } : null; }
    if (p.m === "run") { x = B["run_" + p.d]; return x && x.v < p.v && runStandard(p.d, M.G) / x.v * 100 <= 100 ? { v: x.v, from: x } : null; }
    if (p.m === "longest") {
      var v = {}, any = null;
      Object.keys(p.v).forEach(function (k) { v[k] = p.v[k]; });
      ["run", "ride", "swim"].forEach(function (k) {
        var y = B["longest_" + k]; if (!y || !(y.v > (v[k] || 0)) || y.v > NORMS.longest[k][5]) return;
        v[k] = y.v; var sc = place(y.v, NORMS.longest[k]).score;
        if (!any || sc > any.sc) any = { k: k, v: y.v, from: y, sc: sc };
      });
      return any ? { v: v, from: any.from, k: any.k, mi: any.v } : null;
    }
    return null;
  }
  // The feedback words for one improved measure: "Pull-ups: 8 → 10".
  function shownValue(p, v, M) {
    if (p.m === "pushups" || p.m === "pullups") return String(v);
    if (p.lift) return "about " + Math.round(v) + " lb max";
    if (p.m === "run") return clock(v);
    return "";
  }
  function measuredNow(p, nb) {
    var when = nb.from && nb.from.at ? " (" + (nb.from.src === "counted" ? "counted " : "confirmed ") + day(nb.from.at) + ")" : "";  // counted: an auto best
    if (p.m === "pushups") return nb.v + " in a row" + when;
    if (p.m === "pullups") return nb.v + " strict" + when;
    if (p.lift) return (nb.from.set ? nb.from.set + " \u2192 " : "") + "about " + Math.round(nb.from.disp || nb.v) + " lb max" + when;
    if (p.m === "run") return (p.d === "5k" ? "5K" : "Mile") + " in " + clock(nb.v) + when;
    if (p.m === "longest") return "Longest " + nb.k + ": " + miles(nb.mi) + " mi" + when;
    return p.measured;
  }
  // M2 (review 7): the part scores the script took for this assessment (its stored claim's changes). Claimed progress
  // stays even when the report behind it is no longer in what the phone reads; new progress above it still shows.
  // M3 (review 8): Strength and Endurance only (the stats logs raise), and never past the stat value the script holds, so a
  // floor keeps what was taken and adds nothing.
  var FLOOR_KEYS = { STR: true, END: true };
  function floorsOf(M) {
    var lr = g.HMFTom && g.HMFTom.state && g.HMFTom.state.living, F = {}, held = {};
    if (!lr || !sameAs(lr, CUR || { rank: M.rank, power: M.power }) || lr.from_power !== M.power || lr.from_rank !== M.rank || !Array.isArray(lr.changes)) return { F: F, held: held };
    (lr.stats || []).forEach(function (x) { if (x && FLOOR_KEYS[x.key] && typeof x.value === "number") held[x.key] = x.value; });
    lr.changes.forEach(function (c) {
      if (c && FLOOR_KEYS[c.stat] && c.stat in held && typeof c.to === "number" && c.to > 0 && c.to <= 100 && c.part) { var k = c.stat + "|" + c.part; if (!(F[k] >= c.to)) F[k] = c.to; }
    });
    return { F: F, held: held };
  }
  function run(M, B) {
    var changes = [], moved = [], FH = floorsOf(M), F = FH.F;
    var stats = M.stats.map(function (s) {
      var out = { key: s.key, name: s.name, value: s.value, in_rank: s.in_rank, scored: s.scored, changed: false, parts: [] };
      // M2 (review 9): the floors are capped on their own (the stat from floors alone is at most what the script holds), then
      // each part is the higher of its evidence and its floor, so gains in different exercises still add up.
      var cap = 100;
      if (s.key in FH.held && !s.frozen) {
        var fo = function (c) { return statValue(s.parts.map(function (p) { var f = F[s.key + "|" + p.name]; return p.score == null ? null : Math.max(p.score, f ? Math.min(f, c) : 0); }).filter(function (x) { return x != null; })); };
        while (cap > 0 && fo(cap) > Math.max(FH.held[s.key], s.value)) cap--;
      }
      out.parts = s.parts.map(function (p) {
        var q = part(s, p);
        var fl = F[s.key + "|" + p.name]; if (fl > cap) fl = cap;
        if (fl > q.score && p.score != null && !s.frozen) {
          if (!q.changed) q.measured = "Updated from logged workouts";
          else changes = changes.filter(function (c) { return !(c.stat === s.key && c.part === p.name); });
          q = Object.assign({}, q, { score: fl, changed: true, floored: true });
          changes.push({ stat: s.key, part: p.name, from: p.score, to: fl, text: p.name + ": " + q.measured });
        }
        return q;
      });
      function part(s, p) {
        var q = { name: p.name, score: p.score, m: p.m, measured: p.measured, changed: false };
        if (s.frozen || p.score == null) return q;
        var nb = better(p, B, M);
        if (!nb) return q;
        var pl = scorePart(p, nb.v, M.G, M.bw);
        if (!pl) return q;
        if (nb.from && nb.from.sc != null && pl.score > nb.from.sc) pl = { score: nb.from.sc, pct: pl.pct, k: pl.k };  // at most 15 a session
        var was = p.lift ? p.e : p.m === "longest" ? p.v[nb.k] || null : p.v;
        moved.push({ stat: s.key, part: p.name, m: p.m, lift: !!p.lift, from: was, to: nb.v, pct: pl.pct, k: nb.k, mi: nb.mi,
          fromText: shownValue(p, was, M), toText: shownValue(p, nb.from && nb.from.disp || nb.v, M) });
        q.measured = measuredNow(p, nb);
        if (pl.score > p.score) {
          q.score = pl.score; q.changed = true; q.pct = pl.pct;
          changes.push({ stat: s.key, part: p.name, from: p.score, to: pl.score, text: (p.m === "longest" ? "" : p.name + ": ") + q.measured });
        }
        return q;
      }
      if (out.parts.some(function (q) { return q.changed; })) {
        out.value = Math.max(s.value, statValue(out.parts.map(function (q) { return q.score; }).filter(function (x) { return x != null; })));
        out.changed = out.value > s.value;
      }
      return out;
    });
    var power = changes.length ? Math.max(M.power, powerOf(stats)) : M.power;
    var rank = bandOf(power); if (rankIdx(rank) < rankIdx(M.rank)) rank = M.rank;
    var nx = BANDS.filter(function (b) { return b[0] > power; })[0];
    return { from: M.rank, to: rank, power0: M.power, power: power, G: M.G, certain: M.certain, exact: M.exact, stats: stats, changes: changes, moved: moved,
      next: nx ? { rank: nx[1], power: nx[0] } : null, group: label(M.G) };
  }
  // The script's flag decides, for Luke's devices too ('luke' turns it on for his link only).
  function on() { return ON && !!(g.HMFTom && g.HMFTom.on && g.HMFTom.on("living_rank")); }

  // L for a result, or null (off, no rank, or a card this page can't score again).
  function compute(r) {
    if (!on() || !r || !r.rank || typeof r.power !== "number" || r.friend === true) return null;
    var list = models(r);
    if (!list.length) return null;
    CUR = r;
    var ci = checkinBw();
    BW = Math.max(list[0].bw || 0, ci ? ci.lb : 0);
    var obs = obsOf(r, false), set = obsOf(r, true), best = null, settled = null;
    list.forEach(function (M) {
      var bs = basesOf(M), L = run(M, accepted(withCheckin(obs, M, ci), bs.bases, bs.scorer, bs.caps)), Ls = run(M, accepted(withCheckin(set, M, ci), bs.bases, bs.scorer, bs.caps));
      if (!best || L.power < best.power) best = L;  // several groups fit: the lowest
      if (!settled || Ls.power < settled.power) settled = Ls;
    });
    if (list.length > 1) { best.certain = false; best.moved.forEach(function (x) { x.pct = null; }); }
    best.settled = settled;  // what the claim may send: Yeses older than SETTLE_MS (a day)
    best.key = settled.key = keyOf(r);  // rank_up's from_at (the assessment's key)
    return best;
  }

  // The page's result with the living rank: rank, power, next rank, and each raised stat (value, letter, parts).
  function result(r, msgs) {
    var L = compute(r, msgs);
    if (!L || !L.changes.length) return r;
    var by = {}; L.stats.forEach(function (s) { by[s.key] = s; });
    var stats = (r.stats || []).map(function (x) {
      var s = by[x.key]; if (!s) return x;
      var o = Object.assign({}, x, { in_rank: s.scored ? s.in_rank : x.in_rank });
      if (!s.changed && !s.parts.some(function (q) { return q.changed; })) return o;
      var pb = {}; s.parts.forEach(function (q) { pb[q.name] = q; });
      o.parts = (x.parts || []).map(function (p) {
        var q = pb[p.name];
        if (!q || !q.changed) return p;
        var norm = q.m === "pushups" || q.m === "pullups" || q.m === "run" || /^(bench|squat|deadlift)$/.test(q.m);
        return Object.assign({}, p, { measured: q.measured, raised: true,
          percentile: norm && L.certain && q.pct != null && q.pct < 100 ? "about the " + ordinal(q.pct) + " percentile" + (q.m === "run" ? ", age-graded" : "") + " for " + L.group : q.pct === 100 && norm && L.certain ? "world class for " + L.group : null });
      });
      if (s.changed) { o.value = s.value; o.rank = bandOf(s.value); o.next = null; o.raised = true; o.top = L.certain && /^(STR|END|AGI)$/.test(x.key) ? topLine(s.value, L.G) : null; }
      return o;
    });
    var out = Object.assign({}, r, { rank: L.to, power: L.power, stats: stats, next_rank: L.next, living: L });
    if (r.top) {  // the headline, as webform.result_card: the measured stats together if above the median, else the best one
      var meas = stats.filter(function (s) { return /^(STR|END|AGI)$/.test(s.key) && s.in_rank; });
      if (!L.certain || !meas.length) out.top = null;
      else {
        var all = topLine(meas.reduce(function (t, s) { return t + s.value; }, 0) / meas.length, L.G), bestS = meas.reduce(function (a, s) { return s.value > a.value ? s : a; }, meas[0]);
        out.top = all && meas.length > 1 ? { line: all, what: "overall" } : topLine(bestS.value, L.G) ? { line: topLine(bestS.value, L.G), what: bestS.name } : null;
      }
    }
    return out;
  }

  // --- The moment: what just went up, said once ----------------------------------------------------------------------------
  var cssDone = false;
  function css() {
    if (cssDone || !document.createElement) return; cssDone = true;
    var st = document.createElement("style");
    st.textContent = [
      ".lr-moment { position: fixed; left: 50%; bottom: 84px; bottom: calc(env(safe-area-inset-bottom, 0px) + 84px); transform: translateX(-50%); z-index: 75; width: calc(100vw - 24px); max-width: 420px; box-sizing: border-box; padding: 12px 14px; background: #0b1224; border: 2px solid var(--gold); box-shadow: 0 8px 28px rgba(0,0,0,.55); color: var(--text); text-align: left; cursor: pointer; animation: lr-in .3s ease-out; }",
      ".lr-moment p { margin: 0; font: 600 15px/1.45 var(--body); } .lr-moment p + p { margin-top: 6px; }",
      ".lr-moment .lr-stat { font: 900 13px/1.4 var(--wide); letter-spacing: .08em; color: var(--gold); } .lr-moment .lr-stat b { color: var(--done); }",
      ".lr-cele { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 200; display: flex; padding: 20px; overflow-y: auto; -webkit-overflow-scrolling: touch; background: rgba(3,5,11,.84); animation: lr-fade .25s ease-out; }",
      ".lr-card { position: relative; width: 100%; max-width: 360px; box-sizing: border-box; margin: auto; padding: 22px 18px 18px; border: 2px solid var(--gold); background: #0b1224; text-align: center; overflow: hidden; }",
      ".lr-kick { margin: 0; font: 900 14px var(--wide); letter-spacing: .3em; color: var(--gold); }",
      ".lr-big { display: flex; justify-content: center; align-items: center; gap: 14px; margin: 14px 0 8px; }",
      ".lr-hex { display: inline-flex; align-items: center; justify-content: center; width: 64px; height: 72px; -webkit-clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: var(--frame-dim); color: var(--text); font: 900 34px var(--wide); }",
      ".lr-hex.new { background: var(--gold); color: #03050b; animation: lr-pop .7s cubic-bezier(.2,1.6,.4,1) .2s both; } .lr-arrow { color: var(--gold); font: 800 28px var(--body); }",
      ".lr-line { margin: 0 0 8px; font: 800 18px var(--body); color: var(--text); }",
      ".lr-why { margin: 0 0 8px; padding: 0; list-style: none; font: 500 13px/1.5 var(--body); color: var(--muted); } .lr-why li::before { content: '\\25B2  '; color: var(--done); }",
      ".lr-small { margin: 0 0 12px; font: 500 12px/1.4 var(--body); color: var(--muted); }",
      ".lr-btns { display: grid; gap: 8px; } .lr-btns button { min-height: 44px; } .lr-btns .lr-go { background: var(--gold); color: #03050b; font-weight: 800; }",
      ".lr-now { margin: 0 0 4px; font: 500 15px/1.45 var(--body); color: var(--muted); } .lr-now b { color: var(--gold); font: 800 17px var(--body); }",
      ".lr-list { margin: 0; padding: 0; list-style: none; } .lr-list li { display: grid; gap: 2px; padding: 8px 0; border-top: 1px solid var(--frame-dim); }",
      ".lr-list b { font: 700 14px var(--body); color: var(--text); } .lr-list span { font: 500 13px/1.4 var(--body); color: var(--muted); } .lr-list small { font: 600 12px var(--mono); color: var(--ice); }",
      ".lr-list li.up span { color: var(--done); }",
      ".lr-undo li { grid-template-columns: 1fr auto; align-items: center; } .lr-undo-b { min-height: 44px; min-width: 44px; padding: 0 12px; }",
      ".lr-log select, .lr-log .lr-in { min-height: 44px; margin: 0 6px 6px 0; font: 500 16px var(--body); } .lr-log .lr-in { width: 6.5em; } .lr-fields { display: inline; } .lr-msg { margin: 6px 0 0; }",
      "@keyframes lr-in { from { opacity: 0; transform: translate(-50%, 16px); } to { opacity: 1; transform: translate(-50%, 0); } }",
      "@keyframes lr-pop { 0% { transform: scale(.2) rotate(-30deg); } 100% { transform: scale(1) rotate(0); } }",
      "@keyframes lr-fade { from { opacity: 0; } to { opacity: 1; } }",
      "@media (prefers-reduced-motion: reduce) { .lr-moment, .lr-cele, .lr-hex.new { animation: none !important; } }"
    ].join("\n");
    document.head.appendChild(st);
  }
  // (a) "Pull-ups: 8 → 10 · now top 15% for your age": a percentile only for the measures norms.py has, from the 50th.
  // was: the best this phone last said (else the assessment's answer).
  function measureLine(x, certain, was) {
    if (x.m === "longest") { var w = was != null ? was : x.from; return "Longest " + x.k + ": " + (w ? miles(w) + " \u2192 " : "") + miles(x.mi) + " mi"; }
    var pctTxt = certain && x.pct != null ? (x.pct >= 100 ? " \u00b7 now world class for your age" : " \u00b7 now top " + topShown(x.pct) + "% for your age") : "";
    return x.part + ": " + (was != null ? shownValue({ m: x.m, lift: x.lift }, was) : x.fromText) + " \u2192 " + x.toText + pctTxt;
  }
  // (b) "STRENGTH WENT UP · STR 34 → 36"
  function statLine(key, from, to) { return (STAT_WORD[key] || key) + " WENT UP \u00b7 " + key + " " + from + " \u2192 " + to; }
  // What the assessment itself said: every logged best above it is news.
  function seenFrom(r) {
    var st = {}; (r.stats || []).forEach(function (s) { st[s.key] = s.value; });
    return { rank: r.rank, power: r.power, stats: st, vals: {}, at: r.assessed_at || undefined };
  }
  function valKey(x) { return x.m === "longest" ? "longest_" + x.k : x.m === "run" ? "run" : x.m; }

  var last = { h: null, r: null, msgs: null, opts: null }, showing = false, claimBusy = 0, asking = null;
  // After a redraw: asks about a report's likely new best (one at a time), says anything that went up since this phone last
  // said so, and sends a higher settled rank to the script.
  function notice(h, r, msgs, opts) {
    last = { h: h, r: r, msgs: msgs, opts: opts || {} };
    var L = compute(r);
    if (!L) return null;
    var sig = sigOf(r), seen = slot(SEEN_KEY, sig);
    if (seen && seen.seeded) {  // review 6 (L3): kept by an auto-count before the script answered; on its answer, its rank joins
      if (!(g.HMFTom && g.HMFTom.state && g.HMFTom.state.fresh)) return L;
      var lr1 = g.HMFTom.state.living; delete seen.seeded;
      if (sameAs(lr1, r) && rankIdx(lr1.rank) > rankIdx(seen.rank)) { seen.rank = lr1.rank; seen.power = Math.max(seen.power || 0, lr1.power); (lr1.stats || []).forEach(function (x) { if (x && x.key && x.value > (seen.stats[x.key] || 0)) seen.stats[x.key] = x.value; }); }
      setSlot(SEEN_KEY, sig, seen);
    }
    if (!seen) {
      // First time on this phone for this assessment: wait for the script's own answer (a rank claimed on another device
      // isn't celebrated again here, nor Luke's earlier banner on his link).
      if (!(g.HMFTom && g.HMFTom.state && g.HMFTom.state.fresh)) return L;
      var lr = g.HMFTom.state.living, lukeSeen = lukeFor(r) ? stored(LUKE_SEEN_KEY) : null;
      seen = seenFrom(r);
      if (typeof lukeSeen === "string" && rankIdx(lukeSeen) > rankIdx(r.rank)) seen.rank = lukeSeen;
      if (sameAs(lr, r) && rankIdx(lr.rank) > rankIdx(seen.rank)) {
        seen.rank = lr.rank; seen.power = lr.power; (lr.stats || []).forEach(function (x) { if (x && x.key && x.value > (seen.stats[x.key] || 0)) seen.stats[x.key] = x.value; });
      }
      var known = L.power <= (seen.power || 0) && L.stats.every(function (x) { return !(x.value > (seen.stats[x.key] || 0)); });
      if (known || (rankIdx(seen.rank) >= rankIdx(L.to) && seen.rank !== r.rank && !sameAs(lr, r))) seen = snapshot(L);
      setSlot(SEEN_KEY, sig, seen);
    }
    claim(r, L, sig);
    var lines = [], statMoves = [];
    L.moved.forEach(function (x) {
      var k = valKey(x), was = seen.vals[k], now = x.m === "longest" ? x.mi : x.to;
      var beats = was == null ? true : x.m === "run" ? now < was - 1e-9 : now > was + 1e-9;
      if (beats) lines.push(measureLine(x, L.certain, was));
    });
    L.stats.forEach(function (s) { var was = seen.stats[s.key]; if (s.scored && was != null && s.value > was) statMoves.push({ key: s.key, from: was, to: s.value }); });
    var up = rankIdx(L.to) > rankIdx(seen.rank);
    if (asking && offPage(asking.box)) asking = null;  // review 16 (L3): its dialog went (a redraw): not asking any more
    if (showing || asking || typeof document === "undefined" || !document.body) return L;
    if (lines.length || statMoves.length || up) {
      var seenRank = seen.rank;
      setSlot(SEEN_KEY, sig, snapshot(L));
      showing = true;
      setTimeout(function () {
        try { css(); if (up) celebrate(h, seenRank, L, lines, statMoves, opts || {}); else moment(h, lines, statMoves); } catch (e) {}
        showing = false;
      }, 0);
      if (up) return L;  // the celebration first; a next question waits for the next redraw (a moment is only a toast)
    }
    // Review 15 (M3): at most ASK_PER_VISIT (2) questions about reports per visit (a visit ends 30 minutes after its last
    // question, as the app's web view can stay open for days); a live set always asks.
    var vis = visitOf(r), c = vis.n < ASK_PER_VISIT && reportsOpen() ? reportCandidates(r, msgs)[0] : null;
    if (c && ask(h, r, c)) { vis.n++; vis.at = Date.now(); saveVisit(r, vis); }
    return L;
  }

  function snapshot(L) {
    var vals = {}, st = {};
    L.moved.forEach(function (x) { vals[valKey(x)] = x.m === "longest" ? x.mi : x.to; });
    L.stats.forEach(function (s) { st[s.key] = s.value; });
    return { rank: L.to, power: L.power, stats: st, vals: vals, at: last.r && last.r.assessed_at || undefined };
  }
  function moment(h, lines, statMoves) {
    var old = document.querySelector(".lr-moment"); if (old && old.remove) old.remove();
    var kids = lines.slice(0, 3).map(function (t) { return h("p", { text: t }); }).concat(statMoves.slice(0, 3).map(function (m) {
      return h("p", { class: "lr-stat" }, [statLine(m.key, m.from, m.to).replace(/ \d+$/, " "), h("b", { text: String(m.to) })]); }));
    var box = h("div", { class: "lr-moment", role: "status", "aria-live": "polite", onclick: function () { if (box.remove) box.remove(); } }, kids);
    document.body.appendChild(box);
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } catch (e) {}
    setTimeout(function () { try { if (box.remove) box.remove(); } catch (e) {} }, 6500);
    return box;
  }
  // (c) "You ranked up: C → B", with the share card when there's hero art.
  function celebrate(h, from, L, lines, statMoves, opts) {
    var old = document.querySelector(".lr-cele:not(.lr-ask)"); if (old && old.remove) old.remove();  // review 16 (L3): never the question
    // Review 18 (4): Escape closes it and focus goes back where it was, as for the question.
    var back = { back: document.activeElement || null }, close = function () { if (box.remove) box.remove(); refocus(back); };
    var why = lines.concat(statMoves.map(function (m) { return statLine(m.key, m.from, m.to); })).slice(0, 5);
    var btns = [h("button", { type: "button", class: "btn lr-go", text: opts.share ? "Share your new rank" : "See your hero card", onclick: function () { close(); if (opts.open) opts.open(!!opts.share); } }),
      h("button", { type: "button", class: "btn", text: "Close", onclick: close })];
    // An auto-counted best that ranked up (review 1, M3): Undo here too (and under YOUR RANK for a day).
    var pu = pendingUndo; pendingUndo = null;
    if (pu) btns.push(h("button", { type: "button", class: "btn lr-undo-b", text: "Undo", "aria-label": "Undo: " + pu.text, onclick: function () { close(); undo(pu.id); } }));
    var box = h("div", { class: "lr-cele", role: "dialog", "aria-modal": "true", "aria-label": "Rank up",
      onkeydown: function (e) { if (e && (e.key === "Escape" || e.key === "Esc" || e.keyCode === 27)) { if (e.preventDefault) e.preventDefault(); close(); } } }, [h("div", { class: "lr-card" }, [
      h("p", { class: "lr-kick", text: "RANK UP" }),
      h("div", { class: "lr-big" }, [h("span", { class: "lr-hex", text: hexText(from) }), h("span", { class: "lr-arrow", text: "\u2192" }), h("span", { class: "lr-hex new", text: hexText(L.to) })]),
      h("p", { class: "lr-line", text: "You ranked up: " + rankWord(from) + " \u2192 " + rankWord(L.to) }),
      h("p", { class: "lr-small", text: (L.to === "National Level" ? "World class hero" : L.to + "-rank hero") + " \u00b7 power " + L.power + ". Updated from logged workouts. Once it's saved, your rank never goes down." }),
      why.length ? h("ul", { class: "lr-why" }, why.map(function (t) { return h("li", { text: t }); })) : null,
      h("div", { class: "lr-btns" }, btns)])]);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    box.lrClose = close;  // index.html's Android back button
    document.body.appendChild(box);
    try { if (navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]); } catch (e) {}
    setTimeout(function () { try { var b = box.querySelector("button"); if (b) b.focus(); } catch (e) {} }, 50);
    return box;
  }
  // rank_up: whenever the power beats what the script holds (and what this phone last sent), so every device and Coach
  // Tom's dashboard show it. The script works the letter out from the power itself.
  // After a failed send it waits 5 minutes, then 10, 20, 40, at most 60. Only an answer marked final (the script's real
  // refusals) ends it for that power; busy, an error or "switched off" is tried again later (M5, L1).
  // dry (review 9): only whether it would send now. M1 (review 9): a claim the script took (taken) that it no longer gives
  // back for this assessment (its row went, or the card changed) is sent again: the SENT slot starts afresh (SEEN doesn't).
  function claim(r, L0, sig, dry) {
    var L = L0.settled || L0;  // only what's settled (Yeses older than a day) is claimed
    if (!g.HMFLiving.onClaim) return false;
    var lr = g.HMFTom && g.HMFTom.state && g.HMFTom.state.living, same = sameAs(lr, r), held = {};
    (r.stats || []).forEach(function (x) { held[x.key] = x.value; });
    if (same) (lr.stats || []).forEach(function (x) { if (x && x.value > (held[x.key] || 0)) held[x.key] = x.value; });
    // Review 15 (L7): a rise in Strength or Endurance is claimed even when the power stays the same.
    var rises = function (st) { return L.stats.some(function (x) { return (x.key === "STR" || x.key === "END") && x.value > (st[x.key] || 0); }); };
    if (!(L.power > Math.max(r.power, same ? lr.power : 0)) && !rises(held)) return false;
    var sent = slot(SENT_KEY, sig) || {}, now = Date.now();
    if (sent.taken && !same && g.HMFTom && g.HMFTom.state && g.HMFTom.state.fresh && !claimBusy) { sent = {}; if (!dry) setSlot(SENT_KEY, sig, sent); }
    var both = {}; Object.keys(held).forEach(function (k) { both[k] = Math.max(held[k] || 0, (sent.st || {})[k] || 0); });
    // Review 17 (7): until the weekly band limit's date (capUntil, the script's next_band_at) the power can't rise, so only a
    // Strength or Endurance rise is sent (a day after the last accepted claim, as always).
    var capped = sent.capUntil && now < sent.capUntil;
    if ((capped || sent.power >= L.power) && !rises(both)) return false;
    if (sent.next && now < sent.next) return false;
    if (claimBusy && now - claimBusy < 60000) return false;
    if (dry) return true;
    claimBusy = now;
    var done = function (final, power, nextAt, taken, rst) {
      claimBusy = 0;
      var st = {}; (Array.isArray(rst) ? rst : L.stats).forEach(function (x) { if (x && (x.key === "STR" || x.key === "END")) st[x.key] = x.value; });  // what the script took
      // Accepted: the next claim a day later (the script takes one a day); next_band_at is kept apart as capUntil (review 17).
      if (final) setSlot(SENT_KEY, sig, { power: Math.max(power || 0, sent.power || 0), st: st, at: new Date(now).toISOString(), next: now + (taken ? DAY_MS : 60000),
        capUntil: nextAt > now ? nextAt : 0, taken: !!taken || !!sent.taken });
      else {  // review 16 (L4): what was taken stays (power, st, taken); a "later" waits until the script's retry_at
        var fails = (sent.fails || 0) + 1, back = now + Math.min(60, 5 * Math.pow(2, fails - 1)) * 60000;
        setSlot(SENT_KEY, sig, Object.assign({}, sent, { fails: fails, next: Math.max(back, nextAt > now && nextAt < now + 8 * DAY_MS ? nextAt : 0) }));
      }
    };
    try {
      var p = g.HMFLiving.onClaim(L);
      if (p && typeof p.then === "function") p.then(function (reply) {
        if (!reply || typeof reply !== "object") return done(false);
        // Taken: what the script holds now (a big rise is taken a band at a time, so a lower answer is sent again later).
        // L3 (review 6): held for the weekly band limit: wait until next_band_at.
        if (reply.ok) return done(true, reply.living_rank && typeof reply.living_rank.power === "number" && reply.living_rank.power < L.power ? reply.living_rank.power : L.power, Date.parse(reply.next_band_at || "") || 0, sameAs(reply.living_rank, r), reply.living_rank && reply.living_rank.stats);
        if (reply.final) return done(true, L.power);  // a real refusal (stale, a claim it won't take): final for this power
        done(false, 0, reply.later ? Date.parse(reply.retry_at || "") || 0 : 0);  // busy, an error, switched off for now (L1), or one a day: try again later
      }, function () { done(false); });
      else done(true, L.power);
    } catch (e) { done(false); }
    return true;
  }
  // --- Asking: "New best? … Count it toward your rank?" ----------------------------------------------------------------------
  function askText(c) {
    if (c.k === "pushups" || c.k === "pullups") return { q: c.v + " " + MEASURE_WORD[c.k] + " in one set" + (c.set ? " (" + c.set + ")" : "") + ".", yes: "Yes, one set, good form" };
    if (/^longest_/.test(c.k)) return { q: "Longest " + c.k.slice(8) + ": " + miles(c.v) + " mi.", yes: "Yes, that's right" };
    var kg = c.u === "kg";  // review 15 (L6): the max in the unit it was typed in
    return { q: MEASURE_WORD[c.k] + ": " + c.set + " (about " + Math.round(kg ? c.v / 2.2046 : c.v) + (kg ? " kg" : " lb") + " max).", yes: "Yes, good form" };
  }
  // The question, as a dialog; answer(true / false) is what its buttons do (and what tests call).
  function offPage(b) {
    if (!b) return false;
    if (typeof b.isConnected === "boolean") return !b.isConnected;
    return !!(document.body && document.body.contains && !document.body.contains(b));
  }
  // Review 16 (L7): labelled by the question and described by the small text; focus starts on the question and goes back
  // where it was on close; Escape closes it as "later" (not an answer: it's asked again on a later visit).
  var askSeq = 0;
  function ask(h, r, c) {
    if (asking && offPage(asking.box)) asking = null;
    if (asking || typeof document === "undefined" || !document.body || !h) return null;
    asking = { r: r, c: c, back: document.activeElement || null };
    css();
    var id = "lr-ask-" + (++askSeq), t = askText(c), close = function () { if (box.remove) box.remove(); };
    var q = h("p", { class: "lr-line", id: id + "-q", tabindex: "-1", text: t.q });
    var box = h("div", { class: "lr-cele lr-ask", role: "dialog", "aria-modal": "true", "aria-labelledby": id + "-q", "aria-describedby": id + "-d",
      onkeydown: function (e) { if (e && (e.key === "Escape" || e.key === "Esc" || e.keyCode === 27)) { if (e.preventDefault) e.preventDefault(); later(); } } }, [h("div", { class: "lr-card" }, [
      h("p", { class: "lr-kick", text: "NEW BEST?" }),
      q,
      h("p", { class: "lr-small", id: id + "-d", text: autoOn() ? "Count it toward your rank? Your assessment was your own numbers too; you can undo it within a day." : "Count it toward your rank? Your assessment was your own numbers too; only a Yes counts, and you can undo it within a day." }),
      h("div", { class: "lr-btns" }, [h("button", { type: "button", class: "btn lr-go", text: t.yes, onclick: function () { close(); answer(true); } }),
        h("button", { type: "button", class: "btn", text: "No", onclick: function () { close(); answer(false); } }),
        h("button", { type: "button", class: "btn lr-later", text: "Not now", onclick: function () { close(); later(); } })])])]);  // review 17: unsure, not a No
    asking.box = box;
    document.body.appendChild(box);
    setTimeout(function () { try { if (q.focus) q.focus(); } catch (e) {} }, 50);
    return c;
  }
  function refocus(a) { try { if (a && a.back && a.back.focus && !offPage(a.back)) a.back.focus(); } catch (e) {} }
  // index.html's Android back button: closes an open question ("Not now") or celebration; false when neither is open.
  function back() {
    if (asking && !offPage(asking.box)) return later();
    var c = typeof document !== "undefined" && document.querySelector ? document.querySelector(".lr-cele:not(.lr-ask)") : null;
    if (c) { if (typeof c.lrClose === "function") c.lrClose(); else if (c.remove) c.remove(); return true; }
    return false;
  }
  // Escape: closed for now, not answered. A report's question waits for a later visit; a set's isn't asked again this time.
  function later() {
    var a = asking; if (!a) return false;
    asking = null;
    if (a.box && a.box.remove) try { a.box.remove(); } catch (e) {}
    var v = visitOf(a.r); if (!v.at) v.at = Date.now(); saveVisit(a.r, v);  // review 20: put off until the next report, not the visit
    var po = putOff(a.r); if (po.indexOf(a.c.id) === -1) po.push(a.c.id); setSlot(LATER_KEY, sigOf(a.r), po.slice(-30));  // until the next report is sent
    refocus(a);
    return true;
  }
  function answer(yes) {
    var a = asking; if (!a) return false;
    asking = null;
    if (a.box && a.box.remove) try { a.box.remove(); } catch (e) {}
    refocus(a);
    if (a.c.src === "report" && Date.now() <= reportsUntil) reportsUntil = Date.now() + REPORT_WINDOW_MS;
    var c = a.c, rec = record(a.r, c, yes);
    // Review 15 (L1), 16: only when the guard really held it back (what it accepted didn't move): it counts once another
    // day confirms it. A rise held to 15 points a day still moved, so it isn't "held".
    if (rec.held && last.h && document.body) { css(); moment(last.h, [heldText(a.r, c, rec.S)], []); }
    redrawNow();
    return true;
  }
  function redrawNow() {
    if (typeof g.HMFLiving.redraw === "function") try { g.HMFLiving.redraw(); } catch (e) {}
    else if (last.r) notice(last.h, last.r, last.msgs, last.opts);
  }
  // An answer kept (by measure, day and value, review 15; its report or set and when, 17), and for a Yes the confirmed best
  // (src: "set", "report", "manual" or "auto"). → {id, held, S}: held when the guard didn't take it (yet).
  function record(r, c, yes) {
    var S0 = yes ? standing(r) : null, sig = sigOf(r), Y = yesOf(sig), day = c.day || ymd(Date.now()), now = new Date().toISOString(), id = "";
    Y.asked.push({ k: c.k, day: day, v: c.v, a: yes ? "yes" : "no", mid: c.mid || "", at: now, src: c.src || "" });
    if (yes) {
      id = candId({ k: c.k, day: day, v: c.v }) + ":" + Date.now();
      var item = { id: id, k: c.k, v: c.v, day: day, at: now, src: c.src || "set", set: c.set || "" };
      if (c.card) item.card = String(c.card).slice(0, 200);  // the plan card it came from (an auto best: review 2, M2)
      if (c.line != null) item.line = String(c.line).slice(0, 300);  // its untagged source line (review 3, M4)
      Y.list.push(item);
    }
    saveYes(sig, Y);
    var S = yes ? standing(r) : null;
    return { id: id, S: S, held: !!(yes && S && S0 && JSON.stringify(S.B[c.k] || null) === JSON.stringify(S0.B[c.k] || null)) };
  }

  // --- Counting without the question (29 Dec 2026, approved by Luke that day; flag living_auto) ---------------------------
  // A small new best typed in the plan card's set boxes counts at once, with a banner and Undo (within a day, as any Yes).
  // All of these must hold, else it asks as before:
  //   1. it comes from boxes the client typed (not filled by the tick: autoW / autoR; not Tom's or last time's numbers);
  //   2. the card's move is exactly the plain measure (STRICT: no weighted, assisted, banded or other variant);
  //   3. the unit is the box's own (reps, or a lift's lb / kg from the card's switch; check-in weight rules as always);
  //   4. a small step above the best the guard accepted: at most AUTO_REPS (2) more reps for push-ups and pull-ups, at most
  //      AUTO_PCT (10%) on a lift's estimated max (and on a distance or a time, which no set box gives today, so they ask);
  //      within every guard limit and cap (the guard takes it whole, no 15-a-day cap), not a single filled row of a
  //      multi-set card, not 0 or blank, not one the client undid before.
  var AUTO = true, AUTO_REPS = 2, AUTO_PCT = 0.10;
  var ALT_WORDS = /\b(?:bands?|banded|assist\w*|knees?|kneeling|if (?:needed|you need|necessary)|negatives?|eccentrics?|incline|easier|regress\w*|scale\w*|modif\w*|instead)\b/i;
  function autoOn() { return AUTO && on() && !!(g.HMFTom && g.HMFTom.on && g.HMFTom.on("living_auto")); }
  var STRICT = [
    ["pushups", /^(?:strict |standard |regular |bodyweight )?push[- ]?ups?$/],
    ["pullups", /^(?:strict |bodyweight )?pull[- ]?ups?$/],
    ["bench", /^(?:barbell |bb |flat |flat barbell )?bench press(?:es)?$/],
    ["squat", /^(?:barbell |bb )?back squats?$/],
    ["deadlift", /^(?:barbell |bb |conventional )?deadlifts?$/]
  ];
  // Review 1 (H1): Coach Tom's whole line (plancards.js passes it): without its A1 label it must be exactly the strict name,
  // optionally followed by a plain prescription ("3x8", "3 x max", "3 sets of 8", "@ 225", "at 60 kg"). Anything more (a
  // band "if needed", a cue, another bar) and it asks.
  var PRESC = "(?:\\d+\\s*[x\\u00d7]\\s*(?:\\d+(?:\\s*-\\s*\\d+)?|max|amrap)(?:\\s*reps?)?|\\d+\\s+sets?\\s+of\\s+(?:\\d+(?:\\s*-\\s*\\d+)?|max)(?:\\s*reps?)?)";
  var LOAD = "(?:\\s*(?:@|at)\\s*\\d+(?:\\.\\d+)?\\s*(?:lbs?|kgs?)?)";
  function strictLine(line, k) {
    var n = norm(line).replace(/[\s.]+$/, "");
    if (!n || VARIANT.test(n)) return false;
    for (var i = 0; i < STRICT.length; i++) {
      if (STRICT[i][0] !== k) continue;
      var nm = STRICT[i][1].source.replace(/^\^/, "").replace(/\$$/, "");
      if (new RegExp("^" + nm + "(?:[\\s,:\\-\\u2013]+" + PRESC + LOAD + "?|" + LOAD + ")?$").test(n)) return true;
    }
    return false;
  }
  // Review 5 (L1): the card's name may keep Tom's plain prescription or load ("Bench press 3x5 @ 135"): the same strict
  // pattern as his whole line.
  function strictOf(name) {
    for (var i = 0; i < STRICT.length; i++) if (strictLine(name, STRICT[i][0])) return measureOf(name) === STRICT[i][0] ? STRICT[i][0] : "";
    return "";
  }

  // The guard, with this value added: does it take it whole (its own value, no 15-points-a-day cap)?
  function wouldTake(r, c) {
    var M = models(r)[0]; if (!M) return false;
    var bs = basesOf(M), ci = checkinBw(), obs = obsOf(r, false), now = new Date().toISOString();
    note(obs, c.k, c.day, c.v, now, "confirmed", c.set || "", "m");
    var B = accepted(withCheckin(obs, M, ci), bs.bases, bs.scorer, bs.caps), got = B[c.k], S = standing(r);
    return !!(got && S && Math.abs(got.v - effOf(S, c.k, c.v)) < 1e-6 && got.sc == null);
  }
  // → "" when it may count at once, else why not (for the tests).
  function autoWhy(r, c, info) {
    if (!autoOn()) return "flag";
    var since = sinceOf(r); if (since && c.day < since) return "before the assessment";  // review 1 (L3)
    if (!info || info.src !== "boxes") return "source";
    if (!info.typed) return "not typed";
    if (strictOf(info.name) !== c.k || !strictLine(info.line || info.name, c.k)) return "variant";
    // Review 2 (M3): split off a longer line of Tom's, or part of a superset or block: it asks.
    if (info.grouped) return "variant";
    // Review 6: a draft-week tag on the card asks (M1); so does a note under it that offers an easier or other version (L1).
    if (info.tag && String(info.tag).trim()) return "variant";
    if (info.next && (VARIANT.test(norm(info.next)) || ALT_WORDS.test(info.next))) return "variant";
    if (info.prev && (VARIANT.test(norm(info.prev)) || ALT_WORDS.test(info.prev))) return "variant";  // a heading above it ("Band-assisted day")
    if (info.source && norm(info.source).replace(/[\s.]+$/, "") !== norm(info.line || info.name).replace(/[\s.]+$/, "")) return "variant";
    if ((c.k === "pushups" || c.k === "pullups") && c.set) return "weighted";
    if (/^(bench|squat|deadlift)$/.test(c.k) && !/^(lb|kg)$/.test(c.u || "")) return "unit";
    if (info.one) return "one";
    if (!(c.v > 0)) return "blank";
    var S = standing(r), b = S ? bestIn(S, c.k) : null; if (b == null) return "not scored";
    if (!askable(r, c, S)) return "not askable";
    var mine = yesOf(sigOf(r)).list;
    if (mine.some(function (y) { return y && y.undone && !y.edited && y.k === c.k && y.v >= c.v - 1e-9; })) return "undone before";  // any source (review 2, L5)
    var v = effOf(S, c.k, c.v);
    if (c.k === "pushups" || c.k === "pullups" ? v - b > AUTO_REPS + 1e-9 : (v - b) / b > AUTO_PCT + 1e-9) return "step";
    if (!within(c.k, b, v)) return "guard";
    if (!wouldTake(r, c)) return "guard";
    // Review 1 (L2): one auto-count per measure per day; any further new best that day asks.
    if (mine.some(function (y) { return y && y.src === "auto" && y.k === c.k && y.day === c.day && !y.edited; })) return "one a day";
    return "";
  }
  // Counts it now: the Yes (src "auto" or "manual"), the banner with Undo, and what this phone has said moves on (a rank-up
  // still celebrates once, on the redraw).
  function countNow(r, c) {
    var L0 = compute(r), S0 = standing(r), from = S0 ? bestIn(S0, c.k) : null, real = !!(S0 && (S0.B[c.k] || !S0.assumed[c.k]));
    var rec = record(r, c, true), sig = sigOf(r);
    if (rec.held) { if (last.h && document.body) { css(); moment(last.h, [heldText(r, c, rec.S)], []); } setTimeout(redrawNow, 0); return rec; }
    var L1 = compute(r), seen = slot(SEEN_KEY, sig), up = !!(L1 && rankIdx(L1.to) > rankIdx(seen ? seen.rank : L0 ? L0.to : r.rank));  // review 3 (M1): against what this phone has said
    var shownFrom = !real || from == null ? null : rec.S && rec.S.f < 1 && /^(bench|squat|deadlift)$/.test(c.k) ? from / rec.S.f : from;
    var text = "New best! " + autoWords(c, shownFrom) + " " + movedText(L0, L1);
    // Review 6 (L3): no record yet of what this phone has said (the script hasn't answered this visit): one is kept, marked
    // seeded, so the same best isn't announced again once it answers (a rank-up still celebrates once, with its reasons).
    if (!seen && L0) { seen = snapshot(up ? L0 : L1); seen.rank = L0.to; seen.seeded = true; setSlot(SEEN_KEY, sig, seen); }
    if (up) pendingUndo = { id: rec.id, text: text };  // review 1 (M3): a rank-up celebrates (with its reasons) and offers Undo there
    else {
      if (L1 && seen) { var sn = snapshot(L1); sn.rank = seen.rank; if (seen.seeded) sn.seeded = true; setSlot(SEEN_KEY, sig, sn); }  // the banner is the moment
      if (last.h && document.body) { css(); autoBanner(last.h, text, rec.id); }
    }
    setTimeout(redrawNow, 0);  // review 1 (L1): never inside the plan card's own tick
    return rec;
  }
  var pendingUndo = null;
  // Review 1 (M1): what actually moved: the rank letter, else the power, else a stat.
  var STAT_SAY = { STR: "Strength", END: "Endurance", AGI: "Agility", SKL: "Skill" };  // review 2 (L4): not STAT_WORD (the stat lines' own)
  function movedText(L0, L1) {
    if (!L0 || !L1) return "It counts toward your rank.";
    if (rankIdx(L1.to) > rankIdx(L0.to)) return "Your rank moved up (" + L0.to + " \u2192 " + L1.to + ").";
    if (L1.power > L0.power) return "Your power went up (" + L0.power + " \u2192 " + L1.power + ").";
    for (var i = 0; i < L1.stats.length; i++) {
      var x = L1.stats[i], o = L0.stats.filter(function (y) { return y.key === x.key; })[0];
      if (o && x.value > o.value) return (STAT_SAY[x.key] || x.key) + " went up (" + o.value + " \u2192 " + x.value + ").";
    }
    return "It counts toward your rank.";
  }
  // Review 1 (L5): "Pull-ups 8 → 10."; a lift: "Bench press: 65 kg × 5 (about 76 kg max, was about 71)."; a distance:
  // "Longest ride: 20 mi (was 10)."; no "was" without a real starting figure (a distance never logged).
  function autoWords(c, from) {
    var k = c.k, kg = c.u === "kg", name = MEASURE_WORD[k] ? MEASURE_WORD[k].charAt(0).toUpperCase() + MEASURE_WORD[k].slice(1) : "Longest " + k.slice(8);
    if (k === "pushups" || k === "pullups") return name + (from != null ? " " + Math.round(from) + " \u2192 " : " ") + Math.round(c.v) + ".";
    if (/^longest_/.test(k)) return name + ": " + miles(c.v) + " mi" + (from != null ? " (was " + miles(from) + ")" : "") + ".";
    var m = function (v) { return Math.round(kg ? v / 2.2046 : v); };
    return name + ": " + c.set + " (about " + m(c.v) + (kg ? " kg" : " lb") + " max" + (from != null ? ", was about " + m(from) : "") + ").";
  }
  function autoBanner(h, text, id) {
    var old = document.querySelector(".lr-moment"); if (old && old.remove) old.remove();
    var box = h("div", { class: "lr-moment lr-auto", role: "status", "aria-live": "polite" }, [h("p", { text: text }),
      h("button", { type: "button", class: "btn lr-undo-b", text: "Undo", "aria-label": "Undo: " + text, onclick: function () { if (box.remove) box.remove(); undo(id); } })]);
    document.body.appendChild(box);
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } catch (e) {}
    setTimeout(function () { try { if (box.remove) box.remove(); } catch (e) {} }, 9000);
    return box;
  }
  // Review 17 (6): how many more days the guard needs before a held value counts (two days in all, three for a jump of 2.2×
  // or more, each reaching it), and for a distance: log the same distance again.
  function heldText(r, c, S) {
    var best = bestIn(S, c.k), v = effOf(S, c.k, c.v), need = ratio(c.k, v, best) >= UNIT_SLIP ? 3 : 2, days = {};
    yesOf(sigOf(r)).list.forEach(function (y) { if (y && !y.undone && y.k === c.k && effOf(S, c.k, y.v) >= v - 1e-9) days[y.day] = true; });
    var more = Math.max(1, need - Object.keys(days).length), when = more === 1 ? "on another day" : "on " + more + " more days";
    if (/^longest_/.test(c.k)) return "Saved. Log this distance again " + when + " and it counts.";
    return "Saved. A jump this big counts once you confirm it again " + when + ".";
  }
  // plancards.js: a set that just made a PR (its weight as typed, unit, reps, the log's day, and the row's kind: "REPS",
  // "SEC", "ROUNDS", "MIN" or a distance): asks if it's a new best. Only reps are asked about (review 15, L2).
  // Review 17 (4): w may be the exercise's done rows [{w, u, r}], so bestOf picks the best of them as it does for the report
  // (the same value either way); a single set's weight and reps still work.
  // 29 Dec 2026: the rows may be all the card's rows (plancards.js); only the done ones count, and auto-counting needs to
  // know which were typed and how many there are (a single filled row of a multi-set card always asks).
  function didOf(rows, u0) {
    var bw = [], loaded = [];
    rows.slice(0, 30).forEach(function (x) {
      var wt = String(x && x.w != null ? x.w : "").trim().replace(",", "."), rp = String(x && x.r != null ? x.r : "").trim(), u = x && x.u === "kg" ? "kg" : x && x.u === "lb" ? "lb" : u0;
      if (!/^\d+$/.test(rp)) return;
      // Review 18 (1): a weight that isn't a positive number (assisted -20, "band", "25kg", "bw") isn't reps in one set of
      // the measure: the row is left out. An empty weight is bodyweight, and so is a zero (review 19: clients type 0 for
      // bodyweight, as the report reader reads "0 lb × 12").
      if (!wt || /^0+(\.0+)?$/.test(wt)) { bw.push(rp); return; }
      if (!/^\d+(\.\d+)?$/.test(wt) || !(parseFloat(wt) > 0)) return;
      loaded.push(wt + " " + u + " \u00d7 " + rp);
    });
    return bw.length || loaded.length ? loaded.concat(bw.length ? [bw.join(", ")] : []).join("; ") : "";
  }
  function onSet(name, w, unit, reps, when, kind, line, extra) {
    if (!on() || !last.r || (kind && kind !== "REPS")) return;
    // A PR tick checks its card's auto best at once (review 2): a fixed row may have taken it off, or give it back.
    if (Array.isArray(w) && extra && extra.card) { var pc = rowsPending[extra.card]; if (pc) { clearTimeout(pc.timer); delete rowsPending[extra.card]; } recheck(name, w, unit, when, kind, line, extra); }
    var u0 = unit === "kg" ? "kg" : "lb", all = Array.isArray(w) ? w.filter(function (x) { return x; }) : [{ w: w, u: unit, r: reps, done: true }];
    var rows = all.filter(function (x) { return x.done; }), did = didOf(rows, u0);
    if (!did) return;
    var t = when && typeof when.getTime === "function" ? when.getTime() : typeof when === "number" ? when : Date.now();  // any realm's Date
    var nm = String(name || "").slice(0, 60), c = bestOf(nm, did);
    if (!c) return;
    c.day = ymd(t); c.src = "set"; c.id = candId(c); c.mid = "set:" + c.day; c.at = new Date().toISOString();
    if (putOff(last.r).indexOf(c.id) !== -1) return;  // review 20: "Not now" holds here too
    // The best from typed boxes only (not filled by the tick, nor Tom's or last time's numbers) must be the same value.
    var typedRows = rows.filter(function (x) { return typedRow(x, c.k); });
    var tDid = didOf(typedRows, u0), ct = tDid ? bestOf(nm, tDid) : null;
    var filled = rows.filter(function (x) { return !x.autoR && /^\d+$/.test(String(x.r == null ? "" : x.r).trim()); }).length;  // review 5 (M1): reps the client typed
    var info = { src: "boxes", name: nm, line: String(line || nm).slice(0, 200), typed: !!(ct && Math.abs(ct.v - c.v) < 1e-9), one: all.length > 1 && filled === 1,
      source: extra && extra.src != null ? String(extra.src).slice(0, 300) : null, grouped: !!(extra && extra.grouped),
      tag: extra && extra.tag ? String(extra.tag).slice(0, 300) : "", next: extra && extra.next ? String(extra.next).slice(0, 300) : "", prev: extra && extra.prev ? String(extra.prev).slice(0, 300) : "" };
    if (extra && extra.card) { c.card = String(extra.card); if (extra.src) c.line = String(extra.src); }
    if (!c.u && /^(bench|squat|deadlift)$/.test(c.k)) c.u = u0;
    lastAuto = autoWhy(last.r, c, info);
    if (!lastAuto) { c.src = "auto"; countNow(last.r, c); return; }
    if (askable(last.r, c)) ask(last.h, last.r, c);
  }
  var lastAuto = "";
  // A row the client typed: not filled by the tick (autoR, autoW), nor Tom's or last time's numbers. Review 6 (L2): for
  // push-ups and pull-ups, a weight the tick carried down that's empty or 0 (bodyweight) doesn't count against it.
  function typedRow(x, k) {
    if (!x || x.autoR || x.wSrc === "tom" || x.wSrc === "last" || x.rSrc === "tom" || x.rSrc === "last") return false;
    if (!x.autoW) return true;
    return (k === "pushups" || k === "pullups") && /^\s*0*(?:[.,]0*)?\s*$/.test(String(x.w == null ? "" : x.w));
  }
  // Review 1 (M2), reviews 2 and 3: plancards.js calls rowsChanged on every change to a card's rows; the check runs 1 s after
  // the last one for that card (never per keystroke), at once on a PR tick (onSet), and before the page is hidden. It does
  // only two things, for the auto best that card gave today (under a day old, so not yet claimed; the same card: its log
  // key and index, its source line and its measure): (a) takes it off when the card's typed done rows no longer give it,
  // (b) puts it back when they give it again. A new value goes through onSet on the next PR tick, with all its gates. It
  // never asks, never adds, and leaves what this phone has said (SEEN) alone.
  var ROWS_WAIT = 1000, rowsPending = {};
  function rowsChanged(name, rows, unit, when, kind, line, extra) {
    var card = extra && extra.card; if (!card || !on() || !last.r || !Array.isArray(rows)) return false;
    var p = rowsPending[card]; if (p) clearTimeout(p.timer);
    var args = [name, rows, unit, when, kind, line, extra];
    rowsPending[card] = { args: args, timer: setTimeout(function () { delete rowsPending[card]; recheck.apply(null, args); }, ROWS_WAIT) };
    return true;
  }
  function flushRows() { Object.keys(rowsPending).forEach(function (k) { var p = rowsPending[k]; delete rowsPending[k]; clearTimeout(p.timer); recheck.apply(null, p.args); }); }
  try {  // review 3 (L1): a change made just before the page goes away is still looked at
    if (g.addEventListener) g.addEventListener("pagehide", flushRows);
    if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flushRows(); });
  } catch (e) {}
  function recheck(name, rows, unit, when, kind, line, extra) {
    var r = last.r, card = extra && extra.card; if (!r || !card || !on() || !Array.isArray(rows)) return false;
    var nm = String(name || "").slice(0, 60), k = strictOf(nm), t = when && typeof when.getTime === "function" ? when.getTime() : typeof when === "number" ? when : Date.now(), day = ymd(t);
    var src = extra && extra.src ? norm(extra.src) : "";
    var sig = sigOf(r), Y = yesOf(sig), y = null;
    Y.list.forEach(function (x) {
      if (!x || x.src !== "auto" || x.card !== card || x.day !== day || x.k !== k || (x.undone && !x.edited) || !(Date.now() - Date.parse(x.at) < SETTLE_MS)) return;
      if (x.line != null && src && norm(x.line) !== src) return;  // review 3 (M4): another exercise now at that index: not this one
      y = x;
    });
    if (!y) return false;
    // Review 4 (L1): every set unticked doesn't give it either (it comes off; ticking again puts it back).
    var typed = rows.filter(function (x) { return x && x.done && typedRow(x, k); });
    var did = didOf(typed, unit === "kg" ? "kg" : "lb"), c = did ? bestOf(nm, did) : null, gives = !!(c && c.v >= y.v - 1e-9), stamp = new Date().toISOString();
    if (gives === !y.undone) return false;
    if (gives) { delete y.undone; delete y.edited; Y.asked.push({ k: y.k, day: y.day, v: y.v, a: "yes", mid: "set:" + y.day, at: stamp, src: "auto" }); }  // (b) back
    else { y.undone = stamp; y.edited = true; Y.asked = Y.asked.filter(function (a) { return !(a && a.a === "yes" && a.k === y.k && a.day === y.day && Math.abs(a.v - y.v) < 1e-9); }); }  // (a) off
    saveYes(sig, Y);
    pendingUndo = null;  // review 3 (M1)
    var old = typeof document !== "undefined" && document.querySelector ? document.querySelector(".lr-auto") : null; if (old && old.remove) old.remove();
    setTimeout(redrawNow, 0);
    return true;
  }
  // YOUR RANK's "Log a new best": f = {k, reps, w, u ("lb" | "kg"), dist, du ("km" | "mi")} → the same question. Review 15:
  // nonsense says what to fix (f.error); a number not above the best known says so ("Not above your best (…)").
  function logBest(f) {
    var r = last.r; f = f || {};
    if (!r || !on()) return null;
    var k = String(f.k || ""), c = null, n = parseFloat(f.reps), w = parseFloat(f.w), d = parseFloat(f.dist), isInt = /^\s*\d+\s*$/.test(String(f.reps || ""));
    f.error = f.note = "";
    if (k === "pushups" || k === "pullups") { if (isInt && n >= 1 && n <= 300) c = { k: k, v: n, set: "" }; else f.error = "Type the reps in one set (a whole number)."; }
    else if (/^(bench|squat|deadlift)$/.test(k)) { if (w > 0 && w <= 1500 && isInt && n >= 1 && n <= 30) { var lb = f.u === "kg" ? w * 2.2046 : w; c = { k: k, v: est(lb, n), u: f.u === "kg" ? "kg" : "lb", set: w + " " + (f.u === "kg" ? "kg" : "lb") + " \u00d7 " + n }; } else f.error = "Type the weight and the reps (1 to 30)."; }
    else if (/^longest_(run|ride|swim)$/.test(k)) { if (d > 0 && d <= 1000) c = { k: k, v: f.du === "km" ? d / 1.609344 : d, set: "" }; else f.error = "Type the distance."; }
    else f.error = "Pick what to log.";
    if (!c) return null;
    c.day = ymd(Date.now()); c.src = "manual"; c.id = candId(c); c.mid = "m:" + Date.now(); c.at = new Date().toISOString();
    var b = knownBest(r, c.k), S = standing(r), cap = S && S.caps ? S.caps[c.k] : null;
    if (b == null) { f.error = "Your assessment didn't score that, so it can't change your rank."; return null; }
    // Review 16 (L6): nothing is saved here, so no "Saved"; a distance never logged says so, and from what it counts.
    if (!(c.v > b + 1e-9)) {
      var mode = /^longest_/.test(c.k) ? c.k.slice(8) : "";
      f.note = mode && S.assumed[c.k] && !S.B[c.k] ? "Not above your best (no " + mode + " logged yet; a " + mode + " counts from " + miles(b) + " mi)."
        : "Not above your best (" + bestWords(c.k, b, c.u) + (S.f < 1 && /^(bench|squat|deadlift)$/.test(c.k) ? " at your latest check-in weight" : "") + ").";
      return null;
    }
    if (cap != null && effOf(S, c.k, c.v) > cap + 1e-9) { f.note = "That's past the top of the scale, so it isn't counted."; return null; }
    if (floored(S, c.k, effOf(S, c.k, c.v))) { f.note = "Not above your best (your rank already counts more from another device)."; return null; }
    // Review 16 (L5): the same value already confirmed today (a held jump): it needs another day, not another Yes.
    if (yesOf(sigOf(r)).asked.some(function (a) { return a && a.a === "yes" && a.k === c.k && a.day === c.day && Math.abs(a.v - c.v) < 1e-9; })) { f.note = "Already confirmed today. A jump this big counts once you log it again on another day."; return null; }
    // 29 Dec 2026 (living_auto): "Count it (one set, good form)" is the client's own confirmation: it counts at once.
    if (autoOn()) { f.reps = f.w = f.dist = ""; countNow(r, c); return c; }  // review 1 (L4): the form is clear before the redraw
    return ask(last.h, r, c);
  }
  function bestWords(k, v, u) {
    if (k === "pushups" || k === "pullups") return Math.round(v) + " " + MEASURE_WORD[k] + " in one set";
    if (/^longest_/.test(k)) return miles(v) + " mi";
    return "about " + Math.round(u === "kg" ? v / 2.2046 : v) + (u === "kg" ? " kg" : " lb") + " max";
  }
  // Undo a Yes (within SETTLE_MS, a day, before it's claimed).
  function undo(id) {
    var r = last.r; if (!r) return false;
    var sig = sigOf(r), Y = yesOf(sig), done = false;
    Y.list.forEach(function (y) {
      if (!(y && y.id === id && !y.undone && Date.now() - Date.parse(y.at) <= SETTLE_MS)) return;
      y.undone = new Date().toISOString(); done = true;
      // Review 16 (M2): the answer becomes a No, so the same report isn't asked again at once; Log a new best still works
      // (its same-day check looks only at Yes answers).
      Y.asked = Y.asked.filter(function (a) { return !(a && a.a === "yes" && a.k === y.k && a.day === y.day && Math.abs(a.v - y.v) < 1e-9); });
      Y.asked.push({ k: y.k, day: y.day, v: y.v, a: "no", undo: true, at: new Date().toISOString() });
    });
    if (!done) return false;
    saveYes(sig, Y);
    var seen = slot(SEEN_KEY, sig); if (seen) setSlot(SEEN_KEY, sig, snapshotOf(r, seen));
    if (typeof g.HMFLiving.redraw === "function") try { g.HMFLiving.redraw(); } catch (e) {}
    return true;
  }
  // After an Undo, what this phone has said comes down to what's left (so a new Yes is news again).
  function snapshotOf(r, seen) { var L = compute(r); if (!L) return seen; var s = snapshot(L); if (rankIdx(seen.rank) < rankIdx(s.rank)) s.rank = seen.rank; return s; }

  // --- Progress: YOUR RANK -------------------------------------------------------------------------------------------------
  function box(h, r, msgs) {
    if (!BOX_ON) return null;
    var L = compute(r);
    if (!L) return null;
    if (!last.r) last = { h: h, r: r, msgs: msgs, opts: {} };
    var M = models(r)[0], rows = [], fixed = [], opts = [];
    M.stats.forEach(function (s) {
      var ls = L.stats.filter(function (x) { return x.key === s.key; })[0];
      s.parts.forEach(function (p, i) {
        if (p.score == null) return;
        var raisable = !s.frozen && (p.m === "pushups" || p.m === "pullups" || p.lift || p.m === "longest");
        if (!raisable) { if (s.key !== "SKL") fixed.push(p.name); return; }
        if (p.m === "longest") ["run", "ride", "swim"].forEach(function (k) { opts.push(["longest_" + k, "Longest " + k]); });
        else opts.push([p.lift ? LIFTS[p.name][0] : p.m, p.name]);
        var q = ls.parts[i];
        rows.push(h("li", { class: q.changed ? "up" : null }, [h("b", { text: p.name }), h("span", { text: q.changed ? q.measured : "Assessment: " + p.measured }),
          h("small", { text: s.name + " " + q.score + (q.changed ? " (was " + p.score + ")" : "") })]));
      });
    });
    if (!rows.length) return null;
    css();
    var nx = L.next, raised = L.to !== L.from || L.power > L.power0;
    var kids = [h("h2", { text: "YOUR RANK" }),
      h("p", { class: "lr-now" }, [h("b", { text: rankWord(L.to) + (L.to === "National Level" ? "" : "-rank") + " \u00b7 power " + L.power }),
        raised ? " (assessment: " + rankWord(L.from) + ", power " + L.power0 + ")" : " (from your assessment)"]),
      h("p", { class: "note", style: "margin:0 0 8px", text: (nx ? "Next: " + rankWord(nx.rank) + " at power " + nx.power + ", " + (nx.power - L.power) + " to go. " : "Top of the scale. ") +
        "Beat an assessment number below and confirm it when the app asks (or log it here)." + (autoOn() ? " Small new bests you type in your sets count by themselves (Undo within a day)." : "") + " Once it's saved, it never goes down." }),
      h("ul", { class: "lr-list" }, rows)];
    if (fixed.length) kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "Stays at your assessment until you retest: " + fixed.join(", ") + "." }));
    // Undo, for a Yes not yet claimed (within a day).
    var recent = yesOf(sigOf(r)).list.filter(function (y) { return y && !y.undone && Date.now() - Date.parse(y.at) <= SETTLE_MS; });
    if (recent.length) kids.push(h("ul", { class: "lr-list lr-undo" }, recent.slice(-5).reverse().map(function (y) {
      var t = /^longest_/.test(y.k) ? "Longest " + y.k.slice(8) + ": " + miles(y.v) + " mi" : y.k === "pushups" || y.k === "pullups" ? MEASURE_WORD[y.k].charAt(0).toUpperCase() + MEASURE_WORD[y.k].slice(1) + ": " + y.v + " in one set" : MEASURE_WORD[y.k] + ": " + y.set;
      return h("li", null, [h("span", { text: t + " \u00b7 " + (y.src === "auto" ? "counted " : "confirmed ") + day(y.at) }), h("button", { type: "button", class: "btn lr-undo-b", text: "Undo", "aria-label": "Undo " + t, onclick: function () { undo(y.id); } })]);
    })));
    if (recent.length) kids.push(h("p", { class: "note", style: "margin:4px 0 0", text: "Undo within a day; after that it's saved to your rank." }));
    kids.push(logForm(h, opts, sigOf(r)));
    return h("div", { class: "win lr-win" }, kids);
  }
  // "Log a new best": the measure, its number(s), then the same question as a set or report. The form's state stays in this
  // file per assessment (review 15, L6), so a redraw keeps what was typed; a short line says what to fix, or that it's saved.
  var FORMS = {};
  function setText(n, t) { if (!n) return; if ("textContent" in n) n.textContent = t; if (n.attrs) n.attrs.text = t; }
  // 29 Dec 2026 (living_auto): the button counts it at once, so it says what the client confirms (a distance isn't a set).
  function countLabel(k) { return !autoOn() ? "Count it" : /^longest_/.test(k) ? "Count it" : "Count it (one set, good form)"; }
  function logForm(h, opts, sig) {
    var st = FORMS[sig] || (FORMS[sig] = { k: opts.length ? opts[0][0] : "", reps: "", w: "", u: "lb", dist: "", du: "mi", error: "", note: "" }), f;
    if (!opts.some(function (o) { return o[0] === st.k; })) st.k = opts.length ? opts[0][0] : "";
    var input = function (key, ph, mode) { return h("input", { type: "text", inputmode: mode || "numeric", placeholder: ph, "aria-label": ph, class: "lr-in", value: st[key] || "", oninput: function (e) { st[key] = e.target.value; } }); };
    var opt = function (v, t, cur) { return h("option", { value: v, text: t, selected: cur === v ? "selected" : null }); };
    var msg = h("p", { class: "note lr-msg", role: "status", text: st.error || st.note || "" }), btn = null;
    var fields = h("div", { class: "lr-fields" }), draw = function () {
      var kids = /^longest_/.test(st.k) ? [input("dist", "Distance", "decimal"), h("select", { "aria-label": "Unit", onchange: function (e) { st.du = e.target.value; } }, [opt("mi", "mi", st.du), opt("km", "km", st.du)])]
        : /^(bench|squat|deadlift)$/.test(st.k) ? [input("w", "Weight", "decimal"), h("select", { "aria-label": "Unit", onchange: function (e) { st.u = e.target.value; } }, [opt("lb", "lb", st.u), opt("kg", "kg", st.u)]), input("reps", "Reps")]
        : [input("reps", "Reps in one set")];
      if (fields.replaceChildren) fields.replaceChildren.apply(fields, kids);
      else if (fields.appendChild) { while (fields.firstChild) fields.removeChild(fields.firstChild); kids.forEach(function (k) { fields.appendChild(k); }); }  // older Safari
      else fields.kids = kids;  // the tests' plain nodes
    };
    draw();
    f = h("div", { class: "lr-log" }, [h("p", { class: "lr-kick", style: "margin:12px 0 6px", text: "LOG A NEW BEST" }),
      h("select", { "aria-label": "Which", onchange: function (e) { st.k = e.target.value; st.reps = st.w = st.dist = ""; st.error = st.note = ""; setText(msg, ""); draw(); setText(btn, countLabel(st.k)); } }, opts.map(function (o) { return opt(o[0], o[1], st.k); })),
      fields, btn = h("button", { type: "button", class: "btn lr-count", text: countLabel(st.k), onclick: function () {
        var asked = logBest(st);
        setText(msg, asked ? "" : st.error || st.note || "");
        if (asked) { st.reps = st.w = st.dist = ""; st.error = st.note = ""; }
      } }), msg]);
    f.state = st;
    return f;
  }

  // forgetLink (index.html): everything this file kept on the phone for that link.
  function wipe(link) {  // idempotent (review 16, L9: forgetLink may run twice)
    if (!link) return;
    var pre = String(link) + "#";
    [YES_KEY, SEEN_KEY, SENT_KEY, VISIT_KEY, LATER_KEY, "hmf-lr-best"].forEach(function (k) {
      var all = stored(k); if (!all || typeof all !== "object") return;
      var left = {}; Object.keys(all).forEach(function (x) { if (x.indexOf(pre) !== 0) left[x] = all[x]; });
      store(k, Object.keys(left).length ? left : null);
    });
    modelCache = { key: "", list: null };
  }
  g.HMFLiving = { on: on, result: result, notice: notice, onSet: onSet, box: box, wipe: wipe, onClaim: null, redraw: null,
    logBest: logBest, answer: answer, undo: undo, later: later, back: back, reportSent: reportSent, rowsChanged: rowsChanged, autoWhy: function () { return lastAuto; }, asking: function () { return asking ? asking.c : null; },
    _: { movedText: movedText, strictLine: strictLine, flushRows: flushRows, place: place, pyRound: pyRound, measureOf: measureOf, dayOf: dayOf, setsOf: setsOf, bestOf: bestOf, obsOf: obsOf, models: models, compute: compute, guard: guard, topLine: topLine, measureLine: measureLine, statLine: statLine, NORMS: NORMS, est: est, sigOf: sigOf,
      seed: function (r, list) { var sig = sigOf(r), Y = yesOf(sig); Y.list = Y.list.concat(list); saveYes(sig, Y); },  // tests: Yeses as if answered
      setOn: function (v) { ON = !!v; } } };
})(window);
