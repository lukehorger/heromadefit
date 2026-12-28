// "Logs as" under each card of Coach Tom's live preview (C1, Luke said Yes 27 Dec 2026). The preview showed Tom's words,
// not how the client's logger reads them, so a line read wrong ("3x34kg" logs as 34 reps) couldn't be caught before
// sending. Each card now gets one quiet line, read from the client's own logger: the page builds the real cards with
// their set grids out of sight (nothing is saved or sent) and reads what they show: how many sets, reps or seconds (a
// countdown timer), each side, the rest timer (Tom's, or the default when he gave none), straight into the next
// exercise in a superset, or a line that only sets the rest. A line likely read wrong is shown in the warning colour.
// Clients see no change. ON_LOGAS = false switches it off.
(function (g) {
  "use strict";
  var ON_LOGAS = true;

  (function css() {
    var st = document.createElement("style");
    st.textContent = ".la-line{margin:6px 0 0;font:500 12px/1.45 var(--mono);color:var(--muted);grid-column:1 / -1}" +
      ".la-line b{color:var(--ice);font-weight:600}.la-line.warn{color:var(--warn)}.la-line.warn b{color:var(--warn)}";
    document.head.appendChild(st);
  })();

  function txt(el) { return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  // R10-2: a rest time by a rest word: "rest 90 sec", "2 minutes rest", "a minute between sets", "60 seconds recovery".
  var REST_T = "(?:\\d+\\s*-?\\s*(?:s|secs?|seconds?|mins?|minutes?)|(?:an?|one|two|three|four|five)\\s+(?:secs?|seconds?|mins?|minutes?))\\b";
  var RESTED = new RegExp("\\b(?:rest|resting|break|recover(?:y)?|between)\\b[^.;]{0,30}?\\b" + REST_T + "|\\b" + REST_T + "\\s+(?:of\\s+)?(?:rest|resting|break|recovery|between)\\b", "i");
  // R10-2: the rows past Tom's planned sets: "AMRAP" by the client page's own AMRAP rule (plancards.js planOf and amrapOf,
  // through HMFPlan's read hook, as draftweek.js reads them), else "extra" (a back-off, drop or bonus set).
  var RD;
  function reader() {
    if (RD === undefined) { RD = null; try { if (g.HMFPlan) g.HMFPlan(function () { return null; }, { read: function (x) { RD = x; } }); } catch (e) { RD = null; } }
    return RD && typeof RD.planOf === "function" && typeof RD.amrapOf === "function" ? RD : null;
  }
  function xKind(line) {
    var r = reader();
    if (!r) return "extra";
    try { var pl = r.planOf(line); return r.amrapOf(line, pl.end) === "extra" ? "AMRAP" : "extra"; } catch (e) { return "extra"; }
  }
  // One card of the real logger → {say, warn}.
  function read(li) {
    var t = li.querySelector(".t"), c = t ? t.cloneNode(true) : null, log = li.querySelector(".fb-ex"), warn = [];
    if (c) [].forEach.call(c.querySelectorAll(".tp-rest-wrap,.tp-rest,button,a,p"), function (x) { x.remove(); });
    var line = "";  // its words, with a space between the parts the card draws separately ("3×12" "Rest 1:30")
    if (c) { var w = document.createTreeWalker(c, 4), nd; while ((nd = w.nextNode())) line += " " + nd.nodeValue; line = line.replace(/\s+/g, " ").trim(); }
    var restBtn = li.querySelector(".tp-rest-btn"), restTag = li.querySelector(".tp-rest");
    // R1-13 (27 Dec 2026): an EMOM or on/off interval card has the ▶ Start timer and a rounds-done box, no set rows; its
    // "⏱ EMOM 12:00" tag is the timer's length, not a rest. It read as "1 set, reps not set · rest 12:00".
    var iv = li.querySelector(".fb-ex-iv");
    if (iv) {
      var go = txt(iv.querySelector(".tp-iv")).replace(/^▶\s*Start\s*/i, ""), of = /\(of (\d+)\)/.exec(txt(iv.querySelector(".tp-iv-row"))), nR = of ? +of[1] : 0;
      var clk = /(\d+:\d\d)/.exec(go), rounds = nR + (nR === 1 ? " round" : " rounds");
      return { say: (/^EMOM\b/i.test(go) ? "EMOM timer: " + rounds + " of 1:00" : "interval timer" + (clk ? " " + clk[1] : "") + ": " + rounds + " on and off") + ", logs the rounds done", warn: [] };
    }
    if (!log) {
      var rs = /(\d+:\d\d)/.exec(txt(restTag));
      if (rs) return { say: "a rest line: sets the rest timer to " + rs[1], warn: [] };
      // R8-8 (27 Dec 2026): the client page's own rest-line test (plancards.js restLine); since R8-22 a rest line on its own
      // is the rest of the exercise above it (or the whole day's when it says so), not every set's.
      var hr = g.HMFPlanRest, rl = hr && hr.line ? hr.line(line) : (/^\s*(?:rest|take)\b/i.test(line) ? 1 : 0);
      return { say: rl ? "a rest line: " + (rl > 1 ? Math.floor(rl / 60) + ":" + ("0" + rl % 60).slice(-2) + " rest for the exercise above it" : "the rest for the exercise above it") : "a line to tick", warn: [] };
    }
    // R10-2 (28 Dec 2026): everything below comes from the card the client gets: the third column's header (REPS, SEC, MIN,
    // M, KM, MI, YD, CAL or ROUNDS, with "/SIDE" when each side), and every row's own placeholder. It read only SEC and
    // ROUNDS headers and row 1's number, so "Farmer carry 3 x 40 m" said "3 sets × 40 reps · check: 40 reads as reps", a run
    // by minutes or km said reps, "each side" was lost on reps, and "Bench 3x8 then 2 AMRAP sets" said "5 sets × 8 reps".
    var hd = [].map.call(log.querySelectorAll(".st-grid .hd"), txt), col = hd[2] || "REPS", what = col.replace(/\s*\/\s*SIDE$/i, "").toUpperCase();
    var side = /\/\s*SIDE$/i.test(col), timed = what === "SEC", reps = what === "REPS";
    // R9-24 (27 Dec 2026): a timed AMRAP circuit's card logs ROUNDS (plancards.js amrapRounds, R6-12), so it isn't "reps
    // not set" and its rounds are counted.
    var byRounds = what === "ROUNDS";
    var rows = log.querySelectorAll(".st-grid .sn").length || 1;
    // Each row's weight box, then its count box (plancards.js exerciseLog); a row past Tom's planned sets (an AMRAP or
    // back-off set) shows "–": no target.
    var inputs = log.querySelectorAll(".st-grid input"), ph = [], wph = [];
    for (var j = 0; j < rows; j++) {
      var b = inputs[2 * j + 1], v = b ? String(b.getAttribute("placeholder") || "").trim() : ""; ph.push(v === "–" ? "" : v);
      var wb = inputs[2 * j], wv = wb ? String(wb.getAttribute("placeholder") || "").trim() : ""; wph.push(wv === "–" ? "" : wv);  // R11-36
    }
    // R11-36 (28 Dec 2026): the weight column's unit (its "LB ⇄" / "KG ⇄" header), for an extra row's own weight.
    var wu = /\bKG\b/i.test(hd[1] || "") ? "kg" : "lb", repW = function (v) { return v === "1" ? " rep" : " reps"; };
    // The planned sets are the first run of rows with the same number; each run after them is extra rows: an AMRAP or
    // back-off set with no target ("–"), or one with its own (a "then 1 back-off set of 12" row).
    var hint = ph[0] || "", planned = rows, runs = [];
    if (hint) {
      planned = 1; while (planned < rows && ph[planned] === hint) planned++;
      for (var k = planned; k < rows; k++) { var lr = runs[runs.length - 1]; if (lr && lr.v === ph[k]) { lr.n++; if (lr.w !== wph[k]) lr.w = ""; } else runs.push({ v: ph[k], n: 1, w: wph[k] }); }
    }
    var UNIT = { MIN: "min", M: "m", KM: "km", MI: "mi", YD: "yd", CAL: "cal" }, unitW = UNIT[what];
    var sets = function (k) { return k + (k === 1 ? " set" : " sets"); }, say;
    if (timed) say = hint ? planned + " × " + hint + " sec countdown" : rows + (rows === 1 ? " timed set" : " timed sets") + ", seconds not set";
    // R12-12 (28 Dec 2026): a fixed one-line circuit ("Circuit, 3 rounds: 20 walking lunges, 15 sit ups") is a ROUNDS card
    // too, with its round count in the box (plancards.js pl.circ, R11-22: reported "3 of 3 rounds"): "rounds done, of 3",
    // not "(AMRAP)". A timed AMRAP's rounds box has no number (R9-24): still "rounds done (AMRAP)".
    else if (byRounds) say = (rows === 1 ? "" : rows + " sets: ") + (/^\d+$/.test(hint) ? "rounds done, of " + hint : "rounds done (AMRAP)");
    else if (unitW) say = hint ? sets(planned) + " × " + hint + " " + unitW : sets(rows) + ", " + (what === "MIN" ? "minutes" : what === "CAL" ? "calories" : "distance") + " not set";
    else say = hint ? sets(planned) + " × " + hint + (reps ? repW(hint) : " " + what.toLowerCase()) : sets(rows) + ", reps not set";  // R11-36: "1 rep"
    if (side) say += ", each side";
    runs.forEach(function (x) {
      // R11-36: an AMRAP row with Coach Tom's weight in its weight box is "+ 1 AMRAP set at 95 lb", not "(no target)".
      say += " + " + x.n + " " + (x.v ? "extra" : xKind(line)) + (x.n === 1 ? " set" : " sets") + (x.v ? " × " + x.v + (timed ? " sec" : unitW ? " " + unitW : reps ? repW(x.v) : " " + what.toLowerCase()) : x.w && /^\d+(?:\.\d+)?$/.test(x.w) ? " at " + x.w + " " + wu : " (no target)");
    });
    var rest = "";
    if (restBtn) {
      var rb = txt(restBtn), m = /Rest (\d+:\d\d)/.exec(rb);
      rest = m ? "rest " + m[1] + (/default/.test(rb) ? " (default)" : "") + (/after the superset/.test(rb) ? " after the superset" : "") : "";
      // R10-2: only a rest time Tom wrote (a clock, or a number of seconds or minutes by a rest word) can be one "not read";
      // "rest as needed" or a run's "30 minutes" is none.
      var wrote = /\b(?:rest|break|recover(?:y)?)\b[^.;]*?(\d+:\d\d)|(\d+:\d\d)\s*(?:of\s+)?(?:rest|break)\b/i.exec(line), wc = wrote ? wrote[1] || wrote[2] : "";
      var wroteT = wc || RESTED.test(line);
      if ((/default/.test(rb) && wroteT) || (wc && m && wc.replace(/^0/, "") !== m[1])) warn.push("the rest written here" + (wc ? " (" + wc + ")" : "") + " wasn't read");
    } else if (restTag) {
      var tt = txt(restTag);
      rest = /straight into/.test(tt) ? tt.replace(/^→\s*/, "") : /(\d+:\d\d)/.test(tt) ? "rest " + /(\d+:\d\d)/.exec(tt)[1] : "";
    } else rest = "no rest timer";
    // The reps-only checks run only on a card that logs reps.
    var n = parseInt(hint, 10);
    if (reps && n > 30) warn.push(n + " reads as reps");
    // R10-2: only when the card shows that number as the reps, or no reps at all ("6x 100lb sandbag" logs 6 reps at 100 lb).
    var xw = /\d+\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)\s*(?:kg|kgs|lb|lbs|pounds?)\b/i.exec(line);
    if (reps && xw && (!hint || hint === xw[1].replace(/\s+/g, ""))) warn.push("the number after × is read as reps, not weight");
    // R10-2: a tempo cue isn't a hold ("Each rep should take about 5 seconds", Tom's real h5 and h19): a clause that
    // names a rep is left out of the seconds check, as a rest is.
    // R11-20 (28 Dec 2026): nor is a pause or tempo cue ("Romanian deadlift 3x8-10, 2 second pause at the bottom", "3 second
    // negatives", "hold at the top for 2 seconds"): it warned "write 3 sets of 8-10 sec", advice that would make the lift a
    // countdown. A hold of its own ("hold for 30 seconds") still warns.
    var CUE = /\b(?:reps?|pause[sd]?|pausing|negatives?|eccentrics?|tempo|lower(?:ing)?|descents?|descending|squeeze|hold\s+(?:it\s+)?(?:at|in)\s+the\s+(?:top|bottom))\b/i;
    var noTempo = line.split(/[.;,]/).filter(function (c) { return !CUE.test(c); }).join(". ");
    if (reps && hint && /\d\s*(?:sec|secs|seconds?)\b/i.test(noTempo.replace(/\b(?:rest|break)\b[^.;,]*|\d+\s*(?:sec|secs|seconds?)\s+(?:of\s+)?(?:rest|break)\b/gi, ""))) warn.push("seconds are written but it logs reps (write \"" + planned + " sets of " + hint + " sec\" for a countdown)");
    // R10-2: "rounds" warns only when Tom's round count isn't the card's number of set rows ("Circuit, 4 rounds of 10
    // burpees" is 4 rows: nothing lost).
    var rn = /(\d+)\s+rounds?\b/i.exec(line);
    if (rn && !byRounds && +rn[1] !== rows) warn.push("rounds aren't counted, only sets");
    return { say: say + (rest ? " · " + rest : ""), warn: warn };
  }
  // look: the preview box Tom sees (its cards as drawn); text: his plan as typed.
  function mark(h, look, text) {
    if (!ON_LOGAS || !g.HMFPlan || !look || !text) return;
    var shown = look.querySelectorAll("li.tp-ex");
    if (!shown.length) return;
    var real;
    try {
      var box = h("div", {}, g.HMFPlan(h, { send: function () {} }).training("", { text: text, sent_at: "logas-preview" }, false));
      real = box.querySelectorAll("li.tp-ex");
    } catch (e) { return; }
    if (real.length !== shown.length) return;  // never guess which card is which
    [].forEach.call(shown, function (li, i) {
      var x = read(real[i]);
      li.appendChild(h("p", { class: "la-line" + (x.warn.length ? " warn" : "") }, [h("b", { text: "Logs as: " }), x.say + (x.warn.length ? " · check: " + x.warn.join("; ") : "")]));
    });
  }
  g.HMFLogAs = { mark: mark, read: read };
})(window);
