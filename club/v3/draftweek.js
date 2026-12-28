// "Draft next week" on Coach Tom's dashboard (Coach Tom features, 25 Dec 2026; flag draft_week, see tomfeat.js).
// From a client's current training plan and their workout reports since he sent it, suggest next week's changes as an
// editable draft. Rules only, no AI service:
//   pain flagged on a lift            → go lighter (about 10% off) and stop if it hurts
//   below plan two reports running    → a lighter week (about 10% off; bodyweight: one set fewer)
//   below plan, or reps not all done  → stay at the same weight and get every rep
//   every rep in a range (6-8) but not its top, not Hard → aim for the top of the range (same weight)
//   every rep done with reps in the tank (RIR 2+, Easy, or above plan) → up: +5 lb / +2.5 kg, or a rep more each set
//   every rep done but close to failure (RIR 0-1, or Hard) → same weight again
//   every rep done, no RIR and no effort given → same weight again (R9-22: said so, not "close to failure")
// Each changed line keeps Tom's words and gets " — this week: …" added (a second draft replaces that part). Lines with
// no report (or warm-ups, cool-downs, runs and timed holds) stay as they are. Nothing goes to the client until he taps
// Send (coach_send with via 'draft'); "Put it in the plan box" moves it to his normal training plan box instead.
// Sets to failure and AMRAP sets (F34, 27 Dec 2026): judged by their own reps, never as "reps to spare" or as below a
// rep target. "5 sets till failure perfect pull ups" → "beat last time's total (36)" (last: 9, 8, 7, 6, 6 = 36 reps, before 33);
// "2x20 with barbell 1xAMRAP with 95lbs" → the 2x20 by the usual rules at its own weight, then "all-out set: beat last time's best (9) at
// 95 lb". Tom's numbers stay as he wrote them; a lighter load only ever comes from pain or the planned sets.
// R9-9 (27 Dec 2026): a line whose number after "x" is a distance or calories ("Farmer carry 4 x 40 m", "Sled push 4 x 20
// yards", "Row 5 x 500 m") has no rep target on the client's card (plancards.js planOf, R8-24), so it is left as it is
// (pain still says go lighter), never "55 lb (up from 50)" or "one more rep each set". Where plancards.js is loaded (the
// coach page loads it first), the rep target is read with its own planOf; without it (the rules' node test), a copy of
// planOf's unit list.
(function (g) {
  "use strict";
  // On/off switches (27 Dec 2026; set false and bump ?v= to switch one off):
  var ON_FAILURE = true;  // F34: sets to failure and AMRAP sets get their own progression (above)
  var REPORT = /^📋 WORKOUT REPORT/;
  var SKIP = /\b(warm[\s-]?up|cool[\s-]?down|stretch|mobility|run|jog|walk|ride|bike|swim|row(?:ing)? machine|rest day)\b/i;  // R11-9: on the name (skipLine)
  var TAG = /\s+—\s+this week:.*$/;
  var LEAD = /^(?:(?:next|then|from there|after that|lastly|finally|to finish|finish with|and)\s*,?\s*)+(?:(?:go into|move (?:on )?to|hit|do)\s+)?/i;
  var NUMBERING = /^\s*(?:[•\-*·–]|\d+(?:\.(?!\d)|\)))\s*/;  // "1. ", "2) ", "- "; not "1.5 mile" (F41)
  var FILLER = /\b(standing|seated|barbell|dumbbell|db|bb|kettlebell|kb|the|a|an|and|with|of|on)\b/g;

  (function css() {
    if (typeof document === "undefined") return;  // the rules' test runs in node
    var st = document.createElement("style");
    st.textContent =
      ".dw-ch{margin:0 0 10px;padding:0;list-style:none;display:grid;gap:6px}" +
      ".dw-ch li{font:400 14px/1.4 var(--body);color:var(--text);border-left:3px solid var(--frame-dim);padding-left:8px}" +
      ".dw-ch li.max{border-color:var(--ice)}.dw-ch li.up{border-color:var(--done)}.dw-ch li.hold{border-color:var(--gold)}.dw-ch li.down{border-color:var(--ice)}.dw-ch li.pain{border-color:var(--warn)}" +  // D47: red only for pain
      ".dw-ch li b{font-weight:700}.dw-ch li small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      "textarea.dw-t{width:100%;min-height:220px;resize:vertical;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--gold-dim);padding:10px;font:400 15px/1.5 var(--body)}" +
      ".dw-acts{display:grid;gap:8px;margin-top:10px}.dw-err{color:var(--warn);font:600 13px var(--body)}.dw-ok{color:var(--done);font:600 14px var(--body)}";
    document.head.appendChild(st);
  })();

  function words(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(FILLER, " ").split(/\s+/)
      .filter(function (w) { return w.length > 1; }).map(function (w) { return w.replace(/(?:es|s)$/, ""); });
  }
  // Does this plan line name this exercise? Every word of the exercise's name (minus barbell, standing …) in the line.
  // A superset tag in the report ("A1 Bench press") isn't part of the name.
  // One word may be missing (a long name), but never a word that makes it another exercise (27 Dec 2026: "Weighted pull
  // ups" was read under "Pull ups, 3 sets to failure" too).
  var DISTINCT = /^(?:weighted|assisted|band|banded|negative|decline|incline|single|one|sumo|front|romanian|jefferson|hack|pistol|goblet|deficit|pause|paused|tempo|archer|diamond|wide|close|weight)$/;
  // R14-13 (28 Dec 2026): nor the movement itself: "Weighted pull ups" (weighted, pull, up) fit "Weighted step up - 3x12 each
  // side" with only "pull" missing, so the pull-ups report drove the step-up line ("a lighter week, about 15 lb"). The words as
  // words() leaves them ("presses" → press, "press" → pres, "lunges" → lung).
  var MOVE = /^(?:pull|push|pres|press|squat|row|curl|rais|raise|step|lung|lunge|dip|deadlift|carry|carri|chin|plank|swing|thrust|bridg|bridge|extension|fly|fli|flye|clean|snatch|jerk|crunch|shrug|rdl|pulldown|pullover|kickback|hing|hinge|twist|rollout|hold|hang|sit|situp|burpee|jump|walk|climb)$/;
  function names(line, ex) { return fit(line, ex) > 0; }
  function fit(line, ex) {  // 2: every word of the exercise in the line; 1: all but one ordinary word; 0: no
    var lw = words(line), ew = words(String(ex || "").replace(/^\s*[A-H]\d\s+/, ""));
    if (!ew.length) return 0;
    var miss = ew.filter(function (w) { return lw.indexOf(w) === -1; });
    return !miss.length ? 2 : ew.length >= 3 && miss.length === 1 && !DISTINCT.test(miss[0]) && !MOVE.test(miss[0]) ? 1 : 0;
  }
  // Planned sets and reps on a line: "5x5", "3x8-10", "4 sets of 6-8", "3 rounds of 10", "work up to a 5x5".
  // 27 Dec 2026 (F12, F10): a number before kg / lb is the weight, not the reps ("3 sets of 34kg for 12 reps" is 3×12;
  // "6x 100lb sandbag" has no sets×reps); timed holds ("3x30 sec", "3 rounds of 30 second …") stay as they are.
  var NOT_WT = "(?!\\d|\\.\\d|\\s*(?:kgs?|kilos?|lbs?|pounds?)\\b|\\s*%)";
  var TIMED = /^\s*-?\s*(?:seconds?|secs?|s|minutes?|mins?)\b/i;
  // R9-9: the units after "4 x 40" that make it no rep target, as plancards.js planOf has them (R8-24).
  var DIST = /^\s*(m|metres?|meters?|km|kms|k|yds?|yards?|mi|miles?|ft|feet|cals?|calories|kcals?)\b/i;
  function planned(line) {
    var m = new RegExp("(\\d+)\\s*[x×]\\s*(\\d+)(?:\\s*[-–]\\s*(\\d+))?" + NOT_WT, "i").exec(line), sets, lo, hi, dist = "";
    if (m) {
      if (TIMED.test(line.slice(m.index + m[0].length))) return null;  // a timed hold
      var du = DIST.exec(line.slice(m.index + m[0].length));
      if (du) dist = m[1] + " x " + m[2] + (m[3] ? "-" + m[3] : "") + " " + du[1];  // R9-9: "4 x 40 m"
      sets = m[1]; lo = m[2]; hi = m[3];
    } else if ((m = /(\d+)\s*(?:sets?|rounds?)\s*of\b/i.exec(line))) {
      var tail = line.slice(m.index + m[0].length), t = new RegExp("^\\s*(?:an?\\s+)?(?:\\d+(?:\\.\\d+)?\\s*(?:kgs?|kilos?|lbs?|pounds?)\\b\\s*)?(?:for\\s+)?(\\d+)(?:\\s*[-–]\\s*(\\d+))?" + NOT_WT, "i").exec(tail);
      if (t && TIMED.test(tail.slice(t[0].length))) return null;
      if (!t) t = /(\d+)(?:\s*[-–]\s*(\d+))?\s*reps?\b/i.exec(tail);  // "3 sets of 34kg for 12 reps"
      if (!t) return null;
      sets = m[1]; lo = t[1]; hi = t[2];
    } else if ((m = new RegExp("(\\d+)\\s*sets?\\s+(\\d+)(?:\\s*[-–]\\s*(\\d+))?" + NOT_WT, "i").exec(line))) {
      // R13-13 (28 Dec 2026): sets written without "of" or "x" ("Incline dumbbell at 30 degrees, 3 sets 10-15", Luke's
      // Monday), as the client's card reads them (plancards.js planOf); it was skipped with no note. A timed hold stays.
      if (TIMED.test(line.slice(m.index + m[0].length)) || DIST.test(line.slice(m.index + m[0].length))) return null;
      sets = m[1]; lo = m[2]; hi = m[3];
    } else return null;
    lo = parseInt(lo, 10); hi = hi ? parseInt(hi, 10) : lo;
    var out = { sets: parseInt(sets, 10), lo: Math.min(lo, hi), hi: Math.max(lo, hi) };
    Object.defineProperty(out, "end", { value: m.index + m[0].length + (t ? t.index + t[0].length : 0) });  // where the numbers end (F34)
    if (dist) Object.defineProperty(out, "dist", { value: dist });  // R9-9: a distance, not reps
    return out;
  }
  // R9-9: the client page's own plan readers (plancards.js, through HMFPlan's read hook, as its liveFlags does), made once.
  // null without plancards.js. Reads only.
  var RD;
  function reader() {
    if (RD === undefined) { RD = null; try { if (g.HMFPlan) g.HMFPlan(function () { return null; }, { read: function (x) { RD = x; } }); } catch (e) { RD = null; } }
    return RD && typeof RD.planOf === "function" ? RD : null;
  }
  // R10-4: the client page's own readers, called through the read hook (no copy of them here; test-f40-numbers-flags.js).
  // null without plancards.js (or if one throws).
  function rdPlan(line) { var r = reader(), f = r && r.planOf; try { return f ? f(line) : null; } catch (e) { return null; } }
  function rdAmrap(line, end) { var r = reader(), f = r && typeof r.amrapOf === "function" ? r.amrapOf : null; try { return f ? f(line, end) : null; } catch (e) { return null; } }
  // R10-4 (28 Dec 2026): the planned sets as the client's card counts them. A back-off, drop, bonus or extra set after Tom's
  // "3x5" is a row of its own with no target (plancards.js planOf: extra, planSets; R9-8), so "Squat 3x5 plus 1 back-off
  // set of 8" with "200 lb × 5, 5, 5; 150 lb × 8" was judged as four planned sets at the back-off's 150 lb ("155 lb (up
  // from 150)"). planned() as before, with .extra (rows past the planned sets that aren't an AMRAP set: amrapOf "extra" is
  // failure()'s) from planOf when plancards.js is loaded; without it (the rules' node test), the same wording rule.
  var XB = /^\s*,?\s*(?:then|plus|\+|and)\s+(?:\d+|one|a|an)\s+(?:more|extra|bonus|back[\s-]?off|drop|burnout)\s+sets?\b/i;
  function planLine(line) {
    var pl = planned(line);
    if (!pl) return null;
    var rp = rdPlan(line), extra = 0;
    if (rp) extra = rp.plan && !rp.kind && rp.extra > 0 && rdAmrap(line, rp.end) !== "extra" ? rp.extra : 0;
    else if (XB.test(line.slice(pl.end)) && !AMRAP_RE.test(line.slice(pl.end))) { var xm = /(?:\b(\d+)|\b(?:one|a|an))\s+(?:[\w-]+\s+){0,2}sets?\b/i.exec(line.slice(pl.end)); extra = xm && xm[1] ? Math.min(5, +xm[1]) || 1 : 1; }
    if (extra) Object.defineProperty(pl, "extra", { value: extra });
    return pl;
  }
  // R9-9: no rep target on the client's card for this line (a distance, calories, or a hold): planOf's own answer when
  // plancards.js is loaded, else the distance planned() saw.
  function noTarget(line, pl) {
    var r = reader(), rp, read = r && r.planOf;  // a call to plancards.js's own reader, not a copy of it (test-f40-numbers-flags.js)
    if (read) { try { rp = read(line); } catch (e) { rp = null; } }
    return rp ? !rp.plan || !!rp.kind : !!pl.dist;
  }
  // F34: an AMRAP / to-failure line, as the client's page reads it (plancards.js amrapOf). → {how "all" | "last" |
  // "extra", sets (the line's set count)} or null. "all": every set ("5 sets till failure", "2 sets of chair dips to
  // complete failure"); "last": "3x10, last set AMRAP"; "extra": a set after the planned ones ("2x20 … 1xAMRAP …").
  var AMRAP_RE = /AMRAP\b|\bmax(?:imum)?\s+(?:set|reps?|effort)\b|\bmax\s+out\b|\b(?:to|till|til|until|will)\s+(?:complete\s+|total\s+|full\s+)?failure\b|\bas\s+many\s+(?:reps\s+)?as\s+(?:possible|you\s+can)\b/i;
  // R10-37 (28 Dec 2026): the client page's own AMRAP rule (plancards.js amrapOf, after its planOf's end, as the card
  // reads it) where plancards.js is loaded, so the draft and the card can't read a line two ways; the copy below only
  // without it (the rules' node test), now with "…, back-off set of AMRAP" as an extra set (one row after the planned
  // ones, not every set all-out: "Bench 3x8, back-off set of AMRAP at 60kg" said "beat 39 total reps").
  function failure(line, pl) {
    if (!ON_FAILURE) return null;
    var s = String(line || ""), m = AMRAP_RE.exec(s), end = pl ? pl.end || 0 : 0, how = "all", n;
    var rp = rdPlan(s), rh = rp ? rdAmrap(s, rp.end) : null;
    if (rh != null) {
      if (!rh) return null;
      how = rh;
    } else {
      if (!m) return null;
      if (/\b(?:last|final)\s+set\b/i.test(s)) how = "last";
      else if (end > 0 && m.index >= end && /\bthen\b|\bplus\b|\+|(?:\b\d+|\b(?:one|a|an))\s*(?:[x×]|(?:more\s+|extra\s+|max\s+)?sets?\b)|\b(?:back[\s-]?off|drop|burnout|bonus|extra)\s+sets?\b/i.test(s.slice(end, m.index + m[0].length))) how = "extra";
    }
    if (how !== "all") return pl ? { how: how, sets: pl.sets } : null;
    n = /(\d+)\s*(?:[x×]\s*)?(?:sets?|rounds?)\b/i.exec(s) || /\b(\d+)\s*[x×]\s*(?:amrap|max|failure)\b/i.exec(s);
    return { how: "all", sets: n ? parseInt(n[1], 10) : rp && rp.sets ? rp.sets : pl ? pl.sets : 0 };
  }
  // Each set's weight and reps from "45 lb × 20, 20; 95 lb × 9" → [{w, unit, r}], or null (timed, not done).
  // R14-3 (28 Dec 2026): a set ticked with no rep count ("✓") is no set to judge, but it holds its place for the RIR by
  // position ("75 lb × 5, ✓, 5 · RIR 3, 3, 2"): with ticks, it is a row {r: 0, tick: true}; without, it is left out.
  function perSet(did, ticks) {
    var t = String(did || "").split(" · RIR")[0].trim(), out = [];
    if (!t || /^(not done|done)$/i.test(t) || /\b(sec|min|km|mi)\b/i.test(t)) return null;
    t.split(/;\s*/).forEach(function (gr) {
      var m = /^(\d+(?:\.\d+)?|bodyweight)\s*(lb|kg)?\s*×\s*(.+)$/.exec(gr.trim());
      var w = m && m[1] !== "bodyweight" ? parseFloat(m[1]) : 0, u = (m && m[2]) || (m && m[1] !== "bodyweight" ? "lb" : "");
      ((m ? m[3] : gr).match(/\d+|✓/g) || []).forEach(function (r) { if (r !== "✓") out.push({ w: w, unit: u, r: parseInt(r, 10) }); else if (ticks) out.push({ w: w, unit: u, r: 0, tick: true }); });
    });
    return out.some(function (r) { return !r.tick; }) ? out : null;
  }
  // R12-15, R13-7 (28 Dec 2026): a line that declares warm-up sets: plancards.js warmOf through the read hook (the card's own
  // rule: "N(-M) warm(-)up sets", or "work(ing) up to" a set scheme or a weight; never a technique cue such as "work up to
  // the external rotation"). This literal is for when plancards.js isn't loaded (the rules' node test) and is kept equal to
  // plancards.js's (test-r13-luke.js). → the most warm-up sets allowed (2-3 → 3), -1 with no count, 0 for none.
  var WARM_SETS = /\b(\d|one|two|three|four|five)(?:\s*(?:[-–]|to|or)\s*(\d|one|two|three|four|five))?\s+warm[\s-]?up\s+sets?\b|\bwork(?:ing)?\s+up\s+to\s+(?:an?\s+)?\d+(?:\s*[x×]\s*\d+|(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b)/i;
  function warmDecl(line) {
    var r = reader();
    if (r && typeof r.warmOf === "function") { try { return +r.warmOf(line) || 0; } catch (e) { return 0; } }
    var m = WARM_SETS.exec(String(line || "")), nums = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    if (!m) return 0;
    if (!m[1]) { var m2 = WARM_SETS.exec(String(line || "").slice(m.index + m[0].length)); if (!m2 || !m2[1]) return -1; m = m2; }
    return Math.max(nums[String(m[1]).toLowerCase()] || +m[1], m[2] ? nums[String(m[2]).toLowerCase()] || +m[2] : 0) || -1;
  }
  // perSet's sets with the warm-ups off, as the client's card cuts them. R14-1, R14-2, R14-18 (28 Dec 2026): the one rule,
  // plancards.js warmRows, through the read hook; the copy below (the same text, test-r14-luke.js) only without plancards.js.
  // n: the planned sets judged; own: the card's own rows; lo, hi: the planned reps. → {list, from}, or null when nothing is cut.
  function warmRows(rows, n, own, lo, hi, plain) {
    rows = rows || []; own = Math.max(n, own || 0);
    var len = rows.length, past = len - own, top = 0, cut = 0, best = 0, bad = Infinity, j;
    if (!(n > 0) || !len) return 0;
    var miss = function (r) { return r.r < lo || r.r > hi; };
    var at = function (fit) { var c = {}, w = -1; rows.forEach(function (r) { if (!fit || !miss(r)) c[r.w || 0] = (c[r.w || 0] || 0) + 1; });
      Object.keys(c).forEach(function (k) { if (c[k] >= Math.min(n, 2) && +k > w) w = +k; }); return w; };
    for (j = 0; j < len; j++) if (rows[j].w > top) top = rows[j].w;
    var wk = at(true); if (wk < 0) wk = at(false);
    if (plain) { if (wk < 0) return 0; for (j = 0; j < past && rows[j].w < wk; j++) cut = j + 1; return cut; }
    if (wk >= 0) top = wk;
    for (j = 0; j < len - 1 && rows[j].w < top; j++) if (j < past || miss(rows[j])) cut = j + 1;
    for (var off = 0; off <= len - cut - own; off++) {
      var b = rows.slice(cut + off, cut + off + n).filter(miss).length;
      if (b < bad || (b === bad && !cut)) { bad = b; best = off; }
    }
    return cut + best;
  }
  // R15-7: plain (a line that declares no warm-ups): only the leading lighter rows past the card's own.
  function warmCut(list, n, own, lo, hi, plain) {
    if (!list || !list.length) return null;
    var r = reader(), f = r && typeof r.warmRows === "function" ? r.warmRows : warmRows, from = 0;
    var rows = list.map(function (x) { return { r: x.r, w: x.unit === "kg" ? x.w * 2.2046 : x.w || 0 }; });
    try { from = +f(rows, n, own, lo, hi, !!plain) || 0; } catch (e) { from = warmRows(rows, n, own, lo, hi, !!plain); }
    return from ? { list: list.slice(from), from: from } : null;
  }
  // R13-19: the heaviest of these sets (kg read as lb to compare), the weight a warm-up line's suggestion starts from.
  function heaviest(list) {
    var lb = function (r) { return r.unit === "kg" ? r.w * 2.2046 : r.w || 0; };
    return (list || []).reduce(function (b, r) { return !b || lb(r) > lb(b) ? r : b; }, null);
  }
  // One line of a report: "1. Squat | 100 lb × 5, 5, 5 · RIR 2, 2, 1 | Normal | ⚠ Pain: knee"
  function items(text) {
    var lines = String(text || "").split("\n");
    if (!REPORT.test(lines[0])) return [];
    return lines.slice(1).map(function (l) { return /^(\d+)\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
      // R10 (28 Dec 2026): a name from a plan the draft wrote carries its " — this week: …" (the client's card names it from
      // Tom's line as sent); it's read without it, so next week's draft still finds the exercise.
      var p = m[2].split(" | "), it = { name: p[0].replace(TAG, ""), did: p[1] || "", pain: "", below: "", above: "", eff: "" };
      p.slice(2).forEach(function (x) {
        if (/^⚠ Pain: /.test(x)) it.pain = x.replace(/^⚠ Pain: /, "");
        else if (/^📝 /.test(x)) it.note = x.replace(/^📝 /, "");  // R14-6: their note on it (draftnotes.js reads it the same way)
        else if (/^⬇ Below plan: /.test(x)) it.below = x.replace(/^⬇ Below plan: /, "");
        else if (/^⬆ Above plan: /.test(x)) it.above = x.replace(/^⬆ Above plan: /, "");
        else if (/^(Easy|Normal|Hard)$/.test(x)) it.eff = x;
      });
      // Above / below plan by today's rules when the name is Tom's line (plancards.js liveFlags, the same helper as the
      // report card, Needs a look and Their training): a stale stored flag from before the AMRAP fix ("Below plan: did 9,
      // plan 20" on "2x20 with barbell 1xAMRAP") can't make a hold or a lighter week. Without plancards.js: as stored.
      var lf = g.HMFPlan && g.HMFPlan.liveFlags ? g.HMFPlan.liveFlags(it.name, it.did) : null;
      if (lf) { it.above = lf.above; it.below = lf.below; }
      return it;
    });
  }
  // R14-6 (28 Dec 2026): pain on a line the draft can't judge (Luke's "Lateral raise" with no sets, a timed hold, not done) was
  // left as it is with no word of it ("no rep target …" or nothing). The pain it says: a Pain box entry, or a note that reads
  // as pain (plancards.js notePain: joints and hurt words, never training soreness, as Needs a look); "" for none.
  function painSaid(x) {
    if (!x) return "";
    if (x.pain) return "pain flagged: " + x.pain;
    var np = false; try { np = !!(x.note && g.HMFPlan && g.HMFPlan.notePain && g.HMFPlan.notePain(x.note)); } catch (e) { np = false; }
    return np ? "their note reads as pain: " + x.note : "";
  }
  // "70 lb × 5, 5, 5 · RIR 2, 1, 1" → {w 70, unit lb, reps [5,5,5], rir [2,1,1]}; "8, 7, 6 reps" → {w 0, reps}; null for timed.
  function sets(did) {
    var t = String(did || ""), parts = t.split(" · RIR"), main = parts[0].trim();
    if (!main || /^(not done|done)$/i.test(main) || /\b(sec|min|km|mi)\b/i.test(main)) return null;
    // R13-12 (28 Dec 2026): each set's RIR by its place, null for a set with none ("RIR –, –, 2, 2, 1, 1, 0": the page
    // writes "–"), so a slice by set position keeps each RIR with its set; the nulls are dropped only to average and print.
    var rir = parts[1] ? parts[1].split(/,\s*/).map(function (v) { return /\d/.test(v) ? parseInt(v, 10) : null; }) : [];
    if (!rir.some(function (v) { return v != null; })) rir = [];
    var groups = main.split(/;\s*/), last = groups[groups.length - 1], m = /^(\d+(?:\.\d+)?|bodyweight)\s*(lb|kg)?\s*×\s*(.+)$/.exec(last.trim());
    var reps = [];
    groups.forEach(function (gr) { var mm = /×\s*(.+)$/.exec(gr) || [null, gr]; (mm[1].match(/\d+/g) || []).forEach(function (n) { reps.push(parseInt(n, 10)); }); });
    if (!reps.length) return null;
    if (!m) return { w: 0, unit: "", reps: reps, rir: rir };
    return { w: m[1] === "bodyweight" ? 0 : parseFloat(m[1]), unit: m[2] || "lb", reps: reps, rir: rir };
  }
  // R10-31: a weight or a weighted implement named on Tom's line.
  var LOADED = /\b(?:barbells?|dumbbells?|dbs?|bb|kettlebells?|kbs?|sandbags?|weighted|weight\s+vest|plates?|ez[\s-]?bar|trap[\s-]?bar|hex[\s-]?bar|landmine)\b|\d\s*(?:kg|kgs|kilos?|lbs?|lba|pounds?)\b/i;
  // R11-45 (28 Dec 2026): a barbell lift named without the word ("Conventional deadlift 2x10", "Sumo deadlift 2x10", "Back
  // squat 3x5", "Bench press 3x8", "RDL", "Overhead press", "Hip thrust", "Good mornings", "Power clean", "Snatch") is a
  // loaded line too: logged with the weight box empty it got "one more rep each set". A squat is loaded unless it is a
  // bodyweight one (air, bodyweight, pistol, jump, sissy, shrimp, cossack, wall, prisoner, frog, split / Bulgarian).
  var LIFTS = /\b(?:deadlifts?|rdls?|sldls?|bench\s+press(?:es)?|(?:overhead|military|push|strict)\s+press(?:es)?|ohp|hip\s+thrusts?|good\s*mornings?|(?:power|hang|squat|muscle)\s+cleans?|clean\s*(?:and|&)\s*(?:jerk|press)|snatch(?:es)?|(?:push|split)\s+jerks?|zerchers?)\b/i;
  var SQUAT = /\bsquats?\b/i, BW_SQUAT = /\b(?:air|bodyweight|body[\s-]?weight|bw|pistol|jump(?:ing)?|sissy|shrimp|cossack|wall|prisoner|frog|split|bulgarian)\s+squats?\b|\bsquat\s+(?:jumps?|holds?|thrusts?)\b/i;
  function loaded(line) { var l = String(line || ""); return LOADED.test(l) || LIFTS.test(l) || (SQUAT.test(l) && !BW_SQUAT.test(l)); }
  // R11-21 (28 Dec 2026): the one weight Tom wrote for the planned sets ("Dumbbell row 3x10 each side, 40 lb", "Back squat
  // 5x5 at 185 lb") → {v, u, at}, or null (none, two, or the weight of an AMRAP set after the planned ones). The client
  // page's own reader (plancards.js wtOf) where the read hook offers it; else the same rule in short: a number with kg / lb
  // that isn't a cap ("no more than 25kg") or a change ("add 5 lb", "5 lb heavier").
  var WT_ANY = /(\d+(?:\.\d+)?)\s*(kgs?|kilos?|lbs?|lba|pounds?)\b/gi;
  function planWeight(line, end, fl) {
    var r = reader(), w = null, s = String(line || "");
    if (r && typeof r.wtOf === "function") {
      try { w = r.wtOf(s); } catch (e) { w = null; }
      if (!w || w.n !== 1) return null;
    } else {
      var m, found = {}, first = null;
      WT_ANY.lastIndex = 0;
      while ((m = WT_ANY.exec(s))) {
        var before = s.slice(Math.max(0, m.index - 32), m.index), after = s.slice(m.index + m[0].length);
        if (/\b(?:no more than|up to|under|less than|max(?:imum)?|at most)\s*(?:of\s+)?$/i.test(before)) continue;
        if (/\b(?:add(?:ing)?|drop(?:ping)?|increase|decrease|reduce|lower|subtract|(?:go|move|step|jump|come)\s+(?:up|down)|bump(?:\s+(?:it\s+)?(?:up|down))?|(?:up|down)\s+by)\s+(?:(?:by|another|an?\s+extra|extra|only|just)\s+)*$/i.test(before) ||
          /^\s*(?:more|heavier|lighter|less|extra|off)\b/i.test(after)) continue;
        var u = /^k/i.test(m[2]) ? "kg" : "lb", v = parseFloat(m[1]);
        if (!(v > 0 && v <= 1000)) continue;
        found[v + " " + u] = 1;
        if (!first) first = { v: v, u: u, at: m.index };
      }
      if (!first || Object.keys(found).length !== 1) return null;
      w = first;
    }
    if (fl && fl.how === "extra" && end > 0 && w.at >= end) return null;  // the AMRAP set's own weight
    return { v: w.v, u: w.u === "kg" ? "kg" : "lb", at: w.at };
  }
  // R11-37 (28 Dec 2026): the sets judged, as "40 lb × 15; 34 lb × 20" when their weights differ (perSet's [{w, unit, r}]),
  // else null. The 'last:' note said "15, 20 at 34 lb": every set at the last group's weight.
  function byWeight(list) {
    if (!list || list.length < 2) return null;
    var gs = [];
    list.forEach(function (x) { var k = x.w ? fmt(x.w, x.unit || "lb") : "", lg = gs[gs.length - 1]; if (lg && lg.k === k) lg.r.push(x.r); else gs.push({ k: k, r: [x.r] }); });
    if (!gs.some(function (gr) { return gr.k !== gs[0].k; })) return null;
    return gs.map(function (gr) { return (gr.k ? gr.k + " × " : "") + gr.r.join(", "); }).join("; ");
  }
  function round(w, unit) { var step = unit === "kg" ? 2.5 : 5; return Math.max(step, Math.round(w / step) * step); }
  function fmt(w, unit) { return (Math.round(w * 10) / 10) + " " + unit; }
  // Which day a plan line or a report belongs to (27 Dec 2026, F30): day headings as the client page reads them
  // ("Tuesday: Easy run", "Mon", "Wednsday - legs"), and the report's "· Tuesday's plan".
  var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  function apart(a, b) {  // how many letters apart (typos)
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
    return d[a.length][b.length];
  }
  function dayOf(word) {
    var w = String(word || "").toLowerCase(), best = -1, bd = 3;
    if (/^(sun|mon|tues?|wed|thur?s?|fri|sat)$/.test(w)) return DAYS.map(function (d) { return d.slice(0, 3); }).indexOf(w.slice(0, 3));
    if (w.length < 5) return -1;
    DAYS.forEach(function (d, k) { var n = w[0] === d[0] ? apart(w, d) : 9; if (n < bd) { bd = n; best = k; } });
    return best;
  }
  function heading(line) {
    var l = String(line || "").replace(NUMBERING, "").trim(), m = /^([a-z]+)'?s?\.?\s*(?:[:\-\u2013\u2014]\s*(.*))?$/i.exec(l);
    return m && (m[2] != null || l.length <= 12) ? dayOf(m[1]) : -1;
  }
  function reportDay(text) { var m = /^📋 WORKOUT REPORT[^\n]*?· ([A-Za-z]+)'s plan/.exec(text || ""); return m ? dayOf(m[1]) : -1; }
  // R12-20 (28 Dec 2026): a name as the report gives it (plancards.js tidyName: without Tom's sets and weights), cut at a word
  // with "…" past 40 letters ("Crossbody suitcase Deadlift 2x20 each si" was cut mid-word).
  function short(n) {
    var s = String(n || "").trim(), r = reader(), tg = (/^[A-H]\d\s+/.exec(s) || [""])[0];
    if (r && typeof r.tidyName === "function" && !/(?:…|\.\.\.)\s*$/.test(s)) { try { s = tg + (r.tidyName(r.exName(s.slice(tg.length))) || s.slice(tg.length)); } catch (e) {} }
    s = s.replace(/^((standing|seated|barbell|dumbbell)\s+)+/i, "");
    if (s.length > 40) s = s.slice(0, 41).replace(/\s+\S*$/, "").replace(/(?:[\s.,;:!\-–]+|\s+(?:a|an|the|of|on|in|to|with|and|or|at|your|for|from))+$/i, "") + "…";
    return s.replace(/^./, function (c) { return c.toUpperCase(); });
  }
  // R11-9 (28 Dec 2026): a warm-up, cool-down or cardio line is known by its name (the card's own: plancards.js exName,
  // through the read hook) or by a warm-up / cool-down word that starts the line, as the card judges a warm-up (R11-1);
  // never by words anywhere in the line. SKIP read the whole line, so Luke's real "Standing barbell overhead press, 2-3 warm
  // up sets working up to a 5x5 …" and "Bench press 3x8, cue: stretch your lats" were silently left out. Without
  // plancards.js (the rules' node test): the line's name part, before its first comma, bracket or full stop.
  var WARM_START = /^\s*(?:warm[\s-]?up|cool[\s-]?down)\b/i;
  function nameOf(bare) {
    var s = String(bare || "").replace(TAG, "").replace(NUMBERING, "").replace(/^\s*[A-H]\d\s+/, ""), r = reader(), nm = null;
    if (r && typeof r.exName === "function") { try { nm = r.exName(s); } catch (e) { nm = null; } }
    // R14-21: without plancards.js, a lift line's name stops at a warm-up count ("Bench press 2 warm-up sets then 3x8"), as exName.
    if (typeof nm === "string" && nm.trim()) return nm.trim();
    // R15-18: and never a broken name: a trailing joining word goes ("Front squat 5x3 after"), a lone verb ("Do") names the
    // lift after "then".
    var s0 = s.replace(LEAD, ""), fb = s0.split(/[,(]|\.(?!\d)/)[0], cut = fb.replace(/\s+(?:\d|one|two|three|four|five)(?:\s*(?:[-–]|to|or)\s*(?:\d|one|two|three|four|five))?\s+warm[\s-]?up\s+sets?\b.*$/i, "");
    if (cut === fb) return fb.trim();
    cut = cut.replace(/(?:\s+(?:after|before|then|and|with|do|plus|followed\s+by))+\s*$/i, "").trim();
    if (!/[a-z]{3}/i.test(cut) || /^(?:do|then|start|begin|perform|complete|first|after)$/i.test(cut)) { var th = /\bthen\s+(?:do\s+)?(?:the\s+|an?\s+)?([a-z][^,.(]*)/i.exec(s0); cut = th ? th[1].trim() : cut; }
    return cut;
  }
  function skipLine(bare) {
    var s = String(bare || "").replace(TAG, "").replace(NUMBERING, "").replace(/^\s*[A-H]\d\s+/, "");
    return WARM_START.test(s) || WARM_START.test(s.replace(LEAD, "")) || SKIP.test(nameOf(s));
  }

  // R10-16: an AMRAP heading (a line ending in a colon that the client page reads as an AMRAP's rounds: plancards.js
  // amrapRounds through the read hook; without it, an AMRAP word) → the block's first exercise line, else "".
  function amrapHead(bare, lines, k) {
    if (!/:\s*$/.test(bare)) return "";
    var r = reader(), f = r && typeof r.amrapRounds === "function" ? r.amrapRounds : null, yes;
    try { yes = f ? f(bare) : AMRAP_RE.test(bare) || /\bas\s+many\s+rounds\b/i.test(bare); } catch (e) { yes = false; }
    if (!yes) return "";
    for (var j = k + 1; j < lines.length; j++) {
      var t = lines[j].replace(TAG, "").trim();
      if (!t) continue;
      return heading(t) >= 0 || /:\s*$/.test(t) ? "" : t;
    }
    return "";
  }
  // R10 (28 Dec 2026): the line with its suggestion, as the client's card will read it. The client's page reads the whole
  // line it is sent, " — this week: …" included, so the suggestion must not change the card. Its colon can start a
  // one-line circuit (plancards.js planOf, R8-21: "Incline press 3 sets of 10-15 — this week: stay at 30 lb and aim for …"
  // lost its 10-15), so when the card (planOf, amrapOf, amrapRounds through the read hook) would differ, the suggestion's
  // parts are joined with " · " instead of commas, semicolons and "and"; if it still would, the line stays as Tom wrote it
  // and the suggestion goes in his notes. (The full fix is plancards.js reading nothing after " — this week:".)
  function cardOf(l) {
    var p = rdPlan(l), r = reader();
    if (!p) return null;
    var rounds = false; try { rounds = !!(r && typeof r.amrapRounds === "function" && r.amrapRounds(l)); } catch (e) { rounds = false; }
    return JSON.stringify([p.rows, p.sets, p.plan, p.planSets, p.kind, p.du || "", !!p.sides, p.extra || 0, rdAmrap(l, p.end) || "", rounds]);
  }
  function put(bare, say, ch) {
    var was = cardOf(bare), out = bare + " — this week: " + say;
    if (was == null || cardOf(out) === was) return out;
    var safe = say.replace(/\s*;\s*|\s*,\s*|\s+and\s+/g, " · ");
    out = bare + " — this week: " + safe;
    if (cardOf(out) === was) return out;
    if (ch) ch.why += " · this week: " + say + " (kept out of the line: the client's card would read it differently)";
    return bare;
  }
  // R11-33: a one-line superset as the client's page draws it: its cards' lines ("Upright row 3x15-20 reps", "Bicep curl
  // 3x8-12"), from plancards.js's own card rests reader (read.rests: the cards of the line, with their superset tags; every
  // one but the last goes "straight into" the next) → [{line, tag}]. null for anything else, or without plancards.js.
  function ssParts(bare) {
    var r = reader(), rs;
    if (!r || typeof r.rests !== "function") return null;
    try { rs = r.rests([bare]); } catch (e) { return null; }
    if (!rs || rs.length < 2 || !rs.every(function (x, i) { return x && x.line && /^[A-Z]\d+$/.test(x.tag || "") && !!x.mid === (i < rs.length - 1); })) return null;
    return rs.map(function (x) { return { line: x.line, tag: x.tag }; });
  }
  // Each movement's label in the suggestion: its name without Tom's numbers ("upright row", "superman towel pull ups"), or
  // its place on the line ("first", "second") when the name is long (a one-line read can't know the card's letter: the
  // day's second superset is B, not A).
  function partLabel(part, i) {
    var nm = nameOf(part).replace(/^\d+(?:\s*[-–]\s*\d+)?\s*(?:reps?\s+(?:of\s+)?)?(?:(?:an?\s+)?\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\s+)?/i, "")
      .replace(/\s*[-–,:]?\s*\d+\s*(?:[x×]|sets?\b|reps?\b|rounds?\b).*$/i, "").trim();
    if (!(nm.length >= 3 && nm.length <= 28 && /^[a-z]/i.test(nm))) {  // "… for 3 sets of 25 goblet squats" → "goblet squats"
      var tail = /\b\d+\s+(?:reps?\s+(?:of\s+)?)?([a-z][a-z'’ -]{2,27}?)\s*[.,!]?\s*$/i.exec(String(part || "").split(/[.;]\s/)[0]);
      nm = tail && !/^(?:reps?|sets?|rounds?|seconds?|secs?|minutes?|mins?)$/i.test(tail[1].trim()) ? tail[1].trim() : "";
      if (!nm) return ["first", "second", "third", "fourth", "fifth"][i] || "next";
    }
    return /^[A-Z][a-z]/.test(nm) ? nm.charAt(0).toLowerCase() + nm.slice(1) : nm;
  }
  // A superset partner with no sets of its own ("6 superman towel pull ups") has the group's (gs), as its card does
  // (plancards.js planOf with the group's sets). → planned()'s shape, or null.
  function groupPlan(part, gs) {
    var r = reader(), f = r && typeof r.planOf === "function" ? r.planOf : null, rp, m;  // a call to the card's reader, no copy
    if (!gs || !f) return null;
    try { rp = f(part, gs); } catch (e) { return null; }
    if (!rp || rp.kind || !(m = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(String(rp.plan || "")))) return null;
    var lo = +m[1], hi = m[2] ? +m[2] : lo, out = { sets: rp.planSets || gs, lo: Math.min(lo, hi), hi: Math.max(lo, hi) };
    Object.defineProperty(out, "end", { value: rp.end || 0 });
    return out;
  }
  // The draft: {text, changes: [{kind up|hold|down|pain|none, ex, why}], reports: n}.
  function draft(plan, msgs, planAt) {
    if (g.HMFPlan && g.HMFPlan.latestReports) msgs = g.HMFPlan.latestReports(msgs || []);  // an updated report counts once (D19)
    // R12-21 (28 Dec 2026): a report with every exercise "not done" and nothing said is no report to go on (plancards.js).
    var reps = (msgs || []).filter(function (m) { return m && m.from === "client" && REPORT.test(m.text || "") && !(g.HMFPlan && g.HMFPlan.emptyReport && g.HMFPlan.emptyReport(m.text)); });
    var since = reps.filter(function (m) { return !planAt || m.at > planAt; });
    // R14-14 (28 Dec 2026): with none since the plan, the last 10 days' reports (from before it); the box and the notes say so
    // ("From 4 reports since your plan" was said of the replaced plan's reports).
    var fallback = false;
    if (!since.length) { since = reps.filter(function (m) { return Date.now() - Date.parse(m.at) < 10 * 86400000; }); fallback = since.length > 0 && !!planAt; }
    var newest = since.slice().reverse(), older = reps.slice().reverse();
    var changes = [], lines = String(plan || "").split("\n");
    // A plan with day headings: each line takes only reports from its own day (F30), plus reports that name no day.
    var perDay = lines.filter(function (l) { return heading(l) >= 0; }).length >= 2, day = -1;
    function fromDay(m) { var d = reportDay(m.text); return !perDay || day < 0 || d < 0 || d === day; }
    // The most specific exercise (F29): a report's "Deadlift" belongs to the plan's "Deadlift 3x5" line, not to its
    // "Romanian deadlift 3x8" line; of two that fit one line, the one with more of its words.
    function own(line) { return words(line.replace(TAG, "").replace(NUMBERING, "").replace(LEAD, "").split(/[,(]|\.(?!\d)/)[0]).filter(function (w) { return !/\d/.test(w) && !/^(?:set|rep|round)$/.test(w); }); }
    // R10-16 (28 Dec 2026): an AMRAP heading ("AMRAP 12 min:" with the exercises on the lines under it) logs its rounds on
    // the block's first exercise (plancards.js R9-40: "B1 5 pull ups | 6 rounds"), so the heading takes that exercise's
    // report item: "beat 6 rounds", not "not in their reports since this plan".
    // R12-1 (28 Dec 2026): a back-off or drop set on its own line that names no exercise ("Back-off set: 1x8 at 155 lb") is more
    // rows of the card above (plancards.js groups(), R11-32), so that card is judged with it (planOf's extra: the planned sets
    // on their own, R10-4) and the line itself is no card of its own; it was read as "not in their reports", and the card's
    // report "185 lb × 5, 5, 5; 155 lb × 8" as four sets at 155 lb ("stay at 155 lb"). The suggestion goes at the end of the
    // card's own line (R13-2), and the page still joins the back-off line to it.
    var joinNext = lines.map(function (l, k) {
      var nx = lines[k + 1] == null ? "" : lines[k + 1].replace(TAG, ""), b = l.replace(TAG, "");
      return !!nx && /^\s*(?:(?:\d+|one|an?)\s+)?(?:back[\s-]?off|drop)\s+sets?\b/i.test(nx) && heading(b) < 0 && !!planned(b) &&
        !/[a-z]{3}/i.test(nx.replace(/\b(?:back[\s-]?off|drop|sets?|reps?|of|at|with|each|side|leg|arm|per|then|lbs?|kgs?|pounds?|kilos?|rpe|rir|amrap|max|to|failure|lighter|same|weight|one|an?|the)\b|[\d.@%x×,;:()\-–\s]/gi, ""));
    });
    var joined = lines.map(function (l, k) { return joinNext[k] ? l.replace(TAG, "").replace(/[\s.,;:]+$/, "") + ". " + lines[k + 1].replace(TAG, "").trim() : null; });
    var later = {};  // R12-1: the back-off line's text, with the card's suggestion when there is one
    var heads = lines.map(function (l, k) { return amrapHead(l.replace(TAG, ""), lines, k); });
    var owners = lines.map(function (l, k) { if (k > 0 && joinNext[k - 1]) return null; var b = joined[k] || l.replace(TAG, ""), f = heads[k] || b; return (planned(b) || failure(b, null) || heads[k]) && !skipLine(b) ? { bare: f, own: own(f) } : null; });
    function extra(o, x) { var xw = words(String(x.name).replace(/^\s*[A-H]\d\s+/, "")); return o.own.filter(function (w) { return xw.indexOf(w) === -1; }).length; }
    // Each report item feeds the plan line that names it best (every word over all but one, then the fewest words of
    // the line missing from it); two lines that name it equally well (the same exercise on two days) both may.
    // R11-33: me (a movement of a one-line superset, else the line's own) and its partners on the line (sibs) as rivals too.
    function pick(k, list, me, sibs) {
      me = me || owners[k];
      var rivals = owners.filter(function (o, j) { return o && j !== k; }).concat(sibs || []);
      var c = list.filter(function (x) {
        var f = fit(me.bare, x.name);
        if (!f) return false;
        var mine = extra(me, x);
        return !rivals.some(function (o) { var fo = fit(o.bare, x.name); return fo > f || (fo === f && fo && extra(o, x) < mine); });
      });
      // R1-25: of several that fit, the one named earliest in the line ("5 sets of 20 spiderman push ups superset with 6
      // superman towel pull ups" is the push ups' line: their 5x20), then the one with more of its words (F29).
      var lw = words(me.bare), at = function (x) {
        var ew = words(String(x.name).replace(/^\s*[A-H]\d\s+/, "")), i = lw.indexOf(ew[0]);
        if (i < 0) ew.some(function (w) { i = lw.indexOf(w); return i >= 0; });
        return i < 0 ? lw.length : i;
      };
      c.sort(function (a, b) { return at(a) - at(b) || words(b.name).length - words(a.name).length; });
      return c[0];
    }
    var noted0 = {};  // R17-25: report items already given a line (at|name|did)
    var out = lines.map(function (line, k) {
      var hd = heading(line); if (hd >= 0) day = hd;
      if (k > 0 && joinNext[k - 1]) return later[k] != null ? later[k] : line;  // R12-1: judged with the card above
      // R13-2 (28 Dec 2026): the suggestion goes on the card's own line, the back-off line bare: on the back-off line the client's
      // card kept last week's weight ("Coach Tom: 185 lb · back-off 155 lb", boxes 185/185/185/155, no "This week" note).
      if (joined[k]) { var rj = judgeLine(line, joined[k], k); if (rj === line) return line;
        later[k + 1] = lines[k + 1].replace(TAG, ""); return line.replace(TAG, "") + rj.slice(joined[k].length); }
      return judgeLine(line, line.replace(TAG, ""), k);
    });
    // One plan line (bare: without an earlier draft's suggestion; R12-1: with its back-off line joined) → the line as drafted.
    function judgeLine(line, bare, k) {
      var pl = planLine(bare), fl = failure(bare, pl);
      // R10-16: an AMRAP heading the card logs as rounds is one all-out effort ("As many rounds as possible in 10 minutes:"
      // has no AMRAP word for the rule above).
      if (!fl && heads[k] && ON_FAILURE) fl = { how: "all", sets: 0 };
      // R12-20 (28 Dec 2026): a line with no plan reading the draft can use (a timed hold, a superset line with no sets) that
      // the client did report gets a note, so it doesn't look skipped. ("3 sets 10-15" is read since R13-13.)
      if (!pl && !fl) {
        if (heading(line) < 0) {
          var me0 = { bare: bare, own: own(bare) }, hit0 = null, at0 = "";
          newest.some(function (m) { if (!fromDay(m)) return false; var x = pick(k, items(m.text), me0); if (x) { hit0 = x; at0 = String(m.at); return true; } return false; });
          // R17-25 (28 Dec 2026): a report item gets one such note, from the first line that names it, not one from every line of
          // prose that names it (Coach Tom's h5 listed "B1 Ring push ups" and its pain 5-7 times); nor one for an item a line
          // above already judged.
          if (hit0) { var nk0 = at0 + "|" + hit0.name + "|" + hit0.did; if (noted0[nk0]) hit0 = null; else noted0[nk0] = 1; }
          // (Not a block's rounds or a tick alone: "6 rounds" on an AMRAP block's first movement, "done" on the others; the
          // heading's note says the block.)
          var pn0 = hit0 ? painSaid(hit0) : "";
          if (pn0) changes.push({ kind: "pain", keep: true, ex: short(hit0.name), why: pn0 + "; left as it is, check with them · last: " + (hit0.did || "not done") });
          else if (hit0 && hit0.did && hit0.did !== "not done" && hit0.did !== "done" && !/\brounds?\b/.test(hit0.did)) changes.push({ kind: "none", ex: short(hit0.name), why: (skipLine(bare) ? "a warm-up, cool-down or cardio line, left as it is" : "no rep target the draft can read; left as it is") + " · last: " + hit0.did });
        }
        return line;
      }
      // R11-9: a warm-up, cool-down or cardio line stays as Tom wrote it, and the notes say so (it was left out unseen).
      if (skipLine(bare)) { changes.push({ kind: "none", ex: short(nameOf(bare)), why: "a warm-up, cool-down or cardio line, left as it is" }); return line; }
      // R11-33 (28 Dec 2026): a one-line superset is two (or more) cards on the client's page, each with its own numbers and
      // report line ("Upright row 3x15-20 reps superset bicep curl 3x8-12": A1 and A2). Each movement is judged on its own
      // and gets its own suggestion, the first movement's first ("— this week: upright row: stay at 28 lb, same reps; bicep
      // curl: stay at 22.5 lb, same reps"); it was the first movement only. The first part before any ";" is the first
      // card's (plancards.js draftWeight reads its one weight); a later card's own part is for plancards.js to read.
      // (An all-out set's weight joined with " · " then shares the first part: no target from it, Tom's line weight stays.)
      var ss = heads[k] ? null : ssParts(bare);
      if (ss) {
        var parts = ss.map(function (x) { return x.line; });
        var sib = parts.map(function (p) { return { bare: p, own: own(p) }; }), gs = 0, says = [], last = null;
        parts.forEach(function (p, i) {
          var ppl = planLine(p), pfl = failure(p, ppl);
          if (!ppl && !pfl && i > 0) ppl = groupPlan(p, gs);  // "… superset with 6 superman towel pull ups": the group's sets
          if (i === 0 && ppl) gs = ppl.sets;
          var r = ppl || pfl ? judge(k, p, ppl, pfl, sib[i], sib.filter(function (o, j) { return j !== i; })) : null;
          says.push(r ? r.say : "");
          if (r) last = r.ch;
        });
        if (!says.some(Boolean)) return line;
        // One part per card, in the cards' order, each "<movement>: <suggestion>" ("as written" for no change), split by "; "
        // only (a suggestion's own ";" is a " · " here), so plancards.js can give each card its own part.
        var joined = says.map(function (sy, i) { return partLabel(parts[i], i) + ": " + (sy ? sy.replace(/\s*;\s*/g, " · ") : "as written"); }).join("; ");
        return put(bare, joined, last);
      }
      var r0 = judge(k, bare, pl, fl, null, null);
      return r0 ? put(bare, r0.say, r0.ch) : line;
    }
    // One line (or one movement of a one-line superset): its report item, the rules, and its note for Coach Tom (pushed on
    // changes). → {say, ch} for " — this week: …", or null to leave the line as it is.
    function judge(k, bare, pl, fl, me, sibs) {
      var plEnd = pl ? pl.end || 0 : 0;  // where Tom's planned numbers end (pl is narrowed to the planned sets below)
      var hit = null, prev = null;
      newest.some(function (m) { if (!fromDay(m)) return false; var x = pick(k, items(m.text), me, sibs); if (x) { hit = { it: x, at: m.at }; return true; } return false; });
      if (hit) noted0[String(hit.at) + "|" + hit.it.name + "|" + hit.it.did] = 1;  // R17-25
      if (!hit) { var nm = short(nameOf(bare)); changes.push({ kind: "none", ex: nm, why: "not in their reports " + (fallback ? "from the last 10 days" : "since this plan") + ", left as it is" }); return null; }
      older.some(function (m) { if (m.at >= hit.at || !fromDay(m)) return false; var x = pick(k, items(m.text), me, sibs); if (x) { prev = x; return true; } return false; });
      // R17-4 (28 Dec 2026): above / below plan by today's rules on the line the item was matched to (as the report card and Needs a
      // look judge it, by Tom's line): a short name's stale stored flag ("Bench press | … | Below plan: did 5, plan 8" on "3x8,
      // last set AMRAP") no longer holds the line back. It only takes a stored flag away; the draft's own rules below still
      // judge the sets (a flag it adds would only change the notes' wording).
      if (!heads[k] && (hit.it.above || hit.it.below) && g.HMFPlan && g.HMFPlan.liveFlags) {
        var lfk = g.HMFPlan.liveFlags(hit.it.name, hit.it.did, bare);
        if (lfk) hit.it = Object.assign({}, hit.it, { above: lfk.above ? hit.it.above : "", below: lfk.below ? hit.it.below : "" });
      }
      var x = hit.it, s = sets(x.did), sw = perSet(x.did, true), ex = heads[k] ? short(bare.replace(NUMBERING, "").replace(/\s*:\s*$/, "")) : short(x.name);
      if (!s) {
        var pn1 = painSaid(x);  // R14-6
        changes.push(pn1 ? { kind: "pain", keep: true, ex: ex, why: pn1 + "; left as it is, check with them · last: " + (x.did || "not done") } : { kind: "none", ex: ex, why: x.did === "not done" ? "not done last time, left as it is" : "nothing to count, left as it is" });
        return null;
      }
      // R9-9: a distance (or anything else the client's card logs with no rep target) isn't reps to add to or weight to raise.
      if (pl && !x.pain && !(fl && fl.how === "all") && noTarget(bare, pl)) {
        changes.push({ kind: "none", ex: ex, why: (pl.dist ? pl.dist + " is a distance, not reps" : "no rep target on their card") + "; left as it is · last: " + x.did }); return null;
      }
      // R13-12 (28 Dec 2026): each set keeps its own RIR (by place) through the cuts below.
      // R14-3: by place with the ticked sets that have no rep count ("✓") still in, then those left out.
      if (sw) {
        sw.forEach(function (r, i) { r.rir = i < s.rir.length ? s.rir[i] : null; });
        var swT = sw;  // R15-20: with the ticked sets in their places, for the AMRAP split below
        sw = sw.filter(function (r) { return !r.tick; });
        if (s.rir.length && sw.length === s.reps.length) s = Object.assign({}, s, { rir: sw.map(function (r) { return r.rir; }) });
      }
      // R12-15, R13-7, R13-1, R13-19 (28 Dec 2026): a line that declares warm-up sets ("2-3 warm up sets working up to a 5x5"),
      // logged with more sets than the card's own rows: the warm-ups are cut first, as the client's card cuts them (plancards.js
      // rangeFlags), and every slice after this (an AMRAP or back-off set, last time) is of the sets that are left. "45 lb × 5;
      // 55 lb × 3; 75 lb × 5, 5, 5, 5, 5" was judged as "5, 3, 5, 5, 5". The weight is the heaviest set's (R13-19: "45; 55; 65 lb
      // × 2; 75 lb × 5, 5, 5, 5" said "stay at 65 lb"). A stored "Below plan" from a page before the fix is read again.
      var wn = pl && !(fl && fl.how === "all") ? warmDecl(bare) : 0, warmed = false, tickedPlan = 0;
      // R15-7 (28 Dec 2026): a plain line logged with more sets than the card's own rows: its leading rows lighter than the
      // working weight are ramp-ups, cut the same way (135 × 5, 185 × 3, then 225 × 5 ×5 on a 5x5 drafted "below plan").
      // R15-17: the weight is the planned sets' heaviest, not a heavier extra set's after them (75 lb × 5 ×5, then 85 lb × 1
      // said "stay at 85 lb").
      var plainCut = !wn && pl && sw && !(fl && fl.how === "all") && pl.sets > 0;
      var rp0 = wn || plainCut ? rdPlan(bare) : null, own = wn || plainCut ? (rp0 && rp0.rows > 0 ? rp0.rows : pl.sets + (pl.extra || 0) + (fl && fl.how === "extra" ? 1 : 0)) : 0;
      if (plainCut && sw.length <= own) plainCut = false;
      if ((wn || plainCut) && sw) {
        var nW = fl && fl.how === "last" ? pl.sets - 1 : pl.sets, wc = warmCut(sw, nW, own, pl.lo, pl.hi, !wn);
        if (wc) { sw = wc.list; warmed = true; }
        var hv = heaviest(sw.slice(0, Math.max(1, nW))) || heaviest(sw);
        s = { w: hv.w || s.w, unit: hv.unit || s.unit, reps: sw.map(function (r) { return r.r; }), rir: sw.map(function (r) { return r.rir; }) };
      }
      // F34: the max-effort sets on their own: their reps, the total, and last time's total.
      var maxTxt = "", maxSay = "";
      if (fl) {
        var ps = sw || [], pp = prev ? perSet(prev.did) : null;  // R13-12: the sets left after the warm-ups
        var nPlan = fl.how === "all" ? 0 : fl.how === "last" ? Math.max(0, fl.sets - 1) : fl.sets;
        // R15-20 (28 Dec 2026): a set ticked with no reps ("45 lb × 20, ✓; 95 lb × 9") holds its place, so the planned and the
        // all-out sets are split by position before the ticks go; the AMRAP set was read as the second planned set ("below plan
        // (did 9, plan 20 reps)"). A planned set ticked with no reps is nothing to count: the weight stays (tickedPlan below).
        if (fl.how !== "all" && !warmed && swT && swT.some(function (r) { return r.tick; })) {
          var nP0 = nPlan;
          tickedPlan = swT.slice(0, nP0).filter(function (r) { return r.tick; }).length;
          ps = swT.slice(0, nP0).filter(function (r) { return !r.tick; });
          nPlan = ps.length;
          ps = ps.concat(swT.slice(nP0).filter(function (r) { return !r.tick; }));
        }
        var mx = ps.slice(nPlan), pmx = pp ? pp.slice(nPlan) : [], sum = function (a) { return a.reduce(function (t, r) { return t + r.r; }, 0); };
        var tot = sum(mx), ptot = sum(pmx), mw = mx.length ? mx[0].w : 0, mu = mx.length ? mx[0].unit : "";
        // R9-21 (27 Dec 2026): an AMRAP circuit with a time cap is logged as rounds ("AMRAP 12 min: 5 pull ups" → "6 rounds",
        // plancards.js amrapRounds, R6-12): "beat 6 rounds", not "beat 6 reps". The report says "rounds" (its setsText),
        // and a reader that offers amrapRounds is asked too (a weighted round reads "20 lb × 6", with no word).
        var rd = reader(), byRounds = /\brounds?\b/i.test(x.did) || !!(rd && typeof rd.amrapRounds === "function" && rd.amrapRounds(bare)), what = byRounds ? "rounds" : "reps";
        maxTxt = mx.length ? (mx.length > 1 ? mx.map(function (r) { return r.r; }).join(", ") + " = " + tot + " " + what : tot + " " + what) + (mw ? " at " + fmt(mw, mu) : "") + (ptot ? " (before " + ptot + ")" : "") : "";
        // R10 (28 Dec 2026): the suggestion is sent in the plan, and the client's page reads that whole line again: "beat 6
        // rounds" made an AMRAP circuit 6 sets of reps, "beat 9 reps" gave a max set a target of 9. No "N rounds / reps /
        // sets" or "AxB" in what the draft writes (tools/tests/test-r10-draft-tag-reader.js).
        maxSay = mx.length ? (byRounds ? "more rounds than last time (" + tot + ")" : "beat last time's " + (mx.length > 1 ? "total" : "best") + " (" + tot + ")") + (mw ? " at " + fmt(mw, mu) : "") : "";
        if (fl.how === "all") {
          if (!mx.length) { changes.push({ kind: "none", ex: ex, why: "nothing to count, left as it is" }); return null; }
          var fsay = x.pain ? (mw ? "go lighter (about " + fmt(round(mw * 0.9, mu), mu) + ") and stop if it hurts; tell me how it feels" : "an easier version or fewer reps, and stop if it hurts; tell me how it feels") : maxSay;
          changes.push({ kind: x.pain ? "pain" : "max", ex: ex, why: (x.pain ? "pain flagged: " + x.pain + " · " : byRounds ? "AMRAP, judged by the rounds done · " : "sets to failure, judged by their total · ") + "last: " + maxTxt +
            (heads[k] ? " · this week: " + fsay + " (kept out of the heading, so the block under it stays a block)" : "") });
          // R10-16: a heading keeps its words and its closing colon, so the client's page still draws the block under it.
          return heads[k] ? null : { say: fsay, ch: changes[changes.length - 1] };
        }
        // "last" / "extra": the planned sets by the usual rules, at their own weight; the max set apart.
        var plan = ps.slice(0, nPlan);
        if (!plan.length) { changes.push({ kind: "none", ex: ex, why: "nothing to count, left as it is" }); return null; }
        s = { w: plan[0].w, unit: plan[0].unit || s.unit, reps: plan.map(function (r) { return r.r; }), rir: s.rir.length ? plan.map(function (r) { return r.rir; }) : [] };  // R14-3
        sw = plan;
        pl = { sets: nPlan, lo: pl.lo, hi: pl.hi };
      }
      // R10-4: a back-off (or other extra) set after the planned ones: the planned sets judged and weighed on their own, the
      // extra set shown apart and left as Tom wrote it.
      var xTxt = "";
      if (!fl && pl.extra > 0) {
        var xs = sw || [], xp = xs.slice(0, pl.sets), xr = xs.slice(pl.sets);  // R13-1: after the warm-ups
        if (xp.length && xr.length) {
          var xw = wn ? heaviest(xp) : xp[0];  // R13-19: a warm-up line's weight is its heaviest working set's
          s = { w: xw.w, unit: xw.unit || s.unit, reps: xp.map(function (r) { return r.r; }), rir: s.rir.length ? xp.map(function (r) { return r.rir; }) : [] };  // R14-3
          sw = xp;
          xTxt = "; " + (xr.length === 1 ? "extra set " : "extra sets ") + xr.map(function (r) { return r.r; }).join(", ") + (xr[0].w ? " at " + fmt(xr[0].w, xr[0].unit) : "");
        }
      }
      // R10-31 (28 Dec 2026): a line that names a weight or a weighted implement ("with barbell", "dumbbell", "20kg"), logged
      // with the weight box empty, isn't bodyweight (the report leaves an empty box unlabelled, R9-38): the weight stays or
      // goes up, never "one more rep each set".
      var kit = !s.w && loaded(bare);  // R11-45: a lift named without its implement too
      var grp = sw && sw.length === s.reps.length ? byWeight(sw) : null;  // R11-37
      var rirs = s.rir.filter(function (v) { return v != null; });  // R13-12: the sets with an RIR, to print and average
      var did = (grp || s.reps.join(", ") + (s.w ? " at " + fmt(s.w, s.unit) : kit ? " reps (no weight logged)" : " reps")) + (rirs.length ? ", RIR " + rirs.join(", ") : "") + (x.eff ? ", " + x.eff.toLowerCase() : "");
      var all = s.reps.length >= pl.sets && s.reps.slice(0, pl.sets).every(function (r) { return r >= pl.lo; });
      if (warmed && all && x.below) x = Object.assign({}, x, { below: "" });  // R12-15: a stale flag from the warm-up sets
      // R11-21 (28 Dec 2026): the weight in the suggestion is in the unit Tom wrote ("185 lb", not "85 kg": the client's kg is
      // converted to his unit's plate step, and within half a step of his weight it is his), and when it isn't his weight the suggestion says so
      // ("stay at 45 lb (what you lifted, the plan said 40)"), so the card's text and its "Coach Tom:" weight don't disagree
      // unexplained. The note's "last:" stays as the client logged it.
      var pw = s.w ? planWeight(bare, plEnd, fl) : null, was = "";
      if (pw) {
        if (s.unit !== pw.u) {
          var cw = pw.u === "kg" ? s.w * 0.45359 : s.w * 2.20462;
          s.w = Math.abs(cw - pw.v) < (pw.u === "kg" ? 1.25 : 2.5) ? pw.v : round(cw, pw.u);
          s.unit = pw.u;
        }
        if (Math.abs(s.w - pw.v) > 1e-9) was = String(Math.round(pw.v * 10) / 10);
      }
      var atW = s.w ? fmt(s.w, s.unit) + (was ? " (what you lifted, the plan said " + was + ")" : "") : "";
      var top = all && s.reps.slice(0, pl.sets).every(function (r) { return r >= pl.hi; });
      var avg = rirs.length ? rirs.reduce(function (a, b) { return a + b; }, 0) / rirs.length : null;
      var room = avg != null ? avg >= 2 : x.eff === "Easy" || (x.eff !== "Hard" && !!x.above);
      if (avg == null && x.eff === "Normal" && top) room = true;
      var pwc = prev && !fl && wn ? warmCut(perSet(prev.did), pl.sets, own, pl.lo, pl.hi) : null;  // R12-15, R13-1: last time's warm-ups too
      var prevBelow = prev && (pwc ? !pwc.list.slice(0, pl.sets).every(function (r) { return r.r >= pl.lo; }) : prev.below || (function () { var ps = sets(prev.did); return ps && ps.reps.length >= pl.sets ? !ps.reps.slice(0, pl.sets).every(function (r) { return r >= pl.lo; }) : !!ps; })());
      var kind, say, why;
      if (x.pain) {
        kind = "pain";
        say = s.w ? "go lighter (about " + fmt(round(s.w * 0.9, s.unit), s.unit) + ") and stop if it hurts; tell me how it feels" : kit ? "go lighter (about 10% less weight) and stop if it hurts; tell me how it feels" : "an easier version or fewer reps, and stop if it hurts; tell me how it feels";
        why = "pain flagged: " + x.pain;
      } else if (tickedPlan) {  // R15-20
        kind = "hold"; say = s.w ? "stay at " + atW + ", same reps" : kit ? "same weight, same reps" : "same again";
        why = (tickedPlan === 1 ? "a planned set" : tickedPlan + " planned sets") + " ticked with no reps (nothing to count for it)";
      } else if (x.below || !all) {
        if (prevBelow) {
          kind = "down";
          say = s.w ? "a lighter week, about " + fmt(round(s.w * 0.9, s.unit), s.unit) + ", every rep clean" : kit ? "a lighter week, about 10% less weight, every rep clean" : "one set fewer, every rep clean";
          why = "below plan two reports running";
        } else {
          kind = "hold";
          say = s.w ? "stay at " + atW + " and get every rep" : kit ? "same weight, aim for every rep" : "same again, aim for every rep";
          why = "below plan" + (x.below ? " (" + x.below + ")" : "");
        }
      } else if (!top && pl.hi > pl.lo && x.eff !== "Hard" && !(avg != null && avg < 1)) {  // in a range, not at its top yet
        kind = s.w || kit ? "hold" : "up";
        var topR = "aim for the top of the range (" + pl.hi + ") each set";  // R10: not "8 reps" (read back as the target)
        say = s.w ? "stay at " + atW + " and " + topR : kit ? "same weight, " + topR : topR;
        why = "every rep in the range; the top of it next";
      } else if (room && top) {
        kind = "up";
        if (s.w) { var up = s.w + (s.unit === "kg" ? 2.5 : 5); say = fmt(up, s.unit) + " (up from " + (Math.round(s.w * 10) / 10) + (was ? ", the plan said " + was : "") + ")"; }
        else say = kit ? "add a little weight, and log it in the weight box" : "one more rep each set";
        why = "every rep done with reps to spare";
      } else {
        // R9-22 (27 Dec 2026): "close to failure" only when the report says so (RIR under 2, or Hard); with no RIR and no
        // effort given, the reason says that instead.
        kind = "hold"; say = s.w ? "stay at " + atW + ", same reps" : kit ? "same weight, same reps" : "same again";
        why = (avg != null && avg < 2) || x.eff === "Hard" ? "every rep done, but close to failure" : avg == null && !x.eff ? "every rep done (no RIR or effort given)" : "every rep done";
      }
      if (maxSay) { say += "; all-out set: " + maxSay; did += "; max set " + maxTxt; }  // R10: "max set" is the page's AMRAP word
      did += xTxt;
      changes.push({ kind: kind, ex: ex, why: why + " · last: " + did });
      return { say: say, ch: changes[changes.length - 1] };
    }
    var res = { text: out.join("\n"), changes: changes, reports: since.length };
    if (fallback) res.fallback = true;  // R14-14
    return res;
  }

  // The window on his dashboard. o: {plan, planAt, msgs, name, may, previewNote, st (kept per client), render(),
  //   send(text) → Promise<reply>, toBox(text)}
  function box(h, o) {
    var st = o.st, name = o.name;
    var kids = [h("h2", { text: "DRAFT NEXT WEEK" })];
    if (st.sentAt) kids.push(h("p", { class: "dw-ok", style: "margin:0 0 8px", text: "Sent to " + name + " ✓ It's their current plan now; last week's stays on their page." }));
    if (!st.open) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: "Suggestions from " + name + "'s plan and the reports since you sent it. You edit; nothing goes to " + name + " until you tap Send." }),
        h("button", { type: "button", class: "btn", text: "Draft next week", onclick: function () { var d = draft(o.plan, o.msgs, o.planAt); st.open = true; st.d = d; st.text = d.text; st.err = ""; st.sentAt = 0; o.render(); } }));
      return h("div", { class: "win" }, kids);
    }
    var d = st.d, moved = d.changes.filter(function (c) { return c.kind !== "none"; });
    kids.push(h("p", { class: "note", style: "margin:0 0 8px", text: d.reports ? (d.fallback ? "No reports since your plan yet; these use the last 10 days (before it): " + d.reports + " report" + (d.reports === 1 ? "" : "s") + ". " :
      "From " + d.reports + " report" + (d.reports === 1 ? "" : "s") + " since your plan. ") + (moved.length ? "Suggested changes (only you see these notes):" : "Nothing to change from the reports.") :
      "No workout reports since your plan, so nothing changes yet. Send comes on once " + name + " sends a report; you can still put it in the plan box." }));
    if (d.reports && d.changes.length) kids.push(h("ul", { class: "dw-ch" }, d.changes.map(function (c) {
      var lab = c.keep ? "⚠ Pain noted" : { up: "▲ Up", hold: "■ Hold", down: "▼ Lighter week", pain: "⚠ Go lighter", none: "Same", max: "● Beat it" }[c.kind];  // R14-6: a line left as it is
      return h("li", { class: c.kind }, [h("b", { text: c.ex + " · " + lab }), h("small", { text: c.why })]);
    })));
    var none = !d.reports;  // nothing to go on since the last plan: Send stays off (25 Dec 2026); the plan box still works
    var ta = h("textarea", { class: "dw-t", maxlength: "10000", "aria-label": "Next week's plan for " + name, oninput: function (e) { st.text = e.target.value; sendB.disabled = none || !st.text.trim() || st.busy || !o.may; } });
    ta.value = st.text;
    var sendB = h("button", { type: "button", class: "btn solid", text: st.busy ? "Sending…" : "Send to " + name + " as next week's plan", onclick: function () {
      if (none || !st.text.trim() || st.busy || !o.may) return;
      st.busy = true; st.err = ""; o.render();
      o.send(st.text.trim()).then(function (reply) {
        st.busy = false;
        if (reply && reply.ok) { st.open = false; st.sentAt = Date.now(); } else st.err = (reply && reply.error) || "That didn't send. Please try again.";
        o.render();
      }).catch(function () { st.busy = false; st.err = "That didn't send. Check your connection and try again."; o.render(); });
    } });
    sendB.disabled = none || !st.text.trim() || st.busy || !o.may;
    kids.push(ta, h("div", { class: "dw-acts" }, [o.may ? null : h("p", { class: "note", style: "margin:0", text: o.previewNote }),
      st.err ? h("div", { class: "dw-err", text: st.err }) : null, sendB,
      h("button", { type: "button", class: "btn", text: "Put it in the plan box instead", onclick: function () { st.open = false; o.toBox(st.text); } }),
      h("button", { type: "button", class: "btn", style: "border-color:var(--frame-dim);color:var(--muted)", text: "Close the draft", onclick: function () { st.open = false; o.render(); } })]));
    return h("div", { class: "win" }, kids);
  }

  g.HMFDraft = { draft: draft, box: box, _planned: planned, _sets: sets, _names: names, _heading: heading, _reportDay: reportDay, _failure: failure, _perSet: perSet };
})(typeof window !== "undefined" ? window : this);
