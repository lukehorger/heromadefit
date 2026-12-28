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
    var hd = [].map.call(log.querySelectorAll(".st-grid .hd"), txt), what = hd[2] || "REPS", timed = /SEC/.test(what);
    // R9-24 (27 Dec 2026): a timed AMRAP circuit's card logs ROUNDS (plancards.js amrapRounds, R6-12), so it isn't "reps
    // not set" and its rounds are counted.
    var byRounds = /^ROUNDS/.test(what);
    var rows = log.querySelectorAll(".st-grid .sn").length || 1;
    var inputs = log.querySelectorAll(".st-grid input"), hint = inputs[1] ? String(inputs[1].getAttribute("placeholder") || "") : "";
    if (hint === "–") hint = "";
    var say = rows + (rows === 1 ? " set" : " sets");
    if (timed) say = (hint ? rows + " × " + hint + " sec countdown" : rows + (rows === 1 ? " timed set" : " timed sets") + ", seconds not set") + (/SIDE/.test(what) ? ", each side" : "");
    else if (byRounds) say = (rows === 1 ? "" : rows + " sets: ") + "rounds done (AMRAP)";
    else say += hint ? " × " + hint + " reps" : ", reps not set";
    var rest = "";
    if (restBtn) {
      var rb = txt(restBtn), m = /Rest (\d+:\d\d)/.exec(rb);
      rest = m ? "rest " + m[1] + (/default/.test(rb) ? " (default)" : "") + (/after the superset/.test(rb) ? " after the superset" : "") : "";
      var wrote = /\b(?:rest|break)\b[^.;]*?(\d+:\d\d)|(\d+:\d\d)\s*(?:of\s+)?(?:rest|break)\b/i.exec(line), wc = wrote ? wrote[1] || wrote[2] : "";
      if ((/default/.test(rb) && /\b(?:rest|break)\b|\d:\d\d/i.test(line)) || (wc && m && wc.replace(/^0/, "") !== m[1])) warn.push("the rest written here" + (wc ? " (" + wc + ")" : "") + " wasn't read");
    } else if (restTag) {
      var tt = txt(restTag);
      rest = /straight into/.test(tt) ? tt.replace(/^→\s*/, "") : /(\d+:\d\d)/.test(tt) ? "rest " + /(\d+:\d\d)/.exec(tt)[1] : "";
    } else rest = "no rest timer";
    var n = parseInt(hint, 10);
    if (!timed && !byRounds && n > 30) warn.push(n + " reads as reps");
    if (/\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:kg|kgs|lb|lbs|pounds?)\b/i.test(line)) warn.push("the number after × is read as reps, not weight");
    if (!timed && hint && /\d\s*(?:sec|secs|seconds?)\b/i.test(line.replace(/\b(?:rest|break)\b[^.;,]*|\d+\s*(?:sec|secs|seconds?)\s+(?:of\s+)?(?:rest|break)\b/gi, ""))) warn.push("seconds are written but it logs reps (write \"" + rows + " sets of " + hint + " sec\" for a countdown)");
    if (/\brounds?\b/i.test(line) && !byRounds) warn.push("rounds aren't counted, only sets");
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
