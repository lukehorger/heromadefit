// Coach Tom's training plans as cards (Luke, 21 Dec 2026), shared by the client page (index.html) and Tom's dashboard
// (coach.html, as a live preview under his training box). Plain rules run on the phone, no AI: Tom keeps writing free
// text, one exercise per line. Each line becomes a numbered card with its sets, reps, holds and rests in gold and a Done
// tick (kept on that phone only). Day names on their own lines ("Monday:", "Tue - legs") fold a week by day, today's
// first; a one-day plan's "Tuesday: Easy run" first line is its heading.
//   HMFPlan(h).training(title, {text, sent_at}, preview) → nodes. preview: Tom's view, nothing is kept.
// Workout reports (Luke, 22 Dec 2026): on the client page each workout gets an optional check-in (sleep, energy, a
// note), a log on each ticked exercise (what they did, Easy / Normal / Hard, pain) and "How did it go?". Send makes
// one plain-text message ("📋 WORKOUT REPORT …", up to the script's 6,000 characters for reports) in their thread with Tom;
// report(text) draws that message as a card on both pages. Kept on the phone until sent, under the ticks' key + "fb".
//   HMFPlan(h, {send(text) → Promise<reply>, sent(reply)}).training(...);  HMFPlan(h).report(text) → node or null.
// Other training (Luke, 22 Dec 2026: judo Tue/Thu nights isn't in Tom's plan): log() is a small box for anything
// outside the plan (Judo / Run / Lift / Other, day, minutes, effort, note). It sends one "✅ TRAINING LOG …" message;
// report() draws that as a card too. Type and minutes per type are remembered on the phone (localStorage hmf-log:fb).
// The Mac reads Luke's own logs and reports back into his week file (sync/src/fitcoach/own_log.py): keep the format.
// Sets (Luke, 22 Dec 2026, "like Hevy"): each exercise logs set rows (weight, reps, optional RIR with a "?" help) with
// a ✓ per set. Ticking a set starts a rest timer (bar at the bottom, optional ping) using Tom's rest from that line,
// or a "Rest …" line of its own, else 1:30 (2:00 on Luke's link, 26 Dec 2026). Ticking the last set ticks the exercise. The report's "what you did" is
// made from the sets: "95 lb × 7, 8, 5 · RIR 2, 1, 0" (+ " · " notes).
// Watch Coach Tom (24 Dec 2026, LOCAL PREVIEW ONLY until Tom agrees): off unless the page defines window.HMF_CLIPS,
// [{name, aliases, url}], which only the Mac's preview server (tools/preview/server.py) does. An exercise whose name
// matches a clip exactly (exKey, so "push ups" never attaches to "decline push ups") gets "▶ Watch Coach Tom", which
// opens a player under the card (plays on the tap, with sound; Close stops it). With no HMF_CLIPS nothing changes.
// LUKE-ONLY UNTIL TOM AGREES (24 Dec 2026, Luke: "Go ahead with both"): private.js may set HMF_CLIPS after this file has
// loaded, when Luke's own device reaches his Mac over his tailnet; the player's styles are then added on first use
// (clipCss). 29 Dec 2026 (Luke): for every member now (HMFPrivate.youtube()), an exercise with no clip of Tom's gets a chosen YouTube stand-in when private.js
// loaded one (window.HMF_YT; a privacy-enhanced youtube-nocookie embed, nothing from YouTube loads until the tap), else a
// quieter "Search YouTube" link,
// and opts.track (a free-member workout track, private.js) words the report as saved on the phone, not sent to Tom.
// Where private.js isn't started (Tom's dashboard, previews, friend links) nothing here changes.
// Form-check videos (Luke, 25 Dec 2026), totally optional: with opts.video (formvideo.js, only for Tom's 1:1 clients) each
// exercise's log gets a quiet "🎥 Add form video" + "optional" (up to 3 per exercise, 6 per report), with a picture of
// each and its upload state. The report's line for that exercise says "🎥 2 form videos"; opts.send(text, vids) sends the
// videos' ids with it, and the page sends the report once they're up. Reports with no video are sent exactly as before.
// report(text, ctx) shows a calm blue "🎥 Form check" badge; on Tom's dashboard ctx.formBadge / ctx.videoBox(n) put his
// badge and the players in (coach.html). calendar() events can carry a note line (e.g. videos to watch before a call).
// Custom workouts (Luke, 25 Dec 2026; Luke-only, private.js): opts.custom {label, name, primary "send"|"save", save(text),
// coach(text) or null, sent(reply)} words the log as the person's own and ends with two buttons, "Send to Coach Tom" and
// "Save for me". Every such report starts with the label line ("⚠️ CUSTOM WORKOUT · made by Luke, not part of Coach Tom's
// plan"), then the usual report. report() draws that line as a purple banner over the card (both pages), and nothing
// that counts Tom's plan (day badges, "this week", Needs a look, the client list) reads it, since its first line isn't
// "📋". Progress marks exercises that only ever came from custom workouts (messages with m.custom) "CUSTOM".
// 27 Dec 2026 (live for every client, each with its own switch: ON_NOTES, ON_BLOCKS, ON_EMOM, ON_WEIGHT, ON_LINKS below
// privateOn()): Tom's notes and headings aren't exercises, round blocks, the EMOM timer, his weight as set 1's target, links.
(function () {
  var CO = window.HMF_COACH;  // coach.js: the coach's name in the cards' wording (Release C part 2)
  // Default rest when Tom's line gives none (26 Dec 2026, Luke: 2:00 on his own link; everyone else 1:30 until Tom
  // picks a default on the 28 Dec call). index.html calls HMFPlanRest.set(120) once HMFPrivate.mine says it's Luke's link,
  // and (28 Dec 2026, Tom: 2:00 for everyone) when the script's flag rest_2min is on (restDefault there).
  var DEF_REST = 90;
  // The script takes workout reports up to 6,000 characters (Code.gs MAX_REPORT_CHARS) and any other message up to 2,000
  // (MAX_MSG_CHARS). 27 Dec 2026: the page refused reports over 2,000, so a long session of Tom's couldn't be sent.
  var MAX_REPORT = 6000, MAX_MSG = 2000;
  window.HMFPlanRest = { set: function (s) { if (s >= 15 && s <= 900) DEF_REST = s; }, get: function () { return DEF_REST; },
    // R8-8 (27 Dec 2026): the one rest-line test (restLine, below), for Tom's week view, the workout card and "Logs as".
    line: function (l) { return restLine(l); } };
  // "Take 2-3 minutes resting", "Rest 90 sec", "1 min rest" → seconds (the lower end), else 0.
  // 27 Dec 2026 (F17): a clock too ("rest 2:00", "Rest: 1:30", "(2:00 rest)", "2:00 rest"), "90s rest", "60 sec between sets".
  // R8-40 (27 Dec 2026): a number word or "a minute" too ("Take two minutes rest", "Rest a minute between sets").
  // R9-27 (27 Dec 2026): a run's walk or jog between ("6 x 400 m at 5k pace, 90 sec walk between", "60 sec recovery").
  // R8-7: a line that starts "Take" and a time, with no rest word ("Take 60 seconds", "Take about 90 seconds") is that rest.
  // R9-1 (27 Dec 2026): only when nothing but the rest follows the time (a rest word, "between", "before", "after",
  // "then", "and go again", "to recover", a comma or the end): "Take 10 minutes on the bike to warm up", "Take 2 minutes
  // to foam roll your quads" and "Take 30 seconds to stretch your hip flexors" are exercises, not rests (TAKE_REST too).
  // Moved out of HMFPlan (it reads nothing of it) so the rest-line test can be shared.
  // R10 follow-up (27 Dec 2026, from Draft next week): a line Tom sent from a draft ends in " — this week: <suggestion>"
  // ("Back squat 3x5 at 100 lb — this week: 105 lb (up from 100)"). The suggestion is never part of the line: every reader
  // (planOf, wtOf, restOf, restLine, ivOf, amrapOf, amrapRounds, exName, noteKind, groups) reads the line without it, and
  // the card shows it as a plain note under the card (layout's tag, by the line it came from). One thing in it is read:
  // a single weight before any ";" ("105 lb", "62.5 kg") is Coach Tom's new target, the card's main weight (draftWeight);
  // the weight of an extra or AMRAP set on the line ("… 1xAMRAP with 95lbs") stays on that set's row.
  var DRAFT_TAG = /\s+—\s+this week:\s*(.*)$/i;
  function untag(l) {
    return String(l == null ? "" : l).replace(DRAFT_TAG, "");
  }
  function draftTag(l) {
    var m = DRAFT_TAG.exec(String(l == null ? "" : l));
    return m ? m[1].trim() : "";
  }
  // R11-23 (28 Dec 2026): a single time or distance before any ";" ("45 min", "6 km") → {v, k ("min" or the distance unit)}.
  function draftPlan(say) {
    var head = String(say || "").split(";")[0], all = head.match(/\d+(?:\.\d+)?\s*(?:minutes?|mins?|km|kms|k|mi|miles?|m|metres?|meters?)\b/gi) || [];
    if (all.length !== 1 || /\d\s*(?:kgs?|kilos?|lbs?|pounds?)\b/i.test(head)) return null;
    var m = /(\d+(?:\.\d+)?)\s*([a-z]+)/i.exec(all[0]), u = m[2].toLowerCase();
    return { v: m[1], k: /^min/.test(u) ? "min" : /^(?:km|kms|k)$/.test(u) ? "km" : /^mi/.test(u) ? "mi" : "m" };
  }
  function draftWeight(say) {
    var head = String(say || "").split(";")[0], ws = head.match(/\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b/gi) || [];
    if (ws.length !== 1) return null;
    var m = /(\d+(?:\.\d+)?)\s*(kgs?|kilos?|lbs?|pounds?)/i.exec(ws[0]), u = /^k/i.test(m[2]) ? "kg" : "lb", v = parseFloat(m[1]);
    return v > 0 && v <= 1000 ? { v: v, u: u, text: m[1] + " " + u, n: 1, at: -1 } : null;
  }
  function restOf(text) {
    var W = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    text = (typeof untag === "function" ? untag(text) : String(text == null ? "" : text)).replace(/\ba\s+minute\s+(?:and|&)\s+a\s+half\b/gi, "90 seconds").replace(/\bhalf\s+a\s+minute\b/gi, "30 seconds")
      .replace(/\b(?:a|one)\s+(minute|min)\b/gi, "1 $1")
      .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b(?=(?:\s*(?:-|–|to)\s*\w+)?\s*-?\s*(?:secs?|seconds?|mins?|minutes?)\b)/gi, function (w) { return String(W.indexOf(w.toLowerCase()) + 1); });
    var c = /(?:\brest(?:ing)?|\bbreak)\b[^.;\d]*?(\d{1,2}):([0-5]\d)\b/i.exec(text) || /\b(\d{1,2}):([0-5]\d)\s*(?:of\s+)?(?:rest(?:ing)?|break)\b/i.exec(text) || /^\s*(?:then\s+)?take\s+(?:(?:about|around|approximately|approx\.?|roughly|another)\s+)?(\d{1,2}):([0-5]\d)\b(?=\s*(?:(?:of\s+|for\s+)?(?:rest(?:ing)?|break|off|recovery)\b|between\b|before\b|after\b|then\b|and\s+(?:go|repeat|start)\b|to\s+(?:rest|recover|catch)\b|[,.;)!]|$))/i.exec(text);
    if (c) { var cs = parseInt(c[1], 10) * 60 + parseInt(c[2], 10); return cs >= 10 && cs <= 900 ? cs : 0; }
    // R10-6 (27 Dec 2026): "<time> recovery" is a rest only where the time starts its clause ("8 x 200m, 60 sec recovery",
    // "60 sec recovery") or the line has sets; "Easy jog 10 minutes recovery" and "Bike 10 min recovery" are the jog's
    // and the ride's own minutes (no 10:00 rest timer after them).
    // R11-30 (28 Dec 2026): "Recover 2 minutes" where it starts a clause ("Bench press 4x6 @ 135 lb. Recover 2 minutes", "…,
    // recover 2 minutes"), as recov() reads a clause start; it was only read at the start of the line.
    function recov(r) {
      if (!r) return null;
      var before = text.slice(0, r.index);
      return /(?:^|[,;(]|\.\s|\b(?:then|with|and)\s)\s*(?:an?\s+)?$/i.test(before) || /\d\s*[x×]\s*\d|\b\d+\s+(?:sets?|rounds?|reps?)\b/i.test(text) ? r : null;
    }
    var m = /(?:\brest(?:ing)?|\bbreak)\b[^.;]*?(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s\b|minutes?|mins?|m\b)/i.exec(text)
      || /(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?|m)\s+(?:of\s+)?(?:rest(?:ing)?|break)\b/i.exec(text)
      || /(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?)\s+between\s+(?:sets|rounds|each)\b/i.exec(text)
      || /(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?)\s+(?:(?:easy|slow)\s+)?(?:(?:walk(?:ing)?|jog(?:ging)?|float)\s+(?:between|back|recovery|rest)\b|between\s+(?:reps|intervals|efforts|runs|repeats)\b)/i.exec(text)
      || recov(/(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?)\s+(?:(?:easy|slow)\s+)?recovery\b(?!\s+(?:pace|run|jog|ride|walk|spin|swim|row|bike))/i.exec(text))
      || /(?:^|[,;(]|\.\s)\s*(?:then\s+)?recover(?:y)?\s+(?:for\s+)?(?:(?:about|around|approximately|roughly)\s+)?(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?)\b/i.exec(text)
      || /^\s*(?:then\s+)?take\s+(?:(?:about|around|approximately|approx\.?|roughly|another|at\s+least|up\s+to)\s+)?(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(seconds?|secs?|s|minutes?|mins?)\b(?=\s*(?:(?:of\s+|for\s+)?(?:rest(?:ing)?|break|off|recovery)\b|between\b|before\b|after\b|then\b|and\s+(?:go|repeat|start)\b|to\s+(?:rest|recover|catch)\b|[,.;)!]|$))/i.exec(text);
    if (!m) return 0;
    var n = parseFloat(m[1]) * (/^m/i.test(m[2]) ? 60 : 1);
    return n >= 10 && n <= 900 ? Math.round(n) : 0;
  }
  // A rest line (R7-28 → R8-40, R8-7, R8-8; 27 Dec 2026): one that starts "Rest" or "Then rest", or "Take" with the rest
  // itself after it, and gives a rest time (restOf). "Take" + a time in any of Tom's ways: "Take 90 seconds rest", "Take
  // 2.5 minutes", "Take 2:30 rest", "Take two minutes", "Take about / approximately / roughly / at least 2 minutes", "Take
  // the same rest, 90 seconds", "Take a 2 minute break", "Take a few minutes to catch your breath"; never "Take a 16kg
  // kettlebell and do 20 swings, rest 60 seconds" (an exercise). The one test wherever a rest line is told apart from an
  // exercise: dayStatus, today(), the cards' rests and last exercise, groups(), noteKind, the "no rest times" check, Tom's
  // week view (weekview.js), the workout card (workoutcard.js) and "Logs as" (logas.js, through HMFPlanRest.line), and
  // remind.py's _TAKE_REST (word for word; tools/tests/test-r6-plan-rules.js checks). R11-5 (28 Dec 2026): "Recovery 2 min"
  // too, as "Recover 2 minutes" (it was a 2-minute card with a 2:00 rest of its own).
  var TAKE_REST = /^(?!.*?(?:[,;]|\bthen\b|\band\b)\s*(?:then\s+)?(?:(?:do|hit|go\s+into|into|perform)\s+)?(?:\d+\s*[x×]\s*\d|\d+\s+(?:sets?|rounds?)\s+of\b|\d+\s*reps?\b|\d+\s+(?!(?:s|secs?|seconds?|mins?|minutes?|m|more|times|rounds?|sets?|of|to|x|reps?)\b)[a-z]{3,}))\s*(?:then\s+)?(?:rest\b|(?:recover(?:y)?|break)\b(?=\s+(?:for\s+)?(?:(?:about|around|approximately|roughly)\s+)?(?:\d|(?:an?\s+(?:minute|min)|one|two|three|four|five|six|seven|eight|nine|ten)\b))|(?:\d+(?:\.\d+)?(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*-?\s*(?:s|secs?|seconds?|mins?|minutes?)\s+(?:of\s+)?(?:rest(?:ing)?|break|recovery)\b|\d{1,2}:[0-5]\d\s+(?:of\s+)?(?:rest(?:ing)?|break)\b|take\b(?=\s+(?:(?:a|an|about|around|approximately|approx\.?|roughly|another|at\s+least|up\s+to|the\s+same|same)\s+)?(?:(?:\d+(?:[.:]\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*(?:-|–|to)\s*(?:\d+(?:[.:]\d+)?|one|two|three|four|five|six|seven|eight|nine|ten))?\s*-?\s*(?:s|secs?|seconds?|mins?|minutes?)\b(?=\s*(?:(?:of\s+|for\s+)?(?:rest(?:ing)?|break|off|recovery)\b|between\b|before\b|after\b|then\b|and\s+(?:go|repeat|start)\b|to\s+(?:rest|recover|catch)\b|[,.;)!]|$))|\d{1,2}:[0-5]\d\b(?=\s*(?:(?:of\s+|for\s+)?(?:rest(?:ing)?|break|off|recovery)\b|between\b|before\b|after\b|then\b|and\s+(?:go|repeat|start)\b|to\s+(?:rest|recover|catch)\b|[,.;)!]|$))|few\b|short\b|long(?:er)?\b|quick\b|full\b|break\b|rest\b|breather\b|minute\b|moment\b|breath\b|(?:your\s+)?time\b|it\s+easy\b)))/i;
  function restLine(l) {
    l = untag(l);
    return TAKE_REST.test(l) ? restOf(l) : 0;
  }
  // R10 (27 Dec 2026): the one clause split of the plan rules (remind.py _CLAUSE, word for word): a line's clauses end at a
  // comma, ";", a full stop (not a decimal), " - ", "and" or "then". The rest-day note test reads a line clause by clause
  // (R10-8), the rest-clause reader finds a rest clause before an exercise (R10-5), and planOf skips a rest clause's time
  // (R10-1).
  var CLAUSE = /\s*(?:[,;]|\.(?!\d)|\s[-–]\s|\b(?:and|then)\b)\s*/i;
  function clausesOf(s) {
    return String(s || "").split(CLAUSE).filter(function (c) { return /[a-z0-9]/i.test(c); });
  }
  // R10-5 (27 Dec 2026): a rest clause first, then an exercise ("Take 60 seconds, then 3 x 10 goblet squats", "Rest 90 sec,
  // 3x8 push ups"): not a rest line (TAKE_REST stops at Tom's count after it), but a card, whose leading rest is the rest
  // after the card above. → {rest (seconds), at (where the exercise starts)} or null.
  function restLead(l) {
    var s = untag(l), m = /^\s*(?:then\s+)?(?:rest|take|recover|break)\b[^,;]*?(?:[,;]\s*(?:then\b)?|\s\bthen\b)\s*/i.exec(s);
    if (!m || TAKE_REST.test(s)) return null;
    var r = restOf(s.slice(0, m[0].length).replace(/[\s,;]*(?:then)?\s*$/i, ""));
    return r && /\d/.test(s.slice(m[0].length)) ? { rest: r, at: m[0].length } : null;
  }
  // A card's own rest: its line's, leaving out a leading rest clause (R10-5; that one is the card above's).
  function ownRest(line) {
    var x = restLead(line);
    return restOf(x ? String(line).slice(x.at) : line);
  }
  var st = document.createElement("style");
  st.textContent = [
    ".tp-day1 { margin: 2px 0 2px; font: 700 18px/1.3 var(--body); color: var(--text, #fff); }",
    ".tp-when { font: 500 12px var(--mono); color: var(--muted); margin: 0 0 10px; }",
    ".tp-count { font: 600 12px var(--mono); color: var(--done); margin: 0 0 8px; }",
    ".tp-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }",
    ".tp-ex { display: grid; grid-template-columns: 28px 1fr 44px; gap: 10px; align-items: start; padding: 12px 10px; border: 1px solid var(--frame-dim); background: rgba(3,5,11,.35); }",
    ".tp-ex .n { font: 900 15px/1.4 var(--wide); color: var(--frame); text-align: center; }",
    ".tp-ex .t { font: 400 15px/1.55 var(--body); color: var(--text); }",
    ".tp-ex .t b { display: block; font: 700 16px/1.35 var(--body); margin-bottom: 3px; }",
    ".tp-ex .t .num { color: var(--gold); font-weight: 700; white-space: nowrap; }",
    ".tp-ex .t .tp-tagnote { margin: 6px 0 0; font: 500 13px/1.4 var(--body); color: var(--muted); }",  // R10: a draft's suggestion
    ".tp-ex .tick { width: 40px; height: 40px; border: 1px solid var(--frame-dim); background: transparent; color: var(--muted); font: 700 18px var(--body); cursor: pointer; }",
    ".tp-ex.done { border-color: rgba(95,237,187,.45); }",
    ".tp-ex.done .t { color: var(--muted); }",
    ".tp-ex.done .tick { border-color: var(--done); color: #03140d; background: var(--done); }",
    "details.tp-day { border-top: 1px solid var(--frame-dim); padding: 10px 0 2px; }",
    "details.tp-day summary { cursor: pointer; font: 700 14px var(--body); color: var(--ice); letter-spacing: .04em; padding: 4px 0 8px; }",
    "details.tp-day summary small { color: var(--muted); font: 500 12px var(--mono); margin-left: 6px; }",
    // 24 Dec 2026 (Luke): the day's focus under its name, and a done / in-progress tag, visible while folded.
    "details.tp-day summary .tp-focus { display: block; margin: 2px 0 0 18px; font: 500 13px/1.35 var(--body); color: var(--muted); letter-spacing: 0; }",
    "details.tp-day[open] summary .tp-focus { display: none; }",
    ".tp-sent { margin: 0 0 10px; font: 500 13px/1.4 var(--body); color: var(--done, #5fedbb); } .tp-sent[hidden] { display: none; }",
    "details.tp-day summary .tp-state { margin-left: 8px; padding: 1px 6px; border-radius: 999px; font: 800 10px var(--mono); letter-spacing: .08em; vertical-align: 2px; }",
    ".tp-state.done { background: var(--done, #5fedbb); color: #03050b; } .tp-state.going { border: 1px solid var(--gold); color: var(--gold); }",
    "details.tp-day .tp-sub { font: 500 13px/1.4 var(--body); color: var(--muted); margin: 0 0 8px; }",
    // XI-WARM (29 Dec 2026, Luke): the day's exercise count on its row ("4 exercises"), folded or open.
    "details.tp-day summary .tp-nex { display: block; margin: 2px 0 0 18px; font: 500 12px/1.35 var(--mono); color: var(--muted); letter-spacing: .04em; }",
    // XI-WARM: Luke's own warm-up and cooldown sections (Luke's device only), folded to one row until tapped.
    ".tp-sec { scroll-margin-top: env(safe-area-inset-top); margin: 0 0 10px; border: 1px dashed var(--frame-dim); background: rgba(3,5,11,.25); }",
    ".tp-sec.is-done { border-color: rgba(95,237,187,.45); }",
    ".tp-sec-h { display: block; width: 100%; min-height: 44px; box-sizing: border-box; padding: 10px 12px; background: none; border: 0; color: var(--ice); text-align: left; cursor: pointer; }",
    ".tp-sec-h b { display: block; font: 700 12px/1.4 var(--mono); letter-spacing: .1em; }",
    ".tp-sec-h small { display: block; margin-top: 2px; font: 500 12px/1.35 var(--body); color: var(--muted); letter-spacing: 0; }",
    ".tp-sec.is-done .tp-sec-h b { color: var(--done, #5fedbb); }",
    ".tp-sec-b { padding: 0 8px 8px; } .tp-sec-b[hidden] { display: none; }",
    ".tp-sec-x { display: block; width: 100%; min-height: 44px; margin-top: 8px; background: none; border: 1px solid var(--frame-dim); color: var(--muted); font: 600 13px var(--body); cursor: pointer; }",
    ".tp-sec-h:focus-visible, .tp-sec-x:focus-visible { outline: 2px solid var(--ice); outline-offset: -2px; }",
    ".tp-cd { min-height: 44px; margin-top: 6px; padding: 0 16px; border-radius: 999px; border: 1.5px solid var(--gold); background: rgba(255,202,87,.1); color: var(--gold); font: 800 14px var(--body); cursor: pointer; }",
    ".tp-cd:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
    ".tp-fnote { display: block; min-height: 44px; margin: 2px 0 0; padding: 0; background: none; border: 0; color: var(--gold); font: 600 14px/1.4 var(--body); text-align: left; cursor: pointer; }",
    ".tp-fnote { color: var(--muted); } .tp-fnote-l { margin-top: 6px; } .tp-fnote-l[hidden] { display: none; }",
    ".tp-fnote-h { display: block; color: var(--muted); font: 600 12px/1.4 var(--body); }",
    ".tp-fnote-r { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; color: var(--gold); font: 600 14px/1.4 var(--body); }",
    ".tp-fnote-r span { min-width: 0; overflow-wrap: anywhere; } .tp-fnote-x { flex: none; width: 44px; min-height: 44px; padding: 0; background: none; border: 0; color: var(--muted); font: 400 14px var(--body); cursor: pointer; }",
    ".tp-fnote-x:focus-visible { outline: 2px solid var(--ice); outline-offset: -2px; }",
    ".tp-fnote-ed { display: flex; gap: 8px; align-items: center; margin-top: 6px; } .tp-fnote-ed[hidden] { display: none; }",
    ".tp-fnote-ed .fb-in { flex: 1; min-width: 0; min-height: 44px; }",
    ".tp-fnote-save { min-height: 44px; padding: 0 16px; border: 1px solid var(--gold); background: rgba(255,202,87,.1); color: var(--gold); font: 700 14px var(--body); cursor: pointer; }",
    ".tp-fnote:focus-visible, .tp-fnote-save:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
    ".fb-box { margin: 10px 0; padding: 12px; border: 1px solid var(--frame-dim); background: rgba(3,5,11,.3); }",
    ".fb-h { font: 700 11px var(--mono); letter-spacing: .14em; color: var(--gold); margin: 0 0 8px; }",
    ".fb-h small { color: var(--muted); letter-spacing: .04em; font-weight: 500; }",
    ".fb-row { display: grid; grid-template-columns: 92px 1fr; gap: 8px; align-items: center; margin: 0 0 8px; font: 500 13px var(--body); color: var(--muted); }",
    ".fb-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border: 1px solid var(--frame-dim); }",
    ".fb-seg button { background: none; border: 0; color: var(--muted); padding: 8px 4px; font: 600 13px var(--body); cursor: pointer; min-height: 36px; }",
    ".fb-seg button.on { background: rgba(255,202,87,.16); color: var(--text); }",
    ".fb-in { width: 100%; box-sizing: border-box; background: rgba(3,5,11,.5); border: 1px solid var(--frame-dim); color: var(--text); font: 400 16px/1.4 var(--body); padding: 8px 10px; resize: vertical; }",
    ".fb-in::placeholder { color: var(--muted); opacity: .7; }",
    ".tp-ex .fb-ex { grid-column: 2 / 4; display: grid; gap: 8px; margin-top: 2px; }",
    ".fb-pain { background: none; border: 1px solid var(--frame-dim); color: var(--muted); font: 600 13px var(--body); padding: 8px 10px; cursor: pointer; justify-self: start; }",
    ".fb-pain.on { border-color: var(--warn); color: var(--warn); }",
    ".fb-fill { background: none; border: 1px dashed var(--gold); color: var(--gold); font: 600 13px var(--body); padding: 6px 10px; cursor: pointer; justify-self: start; }",
    ".fb-fill[hidden] { display: none !important; }",
    ".lg-box .fb-row { grid-template-columns: 70px 1fr; }",
    // Weight and reps share the room evenly (minmax 0, so the LB ⇄ button can't widen weight and squeeze "8-12" to
    // "8-1": Luke, 24 Dec 2026). RIR (a picker) and the tick keep fixed widths.
    ".st-grid { display: grid; grid-template-columns: 26px minmax(0, 1fr) minmax(0, 1fr) 52px 44px; gap: 5px; align-items: center; }",
    ".st-grid .st-rir { width: 100%; min-height: 44px; background: rgba(3,5,11,.5); border: 1px solid var(--frame-dim); color: var(--text); font: 600 16px var(--body); cursor: pointer; padding: 0; -webkit-appearance: none; appearance: none; border-radius: 0; text-align: center; text-align-last: center; }",
    ".st-grid .st-rir.ph { color: rgba(160,170,190,.6); }",
    ".st-grid .hd { font: 700 10px var(--mono); letter-spacing: .1em; color: var(--muted); text-align: center; }",
    ".st-grid .hd { display: flex; align-items: center; justify-content: center; gap: 4px; min-height: 34px; }",
    ".st-grid .hd button { background: rgba(255,202,87,.1); border: 1.5px solid var(--gold); color: var(--gold); font: 800 12px var(--mono); letter-spacing: .04em; padding: 0 7px; height: 30px; border-radius: 999px; cursor: pointer; white-space: nowrap; max-width: 100%; }",
    ".st-grid .hd button.st-q { width: 26px; height: 26px; padding: 0; font: 800 14px var(--body); letter-spacing: 0; }",
    ".st-grid .sn { font: 800 14px var(--body); color: var(--frame); text-align: center; }",
    ".st-grid input, .st-grid select { width: 100%; box-sizing: border-box; min-width: 0; background: rgba(3,5,11,.5); border: 1px solid var(--frame-dim); color: var(--text); font: 600 16px var(--body); padding: 7px 4px; min-height: 44px; text-align: center; border-radius: 0; -webkit-appearance: none; appearance: none; }",
    ".st-grid input::placeholder { color: var(--muted); opacity: .55; }",
    ".st-grid select.ph { color: rgba(160,170,190,.6); }",
    ".st-grid .sd { width: 44px; height: 44px; border: 1px solid var(--frame-dim); background: none; color: var(--muted); font: 700 16px var(--body); cursor: pointer; padding: 0; }",
    ".st-grid .st-go { width: 100%; height: 44px; border-radius: 999px; border: 1.5px solid var(--gold); background: rgba(255,202,87,.1); color: var(--gold); font: 800 15px var(--body); cursor: pointer; padding: 0; }",
    ".st-grid .sd.on { background: var(--done); border-color: var(--done); color: #03140d; }",
    ".st-row-done input, .st-row-done select, .st-row-done.st-rir { border-color: rgba(95,237,187,.45); }",
    ".st-help { font: 400 13px/1.45 var(--body); color: var(--muted); margin: 2px 0 0; }",
    ".st-add { background: none; border: 1px dashed var(--frame-dim); color: var(--muted); font: 600 13px var(--body); padding: 7px 10px; cursor: pointer; justify-self: start; }",
    ".st-btns { display: flex; gap: 8px; flex-wrap: wrap; justify-self: start; } .st-rm[hidden] { display: none; }",
    ".st-open { grid-column: 2 / 4; background: none; border: 1px solid var(--frame-dim); color: var(--ice); font: 600 13px var(--body); padding: 7px 10px; cursor: pointer; justify-self: start; }",
    ".st-open[hidden], .st-help[hidden] { display: none !important; }",
    ".tp-ss-h { list-style: none; font: 700 11px var(--mono); letter-spacing: .12em; color: var(--gold); margin: 6px 0 -2px; }",
    ".tp-ex.ss { border-left: 3px solid var(--gold); }",
    ".tp-ex.ss .n { font-size: 13px; color: var(--gold); }",
    ".tp-rest-wrap { margin-top: 6px; }",
    ".tp-rest-btn { background: none; border: 1px solid var(--frame-dim); color: var(--ice); font: 600 12px var(--mono); padding: 6px 10px; border-radius: 999px; cursor: pointer; }",
    ".tp-rest-btn.on { border-color: var(--ice); }",
    ".tp-rest-ed { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }",
    ".tp-rest-ed .rd { width: 46px; height: 36px; border-radius: 999px; border: 1.5px solid var(--gold); background: rgba(255,202,87,.1); color: var(--gold); font: 800 13px var(--mono); cursor: pointer; }",
    ".tp-rest-ed .rt { font: 800 18px var(--mono); color: var(--text); min-width: 52px; text-align: center; }",
    ".tp-rest-ed .rr { background: none; border: 1px solid var(--frame-dim); color: var(--muted); font: 600 12px var(--body); padding: 7px 10px; border-radius: 999px; cursor: pointer; }",
    ".tp-rest { display: inline-block; margin-top: 4px; font: 600 12px var(--mono); color: var(--ice); }",
    ".rt-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; display: grid; grid-template-columns: 1fr auto auto auto auto; gap: 6px; align-items: center; padding: 10px calc(12px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left)); background: #0b1224; border-top: 2px solid var(--gold); }",
    ".rt-bar[hidden] { display: none !important; }",
    "body:has(nav.tabs) .rt-bar { bottom: var(--tabs-h); padding-bottom: 10px; }",  // above the bottom tabs (24 Dec 2026)
    // While typing, the rest bar steps aside too (Luke, 24 Dec 2026: on iPhone it sat half behind the keyboard's
    // toolbar). The timer keeps counting; the ping and the phone's notification still come when it ends.
    // 25 Dec 2026 (Luke: "Is it possible to see the running timer even in this view with keyboard active?"): with the
    // keyboard up (window.visualViewport), a compact one-line bar is pinned just above it instead (.kb, placed by JS).
    "body.typing .rt-bar:not(.kb) { display: none !important; }",
    ".rt-bar.kb { bottom: auto !important; grid-template-columns: 1fr auto auto auto; padding: 6px calc(10px + env(safe-area-inset-right)) 6px calc(10px + env(safe-area-inset-left)) !important; border-top-width: 1px; }",
    // While typing (Luke, 26 Dec 2026): the time comes first and is never cut off; the label shortens with "…" instead.
    ".rt-bar.kb .rt-t { font-size: 26px; display: flex; align-items: baseline; gap: 8px; } .rt-bar.kb .rt-t span { order: 1; flex: none; }",
    ".rt-bar.kb .rt-t small { order: 2; display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    ".rt-bar.kb .rt-snd { display: none; } .rt-bar.kb button { min-height: 40px; }",
    ".rt-bar .rt-t { font: 800 22px var(--mono); color: var(--text); min-width: 0; overflow: hidden; white-space: nowrap; } .rt-bar .rt-t small { display: block; font: 600 10px var(--mono); letter-spacing: .1em; color: var(--gold); }",
    ".rt-bar button { background: none; border: 1px solid var(--frame-dim); color: var(--text); font: 700 13px var(--body); padding: 8px 9px; min-width: 40px; cursor: pointer; }",
    ".rt-bar.over { border-top-color: var(--done); } .rt-bar.over .rt-t { color: var(--done); }",
    // Interval runs (custom cardio, 25 Dec 2026): the same bar, a big countdown, the round and what's next, in purple.
    ".rt-bar.iv { border-top-color: #c58bff; } .rt-bar.iv .rt-t { font-size: 40px; line-height: 1.05; } .rt-bar.iv .rt-t small { color: #e6ccff; white-space: normal; line-height: 1.35; }",
    ".rt-bar.iv.work .rt-t span { color: var(--gold); } .rt-bar.iv.rest .rt-t span { color: var(--ice); } .rt-bar.iv.paused .rt-t span { opacity: .55; }",
    ".rt-bar.kb.iv .rt-t { font-size: 28px; }",
    ".lg-box input[hidden] { display: none !important; }",
    ".wr-log { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: start; margin: 0 0 6px; font: 700 15px/1.4 var(--body); }",
    "textarea.fb-in { overflow: hidden; resize: none; }",
    ".fb-send { margin-top: 4px; width: 100%; }",
    ".wr-above { border: 1px solid var(--gold); color: var(--gold); padding: 8px 10px; margin: 0 0 8px; font: 600 14px/1.4 var(--body); }",
    ".wr-ex .above { display: block; color: var(--gold); font-size: 13px; }",
    ".wr-below { border: 1px solid var(--ice); color: var(--ice); padding: 8px 10px; margin: 0 0 8px; font: 600 14px/1.4 var(--body); }",
    ".wr-ex .below { display: block; color: var(--ice); font-size: 13px; }",
    ".wr-ex .pr { display: block; color: var(--gold); font: 700 12px var(--mono); letter-spacing: .04em; margin-top: 2px; } .wr-ex .pr.first { color: var(--ice); }",
    ".wr-ex .note { display: block; color: var(--text); font-style: italic; font-size: 13px; margin-top: 2px; }",
    ".wr-ex.wr-pick { cursor: pointer; }",
    ".wr-ex.wr-pick:active { background: rgba(255,202,87,.08); }",
    ".wr-ex .last { display: block; color: var(--muted); font: 500 12px/1.4 var(--mono); margin-top: 2px; }",
    // PR badges (Luke, 24 Dec 2026: "whenever someone sets a PR… it says PR, just like Hevy does").
    ".st-grid .sn { position: relative; } .st-pr { display: block; margin: 2px auto 0; width: max-content; padding: 1px 5px; border-radius: 999px; background: var(--gold); color: #03050b; font: 800 9px var(--mono); letter-spacing: .06em; }",
    ".st-pr.first { background: var(--ice); }",
    ".pr-toast { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 12px); transform: translateX(-50%); z-index: 70; max-width: 90vw; padding: 10px 16px; background: #0b1224; border: 2px solid var(--gold); color: var(--text); font: 700 15px var(--body); box-shadow: 0 6px 24px rgba(0,0,0,.5); animation: prin .25s ease-out; }",
    "@keyframes prin { from { opacity: 0; transform: translate(-50%, -8px); } }",
    ".st-last { border-left: 3px solid var(--ice); background: rgba(77,186,255,.06); padding: 6px 10px; margin: 0 0 10px; font: 400 14px/1.4 var(--body); }",
    ".cal { margin-top: 12px; }",
    ".cal-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }",
    ".cal-head b { font: 700 14px var(--body); color: var(--text); white-space: nowrap; }",
    ".cal-nav { display: flex; gap: 4px; }",
    ".cal-btn { background: none; border: 1px solid var(--frame-dim); color: var(--text); font: 700 13px var(--body); padding: 6px 10px; cursor: pointer; }",
    ".cal-btn.on { background: var(--gold); color: #03050b; border-color: var(--gold); }",
    ".cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }",
    ".cal-dow { font: 700 11px var(--mono); color: var(--muted); text-align: center; padding: 2px 0; }",
    ".cal-day { position: relative; min-height: 40px; background: rgba(77,186,255,.04); border: 1px solid transparent; color: var(--text); font: 600 13px var(--body); padding: 4px 2px; cursor: pointer; text-align: center; }",
    ".cal-day.out { opacity: .35; }",
    ".cal-day.today { border-color: var(--ice); }",
    ".cal-day.sel { border-color: var(--gold); background: rgba(255,202,87,.1); }",
    ".cal-day i { display: block; width: 7px; height: 7px; border-radius: 50%; background: var(--gold); margin: 4px auto 0; }",
    ".cal-day small { display: block; font: 600 10px var(--mono); color: var(--gold); margin-top: 2px; }",
    ".cal-list { margin-top: 10px; display: grid; gap: 6px; }",
    ".cal-ev { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; padding: 8px 10px; border: 1px solid var(--gold-dim); }",
    ".cal-ev b { display: block; font: 700 14px var(--body); color: var(--text); }",
    ".cal-ev span { font: 500 12px var(--mono); color: var(--muted); }",
    ".cal-join { font: 700 13px var(--body); color: #03050b; background: var(--gold); padding: 7px 12px; text-decoration: none; border: none; cursor: pointer; white-space: nowrap; }",
    // Progress v2 rows (25 Dec 2026): Hevy-style, one per exercise, under Push / Pull / Legs / Core / Conditioning / Other.
    ".pg-gh { display: flex; align-items: baseline; gap: 2px; margin: 16px 0 6px; font: 800 12px var(--mono); letter-spacing: .14em; color: var(--gold); }",
    ".pg-gh small { font: 600 12px var(--mono); letter-spacing: .04em; color: var(--muted); }",
    ".sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }",
    ".pg-rows { display: grid; border-top: 1px solid var(--frame-dim); }",
    ".pg-item { border-bottom: 1px solid var(--frame-dim); }",
    ".pg-row { display: grid; grid-template-columns: minmax(0, 1fr) 64px 16px; grid-template-areas: 'nm sp ch' 'mt sp ch'; column-gap: 10px; row-gap: 2px; align-items: center; width: 100%; min-height: 56px; padding: 9px 2px; background: none; border: 0; color: var(--text); text-align: left; cursor: pointer; font: inherit; }",
    "div.pg-row { cursor: default; }",
    ".pg-row:focus-visible { outline: 2px solid var(--ice); outline-offset: -2px; }",
    ".pg-row:active { background: rgba(255,202,87,.06); }",
    ".pg-nm { grid-area: nm; display: block; min-width: 0; font: 700 15px/1.3 var(--body); }",
    ".pg-pr { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 999px; background: var(--gold); color: #03050b; font: 800 10px/1.5 var(--mono); letter-spacing: .06em; vertical-align: 2px; white-space: nowrap; }",
    ".pg-meta { grid-area: mt; min-width: 0; font: 500 13px/1.3 var(--mono); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
    ".pg-meta b { color: var(--text); font-weight: 700; }",
    ".pg-spark { grid-area: sp; display: block; width: 64px; height: 24px; overflow: visible; }",
    ".pg-chev { grid-area: ch; font: 700 20px/1 var(--body); color: var(--muted); text-align: center; transition: transform .15s ease; }",
    ".pg-item.open .pg-chev { transform: rotate(90deg); color: var(--gold); }",
    "@media (prefers-reduced-motion: reduce) { .pg-chev { transition: none; } }",
    ".pg-more { padding: 0 2px 12px; }",
    ".pg-more .pg-h { margin-top: 2px; }",
    ".pg-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 0 12px; }",
    ".pg-tile { border: 1px solid var(--frame-dim); padding: 8px 10px; }",
    ".pg-tile b { display: block; font: 800 20px/1.2 var(--body); color: var(--text); }",
    ".pg-tile span { font: 500 12px/1.3 var(--body); color: var(--muted); }",
    ".pg-h { font: 700 14px var(--body); color: var(--text); margin: 12px 0 4px; }",
    ".pg-chart svg { display: block; width: 100%; height: auto; overflow: visible; }",
    ".pg-chart .tip { font: 600 12px var(--mono); }",
    ".pg-hl { font: 500 12px/1.4 var(--mono); color: var(--ice); margin-top: 4px; }",
    ".st-last b { display: block; font: 700 11px/1.4 var(--mono); letter-spacing: .1em; color: var(--ice); }",
    ".wr-sum { margin: 0 0 8px; font: 700 13px var(--mono); color: var(--text); }",
    // Form videos (25 Dec 2026): quieter than the set logger (dashed, muted), with an "optional" tag like the check-in's.
    ".fv-box { display: grid; gap: 6px; padding-top: 4px; }",
    ".fv-hint { margin: 0; font: 400 13px/1.4 var(--body); color: var(--muted); }",
    ".fv-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }",
    ".fv-add { position: relative; display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; background: none; border: 1px dashed var(--frame-dim); color: var(--muted); font: 600 13px var(--body); cursor: pointer; }",
    ".fv-add .fv-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }",
    ".fv-add small { margin-left: 6px; font: 600 10px var(--mono); letter-spacing: .08em; color: var(--muted); opacity: .85; }",
    ".fv-add.off { opacity: .5; cursor: default; }",
    ".fv-tile { position: relative; width: 64px; height: 84px; border: 1px solid var(--frame-dim); background: #000 center / cover no-repeat; display: flex; align-items: flex-end; }",
    ".fv-tile .fv-st { width: 100%; padding: 2px 3px; background: rgba(3,5,11,.78); font: 700 10px/1.2 var(--mono); color: var(--text); text-align: center; white-space: pre-line; overflow: hidden; }",
    ".fv-tile .fv-st.ok { color: var(--done); } .fv-tile .fv-st.err { color: var(--warn); } .fv-tile .fv-st.wait { color: var(--muted); }",
    ".fv-tile .fv-x { position: absolute; top: -10px; right: -10px; width: 44px; height: 44px; background: none; border: 0; padding: 0; cursor: pointer; }",
    ".fv-tile .fv-x span { display: block; width: 24px; height: 24px; margin: 10px; border-radius: 999px; background: #0b1224; border: 1px solid var(--frame-dim); color: var(--text); font: 700 12px/22px var(--body); text-align: center; }",
    ".fv-err { margin: 0; font: 500 13px/1.4 var(--body); color: var(--warn); }",
    // Shrinking (25 Dec 2026): one calm line per video, with a quiet text button.
    ".fv-shrink { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font: 500 13px/1.4 var(--body); color: var(--muted); }",
    ".fv-shrink[hidden], .fv-shrink button[hidden] { display: none !important; }",
    ".fv-shrink button { min-height: 44px; padding: 0 4px; background: none; border: 0; color: var(--ice); font: 600 13px var(--body); text-decoration: underline; cursor: pointer; }",
    ".fv-err[hidden], .fv-hint[hidden] { display: none !important; }",
    ".wr-fv { display: inline-block; margin: 0 0 8px; padding: 4px 10px; border: 1px solid var(--ice); border-radius: 999px; color: var(--ice); background: rgba(77,186,255,.08); font: 700 12px var(--mono); letter-spacing: .04em; }",
    ".wr-ex .vids { display: block; color: var(--ice); font: 600 12px var(--mono); margin-top: 2px; }",
    // D18 (27 Dec 2026): on a phone, Tom's form-video players (coach.html's .fv-list, under the lift's name) span the whole
    // report row, not just the name column (a 212 px video at 390 px). The row is the size container (cqw); older
    // browsers without :has or container units keep the column width.
    "@media (max-width: 600px) { .wr-ex:has(.fv-list) { container-type: inline-size; } .wr-ex:has(.fv-list) .fv-list { box-sizing: border-box; width: 100cqw; margin-left: -30px; } }",
    ".cal-ev .cal-note { display: block; margin-top: 2px; font: 600 12px var(--mono); color: var(--ice); }",
    ".fb-ex[hidden], .fb-in[hidden], .fb-msg[hidden], .fb-safe[hidden] { display: none !important; }",
    ".fb-safe { margin: 8px 0 6px; padding: 8px 10px; border-left: 3px solid var(--warn); background: rgba(255,85,104,.08); font: 500 13px/1.45 var(--body); color: var(--text); }",
    ".fb-msg { font: 500 13px/1.4 var(--body); margin-top: 8px; color: var(--muted); }",
    ".fb-msg.ok { color: var(--done); } .fb-msg.err { color: var(--warn); } .fb-msg.wait { color: var(--gold); }",
    ".thread:has(.bubble.report) { max-height: 78vh; }",
    ".bubble.report { max-width: 100%; width: 100%; box-sizing: border-box; white-space: normal; }",
    ".wr-h { font: 700 12px var(--mono); letter-spacing: .12em; color: var(--gold); margin: 0 0 8px; }",
    ".wr-pain { border: 1px solid var(--warn); color: var(--warn); padding: 8px 10px; margin: 0 0 8px; font: 600 14px/1.4 var(--body); }",
    ".wr-line { margin: 0 0 6px; font: 400 14px/1.45 var(--body); }",
    ".wr-line b { color: var(--muted); font-weight: 600; }",
    ".wr-note { margin: 0 0 8px; font: italic 400 14px/1.45 var(--body); color: var(--text); }",
    ".wr-ex { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 8px; padding: 7px 0; border-top: 1px solid var(--frame-dim); font: 400 14px/1.4 var(--body); }",
    ".wr-ex .n { color: var(--frame); font-weight: 800; }",
    ".wr-ex .did { display: block; color: var(--muted); font-size: 13px; }",
    ".wr-ex .pain { display: block; color: var(--warn); font-size: 13px; }",
    ".wr-ex.wr-skip { opacity: .55; }",
    ".wr-tag { font: 700 11px var(--mono); letter-spacing: .08em; padding: 3px 6px; border: 1px solid var(--frame-dim); align-self: start; white-space: nowrap; }",
    ".wr-tag.easy { color: var(--ice); border-color: var(--ice); } .wr-tag.right, .wr-tag.normal { color: var(--done); border-color: var(--done); } .wr-tag.hard { color: var(--gold); border-color: var(--gold); }",
    // Custom workouts (25 Dec 2026, Luke-only): purple, never Tom's gold or blue.
    ".wr-custom { margin: 0 0 8px; padding: 8px 10px; border: 2px solid #c58bff; background: rgba(197,139,255,.16); color: #e6ccff; font: 800 13px/1.4 var(--body); letter-spacing: .02em; }",
    ".pg-cu { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 999px; border: 1px solid #c58bff; color: #e6ccff; font: 800 10px/1.5 var(--mono); letter-spacing: .06em; vertical-align: 2px; white-space: nowrap; }",
    ".cw-btns { display: grid; gap: 8px; margin-top: 4px; }",
    ".cw-btn { display: block; width: 100%; min-height: 48px; padding: 12px; text-align: center; font: 700 16px var(--body); cursor: pointer; border: 2px solid #c58bff; background: none; color: #e6ccff; }",
    ".cw-btn.main { background: #c58bff; color: #12051f; } .cw-btn:disabled { opacity: .5; cursor: default; }",
    ".cw-btn:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }",
    // 27 Dec 2026: Coach Tom's notes, titles and headings (F3), round blocks (F14), the EMOM button (F18), his weight
    // (F13) and links (C2).
    ".tp-note { list-style: none; margin: 0; padding: 2px 2px 2px 12px; border-left: 2px solid var(--frame-dim); font: 400 14px/1.5 var(--body); color: var(--muted); overflow-wrap: anywhere; }",
    ".tp-note.title { border: 0; padding: 0; font: 700 17px/1.35 var(--body); color: var(--text); }",
    ".tp-note.head { border: 0; padding: 6px 0 0; font: 700 12px/1.4 var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--ice); }",
    ".tp-note.rest { border-left-color: var(--ice); color: var(--ice); font: 600 13px/1.45 var(--mono); }",
    ".tp-count-n { margin: 0 0 8px; font: 500 12px/1.4 var(--mono); color: var(--muted); }",
    ".tp-blk { list-style: none; margin: 8px 0 -2px; padding: 8px 10px; border: 1px solid rgba(255,202,87,.4); border-bottom: 0; background: rgba(255,202,87,.05); }",
    ".tp-blk b { display: block; font: 800 11px/1.4 var(--mono); letter-spacing: .12em; color: var(--gold); }",
    ".tp-blk span { display: block; margin-top: 2px; font: 400 14px/1.45 var(--body); color: var(--text); }",
    ".tp-blk small { display: block; margin-top: 2px; font: 600 12px var(--mono); color: var(--ice); }",
    ".tp-iv { margin-top: 8px; width: 100%; min-height: 48px; border-radius: 999px; border: 1.5px solid var(--gold); background: rgba(255,202,87,.12); color: var(--gold); font: 800 16px var(--body); cursor: pointer; }",
    ".tp-iv-row { display: grid; grid-template-columns: 1fr 96px; gap: 8px; align-items: center; font: 500 13px var(--body); color: var(--muted); }",
    ".tp-iv-row input { width: 100%; box-sizing: border-box; min-height: 44px; background: rgba(3,5,11,.5); border: 1px solid var(--frame-dim); color: var(--text); font: 600 16px var(--body); text-align: center; border-radius: 0; }",
    ".tp-iv-said { margin: 0; font: 500 13px/1.4 var(--body); color: var(--done, #5fedbb); } .tp-iv-said[hidden] { display: none; }",
    ".tp-wt { display: inline-block; margin: 4px 6px 0 0; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--gold); color: var(--gold); font: 700 12px/1.5 var(--mono); }",
    ".tp-link { display: inline-block; margin: 6px 6px 0 0; padding: 8px 12px; min-height: 36px; box-sizing: border-box; border-radius: 999px; border: 1px solid var(--ice); color: var(--ice); font: 600 13px/1.3 var(--body); text-decoration: none; overflow-wrap: anywhere; }",
    // A link in a message sits in the text, with any . , ! ? ) right after it kept beside it (27 Dec 2026: a block
    // button pushed "." to the start of the next line, ". See you Monday!").
    ".bubble .tp-link { display: inline-block; max-width: 100%; margin: 4px 0; text-align: center; vertical-align: middle; white-space: normal; }",
    ".tp-link-w { white-space: nowrap; }"
  ].join("\n");
  document.head.appendChild(st);
  // Watch Coach Tom (and, Luke-only, the YouTube search link): styles only once there are clips (the preview, or
  // private.js on Luke's devices). 44 px targets (24 Dec 2026).
  var CLIP_CSS = [
    ".tc-btn { display: inline-block; margin-top: 6px; min-height: 44px; background: rgba(77,186,255,.08); border: 1px solid var(--ice); color: var(--ice); font: 700 12px var(--body); letter-spacing: .02em; padding: 6px 14px; border-radius: 999px; cursor: pointer; }",
    ".tc-btn.on { background: var(--ice); color: #03050b; }",
    ".tc-btn { margin-right: 6px; }",
    ".tc-player { grid-column: 2 / 4; display: grid; gap: 6px; margin-top: 2px; }",
    ".tc-player[hidden] { display: none !important; }",
    ".tc-player video { width: 100%; max-height: 60vh; background: #000; border: 1px solid var(--frame-dim); }",
    ".tc-player .tc-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; font: 500 12px var(--mono); color: var(--muted); }",
    // A note about the demos (25 Dec 2026): calm information, not an error.
    ".tc-info { margin: 8px 0 0; padding: 6px 10px; border-left: 3px solid var(--ice); font: 400 13px/1.45 var(--body); color: var(--muted); }",
    ".tc-player .tc-note { margin: 0; padding: 8px 10px; border-left: 3px solid var(--warn, #ffb86b); font: 500 13px/1.45 var(--body); color: var(--text); }",
    ".tc-player .tc-note[hidden] { display: none; }",
    ".tc-player .tc-close { background: none; border: 1px solid var(--frame-dim); color: var(--text); font: 700 12px var(--body); padding: 6px 10px; min-height: 44px; cursor: pointer; }",
    ".tc-btn.yt-btn { border-color: var(--frame-dim); color: var(--text); background: rgba(255,255,255,.04); }",
    ".tc-btn.yt-btn.on { background: var(--text); color: #03050b; }",
    ".yt-frame { position: relative; width: 100%; aspect-ratio: 16 / 9; background: #000; border: 1px solid var(--frame-dim); }",
    ".yt-frame[hidden] { display: none; }",
    ".yt-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }",
    ".yt-tag { margin: 0; justify-self: start; padding: 2px 7px; border: 1px solid var(--gold); color: var(--gold); font: 700 10px var(--mono); letter-spacing: .08em; }",
    ".yt-link { display: inline-flex; align-items: center; min-height: 44px; margin-top: 2px; padding: 0 2px; color: var(--muted); font: 500 12px var(--body); text-decoration: underline; text-underline-offset: 3px; }",
    ".yt-link:focus-visible { outline: 2px solid var(--ice); outline-offset: 2px; }"
  ];
  var clipCssOn = false;
  var demoIdx = [];  // sameWords: the names of the loaded demo lists, worked out once per list (29 Dec 2026)
  function clipCss() {
    if (clipCssOn) return; clipCssOn = true;
    var c = document.createElement("style"); c.textContent = CLIP_CSS.join("\n"); document.head.appendChild(c);
  }
  if (window.HMF_CLIPS) clipCss();
  function privateOn() { return !!(window.HMFPrivate && window.HMFPrivate.on); }  // Luke's own devices only (private.js)
  // YouTube stand-ins and the "Search YouTube" link: every member since 29 Dec 2026 (private.js youtube(), switch HMF_PUBLIC_YOUTUBE).
  function youtubeOn() { var P = window.HMFPrivate; return !!(P && (P.youtube ? P.youtube() : P.on)); }

  // ---- On/off switches (Luke, 27 Dec 2026: "live for all clients, each with its own switch"). Each one is independent.
  // To switch one off: set it to false here, then bump ?v= on the pages as for any change. Off gives back exactly what
  // the cards did before 27 Dec 2026. Line numbers (where a phone keeps its ticks and sets) never move either way: a
  // note, a heading or a block's header keeps its place in the list, it just isn't drawn as an exercise.
  var ON_NOTES = true;   // F3: Tom's title, intros, headings, sign-offs ("Merry Christmas!", "let me know if you have any
                         //   questions") and "Note: …" lines show as plain notes: no tick, no set grid, not counted, not
                         //   in the report. "Monday upper intensive" counts as Monday. Tom's preview says how many.
  var ON_BLOCKS = true;  // F14: "3 rounds of:", "Circuit 1 - repeat 3 times", "4 rounds - 90 second rest between rounds"
                         //   and the lines under it = one block: each exercise gets a row per round and goes straight
                         //   into the next, and the block's rest (or none: "no breaks") comes after the last one.
  var ON_EMOM = true;    // F18: EMOM / "every minute on the minute" lines and "1 minute on, 1 minute off" ladders get a
                         //   "▶ Start EMOM 15:00" button that runs the interval timer, then fills in the rounds done.
  var ON_WEIGHT = true;  // F13: the weight Tom writes ("with a 20kg dumbbell", "@135", "95lbs", "put 135lb on the barbell
                         //   and hit:" for the lines under it) is set 1's weight when there's no last time, with a
                         //   "Coach Tom: 20 kg" chip, in the client's unit. A phone that never picked lb or kg and has
                         //   nothing logged in lb takes kg when Tom's plan is in kg.
  var ON_LINKS = true;   // C2: https links in a plan line or in Tom's messages are buttons that open outside the app
                         //   ("▶ Video from Coach Tom · youtube.com"). A line that is only a link goes under the card above.

  // Unused since R1-1 (27 Dec 2026): where the blank lines were is kept on each plan's own line list (lines.brk, see
  // planLines), not page-wide by text. Left declared for the node test loaders that list it.
  var BRK = {};

  // C2: links. https only, no user:password@, opened outside the app (the phone's browser or the video's own app), the
  // label set as text. Anything else stays plain text.
  var URL_RE = /\bhttps:\/\/[^\s<>"'`]+/gi;
  function safeUrl(u) {
    try { var x = new URL(String(u || "")); return x.protocol === "https:" && !x.username && !x.password && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(x.hostname) ? x.href : ""; } catch (e) { return ""; }
  }
  function trimUrl(u) { return String(u).replace(/[.,;:!?'"”’]+$/, "").replace(/\)+$/, function (p) { return /\(/.test(u) ? p : ""; }); }
  function linksOf(text) {
    if (!ON_LINKS) return [];
    return (String(text || "").match(URL_RE) || []).map(trimUrl).map(safeUrl).filter(Boolean);
  }
  // The line without its links. A . , ! ? ) right after a link stays ("the demo: https://… Do it slowly." keeps its full
  // stop: "the demo. Do it slowly.").
  function noLinks(text) {
    if (!ON_LINKS) return String(text || "");
    return String(text || "").replace(URL_RE, function (u) { return " " + u.slice(trimUrl(u).length); }).replace(/\(\s*\)/g, " ")
      .replace(/\s+([.,!?;:)\]])/g, "$1").replace(/[:;,]([.!?])/g, "$1").replace(/\s*[-–:]\s*$/, "").replace(/\s{2,}/g, " ").trim();
  }
  var VIDEO_HOSTS = /(?:^|\.)(?:youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com|loom\.com|facebook\.com|fb\.watch)$/i;
  function linkLabel(u) {
    var host = new URL(u).hostname.replace(/^www\.|^m\./i, "");
    return VIDEO_HOSTS.test(host) ? "▶ Video from " + CO.title + " · " + host : "Open link · " + host + " ↗";
  }
  function linkBtn(h, u) {
    var lab = linkLabel(u);
    return h("a", { class: "tp-link", href: u, target: "_blank", rel: "noopener noreferrer", text: lab, "aria-label": lab + " (opens outside the app)" });
  }
  // A message's text with its links as buttons (strings stay strings, so the page sets them as text).
  function linkify(h, text) {
    var s = String(text == null ? "" : text);
    if (!ON_LINKS || !/https:\/\//i.test(s)) return [s];
    var out = [], last = 0, m; URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(s))) {
      var raw = trimUrl(m[0]), safe = safeUrl(raw);
      if (!safe) continue;
      var before = s.slice(last, m.index), open = /[(\["“‘']$/.exec(before);
      if (open) before = before.slice(0, -1);
      if (before) out.push(before);
      last = m.index + raw.length;
      // ". See you Monday!": the punctuation right after the link (and a "(" right before it) goes with its button, so it
      // can't start the next line or be left at the end of one.
      var tail = /^[.,!?;:)\]"”’']+/.exec(s.slice(last));
      if (tail) last += tail[0].length;
      out.push(open || tail ? h("span", { class: "tp-link-w" }, [open ? open[0] : null, linkBtn(h, safe), tail ? tail[0] : null]) : linkBtn(h, safe));
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  }

  // F13: the weight in Tom's line. → {v (the number, the low end of "5-10lbs"), u "kg"|"lb", text "20 kg", n (how many
  // different weights the line names), at (where it is)} or null. "no more than 25kg", "up to 20kg" are caps, not loads;
  // a plate under the heels isn't either ("place a 45lb plate under your heels" still counts as a weight named, so a
  // line with it and a 16kg bell has 2 and gets no hint, only the chip).
  // R8-35 (27 Dec 2026): "lba" too, "lbs" with the a key for the s beside it (Luke's real Tuesday: "1xAMRAP with 95lba").
  var WT_RE = /(@\s*)?(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(kgs?|kilos?|kilograms?|lb[sa]?|pounds?)?\b/gi;
  function wtOf(line) {
    if (!ON_WEIGHT) return null;
    // D6 (27 Dec 2026): a change from last time isn't the load either: "add 5 lb next week", "drop 10 lb if form breaks",
    // "go up 2.5kg", "increase by 5 lb", "5 lb heavier", "10 lb more than last week", "take 10 lb off" ("drop to 95lb",
    // "add a 10 lb vest" and "increase to 100kg" still are).
    var WT_STEP_BEFORE = /\b(?:add(?:ing)?|drop(?:ping)?|increase|increasing|decrease|decreasing|reduce|reducing|lower|lowering|subtract|(?:go(?:ing)?|move|moving|step|jump|jumping|come|coming)\s+(?:up|down)|bump(?:ing)?(?:\s+(?:it\s+)?(?:up|down))?|(?:up|down)\s+by)\s+(?:(?:the\s+)?(?:weight|load|bar|it)\s+)?(?:(?:by|another|an?\s+(?:extra|additional)|extra|additional|only|just)\s+)*$/i;
    var WT_STEP_AFTER = /^\s*(?:more|heavier|lighter|less|extra|off)\b|^\s*(?:up|down)\s+(?:from|on|each|every)\b|^\s*(?:from|than|over|on\s+top\s+of)\s+(?:last|the\s+last|your\s+last|previous)\b|^\s*(?:each|every|per)\s+(?:week|session|workout)\b/i;
    var s = (typeof untag === "function" ? untag(line) : String(line == null ? "" : line)), m, found = [];
    // R14-20 (28 Dec 2026): a range with a unit on both ends ("dual 12kg-16kg") is the range 12–16 kg (it read "12 kg" and
    // lost the top); same length, so every place after it stays.
    s = s.replace(/(\d+(?:\.\d+)?)\s*(kgs?|lbs?)\s*([-–])\s*(\d+(?:\.\d+)?)\s*(kgs?|lbs?)\b/gi, function (all, a, u1, d, b, u2) {
      if (u1.charAt(0).toLowerCase() !== u2.charAt(0).toLowerCase()) return all;
      var t = a + d + b + " " + u2; return t.length <= all.length ? t + new Array(all.length - t.length + 1).join(" ") : all; });
    WT_RE.lastIndex = 0;
    while ((m = WT_RE.exec(s))) {
      if (!m[4] && !m[1]) continue;                                    // a plain number: reps, sets, seconds
      if (m[1] && !m[4] && /^\s*(?:%|rpe|reps?|x\b)/i.test(s.slice(m.index + m[0].length))) continue;
      var before = s.slice(Math.max(0, m.index - 16), m.index);
      if (/\b(?:no more than|up to|under|less than|max(?:imum)?|at most)\s*(?:of\s+)?$/i.test(before)) continue;
      // R14-20: a plate under the heels is no load ("place a 45lb plate under your heels, hold a 16kg Kb" → 16 kg).
      if (/^\s*(?:bumper\s+)?plates?\s+(?:under|beneath|below)\s+(?:your\s+|the\s+|each\s+)?heels?\b/i.test(s.slice(m.index + m[0].length))) continue;
      if (WT_STEP_BEFORE.test(m.index > 32 ? s.slice(m.index - 32, m.index).replace(/^\S*\s/, " ") : s.slice(0, m.index)) || WT_STEP_AFTER.test(s.slice(m.index + m[0].length))) continue;  // D6
      var u = /^k/i.test(m[4] || "") ? "kg" : "lb", v = parseFloat(m[2]);
      if (!(v > 0 && v <= 1000)) continue;
      found.push({ v: v, hi: m[3] ? parseFloat(m[3]) : 0, u: u, at: m.index, text: m[2] + (m[3] ? "–" + m[3] : "") + " " + u });
    }
    if (!found.length) return null;
    var kinds = {}; found.forEach(function (f) { kinds[f.text] = 1; });
    var f = found[0];
    return { v: f.v, u: f.u, text: Object.keys(kinds).slice(0, 2).join(" · "), n: Object.keys(kinds).length, at: f.at };
  }

  // F18: an EMOM or on/off ladder in Tom's line → the interval timer's parts [{label, secs, kind, round, of}], with
  // .total (seconds) and .what ("EMOM 15:00", "Intervals 13:00"), or null. "Go right into 15 minutes of 4 pull ups and 8
  // spiderman push ups EMOM", "12 minute circuit … every minute, on the minute", "10 minutes of … on the minute every
  // minute", "EMOM 12 minutes:", "1 minute on 1 minute off, 2 minutes on, …", "30 seconds on, 30 off for 8 rounds".
  var EMOM_RE = /\bEMOM\b|\bevery\s+minute,?\s+on\s+the\s+minute\b|\bon\s+the\s+minute,?\s+every\s+minute\b|\bon\s+the\s+minute\b/i;
  function ivOf(line) {
    if (!ON_EMOM) return null;
    var s = (typeof untag === "function" ? untag(line) : String(line == null ? "" : line)), m, out = [];
    // R8-24 (27 Dec 2026): "Every 2 minutes for 10 minutes: 3 power cleans" (an EMOM of 2-minute rounds) and Tabata (8
    // rounds of 20 seconds on, 10 off) get the interval timer too, not a set of reps with a rest timer.
    if ((m = /\bevery\s+(\d+(?:\.\d+)?|two|three|four|five)\s*-?\s*(minutes?|mins?|seconds?|secs?)\b[^.:]*?\b(?:for|x)\s+(\d+)\s*-?\s*(minutes?|mins?|rounds?|sets?)\b/i.exec(s))) {
      var ev = ["two", "three", "four", "five"].indexOf(String(m[1]).toLowerCase()), each = Math.round((ev >= 0 ? ev + 2 : parseFloat(m[1])) * (/^m/i.test(m[2]) ? 60 : 1));
      var rounds = /^r|^s/i.test(m[4]) ? +m[3] : Math.floor(+m[3] * 60 / each);
      if (each >= 15 && each <= 600 && rounds >= 2 && rounds <= 60) {
        for (var e = 1; e <= rounds; e++) out.push({ label: "EVERY " + Math.floor(each / 60) + ":" + ("0" + (each % 60)).slice(-2), secs: each, kind: "work", round: e, of: rounds });
        out.total = each * rounds; out.n = rounds;
        out.what = "every " + Math.floor(each / 60) + ":" + ("0" + (each % 60)).slice(-2) + " for " + Math.floor(out.total / 60) + ":" + ("0" + (out.total % 60)).slice(-2);
        return out;
      }
    }
    if (/\btabata\b/i.test(s)) {
      for (var tb = 1; tb <= 8; tb++) { out.push({ label: "ON", secs: 20, kind: "work", round: tb, of: 8 }); out.push({ label: "OFF", secs: 10, kind: "rest", round: tb, of: 8 }); }
      out.total = 240; out.n = 8; out.what = "tabata 4:00";
      return out;
    }
    if (EMOM_RE.test(s)) {
      m = /(\d+)\s*-?\s*(?:minutes?|mins?)\b/i.exec(s) || /\bEMOM\s*(?:x|for)?\s*(\d+)\b/i.exec(s) || /\b(\d+)\s*(?:rounds?)\b/i.exec(s);
      var n = m ? parseInt(m[1], 10) : 0;
      if (!(n >= 2 && n <= 60)) return null;
      for (var k = 1; k <= n; k++) out.push({ label: "EMOM", secs: 60, kind: "work", round: k, of: n });
      out.total = n * 60; out.what = "EMOM " + n + ":00"; out.n = n;
      return out;
    }
    var re = /(\d+(?:\.\d+)?)\s*-?\s*(minutes?|mins?|m|seconds?|secs?|s)?\s+(on|off)\b/gi, parts = [], unitWas = "";
    while ((m = re.exec(s))) {
      var u = m[2] || unitWas || (!/\d\s*(?:minutes?|mins?|m|seconds?|secs?|s)\b/i.test(s.replace(/\bfor\s+\d+(?:\.\d+)?\s*-?\s*(?:minutes?|mins?)\b/ig, "")) && /\b\d+\s+on\s*[,/]?\s*(?:and\s+)?\d+\s+off\b/i.test(s) ? "s" : ""); if (!u) continue; unitWas = u;  // R9-25: "30 on 30 off x 6": seconds
      var secs = Math.round(parseFloat(m[1]) * (/^m/i.test(u) ? 60 : 1));
      if (secs >= 5 && secs <= 1800) parts.push({ on: /on/i.test(m[3]), secs: secs });
    }
    // R10-40 (27 Dec 2026): "8 rounds of 20 sec sprint, 40 sec easy" (a work time, then an easy / recovery / rest time) is
    // work / rest intervals too.
    var we = /\b(\d+)\s+rounds?\s+of\s+(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|s|minutes?|mins?)\s+[a-z][a-z\s]*?,\s*(?:then\s+)?(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|s|minutes?|mins?)\s+(?:easy|recovery|rest|off|slow|walk(?:ing)?|jog(?:ging)?|float)\b/i.exec(s);
    if (parts.length < 2 && we) parts = [{ on: true, secs: Math.round(parseFloat(we[2]) * (/^m/i.test(we[3]) ? 60 : 1)) }, { on: false, secs: Math.round(parseFloat(we[4]) * (/^m/i.test(we[5]) ? 60 : 1)) }];
    if (parts.length < 2 || !parts.some(function (p) { return p.on; }) || !parts.some(function (p) { return !p.on; })) return null;
    // R10-34 (27 Dec 2026): the round count wherever Tom writes it: "N rounds" / "N sets" / "N times" anywhere ("10 rounds: 30
    // on 30 off", "Bike sprints, 30 on / 30 off, 10 rounds", "Row 5 rounds of 1 minute on, 1 minute off", "… for 8 rounds"),
    // else "N x" before the on / off parts ("10 x 30 on 30 off") or "x N" after them ("30 on 30 off x 6"), else a total time
    // ("… for 10 minutes": the minutes over one on + off). It took only "x N" and "for N rounds", so "10 x 30 on 30 off" was
    // 30 rounds and "10 rounds: …" one.
    var rep = /\b(\d+)\s+(?:rounds?|sets?|times)\b/i.exec(s) || /^\D*?\b(\d+)\s*[x×]\s*(?=\d)/i.exec(s) || /[x×]\s*(\d+)\b(?!\s*-?\s*(?:minutes?|mins?|m|seconds?|secs?|s)?\s+(?:on|off)\b)/i.exec(s);
    var tot = !rep && /\bfor\s+(\d+(?:\.\d+)?)\s*-?\s*(minutes?|mins?)\b/i.exec(s), cyc = parts.length === 2 ? parts[0].secs + parts[1].secs : 0;
    var times = rep ? parseInt(rep[1], 10) : tot && cyc ? Math.floor(parseFloat(tot[1]) * 60 / cyc) : 1;
    if (parts.length === 2 && times > 1 && times <= 30) { var two = parts.slice(); parts = []; for (var t = 0; t < times; t++) parts = parts.concat(two); }
    var ons = parts.filter(function (p) { return p.on; }).length, r = 0;
    parts.forEach(function (p) { if (p.on) r++; out.push({ label: p.on ? "ON" : "OFF", secs: p.secs, kind: p.on ? "work" : "rest", round: r || 1, of: ons }); });
    out.total = out.reduce(function (a, p) { return a + p.secs; }, 0); out.n = ons;
    out.what = "intervals " + Math.floor(out.total / 60) + ":" + ("0" + (out.total % 60)).slice(-2);
    return out;
  }

  // One rest timer per page (22 Dec 2026): a bar at the bottom with the time left, −15 / +15, sound on/off and Skip.
  // It counts from an end time, so a phone that sleeps the page catches up when it wakes. The ping is a short beep
  // (Web Audio, unlocked by the tap that started it) and a buzz where the phone allows; with the screen locked, iPhones
  // won't play it, so the bar says "Rest over" when the page is opened again.
  // Tom's numbers at the start of a line ("3 sets of 30 second", "2x10", "2 sets of"), left out of exercise names.
  var tcOpen = null;  // Watch Coach Tom: closes the one open player (preview only)
  // 27 Dec 2026 (F10, F12, F15): "N rounds of" too, "of a 60 second", a weight after it ("6x 100lb sandbag" → "sandbag"),
  // and a bare hold time ("45 second hollow hold"; not "10 minutes of …", an EMOM). A number before kg/lb is never reps.
  // D7: "3xAMRAP", "3 x max reps", "3x to failure" too ("3 x AMRAP push ups" → "Push ups").
  // R9-27 (27 Dec 2026): a distance after "N x" stays in the name ("4 x 400m at mile pace" → "400m at mile pace", not "M at …").
  var PRESCRIPTION = /^(?:(?:[2-9]|\d{2,})\s*(?:sets?\s*)?[x×]\s*(?:AMRAP|max(?:\s+reps?)?|(?:to\s+)?failure)\b|\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?(?![\d.]|\s*(?:kgs?|lbs?|pounds?|m|km|k|mi|yds?|yards?|metres?|meters?|miles?)\b)(?:\s*-?\s*(?:seconds?|secs?|minutes?|mins?|reps?)\b)?|\d+(?:\s*[-–]\s*\d+)?\s+(?:sets?|rounds?)\s+of(?:\s+(?:an?\s+)?\d+(?:\s*[-–]\s*\d+)?(?![\d.]|\s*(?:kgs?|lbs?|pounds?)\b)(?:\s*-?\s*(?:seconds?|secs?|minutes?|mins?|reps?)\b)?)?|\d+(?:\s*[-–]\s*\d+)?\s*-?\s*(?:seconds?|secs?|minutes?|mins?)\b(?!\s+(?:of|circuit|emom|amrap|run|jog|walk|rest|break)\b)|\d+\s*[x×](?=\s))\s*(?:\d+(?:\.\d+)?\s*(?:kgs?|lbs?|pounds?)\b\s*)?/i;

  // --- One name per exercise (Luke, 25 Dec 2026: "instead of saying 5 sets till failure perfect pull-ups, it knows to
  // match that to pull-ups… grouped by muscle category… Hevy organizes in a cooler way") ---------------------------------
  // canon(name) → {key, name, group}: the plan's wording without its prescription ("5 sets till failure", "3x8", "- 3x8",
  // "A1", "to complete", "warm up"), spelling made one ("pullups" → pull-ups, "dumbell" → dumbbell, "tricep" → triceps),
  // then the built-in list below (made from the names of Tom's clips and the common lifts; names only, nothing of his
  // media). On Luke's devices Tom's clip names and aliases (window.HMF_CLIPS) count too. Anything not listed keeps its own
  // cleaned name, in sentence case. group: push, pull, legs, core, cond (runs, judo, other training) or other.
  // [display name, group, aliases…]; aliases are compared after the same clean-up, plural or not.
  var CANON = [
    ["Push-ups", "push", "standard push ups", "regular push ups", "military push ups", "military style push ups", "classic push ups", "shoulder width push ups", "bodyweight push ups"],
    ["Kneeling push-ups", "push", "knee push ups", "push ups on knees", "push ups from knees"],
    ["Decline push-ups", "push", "feet elevated push ups"], ["Incline push-ups", "push"],
    ["Diamond push-ups", "push", "triangle push ups"], ["Wide push-ups", "push", "wide grip push ups"],
    ["Pike push-ups", "push"], ["Archer push-ups", "push"], ["Fingertip push-ups", "push"], ["Knuckle push-ups", "push", "fist push ups"],
    ["Scapular push-ups", "push", "scap push ups", "scapula push ups"], ["Downward dog to upward dog", "push", "downward to upward dog", "down dog to up dog"], ["Handstand push-ups", "push"],
    ["Overhead press", "push", "standing overhead barbell press", "standing barbell overhead press", "standing overhead press", "barbell overhead press",
      "overhead barbell press", "military press", "ohp", "strict press", "barbell shoulder press"],
    ["Dumbbell shoulder press", "push", "dumbbell overhead press", "seated dumbbell press", "seated dumbbell shoulder press", "shoulder press"],
    ["Bench press", "push", "barbell bench press", "flat bench press", "flat barbell bench press"],
    ["Dumbbell bench press", "push", "dumbbell press", "flat dumbbell press", "flat dumbbell bench press"],
    ["Incline dumbbell press", "push", "incline dumbbell bench press", "incline dumbbell at 30 degrees", "incline dumbbell"],
    ["Incline bench press", "push", "incline barbell bench press", "incline barbell press"],
    ["Dips", "push", "parallel bar dips", "bar dips", "dip"], ["Chair dips", "push", "bench dips"],
    ["Overhead triceps extension", "push", "overhead dumbbell triceps extension", "french press", "dumbbell french press"],
    ["Triceps extension", "push", "superset triceps extension", "dumbbell triceps extension"], ["Triceps pushdown", "push", "cable pushdown", "rope pushdown"],
    ["Skull crushers", "push", "lying triceps extension"], ["Lateral raises", "push", "dumbbell lateral raises", "side raises", "side lateral raises"],
    ["Front raises", "push"], ["Chest fly", "push", "dumbbell fly", "dumbbell flyes", "pec fly"],
    ["Pull-ups", "pull", "bodyweight pull ups"], ["Weighted pull-ups", "pull"], ["Chin-ups", "pull"],
    ["Wide-grip pull-ups", "pull", "wide pull ups"], ["Neutral-grip pull-ups", "pull", "parallel grip pull ups", "hammer grip pull ups"],
    ["Narrow-grip pull-ups", "pull", "close grip pull ups"], ["L-sit pull-ups", "pull"], ["Muscle-ups", "pull", "bar muscle ups"],
    ["Scapular pull-ups", "pull", "scap pull ups", "scapula pull ups", "active hang"],
    ["Australian pull-ups", "pull", "australian pull ups bodyweight rows", "bodyweight rows", "inverted rows", "australian rows"],
    ["Assisted pull-ups", "pull", "band assisted pull ups"], ["Negative pull-ups", "pull", "pull up negatives", "slow negatives"],
    ["Dead hang", "pull", "passive hang"], ["Lat pulldown", "pull", "pulldown", "cable pulldown"],
    ["Dumbbell row", "pull", "one arm dumbbell row", "single arm dumbbell row", "bent over dumbbell row"],
    ["Head-supported dumbbell row", "pull", "chest supported dumbbell row", "chest supported row", "incline dumbbell row"],
    ["Barbell row", "pull", "bent over row", "bent over barbell row", "pendlay row"], ["Cable row", "pull", "seated row", "seated cable row"],
    ["Upright row", "pull", "dumbbell upright row", "barbell upright row"], ["Dumbbell pullover", "pull", "pullover"],
    ["Biceps curl", "pull", "dumbbell curl", "dumbbell biceps curl", "curl", "standing dumbbell curl", "barbell curl"],
    ["Hammer curl", "pull"], ["Face pulls", "pull"], ["Shrugs", "pull", "dumbbell shrugs", "barbell shrugs"], ["Rear delt fly", "pull", "reverse fly"],
    ["Back squat", "legs", "barbell back squat", "barbell squat"], ["Front squat", "legs", "barbell front squat"],
    ["Bodyweight squat", "legs", "air squat", "squat", "deep squat"], ["Wall squat", "legs", "wall squat facing the wall", "wall facing squat"],
    ["Goblet squat", "legs", "weighted squat", "weighted squats goblet suitcase", "kettlebell squat", "dumbbell squat"],
    ["Tactical squat", "legs", "tactical zercher squat"], ["Hindu squat", "legs"], ["Zercher squat", "legs"],
    ["Bulgarian split squat", "legs", "rear foot elevated split squat", "split squat"], ["Walking lunges", "legs", "dumbbell walking lunges", "walking lunge"],
    ["Lunges", "legs", "front lunge", "forward lunge", "lunge"], ["Reverse lunges", "legs", "reverse lunge", "back lunge", "backward lunge"],
    ["Side lunges", "legs", "side lunge", "lateral lunge"], ["Step-ups", "legs", "weighted step up", "step up", "dumbbell step ups", "box step ups"],
    ["Pistol squat", "legs", "one leg squat", "single leg squat"], ["Box pistol squat", "legs", "box pistol squat to a bench", "bench pistol squat", "assisted pistol squat"],
    ["Single-leg RDL", "legs", "one leg rdl", "one legged rdl", "single leg romanian deadlift", "one leg romanian deadlift", "single leg deadlift"],
    ["Dumbbell single-leg RDL", "legs", "dumbbell one leg rdl", "weighted single leg rdl", "single leg dumbbell rdl"],
    ["Romanian deadlift", "legs", "rdl", "barbell rdl", "dumbbell rdl"], ["Deadlift", "legs", "conventional deadlift", "barbell deadlift"],
    ["Sumo deadlift", "legs"], ["Jefferson deadlift", "legs"], ["Hack deadlift", "legs"], ["Crossbody suitcase deadlift", "legs"], ["Suitcase deadlift", "legs"],
    ["Calf raises", "legs", "calf raises on a step", "standing calf raises", "single leg calf raises", "one leg calf raises", "step calf raises"],
    ["Hip thrust", "legs", "barbell hip thrust"], ["Glute bridge", "legs"], ["Leg press", "legs"], ["Leg curl", "legs", "hamstring curl"],
    ["Leg extension", "legs"], ["Nordic curl", "legs", "nordic hamstring curl"], ["Wall sit", "legs"], ["Box jumps", "legs"], ["Pogo jumps", "legs", "pogo hops"],
    ["Kettlebell swing", "legs", "kettlebell swings", "kb swing"], ["Good morning", "legs"],
    ["Plank", "core", "front plank", "forearm plank"], ["Side plank", "core"],
    ["Single-arm plank", "core", "one arm plank", "one arm straight arm plank", "single arm straight arm plank", "straight arm plank one arm"],
    ["Plank shoulder taps", "core", "shoulder taps"], ["Hanging knee raises", "core", "hanging knee tucks"],
    ["Hanging leg raises", "core", "toes to bar"], ["Tuck L-sit", "core", "tuck l sit"], ["L-sit", "core", "hanging l sit"],
    ["Hollow hold", "core", "hollow body hold"], ["Ab wheel rollout", "core", "ab rollout", "ab wheel"],
    ["Sit-ups", "core"], ["Crunches", "core"], ["Dead bug", "core"], ["Russian twist", "core"], ["Leg raises", "core", "lying leg raises"],
    ["Foot and ankle walks", "legs", "foot walks", "ankle walks", "heel walks", "toe walks"], ["Farmer's carry", "other", "farmers walk", "farmer carry", "farmers carry"]
  ];
  // Groups by keyword when the name isn't listed; checked in this order (so "leg raise" is core, "leg press" legs, "rowing" a run).
  var GROUP_RULES = [
    ["other", /\b(neck|wrist|grip|finger|fingertip|forearm|rice bucket|qi gong|water jar)\b/],
    ["cond", /\b(run|running|jog|jogging|sprints?|walk|hike|bike|cycling|swim|swimming|rowing|erg|judo|jiu jitsu|bjj|wrestling|boxing|muay thai|kickboxing|sparring|randori|burpees?|jump rope|skipping|cardio|conditioning|circuit|surf|surfing|yoga|sport|game|match|class|lift)\b/],
    ["core", /\b(plank|hollow|l sit|leg raise|knee raise|knee tuck|crunch|sit up|ab|abs|rollout|dead bug|russian twist|v up|toes to bar|pallof|oblique|core|bird dog|flutter)\b/],
    ["legs", /\b(squat|lunge|deadlift|rdl|split squat|step up|calf|hip thrust|glute|bridge|leg press|leg curl|leg extension|pistol|jump|hop|landing|wall sit|good morning|nordic|swing|hamstring|quad|ankle|foot|back extension|hyperextension)\b/],
    ["pull", /\b(pull up|chin up|row|pulldown|pullover|curl|face pull|hang|shrug|rear delt|muscle up|lat|skin the cat|reverse fly)\b/],
    ["push", /\b(push up|press|dip|tricep|triceps|extension|fly|flye|raise|handstand|pike|skull|pushdown|chest|shoulder)\b/]
  ];
  var GROUPS = [["push", "PUSH"], ["pull", "PULL"], ["legs", "LEGS"], ["core", "CORE"], ["cond", "CONDITIONING"], ["other", "OTHER"]];
  // Spelling made one, on lower-case text.
  function spell(s) {
    return s.replace(/[’']/g, "").replace(/\bdumb+el+s?\b/g, "dumbbell").replace(/\bdb\b/g, "dumbbell").replace(/\bbb\b/g, "barbell").replace(/\bkb\b/g, "kettlebell")
      .replace(/\btri(?:cep|ceps)\b/g, "triceps").replace(/\bbi(?:cep|ceps)\b/g, "biceps").replace(/\bscap\b/g, "scapular")
      .replace(/\b(pull|chin|push|sit|step|muscle)[\s-]*ups?\b/g, "$1 ups").replace(/\bpull[\s-]*overs?\b/g, "pullover").replace(/\bl[\s-]+sits?\b/g, "l sit")
      .replace(/\b(single|one)[\s-]+(leg|legged|arm|armed)\b/g, "$1 $2").replace(/\bromanian dead[\s-]*lifts?\b/g, "romanian deadlift").replace(/\bdead[\s-]+lifts?\b/g, "deadlift")
      .replace(/\bdead[\s-]*hangs?\b/g, "dead hang");
  }
  // The plan's prescription, wherever Tom wrote it. Repeated until nothing more comes off.
  var RX = [
    /^\s*[a-h]\d{1,2}\s*[.:)\-]?\s+/i,                                                       // superset labels "A1 ", "B2) "
    /^\s*(?:superset|super set|tri[\s-]?set|giant set|circuit)\s*[:\-]?\s+(?=\S)/i,
    /^\s*(?:warm[\s-]?ups?|cool[\s-]?downs?|finisher)\s*(?:with\s+)?[:,\-–]?\s*/i, /\s*[,(\-–:]?\s*(?:to\s+)?(?:warm[\s-]?ups?|cool[\s-]?downs?)\s*\)?\s*$/i,
    /^\s*(?:finish|start|begin|end)\s+with\s+/i,
    // R12-29 (28 Dec 2026): "Single side 12 reps of kneeling kettlebell overhead press …" and "10 reps of 20kg barbell strict
    // curls" (Tom's real h8, h3) are the movement (Progress said "Single side", "Of 20kg barbell strict curls").
    /^\s*(?:single|one)[\s-]+(?:side|arm|leg)(?:d|ed)?\s+(?=\d+(?:\s*[-–]\s*\d+)?\s+reps?\s+of\b)/i,
    /^\s*\d+(?:\s*[-–]\s*\d+)?\s+reps?\s+of\s+(?:(?:an?|the)\s+)?\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\s+(?=[a-z])/i,
    // Lead-in words (27 Dec 2026, F15: "Begin with 2 rounds of 45 second deadhangs" came out as "of", "Burn out with …" as
    // "burn out with"): "Now do", "Then", "Go right into", "You'll do", "Practice", "Exercise 3 is a …".
    /^\s*(?:(?:next|then|now|from there|after that|lastly|finally|to finish|and|also)\b\s*,?\s*)+(?=\S)/i,
    /^\s*(?:(?:begin|start|finish|end|burn[\s-]*out)\s+with|go(?:\s+right)?\s+into|move\s+(?:on\s+)?to|(?:you|we)(?:['’]?ll|\s+will)\s+(?:do|go\s+into|hit|get\s+into)|hit|do|practice|work\s+on|exercise\s+\d+\s*(?:is\b|[:\-–])?)\s+/i,
    /^\s*(?:an?|the)\s+(?=\S)/i, /^\s*(?:on\s+)?(?:each|per|either)\s+(?:side|leg|arm)\s+(?:in\s+(?:an?\s+)?)?(?=[a-z])/i, /^\s*\d+(?:\.\d+)?\s*(?:kgs?|lbs?|pounds?)\s+(?=[a-z])/i,                  // "a 45 second …", "75lb sandbag …"
    /^\s*\d+\s*(?:x\s*)?(?:sets?\s*|rounds?\s*)?(?:(?:till|til|until|will|to|of)\s+)?(?:complete\s+)?(?:failure|fail|max|amrap)\s*(?:(?:on\s+)?(?:each|per)\s+(?:side|leg|arm))?\s*(?:of\s+)?/i,
    PRESCRIPTION,
    /^\s*\d+\s*(?:sets?|rounds?)\s+(?=[a-z])/i,
    // R10-17 (27 Dec 2026): a distance first ("200 m row", "2 km run") goes with its number (it was "M row"); a distance
    // then a pace ("400 m at 5k pace") stays whole.
    /^\s*\d+(?:\.\d+)?\s*(?:m|metres?|meters?|km|kms|k|mi|miles?|yds?|yards?|cals?|calories)\s+(?=(?!at\b|@)[a-z])/i,
    /^\s*\d+(?:\s*[-–]\s*\d+)?\s+(?:reps?\s+(?:of\s+)?)?(?!(?:sets?|rounds?|times|seconds?|secs?|minutes?|mins?|reps?|m|metres?|meters?|km|kms|k|mi|miles?|yds?|yards?|cals?|calories)\b)(?=[a-z])/i,  // "5 superman towel pull ups"
    /^\s*(?:perfect|strict|proper|clean|good|slow|controlled|full)\s+(?:form\s+)?(?=[a-z])/i,
    /\s+(?:to|till|until)\s+(?:complete\s+)?(?:failure|fail)\b.*$/i, /\s+to\s+complete\s*$/i,
    /\s*[-–:,]?\s*\d+(?:\.\d+)?\s*[x×]\s*(?:\d+(?:\s*[-–]\s*\d+)?|amrap|max|failure)\b.*$/i,     // "3x15-20 reps (superset)", "- 2x20 with barbell…"
    /\s*[-–:,]?\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:reps?)?\s*$/i,                               // "x10"
    /\s*[-–:,]?\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:reps?)?\s*\([^)]*\)?\s*(?:…|\.\.\.)?\s*$/i,       // R12-10: "x30 (15 each side)", "x30 (15…"
    /\s*[-–:,]\s*\d.*$/,                                                                          // "- 3 sets of 8"
    /\s+(?:for\s+)?\d+(?:\s*[-–]\s*\d+)?\s*(?:reps?|secs?|seconds?|mins?|minutes?|sets?|rounds?)\b.*$/i,    // "Upright row 15 reps", "Ring push ups for 5 sets of 10"
    /\s+\d+\s*[x×]\s*$/i, /\s+(?:with|using)\s+(?:the\s+|an?\s+)?\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:kgs?|lbs?|pounds?)\b.*$/i,  // R12-10: "with 5-10lbs"           // "Spiderman push ups 10x", "… with the 20kg kb"
    /\s+(?:@|at)?\s*\d+(?:\.\d+)?\s*(?:kgs?|lbs?|pounds?)\s*$/i,                                                          // R10-17: "Wall balls 20 lb"
    /\s+(?:with|using)\s+(?:the\s+|an?\s+)?\d+(?:\.\d+)?\s*$/i,  // R12-10: "with 5" left of "with 5-10lbs each arm"
    /\s+(?:for|with|and|to|of|on|in|at)\s*$/i,
    /\s*\((?:superset|each side|each leg|each arm|per side)\)\s*$/i, /\s*(?:on\s+)?(?:each|per)\s+(?:side|leg|arm)\s*$/i, /\s*(?:…|\.\.\.)\s*$/
  ];
  function stripRx(s) {
    var prev, n = 0;
    s = String(s || "").replace(/\s+/g, " ").trim();
    do { prev = s; RX.forEach(function (r) { s = s.replace(r, "").trim(); }); } while (s !== prev && ++n < 6);
    // R12-10 (28 Dec 2026): a later movement's count ("Burpees and 20 mountain climbers", "… of 4 pull ups, 8 spiderman push
    // ups") is no part of the name either, so a report name without them (tidyName) is the same exercise.
    return s.replace(/(\s+and\s+|,\s*(?:and\s+)?|\bof\s+|:\s*)\d+(?:\s*[-–]\s*\d+)?\s+(?!(?:sets?|rounds?|reps?|times|x|seconds?|secs?|minutes?|mins?|m|km|mi|kgs?|lbs?)\b)(?=[a-z]{3})/gi,
      function (all, pre, off, str) { return /^of/i.test(pre) && /\b(?:sets?|rounds?|times)\s*$/i.test(str.slice(0, off)) ? all : pre; });
  }
  function ckey(s) { return spell(String(s || "").toLowerCase()).replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\b(\w+?)s\b/g, "$1").replace(/\s+/g, " ").trim(); }
  var ALIAS = null, clipSeen = null;
  function aliasMap() {
    if (!ALIAS) { ALIAS = {}; CANON.forEach(function (c) { [c[0]].concat(c.slice(2)).forEach(function (a) { var k = ckey(a); if (k && !ALIAS[k]) ALIAS[k] = { name: c[0], group: c[1] }; }); }); }
    var list = window.HMF_CLIPS;  // Luke's devices: Tom's clip names and aliases too (never added for anyone else)
    // XI-FREE (review L2): the clips are public now, but for everyone else their names and aliases only FIND a clip
    // (clipFor); they never rename or regroup an exercise here, so a client's Progress matches Tom's dashboard.
    if (Array.isArray(list) && list !== clipSeen && window.HMFPrivate && window.HMFPrivate.on) {
      clipSeen = list; CANON_CACHE = {};
      list.forEach(function (c) {
        if (!c || !c.name || c.kind === "stretch") return;
        var nm = String(c.name).replace(/\s*\([^)]*\)\s*$/, ""), hit = ALIAS[ckey(nm)] || ALIAS[ckey(c.name)];
        var to = hit || { name: nm, group: groupOf(ckey(nm)) };
        [c.name, nm].concat(c.aliases || []).forEach(function (a) { var k = ckey(stripRx(a)); if (k && !ALIAS[k]) ALIAS[k] = to; });
      });
    }
    return ALIAS;
  }
  function groupOf(k) { for (var i = 0; i < GROUP_RULES.length; i++) if (GROUP_RULES[i][1].test(k)) return GROUP_RULES[i][0]; return "other"; }
  function sentence(s) {
    s = spell(String(s).toLowerCase()).replace(/\b(pull|chin|push|sit|step|muscle) ups\b/g, "$1-ups").replace(/\b(single|one) (leg|arm)\b/g, "$1-$2")
      .replace(/\bl sit\b/g, "L-sit").replace(/\b(rdl|ohp|amrap|emom|bjj)\b/g, function (m) { return m.toUpperCase(); }).replace(/\s+/g, " ").trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  var CANON_CACHE = {};
  var FILLER_NAME = /^(?:(?:of|a|an|the|with|and|for|to|on|in|at|now|do|then|next|practice|burn|out|rest|hit|go|into|right|you|youll|we|well|this|thi|these|them|it|i|is|exercise|rep|set|round|second|minute|sec|min|x|\d+)(?:\s+|$))+$/;
  function canon(raw) {
    var map = aliasMap(), c = CANON_CACHE[raw];
    if (c) return c;
    var look0 = function (q) { return map[q] || map[q.replace(/\b(barbell|standing|strict|bodyweight|regular|standard|full|perfect)\b/g, " ").replace(/\s+/g, " ").trim()]; };
    // R11-18 (28 Dec 2026): an AMRAP, EMOM or circuit named with its movements ("AMRAP 10 min: 5 pull ups, 10 push ups") is
    // that set of movements, not the word AMRAP: two different AMRAPs were one exercise (Last time, PRs, Progress).
    var fm = /^[^:]*?\b(AMRAP|EMOM|circuit)\b[^:]*:\s*(.*[a-z]{3}.*)$/i.exec(String(raw || "").replace(/^[A-H]\d\s+/, ""));
    // R12-10 (28 Dec 2026): a rounds or "Repeat N times" heading too ("3 rounds: 10 push ups, 10 squats"): a circuit of those
    // movements, so its report name without the counts is the same exercise.
    if (!fm) { fm = /^\s*(?:[^:]*?\b\d+\s+rounds?|(?:then\s+)?(?:repeat|do\s+(?:this|it|that|these))\s+\d+\s*(?:times|x))\b[^:]*:\s*(.*[a-z]{3}.*)$/i.exec(String(raw || "").replace(/^[A-H]\d\s+/, "")); if (fm) fm = [fm[0], "circuit", fm[1]]; }
    if (fm) {
      var mv0 = fm[2].split(/\.\s/)[0].split(/\s*(?:,|;|\+|&|\band\b)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); });
      var mv = fm[2].split(/\.\s/)[0].split(/\s*(?:,|;|\+|&|\band\b)\s*/).map(function (x) { return x.replace(/^\s*\d+(?:\.\d+)?\s*(?:x\s*|×\s*)?(?:(?:m|km|cals?|calories|secs?|seconds?|mins?|minutes?|reps?)\b\s*)?/i, "").trim(); })
        .filter(function (x) { return /[a-z]{3}/i.test(x); }).map(function (x) { return canon(x); });
      if (mv.length >= 2) {
        c = { key: fm[1].toLowerCase() + ": " + mv.map(function (x) { return x.key; }).join(", "), name: fm[1].replace(/^circuit$/i, "Circuit") + ": " + mv.map(function (x) { return x.name; }).join(", "), group: "cond" };
        CANON_CACHE[raw] = c; return c;
      }
      // R12-11 (28 Dec 2026): a one-movement EMOM or AMRAP ("EMOM 8 minutes: 10 burpees") is that movement's too, when it is
      // one (a count before it, or a name the list knows), its weight phrase off ("with a 24 kg kettlebell"): every such block
      // was "EMOM", so a burpee EMOM showed last week's swing EMOM as Last time. A one-movement circuit stays that movement.
      if (mv.length === 1 && mv0.length === 1 && !/^circuit$/i.test(fm[1]) && (/^\s*\d/.test(mv0[0]) || look0(ckey(stripRx(mv0[0]))))) {
        c = { key: fm[1].toLowerCase() + ": " + mv[0].key, name: fm[1].toUpperCase() + ": " + mv[0].name, group: "cond" };
        CANON_CACHE[raw] = c; return c;
      }
    }
    var bare = stripRx(raw) || String(raw || "").trim(), k = ckey(bare);
    var look = function (q) { return map[q] || map[q.replace(/\b(barbell|standing|strict|bodyweight|regular|standard|full|perfect)\b/g, " ").replace(/\s+/g, " ").trim()]; };
    // Only filler left ("of", "now do", "a"; F15, 27 Dec 2026): the whole name instead, so it can't share another's history.
    // R5-8 (27 Dec 2026): a short real name with its sets ("Dips 3 sets of 8", "A1 Dips 3 sets of 8", "Rows 3x10") keeps
    // its name: a known name first, and only fewer than 3 letters (or filler) is too little to be one.
    if (!look(k) && (k.replace(/[^a-z]/g, "").length < 3 || FILLER_NAME.test(k))) { bare = String(raw || "").replace(/\s+/g, " ").trim(); k = ckey(bare); }
    // R12-29: a lap (loop, trip, length) is what it is done with ("Lap with the 50lb bag and 20kg bell" → "Lap with the bag and
    // bell", Tom's real h15), its weights off; it was a bare "Lap".
    if (/^(?:lap|loop|trip|length)$/.test(k) && /\bwith\b/i.test(raw)) {
      var lw = String(raw).replace(/^\s*(?:\d+|an?|one)\s+(?:more\s+)?(?=(?:lap|loop|trip|length)s?\b)/i, "").replace(/\s*\b\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b/gi, "").replace(/\s*(?:…|\.\.\.)\s*$/, "").replace(/[.,;\s]+$/, "").replace(/\s+/g, " ").trim();
      if (/^(?:lap|loop|trip|length)s?\s+with\s+\S/i.test(lw)) { bare = lw; k = ckey(bare); }
    }
    var hit = look(k);
    c = hit ? { key: ckey(hit.name), name: hit.name, group: hit.group } : { key: k, name: sentence(bare), group: groupOf(k) };
    CANON_CACHE[raw] = c;
    return c;
  }
  window.HMFCanon = canon;  // for tests and Tom's dashboard
  var timer = (function () {
    var bar = null, t = null, lbl = null, snd = null, end = 0, tick = 0, ctx = null, hideAt = 0, lock = null;
    // Keep the screen awake while resting (iPhone home-screen apps allow this), so it doesn't lock and miss the ping.
    // Switching to another app still pauses the page: a ping there needs push from a server or a real app.
    function awake() {
      try { if (navigator.wakeLock && !lock && !document.hidden) navigator.wakeLock.request("screen").then(function (l) {
        lock = l; l.addEventListener("release", function () { lock = null; }); }).catch(function () {}); } catch (e) {}
    }
    function sleepOk() { try { if (lock) lock.release(); } catch (e) {} lock = null; }
    // In the Hero Made Fit app (iPhone and Android, 23 Dec 2026) the phone itself pings when the rest or hold ends, even
    // in another app or locked. On the web this does nothing.
    function nativeN() { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.LocalNotifications; }
    var asked = false;
    function notifyAt(when, title, body) {
      var N = nativeN(); if (!N) return;
      var go = function () { N.cancel({ notifications: [{ id: 4201 }] }).catch(function () {}).then(function () {
        return N.schedule({ notifications: [{ id: 4201, title: title, body: body, schedule: { at: new Date(when), allowWhileIdle: true }, sound: pingName() }] }); }).catch(function () {}); };
      if (asked) return go();
      asked = true; N.requestPermissions().then(go, go);
    }
    // 24 Dec 2026 (Luke: "I get the notification… but I don't hear the ping"): with no sound named, iOS shows it silently.
    // iPhone builds from 7 carry ping.wav; on an older build iOS can't find it and plays its default sound instead.
    // Android keeps its channel's default sound (null). Either way the phone's silent switch still mutes it.
    function pingName() { var C = window.Capacitor; return C && C.getPlatform && C.getPlatform() === "ios" ? "ping.wav" : null; }
    function unnotify() { var N = nativeN(); if (N) N.cancel({ notifications: [{ id: 4201 }] }).catch(function () {}); }
    var noteTitle = "Rest over", noteBody = "Time for your next set.";
    function renotify() { var total = phases.reduce(function (n, p) { return n + p.secs * 1000; }, end); notifyAt(total, noteTitle, noteBody); }
    function soundOn() { try { return localStorage.getItem("hmf-rest-sound") !== "off"; } catch (e) { return true; } }
    function mm(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
    function beep(n) {
      try { if (navigator.vibrate) navigator.vibrate(n === 1 ? 200 : [200, 100, 200]); } catch (e) {}
      if (!soundOn() || !ctx) return;
      try {
        (n === 1 ? [0] : [0, 0.25, 0.5]).forEach(function (d) {
          var o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + d;
          o.frequency.value = 880; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18); o.connect(g); g.connect(ctx.destination); o.start(at); o.stop(at + 0.2);
        });
      } catch (e) {}
    }
    function btn(text, label, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-label", label); b.onclick = fn; return b; }
    var restBtns = [], ivBtns = [], pauseBtn = null;
    function build() {
      bar = document.createElement("div"); bar.className = "rt-bar"; bar.hidden = true; bar.setAttribute("role", "timer");
      var box = document.createElement("div"); box.className = "rt-t"; lbl = document.createElement("small"); t = document.createElement("span");
      box.appendChild(lbl); box.appendChild(t);
      snd = btn(soundOn() ? "🔔" : "🔕", "Sound on or off", function () {
        try { localStorage.setItem("hmf-rest-sound", soundOn() ? "off" : "on"); } catch (e) {} snd.textContent = soundOn() ? "🔔" : "🔕"; });
      snd.className = "rt-snd";
      // Taps on the bar mustn't take the focus from the box being typed in (that would close the keyboard).
      bar.addEventListener("mousedown", function (e) { if (bar.classList.contains("kb")) e.preventDefault(); });
      restBtns = [btn("−15", "15 seconds less", function () { end -= 15000; renotify(); draw(); }), btn("+15", "15 seconds more", function () { end += 15000; renotify(); draw(); }),
        btn("Skip", "Stop the rest timer", stop)];
      pauseBtn = btn("Pause", "Pause or go on", ivPause);
      ivBtns = [pauseBtn, btn("Next", "Skip to the next part", function () { if (iv) { ivNext(true); draw(); } }), btn("End", "End the interval timer", function () { if (iv) { ivBank(); ivEnd(false); } })];
      [box, restBtns[0], restBtns[1], ivBtns[0], ivBtns[1], snd, restBtns[2], ivBtns[2]].forEach(function (c) { bar.appendChild(c); });
      ivMode(false);
      document.body.appendChild(bar);
    }
    function ivMode(on) {
      restBtns.forEach(function (b) { b.hidden = on; }); ivBtns.forEach(function (b) { b.hidden = !on; });
      if (bar) { bar.classList.toggle("iv", on); if (!on) bar.classList.remove("work", "rest", "paused"); }
    }
    // A run is a list of phases {label, secs}: one for a rest; one or two (each side) for a timed set, which calls
    // done() at the end instead of showing "REST OVER". A single short ping between phases ("SWITCH SIDES").
    var phases = [], done = null;
    function draw() {
      if (iv) {
        if (iv.paused) { t.textContent = mm(iv.left / 1000); return; }
        if (end - Date.now() > 0) { t.textContent = mm((end - Date.now()) / 1000); return; }
        ivNext(false); if (iv) draw(); return;  // several parts may have passed while the page was away: catch up
      }
      var left = (end - Date.now()) / 1000;
      if (left > 0) { bar.classList.remove("over"); t.textContent = mm(left); return; }
      if (phases.length) { beep(1); next(); return; }
      if (done) { var f = done; done = null; beep(); stop(); f(); return; }
      if (!hideAt) { hideAt = Date.now() + 6000; bar.classList.add("over"); lbl.textContent = "REST OVER"; t.textContent = "Next set"; beep(); }
      if (Date.now() > hideAt) stop();
    }
    function next() { var p = phases.shift(); end = Date.now() + p.secs * 1000; lbl.textContent = p.label; t.textContent = mm(p.secs); }
    function run(list, then) {
      if (!bar) build();
      if (iv) { ivBank(); ivEnd(false); }  // a set's rest replaces a running interval timer (its log still gets what was done)
      ivMode(false);
      // "transient": the beep plays over Spotify or a podcast (ducking it a moment) instead of stopping it (Luke, 24 Dec 2026).
      try { if (navigator.audioSession && navigator.audioSession.type !== "transient") navigator.audioSession.type = "transient"; } catch (e) {}
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } catch (e) { ctx = null; }
      phases = list.slice(); done = then || null; hideAt = 0; next(); bar.classList.remove("over");
      noteTitle = then ? "Time's up" : "Rest over"; noteBody = then ? "Hold done. Log it and keep going." : "Time for your next set."; renotify();
      bar.hidden = false; document.body.style.paddingBottom = document.querySelector("nav.tabs") ? "74px" : "84px"; awake(); clearInterval(tick); tick = setInterval(draw, 250); draw();
      if (typeof replace === "function") replace();
    }
    function short(name) {  // "One arm straight arm planks" → "ONE ARM STRAIGHT" (names come without Tom's numbers)
      // R6-13 (27 Dec 2026): and without Tom's numbers after the name ("Bench press 4 sets of 6-8" → "BENCH PRESS", not
      // "BENCH PRESS 4"; "Plank hold 3×45 seconds" → "PLANK HOLD"), which read like a set number.
      name = String(name || "").replace(/^[A-H]\d\s+/, "").replace(PRESCRIPTION, "").replace(/\s+\d.*$/, "");
      // 28 Dec 2026 (Luke: "INCLINE DUMBBELL A"): up to 3 words, cut at a whole word within 18 letters, never mid-word.
      if (!name) return "";
      var ws = name.split(/\s+/).slice(0, 3), lab = ws[0].slice(0, 18);
      for (var wi = 1; wi < ws.length && (lab + " " + ws[wi]).length <= 18; wi++) lab += " " + ws[wi];
      return " · " + lab.toUpperCase();
    }
    function start(secs, name) { run([{ label: "REST" + short(name), secs: secs }]); }
    function work(secs, name, sides, then) {
      run(sides ? [{ label: "SIDE 1" + short(name), secs: secs }, { label: "SWITCH SIDES · SIDE 2", secs: secs }] : [{ label: "GO" + short(name), secs: secs }], then);
    }
    // --- Interval runs (25 Dec 2026, custom cardio such as Sunday's judo intervals) ---
    // list: [{label, secs, kind "work" | "rest" | "easy", round, of}]; hooks.end({rounds, secs, finished}) when the last
    // part ends or End is tapped: rounds = work parts done at least halfway, secs = time spent (pauses left out). Each
    // switch beeps and buzzes (three for a work part, one otherwise). Parts follow each other on the clock, so a page
    // that was away catches up when it's back.
    var iv = null;
    function intervals(list, hooks) {
      list = (list || []).filter(function (p) { return p && p.secs > 0; });
      if (!list.length) return;
      if (!bar) build();
      try { if (navigator.audioSession && navigator.audioSession.type !== "transient") navigator.audioSession.type = "transient"; } catch (e) {}
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } catch (e) { ctx = null; }
      if (iv) { ivBank(); ivEnd(false); }
      phases = []; done = null; hideAt = 0;
      iv = { list: list, i: -1, paused: false, left: 0, spent: 0, rounds: 0, hooks: hooks || {} };
      ivMode(true); bar.classList.remove("over"); end = Date.now();
      ivNext(true);
      bar.hidden = false; document.body.style.paddingBottom = document.querySelector("nav.tabs") ? "74px" : "84px"; awake(); clearInterval(tick); tick = setInterval(draw, 250); draw();
      replace();
    }
    function ivBank() {  // count the part on screen (once)
      var p = iv && iv.list[iv.i];
      if (!p || p.banked) return;
      var ms = Math.max(0, Math.min(p.secs * 1000, p.secs * 1000 - (iv.paused ? iv.left : Math.max(0, end - Date.now()))));
      p.banked = true; iv.spent += ms;
      if (p.kind === "work" && ms >= p.secs * 500) iv.rounds = Math.max(iv.rounds, p.round || iv.rounds + 1);
    }
    function ivNext(now) {
      ivBank();
      var from = now || iv.paused ? Date.now() : end;  // skipped: from now; ran out: from when it ran out
      iv.i++; iv.paused = false;
      var p = iv.list[iv.i];
      if (!p) return ivEnd(true);
      p.banked = false; end = from + p.secs * 1000;
      ivLabel(); beep(iv.i === 0 ? 1 : p.kind === "work" ? 3 : 1);
      notifyAt(end, "Next: " + ivName(iv.list[iv.i + 1]), "Interval timer");
    }
    function ivName(p) { return p ? String(p.label).toLowerCase() + " " + mm(p.secs) : "done"; }
    function ivLabel() {
      var p = iv.list[iv.i], nx = iv.list[iv.i + 1];
      lbl.textContent = (iv.paused ? "PAUSED · " : "") + p.label + (p.of ? " · ROUND " + p.round + " OF " + p.of : "") + " · NEXT: " + (nx ? nx.label + " " + mm(nx.secs) : "DONE");
      bar.classList.toggle("work", p.kind === "work"); bar.classList.toggle("rest", p.kind !== "work"); bar.classList.toggle("paused", iv.paused);
      if (pauseBtn) { pauseBtn.textContent = iv.paused ? "Go on" : "Pause"; pauseBtn.setAttribute("aria-pressed", iv.paused ? "true" : "false"); }
    }
    function ivPause() {
      if (!iv) return;
      if (iv.paused) { iv.paused = false; end = Date.now() + iv.left; notifyAt(end, "Next: " + ivName(iv.list[iv.i + 1]), "Interval timer"); awake(); }
      else { iv.left = Math.max(0, end - Date.now()); iv.paused = true; unnotify(); }
      ivLabel(); draw();
    }
    function ivEnd(finished) {
      var r = { rounds: iv.rounds, secs: Math.round(iv.spent / 1000), finished: !!finished }, hk = iv.hooks;
      iv = null; unnotify(); clearInterval(tick); sleepOk(); ivMode(false);
      if (bar) { bar.hidden = true; document.body.style.paddingBottom = ""; }
      if (finished) beep(3);
      if (hk.end) try { hk.end(r); } catch (e) {}
    }
    function running() { return !!iv; }
    function stop() { if (iv) { ivBank(); ivEnd(false); return; } if (end > Date.now() + 500 || phases.length) unnotify(); clearInterval(tick); hideAt = 0; phases = []; done = null; sleepOk(); if (bar) { bar.hidden = true; document.body.style.paddingBottom = ""; } }
    document.addEventListener("visibilitychange", function () { if (bar && !bar.hidden && !document.hidden) { draw(); if (!bar.hidden && end > Date.now()) awake(); } });
    // Above the keyboard (25 Dec 2026). iOS doesn't shrink the page for the keyboard, so a bar fixed to the bottom ends up
    // behind it: while a box has focus and the visual viewport says the keyboard covers > 120 px, the bar sits at the
    // visible bottom (just above the keyboard and its toolbar), placed once per frame at most. The box being typed in is
    // kept above the bar. Back to normal when the keyboard closes.
    var placing = 0, fitFor = null;
    function kbCover() {
      var vv = window.visualViewport;
      if (!vv || !document.body.classList.contains("typing")) return 0;
      var cover = window.innerHeight - vv.height - vv.offsetTop;
      return cover > 120 ? cover : 0;
    }
    function place() {
      placing = 0;
      if (!bar) return;
      var cover = bar.hidden ? 0 : kbCover(), up = cover > 0, vv = window.visualViewport, was = bar.classList.contains("kb");
      bar.classList.toggle("kb", up);
      if (!up) { bar.style.top = ""; fitFor = null; if (was && !bar.hidden) document.body.style.paddingBottom = document.querySelector("nav.tabs") ? "74px" : "84px"; return; }
      var top = vv.offsetTop + vv.height - bar.offsetHeight;
      bar.style.top = Math.round(top) + "px";
      document.body.style.paddingBottom = Math.round(cover + bar.offsetHeight + 24) + "px";  // room to scroll the box above the bar
      var a = document.activeElement;
      if (a && a !== fitFor && a.getBoundingClientRect) {  // once per box: a covered box scrolls up above the bar
        fitFor = a;
        var r = a.getBoundingClientRect();
        if (r.bottom > top - 8) window.scrollBy(0, r.bottom - top + 16);
      }
    }
    function replace() { if (!placing) placing = requestAnimationFrame(place); }
    if (window.visualViewport) { visualViewport.addEventListener("resize", replace); visualViewport.addEventListener("scroll", replace); }
    document.addEventListener("focusin", function () { setTimeout(replace, 50); });
    document.addEventListener("focusout", function () { setTimeout(replace, 50); });
    return { start: start, work: work, stop: stop, place: replace, intervals: intervals, running: running };
  })();

  // Which plan days are unfolded (Luke, 25 Dec 2026, doing Tuesday's workout on Friday: "It keeps forcing me to open
  // Friday"). The page redraws often (messages, the outbox, private.js), and each redraw opened only today's day. Now a
  // day the person opened or closed stays that way for this session (kept per plan week + day, also in sessionStorage);
  // today starts open only while nothing is remembered.
  // Custom workouts (25 Dec 2026): the label line that starts every custom report, and how it's recognised.
  var CUSTOM_RX = /^\u26A0\uFE0F?\s*CUSTOM WORKOUT\b/;
  // "Send an update" (D19, 27 Dec 2026): a client who changes a report they sent sends the whole report again, with the
  // same first line ("📋 WORKOUT REPORT · <day>[ · <plan>]"). A later report with the same first line, sent within
  // UPDATE_DAYS, replaces the earlier one: the later one wins, so sessions, sets, weight, PRs and pain count once. Every
  // count reads messages through latestReports(); other messages pass through untouched, in their order. R3-8: the update
  // now names the report it replaces ("replaces", below); the same first line alone is only the old reports' rule.
  var UPDATE_DAYS = 3;
  function reportHead(m) {
    if (!m || m.from !== "client") return "";
    var l = String(m.text || "").split("\n"), c = CUSTOM_RX.test(l[0]) ? 1 : 0;
    return /^📋 WORKOUT REPORT/.test(l[c] || "") ? (c ? "custom|" : "") + l[c].trim() : "";
  }
  // R2-5 → R3-8 (27 Dec 2026): which report an update replaces is no longer guessed. "Send an update" sends the id of
  // the report it replaces with it (the message field "replaces", kept and given back by the script on each message in
  // result and coach_list). A message with "replaces" replaces exactly that report (one sent earlier by the same client,
  // which the script checks), at any distance, and a chain of updates replaces each one before. Nothing else does, from
  // REPLACES_FROM on: a report with no "replaces" sent after that is its own workout. The old guess is kept only for
  // reports with no "replaces" sent before then (sent by pages from before this rule) and for custom workouts (private.js
  // doesn't pass the field on yet): the same first line within UPDATE_DAYS, the same number of exercise lines (an update
  // resends the day's whole card list, "not done" lines included, so a 3-exercise morning and a 5-exercise afternoon
  // under one date are two workouts) and at least half the exercise names in common (an "A1 " superset tag left off).
  var REPLACES_FROM = Date.parse("2027-01-04T00:00:00-10:00");  // R4-12: a week of overlap so pages loaded before 27 Dec ~2:25 p.m. (no "replaces") still have updates recognised
  function reportNames(m) {
    var out = [];
    String(m.text || "").split("\n").forEach(function (l) {
      var x = /^\d+\. (.*)$/.exec(l); if (!x) return;
      var k = ckey(x[1].split(" | ")[0].replace(/^[A-Z]\d+\s+/, "")); if (k && out.indexOf(k) === -1) out.push(k);
    });
    return out;
  }
  function reportLines(m) { return String(m.text || "").split("\n").filter(function (l) { return /^\d+\. /.test(l); }).length; }
  function sameWorkout(a, b) {
    if (reportLines(a) !== reportLines(b)) return false;
    var na = reportNames(a), nb = reportNames(b), common = na.filter(function (k) { return nb.indexOf(k) !== -1; }).length;
    return common * 2 >= Math.max(na.length, nb.length);
  }
  // The old guess may say m is an update: no "replaces", and sent before REPLACES_FROM (or a custom workout's).
  function guessable(m, k, t) { return !m.replaces && (t < REPLACES_FROM || /^custom\|/.test(k)); }
  // R7-17 (27 Dec 2026): an update resends the same log, so it never has fewer exercises done than the report it replaces.
  // A later report of the same day with fewer done is a second workout, not an update: the full first report (its pain,
  // sets and flags) keeps counting on Tom's dashboard. (Exercise lines that aren't "| not done".)
  function reportDone(m) {
    return String(m.text || "").split("\n").filter(function (l) { return /^\d+\. /.test(l) && String(l.split(" | ")[1] || "").trim() !== "not done"; }).length;
  }
  // R8-9 (27 Dec 2026): nor one with a pain flag the later report hasn't got. An update resends the whole log, pain
  // included, so a same-day report with as many done that drops an exercise's pain may be a second workout: both count
  // until REPLACES_FROM and that pain is never hidden from Tom's Needs a look. (Pages since R3-8 say what an update
  // replaces; this guess is only for older pages. An unchanged resend, or one with other numbers, is an update as before.)
  function reportPains(m) {
    var out = [];
    String(m.text || "").split("\n").forEach(function (l) {
      var x = /^\d+\. (.*)$/.exec(l); if (!x) return;
      var p = x[1].split(" | "), pain = p.filter(function (f) { return /^⚠ Pain\b/.test(f.trim()); })[0];
      if (pain) out.push(ckey(p[0].replace(/^[A-Z]\d+\s+/, "")) + "|" + pain.trim().toLowerCase());
      // R11-38 (28 Dec 2026): a note that reads as pain ("📝 Lower back felt arched on the last sets", notePain) too, so a
      // guessed update that drops it never hides it (or that report's form videos) from Tom.
      var note = p.filter(function (f) { return /^📝 /.test(f.trim()); })[0];
      if (note && notePain(note.trim().replace(/^📝 /, ""))) out.push(ckey(p[0].replace(/^[A-Z]\d+\s+/, "")) + "|" + note.trim().toLowerCase());
    });
    return out;
  }
  function keepsPain(later, earlier) { var L = reportPains(later); return reportPains(earlier).every(function (k) { return L.indexOf(k) >= 0; }); }
  function replacedReports(msgs) {  // → the messages a later update replaces
    var by = {}, byId = {}, out = [];
    (msgs || []).forEach(function (m) { if (m && m.id && m.from === "client") byId[m.id] = m; });
    (msgs || []).forEach(function (m) {
      var r = m && m.from === "client" && m.replaces ? byId[String(m.replaces)] : null;
      if (r && r !== m && out.indexOf(r) === -1) out.push(r);
    });
    (msgs || []).forEach(function (m) { var k = reportHead(m), t = k ? Date.parse(m.at) : NaN; if (k && !isNaN(t)) (by[k] = by[k] || []).push({ m: m, t: t, k: k }); });
    Object.keys(by).forEach(function (k) {
      var list = by[k].sort(function (a, b) { return a.t - b.t; });
      for (var i = 0; i + 1 < list.length; i++) {
        if (out.indexOf(list[i].m) !== -1) continue;
        for (var j = i + 1; j < list.length && list[j].t - list[i].t <= UPDATE_DAYS * 86400000; j++)
          if (guessable(list[j].m, k, list[j].t) && sameWorkout(list[i].m, list[j].m) && reportDone(list[j].m) >= reportDone(list[i].m) && keepsPain(list[j].m, list[i].m)) { out.push(list[i].m); break; }
      }
    });
    return out;
  }
  function latestReports(msgs) {
    var gone = replacedReports(msgs);
    return gone.length ? (msgs || []).filter(function (m) { return gone.indexOf(m) === -1; }) : (msgs || []);
  }
  // D20 (27 Dec 2026): a custom workout reaches Tom with its label line first ("⚠️ CUSTOM WORKOUT · …"), so readers that
  // look for "📋 WORKOUT REPORT" at the start never saw it: its pain missed Needs a look and the card's pain pill, and the
  // client could read as "no workout logged". unlabel() gives each such message as its report (label line off, custom:
  // true), as weekview.js and the client page already read them. The same custom report twice (the client page has the
  // copy sent to Tom and the copy kept on the phone) counts once. Other messages pass through untouched, in their order.
  function unlabel(msgs) {
    var seen = {}, out = [], changed = false;
    (msgs || []).forEach(function (m) {
      var l = m && m.from === "client" ? String(m.text || "").split("\n") : null;
      if (l && CUSTOM_RX.test(l[0]) && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(l[1] || "")) { m = Object.assign({}, m, { text: l.slice(1).join("\n"), custom: true }); changed = true; }
      if (m && m.custom && m.from === "client") { var k = String(m.text || ""); if (seen[k]) { changed = true; return; } seen[k] = 1; }
      out.push(m);
    });
    return changed ? out : (msgs || []);
  }
  // D8 (27 Dec 2026): a client who writes discomfort in a note ("Lower back felt arched on the last sets") instead of
  // tapping Pain. A note that names a joint, the back or the neck (not "shoulder width", "knee height", "hip thrust"), or
  // uses a pain word, counts as pain everywhere pain counts (Needs a look, the card's pain pill, the report card, Their
  // training, Progress); the words stay theirs.
  var NOTE_HURT = /\b(?:pain(?:ful)?|hurts?|hurting|ach(?:e|es|ed|ing|y)|tweak(?:ed|y)?|strain(?:ed)?|pinch(?:ed|ing|y)?|sharp|twinge\w*|numb(?:ness)?|tingl\w*|injur\w*|popp(?:ed|ing)|click(?:ed|ing)|throbb\w*|swollen|swelling|discomfort|uncomfortable|flar(?:e|ed|es|ing)[\s-]*ups?)\b/i;  // R16-6: sore / gave out / grind count only with a body part or contrast (NOTE_BUT)
  var NOTE_BODY = /\b(?:(?:lower|upper|low|mid|my)\s+back|back\s+(?:felt|was|is|hurt|got|went|gave|locked|rounded|arched|tight)|spine|neck|shoulders?|rotator\s+cuff|elbows?|wrists?|hips?|knees?|ankles?|achilles|groin|sciatic\w*|ribs?|tendons?|ligaments?|joints?|it\s+band|tailbone|shins?)\b(?![\s-]+(?:width|wide|height|high|level|distance|apart|press(?:es)?|thrusts?|hinges?|raises?|straps?|wraps?|sleeves?|circles?|rolls?|dislocates?|taps?|bridges?)\b)/i;
  // R14-5 (28 Dec 2026): a form note isn't pain. Tom's own cue ("squeeze core to stop rib flare": "Ribs flared a bit on the
  // last set", "core tight, no rib flare", "rib cage down", "knees caved a little"), nor a body part named only to say it
  // felt good ("shoulders felt good", "back felt strong": NOTE_OK after it). A hurt word still counts ("rib pain when
  // flaring"), and so does any other body word in the same note.
  // R15-1, R15-10 (28 Dec 2026): R14-5 hid real pain. The rib/knee cue is for ribs and knees only ("Lower back flared up",
  // "my back caved in" count), "flared up"/"flare-up", sore, "gave out" and grinding are hurt words, and the "felt good" or
  // form-cue pass holds only when the rest of that clause has no contrast or complaint ("Knee felt fine until set 4 then
  // it gave out", "better but still sore", "okay but grinding", "Knee caved and felt unstable" count). A few filler words
  // may sit before the cue ("Ribs were flaring", "Knees kept caving"), a run of body parts may share one "felt good"
  // ("Knees and hips felt good"), and "no pain", "pain free", "didn't hurt" aren't pain when nothing else in the note
  // contrasts. When unsure it counts: a missed pain note is worse than an extra look for Coach Tom.
  var NOTE_OK = /^\s+(?:(?:felt|feel|feels|feeling|were|was|are|is|stayed|stays?)\s+)?(?:really\s+|very\s+|pretty\s+|so\s+|super\s+|totally\s+)?(?:good|fine|great|strong|solid|better|ok|okay|stable|happy)\b(?!-)/i;
  var NOTE_FILL = "(?:(?:were|was|are|is|kept|keeps|keep|still|started|starting|a\\s+bit|a\\s+little|slightly|just|both)\\s+)*";
  var NOTE_RIB = new RegExp("^[\\s-]+" + NOTE_FILL + "(?:flar(?:e|ed|es|ing)\\b(?![\\s-]*ups?\\b)|cage\\s+(?:(?:stayed|stays|stay|staying|was|is|kept)\\s+)?(?:down|tucked|in)\\b)", "i");
  var NOTE_KNEE = new RegExp("^[\\s-]+" + NOTE_FILL + "cav(?:e|ed|es|ing)\\b", "i");
  // R17-12 (28 Dec 2026): more of Tom's form cues, each for its own body part only: hips that dropped, sagged, dipped,
  // shifted or hiked, a (lower) back that rounded or sagged, elbows that flared ("Hips dropped on the left side", "Lower back
  // rounded on the last rep", "Elbows flared on the last set"). A hurt word or a contrast after it still counts, as above.
  var NOTE_HIPCUE = new RegExp("^[\\s-]+" + NOTE_FILL + "(?:dropp(?:ed|ing)|drops?|dipp(?:ed|ing)|dips?|sag(?:ged|ging|s)?|shift(?:ed|ing|s)?|hik(?:ed|ing|es?))\\b", "i");
  // The back only with the rep or set it happened on ("on the last rep", "at the bottom"): a bare "my lower back rounded" still
  // counts (R14-5), as a missed back problem is worse than an extra look.
  var NOTE_BACKCUE = new RegExp("^[\\s-]+" + NOTE_FILL + "(?:round(?:ed|ing|s)?|sag(?:ged|ging|s)?)(?=\\s+(?:a\\s+(?:bit|little)\\s+)?(?:on|at|in|during|by|toward|towards|near)\\s+(?:the\\s+|my\\s+)?(?:last|final|first|second|third|end|bottom|top|reps?|sets?|\\d))", "i");
  var NOTE_ELBOWCUE = new RegExp("^[\\s-]+" + NOTE_FILL + "flar(?:e|ed|es|ing)\\b(?![\\s-]*ups?\\b)", "i");
  // R17-16: a click, pop or crack is no hurt word in a clause the client closes with "but no pain" ("Knee clicked a bit but no pain").
  var NOTE_WEAK = /\b(?:click(?:ed|ing|s|y)?|popp(?:ed|ing)|pops?|crack(?:ed|ing|s)?)\b/gi;
  var NOTE_BUT = /\b(?:but|until|till|then|except|still|though|although|at\s+first|after\s+that|later|now|not|sore|tight|tender|stiff|achy|off|weird|gave\s+out|grind\w*|unstable|cranky|bruis\w*|locked|wonky|funny|iffy|unsure)\b/i;
  var NOTE_NONE = /\b(?:(?:no|zero|without)\s+(?:\w+\s+)?(?:pain|discomfort|issues?|problems?)(?:\s+(?:in|on|with|from|at)\s+(?:(?:my|the|either|both|left|right)\s+)*\w+)?|pain[\s-]*free|(?:didn'?t|did\s+not|doesn'?t|does\s+not|don'?t|wasn'?t|was\s+not)\s+hurt)\b/gi;
  // Luke, 28 Dec 2026 ("No, only real pain"): soreness in muscles or from a workout is normal training soreness, not pain
  // ("squat muscles too sore", "Back a little sore from the pull workout", "legs sore after leg day"). A joint or other
  // body word still counts on its own ("shoulder sore from bench", "knee still sore", "Elbow is sore").
  var NOTE_DOMS = /\b(?:(?:my\s+|the\s+)?(?:(?:squat|pull|push|leg|arm|upper[\s-]body|lower[\s-]body)\s+)?(?:muscles?|glutes?|quads?|hamstrings?|hams|calves|calf|lats|pecs|chest|biceps|bis|triceps|tris|traps|delts|abs|obliques|core|legs|arms|forearms|posterior\s+chain)\b[^.!;,\n]{0,25}?\bsore(?:ness)?|(?:(?:a\s+)?(?:little|bit|slightly|kinda|kind\s+of|pretty|very|too|so|really)\s+)*sore(?:ness)?\s+(?:from|after)\s+(?:the\s+|my\s+|yesterday'?s\s+|last\s+|this\s+|that\s+|today'?s\s+)?(?:[\w-]+\s+){0,2}?(?:workout|session|training|lifting|lifts?|pulls?|push(?:es)?|legs?|leg\s+day|squats?|deadlifts?|bench|day|run|class|program))\b/gi;
  function notePain(t) {
    t = String(t || "");
    if (!t) return false;
    // R16-1: a match that also names a joint / body part, a hurt word or a contrast ("legs fine but my knee is sore") stays.
    var bodyRe = new RegExp(NOTE_BODY.source, "i");
    t = t.replace(NOTE_DOMS, function (m) { return bodyRe.test(m) || NOTE_HURT.test(m) || /\b(?:but|until|till|then|except|still|though|although|later|now|not)\b/i.test(m) ? m : " "; });  // training soreness is not pain (above)
    // R15-10: "Shoulder felt good, no pain". R17-16 (28 Dec 2026): each "no pain" goes unless a contrast comes AFTER it in its
    // sentence ("No pain at first but then my knee ached" stays); one closing a clause with "but" ("Felt heavy but no pain")
    // goes too, and takes that clause with it when the clause has only a click or pop and no hurt or contrast word.
    t = t.split(/([.!;\n])/).map(function (seg) {
      var cut = -1;
      seg = seg.replace(NOTE_NONE, function (m, off, all) {
        if (NOTE_BUT.test(all.slice(off + m.length))) return m;
        var pre = all.slice(0, off), pb = /,?\s*\bbut\s+$/i.exec(pre);
        if (pb && cut < 0) { var c = pre.slice(0, pb.index); if (!NOTE_HURT.test(c.replace(NOTE_WEAK, " ")) && !NOTE_BUT.test(c)) cut = off; }
        return new Array(m.length + 1).join(" ");
      });
      return cut >= 0 ? new Array(cut + 1).join(" ") + seg.slice(cut) : seg;
    }).join("");
    if (NOTE_HURT.test(t)) return true;
    var re = new RegExp(NOTE_BODY.source, "gi"), at = new RegExp("^(?:" + NOTE_BODY.source + ")", "i"), m;
    while ((m = re.exec(t))) {
      var rest = t.slice(m.index + m[0].length), ok = null, j;
      if (/^ribs?$/i.test(m[0])) ok = NOTE_RIB.exec(rest);
      else if (/^knees?$/i.test(m[0])) ok = NOTE_KNEE.exec(rest);
      else if (/^hips?$/i.test(m[0])) ok = NOTE_HIPCUE.exec(rest);  // R17-12
      else if (/back$/i.test(m[0])) ok = NOTE_BACKCUE.exec(rest);
      else if (/^back\s+rounded$/i.test(m[0])) ok = { index: 0, 0: "" };
      else if (/^elbows?$/i.test(m[0])) ok = NOTE_ELBOWCUE.exec(rest);
      if (!ok) {  // "Knees and hips felt good": skip the other body parts sharing the "felt good"
        var run = rest, k;
        while ((k = /^\s*(?:,|and|&|\/)\s*(?:(?:my|the|both|left|right)\s+)*/i.exec(run)) && at.test(run.slice(k[0].length))) run = run.slice(k[0].length + at.exec(run.slice(k[0].length))[0].length);
        var o = NOTE_OK.exec(run);
        if (o) ok = { index: 0, 0: rest.slice(0, rest.length - run.length) + o[0] };
      }
      if (!ok) return true;
      j = rest.slice(ok[0].length).search(/[.!;\n]/);
      if (NOTE_BUT.test(j < 0 ? rest.slice(ok[0].length) : rest.slice(ok[0].length, ok[0].length + j))) return true;
    }
    return false;
  }
  // Which plan days get the check-in and "Send workout report" (R1-16 → R2-1 → R3-1 → R4-2, one rule): a day with
  // exercise cards always does (a one-day plan with no name too). A day with no cards does when it has a name (a weekday,
  // "Day 2") and its heading (name and the rest of it) has no rest word: "Wednesday: Easy run", "Saturday:" + "Judo class
  // tonight", "Friday: Same as Monday" keep Send; "Tuesday: Rest day", "Sunday: Rest", "Day 3: Off", "Friday: Recovery"
  // don't. R4-2 (27 Dec 2026): R3-1 also wanted an activity word in the heading, so a day whose activity was in its note
  // line lost Send; this is the reminder job's rule too (REST_HEAD anywhere in weekday + heading), so a day the
  // reminder treats as a training day can always be reported. The unnamed "Before the week" box of notes never does.
  // nEx: the day's exercise cards; day: its name ("" for none); sub: the rest of its heading. weekview.js counts planned
  // days by it (R4-X4).
  // R5-2, R5-17 (27 Dec 2026): a named day with no heading of its own whose one or two lines all start with a rest word
  // ("Sunday" + "Rest", "Active recovery", "Off - rest and recover", "Rest or a 20 min walk", "No training today. Rest
  // up") is a rest day too: the reminder job's rule (remind.py is_rest and its _REST, word for word), so the page and the
  // reminder agree. planDays marks such a day's lines (restDay); layout() then draws them as notes, not exercise cards,
  // and daySends (rest) gives it no check-in or Send, so Tom's week view (dayPlanned) never counts it as missed.
  var REST_HEAD = /\b(?:rest|off|recovery|recover)\b/i;
  // R6-6 (27 Dec 2026): a line that starts with a rest word but is a workout is not a rest line: one with Tom's sets, reps,
  // rounds or a distance ("Rest-pause curls 3x12", "Off the bike: 5k easy run"), a rest word joined to the next by a
  // hyphen ("Rest-pause curls", "Off-bench dips"; "Rest-day" still rests), or "Recovery run" / "Rest pause" (a run, ride,
  // swim, row or rest-pause). A time alone doesn't make a workout: "Rest or a 20 min walk" and "Active recovery: 20 min
  // bike" stay rest. One regex, remind.py's _REST word for word (tools/tests/test-r6-plan-rules.js has every case).
  // R7-1 (27 Dec 2026): only the first clause's numbers count (up to a comma, ";", "." or " or "), and a distance of steps
  // or a walk is no workout: "Rest day, walk 10k steps", "Rest day - 10k steps", "Rest - easy 5k walk", "Rest, or an easy
  // 5k walk", "Rest day, or 3 rounds of light mobility" rest again; "Off the bike: 5k easy run" is still a workout.
  // R8-2 (27 Dec 2026): R7-1 looked at the first clause only, so "Active recovery, 3x15 band pull aparts", "Recovery, 3 rounds:
  // 10 push ups, 20 squats", "Rest, then 3x10 push ups before bed" lost their cards. Sets, reps, rounds and "3x15" count on
  // the whole line again, except after " or " (optional: "Rest day, or 3 rounds of light mobility"); a distance counts in
  // the first clause only, and never a walk's or steps' ("Off. Optional 2 mile walk", "Rest day, walk 10k steps").
  // R9-3, R9-13 (27 Dec 2026): read by clauses. A line splits into clauses at a comma, ";", ":", a bracket, a full stop
  // (not a decimal), " - ", "and" or "then". A clause with a count (sets, reps, rounds, "3x10") makes the line a workout,
  // unless the coach marks it optional ("or", "optional(ly)", "if you …" anywhere before it, or "optional" / "if you …"
  // in its own clause), or the clause is light recovery (stretching, mobility, yoga, a walk, steps, foam rolling): "Rest
  // day. Optional: 3x10 push ups if you feel good", "Off - if you want, 2 rounds of 10 push ups", "Rest, 3 sets of 30 sec
  // stretches", "Off. Mobility 3 x 10 min if you want" rest; "Active recovery, 3x15 band pull aparts", "Recovery, 3
  // rounds: 10 push ups", "Rest, then 3x10 push ups", "Off day. 3x10 push ups", "Recovery, 5k walk and 3x10 face pulls"
  // stay workouts. A rest word joined to cardio is a workout too ("Off-day cardio 20 min", "Rest day HIIT").
  // R10-27 (27 Dec 2026): a recovery label with a colon and a prescribed time, distance or count is that session
  // ("Active recovery: walk 30 minutes", "Active recovery: 20 min bike, mobility flow" can be logged); without the colon
  // ("Rest - easy 5k walk"), with steps or with no number it still rests.
  var REST_LINE = /^(?!(?:active\s+(?:recovery|rest)|recovery)\s*:\s*(?=[^,;]*?\d\s*-?\s*(?:min(?:ute)?s?|hours?|hrs?|k|km|kms|mi|miles?|m|metres?|meters?|[x×]\s*\d|sets?|reps?|rounds?)\b)(?![^,;.]*\bsteps?\b))(?!(?:(?!\b(?:or|optional(?:ly)?|if\s+you)\b).)*?(?:^|[,;:()]|\.(?!\d)|\s[-–]\s|\b(?:and|then)\b)(?:(?![,;:()]|\.(?!\d)|\s[-–]\s|\b(?:and|then|or|optional(?:ly)?|if\s+you|stretch\w*|mobility|yoga|walk\w*|steps?|foam\s+roll\w*)\b).)*?\d\s*(?:[x×]\s*\d|sets?\b|reps?\b|rounds?\b)(?:(?![,;:()]|\.(?!\d)|\s[-–]\s|\b(?:and|then|optional(?:ly)?|if\s+you|stretch\w*|mobility|yoga|walk\w*|steps?|foam\s+roll\w*)\b).)*(?:[,;:()]|\.(?!\d)|\s[-–]\s|\b(?:and|then)\b|$))(?!(?:(?!\bor\b)[^,;.])*?\d\s*(?:k|kms?|mi|miles?)\b(?![^,;.]*\b(?:steps?|walk(?:s|ing)?|hike|hiking)\b))(?:(?:full\s+|complete\s+|total\s+)?(?:rest|off|day\s+off|recovery|active\s+recovery|recover)|no\s+(?:training|workouts?|lifting|gym))\b(?!-(?!days?\b)[a-z])(?!(?:[\s-]+days?)?\s+(?:pause|run|runs|running|jog|jogging|ride|riding|bike|biking|cycle|cycling|swim|swimming|row|rowing|spin|cardio|conditioning|hiit|sprints?|intervals?|tempo)\b)/i;
  function restOnly(lines) {
    var ls = (lines || []).map(function (l) { return (typeof untag === "function" ? untag(l) : String(l || "")).trim(); }).filter(Boolean);  // R10: never a draft's suggestion
    return ls.length >= 1 && ls.length <= 2 && ls.every(function (l) { return REST_LINE.test(l); });
  }
  function daySends(nEx, day, sub, rest) {
    if (nEx > 0) return true;
    return !!day && !rest && !REST_HEAD.test(String(day || "") + " " + String(sub || ""));
  }
  // An exercise done, as its report says and the day's "N of M done" counts it (R5-11, 27 Dec 2026): ticked, or a set
  // ticked or its reps typed (ticking sets counts as doing it, seen in the 23 Dec recordings), or an EMOM's rounds in.
  function exDid(ticked, ex) {
    return !!ticked || !!(ex && ((ex.sets || []).some(function (r) { return r && (r.done || String(r.r || "").trim()); }) || ex.ivDone));
  }
  // R5-10: how a report's sets read when they were only ticked: "✓, ✓, ✓ reps" (before 27 Dec 2026) or "✓, ✓, ✓ done"
  // → "3 sets done". Anything else as it is.
  function tickText(did) {
    var m = /^(✓(?:, ✓)*)(?: (?:reps|sec|sec each side|reps each side|done))?$/.exec(String(did || "").trim());
    if (!m) return did;
    var n = m[1].split(",").length;
    return n + (n === 1 ? " set" : " sets") + " done";
  }
  function customLabel(l) { return CUSTOM_RX.test(String(l || "")) ? String(l) : "\u26A0\uFE0F CUSTOM WORKOUT · not part of " + CO.poss(CO.title) + " plan"; }
  var DAY_OPEN_KEY = "hmf-day-open", dayOpenMem = null;
  function dayOpenMap() {
    if (!dayOpenMem) { try { dayOpenMem = JSON.parse(sessionStorage.getItem(DAY_OPEN_KEY) || "{}") || {}; } catch (e) { dayOpenMem = {}; } }
    return dayOpenMem;
  }
  function rememberDay(k, open) {
    var m = dayOpenMap(); m[k] = open ? 1 : 0;
    try { sessionStorage.setItem(DAY_OPEN_KEY, JSON.stringify(m)); } catch (e) {}
  }
  // The phone's video picker is open (Luke, 25 Dec 2026: "I loaded it into the Tuesday video but it didn't take"). A redraw
  // while it's open left the picker's answer going to the old, detached page. index.html holds its redraws while this is
  // set (HMFPlan.picking()); it clears when a video comes back, the picker is cancelled, the page is back in front, or
  // after 2 minutes.
  var pickingAt = 0, pickWaiters = [];
  function picking() { if (pickingAt && Date.now() - pickingAt > 120000) pickDone(); return !!pickingAt; }
  function pickStart() { pickingAt = Date.now(); setTimeout(picking, 120500); }
  function pickDone() {
    pickHeld = false; if (!pickingAt) return; pickingAt = 0;
    freed();
  }
  function freed() { var w = pickWaiters; pickWaiters = []; w.forEach(function (f) { try { f(); } catch (e) {} }); }
  // A clip player is open (Luke, 25 Dec 2026, "▶ Watch Coach Tom": "it kicked me out before it started playing"): a redraw
  // rebuilt the plan while the clip loaded, so the player vanished. Redraws wait while one is open, until it's closed, has
  // ended, or has sat still for 3 minutes (a YouTube stand-in, which can't be watched from here: 10 minutes). Which clip is
  // open is remembered (with where it was), so a redraw that does come opens the same one again.
  var playing = null, openClip = null;  // playing: {id, last, idle}; openClip: {id, t, v}
  var reopening = false;  // a redraw reopening a YouTube stand-in: don't autoplay it (26 Dec 2026)
  function playerBusy() {
    if (!playing) return false;
    // Luke, 29 Dec 2026 (live: the bottom tabs did nothing but jump to the top): a clip left open where it can't be seen (a
    // folded warm-up or cooldown, a folded day) held every redraw for up to 3 minutes. Only a clip on the page holds them.
    var pv = openClip && openClip.id === playing.id ? openClip.v : null;
    if (pv && (!pv.isConnected || !pv.getClientRects().length)) { playing = null; setTimeout(freed, 0); return false; }
    if (Date.now() - playing.last > playing.idle) { playing = null; setTimeout(freed, 0); return false; }
    return true;
  }
  function playerOpen(id, v, idle) { playing = { id: id, last: Date.now(), idle: idle || 180000 }; openClip = id ? { id: id, t: 0, v: v || null } : null; }
  function playerTick(id, t, paused) { if (playing && playing.id === id) playing.last = Date.now(); if (openClip && openClip.id === id) { if (t != null) openClip.t = t; if (paused != null) openClip.paused = paused; } }
  function playerShut(id, keep) {
    if (openClip && openClip.id === id && !keep) openClip = null;
    if (playing && playing.id === id) { playing = null; freed(); }
  }
  setInterval(function () { if (playing) playerBusy(); }, 15000);
  function busy() { return picking() || playerBusy(); }
  // Back in front: the picker has closed. Its change event (if a video was picked) comes just after, so wait a moment.
  function pickBack() { if (pickingAt) setTimeout(function () { if (pickingAt && !pickHeld && Date.now() - pickingAt > 1500) pickDone(); }, 1500); }
  // A video came back: redraws stay held while it's checked and kept, so its answer lands on the page on screen.
  var pickHeld = false;
  function pickHold() { pickingAt = Date.now(); pickHeld = true; }
  window.addEventListener("focus", pickBack);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) pickBack(); });
  // Each plan day's badge refresher (by its log key), from the latest page drawn (25 Dec 2026).
  var dayRefresh = {}, secN = 0;  // secN: XI-WARM section ids
  // Luke, 29 Dec 2026 (live): "When I marked complete first set of walking dumbbell lunges after marking 0 RIR, it bounced
  // me up to view the previous workout." The RIR picker of the card above was still focused; the finger on the next tick
  // closed it and iOS scrolled back to it before the tick's click, so pinScroll pinned the jumped place. Where the card was
  // when the finger came down (downAt) is the place to keep.
  var downAt = null, movedAt = 0;
  if (typeof document !== "undefined" && document.addEventListener) ["touchstart", "mousedown"].forEach(function (t) {
    document.addEventListener(t, function (e) {
      movedAt = Date.now();  // a new finger after the tap: his own scroll, so no pinning (pinScroll)
      var c = e && e.target && e.target.closest ? e.target.closest("li.tp-ex") : null;
      downAt = c ? { card: c, top: c.getBoundingClientRect().top, at: Date.now() } : null;
    }, { capture: true, passive: true });
  });
  // Luke, 29 Dec 2026 (recording 11:55): "when I was tapping the warm-ups, it kept auto-scrolling up". He ticked and
  // flicked on to the next line straight away; pinScroll kept pulling the ticked card back for 700 ms, so the page snapped
  // back up mid-scroll. Any finger move or wheel after the tap is his own scroll: the pin lets go.
  if (typeof document !== "undefined" && document.addEventListener) ["touchmove", "wheel"].forEach(function (t) {
    document.addEventListener(t, function () { movedAt = Date.now(); }, { capture: true, passive: true });
  });
  // R3-14 (27 Dec 2026): the one way a plan log is written. A plan log (key "hmf-tp:<sent_at>:w<Monday>:[day:]") keeps
  // its sets and notes in key+"fb", each card's tick in key+i and its last touch in key+"t"; every write to any of them
  // goes through logPut, which also stamps key+"lv" "3": written by this page, with today's card places. fixLog reads
  // that stamp before anything else, so no write path (a countdown, an EMOM or a video that finishes while no card is on
  // screen, a check-in, Send) can leave a fresh log looking like an older page's and get it moved onto other cards (R1-15
  // → R2-16 → R3-14: each fallback write once missed the mark). fixLog always runs on a log before its cards are drawn,
  // so a log with an older page's sets in it is checked (and stamped) before this page can write to it. A "3" or "3m"
  // stays; the 11:23 page's "2" on a log fixLog found empty becomes "3". Other logs (custom workouts, tracks, the training
  // log) are written as before, with no stamp. v null: remove.
  function logPut(key, part, v) {
    if (!key) return;
    if (typeof window !== "undefined" && window.HMFPrivate && window.HMFPrivate.blocked && window.HMFPrivate.blocked(key)) return;  // XI-FREE (review 7): a deleted link's set logs
    try {
      if (v == null) localStorage.removeItem(key + part); else localStorage.setItem(key + part, v);
      if (/^hmf-tp:/.test(key)) {
        var lv = localStorage.getItem(key + "lv"); if (!lv || lv === "2") localStorage.setItem(key + "lv", "3");
        if (SRC_NOW[key] != null && localStorage.getItem(key + "src") == null) localStorage.setItem(key + "src", SRC_NOW[key]);  // R8-53
      }
      if (/^hmf-(tk|wk|tp|cw):/.test(key) && typeof window !== "undefined" && window.HMFSync) window.HMFSync.touch(8000);  // 29 Dec 2026: ticks and sets, to their other devices
    } catch (e) {}
  }
  // R8-53 (27 Dec 2026): each plan log's card sources as this page reads its plan lines (fixLog sets it), stamped beside the
  // log (key+"src") on its first write.
  var SRC_NOW = {}, SEEN = typeof WeakMap === "function" ? new WeakMap() : null;
  function touchDay(key) {
    logPut(key, "t", String(Date.now()));
    if (dayRefresh[key]) setTimeout(dayRefresh[key], 0);
  }
  function refreshDays() { Object.keys(dayRefresh).forEach(function (k) { try { dayRefresh[k](); } catch (e) {} }); }
  // A video's answer (added, or why not), kept by plan week + day + exercise, so whichever page is on screen shows it.
  var fvErrs = {};
  // R2-10 (27 Dec 2026): the Progress chart that's open (PG, by title) and the calendar's view, week and day (CAL, by key),
  // kept outside HMFPlan so they last across redraws: Tom's dashboard redraws every minute, and each redraw calls HMFPlan again.
  var PG = {}, CAL = {};
  // R2-6: the exercise row for log key + exercise i on the page now (a timer that ends after a redraw finds it here).
  function liveRow(key, i) {
    var all = document.querySelectorAll("li.tp-ex"), want = key + i;
    for (var k = 0; k < all.length; k++) if (all[k].getAttribute("data-k") === want && all[k].isConnected) return all[k];
    return null;
  }
  var rangeTold = false;  // the "Logged 8 reps · tap the number to change it" hint, once per visit (27 Dec 2026)
  var nativeOff = false;  // the iPhone app's own video picker failed this visit: the file box from now on (nativepick.js)

  window.HMFPlan = function (h, opts) {
    opts = opts || {};
    // D19: every count below reads the client's messages without the reports a later "Send an update" replaced (the
    // history here, and the messages given to signals, progress, highlight, weekStatus, bests and report at the end).
    if (typeof opts.history === "function") { var hist0 = opts.history; opts = Object.assign({}, opts, { history: function () { return latestReports(hist0() || []); } }); }
    // Read-only: the plan and report readers, for Tom's "This week" view (weekview.js, 27 Dec 2026). Changes nothing.
    if (typeof opts.read === "function") opts.read({ reportItems: reportItems, planDays: planDays, planLines: planLines, dayLine: dayLine,
      doneAt: doneAt, sameEx: sameEx, exName: exName, amrapOf: amrapOf, planOf: planOf, liveFlags: liveFlags,  // + the AMRAP rule (D25)
      wtOf: wtOf,  // R11 (28 Dec 2026): the line's own weight, for draftweek.js
      emptyReport: emptyReport,  // R12-21: weekview.js's workouts
      noWork: noWork,  // R17-5
      tidyName: tidyName,  // R12-10, R12-20: Draft next week's names, as the report names them
      warmOf: warmOf,  // R13-7 (28 Dec 2026): the warm-up sets a line declares, for draftweek.js
      warmRows: warmRows,  // R14-1 (28 Dec 2026): which logged rows are warm-ups, for draftweek.js
      lineOf: lineOf,  // R13-27 (28 Dec 2026): Tom's line for a report item, for weekview.js's flags
      // R4-X4: whether a plan day is one to report (the page's Send rule), so a no-card rest day is never a planned day.
      dayPlanned: dayPlanned, restLine: restLine,
      exCount: exCount,  // XI-WARM: the day row's "4 exercises"
      cards: function (ls) { var gp = layout(ls || []); return gp.lines.filter(function (l, j) { return !gp.kind[j] && !restLine(l); }).length; },  // R17-13: a day's exercise cards (notes, headings out; a one-line superset's parts in)
      // R9 (27 Dec 2026, for Draft next week): an AMRAP circuit's rounds, so "20 lb × 6" on one is judged as rounds.
      amrapRounds: amrapRounds,
      // R8-22 (27 Dec 2026): each exercise card's rest timer as the cards draw it (tools/tests/test-r6-plan-rules.js REST).
      rests: function (raw) {
        var gp = layout(raw), cr = cardRests(gp);
        return gp.lines.map(function (l, i) {
          if (gp.kind[i] || restLine(l)) return null;
          var ss = cr.grp(i), line = lineParts(noLinks(l)).line;
          return { line: l, tag: ss ? ss.g.id + ss.pos : "", mid: !!(ss && !ss.g.block && ss.pos < ss.g.size), none: !!cr.none[i], rest: ss ? cr.rest[i] : ownRest(line) || cr.rest[i] };
        }).filter(Boolean);
      } });
    // R8-22, R8-46 (27 Dec 2026): which cards a rest line on its own is for. It was every card's (allRest: the day's last
    // rest line won, so a superset got another block's rest). Now a rest line goes to the card just above it: a plain
    // exercise without a rest of its own, or the superset that ends there ("Rest 2 minutes" after "Rows 3x8" is the
    // superset's rest after both, not the 30 seconds written between its members, which stays the group's only when
    // nothing follows). A rest line between a group's members is the group's as before (groups()). The whole day's only
    // when it says so ("Rest 90 seconds between all sets", "throughout") or comes before the first exercise. → {rest[i]
    // (seconds, 0 = none given: the default), grp(i) (the group card i is in, or null)}. exerciseList and read.rests use it.
    // R9-2 (27 Dec 2026): a rest line after the day's last exercise (nothing but warm-up or cool-down cards after it) is the
    // whole day's when it is the day's only rest line ("Squat 3x5 / Bench 3x8 / RDL 3x10 / Rest 60-90 seconds between
    // sets": every card 1:00); with other rest lines the coach is giving each exercise its own, and it stays the last
    // card's. "For everything", "for all", "each exercise", "between exercises" make it the day's anywhere. Looking for
    // the card above skips a warm-up or cool-down and a card with no sets or reps ("Warm up / Rest 2 min between sets /
    // Squat 3x5": before the first exercise, so the day's); those cards never take the day's rest themselves. Cards with
    // their own rest keep it. restCheck (Send's "without rest times?") reads the same attachments. → also {day}.
    function cardRests(gp) {
      var lines = gp.lines, kind = gp.kind, info = gp.info, day = 0, own = {}, after = [], rest = [], none = [], alone = [];
      function grp(j) { var x = info[j]; return x && (x.g.size >= 2 || x.g.block) ? x : null; }
      function card(j) { return !kind[j] && !restLine(lines[j]); }
      function warm(j) { return !grp(j) && /^\s*(?:warm[\s-]?up|cool[\s-]?down)\b/i.test(lineParts(noLinks(lines[j])).line); }
      function bare(j) { if (grp(j)) return false; var c = lineParts(noLinks(lines[j])).line, p = planOf(c); return warm(j) || !(p.sets || p.plan || p.kind || amrapRounds(c) || ivOf(c)); }
      lines.forEach(function (l, j) { if (kind[j] !== "brest" && !grp(j) && restLine(l)) alone.push(j); });
      alone.forEach(function (j) { give(j, restLine(lines[j]), false); });
      // R10-5 (27 Dec 2026): a card that starts with a rest clause ("Take 60 seconds, then 3 x 10 goblet squats") gives that
      // rest to the card above, as a rest line there would; its own rest is what follows (ownRest).
      lines.forEach(function (l, j) { var x = !kind[j] && !grp(j) ? restLead(noLinks(l)) : null; if (x) give(j, x.rest, true); });
      function give(j, r, lead) {
        var l = lines[j], k = j - 1, q = j + 1;
        while (k >= 0 && (!card(k) || bare(k))) k--;
        if (lead && k < 0) return;
        while (q < lines.length && (!card(q) || warm(q))) q++;
        if (!lead && (k < 0 || /\b(?:all|every)\s+(?:the\s+|your\s+)?(?:sets?|exercises?|rounds?|movements?|lifts?)\b|\bthroughout\b|\b(?:whole|entire)\s+(?:workout|session|day)\b|\bfor\s+(?:everything|all)\b|\beach\s+(?:exercise|movement|lift)\b|\bbetween\s+(?:the\s+)?(?:exercises|movements|lifts)\b/i.test(l))) { day = r; return; }
        var x = grp(k);
        // R9-2: the day's one rest line, after its last exercise. R11-28 (28 Dec 2026): not after a superset or circuit,
        // whose rest it is ("Rest 3 minutes between rounds" after one gave an earlier card with none its 3:00, and Send's rest
        // check then skipped that card).
        if (!lead && !x && q >= lines.length && alone.length === 1) day = r;
        if (x) {
          if (x.g.block) return;
          for (var q2 = j + 1; q2 < lines.length; q2++) if (info[q2] && info[q2].g === x.g) return;  // between its members: groups() has it
          after.push([x.g, r]); return;
        }
        if (!ownRest(lineParts(noLinks(lines[k])).line)) own[k] = r;
      }
      lines.forEach(function (l, i) {
        var ss = grp(i), ga = 0;
        if (ss && !ss.g.block) after.forEach(function (a) { if (a[0] === ss.g) ga = a[1]; });
        // R9-29 (27 Dec 2026): an AMRAP rounds card is one go: no day-wide rest and no timer, unless a rest line follows it.
        var amr = !ss && !kind[i] && amrapRounds(lineParts(noLinks(l)).line);
        rest[i] = ss ? (ss.g.block ? ss.g.rest : ga || ss.g.rest || day) : own[i] || (warm(i) || amr ? 0 : day);
        // R8-24 (27 Dec 2026): a run, ride, swim, row or walk on its own ("Easy run 30 min", "Run 5k easy", "Bike 20 min zone
        // 2") is one go, with no rest timer after it; intervals with sets ("Run 4 x 400m, rest 90 sec") keep theirs.
        var c = lineParts(noLinks(l)).line;
        var cw = /^\s*(?:(?:easy|long|recovery|tempo|steady|light|slow|brisk|zone\s*\d|conversational)\s+)*(?:run|jog|bike|ride|cycle|swim|walk|row|hike|spin)\b(.*)$/i.exec(c);
        none[i] = !ss && !kind[i] && !!cw && (/\d\s*-?\s*(?:k|km|kms|mi|miles?|m|metres?|meters?|min|mins|minutes?|hours?|hrs?)\b/i.test(cw[1]) ||
          !cw[1].replace(/\b(?:easy|steady|light|slow|brisk|zone\s*\d|pace|conversational|today|outside|outdoors)\b|[^a-z]/gi, "")) && !planOf(c).sets && !ownRest(c);
        // R9-20: cardio by time anywhere on the line ("45 min easy hike or bike ride", "30 min zone 2 cardio") is one go too,
        // as is one run of km or miles ("A 5k run"); a carry or sets of a distance keep their rest.
        if (!ss && !kind[i] && !none[i]) { var pc = planOf(c); none[i] = (pc.kind === "min" || pc.kind === "dist" && pc.plan && pc.du !== "m" && pc.du !== "yd" && pc.du !== "cal") && !pc.sets && !ownRest(c); }  // + "A 5k run"
        if (amr && !own[i]) none[i] = true;
      });
      return { rest: rest, grp: grp, none: none, day: day };
    }
    function dayPlanned(d) { var gp = layout(d.lines || []); return daySends(gp.lines.filter(function (_, j) { return !gp.kind[j]; }).length, d.dow >= 0 || d.num ? d.name : "", d.sub || "", !!(d.lines && d.lines.restDay)); }
    // XI-WARM (29 Dec 2026, Luke: "it could say 4 exercises … these wouldn't count the warm up"): the day's exercise cards
    // (each superset member one), without notes, headings, rest lines, or a warm-up or cool-down line as the code reads one
    // elsewhere: a line starting with the word (WARMUP), ending with it ("Scap pull ups warm up"), a name the flags skip
    // (noFlags), or a part split off a warm-up line (exerciseList's wu0). Luke's own sections never come in here.
    // 29 Dec 2026 (Luke: no daily reminder once a client has ticked a warm-up line, a set or an exercise that day): a tick in
    // Coach Tom's plan (its log keys, the sections' too) tells daystart.js, which posts day_started once a day.
    // Launch review 1 (2): never from the tour's example cards (opts.ex) or while a tour is on screen. Launch verify review:
    // Coach Tom's warm-up and cooldown packs count too (hmf-wu: / hmf-cd:), and any real tick that day counts, whichever card
    // it's on (Luke: "marked complete 1 warmup exercise or 1 set … that same day"; another weekday's or last week's too).
    function dayStarted(key) {
      if (!key || !opts.send || opts.ex || !/^hmf-(?:tp|wu|cd):/.test(key) || typeof window === "undefined" || !window.HMFDayStart) return;
      if (window.HMFTour && window.HMFTour.active && window.HMFTour.active()) return;
      try { window.HMFDayStart.tick(); } catch (e) {}
    }
    function exCount(raw) {
      var gp = layout(raw || []), n = 0, under = false;
      var lead = function (t) { return untag(String(t || "")).replace(/^\s*(?:[A-H]\d\s*[.:)\-]?|\d+[.)])\s+/, ""); };
      gp.lines.forEach(function (l, j) {
        // Review L2: the lines under a "Warm up:" / "Cool down:" heading are that warm-up's, up to the next heading.
        if (gp.kind[j] === "head" || gp.kind[j] === "title") { under = WARMUP.test(lead(noLinks(l))); return; }
        if (gp.kind[j] || restLine(l) || under) return;
        var c = lead(lineParts(noLinks(l)).line);
        if (!/[a-z]/i.test(c)) return;  // L4: nothing but a link or numbers
        var src = gp.src && raw && gp.src[j] != null && raw[gp.src[j]] != null ? lead(raw[gp.src[j]]) : "";
        var nm = exName(c), pc = planOf(c), reps = !!((pc.sets || pc.plan) && !pc.kind);
        // L3: "warm up" / "cool down" at the end, but not "Bench 3x8, then cool down"; stretching words only on a line with no
        // reps ("Stretch push ups 3x10" counts, "Stretch hamstrings 30 seconds" doesn't).
        var tail = /\b(?:warm[\s-]?ups?|cool[\s-]?downs?)\s*\)?\s*[.!]?\s*$/i.exec(c);
        if (tail && /\bthen\s+(?:an?\s+|the\s+|your\s+)?$/i.test(c.slice(0, tail.index))) tail = null;
        if (WARMUP.test(c) || WARMUP.test(src) || tail || WARMUP.test(nm) || (LOOSEN.test(nm) && !reps)) return;
        n++;
      });
      return n;
    }
    // XI-WARM: Luke's own WARM-UP (top) and COOLDOWN (bottom) sections in a day's card list, from his private custom.json
    // ("sections", private.js), on his device only (HMFPrivate.on). Each is its own log (key + "wu:" / "cd:"), so it never
    // feeds the day's ticks, count, badge, Send or the report to Coach Tom; no PR or First time (noPr). Folded to one row;
    // tap to open, fold from the top row or the bottom button; it folds itself once every move is ticked. Open or folded is
    // kept per day and week on the phone (hmf-sec-open).
    var SEC_OPEN = "hmf-sec-open";
    function secOpen() { try { return JSON.parse(localStorage.getItem(SEC_OPEN) || "{}") || {}; } catch (e) { return {}; } }
    function secsFor(dow, key, day) {
      var P = typeof window !== "undefined" ? window.HMFPrivate : null;
      var s = key && dow >= 0 && P && (P.ownOn ? P.ownOn() : P.on) && typeof P.sections === "function" ? P.sections(dow) : null;
      if (!s) return null;
      return function (which) { return s[which] ? secBox(which, s[which], key, day) : null; };
    }
    function secBox(which, sec, key, day) {
      var sk = key + (which === "warmup" ? "wu:" : "cd:"), lines = (sec.lines || []).slice(), gp = layout(lines), idx = [];
      gp.lines.forEach(function (l, j) { if (!gp.kind[j] && !restLine(l)) idx.push(j); });
      if (!idx.length) return null;
      var label = which === "warmup" ? "WARM-UP" : "COOLDOWN", word = which === "warmup" ? "warm-up" : "cooldown";
      var open = secOpen()[sk] === 1, wasAll = null, bid = "tp-sec-" + (++secN);
      var hb = h("b");
      var head = h("button", { type: "button", class: "tp-sec-h", "aria-controls": bid, onclick: function () { set(!open, false); } },
        [hb, h("small", { text: (sec.name ? sec.name + " · " : "") + "your own, not in the report to " + CO.title })]);
      var x = h("button", { type: "button", class: "tp-sec-x", text: "▴ Hide " + word, onclick: function () { set(false, true); } });
      var secTick = 0;  // the last tick inside this section: only that can fold it (29 Dec 2026)
      var body = h("div", { class: "tp-sec-b", id: bid, onclick: function (e) { var c = e && e.target; if (c && c.classList && c.classList.contains("tick")) secTick = Date.now(); } },
        exerciseList(lines, sk, day, { section: true }).concat([x]));
      var box = h("div", { class: "tp-sec tp-sec-" + which }, [head, body]);
      function ticks() { return idx.filter(function (j) { try { return localStorage.getItem(sk + j) === "1"; } catch (e) { return false; } }).length; }
      function set(o, back) {
        open = o; body.hidden = !o; head.setAttribute("aria-expanded", o ? "true" : "false"); upd(true);
        var m = secOpen(), ks; m[sk] = o ? 1 : 0; ks = Object.keys(m); if (ks.length > 60) ks.slice(0, ks.length - 60).forEach(function (q) { delete m[q]; });
        try { localStorage.setItem(SEC_OPEN, JSON.stringify(m)); } catch (e) {}
        // Folded from the bottom (or by the last tick): the row comes back on screen if it's above it, the day's cards under it.
        if (!o && back && head.getBoundingClientRect && head.getBoundingClientRect().top < 0 && head.scrollIntoView) head.scrollIntoView({ block: "start" });
      }
      function upd(quiet) {
        var n = ticks(), all = n >= idx.length;
        hb.textContent = (open ? "▾ " : "▸ ") + label + " · " + idx.length + (idx.length === 1 ? " move" : " moves") + " · " + (all ? "✓ done" : n + " of " + idx.length + " done");
        box.classList.toggle("is-done", all);
        if (!quiet && all && wasAll === false && open && Date.now() - secTick < 1500) set(false, true);
        wasAll = all;
      }
      dayRefresh[sk] = function () { upd(false); };
      body.hidden = !open; head.setAttribute("aria-expanded", open ? "true" : "false"); upd(true);
      return box;
    }
    function training(title, p, preview) {
      if (!p || !p.text) return [];
      var days = planDays(p.text), sent = new Date(p.sent_at || 0), key = preview ? null : weekLogKey(p.sent_at || ""), prevKey = preview ? null : prevWeekKey(p.sent_at || "");
      var when = preview ? h("p", { class: "tp-when", text: "Preview · how it looks on their page" })
        : p.sent_at ? h("p", { class: "tp-when", text: "From " + CO.title + " · " + sent.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) }) : null;
      var head = title ? h("h3", { style: "margin:14px 0 4px;font:700 13px/1.3 var(--body);letter-spacing:.12em;color:var(--gold)", text: title }) : null;
      if (days.length < 2) {
        var lines = planLines(p.text), one = lines.length > 1 ? dayLine(lines[0]) : null;
        if (one) lines = brkCat(one.lines, lines, 1);
        // 27 Dec 2026 (F3): "Monday upper intensive" is Monday too; that line keeps its place (as the title, not drawn).
        else if ((one = lines.length > 1 ? looseDay(lines[0]) : null)) one.keep = true;
        var label = one ? h("p", { class: "tp-day1", text: one.name + (one.sub ? " · " + one.sub : "") }) : null;
        var c1 = carryLog(key, prevKey, lines);  // last week's unsent workout (27 Dec 2026)
        if (!preview) autoUnit(p.text);
        return [head, label, when, preview ? notesSaid([lines]) : null, c1.carried ? carriedNote(one ? one.dow : -1) : null].filter(Boolean)
          .concat(exerciseList(lines, c1.key, one ? one.name : "", { hideTitle: !!(one && one.keep), sub: one ? one.sub || "" : "" }));
      }
      var today = new Date().getDay(), numOpen = false;  // D4: the first "Day N" not done yet starts open
      if (!preview) autoUnit(p.text);
      return [head, when, preview ? notesSaid(days.map(function (d) { return d.lines; })) : null].filter(Boolean).concat(days.map(function (d, i) {
        var cl = carryLog(key && key + i + ":", prevKey && prevKey + i + ":", d.lines), k = cl.key;  // last week's unsent workout (27 Dec 2026)
        var reported = !preview && !cl.carried && reportedThisWeek(d.lines);
        function status() { var x = dayStatus(k, d.lines, d.dow, today, cl.carried); if (reported && x.st !== "done" && x.st !== "sending") x = { st: "done", at: m0(reported) }; return x; }
        var st = status(), dk = k ? k.slice(0, -1) : "", mem = dayOpenMap();
        var badge = dayBadge(st), sentLine = h("p", { class: "tp-sent", hidden: true }), summary, nx = exCount(d.lines);  // XI-WARM
        var box = h("details", { class: "tp-day" + (st.st === "done" ? " is-done" : "") }, [summary = h("summary", { onclick: function () { if (dk) rememberDay(dk, !box.open); } }, [d.name, d.dow === today ? h("small", { text: "TODAY" }) : null,
            badge, d.sub ? h("span", { class: "tp-focus", text: d.sub }) : null, nx ? h("span", { class: "tp-nex", text: nx + (nx === 1 ? " exercise" : " exercises") }) : null]),
          d.sub ? h("p", { class: "tp-sub", text: d.sub }) : null, cl.carried && st.st !== "done" && st.st !== "sending" ? carriedNote(d.dow) : null, sentLine].concat(exerciseList(d.lines, k, d.dow >= 0 || d.num ? d.name : "", { sub: d.sub || "", secs: preview ? null : secsFor(d.dow, k, d.name) })));
        // The badge and the "Report sent" line follow ticks, saves and the videos without a redraw (25 Dec 2026).
        function refresh() {
          var x = status(), nb = dayBadge(x);
          if (badge && nb) summary.replaceChild(nb, badge); else if (badge) badge.remove(); else if (nb) summary.insertBefore(nb, summary.querySelector(".tp-focus") || summary.querySelector(".tp-nex"));
          badge = nb; box.classList.toggle("is-done", x.st === "done"); sentText(sentLine, x);
        }
        sentText(sentLine, st);
        if (k) dayRefresh[k] = refresh;
        if (dk && dk in mem) box.open = !!mem[dk];  // what they chose this session (25 Dec 2026)
        else if (d.dow === today || (preview && i === 0)) box.open = true;
        else if (!preview && d.num && d.dow < 0 && !numOpen && st.st !== "done" && st.st !== "sending") box.open = numOpen = true;
        return box;
      }));
    }
    // The day's badge (Luke, 25 Dec 2026, doing Tuesday's workout on Friday: it said SEND REPORT from the start):
    //   nothing logged: none · IN PROGRESS: some ticked, not all, and touched today · SEND REPORT: every exercise ticked
    //   and no report yet (any day), or a past day with ticks not touched today (the next-day nudge Tom likes; a day
    //   with no stamp yet goes by the old rule) · SENDING: sent, waiting in the outbox (for its form videos) · ✓ DONE:
    //   the report went. Free members (no reports): ✓ DONE once every exercise is ticked.
    function dayStatus(k, lines, dow, today, past) {
      if (!k) return { st: "" };
      if (typeof fixLog === "function") fixLog(k, lines);  // R1-15
      var fb; try { fb = JSON.parse(localStorage.getItem(k + "fb") || "{}") || {}; } catch (e) { fb = {}; }
      var reports = !!opts.send;
      if (reports && fb.queued && opts.queued) {
        var q = opts.queued(fb.queued);
        if (q === "waiting") {
          var vids = []; Object.keys(fb.ex || {}).forEach(function (j) { (fb.ex[j].vids || []).forEach(function (v) { if (opts.video && opts.video.meta(v)) vids.push(v); }); });
          var vp = vids.length && opts.video && opts.video.pending(vids) ? opts.video.progress(vids) : null;
          return { st: "sending", text: vp && vp.n ? "SENDING · " + vp.pct + "%" : "SENDING…", vids: !!(vp && vp.n) };  // the videos' one number
        }
        if (q) return { st: "done", at: q, own: fbOwn(fb) };
      }
      if (reports && fb.sent_at) return { st: "done", at: fb.sent_at, own: fbOwn(fb) };  // own: v65 review 10, where it went
      // Notes, headings and a block's header aren't exercises (F3, F14; typeof: the tests load this on its own).
      var gl0 = typeof layout === "function" ? layout(lines) : groups(lines), idx = [], gl = gl0.lines, kd = gl0.kind || [];
      gl.forEach(function (l, j) { if (!kd[j] && !(restLine(l))) idx.push(j); });
      var ticked = idx.filter(function (j) { try { return localStorage.getItem(k + j) === "1"; } catch (e) { return false; } }).length;
      var sets = Object.keys(fb.ex || {}).some(function (j) { return (fb.ex[j].sets || []).some(function (r) { return r && r.done; }); });
      if (!ticked && !sets) return { st: "" };
      var all = idx.length > 0 && ticked >= idx.length;
      if (!reports) return { st: all ? "done" : "going" };
      if (all) return { st: "unsent" };
      var t = 0; try { t = +localStorage.getItem(k + "t") || 0; } catch (e) {}
      if (t && new Date(t).toDateString() === new Date().toDateString()) return { st: "going" };
      return past || (dow >= 0 && (dow + 6) % 7 < (today + 6) % 7) ? { st: "unsent" } : { st: "going" };  // past: last week's log (carryLog)
    }
    function m0(at) { return /^\d{4}-/.test(String(at || "")) ? at : ""; }  // a pending outbox item's id isn't a time
    function dayBadge(x) {
      return x.st === "done" ? h("span", { class: "tp-state done", text: "✓ DONE" }) : x.st === "going" ? h("span", { class: "tp-state going", text: "IN PROGRESS" })
        : x.st === "unsent" ? h("span", { class: "tp-state going", text: "SEND REPORT" }) : x.st === "sending" ? h("span", { class: "tp-state going", text: x.text || "SENDING…" }) : null;
    }
    // v65 review 10 L1: where this report went, as recorded when it was saved (fb.own; else its id: 'l' their own log, 'm' a
    // message to Tom), so switching between free and 1:1 later never rewrites what happened. Neither known: this page's state.
    function fbOwn(fb) {
      if (fb && (fb.own === true || fb.own === false)) return fb.own;
      var id = String((fb && fb.mid) || "");
      return /^l/.test(id) ? true : /^m/.test(id) ? false : !!opts.free;
    }
    function sentText(el, x) {  // one quiet line inside the open day, so it's clear Tom got it
      var d = x.at ? new Date(x.at) : null;
      if (x.st === "done" && d && !isNaN(d) && opts.send) {
        el.hidden = false; el.textContent = ((x.own === undefined ? opts.free : x.own) ? "Saved to your log · " : "Report sent to " + CO.title + " · ")  /* v65 review M2, review 10: where it went */ + "" + d.toLocaleDateString([], { weekday: "short" }) + " " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      } else if (x.st === "sending") {
        // R5-9 (27 Dec 2026): the form-video wording only while its videos are still going up; queued offline without any,
        // it says what the report's own box says.
        el.hidden = false; el.textContent = opts.free ? "Your workout is waiting to be saved to your log — it goes when you're back online."  // v65 review 2 L3
          : x.vids ? "Sending your report to " + CO.title + "… it goes once its form videos are up."
          : "Your report to " + CO.title + " is waiting to send — it goes when you're back online.";
      }
      else el.hidden = true;
    }
    // A workout report done since this Monday that covers at least half of this day's exercises (any device). Done, not
    // sent (27 Dec 2026, doneAt): Sunday's workout sent on Monday is last week's, so this week's Sunday doesn't show ✓ DONE.
    function reportedThisWeek(lines) { return reportedIn(lines, monday(0).toISOString(), ""); }
    function reportedIn(lines, since, until) {
      if (!opts.history) return false;
      var lay1 = typeof layout === "function" ? layout(lines || []) : null;  // F3: only the exercises, not Tom's notes
      var want = (lay1 ? lay1.lines.filter(function (l, j) { return !lay1.kind[j]; }) : lines || []).filter(function (l) { return exKey(lay1 ? noLinks(l) : l).length >= 3; });
      if (!want.length) return false;
      var at = "";  // the latest such report's time (25 Dec 2026: for the "Report sent" line); "" when none
      (opts.history() || []).forEach(function (m) {
        if (!m || m.from !== "client" || !/^📋 WORKOUT REPORT/.test(m.text || "")) return;
        var did = doneAt(m); if (did < since || (until && did >= until)) return;
        var items = reportItems(m.text).filter(function (x) { return x.did && x.did !== "not done"; });
        var hit = want.filter(function (l) { return items.some(function (x) { return looseEx(x.name, l); }); }).length;
        if (hit >= Math.max(1, Math.ceil(want.length / 2)) && m.at > at) at = m.at;
      });
      return at;
    }
    // A day's state this week (Luke, 24 Dec 2026: "an indicator by the day when the workout is complete"): "done" once its
    // workout report was sent (or is waiting in the offline outbox), "going" once a set or exercise is ticked, else "".
    function dayState(k) {
      if (!k) return "";
      var fb; try { fb = JSON.parse(localStorage.getItem(k + "fb") || "{}") || {}; } catch (e) { fb = {}; }
      if (fb.sent_at || fb.queued || fb.saved_at) return "done";  // saved_at: a custom workout kept on the phone (25 Dec 2026)
      var ex = fb.ex || {}, going = Object.keys(ex).some(function (j) { return (ex[j].sets || []).some(function (r) { return r && r.done; }); });
      for (var j = 0; !going && j < 40; j++) { try { if (localStorage.getItem(k + j) === "1") going = true; } catch (e) { break; } }
      return going ? "going" : "";
    }
    // A fresh log each week (23 Dec 2026, from the app review): a plan Tom leaves in place for more than a week keeps its
    // sent_at (and from 27 Dec 2026 so does a Fix; before that a Fix gave it a new one), so ticks and sets were keyed to
    // the plan alone and last week's carried over. Now they're keyed to the plan and this week's
    // Monday. Hand-over: the first time this runs, a log kept the old way moves into the current week (so nothing typed
    // this week is lost); from next Monday each week opens fresh. "Last time" still shows earlier weeks from the reports.
    function monday(back) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * (back || 0)); return d; }
    function ymdOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function weekLogKey(sentAt) {
      var mon = ymdOf(monday(0));
      var old = "hmf-tp:" + sentAt + ":", key = old + "w" + mon + ":", flag = "hmf-tp-moved:" + sentAt;
      try {
        if (!localStorage.getItem(flag) && !(typeof window !== "undefined" && window.HMFPrivate && window.HMFPrivate.blocked && window.HMFPrivate.blocked(flag))) {  // XI-FREE (review 9): not on a deleted link
          var moves = [];
          for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(old) === 0 && k.slice(old.length, old.length + 1) !== "w") moves.push(k); }
          moves.forEach(function (k) { var nk = key + k.slice(old.length); if (localStorage.getItem(nk) == null) localStorage.setItem(nk, localStorage.getItem(k)); localStorage.removeItem(k); });
          localStorage.setItem(flag, mon);
        }
      } catch (e) {}
      return key;
    }
    // Last week's unsent workout (27 Dec 2026, F47): at midnight into Monday the log key moves to the new week, so a
    // Sunday workout waiting for the next-day report (the nudge Tom likes) vanished. A day whose log from last week has
    // sets or ticks, no report sent, queued or saved (on this phone, or from any device since the log began), and was
    // last changed under 2 days ago, keeps using last week's log until it's sent or 2 days old, while this week's log
    // for that day is still empty. cur/prev: the day's log keys this week and last week; lines: its exercises.
    // → the key to use, and carried = true when it's last week's.
    function carryLog(cur, prev, lines) {
      if (!cur || !prev || !opts.send || opts.custom) return { key: cur, carried: false };
      if (dayState(cur) || dayState(prev) !== "going") return { key: cur, carried: false };
      var t = 0; try { t = +localStorage.getItem(prev + "t") || 0; } catch (e) {}
      if (!t || Date.now() - t > 2 * 86400000) return { key: cur, carried: false };
      // Sent from another device: a report done since the day this log began (a one-day plan can be done twice a week).
      var fb = {}; try { fb = JSON.parse(localStorage.getItem(prev + "fb") || "{}") || {}; } catch (e) {}
      var from = new Date(+fb.t0 || t); from.setHours(0, 0, 0, 0);
      if (reportedIn(lines, from.toISOString(), monday(0).toISOString())) return { key: cur, carried: false };
      return { key: prev, carried: true };
    }
    function prevWeekKey(sentAt) { return "hmf-tp:" + sentAt + ":w" + ymdOf(monday(1)) + ":"; }
    function carriedNote(dow) {
      var day = dow >= 0 ? DAYS[dow].replace(/^./, function (c) { return c.toUpperCase(); }) : "";
      return h("p", { class: "tp-sent", text: (day ? "Last " + day + "'s" : "Last week's") + (opts.free ? " workout isn't saved yet. Save it to your log below; it's kept here for 2 days." : " workout isn't sent yet. Send your report to " + CO.title + " below; it's kept here for 2 days.") });  // v65 review 2 L3
    }
    function planLines(text) {
      // List numbering ("1. ", "2) ") comes off, a decimal doesn't ("1.5 mile easy run", F41 27 Dec 2026).
      var cut = function (l) { return l.replace(/^\s*(?:[•\-*·–]|\d+(?:\.(?!\d)|\)))\s*/, "").trim(); };
      // 27 Dec 2026 (F14): the lines that follow a blank line are noted, so a round block stops there. R1-1: on this list
      // itself (out.brk[i] = 1, by place), not page-wide by text, so a blank line in one plan or day can't cut another's
      // block short. brkCat, planDays and restCheck carry the marks into the lists they make; layout() reads them.
      var out = [], brk = {}, gap = false;
      String(text).split("\n").forEach(function (l) { var c = cut(l); if (!c) { gap = true; return; } if (gap) brk[out.length] = 1; gap = false; out.push(c); });
      // The marks ride on the list unseen (not enumerable): it compares, copies and prints as a plain list of lines.
      if (typeof ON_BLOCKS !== "undefined" && ON_BLOCKS) Object.defineProperty(out, "brk", { value: brk, writable: true, configurable: true });
      return out;
    }
    // head + lines from place `from` on, with lines' blank-line marks moved along (R1-1): "Monday: Push" + the rest.
    function brkCat(head, lines, from) {
      var out = head.concat(lines.slice(from));
      if (lines.brk) { var b = {}; Object.defineProperty(out, "brk", { value: b, writable: true, configurable: true }); Object.keys(lines.brk).forEach(function (k) { if (+k >= from) b[+k - from + head.length] = 1; }); }
      return out;
    }
    var DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    function near(a, b) {  // how many letters apart (typos)
      var d = [], i, j;
      for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
      return d[a.length][b.length];
    }
    // "Tuesday: Easy run" → {name "Tuesday", sub "Easy run"}; a longer or numbered rest becomes its first exercise.
    // 27 Dec 2026 (D4): "Day 1: Push", "Day 2 - Pull", "Day 3", "Workout A", "Session 2 (Friday)", "Day 1 upper body" are
    // day headings too, not exercises. → {name "Day 1", dow -1, sub "Push", lines: [], num 1} (num: Tom's order, A = 1).
    // A weekday named with it gives the day its weekday ("Day 1 - Monday", "Day 1 (Mon): Push", "Monday - Day 1: Push"
    // → name "Monday", dow 1, sub "Day 1 · Push", num 1). A plain "Day N" has no weekday (dow -1): whoever counts the
    // week maps num onto it. Nothing else changes: a line with Tom's numbers after "Day 1:" is its first exercise.
    function dayLine(l) {
      var NUM_DAY = /^(day|workout|session)\s*#?\s*(\d{1,2}|[a-f])(?![\w'])\s*(?:\(\s*([a-z]+)\.?\s*\))?\s*(?:([:\-\u2013\u2014.)])\s*(.*?)|\s+(.*?))?\s*$/i;
      function numDay(l) {
        var m = NUM_DAY.exec(String(l || "").trim());
        if (!m) return null;
        var num = /\d/.test(m[2]) ? parseInt(m[2], 10) : m[2].toLowerCase().charCodeAt(0) - 96, rest = (m[5] != null ? m[5] : m[6] || "").trim();
        if (!(num >= 1 && num <= 14) || (/^[a-f]$/i.test(m[2]) && !/^(?:workout|session)$/i.test(m[1]))) return null;  // "Day A": not a day
        // No colon or dash ("Day 1 upper body"): only a short label, never a sentence ("Day 2 of the plan, rest 3 minutes").
        if (m[6] != null && (/[\d,;!?]/.test(rest) || rest.split(/\s+/).length > 4)) return null;
        if (/[-\u2013]/.test(m[4] || "") && /^\d/.test(rest)) return null;  // "Day 1-3 …": a range, not a heading
        var dw = function (w) { w = String(w || "").toLowerCase(); return /^(sun|mon|tues?|wed|thur?s?|fri|sat)$/.test(w) || DAYS.indexOf(w) >= 0 ? DOW.indexOf(w.slice(0, 3)) : -1; };
        var dow = dw(m[3]), wd = /^([a-z]+)\b\s*(?:[:\-\u2013\u2014,.]\s*)?(.*)$/i.exec(rest);
        if (dow < 0 && wd && dw(wd[1]) >= 0) { dow = dw(wd[1]); rest = wd[2].trim(); }
        var label = m[1].replace(/^./, function (c) { return c.toUpperCase(); }).replace(/^(.)(.*)$/, function (_, a, b) { return a + b.toLowerCase(); }) + " " + m[2].toUpperCase();
        var d = { name: label, dow: dow, sub: "", lines: [], num: num };
        if (rest) { if (rest.length <= 40 && !/\d/.test(rest)) d.sub = rest.replace(/^./, function (c) { return c.toUpperCase(); }); else d.lines.push(rest); }
        if (dow >= 0) { d.sub = label + (d.sub ? " · " + d.sub : ""); d.name = DAYS[dow].replace(/^./, function (c) { return c.toUpperCase(); }); }
        return d;
      }
      var nd = numDay(l); if (nd) return nd;  // D4
      // R6-11 (27 Dec 2026): a weekday, a space and a session with Tom's numbers, no colon ("Saturday easy 30 minute run,
      // conversational pace.", "Saturday long run 10k", "Saturday 30 minute run") is that day, the session its line; it was
      // read as one more exercise of the day before. Not a sentence about the day ("Saturday is…", "Saturday morning…").
      // remind.py's _DAY_SESSION word for word, so the reminder sees the day too.
      var DAY_SESSION = /^(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+(?!(?:is|was|will|we|you|i|and|or|if|then|at|to|for|of|on|in|the|this|that|it|has|had|be|morning|afternoon|evening|night)\b)(?=[^:]*\d+\s*-?\s*(?:min(?:ute)?s?|hours?|hrs?|k|km|kms|mi|miles?|m|[x×]\s*\d|sets?|reps?|rounds?)\b)([^:]+)$/i;
      var ses = DAY_SESSION.exec(String(l || "").trim());
      if (ses && /^[a-z\d]/.test(ses[2])) { var sdw = DAYS.indexOf(ses[1].toLowerCase()); return { name: DAYS[sdw].replace(/^./, function (c) { return c.toUpperCase(); }), dow: sdw, sub: "", lines: [ses[2].trim()] }; }
      var m = /^([a-z]+)'?s?\.?\s*(?:[:\-\u2013\u2014]\s*(.*))?$/i.exec(l);
      if (!m || !(m[2] != null || l.length <= 12)) return null;
      var w = m[1].toLowerCase(), dow = -1;
      if (/^(sun|mon|tues?|wed|thur?s?|fri|sat)$/.test(w)) dow = DOW.indexOf(w.slice(0, 3));
      else if (w.length >= 5) {  // "Wednsday", "Tusday": the closest day name, at most 2 letters off; ties go to the longer shared start
        var best = 3, pre = function (d) { var k = 0; while (k < w.length && w[k] === d[k]) k++; return k; };
        DAYS.forEach(function (d, k) { var n = w[0] === d[0] ? near(w, d) : 9; if (n < best || (n === best && dow >= 0 && pre(d) > pre(DAYS[dow]))) { best = n; dow = k; } });
      }
      if (dow < 0) return null;
      var d = { name: w.length >= 5 ? DAYS[dow].replace(/^./, function (c) { return c.toUpperCase(); }) : m[1].replace(/^./, function (c) { return c.toUpperCase(); }), dow: dow, sub: "", lines: [] };
      var rest = (m[2] || "").trim(); nd = rest ? numDay(rest) : null;
      if (nd && nd.dow < 0 && !nd.lines.length) { d.sub = nd.name + (nd.sub ? " · " + nd.sub : ""); d.num = nd.num; return d; }  // "Monday - Day 1: Push" (D4)
      if (rest) { if (rest.length <= 40 && !/\d/.test(rest)) d.sub = rest.replace(/^./, function (c) { return c.toUpperCase(); }); else d.lines.push(rest); }
      return d;
    }
    function planDays(text) {
      var out = [], cur = null, all = planLines(text), brk = all.brk;
      all.forEach(function (l, li) {
        var d = dayLine(l) || (typeof looseDay === "function" ? looseDay(l) : null);  // + "Monday upper intensive" (F3, 27 Dec 2026)
        if (d) { out.push(cur = d); if (brk) Object.defineProperty(cur.lines, "brk", { value: {}, writable: true, configurable: true }); return; }
        if (!cur) { cur = { name: "Before the week", dow: -1, sub: "", lines: [] }; if (brk) Object.defineProperty(cur.lines, "brk", { value: {}, writable: true, configurable: true }); Object.defineProperty(cur.lines, "intro", { value: true, configurable: true }); out.push(cur); }  // R6-10: the intro's lines (unseen mark)
        if (brk && brk[li]) cur.lines.brk[cur.lines.length] = 1;  // R1-1: the day keeps its own blank-line marks
        cur.lines.push(l);
      });
      // R5-2, R5-17: a named day with only one or two rest lines (restOnly, the reminder's rule); the mark rides unseen.
      out.forEach(function (d) { if ((d.dow >= 0 || d.num > 0) && !d.sub && typeof restOnly === "function" && restOnly(d.lines)) Object.defineProperty(d.lines, "restDay", { value: true, configurable: true }); });
      // R8-48 (27 Dec 2026): a day whose heading says rest ("Wednesday: Rest") marks its lines too (restHead, unseen): a rest
      // line under it ("Rest day, walk 10k steps") is a note there, not a "Rest day" card with Send (remind.py is_rest reads
      // it so).
      out.forEach(function (d) { if ((d.dow >= 0 || d.num > 0) && d.sub && typeof REST_HEAD !== "undefined" && REST_HEAD.test(d.sub)) Object.defineProperty(d.lines, "restHead", { value: true, configurable: true }); });
      return out.filter(function (d) { return d.dow >= 0 || d.num > 0; }).length >= 2 ? out : [];  // D4: "Day 1", "Day 2" count
    }
    // "Next go into decline push ups, elevate…" → bold "Decline push ups", then the rest; numbers in gold.
    // 27 Dec 2026 (F15): "Now do 3 rounds of …", "Begin with …", "Burn out with …", "Exercise 3 is a 45 second hollow hold".
    // R10-39 (27 Dec 2026): + "From here", and "You'll / We'll" with the verb that brings the exercise in ("Now we'll get into
    // full pull ups", "You'll go into walking lunges", "Next you'll follow along the mobility program").
    var LEAD = /^(?:(?:next|then|now|from there|from here|after that|lastly|finally|to finish|and)\s*,?\s*)+(?:(?:go (?:right )?into|move (?:on )?to|hit|do|practice)\s+)?(?:(?:you|we)(?:['’]ll|\s+will)\s+(?:do|hit|begin|go\s+(?:right\s+)?into|get\s+into|move\s+(?:on\s+)?to|follow\s+along(?:\s+(?:with|to))?)\s+)?|^(?:you|we)(?:['’]ll|\s+will)\s+(?:do|hit|begin|go\s+(?:right\s+)?into|get\s+into|move\s+(?:on\s+)?to|follow\s+along(?:\s+(?:with|to))?)\s+|^(?:begin|start|burn[\s-]*out|finish(?:\s+(?:off|up))?|end)\s+with\s+|^exercise\s+\d+\s*(?:is\s+(?:an?\s+(?=\d))?|[:\-–]\s*)/i;
    var NUM = /(\d+\s*(?:sets?\s*)?[x×]\s*(?:AMRAP|max(?:\s+reps?)?|(?:to\s+)?failure)\b|\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?|\d+(?:\s*[-–]\s*\d+)?\s+(?:sets?|rounds?)(?:\s+of\s+(?:an?\s+)?\d+(?:\s*[-–]\s*\d+)?(?:\s+(?:seconds?|secs?|minutes?|mins?|reps?))?)?|\d+(?:\s*[-–]\s*\d+)?\s*(?:seconds?|secs?|minutes?|mins?|reps?)\b)/gi;
    function withNumbers(text) {
      var parts = [], last = 0, m; NUM.lastIndex = 0;
      while ((m = NUM.exec(text))) {
        if (m.index > last) parts.push(text.slice(last, m.index));
        parts.push(h("span", { class: "num", text: m[0].replace(/(\d)\s*x\s*(\d|(?=AMRAP|max|to\b|failure))/i, "$1×$2") }));  // D7: "3×AMRAP" in gold too
        last = m.index + m[0].length;
      }
      if (last < text.length) parts.push(text.slice(last));
      return parts;
    }
    // R11-26 (28 Dec 2026): a name cut for a toast at a word, with "…" (it was cut mid-word at 40 letters).
    function shortName(n, max) {
      n = String(n || "").trim(); if (n.length <= max) return n;
      return n.slice(0, max + 1).replace(/\s+\S*$/, "").replace(/(?:[\s.,;:!-]+|\s+(?:a|an|the|of|on|in|to|with|and|or|at|your|for|from))+$/i, "") + "…";
    }
    // A plan line split for its card: the line without "Next go into…", its bold first part, and the rest.
    function lineParts(l) {
      var line0 = untag(l), line = line0.replace(LEAD, "");
      // R11-29 (28 Dec 2026): a bare "A" / "The" left after a lead-in ("Finish with a 12 minute circuit …" → "12 minute circuit …").
      if (line !== line0) line = line.replace(/^(?:the|an?)\s+(?=\S)/i, "");
      line = line.charAt(0).toUpperCase() + line.slice(1);
      // R11-31 (28 Dec 2026): an AMRAP, EMOM, circuit or rounds heading with its movements after a colon ("AMRAP 12 min: 5 pull
      // ups, 10 push ups, 15 air squats"): the head is the bold title and every movement is under it (the title was "AMRAP
      // 12 min: 5 pull ups", cut at the first comma). head: exName names it by the whole first sentence.
      var hd = /^([^:]*?\b(?:AMRAP|EMOM|circuit|\d+\s+rounds?)\b[^:]*):\s*(\S.*)$/i.exec(line) || /^((?:repeat|do\s+(?:this|it|that|these))\s+\d+\s*(?:times|x)):\s*(\S.*)$/i.exec(line);  // R12-17
      if (hd && hd[1].length <= 50 && hd[2].split(/\.\s/)[0].split(/\s*(?:,|;|\+|\band\b)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); }).length >= 2)
        return { line: line, first: hd[1].trim(), rest: hd[2].charAt(0).toUpperCase() + hd[2].slice(1), head: true };
      // R10-39 (27 Dec 2026): never at a comma inside a list of numbers (Tom's real h2 "the mobility program parts 1, 2, and 3
      // if you have time" was named "… parts 1").
      var cut = -1, cr = /[,.]\s/g, cm;
      while ((cm = cr.exec(line))) { if (line.charAt(cm.index) === "," && /(?:^|[^\dx×.\-–])\d+$/.test(line.slice(0, cm.index)) && /^\s+(?:\d+\s*,|(?:and|or)\s+\d+\b)/.test(line.slice(cm.index + 1))) continue; cut = cm.index; break; }
      // R11-8 (28 Dec 2026): a first clause past 70 letters still ends at the first sentence's end (". "), so a coaching
      // sentence after it isn't part of the name ("… with your foot on a box or step. Really sink into each rep …").
      if (cut > 70) { var stop = line.search(/\.\s/); cut = stop > 0 ? stop : -1; }
      var first = cut > 0 ? line.slice(0, cut) : line, rest = cut > 0 ? line.slice(cut + 1).trim() : "";
      first = first.replace(/([^.])\.\s*$/, "$1");  // R11-29 (28 Dec 2026): no trailing full stop on the title
      return { line: line, first: first, rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
    }
    // R12-10 (28 Dec 2026): the name a report, a card title and Draft next week give a plain exercise line, without Tom's
    // prescription: a lead-in left after "Then" ("Then finish with bicep curls" → "Bicep curls"), a leading "on the" ("On the
    // bike"), a leading count or weight ("10 dumbbell rows", "75lb Sandbag over shoulder"), "single side N reps of", a later
    // movement's count, and a tail of sets, reps, times and weights ("Back squat 4x6-8 at 135 lb", "Neutral grip pull ups 4 sets
    // of 8 reps", "Dumbbell pullover 3 sets of 15 with a 20kg dumbbell"). A tail is cut only when nothing but numbers and those
    // words is in it ("Incline dumbbell at 30 degrees", "… practice 4 sets of 15 second tuck L sits" stay). Its canon (stripRx)
    // is the same as the longer name's, so history and Progress still match.
    var TIDY_TAIL = /^(?:for|of|with|using|a|an|the|reps?|sets?|rounds?|secs?|seconds?|mins?|minutes?|x|each|per|side|sides|leg|legs|arm|arms|hand|hands|in|on|at|kgs?|kilos?|lb[sa]?|pounds?|kbs?|kettlebells?|dumbbells?|dbs?|barbells?|plates?|bag|sandbag|bells?|slow|easy|pace|amrap|max|till|til|until|to|complete|failure|fail|and|then|more|total|weight|as|your|each|bodyweight|m|km|kms|mi|miles?|yds?|yards?|metres?|meters?|cals?|calories|steps?)$/i;  // R13-10: + a distance ("Farmer carry 3 x 40 m")
    function tidyName(nm) {
      var s = String(nm || ""), prev, n = 0;
      if (/^\s*(?:AMRAP|EMOM|circuit|tabata|finisher)\b[^:]*$/i.test(s)) return s;  // a block's heading keeps its time ("AMRAP 12 min")
      // A circuit, EMOM, AMRAP, rounds or "Repeat N times" heading: its movements without their counts (canon keys it by them).
      if (/^[^:]*\b(?:AMRAP|EMOM|circuit|\d+\s+rounds?|(?:repeat|do\s+(?:this|it|that|these))\s+\d+\s*(?:times|x))\b[^:]*:\s*\S/i.test(s))
        return noCounts(s).replace(/\s+(?:with|using)\s+(?:an?\s+|the\s+)?\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b(?:\s+(?:kettlebells?|kbs?|dumbbells?|dbs?|barbells?|bells?|bags?|sandbags?|plates?|vests?|balls?))?/gi, "");  // "with a 24 kg kettlebell"
      var okTail = function (t) { return t.replace(/\d+(?:\.\d+)?\s*[x×]/gi, " ").replace(/[x×](?=\s*\d)/gi, " ").replace(/\d+(?:\.\d+)?/g, " ").replace(/[.,;:()\-–…'’]/g, " ").split(/\s+/).filter(Boolean).every(function (w) { return TIDY_TAIL.test(w); }); };
      var TAIL = /\s*(?:[-–:,]\s*)?(?:\b\d+(?:\.\d+)?\s*[x×]|\b[x×]\s*\d|\b\d+(?:\s*[-–]\s*\d+)?\s*-?\s*(?:sets?|reps?|rounds?|secs?|seconds?|mins?|minutes?)\b|\b(?:for|with|using|at)\s+(?:an?\s+|the\s+)?\d|@\s*\d)/gi;
      do {
        prev = s;
        // R13-17 (28 Dec 2026): a trailing parenthetical isn't the name ("Plate pinch with 35lb plates (drop to 25lb if you hit
        // failure)" → "Plate pinch").
        // Only a note in brackets (a number, "drop", "if", "rest", "or"), never a variation ("Side plank (left side)").
        if (/\((?=[^()]*(?:\d|\b(?:drop|if|rest|or|optional)\b))[^()]*\)\s*$/i.test(s) && /[a-z]{3}/i.test(s.replace(/\s*\([^()]*\)\s*$/, ""))) s = s.replace(/\s*\([^()]*\)\s*$/, "");
        s = s.replace(/^(?:(?:then|next|now|lastly|finally|and)\s*,?\s+)?(?:finish(?:\s+(?:off|up))?|end|begin|start|burn[\s-]*out)\s+with\s+(?=\S)/i, "")
          .replace(/^(?:go(?:\s+right)?\s+into|move\s+(?:on\s+)?to)\s+(?=\S)/i, "").replace(PRESCRIPTION, "").replace(/^(?:the|an?)\s+(?=[a-z]{3})/i, "").replace(/^on\s+the\s+(?=[a-z]{3})/i, "")
          .replace(/^(?:single|one)[\s-]+(?:side|arm|leg)(?:d|ed)?\s+(?=\d+(?:\s*[-–]\s*\d+)?\s+reps?\s+of\b)/i, "")
          .replace(/^\d+(?:\s*[-–]\s*\d+)?\s+(?:reps?\s+of\s+)?(?!(?:sets?|rounds?|reps?|times|x|seconds?|secs?|minutes?|mins?|hours?|m|km|kms|k|mi|miles?|yds?|yards?|metres?|meters?|cals?|calories|more|of)\b)(?=[a-z]{3}|[a-z]{2}\s+[a-z]{3})/i, "")
          .replace(/^\d+(?:\.\d+)?\s*(?:kgs?|lbs?|pounds?)\s+(?=[a-z]{3})/i, "");
        TAIL.lastIndex = 0; var m;
        while ((m = TAIL.exec(s))) { if (m.index > 0 && /[a-z]{3}/i.test(s.slice(0, m.index)) && (s.slice(0, m.index).match(/\(/g) || []).length <= (s.slice(0, m.index).match(/\)/g) || []).length && okTail(s.slice(m.index))) { s = s.slice(0, m.index).replace(/[\s,;:\-–]+$/, ""); break; } if (!m[0].length) TAIL.lastIndex++; }
      } while (s !== prev && ++n < 4);
      s = noCounts(s, true);
      // R13-17: a long name stops before how it is done ("Balancing on one foot while hooking your 8kg kettlebell with your
      // toes …" → "Balancing on one foot"); Tom's whole line is under the title.
      // ("with your" only after a long name: "Push ups with your feet elevated" is its own exercise.)
      var mcut = s.replace(/\s+(?:while|whilst|holding|keeping|making\s+sure)\b.*$/i, "");
      if (mcut === s) { var wy = s.search(/\s+with\s+your\b/i); if (wy > 0 && s.slice(0, wy).split(/\s+/).length >= 5) mcut = s.slice(0, wy); }
      if (mcut !== s && s.split(/\s+/).length > 4 && /[a-z]{3}/i.test(mcut)) s = mcut.replace(/(?:\s+(?:and|or|then))+\s*$/i, "");
      // A lap is what it is done with: "Lap with the 50lb bag and 20kg bell" stays (canon names it "Lap with the bag and bell").
      if (!/[a-z]{3}/i.test(s) || /^(?:laps?|loops?|trips?|lengths?)$/i.test(s.trim())) return String(nm || "");
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    // A later movement's count off ("AMRAP 12 min: 10 kettlebell swings, 10 goblet squats" → "AMRAP 12 min: kettlebell swings,
    // goblet squats"; "Burpees and 20 mountain climbers"), as stripRx reads it; a time ("30 sec jumping jacks") stays.
    // noComma (a plain name): only "and N" with no number before it ("Burpees and 20 mountain climbers"); "15 minutes of 4 pull
    // ups and 8 spiderman push ups" stays whole rather than half without its counts (and an older report's name was cut at
    // ", N …", so a comma's count is left).
    function noCounts(s, noComma) {
      // ("3 sets of 5 superman band pull ups": the 5 after "sets of" is the reps, kept.)
      return String(s || "").replace(/(\s+and\s+|,\s*(?:and\s+)?|\bof\s+|:\s*)\d+(?:\s*[-–]\s*\d+)?\s+(?!(?:sets?|rounds?|reps?|times|x|seconds?|secs?|minutes?|mins?|m|km|mi|kgs?|lbs?)\b)(?=[a-z]{3})/gi,
        function (all, pre, off, str) { return (noComma && (!/^\s+and\s+$/i.test(pre) || /\d/.test(str.slice(0, off)))) || (/^of/i.test(pre) && /\b(?:sets?|rounds?|times)\s*$/i.test(str.slice(0, off))) ? all : pre; });
    }
    // The exercise's short name, as its card and its report call it (also resume.js's "Workout in progress" bar).
    function exName(l) {
      l = untag(l);  // R10: never the draft's suggestion
      var c = lineParts(l), first = c.first, rest = c.rest;
      // R9-29 (27 Dec 2026): an AMRAP circuit on one line keeps every movement in its name ("AMRAP 12 min: 10 kettlebell
      // swings, 10 goblet squats, 10 push ups"), not just the first.
      if (rest && typeof amrapRounds === "function" && typeof planOf === "function" && amrapRounds(c.line)) return c.line.replace(/[.\s]+$/, "");
      // R11-22, R11-31 (28 Dec 2026): a one-line circuit, EMOM or rounds heading with its movements too (lineParts' head), up
      // to the end of its first sentence ("Circuit, 3 rounds: 30 sec jumping jacks, 20 walking lunges, 10 burpees").
      if (c.head) return c.line.split(/\.\s/)[0].replace(/[.\s]+$/, "");
      // R10-39 (27 Dec 2026): an EMOM circuit on one line keeps every movement too (Tom's real h12 "Burn out with 10 minutes
      // of 4 pull ups, 8 spiderman push ups, and 10 reverse lunges on the minute every minute").
      if (rest && typeof ivOf === "function" && typeof EMOM_RE !== "undefined" && EMOM_RE.test(c.line) && ivOf(c.line) && /,/.test(first + ",") && /\d+\s+[a-z]/i.test(rest)) { var em = c.line.split(/\.\s/)[0].replace(/^(?:an?)\s+(?=\d)/i, "").replace(/[.\s]+$/, ""); return em.charAt(0).toUpperCase() + em.slice(1); }
      // R11-8 (28 Dec 2026): "10 x 30 on 30 off bike" → "Bike intervals" (it was "On 30 off bike").
      var ivn = /^\d+\s*[x×]\s*\d+\s*(?:s|secs?|seconds?)?\s+on\s*,?\s*\d+\s*(?:s|secs?|seconds?)?\s+off\s+([a-z].*?)[.\s]*$/i.exec(c.line);
      if (ivn) return ivn[1].charAt(0).toUpperCase() + ivn[1].slice(1) + " intervals";
      var nm = first.replace(/^(?:the|an?)\s+(?=\S)/i, "").replace(PRESCRIPTION, "").replace(/[.\s]+$/, "") || first;  // "2 sets of chair dips…" → "Chair dips…"
      // R14-21 (28 Dec 2026): a lift line that declares its warm-up sets with no comma ("Bench press 2 warm-up sets then 3x8 at
      // 135 lb") is named up to the count, so it isn't read as a warm-up line by its name (noFlags): flagged and drafted.
      // R15-18 (28 Dec 2026): never a broken name from that cut: an unclosed "(" and a trailing joining word go ("Romanian
      // deadlift 3x10 (do 1 warm up set first)" → "Romanian deadlift 3x10", "Front squat 5x3 after 2 warm-up sets" → "Front
      // squat 5x3"); a lone verb left ("Do 3 warm up sets, then deadlift 3x5" → "Do") names the lift after "then".
      var wcut = nm.replace(/[\s,;:–-]+(?:with\s+|do\s+)?(?:\d|one|two|three|four|five)(?:\s*(?:[-–]|to|or)\s*(?:\d|one|two|three|four|five))?\s+warm[\s-]?up\s+sets?\b.*$/i, "");
      if (wcut !== nm) {
        wcut = wcut.replace(/\s*\([^)]*$/, "").replace(/(?:[\s,;:–-]+(?:after|before|then|and|with|do|plus|followed\s+by))+\s*$/i, "").replace(/[\s,;:–-]+$/, "");
        if (!/[a-z]{3}/i.test(wcut) || /^(?:do|then|start|begin|perform|complete|first|after)$/i.test(wcut.trim())) {
          var thn = /\bthen\s+(?:do\s+|go\s+(?:to|into)\s+)?(?:the\s+|an?\s+)?([a-z].*)$/i.exec(c.line);
          wcut = thn ? thn[1].replace(/[.\s]+$/, "") : "";
        }
        nm = wcut || nm;
      }
      // R11-8: a trailing clause that isn't the exercise ("3 sets of 6 pull ups and before you drop, …" → "Pull ups"; "a deadhang
      // and for 3 rounds of 30 seconds practice …" → "Deadhang").
      nm = nm.replace(/\s+and\s+(?:before|for\s+\d+\s+(?:rounds?|sets?))\b.*$/i, "") || nm;
      // R11-8: "Finish with A, 25 B, and 15 C" keeps every movement, each by its name ("Rolling the wrist roller, banded flies,
      // and shrugs"; the flies and shrugs were lost).
      var lst = rest && /^\s*(?:(?:then|next|now|lastly|finally|and)\s*,?\s+)?(?:finish(?:\s+(?:off|up))?|end|begin|start|burn[\s-]*out)\s+with\b/i.test(l) ? rest.replace(/[.\s]+$/, "").split(/\s*,\s*(?:and\s+)?|\s+and\s+(?=\d)/) : [];
      // R12-16 (28 Dec 2026): only an entry whose word after the number is a movement is one; a prescription after the comma
      // ("3 sets of 12", "3 rounds of 40m", "5 minutes easy", "1 back-off set of 12", "2 sets to failure") isn't (it gave
      // "Hanging knee raises, and ", "Farmer carries, and m"). An empty entry is dropped, one movement left keeps the name as
      // it was, and two join with " and ".
      if (lst.length && lst.every(function (x) { return /^\d+(?:\s*[-–]\s*\d+)?\s+[a-z]{3}/i.test(x); })) {
        lst = lst.filter(function (x) { return /^\d+(?:\s*[-–]\s*\d+)?\s+(?!(?:sets?|rounds?|reps?|x|times?|minutes?|mins?|seconds?|secs?|hours?|m|km|kms|mi|miles?|yds?|yards?|metres?|meters?|cals?|calories|back[\s-]?offs?|drops?|extra|more|amrap|max|warm[\s-]?ups?)\b)[a-z]{3}/i.test(x); });
      } else lst = [];
      // R13-17 (28 Dec 2026): "3 rounds of 10 diamond push ups, 10 knuckle push ups, and 10 fingertip push ups" names every
      // movement of the rounds (Tom's real h8, h10, h11 were titled "Diamond push ups").
      if (rest && !lst.length && /^\d+\s+rounds?\s+of\s+\d/i.test(first.replace(/^(?:the|an?)\s+/i, "").replace(/^(?:(?:then|next|now)\s*,?\s+)?(?:(?:hit|do|perform)\s+)?/i, ""))) {
        var rl = rest.split(/\.\s/)[0].replace(/[.\s]+$/, "").split(/\s*,\s*(?:and\s+)?|\s+and\s+(?=\d)/);
        if (rl.length && rl.every(function (x) { return /^\d+(?:\s*[-–]\s*\d+)?\s+(?!(?:sets?|rounds?|reps?|x|times?|minutes?|mins?|seconds?|secs?)\b)[a-z]{3}/i.test(x); })) {
          var rm = [nm].concat(rl.map(function (x) { return x.replace(/^\d+(?:\s*[-–]\s*\d+)?\s+/, "").trim(); }));
          nm = rm.length === 2 ? rm[0] + " and " + rm[1] : rm.slice(0, -1).join(", ") + ", and " + rm[rm.length - 1];
        }
      }
      if (lst.length) {
        var mvs = [nm].concat(lst).map(function (x) { return x.replace(/^(?:(?:finish(?:\s+(?:off|up))?|end|begin|start|burn[\s-]*out)\s+with\s+)?(?:an?\s+)?/i, "").replace(PRESCRIPTION, "").replace(/^\d+(?:\s*[-–]\s*\d+)?\s+/, "").replace(/\s+(?:with|using|holding|at|@)\s+.*$/i, "").replace(/\s+(?:up\s+and\s+down|each\s+(?:direction|side|way)|in\s+each\s+hand)\b.*$/i, "").trim(); });
        mvs = mvs.filter(function (x) { return /[a-z]{3}/i.test(x); });
        if (mvs.length >= 2) nm = mvs.length === 2 ? mvs[0] + " and " + mvs[1] : mvs.slice(0, -1).join(", ") + ", and " + mvs[mvs.length - 1];
      }
      // R10-39: "The first exercise will be reverse nordics" → "Reverse nordics" (Tom's real h3, h4); "5 sets will failure each
      // side Pistol squats" → "Pistol squats" (a leading prescription, as "2 sets of chair dips…"); "1 run around block" →
      // "Run around block" (one run is no rep count, h19).
      // R13-10: "(Next) you’ll work up to the external rotation" → "External rotation" (Tom's real h4).
      nm = nm.replace(/^(?:the\s+)?(?:first|second|third|fourth|fifth|next|last|final)\s+(?:exercise|movement|move|lift)\s+(?:will\s+be|is)\s+(?:the\s+|an?\s+)?(?=[a-z])/i, "")
        .replace(/^(?:next\s*,?\s+)?(?:you|we)(?:['’]ll|\s+will)\s+(?:work\s+up\s+to|move\s+(?:on\s+)?to|go\s+into)\s+(?:the\s+|an?\s+)?(?=[a-z]{3})/i, "")
        .replace(/^use\s+(?:your|the|a|an)\s+[a-z][a-z\s'’-]{0,30}?\s+to\s+(?:practi[cs]e|do|perform|work\s+on)\s+(?=\S)/i, "").replace(PRESCRIPTION, "")  // R13-17: "Use your Parallettes to practice 4 sets of 15 second tuck L sits" → "Tuck L sits"
        .replace(/^\d+\s*(?:x\s*)?(?:sets?\s*|rounds?\s*)?(?:(?:till|til|until|will|to)\s+)?(?:complete\s+)?(?:failure|fail)\s*(?:(?:on\s+)?(?:each|per)\s+(?:side|leg|arm))?\s+(?=[a-z])/i, "")
        .replace(/^(?:an?|1)\s+(?=(?:run|lap|loop|trip|length|sprint)s?\b)/i, "") || nm;
      // R9-42 (27 Dec 2026): "… 5 seconds on each leg in a single leg L sit" → "Single leg L sit"; "In between each round, hit 4
      // wide pull ups, 4 …, and 4 chin ups" → the movements, not "In between each round".
      nm = nm.replace(/^(?:on\s+)?(?:each|either|both)\s+(?:sides?|legs?|arms?)\s+(?:in|of|with|for)\s+(?:an?\s+|the\s+)?(?=[a-z]{3})/i, "") || nm;
      if (rest && /^(?:in\s+)?between\s+(?:each|every|the)\s+(?:rounds?|sets?)$/i.test(nm)) {
        var mv = rest.replace(LEAD, "").replace(/^(?:hit|do|perform|add)\s+/i, "").replace(/(^|,\s*(?:and\s+)?|\s+and\s+)\d+(?:\s*[-–]\s*\d+)?\s+/g, "$1").replace(/[.\s]+$/, "");
        if (/[a-z]{3}/i.test(mv)) nm = mv;
      }
      if (/^warm[\s-]?up$|^cool[\s-]?down$|^finisher$/i.test(nm) && rest) {  // "Warm up, 2x10 scap pull ups, …" → "Warm up: scap pull ups"
        var what = rest.split(/[,.]\s/)[0].replace(PRESCRIPTION, "").trim();
        if (what) nm += ": " + what.charAt(0).toLowerCase() + what.slice(1);
      }
      // R9-3 (27 Dec 2026): a rest-word line that is a workout ("Active recovery, 3x15 band pull aparts", "Off day. 3x10 push
      // ups") is named by its exercise after the comma or stop, not "Active recovery" (left as is when that part starts with
      // a number: "Recovery, 3 rounds: 10 push ups").
      if (rest && /^(?:full\s+|complete\s+|total\s+)?(?:active\s+)?(?:rest|off|recovery|recover)(?:[\s-]+day)?$/i.test(nm)) {
        var ex2 = exName(rest);
        if (/^[a-z]/i.test(ex2) && /[a-z]{3}/i.test(ex2)) return ex2;
      }
      // R10-39: a rest with no time first (Tom's real h15 "From there take a few minutes to catch your breath, then hit 1 lap
      // with the 50lb bag …") or a set-up ("place a 45lb plate under your heels, hold a 16kg Kb …, and do 20 slantboard
      // squats", h20) names the card by what is done.
      if (rest && /^(?:then\s+)?(?:take\s+(?:a\s+)?(?:few|couple|short|quick|moment|minute|breather|breath)\b|rest\s+(?:up|a\s+(?:bit|moment|minute)|until|till)\b)/i.test(nm) && !restOf(nm)) {
        var ex4 = exName(rest);
        if (/[a-z]{3}/i.test(ex4)) return ex4;
      }
      var dm = /^(?:place|put|set|grab|hold|take|stand|lie|lay)\b/i.test(nm) ? /(?:,\s*|\s)(?:and\s+)?(?:then\s+)?do\s+(\d+(?:\s*[-–]\s*\d+)?)\s+([a-z][a-z\s'’-]*[a-z])\s*[.!]?\s*$/i.exec(c.line) : null;
      if (dm) return dm[2].charAt(0).toUpperCase() + dm[2].slice(1);
      // R10-5 (27 Dec 2026): a rest clause before the exercise ("Take 60 seconds, then 3 x 10 goblet squats") names it by
      // the exercise ("Goblet squats"); the rest is the card above's (restLead).
      var lead = typeof restLead === "function" ? restLead(l) : null;
      if (lead) { var ex3 = exName(String(l).slice(lead.at)); if (/[a-z]{3}/i.test(ex3)) return ex3; }
      return nm.charAt(0).toUpperCase() + nm.slice(1);
    }
    // R11-43 (28 Dec 2026): the name the pages before round 10 gave a line (only the plain lead words off, cut at its first ", "
    // or ". ", a leading "The" / "A" and Tom's sets off): "First movement will be the superman pull up", "Place a 45lb plate
    // under your heels", "Take a few minutes to catch your breath". Only to find the client's earlier reports of it.
    function oldName(l) {
      var line = untag(l).replace(/^(?:(?:next|then|now|from there|from here|after that|lastly|finally|to finish|and)\s*,?\s*)+/i, "");
      var cut = line.search(/[,.]\s/), first = cut > 0 && cut <= 70 ? line.slice(0, cut) : line;
      first = first.replace(/^(?:the|an?)\s+(?=\S)/i, "").replace(PRESCRIPTION, "").replace(/[.\s]+$/, "") || first;
      return first.charAt(0).toUpperCase() + first.slice(1);
    }
    // Today's workout from Coach Tom's plan, while it's under way (26 Dec 2026, resume.js; Luke-only for now): today's day
    // (or a one-day plan) whose badge says IN PROGRESS (dayStatus, plus a report sent this week as the badge counts it)
    // and that was ticked or logged today. → {key (the day's log key), i (the first exercise not ticked, its line
    // number), n, of (its place among the day's exercises), name} or null. Reads this phone's log only; changes nothing.
    function today(p) {
      if (!p || !p.text || !opts.send) return null;
      var key = weekLogKey(p.sent_at || ""), t = new Date().getDay(), days = planDays(p.text), k, lines, x;
      if (days.length < 2) {
        lines = planLines(p.text); var one = lines.length > 1 ? dayLine(lines[0]) : null, dow = -1;
        if (one) { lines = brkCat(one.lines, lines, 1); dow = one.dow; }
        else if ((one = lines.length > 1 ? looseDay(lines[0]) : null)) dow = one.dow;  // F3: its line keeps its place
        if (dow >= 0 && dow !== t) return null;
        k = key; x = dayStatus(k, lines, dow, t);
      } else {
        var di = -1; days.forEach(function (d, j) { if (di < 0 && d.dow === t) di = j; });
        if (di < 0) days.forEach(function (d, j) {  // D4: a "Day 2" with no weekday: the one ticked today
          var st = 0; try { st = +localStorage.getItem(key + j + ":t") || 0; } catch (e) {}
          if (di < 0 && d.num && d.dow < 0 && st && new Date(st).toDateString() === new Date().toDateString()) di = j;
        });
        if (di < 0) return null;
        k = key + di + ":"; lines = days[di].lines; x = dayStatus(k, lines, t, t);
        if (x.st === "going" && reportedThisWeek(lines)) return null;  // the badge says ✓ DONE
      }
      if (x.st !== "going") return null;
      fixLog(k, lines);  // R1-15 (dayStatus did already; once per log)
      var stamp = 0; try { stamp = +localStorage.getItem(k + "t") || 0; } catch (e) {}
      if (!stamp || new Date(stamp).toDateString() !== new Date().toDateString()) return null;  // not today's workout
      var lay0 = layout(lines), gl = lay0.lines, ex = [];
      gl.forEach(function (l, j) { if (!lay0.kind[j] && !(restLine(l))) ex.push(j); });  // notes aren't exercises (F3)
      // Resume (28 Dec 2026): a tick with some sets ticked but fewer than planned (a stray mark: Luke's incline read "done"
      // after 1 of 3 sets and Back to the workout skipped to the decline push ups) isn't done. A tick with no set ticked is the
      // exercise's own ✓ and stays done. Planned: the rows its card draws (exerciseLog's nSets: one for a circuit or an AMRAP
      // block's rounds).
      var fb0 = {}; try { fb0 = JSON.parse(localStorage.getItem(k + "fb") || "{}") || {}; } catch (e) {}
      function planned(j) {
        var l0 = noLinks(gl[j]), ld = restLead(l0), ln = lineParts(ld ? String(l0).slice(ld.at) : l0).line;
        var inf = lay0.info && lay0.info[j], g = inf && (inf.g.size >= 2 || inf.g.block) ? inf.g : null, pl = planOf(ln, g ? g.sets || 0 : undefined);
        return g && g.amrap ? 1 : pl.circ ? 1 : Math.max(1, +pl.rows || 0);
      }
      for (var q = 0; q < ex.length; q++) {
        var ticked = false; try { ticked = localStorage.getItem(k + ex[q]) === "1"; } catch (e) {}
        var sx = fb0.ex && fb0.ex[ex[q]] && Array.isArray(fb0.ex[ex[q]].sets) ? fb0.ex[ex[q]].sets : null;
        if (ticked && sx) {
          var dn = sx.filter(function (r) { return r && r.done; }).length;
          if (dn > 0 && dn < planned(ex[q])) ticked = false;
        }
        if (!ticked) return { key: k, i: ex[q], n: q + 1, of: ex.length, name: tidyName(exName(gl[ex[q]])) };  // R17-10: the card's name
      }
      return null;
    }
    // key: where this phone keeps the ticks (null in Tom's preview: nothing is kept). day: "Tuesday" or "".
    // lo.hideTitle: the first line is the day's label already ("Monday upper intensive"), so it isn't drawn again.
    // 27 Dec 2026: Tom's notes, headings and a round block's header keep their places but aren't exercises (layout()).
    function exerciseList(raw, key, day, lo) {
      // Release B (23 Dec 2026): today's set grids start open (fewer taps mid-workout); other days start folded.
      // A "Day 1" (D4) has no weekday, so its grids start open as a one-day plan's do.
      var openDefault = !day || /^(?:day|workout|session)\s/i.test(day) || DOW.indexOf(String(day).slice(0, 3).toLowerCase()) === new Date().getDay();
      if (key) fixLog(key, raw);  // R1-15: a log kept under the older card numbering
      var gp = layout(raw), lines = gp.lines, kind = gp.kind;
      var done = lines.map(function (_, i) { try { return !!key && !kind[i] && localStorage.getItem(key + i) === "1"; } catch (e) { return false; } });
      var fb = key && opts.send ? loadFb(key) : null;
      var count = h("p", { class: "tp-count" }), nEx = lines.filter(function (_, j) { return !kind[j]; }).length;
      var fin = null;  // the HOW DID IT GO? box (its share slot re-checks on each tick: workoutcard.js)
      // R5-11 (27 Dec 2026): done as the report counts it (reportText): ticked, or a set ticked or its reps typed, or an
      // EMOM's rounds in, so "N of M done" here is the number Tom's report card shows.
      function tally() {
        var n = lines.filter(function (_, j) { return !kind[j] && exDid(done[j], fb && fb.ex && fb.ex[j]); }).length;
        count.textContent = n ? n + " of " + nEx + " done" : ""; count.style.display = n ? "" : "none";
        if (fin && fin._share) fin._share._upd();
        if (fin && fin._gate) fin._gate(); }  // R11-16
      var names = [], plainNo = 0, lastEx = -1, prevT = null;
      // The day's last exercise (25 Dec 2026): its final set ends the workout, so no rest timer after it.
      lines.forEach(function (l, j) { if (!kind[j] && !(restLine(l))) lastEx = j; });
      // A rest line on its own: the card's above it, or the whole day's (R8-22, cardRests); a round block's own rest line is
      // that block's only (F14).
      var cr = cardRests(gp);
      var items = lines.map(function (l, i) {
        if (kind[i]) { names.push(""); return noteItem(kind[i], l, i); }
        var urls = linksOf(l); if (urls.length) l = noLinks(l);  // C2: the link is a button under the card, not part of the name
        // R11-7 (28 Dec 2026): a card that starts with a rest clause ("Take 60 seconds, then 3 x 10 goblet squats") is titled by
        // what follows it (the rest is the card above's, restLead), so the bold title is the exercise, as its name is.
        var lead0 = restLead(l), cutL = lineParts(lead0 ? String(l).slice(lead0.at) : l), line = cutL.line, first = cutL.first, rest = cutL.rest;
        var ss = gp.info[i] && (gp.info[i].g.size >= 2 || gp.info[i].g.block) ? gp.info[i] : null, tag = ss ? ss.g.id + ss.pos : "", blk = ss && ss.g.block;
        var nm = tidyName(exName(l));  // R12-10: without Tom's prescription (the report's name, the title, the toast)
        // R12-28 (28 Dec 2026): a part split off a warm-up or cool-down line ("Warm up with 3 sets of 5 superman band pull ups,
        // superset with 10 scapular push ups, and a 30 second hollow hold", Tom's real h12) is that warm-up's too: "Warm up:
        // scapular push ups", so it is judged as the first part is (no Below plan), here, in liveFlags and in Draft next week.
        var src0 = gp.src && raw && gp.src[i] != null && raw[gp.src[i]] != null ? untag(String(raw[gp.src[i]])).replace(/^\s*[A-H]\d\s*[.:)\-]?\s+/, "") : "";
        var wu0 = src0 && untag(String(l)).replace(/^\s*[A-H]\d\s*[.:)\-]?\s+/, "").trim() !== src0.trim() ? WARMUP.exec(src0) : null;
        if (wu0 && nm && !noFlags(nm)) { var wn = nm.replace(/^\d+(?:\s*[-–]\s*\d+)?\s+(?=[a-z]{3})/i, "") || nm; nm = (/^c/i.test(wu0[0]) ? "Cool down" : "Warm up") + ": " + wn.charAt(0).toLowerCase() + wn.slice(1); }
        // R11-29 (28 Dec 2026): when the name is another part of the line than its first clause ("The first exercise will be reverse
        // nordics" → "Reverse nordics", "Take a few minutes to catch your breath, then hit 1 lap …" → "Lap with …"), the bold title
        // is that name and Tom's whole sentence is under it, so the card and the report name the same exercise.
        if (nameTitles(nm, cutL, lead0)) { first = nm; rest = line; }
        // R11-26 (28 Dec 2026): a long name cut at a word with "…", the tag included, so the report's 60 letters keep the "…"
        // (it was cut mid-word, and with a tag the report cut it again: "A1 Hanging … to your che").
        names.push((tag ? tag + " " : "") + ((tag ? tag.length + 1 : 0) + nm.length > 60 ? shortName(nm, 59 - (tag ? tag.length + 1 : 0)) : nm));
        var restS = ss ? cr.rest[i] : ownRest(line) || cr.rest[i], isRest = !ss && restLine(l);
        // In a superset only the last exercise starts the rest timer: the others go straight to the next one.
    // A line saying "no rest" (cooldown stretches, Luke 26 Dec 2026) starts no timer either; nor does a block with "no breaks".
        var midSS = ss && ss.pos < ss.g.size, noRest = /\bno rest\b/i.test(line) || !!(blk && ss.g.norest) || !!cr.none[i];  // R8-24: a run on its own
        // The client can change the rest (Luke, 22 Dec 2026): their own time, kept per exercise, wins over Tom's.
        var restNow = function () { return (fb && fb.ex && fb.ex[i] && fb.ex[i].rest) || restS || DEF_REST; };
        var pid = key ? key + i + ":" : "";  // which player this is, for a redraw to open it again (25 Dec 2026)
        // XI-WARM (Luke, 29 Dec 2026, "Uchikomi": "I know exactly what I'm doing"): a bare line in his own section (a name, no
        // words after it, no sets or time) has no clip or YouTube link.
        var bareSec = !!(lo && lo.section) && !String(cutL.rest || "").trim() && !prescribes(line);
        var clip = isRest || bareSec ? null : clipFor(nm), stand = !isRest && !bareSec && youtubeOn() ? standFor(nm) : null;
        // Both (25 Dec 2026, "Tactical zercher squat"): a stand-in marked also shows beside Tom's clip, each button named.
        if (clip && stand && !stand.also) stand = null;
        var both = !!(clip && stand), clipBox = clip ? clipPlayer(clip, pid && pid + "tc", both) : null;
        // No clip of Tom's → a chosen YouTube stand-in, else a YouTube search link (everyone since 29 Dec 2026).
        var standBox = stand ? standPlayer(stand, pid && pid + "yt", both) : null;
        var demoNote = (stand && stand.note) || (clip && clip.note) || "", noteEl = demoNote ? h("p", { class: "tc-info", text: demoNote }) : null;
        var yt = !clip && !stand && !isRest && !bareSec && youtubeOn() ? ytLink(nm) : null;
        var iv = !isRest && !(blk && ss.g.iv) ? ivOf(line) : null, tw = isRest ? null : wtOf(line) || gp.wt[i] || null;  // F18, F13
        // R10: a draft's suggestion: a note under the card, and its one weight Coach Tom's target for the planned sets (an
        // extra / AMRAP set's own weight on the line stays that set's: twLate in exerciseLog).
        var dSay = gp.tag ? gp.tag[i] || "" : "", dW = isRest ? null : draftWeight(dSay.replace(/^[^:;]*[a-z][^:;]*:\s+(?=\S)/i, ""));  // R11-33: "Bicep curl: 22.5 lb" → its weight
        if (dW) { var pl0 = planOf(line), lateW = tw && tw.at >= 0 && pl0.end > 0 && tw.at >= pl0.end && amrapOf(line, pl0.end) === "extra";
          // R11-21 (28 Dec 2026): the draft weight is the card's target, so the weight Tom wrote on the line isn't shown beside it
          // ("Dumbbell row 3x10 each side, 40 lb" with "Coach Tom: 45 lb" showed two weights). An extra AMRAP set's own weight stays.
          var tw0 = wtOf(line);
          // R12-3 (28 Dec 2026): without breaking Tom's sentence. Only a weight standing alone as the target (after "at", "@" or a
          // comma, or at a clause's end) comes off; one inside the sentence ("3 sets of 34kg for 12 reps", "with a 20kg dumbbell")
          // becomes the draft's ("3 sets of 36 kg for 12 reps"; it read "3 sets of for 12 reps"); the same weight changes nothing.
          // R17-6: the same weight as a stand-alone target still comes off (the chip says it); inside the sentence it stays.
          var sameW = tw0 && dW.v === tw0.v && dW.u === tw0.u;
          if (tw0 && !lateW) {
            var WTX = /(\s*,)?(\s*(?:\bat\s+|@\s*))?\s*(\d+(?:\.\d+)?)(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:kgs?|kilos?|kilograms?|lb[sa]?|pounds?)\b/gi;
            var unW = function (t) { return String(t).replace(WTX, function (all, c, at, v, off, str) {
              if (parseFloat(v) !== tw0.v) return all;
              if (c || at || /^\s*(?:[.;,:)!]|$)/.test(str.slice(off + all.length))) return "";
              if (sameW) return all;
              return all.replace(/\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:kgs?|kilos?|kilograms?|lb[sa]?|pounds?)\b/i, dW.text); })
              .replace(/\s{2,}/g, " ").replace(/\s+([,.;])/g, "$1").replace(/^[\s,;.]+/, "").trim(); };
            first = unW(first) || first; rest = unW(rest); if (rest) rest = rest.charAt(0).toUpperCase() + rest.slice(1);
          }
          tw = lateW ? { v: dW.v, u: dW.u, text: dW.text + " · " + tw.text, n: 2, at: -1 } : dW; }
        // R9-40: an AMRAP block's rounds are logged once, on its first exercise; the others are a tick each.
        var amrapB = blk && ss.g.amrap ? (ss.pos === 1 ? 1 : 2) : 0;
        var log = fb && !isRest && amrapB !== 2 && !(lo && lo.section) ? exerciseLog(fb, key, i, line, midSS || noRest || iv ? -1 : restNow, names[i], function () { if (!done[i]) btn.click(); }, i === lastEx, ss ? ss.g.sets || 0 : undefined,
          { iv: iv, wt: gp.wt[i] || null, ivBtn: ivButton, day: day, changed: function () { tally(); }, rounds: amrapB === 1, raw: l, tagW: dW, tagPlan: isRest ? null : draftPlan(dSay), noPr: !!(lo && lo.section), src: src0, grouped: !!ss, tag: dSay, next: lines[i + 1] != null ? untag(String(lines[i + 1])) : "", prev: i > 0 && lines[i - 1] != null ? untag(String(lines[i - 1])) : "" }) : null;
        var opener = log ? h("button", { type: "button", class: "st-open", text: iv ? "Log it ▸" : "Log sets ▸", onclick: function () {
          fb.ex[i].open = true; saveFb(key, fb); log.hidden = false; opener.hidden = true; } }) : null;
        var li = h("li", { class: "tp-ex" + (done[i] ? " done" : "") + (ss ? " ss" + (midSS ? "" : " ss-last") : ""), "data-k": key ? key + i : null }), btn = h("button", { type: "button", class: "tick", "aria-pressed": done[i] ? "true" : "false",
          "aria-label": "Mark exercise " + (tag || String(plainNo + (ss ? 0 : 1))) + " done", text: "✓", onclick: function () {  // R13-11: the number on the card (i counts Tom's note lines)
            if (lo && lo.section) pinScroll(btn);  // Luke, 29 Dec 2026: a warm-up or cooldown tick never moves the page
            done[i] = !done[i]; li.classList.toggle("done", done[i]); btn.setAttribute("aria-pressed", done[i] ? "true" : "false");
            if (done[i]) dayStarted(key);  // 29 Dec 2026 (daystart.js); warm-up and cooldown lines too
            if (done[i] && i === lastEx && !log && !(lo && lo.section)) timer.stop();  // the last exercise ticked (no set rows): the workout is over
            if (key) { logPut(key, i, done[i] ? "1" : null); touchDay(key); }
            if (log) { log.hidden = !done[i] && !(fb.ex[i].open != null ? fb.ex[i].open : openDefault); opener.hidden = !log.hidden; }
            tally(); } });
        // R7-18 (27 Dec 2026): the group's own word, as its header says it (a tri-set's button said "after the superset").
        var after = ss ? (blk ? " between rounds" : ss.g.size === 3 ? " after the tri-set" : ss.g.size > 3 ? " after the giant set" : " after the superset") : "";
        var restTag = iv ? h("span", { class: "tp-rest", text: "⏱ " + iv.what.replace(/^./, function (c) { return c.toUpperCase(); }) + " · the timer beeps each part" })
          : log && !midSS && !noRest ? restEditor(fb, key, i, restS, after)
          : restS && !isRest && !midSS && !noRest ? h("span", { class: "tp-rest", text: "⏱ Rest timer " + clock(restS) + after }) : null;
        // XI-WARM (Luke, 29 Dec 2026: "it can just say what it is … a high-level check"): a line in Luke's own warm-up or
        // cooldown is its words, clip or YouTube link, and one tick: no set rows, rest chip, notes or last time. A timed line
        // ("1 set of 30 seconds each side") keeps one countdown button ("maybe just include the timer"): both sides in turn
        // when it says so; tap again to stop; when it ends, the line is ticked.
        if (lo && lo.section) restTag = isRest ? null : secTimer(line, nm, function () {
          // The page may have been redrawn while it ran: tick the card on the page now (by its data-k), not this old one.
          var live = !btn.isConnected && key && document.querySelector ? document.querySelector('li.tp-ex[data-k="' + key + i + '"] .tick') : null;
          if (live) { if (live.getAttribute("aria-pressed") !== "true") live.click(); } else if (!done[i]) btn.click(); });
        else if (midSS) restTag = h("span", { class: "tp-rest", text: "→ straight into " + ss.g.id + (ss.pos + 1) });
        else if (blk && noRest && !iv) restTag = h("span", { class: "tp-rest", text: ss.g.iv ? "→ next minute: the next one" : "→ straight into the next round" });
        if (!ss) plainNo++;
        // R11-25 (28 Dec 2026): when the line's only weight is its extra AMRAP set's ("2x20 with barbell 1xAMRAP with 95lba"), the
        // chip says so (it read as the whole card's weight). R11-32: a back-off set's own weight is named too.
        var pl1 = tw && !dW && !gp.wt[i] ? planOf(line) : null, chipT = tw ? CO.title + ": " + tw.text : "";
        if (pl1 && tw.n === 1 && pl1.end > 0 && tw.at >= pl1.end && amrapOf(line, pl1.end) === "extra") chipT = CO.title + " · AMRAP set: " + tw.text;
        else if (pl1 && tw.n === 1 && pl1.xDown && pl1.xAt > 0 && tw.at >= pl1.xAt) chipT = CO.title + ": " + (/\bdrop/i.test(line.slice(pl1.xAt)) ? "drop " : "back-off ") + tw.text;  // R13-23: only the extra rows'
        else if (pl1 && tw.n === 2 && pl1.xDown && pl1.xAt > 0) { var wa = wtOf(line.slice(0, pl1.xAt)), wb = wtOf(line.slice(pl1.xAt)); if (wa && wb && wa.n === 1 && wb.n === 1) chipT = CO.title + ": " + wa.text + (/\bdrop/i.test(line.slice(pl1.xAt)) ? " · drop " : " · back-off ") + wb.text; }
        var chip = tw ? h("span", { class: "tp-wt", text: chipT }) : null;
        var t = h("div", { class: "t" }, [h("b", {}, withNumbers(first))].concat(rest ? withNumbers(rest) : [], chip ? [h("br"), chip] : [], restTag ? (restTag.tagName === "DIV" ? [restTag] : [h("br"), restTag]) : [],
          clipBox ? [restTag && restTag.tagName === "DIV" ? null : h("br"), clipBox.btn] : [],
          standBox ? [restTag && restTag.tagName === "DIV" || both ? null : h("br"), standBox.btn] : [], noteEl ? [noteEl] : [],
          yt ? [restTag && restTag.tagName === "DIV" ? null : h("br"), yt] : [], urls.map(function (u) { return linkBtn(h, u); }),
          dSay ? [h("p", { class: "tp-tagnote", text: "This week: " + dSay })] : []));
        if (bareSec) { var fnote = secNote(nm); if (fnote) t.appendChild(fnote); }  // XI-WARM: Luke's standing focus note
        prevT = t;
        [h("div", { class: "n", text: tag || String(plainNo) }), t, btn, clipBox, standBox, opener, log]
          .forEach(function (c) { if (c) li.appendChild(c); });
        if (log) { log.hidden = !done[i] && !(fb.ex[i].open != null ? fb.ex[i].open : openDefault); opener.hidden = !log.hidden; }
        return ss && ss.pos === 1 && !blk && !ss.g.headed ? [h("li", { class: "tp-ss-h", text: (ss.g.size === 3 ? "TRI-SET " : ss.g.size > 3 ? "GIANT SET " : "SUPERSET ") + ss.g.id + " · back to back, then rest" }), li] : [li];
      });
      // XI-WARM (Luke, 29 Dec 2026: "for Uchikomi … write down the movements that I'm currently focusing on practicing"): a
      // standing note on a bare section line, one per line name and link (hmf-sec-note:<link>:<name>), the same on every day
      // until he changes it. Never a tick, a fold, a log or a report. Delete my data clears it (index.html planLogsWipe).
      function secNote(nm) {
        var P = window.HMFPrivate, slug = String(nm || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
        if (!slug || !P || !(P.ownOn ? P.ownOn() : P.on)) return null;
        var nk = (typeof P.linkKey === "function" ? P.linkKey("hmf-sec-note") : "hmf-sec-note") + ":" + slug;
        function get() { try { return localStorage.getItem(nk) || ""; } catch (e) { return ""; } }
        // Several focuses (Luke, 31 Dec 2026: "add multiple foci to my uchikomi thing and see them"): still one text, split at
        // commas, so what he had and the sync between his phones stay as they are. One row each; the ✕ that takes one off shows only while editing.
        function items() { return get().split(/[,;\n]+/).map(function (x) { return x.replace(/\s+/g, " ").trim(); }).filter(Boolean); }
        function put(l) { var v = l.join(", "); try { if (v) localStorage.setItem(nk, v); else localStorage.removeItem(nk); } catch (e) {}
          if (window.HMFSync) window.HMFSync.touch(1000); }
        var rows = h("div", { class: "tp-fnote-l" });
        var show = h("button", { type: "button", class: "tp-fnote", "aria-expanded": "false", onclick: function () { if (ed.hidden) edit(true); else if (add()) edit(false); } });
        var box = h("input", { class: "fb-in", maxlength: "120", placeholder: "e.g. ouchi gari", "aria-label": nm + " focus", enterkeyhint: "done",
          onkeydown: function (e) { if (e && e.key === "Enter") { if (e.preventDefault) e.preventDefault(); save.click(); } } });
        var save = h("button", { type: "button", class: "tp-fnote-save", text: "Add", onclick: function () {
          var had = !!String(box.value || "").trim(); if (!add()) return;
          if (had) { try { box.focus(); } catch (e) {} } else edit(false); } });
        var ed = h("div", { class: "tp-fnote-ed", hidden: true }, [box, save]);
        // Adds what's in the box (commas add several; one already there isn't added twice). False: no room, the words stay.
        function add() {
          var l = items(), low = l.map(function (x) { return x.toLowerCase(); });
          String(box.value || "").split(/[,;]+/).forEach(function (x) { x = x.replace(/\s+/g, " ").trim();
            if (x && low.indexOf(x.toLowerCase()) < 0) { l.push(x); low.push(x.toLowerCase()); } });
          if (l.join(", ").length > 120) { toast("No room for more. Take one off first."); return false; }
          if (l.join(", ") !== items().join(", ")) put(l);
          box.value = ""; label(); return true;
        }
        function label() {
          var l = items(); rows.textContent = ""; rows.hidden = !l.length;
          if (l.length) rows.appendChild(h("span", { class: "tp-fnote-h", text: "Focus" }));
          l.forEach(function (x) { rows.appendChild(h("div", { class: "tp-fnote-r" }, [h("span", { text: x }), ed.hidden ? null :
            h("button", { type: "button", class: "tp-fnote-x", text: "✕", "aria-label": "Remove " + x, onclick: function () {
              put(items().filter(function (y) { return y !== x; })); label(); try { show.focus({ preventScroll: true }); } catch (e) {} } })].filter(Boolean))); });
          show.textContent = !ed.hidden ? "Done" : l.length ? "Add or edit" : "+ Add focus";
        }
        function edit(o) {
          ed.hidden = !o; show.setAttribute("aria-expanded", o ? "true" : "false"); box.value = ""; label();
          try { (o ? box : show).focus(); } catch (e) {}
        }
        var wrap = h("div", { class: "tp-fnote-w" }, [rows, ed, show]);
        label();
        return wrap;
      }
      function secTimer(line, nm, then) {  // XI-WARM: a section line's countdown, or null when it isn't timed
        var pl = planOf(line), n = parseInt(pl.plan, 10), on = false;
        if (pl.kind !== "sec" || !(n > 0 && n <= 900)) return null;
        var what = clock(n) + (pl.sides ? " each side" : "");
        var b = h("button", { type: "button", class: "tp-cd", "aria-label": "Start the " + what + " countdown", text: "▶ " + what, onclick: function () {
          if (on) { timer.stop(); idle(); return; }
          on = true; b.textContent = "■ Stop"; b.setAttribute("aria-label", "Stop the countdown");
          timer.work(n, nm, !!pl.sides, function () { idle(); then(); });
        } });
        function idle() { on = false; b.textContent = "▶ " + what; b.setAttribute("aria-label", "Start the " + what + " countdown"); }
        return b;
      }
      // A note, heading, rest line, a block's header, or a line that is only a link (its button goes under the card above).
      function noteItem(kd, l, i) {
        if (kd === "brest" || (kd === "title" && i === 0 && lo && lo.hideTitle)) return [];
        var urls = linksOf(l);
        if (kd === "link") {
          var btns = urls.map(function (u) { return linkBtn(h, u); });
          if (prevT) { btns.forEach(function (b) { prevT.appendChild(b); }); return []; }
          var lone = h("li", { class: "tp-note" }, btns); prevT = lone; return [lone];
        }
        var text = urls.length ? noLinks(l) : l, btns2 = urls.map(function (u) { return linkBtn(h, u); });
        if (kd === "block") return [blockItem(gp.head[i], text)];
        var li = h("li", { class: "tp-note" + (kd === "note" ? "" : " " + kd) }, [(kd === "rest" ? "⏱ " : "") + text].concat(btns2));
        prevT = li;
        return [li];
      }
      // A round block's header (F14): "CIRCUIT B · 3 ROUNDS", Tom's words, then how it runs. An EMOM block (F18) gets the
      // ▶ Start button; when the timer ends its minutes go to the block's first exercise.
      function blockItem(g, text) {
        var kids = [h("b", { text: (g.iv ? "EMOM " : g.amrap ? "AMRAP " : g.headed ? (g.size === 3 ? "TRI-SET " : g.size > 3 ? "GIANT SET " : "SUPERSET ") : "CIRCUIT ") + g.id + " · " + (g.iv ? g.iv.what.replace(/^EMOM /, "") : g.amrap ? g.amrap + " MIN" : g.sets + " ROUNDS") }),
          h("span", { text: text }),
          h("small", { text: g.iv ? "Each exercise starts on the minute; the timer beeps every minute." : g.amrap ? "As many rounds as you can in " + g.amrap + " min, back to back. Log the rounds on " + g.id + "1." : g.norest ? "Back to back, no rest between rounds." : "Back to back, then ⏱ " + clock(g.rest || DEF_REST) + " rest between rounds." })];
        var first = gp.info.indexOf(gp.info.filter(function (x) { return x && x.g === g; })[0]);
        if (g.iv && first >= 0) kids.push(ivButton(g.iv, first, null));
        return h("li", { class: "tp-blk" }, kids);
      }
      // ▶ Start EMOM 15:00: the interval timer (the one custom workouts use). At the end, the rounds done go to exercise j's
      // log ("12 of 15 rounds · 15 min" in the report) and it's ticked. The page may have redrawn meanwhile (messages, the
      // outbox): then the log kept on the phone takes it and the page redraws.
      function ivButton(iv, j, show) {
        return h("button", { type: "button", class: "tp-iv", text: "▶ Start " + iv.what, onclick: function (e) {
          var el = e.currentTarget;
          timer.intervals(iv.map(function (p) { return { label: p.label, secs: p.secs, kind: p.kind, round: p.round, of: p.of }; }), { end: function (r) {
            if (r.secs < 20 && !r.rounds) return;  // started by mistake
            var res = { rounds: r.rounds, of: iv.n, mins: Math.round(r.secs / 60), timer: true };  // R9-19: the minutes done (35 s is no "1 min")
            if (!key) { toast("Timer done · " + res.rounds + " of " + res.of + " rounds"); return; }
            var live = el.isConnected && fb;
            // R2-6 (27 Dec 2026): redrawn meanwhile: the card on screen takes the rounds (its box, as typing them would) and
            // its tick, so its own log (the one it saves) has them. Only with no such card does the log on the phone take them.
            var row = live ? null : liveRow(key, j), rbox = row ? row.querySelector(".fb-ex-iv input") : null;
            if (rbox) {
              rbox.setAttribute("data-mins", String(res.mins)); rbox.value = String(res.rounds);
              rbox.dispatchEvent(new Event("input", { bubbles: true }));
              var tk = row.querySelector(".tick"); if (tk && tk.getAttribute("aria-pressed") !== "true") tk.click();
              toast((r.finished ? "Timer done · " : "Timer stopped · ") + res.rounds + " of " + res.of + " rounds");
              return;
            }
            var f = live ? fb : loadFb(key);
            f.ex = f.ex || {}; f.ex[j] = f.ex[j] || {}; f.ex[j].ivDone = res;
            clockOn(f, f, r.secs * 1000);
            saveFb(key, f);
            if (live && show) show(res);
            if (live) { if (!done[j]) { var b = list.querySelector('[data-k="' + key + j + '"] .tick'); if (b) b.click(); } }
            else { logPut(key, j, "1"); touchDay(key); if (opts.redraw) opts.redraw(); }
            toast((r.finished ? "Timer done · " : "Timer stopped · ") + res.rounds + " of " + res.of + " rounds");
          } });
        } });
      }
      items = [].concat.apply([], items);
      tally();
      var list = h("ol", { class: "tp-list" }, items);
      if (lo && lo.section) return [list];  // XI-WARM: a section of Luke's own: its cards only (no count, check-in or Send)
      var wu = lo && lo.secs ? lo.secs("warmup") : null, cd = lo && lo.secs ? lo.secs("cooldown") : null;  // XI-WARM
      // R3-1, R4-2: daySends() decides (exercise cards, or a named day whose heading has no rest word);
      // otherwise just the notes.
      if (!fb || !daySends(nEx, day, lo && lo.sub, !!(raw && raw.restDay))) return wu || cd ? [wu, count, list, cd] : [count, list];
      fin = finish(fb, key, names, done, day);
      return wu || cd ? [checkIn(fb, key), wu, count, list, cd, fin] : [checkIn(fb, key), count, list, fin];
    }
    // --- Workout reports (22 Dec 2026) ---
    // The workout's clock (31 Dec 2026): t0 = its first set, t1 = its last; t0's day dates the report. One stray tap on
    // Thursday's card on Tuesday dated Thursday's report "Tue", even once unticked. So: a set ticked on another day, 4+ hours
    // after the last one, with at most 2 sets on the card before it, starts the clock again (a workout really done on
    // Saturday keeps Saturday when a forgotten set is ticked on Sunday); never once the report is sent or rated. And with
    // nothing ticked any more the clock is cleared (clockOff). log: the whole day's log with the new set in it; back: how
    // long the set or timer took, in ms. → true when the start moved.
    function setsDone(log) {
      var n = 0, ex = log && log.ex || {};
      Object.keys(ex).forEach(function (k) { var e = ex[k]; if (!e) return; (e.sets || []).forEach(function (r) { if (r && r.done) n++; }); if (e.ivDone) n++; });
      return n;
    }
    function clockOn(fb, log, back) {
      var now = Date.now(), from = now - (back || 0), was = +fb.t0 || 0, last = +fb.t1 || was;
      var again = was && !fb.mid && !fb.mcid && !fb.overall && now - last > 4 * 3600000 && setsDone(log) <= 3 && new Date(was).toDateString() !== new Date(from).toDateString();
      if (!was || again) fb.t0 = from;
      fb.t1 = now;
      return !!again;
    }
    function clockOff(fb, log) {
      if (!fb.t0 || fb.mid || fb.mcid || setsDone(log)) return false;
      delete fb.t0; delete fb.t1; return true;
    }
    function loadFb(key) {
      var fb; try { fb = JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}; } catch (e) { fb = {}; }
      Object.keys(fb.ex || {}).forEach(function (i) { if (fb.ex[i] && fb.ex[i].effort === "Right") fb.ex[i].effort = "Normal"; });  // renamed 22 Dec 2026
      seen(fb);
      return fb;
    }
    // 29 Dec 2026 (sync review 1): a card on screen keeps its own copy of the log. When a track workout's log changed
    // underneath it (another device or tab, tracksync.js), its next save puts in only what this card changed; without this
    // its old copy wiped the other device's sets. SEEN: each copy as its card last read or saved it.
    function seen(fb) { if (SEEN && fb) SEEN.set(fb, JSON.stringify(fb)); }
    function syncs(key) { return /^hmf-(tk|wk|tp|cw):/.test(key || "") && !!SEEN && typeof window !== "undefined" && !!window.HMFSync && window.HMFSync.has(key); }
    function merged(was, mine, now) { return was === undefined || now === undefined ? mine : window.HMFSync.merge(was, mine, now); }
    function growBox(el) { el.style.height = "auto"; el.style.height = (el.scrollHeight + 2) + "px"; }
    // A save that changes the log stamps the day as touched now (25 Dec 2026, for the badge); a redraw's re-save doesn't.
    // R3-14: through logPut (the plan log's stamp), only when it changes something.
    function saveFb(key, fb) { try { var j = JSON.stringify(fb), was = localStorage.getItem(key + "fb"), old = syncs(key) && was ? SEEN.get(fb) : null;
      if (old && old !== was && j !== was) j = JSON.stringify(merged(JSON.parse(old), JSON.parse(j), JSON.parse(was)));
      if (j !== was) { logPut(key, "fb", j); touchDay(key); } seen(fb); } catch (e) {} }
    function clean(v, n) { return String(v || "").replace(/\s*\n\s*/g, " ").replace(/\|/g, "/").replace(/^["“”\s]+|["“”\s]+$/g, "").slice(0, n); }
    // A row of choices; tapping the chosen one again clears it.
    function seg(fb, key, path, choices, label, after) {
      var get = function () { return path.reduce(function (o, k) { return o && o[k]; }, fb); };
      var set = function (v) { var o = fb; path.slice(0, -1).forEach(function (k) { o = o[k] = o[k] || {}; }); o[path[path.length - 1]] = v; saveFb(key, fb); };
      var btns = choices.map(function (c) {
        return h("button", { type: "button", class: get() === c ? "on" : null, "aria-pressed": get() === c ? "true" : "false", text: c, onclick: function () {
          set(get() === c ? "" : c);
          btns.forEach(function (b) { var on = b.textContent === get(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
          if (after) after(get());
        } });
      });
      return h("div", { class: "fb-seg", role: "group", "aria-label": label }, btns);
    }
    function field(fb, key, path, place, max, rows) {
      var get = function () { return path.reduce(function (o, k) { return o && o[k]; }, fb) || ""; };
      var el = h(rows ? "textarea" : "input", { class: "fb-in", maxlength: String(max), placeholder: place, "aria-label": place, rows: rows ? String(rows) : null,
        oninput: function (e) { var o = fb; path.slice(0, -1).forEach(function (k) { o = o[k] = o[k] || {}; }); o[path[path.length - 1]] = e.target.value; saveFb(key, fb);
          if (rows) growBox(e.target); if (el.onfill) el.onfill(); } });
      el.value = get();
      if (rows) setTimeout(function () { if (el.value && el.isConnected) growBox(el); }, 0);  // grows with the text (Luke, 22 Dec 2026)
      return el;
    }
    function checkIn(fb, key) {
      return h("div", { class: "fb-box" }, [h("p", { class: "fb-h" }, ["BEFORE YOU START ", h("small", { text: "· optional" })]),
        h("div", { class: "fb-row" }, ["Sleep last night", seg(fb, key, ["sleep"], ["Poor", "OK", "Good"], "Sleep last night")]),
        h("div", { class: "fb-row" }, ["Energy today", seg(fb, key, ["energy"], ["Low", "Normal", "High"], "Energy today")]),
        field(fb, key, ["note"], opts.track || opts.custom || opts.free ? "Anything to remember? e.g. busy weekend, sore legs" : "Anything " + CO.name + " should know? e.g. busy weekend, sore legs", 300, 2)]);
    }
    // line: the plan's text for this exercise. Its "2×10" becomes a one-tap fill the client can edit ("2×8").
    // "⏱ Rest 2:00 · change" → −15 / time / +15 / "Tom's 2:00" (or "Reset" to the default, 1:30 or Luke's 2:00, when Tom gave none).
    function restEditor(fb, key, i, coachRest, after) {
      var ex = fb.ex[i], wrap = h("div", { class: "tp-rest-wrap" }), open = false;
      function cur() { return ex.rest || coachRest || DEF_REST; }
      function save(v) { v = Math.max(15, Math.min(900, v)); if (v === (coachRest || DEF_REST)) delete ex.rest; else ex.rest = v; saveFb(key, fb); draw(); }
      function draw() {
        var mine = !!ex.rest, label = "⏱ Rest " + clock(cur()) + after + (mine ? " · yours" : coachRest ? "" : " · default");
        var kids = [h("button", { type: "button", class: "tp-rest-btn" + (open ? " on" : ""), "aria-expanded": open ? "true" : "false",
          text: label + (open ? "" : " · change"), onclick: function () { open = !open; draw(); } })];
        if (open) kids.push(h("div", { class: "tp-rest-ed" }, [
          h("button", { type: "button", class: "rd", "aria-label": "15 seconds less rest", text: "−15", onclick: function () { save(cur() - 15); } }),
          h("span", { class: "rt", text: clock(cur()) }),
          h("button", { type: "button", class: "rd", "aria-label": "15 seconds more rest", text: "+15", onclick: function () { save(cur() + 15); } }),
          mine ? h("button", { type: "button", class: "rr", text: coachRest ? CO.poss(CO.name) + " " + clock(coachRest) : "Reset " + clock(DEF_REST), onclick: function () { delete ex.rest; saveFb(key, fb); draw(); } }) : null]));
        wrap.replaceChildren.apply(wrap, kids);
      }
      draw();
      return wrap;
    }
    // Tom's numbers on one exercise line (27 Dec 2026, F10 F11 F12 F19; his real wording is in tools/tests/test-plan-parse.js):
    // "3x8", "3 x 6-8", "Plank 3x30 sec", "4 sets of 8 reps", "3 rounds of 30 second wall handstands", "3 rounds of a 60
    // second horse stance", "3 sets of 34kg for 12 reps" (34 kg is the weight), "6x 100lb sandbag" (6 reps), "Kettlebell
    // swing x30", "Upright row 15 reps", "Hollow hold 30 seconds", "Ring skullcrushers 3 sets", "This time for 3 rounds".
    // gSets: for a superset member, the group's set count (0 = none given; left out = not in a superset). A member without
    // its own takes it ("… superset with 6 superman towel pull ups": 5 rows of 6), and its leading count is its reps.
    // → {rows (set rows, 1-10), sets (the line's own set count, 0 = none), plan (reps or seconds: "12", "6-8"; "" = none), planSets (the sets the plan is for; 0 = not
    // said), kind ("sec" = a timed hold, else ""), sides (each side / leg / arm), end (where the numbers end, for amrapOf)}
    var PLAN_WT = "\\d+(?:\\.\\d+)?\\s*(?:kgs?|kilos?|lbs?|pounds?)\\b";
    var PLAN_NW = "(?!\\d|\\.\\d|\\s*(?:kgs?|kilos?|lbs?|pounds?)\\b|\\s*%)";  // the number before it isn't a weight
    var PLAN_TU = "(seconds?|secs?|s|minutes?|mins?)\\b";
    function planOf(line, gSets) {
      // (Kept inside planOf, so a test that lifts planOf out with PLAN_WT / PLAN_NW / PLAN_TU still runs.)
      // R9-20, R9-27, R9-6 (27 Dec 2026): what a line measures besides reps and a hold's seconds. A distance ("40 m", "400m",
      // "2 km", "5k", "20 yards", calories) or a cardio session by time ("45 min easy hike", "Bike 20 minutes") is logged in
      // its own unit (kind "dist" with du, or "min"): no reps column, no RIR, and the report says "40, 40 m" / "45 min". A carry
      // with no distance is a distance card too (it is walked, not repped). Sets of a distance keep their rest timer.
      var PLAN_DU = "(m|metres?|meters?|km|kms|kilometres?|kilometers?|k|mi|miles?|yds?|yards?|cals?|calories|kcals?)\\b";
      var PLAN_CARDIO = /\b(?:run|runs|running|sprints?|jog|jogging|walk|walking|hike|hiking|bike|biking|ride|riding|cycle|cycling|rower|rowing|erg|swim|swimming|cardio|elliptical|stairs|stair\s*(?:master|climber)|spin|treadmill|skierg|ski\s+erg|zone\s*\d|row(?!s?\s*\d+\s*[x×]))\b/i;
      var PLAN_CARRY = /\b(?:carry|carries|farmer'?s?\s+walks?|suitcase\s+walks?|waiter'?s?\s+walks?|yoke\s+walks?|sled\s+(?:push|pull|drag)e?s?)\b/i;
      // R9-18 (27 Dec 2026): a hold by its name (as R8-4's list): its max, to-failure or "as long as you can" sets are seconds.
      var PLAN_HOLD = /\b(?:(?:side\s+)?planks?(?!\s+(?:jacks?|taps?|walks?|ups?|to\s+(?!failure\b)))|(?:dead\s+|active\s+|passive\s+)?hangs?|hollow(?:\s+(?:body|hold|position))?(?!\s+rocks?)|l[\s-]?sits?|wall\s+sits?|horse\s+stance|holds?|isometrics?)\b/i;
      function duOf(u) { u = String(u || "").toLowerCase(); return /^(?:m|metres?|meters?)$/.test(u) ? "m" : /^(?:km|kms|kilo|k)/.test(u) ? "km" : /^mi/.test(u) ? "mi" : /^y/.test(u) ? "yd" : /cal/.test(u) ? "cal" : u; }
      var s = (typeof untag === "function" ? untag(line) : String(line == null ? "" : line)), m, t, sets = 0, reps = "", unit = "", end = 0, at = -1, N = "(\\d+(?:\\s*[-–]\\s*\\d+)?)" + PLAN_NW;
      // R3-2: after "N sets R", the units that make R not reps (a time, a distance, calories, one arm or leg; PLAN_NW has
      // weights and percent). (?![\d.]) and the word ends keep "12 slow", "10 seconds" and "100m" apart; the rule also
      // never takes the first half of a range ("10-15 seconds" is a range of seconds, not 10 reps).
      // R8-21 (27 Dec 2026): a circuit on one line, its rounds before a colon and its exercises after it ("Circuit, 3 rounds: 10
      // goblet squats, 10 walking lunges each leg, 20 sec wall sit", "3 rounds: 10 push ups, 10 squats"): the rounds are its
      // sets, and the numbers after the colon are its exercises' own, not the line's reps or hold (the wall sit made it 3
      // timed 20-second sets each side).
      // R12-17 (28 Dec 2026): "Repeat 3 times: 10 push ups, 10 lunges" (and "Do this 3 times:") too: it was one push-up card
      // logging 3 reps, the lunges lost.
      var circ = /^([^:]*?\b(\d+)\s+(?:rounds?|sets?)\b[^:]*?):\s*(\S.*)$/i.exec(s), rep0 = !circ && /^(\s*(?:then\s+)?(?:repeat|do\s+(?:this|it|that|these))\s+(\d+)\s*(?:times|x))\s*:\s*(\S.*)$/i.exec(s);
      if (rep0) circ = rep0;
      if (circ && (rep0 || !/\d\s*[x×]/.test(circ[1])) && circ[3].split(/\s*(?:[,;+&]|\band\b)\s*/).filter(function (x) {
        return /[a-z]{3}/i.test(x.replace(/\b(?:seconds?|secs?|minutes?|mins?|reps?|each|sides?|legs?|arms?|per|on|rest(?:ing)?|break)\b/gi, ""));
      }).length >= 2) return { rows: Math.max(1, Math.min(10, +circ[2])), sets: +circ[2], plan: "", planSets: 0, kind: "", sides: false, end: 0, circ: true };
      var PLAN_NU = "(?!\\s*(?:seconds?|secs?|s|minutes?|mins?|hours?|hrs?|metres?|meters?|m|km|kms|kilometres?|kilometers?|yards?|yds?|miles?|mi|cal|cals|calories|kcals?|arms?|legs?)\\b)";
      // 27 Dec 2026: "3 sets x 45 sec" too (it logged 45 reps); "3 x 45 sec", "3 × 45 s", "3x45secs" were already timed.
      // R8-20 (27 Dec 2026): the time first, then the sets: "Plank 45 sec x 3", "Plank 1 min x 3", "Wall sit 60 seconds x 3",
      // "Side plank 30s x 2 each side" (3 timed sets, not 1 set of 3 reps), and "Dead hang max hold x 2" (2 timed sets).
      var dist = "", du = "";
      // R9-18: "Side plank 30 sec each side x 3" too (the side words between the time and the sets).
      if ((m = new RegExp("(\\d+(?:\\.\\d+)?)\\s*" + PLAN_DU + "\\s*[x×]\\s*(\\d+)\\b(?!\\s*-?\\s*(?:seconds?|secs?|s|minutes?|mins?|m|km|k|mi|yds?)\\b)", "i").exec(s)) && +m[3] >= 2 && +m[3] <= 20) {
        sets = +m[3]; dist = m[1]; du = duOf(m[2]); at = m.index; end = m.index + m[0].length;                                  // R9-6: "Run 400m x 6": 6 sets of 400 m
      } else if ((m = new RegExp("(\\d+(?:\\.\\d+)?)\\s*-?\\s*" + PLAN_TU + "(?:\\s*(?:each|per|a)\\s+(?:side|arm|leg))?\\s*[x×]\\s*(\\d+)\\b(?!\\s*-?\\s*(?:seconds?|secs?|s|minutes?|mins?)\\b)", "i").exec(s))) {
        sets = +m[3]; reps = m[1]; unit = m[2]; at = m.index; end = m.index + m[0].length;
      } else if ((m = /\bmax(?:imum)?\s+(?:time|hold)\s*[x×]\s*(\d+)\b/i.exec(s))) {
        sets = +m[1]; unit = "s"; at = m.index; end = m.index + m[0].length;
      } else if ((m = new RegExp("(\\d+)\\s*(?:(?:sets?|rounds?)\\s*)?[x×]\\s*" + N + "(?:\\s*-?\\s*" + PLAN_TU + ")?", "i").exec(s))) {          // 3x8, 3x6-8, 3x30 sec
        sets = +m[1]; reps = m[2]; unit = m[3] || ""; at = m.index; end = m.index + m[0].length;
        // R8-24 (27 Dec 2026): a distance or calories after it is no rep target ("Farmer carry 4 x 40 m", "Row 4 x 500m",
        // "Sled push 4 x 20 yards": 4 sets, nothing to be below).
        if (!unit && (t = /^\s*(m|metres?|meters?|km|kms|k|yds?|yards?|mi|miles?|ft|feet|cals?|calories|kcals?)\b/i.exec(s.slice(end)))) {
          if (!/^f/i.test(t[1])) { dist = reps; du = duOf(t[1]); end += t[0].length; } else end = 0;                         // R9-27: "6 x 400 m": 400 m a set
          reps = "";
        }
      } else if ((m = /(\d+)\s+(?:sets?|rounds?)\s+of\b/i.exec(s))) {                                               // 3 sets / rounds of …
        sets = +m[1]; at = m.index; end = m.index + m[0].length;
        var tail = s.slice(end);
        if ((t = new RegExp("^\\s+(?:an?\\s+)?(\\d+(?:\\.\\d+)?)\\s*" + PLAN_DU, "i").exec(tail))) {
          dist = t[1]; du = duOf(t[2]); end += t[0].length;                                                                // "Farmer carry 3 sets of 40 m"
        } else if ((t = new RegExp("^\\s+(?:an?\\s+)?(?:" + PLAN_WT + "\\s*)?(?:for\\s+)?" + N + "(?:\\s*-?\\s*" + PLAN_TU + ")?", "i").exec(tail))) {
          reps = t[1]; unit = t[2] || ""; end += t[0].length;
        } else if ((t = /(\d+(?:\s*[-–]\s*\d+)?)\s*reps?\b/i.exec(tail))) { reps = t[1]; end += t.index + t[0].length; }  // "of 34kg for 12 reps"
      // "N sets R" (R1-17 → R2-8 → R3-2, one rule): the number straight after "N sets" is the reps (or a range: "10-15",
      // "8 – 10", "8 to 10") unless a unit says it's something else: a time (seconds, s, minutes, min: a timed hold, read
      // below), a distance (metres, m, km, yards, miles), calories, a weight (lb, kg) or percent, or "1 arm" / "1 leg"
      // (then "…, 12 reps" below gives the reps). Anything else may follow: "reps", "each side", "/side", "+", a cue
      // ("slow", "superset with…", "at 135lb", "@ 60kg", "RPE 8", "RIR 2", "then rest 2 minutes"), a comma, the line's end.
      // The table of every line (Tom's plans, Luke's week, each round's cases): tools/tests/test-r1-plan-sets.js.
      } else if ((m = new RegExp("(\\d+)\\s+sets?\\s+(\\d+(?:\\s*(?:[-–]|to)\\s*\\d+)?)" + PLAN_NW + PLAN_NU + "(?!\\s*(?:[-–]|to\\b)\\s*\\d)(?:\\s*reps?\\b)?", "i").exec(s))) {
        sets = +m[1]; reps = m[2].replace(/\s*to\s*/i, "-"); at = m.index; end = m.index + m[0].length;
      } else if ((m = /(?:^|[^\w.])(\d+)\s*(?:sets?\s*)?[x×]\s*(?=AMRAP\b|max\b|(?:to\s+|till?\s+|until\s+)?failure\b)/i.exec(s))) {
        sets = +m[1]; at = m.index;                                                                                    // D7: "3xAMRAP", "3 x AMRAP", "3x max": 3 sets, no rep target
      } else if ((m = new RegExp("(?:^|[^\\w.])(\\d+)\\s*[x×](?=\\s|$)|(?:^|\\s)[x×]\\s*(\\d+)\\b" + PLAN_NW + "(?:\\s*-?\\s*" + PLAN_TU + ")?", "i").exec(s))) {  // "6x 100lb sandbag", "swing x30", "plank x 45 sec"
        reps = m[1] || m[2]; unit = m[2] ? m[3] || "" : ""; at = m.index; end = m.index + m[0].length;
      }
      if (!sets && (m = /(\d+)\s+(?:sets?|rounds?)\b/i.exec(s))) { sets = +m[1]; if (at < 0) at = m.index; }       // "Ring skullcrushers 3 sets", "for 3 rounds"
      if (!reps && (m = /(\d+(?:\s*[-–]\s*\d+)?)\s*reps?\b/i.exec(s))) { reps = m[1]; end = m.index + m[0].length; if (at < 0) at = m.index; }  // "Upright row 15 reps"
      // R10-39 (27 Dec 2026): "Repeat 20 times" on a line with no other count (Tom's real h1 "Exercise 1: … Repeat 20 times.
      // One rep is …") is 20 reps; never a circuit's or a block's heading ("Circuit 1 - repeat 3 times", "Repeat 3 times:").
      // R11-42 (28 Dec 2026): only with no other "N times" count on the line (Tom's real ankle warm-up "Rock back and forth 10
      // times … repeat 15 times") and no per-direction or per-leg count ("Repeat 5 times in each direction. Then repeat with
      // your right leg", "repeat 10 times each direction"): no target then, and "each direction / side" marks it each side.
      var dirSides = false;
      if (!reps && !sets && (m = /\brepeat\s+(?:this\s+|it\s+|that\s+)?(\d+)\s*(?:times|x)\b(?!\s*:)/i.exec(s)) && !/^\s*(?:circuit|round|block|part|hiit|amrap|finisher|burn[\s-]*out|complex|superset|tri[\s-]*set|giant)\b/i.test(s) && !/:\s*$/.test(s)) {
        var perDir = /\b(?:in\s+)?(?:each|either|both)\s+(?:directions?|sides?|ways?)\b|\bthen\s+repeat\s+(?:it\s+|this\s+|that\s+)?(?:with|on|for|using)\s+(?:your\s+|the\s+)?(?:right|left|other)\b/i.test(s);
        if ((s.match(/\b\d+\s*times\b/gi) || []).length > 1) m = null;
        else if (perDir) { dirSides = /\b(?:each|either|both)\s+(?:directions?|sides?|ways?)\b/i.test(s); m = null; }
        if (m) { reps = m[1]; end = m.index + m[0].length; if (at < 0) at = m.index; }
      }
      // R9-42 (27 Dec 2026): "Repeat for 5 slow reps" (Tom's real h1 front lever line) is 5 reps.
      if (!reps && (m = /\brepeat\s+(?:for\s+)?(\d+(?:\s*[-–]\s*\d+)?)\s+(?:[a-z]+\s+){1,2}reps?\b/i.exec(s))) { reps = m[1]; end = m.index + m[0].length; if (at < 0) at = m.index; }
      // R8-36 (27 Dec 2026): a count by a movement is its reps, in a group or not: "do 20 swings" anywhere ("Take a 16kg
      // kettlebell and do 20 swings, rest 60 seconds"; Tom's real "…take 22kg in each hand and do 20 lunges, … Repeat this for
      // 4 sets": 4 sets of 20), and a count that starts the line, a weight between allowed ("10 push ups", Tom's real "5
      // 100lb sandbag to chest and squats", a partner's "6 superman towel pull ups"). Not a count of something else: sets,
      // rounds, a time, a distance, calories, degrees, steps, laps, "1 arm" / "1 leg".
      // R9-5 (27 Dec 2026): nor a count that describes the movement ("1 legged glute bridge 12", "2 handed swings 20", "3
      // position plank hold 20 sec").
      var NOT_MOVE = "(?!(?:sets?|rounds?|times|seconds?|secs?|s|minutes?|mins?|hours?|hrs?|degrees?|deg|percent|points?|arms?|legs?|metres?|meters?|m|km|kms|yards?|yds?|miles?|mi|cals?|calories|kcals?|steps?|laps?|more|of|or|to|x|reps?|legged|handed|armed|sided|positions?|way|count|ct|stages?|parts?|inch(?:es)?|ft|feet|board|bar)\\b)(?=[a-z])";
      if (!reps && (m = new RegExp("\\bdo\\s+(?:an?\\s+)?" + N + "\\s+(?:" + PLAN_WT + "\\s+)?" + NOT_MOVE, "i").exec(s))) {
        reps = m[1]; end = m.index + m[0].length; if (at < 0) at = m.index;
      } else if (!reps && (m = new RegExp("^\\s*(?:(?:then|next|now|lastly|finally|and)\\s*,?\\s+)?(?:(?:finish(?:\\s+(?:off|up))?|end|burn[\\s-]*out)\\s+with\\s+)?(?:an?\\s+)?" + N + "\\s+(?:" + PLAN_WT + "\\s+)?" + NOT_MOVE, "i").exec(s))) {  // R10-39: "Finish with 15 shrugs …" (Tom's real h11)
        if (/^\s*(?:\S+\s+){0,3}?1\s+(?:run|lap|loop|trip|length)s?\b/i.test(m[0] + s.slice(m[0].length, m[0].length + 8)) && /^1$/.test(m[1])) m = null;  // R10-39: "1 run around block, est 400m" is one run, no rep count (h19)
        else { reps = m[1]; end = m[0].length; at = 0; }                                                                  // a superset partner: "6 superman towel pull ups"
      } else if (!reps && gSets != null && (m = /^(\s*[a-z][a-z\s'\u2019-]*?[a-z]\s+)(\d+(?:\s*[-\u2013]\s*\d+)?)\s*$/i.exec(s))) {
        // R7-2: "Curls 12" (a name and its reps, split off "curls 12 and pushdowns 15"). R8-4 (27 Dec 2026): not on a hold,
        // a carry or cardio, where the count isn't reps: a hold's is its seconds ("Plank 45", "Wall sit 45", "Dead hang 30",
        // "Hollow hold 20"; 3-300); a carry's or a run's, row's, ride's or swim's ("Farmer carry 40", "Run 400", "Row 500",
        // "Bike 15") is a distance or calories, unread; so is a count of 100 or more. "Bent over row 12", "Rows 12", "Plank
        // jacks 20" and "Hanging leg raises 10" are still reps.
        var nm = m[1].trim(), nv = parseFloat(m[2]);
        if (/\b(?:(?:side\s+)?plank(?!\s+(?:jacks?|taps?|walks?|ups?|to)\b)|(?:dead\s+)?hang(?:s)?|hollow(?:\s+(?:body|hold|position))?|l[\s-]?sits?|wall\s+sits?|horse\s+stance|holds?|isometric)\s*$/i.test(nm)) {
          if (nv >= 3 && nv <= 300 && !/[-\u2013]/.test(m[2])) { reps = m[2]; unit = "s"; at = m[1].length; end = s.length; }
        } else if (!(nv >= 100) && !/^(?:(?:easy|steady|light|hard|fast)\s+)?(?:run|running|jog|jogging|sprints?|row|rowing|rower|erg|bike|biking|cycle|cycling|ride|swim|swimming|ski(?:\s*erg)?|walk|walking|sled(?:\s+\w+)?|(?:\w+\s+)?(?:carry|carries)|(?:farmer'?s?|suitcase|waiter'?s?)\s+walks?|assault\s+bike|air\s+bike|echo\s+bike)$/i.test(nm)) {
          reps = m[2]; at = m[1].length; end = s.length;
        }
      }
      // R9-20: a distance on a cardio or carry line ("Run 2 km easy", "Run 5k"), a carry with none ("Uneven farmers carries 3
      // rounds"), and cardio by time ("45 min easy hike or bike ride", "Bike 20 minutes easy", "30 min zone 2 cardio").
      var mins = "";
      var circuit = /\bAMRAP\b|\bEMOM\b|\bas\s+many\s+rounds\b|\btabata\b|\b(?:on|off)\b.*\b(?:on|off)\b/i.test(s);  // a circuit's or interval's own numbers
      if (!reps && !dist && !unit && !circuit && (PLAN_CARDIO.test(s) || PLAN_CARRY.test(s)) && (m = new RegExp("(\\d+(?:\\.\\d+)?)\\s*" + PLAN_DU + "(?!\\s*steps?\\b)", "i").exec(s))) {
        dist = m[1]; du = duOf(m[2]); if (at < 0) at = m.index; end = m.index + m[0].length;
      }
      if (!reps && !dist && !unit && PLAN_CARRY.test(s)) du = "m";
      // R10-1 (27 Dec 2026): a time in a rest clause (restOf of the clause holding it, clausesOf's split) is never the line's
      // minutes: "Pendlay row 5 sets, 3 minute rest", "Seated row 3 sets, 1-2 min break", "Bent over row 4 sets to failure.
      // Take 2-3 minutes resting between sets." are sets of reps (PLAN_CARDIO sees row / walking / bike in their names).
      function inRest(at0, len) {
        var a = 0, b = s.length, c, CL = new RegExp(CLAUSE.source, "ig");
        while ((c = CL.exec(s))) { if (!c[0].length) { CL.lastIndex++; continue; } if (c.index + c[0].length <= at0) a = c.index + c[0].length; else if (c.index >= at0 + len) { b = c.index; break; } }
        return restOf(s.slice(a, b)) > 0;
      }
      var MINS = /(\d+(?:\.\d+)?)(\s*[-–]\s*\d+(?:\.\d+)?)?\s*-?\s*(minutes?|mins?|hours?|hrs?)\b/ig;
      function minsAt() {
        MINS.lastIndex = 0;
        while ((m = MINS.exec(s))) if (!/\b(?:rest|resting|break|between|every|in|within|under)\s+(?:an?\s+)?(?:about\s+)?$/i.test(s.slice(0, m.index)) && !inRest(m.index, m[0].length)) return m;
        return null;
      }
      function takeMins(m) {
        var hr = /^h/i.test(m[3]) ? 60 : 1;
        mins = String(Math.round(parseFloat(m[1]) * hr)) + (m[2] ? "-" + Math.round(parseFloat(m[2].replace(/[^\d.]/g, "")) * hr) : "");
        if (at < 0) at = m.index; end = m.index + m[0].length;
      }
      if (!reps && !dist && !du && !unit && !circuit && PLAN_CARDIO.test(s) && !PLAN_HOLD.test(s) && !restLine(s) && (m = minsAt())) takeMins(m);  // "Take 10 minutes on the bike" is cardio (R9-1)
      if (!reps && !dist && !du && !mins) {  // a hold by its time alone: "Hollow hold 30 seconds", "45 second hollow hold" (not a rest, a run, an EMOM)
        var tm = new RegExp("(\\d+(?:\\s*[-–]\\s*\\d+)?)\\s*-?\\s*" + PLAN_TU, "ig");
        while ((m = tm.exec(s))) {
          var before = s.slice(0, m.index), clause = before.slice(Math.max(before.lastIndexOf(","), before.lastIndexOf(";"), before.search(/\.\s[^.]*$/)) + 1);
          var v = parseFloat(m[1]) * (/^m/i.test(m[2]) ? 60 : 1);
          // R4-9 (27 Dec 2026): a time followed by a rest with its own number ("Plank 3 sets 30 sec rest 60 sec") is the hold;
          // "30 sec rest" alone (or "rest between") is still the rest.
          var after = s.slice(m.index + m[0].length);
          // R7-30 (27 Dec 2026): "Max push ups in 1 minute", "Push ups AMRAP in 2 minutes": a max set in a time window, not
          // a hold of that length (no countdown, no "below plan" against 60 sec). A hold word keeps the hold.
          // R8-47: "sit ups" aren't a sit ("Max sit ups in 2 minutes" is reps; "Wall sit max hold in 2 minutes" a hold).
          if (/\b(?:in|within)\s+(?:under\s+)?(?:an?\s+)?$/i.test(before) && /\b(?:max(?:imum)?|AMRAP|as\s+many)\b/i.test(s) && !/\b(?:holds?|hangs?|sit(?![\s-]*ups?\b)|plank)\b/i.test(s)) continue;
          if (/[\d.:]$/.test(before) || v < 3 || v > 300 || /\b(?:rest|resting|break|between|spend|under|within|take|takes|every|pause|catch)\b/i.test(clause) ||
            (/^\s*(?:of\b|rest|break|off\b|on\b|between|each\s+rep)/i.test(after) && !/^\s*(?:rest(?:ing)?|breaks?)\s+(?:of\s+|for\s+)?\d/i.test(after))) continue;
          reps = m[1]; unit = m[2]; end = m.index + m[0].length; if (at < 0) at = m.index;
          break;
        }
      }
      // R10-27 (27 Dec 2026): minutes of foam rolling, stretching or mobility past a hold's 5 minutes ("Foam roll 10 minutes",
      // "Mobility flow 15 minutes") are minutes (MIN), not a reps card; a stretch hold ("Stretch 2 minutes each side") stays seconds.
      if (!reps && !dist && !du && !mins && !unit && !circuit && /\b(?:foam[\s-]*roll\w*|stretch\w*|mobility|yoga)\b/i.test(s) && !restLine(s) && (m = minsAt()) && parseFloat(m[1]) * (/^h/i.test(m[3]) ? 60 : 1) > 5) takeMins(m);
      if (!reps && !unit && /\bmax(?:imum)?\s+(?:time|hold)\b|\bhold\s+(?:it\s+)?(?:for\s+)?(?:as\s+long\s+as\s+(?:you\s+can|possible)|max(?:imum)?\s+time)\b/i.test(s)) unit = "s";  // R8-20: "Dead hang for max time, 2 sets": timed sets, no target
      // R9-18 (27 Dec 2026): a hold by its name with max, to-failure or "as long as you can" sets is timed, with no target:
      // "Dead hang 3 x max", "Wall sit 3 x max", "Plank 3 sets to failure", "Bodyweight rings hold 3 sets till failure";
      // "Plank to failure x 3" is 3 such sets (not 3 reps). "Push ups 3 x max" is still reps.
      if (!unit && !dist && !du && !mins && PLAN_HOLD.test(s.split(/[,(]|\d/)[0]) && /\bmax(?:imum)?\b|\bfailure\b|\bAMRAP\b|\bas\s+long\s+as\b/i.test(s)) {
        if (!sets && (m = /(?:failure|max(?:imum)?(?:\s+(?:time|hold|effort))?|as\s+long\s+as\s+(?:you\s+can|possible))\s*[x×]\s*(\d+)\b/i.exec(s)) && +m[1] >= 1 && +m[1] <= 10) { sets = +m[1]; reps = ""; }
        if (!reps) unit = "s";
      }
      var timed = !!unit;
      if (timed) { dist = ""; du = ""; mins = ""; }
      if (timed && /^m/i.test(unit)) reps = reps.split(/\s*[-–]\s*/).map(function (x) { return String(Math.round(parseFloat(x) * 60)); }).join("-");
      reps = reps.replace(/\s+/g, "");
      var own = sets;
      if (!sets && gSets) sets = gSets;
      // Each side: a hold anywhere on the line (as before); reps only beside Tom's numbers, in the same clause ("2x10 each
      // side", "3 sets of 15 on each side", "20 single leg calf raises on either leg"; not "jumping onto it from each side,"
      // or "…, then 10 swings with one KB on each arm"). "x30 (15 each side)" is 15 a side.
      var sides = false;
      // R9-37 (27 Dec 2026): on a hold, the side words count up to a "then" after Tom's numbers (Tom's real "Hold for as long
      // as you can for 4 rounds, then do each leg individually 2 more times": 4 holds, not 4 a side). R9-25: "/side" too.
      var scope = at >= 0 && (m = /\bthen\b/i.exec(s.slice(at))) ? s.slice(0, at + m.index) : s;
      if (dirSides) sides = true;  // R11-42
      else if (timed) sides = /\b(?:each|per|every|either)\s+(?:side|arm|leg)\b|\bboth sides\b|\/\s*(?:side|leg|arm)s?\b/i.test(scope);
      else if ((m = /\((\d+)\s+(?:each|per|a)\s+(?:side|arm|leg)\)/i.exec(s))) { reps = m[1]; sides = true; }
      else if (at >= 0) {
        var sd = /(\w+\s+)?(?:\b(?:each|per|every|either)\s+(?:side|arm|leg)\b|\bboth\s+sides\b|\/\s*(?:side|leg|arm)s?\b)/ig;  // R9-25: "3x10/side"
        while ((m = sd.exec(s))) if (m.index >= at && !/[,.;]/.test(s.slice(at, m.index)) && !/^(?:from|onto|into|in|with)\s/i.test(m[1] || "")) { sides = true; break; }
      }
      // R8-35 (27 Dec 2026): an extra AMRAP, max or to-failure set after Tom's planned sets is a row of its own: Luke's real
      // "Barbell back squat - 2x20 with barbell 1xAMRAP with 95lba" is 2 sets of 20, then 1 AMRAP set at 95 lb (3 rows; he
      // had to add the third), as are "Goblet squat 2x20, then 1 set to failure" and "Bench 3x8 plus a max set". Only the
      // planned sets are flagged above or below plan (planSets; amrapOf "extra"), and Tom's weight after the "2x20" goes on
      // the extra rows (exerciseLog's twLate), as before.
      // R9-8 (27 Dec 2026): up to two words between the count and "sets" ("then 2 AMRAP sets": 2 rows, not 1), and a back-off,
      // drop, bonus or extra set that isn't AMRAP ("Squat 3x5 plus 1 back-off set of 8": 4 rows, the 4th with no target).
      // R10-37 (27 Dec 2026): with or without "then / plus / and" and a count, past Tom's weight ("Bench 3x8, back-off set of
      // AMRAP at 60kg", "Bench press 3x8 @ 80kg, then 1 back-off set of 12"). R10-20: the extra set's own count is its rep
      // target (xReps: "then 1 back-off set of 12"), and a back-off or drop set (xDown) takes none of the working weight.
      var extra = 0, xReps = "", xDown = false, xt = end > 0 ? s.slice(end).replace(/^\s*(?:@\s*|at\s+|with\s+)?\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b/i, "") : "";
      // R11-32 (28 Dec 2026): also after another clause ("Back squat 3x5 at 185 lb, 2 min rest. Back-off set: 1x8 at 155 lb",
      // a back-off line groups() joins to the card above), with its own "set: 1x8" target; xAt: where that clause starts.
      var xbm = own && reps && end > 0 ? /(?:^|[,;.]|\bthen\b|\bplus\b|\band\b)\s*,?\s*(?:(?:then|plus|\+|and)\s+)?(?:(?:\d+|one|a|an)\s+(?:more|extra|bonus|back[\s-]?off|drop|burnout)|(?:extra|bonus|back[\s-]?off|drop|burnout))\s+sets?\b/i.exec(xt) : null;
      var xb = !!xbm, xAt = xbm ? s.length - xt.length + xbm.index : -1;
      if (own && reps && end > 0 && (xb || amrapOf(s, end) === "extra")) {
        var xm = /(?:\b(\d+)|\b(?:one|a|an))\s*(?:[x×]|(?:[\w-]+\s+){0,2}sets?\b)/i.exec(xbm && xbm.index > 0 ? xt.slice(xbm.index) : s.slice(end));
        extra = xm && xm[1] ? Math.min(5, +xm[1]) || 1 : 1;
        var xr = /\bsets?(?:\s*:\s*\d+\s*[x×]\s*|\s+(?:of\s+)?)(\d+(?:\s*[-–]\s*\d+)?)(?![\d.]|\s*(?:kgs?|kilos?|lbs?|pounds?|%|sec|secs?|seconds?|mins?|minutes?)\b)/i.exec(xt);
        if (xr && !AMRAP_RE.test(xt.slice(0, xr.index + xr[0].length))) xReps = xr[1].replace(/\s+/g, "");
        xDown = /\b(?:back[\s-]?off|drop)\s+sets?\b/i.test(xt);
      }
      var plan = reps || dist || mins;
      return { rows: Math.max(1, Math.min(10, (sets || 1) + extra)), sets: own, plan: plan, planSets: plan ? sets : 0, kind: timed ? "sec" : mins ? "min" : dist || du ? "dist" : "", du: du, sides: sides, end: reps ? end : 0, extra: extra, xReps: xReps, xDown: xDown, xAt: extra ? xAt : -1 };
    }
    // more (27 Dec 2026): {iv (an EMOM's timer parts, F18), wt (a weight carried from a heading, F13), ivBtn (the ▶ Start
    // button maker)}.
    function exerciseLog(fb, key, i, line, restS, name, markDone, lastEx, gSets, more) {
      more = more || {};
      var ex = (fb.ex = fb.ex || {})[i] = fb.ex[i] || {};
      var pl = planOf(line, gSets);
      var pain = field(fb, key, ["ex", i, "pain"], "Where, and what kind of pain?", 300, 1);
      pain.hidden = !ex.painOn && !ex.pain;
      // A plain safety line whenever the pain box is open (23 Dec 2026, from the app review). Neutral, not medical advice.
      var safe = h("p", { class: "fb-safe", hidden: pain.hidden, text: (opts.track || opts.custom || opts.free ? "Stop this exercise. " : "Stop this exercise and tell " + CO.title + " here (only " + CO.he + " sees it). ") + "If you have chest pain, feel dizzy or faint, or can't catch your breath, stop now and get medical help." });
      var pb = h("button", { type: "button", class: "fb-pain" + (pain.hidden ? "" : " on"), text: "⚠ Pain or discomfort", onclick: function () {
        pain.hidden = !pain.hidden; safe.hidden = pain.hidden; ex.painOn = !pain.hidden; if (pain.hidden) ex.pain = ""; pain.value = ex.pain || "";
        pb.classList.toggle("on", !pain.hidden); saveFb(key, fb); if (pain.onfill) pain.onfill(); if (!pain.hidden) pain.focus(); } });
      var did = field(fb, key, ["ex", i, "did"], "Notes (optional)", 300, 1);  // grows as you type (Luke, 22 Dec 2026)
      // R12-4 (28 Dec 2026): a pain or exercise note alone is something to send (anyDone), so Send's label says so as it is typed
      // (it stayed "Tick what you did first", though a tap sent).
      pain.onfill = did.onfill = function () { if (more.changed) more.changed(); };
      // "2 sets of chair dips to failure": 2 rows, no reps hint
      var nSets = pl.rows, repsHint = pl.plan;
      // R6-12 (27 Dec 2026): an AMRAP circuit with a time cap is logged and reported as rounds (amrapRounds).
      // R9-20 (27 Dec 2026): cardio by time logs minutes (MIN) and a distance its unit (M, KM, MI, YD, CAL), with no RIR.
      // R9-29, R9-40: an AMRAP's rounds (its own line, or an AMRAP block's first exercise) have no RIR either.
      if (more.rounds) { nSets = 1; repsHint = ""; }
      // R11-22 (28 Dec 2026): a one-line circuit ("Circuit, 3 rounds: 30 sec jumping jacks, 20 walking lunges, 10 burpees")
      // is logged as its rounds (one ROUNDS row, its count planned, no RIR) and reported "3 of 3 rounds"; it was 3 rows of
      // REPS + RIR and "Circuit | ✓, ✓, ✓ done".
      else if (pl.circ) { nSets = 1; repsHint = String(pl.sets); }
      var secs = pl.kind === "sec" ? "SEC" : more.rounds || pl.circ || amrapRounds(line, pl) ? "ROUNDS" : pl.kind === "min" ? "MIN" : pl.kind === "dist" ? String(pl.du || "m").toUpperCase() : "REPS", timed = secs === "SEC", sides = pl.sides;
      var noRir = !timed && secs !== "REPS";
      if (secs === "ROUNDS") ex.rounds = 1; else delete ex.rounds;
      if (pl.circ && !more.rounds) ex.roundsOf = pl.sets; else delete ex.roundsOf;  // R11-22
      ex.kind = timed ? (sides ? "each" : "sec") : secs === "MIN" ? "min" : secs !== "REPS" && secs !== "ROUNDS" ? (pl.du || "m") : "";
      if (!timed && sides) ex.side = 1; else delete ex.side;  // reps each side (F19): the report says so
      // R11-23 (28 Dec 2026): a draft's single time or distance ("— this week: 45 min") is a cardio card's target, as a weight
      // is a loaded card's (draftPlan); easy cardio is never above plan (ex.easy, rangeFlags).
      if (more.tagPlan && pl.plan && !pl.sets && (pl.kind === "min" ? more.tagPlan.k === "min" : pl.kind === "dist" && more.tagPlan.k === (pl.du || "m"))) { pl = Object.assign({}, pl, { plan: more.tagPlan.v }); repsHint = pl.plan; }
      if ((pl.kind === "min" || pl.kind === "dist") && EASY_CARDIO.test(untag(line))) ex.easy = 1; else delete ex.easy;
      ex.plan = pl.plan;  // Tom's reps or seconds ("6-8"), for the "above plan" flag
      ex.planSets = pl.planSets;  // how many sets the range is for ("2x20, then 1 set to failure": 2)
      // R10-3 (27 Dec 2026): an AMRAP block's rounds, logged on its first exercise, are never above or below that movement's
      // reps. R10-21: nor is a warm-up's or cool-down's time (a 7-minute warm-up isn't "worth a look").
      // R11-1 (28 Dec 2026): judged by the card's own name (and a line that starts with a warm-up / cool-down word), not by
      // words anywhere in the line: "Standing barbell overhead press, 2-3 warm up sets working up to a 5x5" stays a 5x5.
      if (more.rounds || noFlags(name || exName(line)) || WARMUP.test(String(line || "").replace(/^[A-H]\d\s+/, ""))) { ex.plan = ""; ex.planSets = 0; }
      ex.amrap = amrapOf(line, pl.end);  // 27 Dec 2026: AMRAP sets are never above/below plan
      // R12-15 (28 Dec 2026): a line that declares warm-up sets ("2-3 warm up sets working up to a 5x5"): rows logged past
      // the planned sets are warm-ups first, so the working sets are judged (rangeFlags), not the warm-ups.
      // R13-7: one narrower rule (warmOf), with the most warm-up sets the line allows; R13-1: the card's own rows (the planned
      // sets and its AMRAP or back-off rows) are never taken for warm-ups.
      var wn = warmOf(untag(line));
      // R15-7: ex.warmRows (the card's own rows) on every line, so a plain line's ramp-up rows past them are cut too.
      if (wn) ex.warm = wn; else delete ex.warm;
      ex.warmRows = pl.rows;
      var exSeen = JSON.stringify(ex);  // this exercise as this card last read or saved it
      var rows = ex.sets ? ex.sets : Array.apply(null, Array(nSets)).map(function () { return {}; });
      // Resume (28 Dec 2026): a log with fewer rows than the planned sets (saved by another reading of the line, or moved onto
      // this card) gets the missing rows, so ticking the rows it has never marks the exercise done before every planned set is.
      while (rows.length < nSets) rows.push({});
      var grid = h("div", { class: "st-grid" });
      var help = h("p", { class: "st-help", hidden: true, text: "RIR = reps in reserve: how many more good reps you could have done. 0 = that was your last rep, 2 = you had two left. Optional." });
      // R2-6 (27 Dec 2026): the log kept on the phone is read again and only this exercise (and the workout's first and last
      // set times) goes into it, so a card the page has since redrawn can't wipe sets saved by the card now on screen.
      var clock = false;  // the workout's clock was started again or cleared by this tap (clockOn, clockOff)
      function dayLog() { var l = key ? loadFb(key) : fb, o = { ex: Object.assign({}, l.ex) }; o.ex[i] = Object.assign({}, ex, { sets: rows }); return o; }
      function keep() {
        ex.sets = rows; if (typeof prior !== "undefined") notePr();
        if (!key) { saveFb(key, fb); return; }
        var cur = loadFb(key); cur.ex = cur.ex || {};
        cur.ex[i] = syncs(key) && cur.ex[i] ? merged(JSON.parse(exSeen), JSON.parse(JSON.stringify(ex)), cur.ex[i]) : ex; exSeen = JSON.stringify(ex);  // sync review 1: this card's changes only
        if (clock) { if (fb.t0) { cur.t0 = fb.t0; cur.t1 = fb.t1; } else { delete cur.t0; delete cur.t1; } clock = false; }
        else {
          if (fb.t0 && (!cur.t0 || (fb.t0 < cur.t0 && new Date(fb.t0).toDateString() === new Date(cur.t0).toDateString()))) cur.t0 = fb.t0;
          if (fb.t1 && (!cur.t1 || fb.t1 > cur.t1)) cur.t1 = fb.t1;
        }
        seen(fb);
        saveFb(key, cur);
        if (more.changed) more.changed();  // R5-11: the day's "N of M done"
        if (window.HMFLiving && HMFLiving.rowsChanged) try { HMFLiving.rowsChanged(name, rows, unit(), doneDay(fb), secs, more.raw || line, { card: (key || "") + "#" + i, src: more.src }); } catch (e) {}  // the living rank: a box fixed or a set unticked
      }
      // R11-17 (28 Dec 2026): each set row keeps the unit its weight was typed in (r.u); it is shown in the unit in use, so the
      // LB ⇄ KG switch converts it and never relabels it (85 lb reached Tom as "85 kg"). Rows from before keep the unit in use.
      function wShow(r, u) {
        var t = String(r.w || "").trim(), v = parseFloat(t); u = u || unit();
        if (!t || !r.u || r.u === u || !(v > 0)) return t;
        return u === "kg" ? String(Math.round(v * 0.45359 * 2) / 2) : String(Math.round(v * 2.20462));
      }
      function above(j, f) { for (var k = j - 1; k >= 0; k--) if (String(rows[k][f] || "").trim()) return f === "w" ? wShow(rows[k]) : String(rows[k][f]).trim(); return ""; }
      // Release B (23 Dec 2026): set 1 (and any set with nothing above it) shows last session's weight for that set, in
      // the unit now in use; ticking takes it. Weight only: reps keep Tom's current target. Skipped after a pain flag.
      // R3-6 (27 Dec 2026): "last time" and the best so far leave out the reports this log has already produced (and,
      // through latestReports, the ones they replaced), so "Send an update" isn't scored against the report it replaces.
      var hist = opts.history ? (opts.history() || []).filter(function (m) { return !ownReport(m, fb, more.day || ""); }) : null;
      var alias = (/^[A-H]\d\s+/.exec(name || "") || [""])[0] + oldName(more.raw || line);  // R11-43: Tom's line as written
      var lt = hist ? lastTime(hist, name, null, alias) : null;
      // R10-3: a block's rounds earn no badge for its first movement. R11-15 (28 Dec 2026): nor a card that logs minutes, a
      // distance (a carry's metres too) or rounds: a longer run or carry is no "PR … reps" (no First time either).
      var prior = hist && !more.rounds && !more.noPr && (secs === "REPS" || timed) ? best(hist, name, timed, alias) : null;
      var fromTest = prior && opts.assessed ? assessedBest(opts.assessed(), name, timed) : null;
      if (fromTest !== null) { prior.seen = true; prior.score = Math.max(prior.score, fromTest); if (fromTest > 0) prior.scored = true; }
      function rowScore(r) { var n = parseFloat(String(r.r || "").trim()), w = parseFloat(String(r.w || "").trim()) || 0;
        return setScore((r.u || unit()) === "kg" ? w * 2.2046 : w, n, timed); }  // R11-17: in the row's own unit
      // The one set this session that earns a badge: the best done set if it beats every earlier report ("PR"), or the
      // first done set when this exercise was never logged before ("First time"). Saved on the exercise for the report.
      function prNow() {
        if (!prior) return null;
        // R15-8 (28 Dec 2026): a warm-up, cool-down or loosening line (the lines the flags skip for their wording, noFlags) earns
        // no "First time" or PR: each new client's warm-up padded Tom's first-times count.
        if (noFlags(name || exName(line)) || WARMUP.test(String(line || "").replace(/^[A-H]\d\s+/, ""))) return null;
        // R15-12 (28 Dec 2026): a row the warm-up rule cuts (warmSplit, as rangeFlags) is no PR candidate (75 × 10 typed on row
        // 1 of the 5x5, the weight auto-filled, read "PR: 75 lb × 10" while the card judged it a warm-up).
        var wsp = warmSplit({ plan: ex.plan, planSets: ex.planSets, amrap: ex.amrap, warm: ex.warm, warmRows: ex.warmRows }, rows), wcut = wsp ? wsp.cut : [];
        var bi = -1, bs = 0, first = -1;
        rows.forEach(function (r, j) { if (!r.done) return; if (first < 0) first = j; if (wcut.indexOf(j) >= 0) return; var sc = rowScore(r); if (sc > bs) { bs = sc; bi = j; } });
        if (first < 0) return null;
        if (!prior.seen) return { j: first, kind: "first" };
        // R2-15 (27 Dec 2026): done before but never with a number (only ticks): nothing to beat, so no PR badge.
        if (!prior.scored) return null;
        // R8-26 (27 Dec 2026): no "New PR" toast, badge or report 🏆 while this exercise is below Tom's plan: Tom's report
        // card and both Progress tiles count none then (D48, isPr), so the client was congratulated on a PR nobody counted.
        if (rangeFlags({ plan: ex.plan, planSets: ex.planSets, amrap: ex.amrap, kind: ex.kind, easy: ex.easy, warm: ex.warm, warmRows: ex.warmRows, sets: rows }).below) return null;
        // R9-39 (27 Dec 2026): Tom's "25lb" shown as 11.5 kg, or "14kg" as 31 lb, done again exactly, is no PR.
        // R10-33 (27 Dec 2026): only across units. In the unit of the best so far, any higher score is a PR (350 → 355 lb, 170 →
        // 172.5 kg: R9-39's 1.5% margin hid them). In the other unit, the best's weight is converted and rounded as the grid
        // shows it (0.5 kg, 1 lb), and today's set must beat that (100 kg shown as 221 lb: none; 225 lb: a PR).
        var bar = prior.score, uNow = bi >= 0 && rows[bi].u ? rows[bi].u : unit();  // R11-17: the best set's own unit
        if (bi >= 0 && parseFloat(rows[bi].w) > 0 && !timed && prior.u && prior.u !== uNow && prior.w > 0) {
          var shown = uNow === "kg" ? Math.round(prior.w * 0.45359 * 2) / 2 * 2.2046 : Math.round(prior.w);
          bar = Math.max(bar, setScore(shown, prior.r, false));
        }
        if (bi >= 0 && bs > bar + 1e-9) { var r = rows[bi], u = uNow;
          return { j: bi, kind: "pr", text: timed ? String(r.r).trim() + " sec" : (parseFloat(r.w) > 0 ? String(r.w).trim() + " " + u + " × " + String(r.r).trim() : String(r.r).trim() + " reps") }; }
        return null;
      }
      // R12-13: every planned set done (the rows logged when they are more: warm-ups, an added set; else the planned sets).
      // R13-3 (28 Dec 2026): a set range ("2-3 sets of 8") is done at its lower count, as the report counts the PR then (the
      // toast never showed for a PR in 2 sets).
      function plannedDone() { var sr = /\b(\d+)\s*(?:[-–]|to)\s*\d+\s*(?:sets?\b|[x×]\s*\d)/i.exec(untag(line)), nMin = sr && +sr[1] > 0 && +sr[1] < ex.planSets ? +sr[1] : ex.planSets;
        var n = ex.planSets > 0 && rows.length <= ex.planSets + (pl.extra || 0) + (ex.amrap === "extra" ? 1 : 0) ? nMin : rows.length;
        return rows.filter(function (x) { return x.done; }).length >= n; }
      function notePr() { var p = prNow(); ex.pr = p ? { kind: p.kind, text: p.text || "" } : null; return p; }
      // Last time's weight for each set → [{v, u}] by place. R12-24 (28 Dec 2026): a group with no weight ("20, 20; 95 lb × 10")
      // keeps its places (null), so the 2x20 rows don't show the AMRAP set's 95. R12-2: each group in its own unit (R11-17 sends
      // "75 lb × 5, 5; 34 kg × 5, 5, 5"; it was all read as kg); a group with no unit takes the line's last stated one.
      var lastW = (function () {
        if (!lt || lt.pain || timed) return [];
        var t = String(lt.did || "").split(" · RIR")[0], out = [], lu = (t.match(/\b(?:kg|lb)\b/g) || ["lb"]).pop();
        if (/ × /.test(t)) t.split(/;\s*/).forEach(function (g) { var m = /^(\d+(?:\.\d+)?)\s*(lb|kg)?\s*×\s*(.+)$/.exec(g.trim());
          if (m) m[3].split(/,\s*/).forEach(function () { out.push({ v: parseFloat(m[1]), u: m[2] || lu }); });
          // R13-26 (28 Dec 2026): reports before 27 Dec 22:05 wrote an unweighted group as "bodyweight × 20, 20": no weight
          // either, so its sets keep their places too (they took the AMRAP set's 95 lb, then a false "PR: 95 lb × 20").
          else if ((m = /^bodyweight\s*×\s*(.+)$/.exec(g.trim()))) m[1].split(/,\s*/).forEach(function () { out.push(null); });
          else if (/^[\d✓][\d✓,\s]*(?:reps?)?$/.test(g.trim())) g.trim().replace(/\s*reps?$/, "").split(/,\s*/).forEach(function () { out.push(null); }); });
        else (t.match(/(\d+(?:\.\d+)?)\s*×\s*\d+/g) || []).forEach(function (x) { out.push({ v: parseFloat(x), u: lu }); });
        return out;
      })();
      function lastWeight(j) {  // in the unit shown right now (the LB ⇄ KG switch converts it)
        if (!lastW.length) return "";
        var w = lastW[Math.min(j, lastW.length - 1)], u = unit();
        if (!w) return "";  // R12-24: no weight that set last time
        return u === w.u ? String(w.v) : u === "kg" ? String(Math.round(w.v * 0.45359 * 2) / 2) : String(Math.round(w.v * 2.20462));
      }
      // F13 (27 Dec 2026): the weight Tom wrote is the target, set 1 on (before last time's): "with a 20kg dumbbell",
      // "@135", a heading's "put 135lb on the barbell". In the unit shown. Only when the line names one weight; an AMRAP
      // set's weight after the planned sets ("2x20 with barbell 1xAMRAP with 95lbs") is for the sets after them.
      // R11-32 (28 Dec 2026): a back-off or drop set's own weight after the working one ("3x5 at 185 lb, … Back-off set: 1x8
      // at 155 lb"): the working weight for the planned sets, the back-off weight for its rows.
      var xw = pl.xDown && pl.xAt > 0 ? { a: wtOf(String(line).slice(0, pl.xAt)), b: wtOf(String(line).slice(pl.xAt)) } : null;
      // R13-23 (28 Dec 2026): a back-off or drop weight under a main line with no weight of its own is the extra rows' only
      // ("Bench 3x8 / Drop sets: 2 x 10 at 60 lb" told the client to do the 3x8 at 60 lb too).
      var xOnly = !!(xw && !xw.a && xw.b && xw.b.n === 1);
      if (xw && !xOnly && !(xw.a && xw.a.n === 1 && xw.b && xw.b.n === 1)) xw = null;
      var tw = xOnly ? more.wt || null : (xw && xw.a) || wtOf(line) || more.wt || null, twLate = !!(tw && tw.at >= 0 && pl.end > 0 && tw.at >= pl.end && amrapOf(line, pl.end) === "extra" && more.wt !== tw);
      function convW(w) { var u = unit(); return w.u === u ? String(w.v) : u === "kg" ? String(Math.round(w.v * 0.45359 * 2) / 2) : String(Math.round(w.v * 2.20462)); }
      function tomWeight(j) {
        var u = unit(), conv = function (w) { return w.u === u ? String(w.v) : u === "kg" ? String(Math.round(w.v * 0.45359 * 2) / 2) : String(Math.round(w.v * 2.20462)); };
        // R10: a draft's weight is the planned sets' target; rows after them keep the line's own late weight or none.
        if (more.tagW) return j < (pl.planSets || nSets) ? conv(more.tagW) : twLate && tw && tw.n === 1 ? conv(tw) : "";
        if (!tw || tw.n !== 1 || (twLate && j < (pl.planSets || nSets))) return "";
        return conv(tw);
      }
      // R8-35 (27 Dec 2026): the extra AMRAP rows after Tom's planned sets (planOf counts them in pl.rows) show his weight
      // for them ("1xAMRAP with 95lba"), not the planned sets' weight above, and no rep target: as many as they can.
      var xFrom = pl.rows > (pl.planSets || 0) && pl.planSets > 0 && (ex.amrap === "extra" || pl.extra > 0) ? pl.planSets : 99;  // R9-8: a back-off set too
      // R10-20 (27 Dec 2026): a back-off or drop set takes none of the working weight (only Tom's own weight for it), and its
      // own count is its target ("then 1 back-off set of 12").
      // R15-11 (28 Dec 2026): on a line with warm-up sets (ex.warm, "2-3 warm up sets working up to a 5x5"), a row below a
      // warm-up shows Coach Tom's planned reps and the heaviest weight above, never the warm-up's (after 45×5 and 55×3 the
      // rows below showed 3 reps, so quick ticks logged the working sets as 3s: "Below plan" and a "hold" draft). A row
      // above is a warm-up when it lies past the card's own rows, misses the planned reps, or is lighter than the heaviest
      // row above. → null off such lines (the set above, as before), else {r, w}: the nearest working row's reps and weight.
      function warmHint(j) {
        if (!ex.warm || !(ex.planSets > 0) || j >= xFrom) return null;
        var b = String(repsHint || "").split(/[-–]/).map(Number).filter(function (n) { return n > 0; });
        if (!b.length) return null;
        var lo = Math.min.apply(null, b), hi = Math.max.apply(null, b), past = rows.length - Math.max(+ex.planSets || 0, +ex.warmRows || 0);
        var lbOf = function (r) { var v = parseFloat(String(r.w || "").trim()); return v > 0 ? (r.u === "kg" ? v * 2.2046 : v) : 0; };
        var top = 0, topK = -1, k, any = false, out = { r: "", w: "" };
        for (k = 0; k < j; k++) if (lbOf(rows[k]) > top) { top = lbOf(rows[k]); topK = k; }
        for (k = j - 1; k >= 0; k--) {
          var r = rows[k], n = parseFloat(String(r.r || "").trim()), w = lbOf(r);
          if (!(n > 0) && !w) continue;
          if (k < past || (n > 0 && (n < lo || n > hi)) || (w > 0 && w < top && k < topK)) { any = true; continue; }  // R16-2: only rows before the first top-weight row are warm-ups
          if (!out.r && n > 0) out.r = String(r.r).trim();
          if (!out.w && w > 0) out.w = wShow(r);
        }
        if (!any) return null;
        if (!out.w && topK >= 0) out.w = wShow(rows[topK]);
        return out;
      }
      function weightAbove(j) {
        if (j >= xFrom && pl.xDown && xw) return above(j, "w") && j > xFrom ? above(j, "w") : convW(xw.b);
        if (j >= xFrom && pl.xDown) return twLate ? tomWeight(j) : "";
        var wh = warmHint(j);
        if (wh) return wh.w || tomWeight(j) || lastWeight(j);
        return (j >= xFrom && twLate && tomWeight(j)) || above(j, "w") || tomWeight(j) || lastWeight(j);
      }
      // Like Hevy (Luke, 22 Dec 2026): each set shows the set above (weight, reps, RIR) and ticking takes it as is.
      function repsShown(j) { var wh = j >= xFrom ? null : warmHint(j); return j >= xFrom ? pl.xReps || "" : wh ? wh.r || repsHint : above(j, "r") || repsHint; }
      function repsFill(shown) { var m = /^(\d+)(?:\s*[-–]\s*\d+)?$/.exec(String(shown || "").trim()); return m ? m[1] : ""; }
      // R2-6: a countdown that ends after a redraw: fill in set j's seconds on the card on screen and tick it there. With no
      // such card on screen, the log kept on the phone takes the set and the page redraws.
      function liveSet(j, n) {
        var li = key ? liveRow(key, i) : null, sds = li ? li.querySelectorAll(".st-grid .sd") : [], b = sds[j];
        if (b) {
          var box = b.parentNode.querySelectorAll('.st-grid input[inputmode="numeric"]')[j];
          if (box && !String(box.value || "").trim()) { box.value = String(n); box.dispatchEvent(new Event("input", { bubbles: true })); }
          if (!b.classList.contains("on")) b.click();
          return;
        }
        if (!key) return;
        var cur = loadFb(key), e2 = (cur.ex = cur.ex || {})[i] = cur.ex[i] || {}, rs = e2.sets = e2.sets || rows.map(function () { return {}; });
        while (rs.length <= j) rs.push({});
        if (!String(rs[j].r || "").trim()) rs[j].r = String(n);
        rs[j].done = true;
        clockOn(cur, cur);
        saveFb(key, cur);
        if (opts.redraw) opts.redraw();
      }
      var refs = [];
      function hints() { refs.forEach(function (x, j) { if (!rows[j]) return; x.w.placeholder = weightAbove(j) || "–"; x.r.placeholder = repsShown(j) || "–";
        if (x.s && x.s.classList.contains("st-rir")) { x.s.options[0].text = above(j, "rir") || "–"; x.s.value = rows[j].rir || ""; x.s.classList.toggle("ph", !rows[j].rir); } }); }
      function draw() {
        var u = unit();
        refs.length = 0;  // R15-9 (28 Dec 2026): "− Remove set" leaves a row fewer; a stale ref past it made hints() throw on every tick
        grid.replaceChildren.apply(grid, [h("div", { class: "hd", text: "SET" }),
          h("div", { class: "hd" }, [h("button", { type: "button", "aria-label": "Switch pounds and kilograms", text: u.toUpperCase() + " ⇄", onclick: function () { setUnit(u === "lb" ? "kg" : "lb"); } })]),
          h("div", { class: "hd", text: sides ? secs + "/SIDE" : secs }),
          timed ? h("div", { class: "hd", text: "TIMER" }) : noRir ? h("div", { class: "hd", text: "" })
            : h("div", { class: "hd" }, ["RIR", h("button", { type: "button", class: "st-q", "aria-label": "What is RIR?", text: "?", onclick: function () { help.hidden = !help.hidden; } })]),
          h("div", { class: "hd", text: "" })].concat([].concat.apply([], rows.map(function (r, j) {
          var w = h("input", { type: "text", inputmode: "decimal", "aria-label": "Set " + (j + 1) + " weight", placeholder: weightAbove(j) || "–", maxlength: "6",
            oninput: function (e) { r.w = e.target.value; delete r.autoW; if (String(r.w || "").trim()) r.u = unit(); else delete r.u; keep(); hints(); } });  // R11-17; R13-22: typed now
          w.value = wShow(r, u);
          var rp = h("input", { type: "text", inputmode: "numeric", "aria-label": "Set " + (j + 1) + " " + secs.toLowerCase(), placeholder: repsShown(j) || "–", maxlength: "5",
            oninput: function (e) { r.r = e.target.value; delete r.autoR; keep(); hints(); } });  // R13-22: typed now
          rp.value = r.r || "";
          // RIR: one tap opens the phone's own picker (–, 0, 1, 2, 3, 4+). Luke, 24 Dec 2026: cycling through on each tap
          // (Release B) was fiddly. The empty choice shows the set above's RIR in grey, which ticking the set takes.
          var RIRS = ["", "0", "1", "2", "3", "4+"];
          var rir = h("select", { class: "st-rir", "aria-label": "Set " + (j + 1) + " reps in reserve", onchange: function (e) { r.rir = e.target.value; delete r.autoRir; keep(); hints(); } },
            RIRS.map(function (v) { return h("option", { value: v, text: v || above(j, "rir") || "–" }); }));
          rir.value = r.rir || ""; if (!r.rir) rir.classList.add("ph");
          refs[j] = { w: w, r: rp, s: rir, o: rir };
          // A timed set (Luke, 22 Dec 2026: "these arm planks need a countdown"): ▶ counts down this set's seconds (each
          // side in turn when the plan says so), then fills them in and ticks the set, which starts the rest.
          if (timed) rir = h("button", { type: "button", class: "st-go", "aria-label": "Start set " + (j + 1) + " countdown", text: "▶", onclick: function () {
            var n = parseInt(String(r.r || "").trim() || repsHint, 10);
            if (!(n > 0 && n <= 900)) { rp.focus(); return; }
            timer.work(n, name, sides, function () {
              // R2-6 (27 Dec 2026): a message or Tom opening the page can redraw it mid-countdown. Then this set row is off the
              // page, so the set goes to the same row on the card now on screen (as a tap there would), never this old one.
              if (!sd.isConnected) { liveSet(j, n); return; }
              if (!String(r.r || "").trim()) r.r = String(n); if (!r.done) sd.click(); else { keep(); draw(); } });
          } });
          var sd = h("button", { type: "button", class: "sd" + (r.done ? " on" : ""), "aria-pressed": r.done ? "true" : "false", "aria-label": "Set " + (j + 1) + " done", text: "✓", onclick: function () {
            pinScroll(sd);  // Luke, 26 Dec 2026: a set tick bounced him down the page; keep this exercise where it was on screen
            var was = prNow(), wasAll = plannedDone(); r.done = !r.done;
            if (r.done) dayStarted(key);  // 29 Dec 2026: the first tick of the day skips the reminder (daystart.js)
            if (r.done) {  // like Hevy: an empty box takes what it shows (the weight above, the planned reps)
              // R13-22 (28 Dec 2026): what the tick fills in is marked on the row (autoW, autoR, autoRir), so unticking can undo it.
              if (!String(r.w || "").trim() && weightAbove(j)) { r.w = weightAbove(j); r.u = unit(); r.autoW = 1; }  // R11-17
              // A range ("3x8-12", Luke 27 Dec 2026): a quick tick logged ✓ with no count, so Tom saw ticks and Progress
              // charted the weight as reps. It now takes the bottom of the range, shown in the box to change.
              var rangeFill = !String(r.r || "").trim() ? repsFill(repsShown(j)) : "";
              if (rangeFill) { r.r = rangeFill; r.autoR = 1; }
              if (!timed && !noRir && !r.rir && above(j, "rir")) { r.rir = above(j, "rir"); r.autoRir = 1; }
            } else {
              // R13-22 (28 Dec 2026): unticking clears only what the tick filled in (a typed value stays), so a set ticked by
              // mistake and unticked goes back to empty and isn't sent ("r.r || r.done" counted the 10 the tick had filled).
              if (r.autoW) { r.w = ""; delete r.u; }
              if (r.autoR) r.r = "";
              if (r.autoRir) r.rir = "";
            }
            if (!r.done) { delete r.autoW; delete r.autoR; delete r.autoRir; }
            clock = r.done ? clockOn(fb, dayLog()) : clockOff(fb, dayLog());  // the workout's minutes, for the share card (workoutcard.js)
            var now = notePr(); keep(); draw();
            // R12-13 (28 Dec 2026): a PR toast only once the planned sets are all done (a later set short of plan withdrew it,
            // R8-26), for the PR as it stands then; until then the row's PR badge only. First time stays on the first set.
            if (r.done && now && (now.kind === "first" ? now.j === j && (!was || was.j !== j || was.kind !== now.kind)
              : plannedDone() && (!wasAll || !was || was.j !== now.j || was.kind !== now.kind || was.text !== now.text)))
              { toast(now.kind === "first" ? "🆕 First time logged · " + shortName(name, 40) : "🏆 New PR · " + shortName(name, 40) + " · " + now.text);  // R11-26
                // The living rank (livingrank.js): a PR may be a new best (the best of the done sets): it asks the client, or counts a small one typed here.
                if (now.kind === "pr" && window.HMFLiving && HMFLiving.onSet) try { HMFLiving.onSet(name, rows, unit(), null, doneDay(fb), secs, more.raw || line, { card: (key || "") + "#" + i, src: more.src, grouped: more.grouped, tag: more.tag, next: more.next, prev: more.prev }); } catch (e) {} }
            else if (r.done && rangeFill && rangeFill !== repsShown(j) && !rangeTold) { rangeTold = true; toast("Logged " + rangeFill + (timed ? " sec" : " reps") + " · tap the number to change it"); }
            if (r.done) {
              // Luke, 25 Dec 2026: the final set row (as it stands now) of the day's last exercise ends the workout: no
              // rest timer, and one still running stops. An extra row added with "+ Add set" moves which row that is.
              var final = lastEx && j === rows.length - 1;
              if (rows.every(function (x) { return x.done; })) { markDone(); if (restS === -1 || final) timer.stop(); else timer.start(restS(), name); }
              else if (final) timer.stop();
              else if (restS !== -1) timer.start(restS(), name);
            }
          } });
          var pr = prNow(), badge = pr && pr.j === j ? h("span", { class: "st-pr" + (pr.kind === "first" ? " first" : ""), text: pr.kind === "first" ? "1ST" : "PR" }) : null;
          if (noRir) { rir = h("div", { class: "st-norir", "aria-hidden": "true" }); refs[j].s = null; }
          var cells = [h("div", { class: "sn" }, [String(j + 1), badge]), w, rp, rir, sd];
          if (r.done) cells.slice(1, 4).forEach(function (c) { c.classList.add("st-row-done"); });
          return cells;
        }))));
        hints();
      }
      draw();
      unitWatch.push(draw);
      // "− Remove set" (Luke, 26 Dec 2026: "accidentally added a set"): takes off the last row, only rows added past the
      // planned number, so the coach's sets always stay.
      var rm = h("button", { type: "button", class: "st-add st-rm", text: "− Remove set", onclick: function () {
        if (rows.length <= nSets) return; rows.pop(); keep(); draw(); rmShow(); } });
      function rmShow() { rm.hidden = rows.length <= nSets; rm.style.display = rm.hidden ? "none" : ""; }
      var add = h("button", { type: "button", class: "st-add", text: "+ Add set", onclick: function () { rows.push({}); keep(); draw(); rmShow(); } });
      rmShow();
      // EMOM / on-off intervals (F18, 27 Dec 2026): the ▶ Start button and the rounds done, in place of the set rows.
      var ivEl = null;
      if (more.iv && more.ivBtn) {
        var said = h("p", { class: "tp-iv-said", hidden: !ex.ivDone, role: "status" });
        var rin = h("input", { type: "text", inputmode: "numeric", maxlength: "3", "aria-label": "Rounds done", placeholder: "–", oninput: function (e) {
          var v = parseInt(e.target.value, 10), tm = parseInt(e.target.getAttribute("data-mins"), 10);  // data-mins: from a timer (R2-6)
          e.target.removeAttribute("data-mins");
          // R9-19 (27 Dec 2026): typed rounds with no timer are that many rounds' minutes (6 of 8 Tabata rounds: 3 min), not
          // the plan's whole length; a timer's minutes stay the timer's.
          var byTimer = tm > 0 || !!(ex.ivDone && ex.ivDone.timer);
          if (v >= 0 && v <= 99) ex.ivDone = { rounds: v, of: more.iv.n, mins: tm > 0 ? tm : byTimer ? ex.ivDone.mins : Math.round(v * more.iv.total / (more.iv.n || 1) / 60), timer: byTimer }; else delete ex.ivDone;
          if (tm > 0 && ex.ivDone) { clockOn(fb, fb, tm * 60000); }
          saveFb(key, fb); if (tm > 0 && ex.ivDone) show(ex.ivDone); if (more.changed) more.changed(); } });
        var show = function (r) { rin.value = String(r.rounds); said.hidden = false; said.textContent = "Done: " + r.rounds + " of " + r.of + " rounds" + (r.mins > 0 ? ", " + r.mins + " min" : "") + ". Change the number if it's off."; };
        if (ex.ivDone) show(ex.ivDone);
        ivEl = h("div", { class: "fb-ex-iv", style: "display:grid;gap:8px" }, [more.ivBtn(more.iv, i, show), h("label", { class: "tp-iv-row" }, ["Rounds done (of " + more.iv.n + ")", rin]), said]);
      }
      return h("div", { class: "fb-ex" }, [lt ? h("div", { class: "st-last" }, [h("b", { text: "LAST TIME · " + lt.date.toUpperCase() }), tickText(lt.did)]) : null].concat(ivEl ? [ivEl] : [grid, help, h("div", { class: "st-btns" }, [add, rm])], [did,
        seg(fb, key, ["ex", i, "effort"], ["Easy", "Normal", "Hard"], "How hard was it"), pb, safe, pain, videoRow(fb, key, i, name)]));
    }
    // --- Form-check videos (25 Dec 2026), only with opts.video (Tom's 1:1 clients) and never for a track workout ---
    var fvFirst = true;  // the one-line hint goes on the first exercise only, until they've added a video once
    function fvUsed() { try { return localStorage.getItem("hmf-fv-used") === "1"; } catch (e) { return false; } }
    // Videos filmed on another device (tracksync.js: ex.av, the ids of those that are up): they go with a report sent from here.
    function awayVids(ex) { return opts.video && !opts.track ? Object.keys(ex && ex.av || {}).filter(function (v) { return (ex.vids || []).indexOf(v) === -1; }) : []; }
    function sendVids(fb) { return opts.video && !opts.track ? Object.keys(fb.ex || {}).reduce(function (l, j) { return l.concat(awayVids(fb.ex[j])); }, allVids(fb)) : []; }
    function allVids(fb) {
      var out = []; Object.keys(fb.ex || {}).forEach(function (j) { (fb.ex[j].vids || []).forEach(function (v) { if (opts.video.meta(v)) out.push(v); }); });
      return out;
    }
    function fvLabel(m) {
      if (!m) return ["", ""];
      // One number from pick to sent (Luke, 25 Dec 2026): "Preparing · 12%" (being made smaller, 0-30%), "Sending · 55%"
      // (30-100%), "✓ Sent" once every piece is in. Luke: say "preparing", not "shrinking".
      if (m.state === "done") return ["✓ Sent", "ok"];
      if (m.state === "error") return ["! Failed", "err"];
      // On the small tile the number goes on its own line ("Preparing" / "12%"); read aloud as "Preparing · 12%".
      if (m.state === "shrink") return ["Preparing\n" + (m.pct || 0) + "%", "wait"];
      if (m.state === "wait" && navigator.onLine === false) return ["Waiting\n" + (m.pct || 30) + "%", "wait"];
      return ["Sending\n" + (m.pct || 30) + "%", m.state === "up" ? "" : "wait"];
    }
    // Under the tiles (25 Dec 2026): one quiet "Keep the app open until it says Sent." while any is preparing or sending,
    // and "Skip preparing · send the full video size" for one being prepared (made smaller); Luke 25 Dec: "full size" read like a trim option.
    function fvShrinkLine(el, m) { var on = !!(m && m.state === "shrink" && m.canFull); el.hidden = !on; }
    function fvBusy(m) { return !!(m && (m.state === "shrink" || m.state === "wait" || m.state === "up")); }
    // One listener for every tile on the page: progress updates the tiles in place (no redraw mid-workout).
    var fvHooked = false;
    function fvHook() {
      if (fvHooked || !opts.video) return; fvHooked = true;
      opts.video.onChange(function (m) {
        if (m.state === "error" && m.wk) fvErrs[m.wk + ":" + m.ex] = m.error;  // kept for the next redraw too
        if (m.state === "done" || m.state === "error" || m.state === "removed" || (m.pct || 0) % 5 === 0) setTimeout(refreshDays, 0);  // SENDING · 55%
        Array.prototype.forEach.call(document.querySelectorAll('[data-fv="' + m.vid + '"]'), function (el) {
          if (m.state === "removed") { el.remove(); return; }
          var st = el.querySelector(".fv-st"), lb = fvLabel(m);
          if (st) { st.textContent = lb[0]; st.className = "fv-st " + lb[1]; }
          if (m.thumb && !el.style.backgroundImage) el.style.backgroundImage = "url(" + m.thumb + ")";
          if (m.state === "error") { var er = el.parentNode && el.parentNode.parentNode && el.parentNode.parentNode.querySelector(".fv-err"); if (er) { er.hidden = false; er.textContent = m.error; } }
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-fv-shrink="' + m.vid + '"]'), function (el) { fvShrinkLine(el, m); });
        Array.prototype.forEach.call(document.querySelectorAll(".fv-shrinks"), function (el) { if (el._upd) el._upd(); });
      });
    }
    function videoRow(fb, key, i, name) {
      if (!opts.video || opts.track) return null;
      fvHook();
      // L is the live limits object (formvideo.js keeps it up to date with the script's latest answer).
      var ex = fb.ex[i], L = opts.video.limits, spot = key + ":" + i, box = h("div", { class: "fv-box" }), err = h("p", { class: "fv-err", hidden: true, role: "status" });
      function live() { return (ex.vids || []).filter(function (v) { return opts.video.meta(v); }); }  // ex.vids kept as is
      function showErr() { var t = fvErrs[spot] || ""; err.hidden = !t; err.textContent = t; }
      var hint = fvFirst && !fvUsed() ? h("p", { class: "fv-hint", text: "Want " + CO.title + " to check your form? Add a short video (optional)." }) : null;
      fvFirst = false;
      var row = h("div", { class: "fv-row" }), note = null;
      // A label round the file box: the surest way to open the phone's picker (gallery or camera) in a web view.
      // 25 Dec 2026: the page may have redrawn while the picker was open (this input is then off the page), so the answer
      // is saved to the log kept on the phone and shown by a fresh redraw, never only in these nodes.
      // Several at once (Luke, 25 Dec 2026): taken in order, as many as still fit this exercise and the report; each one
      // goes through the same checks, copy, trim sheet, preparing and queue, one after another.
      var input = h("input", { type: "file", accept: "video/*", multiple: true, class: "fv-file", oncancel: pickDone, onchange: function () {
        var picked = Array.prototype.slice.call(input.files || []); input.value = "";
        took(picked);
      } });
      function room() { return Math.max(0, Math.min(L.perEx - live().length, L.perReport - allVids(fb).length)); }
      // The clips picked (from the file box, or the iPhone app's own picker), in order.
      function took(picked, pre) {
        if (!picked.length) { pickDone(); return; }
        pickHold();
        var files = picked.slice(0, room());
        var over = picked.length > files.length ? (L.perEx - live().length <= L.perReport - allVids(fb).length
          ? "One exercise takes " + L.perEx + " videos at most." : "One report takes " + L.perReport + " videos at most.") : "";
        delete fvErrs[spot]; showErr(); input.disabled = true;
        var here = function () { return input.isConnected; }, added = 0, errs = pre ? [pre] : [], asIs = false;
        function one(k) {
          if (k >= files.length) return finish();
          var many = files.length > 1;
          addBtn.firstChild.textContent = many ? "Checking video " + (k + 1) + " of " + files.length + "…" : "Checking the video…";
          // The trim sheet (vtrim.js, 25 Dec 2026) opens once the video is checked; it sits over the page, so a redraw
          // underneath doesn't close it. "Use all as they are" skips the sheet for the rest (unless one is too long).
          var choose = window.HMFTrim ? function (blob, o) {
            if (asIs && !(o.dur > o.maxS + 0.5)) return { start: 0, end: o.dur };
            addBtn.firstChild.textContent = "Trimming…";
            return HMFTrim.open(blob, Object.assign({}, o, many ? { index: k, count: files.length } : {})).then(function (part) {
              if (part && part.all) asIs = true;
              return part;
            });
          } : null;
          return opts.video.add(files[k], { ex: i, name: name, wk: key, choose: choose }).then(function (m) {
            added++;
            try { localStorage.setItem("hmf-fv-used", "1"); } catch (e) {}
            if (here()) { ex.vids = (ex.vids || []).concat([m.vid]); saveFb(key, fb); if (hint) hint.hidden = true; draw(); input.disabled = true; }
            else {  // this page was redrawn meanwhile: the log kept on the phone takes it
              var cur = loadFb(key); cur.ex = cur.ex || {}; cur.ex[i] = cur.ex[i] || {};
              cur.ex[i].vids = (cur.ex[i].vids || []).concat([m.vid]); saveFb(key, cur);
            }
          }, function (e) {
            if (e && e.cancel) return;  // trim sheet closed with ✕: not that one
            errs.push((files.length > 1 ? "Video " + (k + 1) + ": " : "") + ((e && e.message) || "That video couldn't be added."));
          }).then(function () { return one(k + 1); });
        }
        function finish() {
          var msg = errs.join(" ");
          if (over) msg = (added ? "Added " + added + ". " : "") + over + (msg ? " " + msg : "");
          if (msg) fvErrs[spot] = msg;
          pickDone();
          if (here()) { showErr(); draw(); } else if (opts.redraw) opts.redraw();
        }
        one(0);
      }
      // In the iPhone app (build 9+, nativepick.js, 25 Dec 2026) a tap opens the app's own picker instead of the file box:
      // it hands over the clip as stored, without iOS's slow HEVC → H.264 conversion (the spinner on a 4K clip). If it
      // fails, this visit goes back to the file box (iOS opens that only from a tap, hence "tap again").
      var say = function (t) { addBtn.firstChild.textContent = t; };
      function nativePick() {
        var n = Math.min(3, room());
        if (!n) return;
        delete fvErrs[spot]; showErr(); input.disabled = true;
        HMFNativePick.pick({ max: n,
          onState: function (st) { pickHold(); say(st === "loading" ? "Downloading from iCloud…" : st === "reading" ? "Reading the video…" : "Getting the video…"); },
          onProgress: function (p) { say("Downloading from iCloud " + Math.round(p * 100) + "%"); } }).then(function (files) {
          input.disabled = false;
          var lost = (files.failed || []).map(function (x) { return "One video didn't come through (" + x.message + ")"; }).join(" ");
          if (!files.length) { if (lost) fvErrs[spot] = lost; pickDone(); showErr(); draw(); return; }
          took(files, lost);
        }, function () {
          input.disabled = false; nativeOff = true;
          fvErrs[spot] = "Tap Add form video again to choose it another way.";
          pickDone(); showErr(); draw();
        });
      }
      var addBtn = h("label", { class: "fv-add", onclick: function (e) {
        if (input.disabled) return;
        pickStart();
        if (nativeOff || !window.HMFNativePick || !HMFNativePick.available()) return;  // the label opens the file box
        e.preventDefault(); nativePick();
      } }, [h("span", { text: "🎥 Add form video" }), h("small", { text: "OPTIONAL" }), input]);
      // The kept log may name an uploaded video that this card, drawn before the upload ended, doesn't know of (tracksync.js mine()).
      function dropVid(v) { if (!key) return; var cur = loadFb(key), e = cur.ex && cur.ex[i]; if (e && e.av && e.av[v]) { delete e.av[v]; if (!Object.keys(e.av).length) delete e.av; saveFb(key, cur); } }
      function tile(v) {
        var m = opts.video.meta(v), lb = fvLabel(m);
        var t = h("div", { class: "fv-tile", "data-fv": v, role: "img", "aria-label": "Form video" + (m && m.dur ? ", " + Math.round(m.dur) + " seconds" : "") + ", " + lb[0].replace("\n", " · ") }, [
          h("span", { class: "fv-st " + lb[1], text: lb[0] }),
          h("button", { type: "button", class: "fv-x", "aria-label": "Remove this form video", onclick: function () {
            opts.video.remove(v); if (ex.av) delete ex.av[v]; ex.vids = (ex.vids || []).filter(function (x) { return x !== v; }); saveFb(key, fb); dropVid(v); delete fvErrs[spot]; showErr(); draw(); } }, [h("span", { text: "✕" })])]);
        if (m && m.thumb) t.style.backgroundImage = "url(" + m.thumb + ")";
        return t;
      }
      var shrinkBox = h("div", { class: "fv-shrinks" }), keepOpen = h("p", { class: "fv-shrink", text: "Switching apps pauses this. It picks up where it left off when you come back." });  // Luke, 25 Dec 2026: "keep the app open" sounded too strict
      shrinkBox._upd = function () {
        keepOpen.hidden = !live().some(function (v) { return fvBusy(opts.video.meta(v)); });
        // The phone app sending it (Luke-only for now, bgupload.js): leaving the app doesn't pause it.
        var t = !keepOpen.hidden && opts.video.away && opts.video.away(live()) ? "This keeps sending if you leave the app or lock the screen." : "Switching apps pauses this. It picks up where it left off when you come back.";
        if (keepOpen.textContent !== t) keepOpen.textContent = t;
      };
      function shrinkLine(v) {
        var many = live().length > 1, k = live().indexOf(v) + 1;
        var el = h("p", { class: "fv-shrink", "data-fv-shrink": v }, [h("button", { type: "button", class: "fv-full",
          text: many ? "Skip preparing video " + k + " · send the full video size (slower to send)" : "Skip preparing · send the full video size (slower to send)", onclick: function () { opts.video.full(v); } })]);
        fvShrinkLine(el, opts.video.meta(v));
        return el;
      }
      function draw() {
        var mine = live(), total = allVids(fb).length, full = mine.length >= L.perEx || total >= L.perReport;
        shrinkBox.replaceChildren.apply(shrinkBox, [keepOpen].concat(mine.map(shrinkLine))); shrinkBox._upd();
        input.disabled = full; addBtn.classList.toggle("off", full); addBtn.firstChild.textContent = mine.length ? "🎥 Add another" : "🎥 Add form video";
        addBtn.title = full ? (mine.length >= L.perEx ? L.perEx + " videos at most for one exercise" : L.perReport + " videos at most in one report") : "";
        row.replaceChildren.apply(row, mine.map(tile).concat([addBtn]));
        if (note) note.hidden = !mine.length;
      }
      note = h("p", { class: "fv-hint", text: "Up to " + (L.maxS >= 120 && L.maxS % 60 === 0 ? L.maxS / 60 + " minutes" : L.maxS + " seconds") + " each. Long videos are made smaller on your phone before sending. Only " + CO.title + " sees them. They're deleted after " + (L.keepDays || 30) + " days unless he keeps one to track your progress." });
      [hint, row, shrinkBox, err].forEach(function (c) { if (c) box.appendChild(c); });
      box.appendChild(note);
      draw(); showErr();
      return box;
    }
    function finish(fb, key, names, done, day) {
      if (opts.custom) return customFinish(fb, key, names, done, day);
      var msg = h("div", { class: "fb-msg", hidden: true });
      msg._fvRefresh = function () { sentLine(); };  // form-video upload progress, updated in place (index.html)
      // Offline (23 Dec 2026): the page keeps a report it couldn't send (reply.queued) and says so until it goes.
      var waiting = function () {
        if (!fb.queued || !opts.queued) return false;
        var q = opts.queued(fb.queued);
        if (q === "waiting") return true;
        if (q) { fb.sent_at = q; var sid = !fb.mid && fb.mcid && opts.sentId ? opts.sentId(fb.mcid) : ""; if (sid) fb.mid = sid; }  // it went: show it as sent; cancelled: as before. mid: an update from another device names it too
        delete fb.queued; saveFb(key, fb); return false;
      };
      // A workout track (Luke-only for now, private.js): the report is saved on this phone (and Luke's Mac), never sent to
      // Tom, so the button and the line under it say so.
      var tk = !!opts.track, own = tk || !!opts.free;  // v65 review M2: a free member's report is saved to their own log
      var sendTxt = own ? "Save workout" : "Send workout report to " + CO.title, againTxt = own ? "Save the changes" : "Send an update to " + CO.title;
      var sentLine = function () {
        if (waiting()) { msg.className = "fb-msg wait"; msg.hidden = false;
          var vq = opts.video && !opts.track ? allVids(fb) : [];
          var vp = vq.length && opts.video.pending(vq) ? opts.video.progress(vq) : null;
          var vAway = vp && opts.video.away && opts.video.away(vq);  // the phone app sends them (Luke-only for now, bgupload.js)
          msg.textContent = vp && navigator.onLine !== false ? (vp.shrinking ? "Preparing" : "Sending") + " your form video" + (vq.length > 1 ? "s" : "") + " · " + vp.pct + "%. " + (vAway
            ? "It keeps sending if you leave the app or lock the screen, and the report goes by itself once " + (vq.length > 1 ? "they're" : "it's") + " up and the app is open."
            : "Switching apps pauses it; it picks up when you come back, and the report goes by itself once " + (vq.length > 1 ? "they're" : "it's") + " up.")
            : fbOwn(fb) ? "Waiting to save — it goes to your workout log when you're back online. It's on the Progress tab."  // v65 review 4 L5, review 10
            : "Waiting to send — sends when you're back online. It's in your workout reports on the Progress tab."; return; }
        if (!fb.sent_at) return; var d = new Date(fb.sent_at); msg.className = "fb-msg ok"; msg.hidden = false;
        if (tk) { msg.textContent = "Saved · " + d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". It's in your workout reports on the Progress tab. Track workouts aren't sent to " + CO.title + "."; return; }
        if (fbOwn(fb)) { msg.textContent = "Saved to your log · " + d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". It's in your workout log on the Progress tab; change anything and save again."; return; }  // v65 review M2
        msg.textContent = "Sent to " + CO.title + " · " + d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". It's in your workout reports below; change anything and send an update."; };
      // R11-16 (28 Dec 2026): nothing to report yet (no exercise ticked, no set, note or pain typed): the button says "Tick what
      // you did first" and sends nothing; it was one tap from a report of all "not done" that Tom's week counted as a workout.
      var emptyTxt = "Tick what you did first";
      function anyDone() { return names.some(function (n, i) { var e = (fb.ex || {})[i]; return !!n && (exDid(done[i], e) || !!(e && (clean(e.did, 300) || clean(e.pain, 300)))); }); }
      var btn = h("button", { type: "button", class: "btn solid fb-send", text: anyDone() ? (fb.sent_at || fb.queued ? againTxt : sendTxt) : emptyTxt, onclick: function () {
        if (!anyDone()) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = "Tick each exercise you did (or log a set) first, then send."; return; }
        // R11-17: a weight sent without its unit kept (typed before rows kept one) keeps the unit it was sent in from now on.
        var nu = unit(); Object.keys(fb.ex || {}).forEach(function (k) { (fb.ex[k].sets || []).forEach(function (r) { if (r && String(r.w || "").trim() && !r.u) r.u = nu; }); });
        var text = reportText(fb, names, done, day);
        if (text.length > MAX_REPORT) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = "This report is a little long. Shorten a note or two and send again."; return; }
        btn.disabled = true; btn.textContent = own ? "Saving…" : "Sending…";  // v65 review 4 L5: a free member's report is saved
        // R3-8: an update says which report it replaces (the page drops it for a first send or when none is found).
        var was = fb.sent_at || fb.queued ? replacesId(fb, day) : "";
        opts.send(text, sendVids(fb), was).then(function (reply) {
          if (!reply || !reply.ok) throw new Error((reply && reply.error) || "");
          if (reply.queued) { fb.queued = reply.cid; fb.mcid = reply.cid; delete fb.mid; }
          else { fb.sent_at = new Date().toISOString(); delete fb.queued; delete fb.mcid; if (reply.message && reply.message.id) fb.mid = String(reply.message.id); else delete fb.mid; }
          // v65 review 10 L1: where it went (the script's answer; queued, where it's meant to go), kept with the report.
          fb.own = reply.queued ? !!opts.free : !!(reply.logged || (reply.message && /^l/.test(String(reply.message.id || ""))));
          saveFb(key, fb);
          if (opts.sent) opts.sent(reply);
          btn.disabled = false; btn.textContent = againTxt; sentLine(); if (shareEl) shareEl._upd();
        }).catch(function (e) {
          btn.disabled = false; btn.textContent = fb.sent_at || fb.queued ? againTxt : sendTxt;
          msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = (e && e.message) || "That didn't send. Check your connection and try again.";
        });
      } });
      sentLine();
      // "Share this workout" (25 Dec 2026, workoutcard.js): empty until HMF_FLAGS.shareCard allows it and the workout is done.
      var shareEl = window.HMFWorkoutCard ? HMFWorkoutCard.slot(h, key, function () { return { fb: fb, names: names, done: done, unit: unit(), track: opts.track || "", day: day }; }) : null;
      var finBox = h("div", { class: "fb-box" }, [h("p", { class: "fb-h", text: "HOW DID IT GO?" }),
        seg(fb, key, ["overall"], ["Too easy", "Just right", "Too hard"], "How did the workout go"),
        h("div", { style: "height:8px" }), field(fb, key, ["after"], tk || opts.custom || opts.free ? "Anything else to remember? What felt good, what didn't" : "Anything else for " + CO.name + "? What felt good, what didn't", 300, 2),  // v65 review 5
        h("p", { class: "note", style: "margin:8px 0", text: "Tick each exercise you did to log it. Everything here is optional." }), btn, msg, shareEl]);  // Preview/Copy removed (Luke, 22 Dec 2026: confusing for clients)
      finBox._share = shareEl;
      finBox._gate = function () { if (btn.disabled) return; var on = anyDone(); btn.textContent = on ? (fb.sent_at || fb.queued ? againTxt : sendTxt) : emptyTxt; if (on && /err/.test(msg.className) && /^Tick each/.test(msg.textContent)) msg.hidden = true; };  // R11-16
      return finBox;
    }
    // A custom workout's end (25 Dec 2026): "Send to Coach Tom" and "Save for me", which one leads set by opts.custom.primary.
    // Both keep it on the phone (opts.custom.save) for Progress; Send also sends it to Tom through the page's outbox.
    function customFinish(fb, key, names, done, day) {
      var c = opts.custom, msg = h("div", { class: "fb-msg", hidden: true }), saveBtn, sendBtn;
      var at = function (iso) { var d = new Date(iso); return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
      function waiting() {
        if (!fb.queued || !c.queued) return false;
        var q = c.queued(fb.queued);
        if (q === "waiting") return true;
        if (q) { fb.sent_at = q; var sid = !fb.mid && fb.mcid && opts.sentId ? opts.sentId(fb.mcid) : ""; if (sid) fb.mid = sid; }  // as finish() does
        delete fb.queued; saveFb(key, fb); return false;
      }
      function line() {
        var said = [];
        if (waiting()) said.push("Waiting to send to " + CO.title + " — it goes when you're back online.");
        else if (fb.sent_at) said.push("Sent to " + CO.title + " · " + at(fb.sent_at) + ", marked as your own workout.");
        if (fb.saved_at && !fb.sent_at && !fb.queued) said.push("Saved for you · " + at(fb.saved_at) + ". It's on the Progress tab; nothing was sent.");
        msg.className = "fb-msg ok"; msg.hidden = !said.length; msg.textContent = said.join(" ");
        if (saveBtn) saveBtn.textContent = fb.saved_at ? "Save the changes for me" : "Save for me";
        if (sendBtn) sendBtn.textContent = fb.sent_at || fb.queued ? "Send an update to " + CO.title : "Send to " + CO.title;
      }
      // Sent to Tom it starts with the "⚠️ CUSTOM WORKOUT" line, so the script counts it as a plain message (2,000 at most);
      // saved for themselves it never leaves the phone and Mac, so it gets a report's room.
      function text(toCoach) {
        var t = reportText(fb, names, done, day);
        if (t.length > (toCoach ? MAX_MSG : MAX_REPORT)) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = "This report is a little long. Shorten a note or two and try again."; return ""; }
        return t;
      }
      function fail(btn, e) { btn.disabled = false; line(); msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = (e && e.message) || "That didn't go through. Try again."; }
      saveBtn = h("button", { type: "button", class: "cw-btn" + (c.primary === "save" || !c.coach ? " main" : ""), onclick: function () {
        var t = text(); if (!t) return;
        saveBtn.disabled = true; saveBtn.textContent = "Saving…";
        Promise.resolve(c.save(t, false)).then(function (r) {
          if (!r || !r.ok) throw new Error("");
          fb.saved_at = new Date().toISOString(); saveFb(key, fb); saveBtn.disabled = false; line(); if (c.saved) c.saved();
        }).catch(function (e) { fail(saveBtn, e); });
      } });
      sendBtn = c.coach ? h("button", { type: "button", class: "cw-btn" + (c.primary === "save" ? "" : " main"), onclick: function () {
        var t = text(true); if (!t) return;
        sendBtn.disabled = true; sendBtn.textContent = "Sending…";
        var was = fb.sent_at || fb.queued ? replacesId(fb, day) : "";  // R3-8 (private.js passes it on once it takes it)
        c.coach(t, was).then(function (reply) {
          if (!reply || !reply.ok) throw new Error((reply && reply.error) || "");
          if (reply.queued) { fb.queued = reply.cid; fb.mcid = reply.cid; delete fb.mid; }
          else { fb.sent_at = new Date().toISOString(); delete fb.queued; delete fb.mcid; if (reply.message && reply.message.id) fb.mid = String(reply.message.id); else delete fb.mid; }
          saveFb(key, fb); sendBtn.disabled = false; line();
          if (c.sent) c.sent(reply);
        }).catch(function (e) { fail(sendBtn, e); });
      } }) : null;
      line();
      var btns = c.primary === "save" ? [saveBtn, sendBtn] : [sendBtn, saveBtn];
      return h("div", { class: "fb-box" }, [h("p", { class: "fb-h" }, ["HOW DID IT GO? ", h("small", { text: "· optional" })]),
        seg(fb, key, ["overall"], ["Too easy", "Just right", "Too hard"], "How did the workout go"),
        h("div", { style: "height:8px" }), field(fb, key, ["after"], "Anything else to remember? What felt good, what didn't", 300, 2),
        h("p", { class: "note", style: "margin:8px 0" }, ["Your own workout: it never counts toward " + CO.poss(CO.title) + " plan. Skip it any week and nothing nags you."]),
        h("div", { class: "cw-btns" }, btns.filter(Boolean)), msg]);
    }
    // AMRAP (as many reps as possible; Luke, 27 Dec 2026): a set Tom wrote as AMRAP / a max set / to failure is never
    // above or below plan, whatever the reps. How Tom writes it: "2x20 with barbell 1xAMRAP with 95lb", "5 sets till
    // failure", "2 sets of chair dips to complete failure". planEnd = where his "2x20" ends in the line (0: none).
    // Returns "all" (every set: no flag for the exercise), "last" (the last planned set), "extra" (only sets after the
    // planned ones, already left out) or "" (none).
    var AMRAP_RE = /AMRAP\b|\b\d+\s*(?:sets?\s*)?[x×]\s*(?:max|failure)\b|\bmax(?:imum)?\s+(?:set|reps?|effort)\b|\bmax\s+out\b|\b(?:to|till|til|until|will)\s+(?:complete\s+|total\s+|full\s+)?failure\b|\bas\s+many\s+(?:reps\s+)?as\s+(?:possible|you\s+can)\b/i;
    // R6-12 (27 Dec 2026): an AMRAP circuit with a time cap and no sets of its own ("Finish with an AMRAP in 10 minutes: 5
    // push ups, 10 air squats, 15 sit ups", "12 minute AMRAP: …"): the number they log is rounds, and Tom's report says
    // "4 rounds", not "4 reps". ("Push ups 3xAMRAP" is still sets of reps.)
    // R7-29 (27 Dec 2026): the cap sits by the word AMRAP ("AMRAP in 10 minutes", "12 minute AMRAP") and a circuit follows
    // it (":", "-", "of", or ", 5 …"), so a rest time ("Burpees AMRAP, rest 2 minutes") or one exercise in a time window
    // ("Push ups AMRAP in 2 minutes") is reps.
    // R8-43 (27 Dec 2026): R7-29 asked for ":", "-", "of" or ", 5" after the cap, so common circuit wordings read as reps:
    // the cap in brackets ("AMRAP (10 min): …"), a circuit after a full stop, "with" and a count, or a count ("12 min AMRAP. 5 pull ups",
    // "… AMRAP with 5 pull ups", "AMRAP in 10 minutes 5 pull ups …") and a header line alone ("15 minute AMRAP", its
    // exercises below). Still reps: a rest after the cap ("…, rest 60 seconds"), one exercise in a time window ("Push ups
    // AMRAP in 2 minutes"; an exercise named before the cap with nothing after it).
    function amrapRounds(line, pl) {
      var s = (typeof untag === "function" ? untag(line) : String(line == null ? "" : line)); pl = pl || planOf(s);
      // R9-8 (27 Dec 2026): "As many rounds as possible in 12 minutes: …" and a bare "AMRAP 10: …" are rounds too; "10 minute
      // AMRAP of burpees" (one exercise after "of") is reps.
      var cap = /\bAMRAP\s*(?:\(\s*)?(?:in\s+|for\s+)?(?:under\s+)?\d+\s*-?\s*(?:minutes?|mins?)\b\s*\)?|\b\d+\s*-?\s*(?:minutes?|mins?)\s+AMRAP\b|\bas\s+many\s+rounds\s+as\s+possible(?:\s+in\s+\d+\s*-?\s*(?:minutes?|mins?)\b)?|\bAMRAP\s+\d+(?=\s*:)/i.exec(s);
      if (!cap || pl.sets || pl.plan) return false;
      var after = s.slice(cap.index + cap[0].length), before = s.slice(0, cap.index);
      if (/^\s*,?\s*(?:then\s+)?(?:rest|resting|break)\b/i.test(after)) return false;
      if (/^\s*of\b/i.test(after)) return /,|;|\+|\band\b|\d/.test(after);
      if (/^\s*(?:[:\-\u2013.(]|with\s+\d|,?\s*\d)/i.test(after)) return true;
      return !after.replace(/[\s.!]+/g, "") && !before.replace(/^\s*(?:(?:then|next|now|lastly|finally|and|finish(?:\s+(?:off|up))?(?:\s+with)?|do|go\s+into|hit)\s*,?\s*)*(?:an?\s+)?/i, "").trim();
    }
    function amrapOf(line, planEnd) {
      var s = (typeof untag === "function" ? untag(line) : String(line == null ? "" : line)), m = AMRAP_RE.exec(s);
      if (!m) return "";
      if (/\b(?:last|final)\s+set\b/i.test(s)) return "last";
      // After the "2x20", a set count of its own ("1xAMRAP", "then 1 set to failure", "plus a max set") = an extra set.
      if (planEnd > 0 && m.index >= planEnd &&
        /\bthen\b|\bplus\b|\+|(?:\b\d+|\b(?:one|a|an))\s*(?:[x×]|(?:more\s+|extra\s+|max\s+)?sets?\b)|\b(?:back[\s-]?off|drop|burnout|bonus|extra)\s+sets?\b/i.test(s.slice(planEnd, m.index + m[0].length))) return "extra";  // R10-37: "…, back-off set of AMRAP"
      return "all";
    }
    // Outside Tom's range (Luke, 22 Dec 2026: "he said 6 to 8, I actually did 10 to 12"; and below it too), for reps
    // and seconds: {above: "did 10–12, plan 6–8 reps", below: "did 4–5, plan 6–8 reps"}, each only when it happened.
    // Above / below plan as Tom sees it (27 Dec 2026, after D25): reports keep the flag text written when they were logged,
    // and reports from before the AMRAP fix carry stale ones ("Below plan: did 9, plan 20" on "2x20 with barbell 1xAMRAP",
    // the AMRAP set itself). When the report's exercise name is Tom's line (it usually is: "Barbell back squat - 2x20 with
    // barbell 1xAMRAP with 95lba"), the flags are worked out again from the reported sets with today's rules (planOf,
    // amrapOf, rangeFlags), so an extra AMRAP set or an all-out exercise is never flagged. → {above, below}, or null when
    // the name has no plan in it (or the sets have no counts): then the stored text stands. The report card, Needs a look
    // (reportItems) and Their training (weekview.js, through read) all use it.
    // R13-27 (28 Dec 2026): line, when the reader has the plan the report was sent on (lineOf): Tom's line for the item, so a
    // flag stored by an older page (a name with no sets, "Standing barbell overhead press", or one that lost its "last set
    // AMRAP", R15-6) is worked out again by today's rules on the whole line.
    function liveFlags(name, did, line) {
      var nm = String(name || "").replace(/^[A-H]\d\s+/, ""), d = String(did || "");
      if (!nm || !d || d === "not done" || d === "done") return null;
      if (noFlags(exName(nm)) || WARMUP.test(nm)) return { above: "", below: "" };  // by the item's own name first
      var ln = line ? untag(String(line)).replace(/^\s*[A-H]\d\s*[.:)\-]?\s+/, "").trim() : "";
      if (ln) nm = ln;
      // R1-24 (27 Dec 2026): a name cut short for the report ("…", exerciseList keeps 57 letters of a longer one) has lost
      // part of Tom's line ("x30 (15 each side)" lost "(15 each side)" and read as 30 reps), so the stored flag stands.
      if (/(?:…|\.\.\.)\s*$/.test(nm)) return null;
      var pl = planOf(nm), amrap = amrapOf(nm, pl.end);
      if (amrap === "all") return { above: "", below: "" };
      // R10-3, R10-21 (27 Dec 2026): rounds (an AMRAP block's, on its first movement) and a warm-up's or cool-down's time are
      // never above or below plan, on reports already sent too.
      if (/\brounds?\b/.test(d.split(" · RIR")[0]) || noFlags(exName(nm)) || WARMUP.test(nm)) return { above: "", below: "" };  // R11-1: by its name
      if (typeof ivOf === "function" && ivOf(nm)) return { above: "", below: "" };  // R13-27: an interval card ("1 minute on 1 minute off") runs its own timer, rounds not reps
      if (!pl.plan) return null;
      var reps = plainNums(d);
      if (!reps.length) return null;
      // R12-15 (28 Dec 2026): a line that declares warm-up sets: its warm-up rows by their weights (setList), as rangeFlags.
      // R15-20 (28 Dec 2026): a set ticked with no reps ("45 lb × 20, ✓; 95 lb × 9") keeps its place, as the card keeps it, so
      // the AMRAP set after the planned sets isn't read as a planned one ("Below plan: did 9, plan 20 reps").
      // Each token keeps its group's weight ("45 lb × 5; 75 lb × 5, ✓, 5"), so the warm-up rule still reads the weights.
      var tk = [], tw = [];
      if (/✓/.test(d.split(" · RIR")[0])) d.split(" · RIR")[0].split(/;\s*/).forEach(function (gr) {
        var gm = /^\s*(\d+(?:\.\d+)?)\s*(?:lb|kg)\s*×\s*(.*)$/.exec(gr), body = gm ? gm[2] : gr;
        body.split(/,/).map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t) { tk.push(t); tw.push(gm ? gm[1] : ""); }); });
      var wl = setList(d), useTk = tk.length && tk.every(function (t) { return /^(?:\d+(?:\.\d+)?|✓)(?:\s*(?:reps?|sec|min))?(?:\s+each\s+side)?$/.test(t); });
      if (useTk) { reps = tk.map(function (t) { return /✓/.test(t) ? "" : parseFloat(t); }); wl = tw.map(function (w) { return { w: w }; }); }
      var warm = warmOf(nm);  // R13-7: the one rule; R13-1: the card's own rows (pl.rows); R15-7: plain lines too
      var f = rangeFlags({ plan: pl.plan, planSets: pl.planSets, amrap: amrap, kind: pl.kind, du: pl.du, easy: EASY_CARDIO.test(nm) ? 1 : 0, warm: warm, warmRows: pl.rows,
        sets: reps.map(function (n, j) { return { r: String(n), w: wl.length === reps.length ? String(wl[j].w || "") : "" }; }) });
      return { above: f.above || "", below: f.below || "" };
    }
    // R15-7, R15-12 (28 Dec 2026): the rows of a card the warm-up rule (warmRows) cuts, for rangeFlags and prNow alike. A line
    // that declares warm-ups (ex.warm): as R12-15 to R14-18. A plain line: only leading rows lighter than the working weight
    // past the card's own rows (ex.warmRows: its planned, AMRAP and back-off rows). Rows with no reps aren't sets; an empty
    // weight box is the weight above. → {cut: the cut rows' places in sets, left: the rows judged} or null (nothing changes).
    function warmSplit(ex, sets) {
      var bounds = String(ex.plan || "").split(/[-–]/).map(Number).filter(function (n) { return n > 0; });
      if (!(ex.planSets > 0) || !bounds.length) return null;
      var nPlan = ex.planSets - (ex.amrap === "last" ? 1 : 0), wl = 0, idx = [], filled = [];
      (sets || []).forEach(function (r, j) { if (!(parseFloat(String(r.r || "").trim()) > 0)) return;
        var w = parseFloat(String(r.w || "").trim()); if (w > 0) wl = r.u === "kg" ? w * 2.2046 : w; idx.push(j); filled.push({ r: r.r, lw: wl }); });
      var own = Math.max(ex.planSets, +ex.warmRows || 0);
      if (!ex.warm && filled.length <= own) return null;
      var cut = warmRows(filled.map(function (x) { return { r: parseFloat(x.r), w: x.lw }; }), nPlan, own, Math.min.apply(null, bounds), Math.max.apply(null, bounds), !ex.warm);
      if (ex.warm ? !(cut > 0 || filled.length > own) : !(cut > 0)) return null;
      return { cut: idx.slice(0, cut), left: filled.slice(cut) };
    }
    function rangeFlags(ex) {
      if (ex.amrap === "all") return {};
      var bounds = String(ex.plan || "").split(/[-–]/).map(Number).filter(function (n) { return n > 0; });
      // Only Tom's planned sets count (Luke, 26 Dec 2026): "2x20 with the bar, then a max set at 95" read the max set of 9
      // as "Below plan: did 9, plan 20". Extra sets (a max set, a bonus set) are never above or below plan; nor is a
      // planned last set written as AMRAP ("3x10, last set AMRAP": the first 2 count).
      var nPlan = ex.planSets > 0 ? ex.planSets - (ex.amrap === "last" ? 1 : 0) : 0, rows0 = ex.sets || [];
      // R12-15 (28 Dec 2026): a line that declares warm-up sets (ex.warm: "2-3 warm up sets working up to a 5x5"): its
      // warm-up rows aren't judged ("45 lb × 5; 55 lb × 3; 75 lb × 5, 5, 5, 5, 5" on a 5x5 read "Below plan: did 3").
      // R14-1, R14-2, R14-18 (28 Dec 2026): which rows are warm-ups is the one rule, warmRows (below), the same for liveFlags
      // and Draft next week. Rows with no reps aren't sets; an empty weight box is the weight above.
      // R15-7: a plain line too, on the rows past the card's own only (warmSplit, below).
      var ws = typeof warmSplit === "function" ? warmSplit(ex, rows0) : null;  // (a test that lifts rangeFlags out alone still runs)
      if (ws) rows0 = ws.left;
      var vals = (ex.planSets > 0 ? rows0.slice(0, nPlan) : rows0).map(function (r) { return parseFloat(String(r.r || "").trim()); }).filter(function (n) { return n > 0; });
      if (!bounds.length || !vals.length) return {};
      var top = Math.max.apply(null, bounds), bottom = Math.min.apply(null, bounds), plan = ex.plan.replace(/-/g, "–") + (ex.kind === "min" ? " min" : ex.kind === "dist" ? " " + (ex.du || "m") : /^(?:m|km|mi|yd|cal)$/.test(ex.kind || "") ? " " + ex.kind : ex.kind ? " sec" : " reps");
      function span(list) { var hi = Math.max.apply(null, list), lo = Math.min.apply(null, list); return "did " + (lo === hi ? hi : lo + "–" + hi) + ", plan " + plan; }
      var up = vals.filter(function (n) { return n > top; }), down = vals.filter(function (n) { return n < bottom; });
      // R11-23 (28 Dec 2026): minutes or a distance: never above plan on easy cardio (ex.easy), and on other cardio only past
      // half again as much ("Easy run 30 min" done in 42 was flagged to Tom); below plan as before.
      if (ex.kind === "min" || ex.kind === "dist" || /^(?:m|km|mi|yd|cal)$/.test(ex.kind || "")) up = ex.easy ? [] : up.filter(function (n) { return n > top * 1.5; });
      return { above: up.length ? span(up) : "", below: down.length ? span(down) : "" };
    }
    // The message Tom gets. Plain text, so it reads fine anywhere; report() draws it as a card.
    // The header's date is the day the workout was done (27 Dec 2026): the first set ticked (fb.t0), else today. A Saturday
    // workout sent on Sunday reads "Sat, Dec 26", so Tom's rest days, "last time" and Progress land on the right day. Same
    // format as ever ("📋 WORKOUT REPORT · Tue, Dec 22 · …"): own_log.py, the Progress charts and Code.gs read it.
    // day (the plan day's name): a log started by a stray tap before 31 Dec 2026 (clockOn): its last set on that very
    // weekday, days after a first set on another, is the day it was done.
    function doneDay(fb, day) {
      var now = new Date(), t0 = fb && +fb.t0 ? new Date(+fb.t0) : null, t1 = fb && +fb.t1 ? new Date(+fb.t1) : null;
      var dw = day ? ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(String(day).slice(0, 3).toLowerCase()) : -1;
      if (dw >= 0 && t0 && t1 && t1 <= now && t1 - t0 > 12 * 3600000 && t1.getDay() === dw && t0.getDay() !== dw) t0 = t1;
      return t0 && !isNaN(t0) && t0 <= now && now - t0 < 14 * 86400000 ? t0 : now;
    }
    // The report's first line ("📋 WORKOUT REPORT · Mon, Dec 28 · Monday's plan"), as reportHead() reads it back.
    function reportFirst(fb, day) { return reportText(fb, [], [], day).split("\n")[opts.custom ? 1 : 0]; }
    // R3-6, R3-8 (27 Dec 2026): the reports this log has already produced. By id: the one this phone last sent (fb.mid,
    // the script's id; fb.mcid, the outbox's id while it waited, and the script's id it got once it went, opts.sentId).
    // Else (sent before this, or from another device) the same first line, sent once this log began (fb.t0, 2 minutes'
    // grace for the phone's clock): a log is one plan day of one week, so a report with its first line since then is it.
    // R4-1 (27 Dec 2026): a log that has an id goes by its id only. A cooldown pack's report has the same first line as
    // the day's plan report ("… · Sunday's plan"), so the first-line match let a plan update replace the pack's report.
    function ownReport(m, fb, day) {
      if (!m || m.from !== "client" || !fb) return false;
      var ids = [fb.mid, fb.mcid, fb.mcid && opts.sentId ? opts.sentId(fb.mcid) : ""].filter(Boolean);
      if (ids.length) return !!m.id && ids.indexOf(String(m.id)) !== -1;
      var t0 = +fb.t0 || 0, t = Date.parse(m.at);
      return t0 > 0 && !isNaN(t) && t >= t0 - 120000 && [fb, Object.assign({}, fb, { t1: 0 })].some(function (f) { return reportHead(m) === (opts.custom ? "custom|" : "") + reportFirst(f, day); });  // t1: 0 = its heading before 31 Dec's rule (doneDay)
    }
    // The id "Send an update" sends as "replaces": this log's newest report in the history (a report still waiting in the
    // outbox has the outbox's id; index.html swaps it for the script's id when it goes). "" when there's none.
    function replacesId(fb, day) {
      var hs = opts.history ? opts.history() || [] : [], best = null;
      hs.forEach(function (m) { if (m && m.id && ownReport(m, fb, day) && (!best || String(m.at) >= String(best.at))) best = m; });
      return best ? String(best.id) : "";
    }
    function reportText(fb, names, done, day) {
      var now = doneDay(fb, day), out = ["📋 WORKOUT REPORT · " + now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
        + (opts.custom ? " · Custom: " + clean(opts.custom.name, 60).replace(/·/g, "-") : (day ? " · " + day + "'s plan" : "")
        + (opts.track ? " · Track: " + clean(opts.track, 80).replace(/·/g, "-") : ""))];  // a track's report says so (Tom could tell them apart later)
      if (opts.custom) out.unshift(customLabel(opts.custom.label));  // the very first line, before anything else (25 Dec 2026)
      var ready = [fb.sleep && "Sleep: " + fb.sleep, fb.energy && "Energy: " + fb.energy].filter(Boolean);
      if (ready.length) out.push(ready.join(" · "));
      if (clean(fb.note, 300)) out.push("Before: \"" + clean(fb.note, 300) + "\"");
      names.forEach(function (n, i) {
        if (!n) return;  // Tom's notes and headings (27 Dec 2026, F3): not exercises, never "not done". Numbers stay by place.
        var ex = (fb.ex || {})[i] || {}, parts = [(i + 1) + ". " + clean(n, 60)];
        // Ticking sets counts as doing the exercise, even if its own box wasn't ticked (seen in the 23 Dec recordings).
        var did = done[i] || (ex.sets || []).some(function (r) { return r && (r.done || String(r.r || "").trim()); }) || !!ex.ivDone;  // R5-11: the rule exDid() gives the day's "N of M done"
        // An EMOM's timer (F18): "12 of 15 rounds · 15 min".
        var ivd = ex.ivDone ? ex.ivDone.rounds + " of " + ex.ivDone.of + " rounds" + (ex.ivDone.mins > 0 ? " · " + ex.ivDone.mins + " min" : "") : "";
        var stx = did ? setsText(ex.sets, ex.kind || (ex.side ? "side" : ex.rounds ? "rounds" : ""), !!ex.side) : "";
        if (ex.roundsOf > 0 && /^\d+ rounds?$/.test(stx)) stx = stx.replace(/ rounds?$/, "") + " of " + ex.roundsOf + " rounds";  // R11-22
        parts.push(did ? stx || ivd || "done" : "not done");  // R6-12: rounds; R10-40
        if (did && ex.effort) parts.push(ex.effort);
        if (clean(ex.did, 300)) parts.push("📝 " + clean(ex.did, 300));  // their note on its own (Luke, 22 Dec 2026)
        var fl = did ? rangeFlags(ex) : {};
        if (fl.above) parts.push("⬆ Above plan: " + fl.above);
        if (fl.below) parts.push("⬇ Below plan: " + fl.below);
        if (did && ex.pr && ex.pr.kind === "pr" && !fl.below) parts.push("🏆 PR: " + clean(ex.pr.text, 60));  // 24 Dec 2026: Tom sees PRs too; R8-26: never while below plan (D48)
        else if (did && ex.pr && ex.pr.kind === "first") parts.push("🆕 First time");
        if (clean(ex.pain, 300)) parts.push("⚠ Pain: " + clean(ex.pain, 300));
        var nv = opts.video && !opts.track ? (ex.vids || []).filter(function (v) { var m = opts.video.meta(v); return m && m.state !== "error"; }).length + awayVids(ex).length : 0;
        if (nv) parts.push("🎥 " + nv + " form video" + (nv === 1 ? "" : "s"));  // 25 Dec 2026: the videos go with the report
        out.push(parts.join(" | "));
      });
      if (fb.overall) out.push("Overall: " + fb.overall);
      if (clean(fb.after, 300)) out.push("After: \"" + clean(fb.after, 300) + "\"");
      return out.join("\n");
    }
    // A "📋 WORKOUT REPORT" message as a card (both pages); anything else → null.
    // "Last time" on each lift (Tom, 23 Dec 2026): the newest earlier report with the same exercise in it.
    function exKey(n) {
      return String(n || "").toLowerCase().replace(/^warm\s*-?\s*up\s*[:,\-]?\s*/, "").replace(/\([^)]*\)/g, " ").replace(/[^a-z ]/g, " ")
        .replace(/\b(\w+?)s\b/g, "$1").replace(/\s+/g, " ").trim();
    }
    // The same exercise (27 Dec 2026, F29): the same name, or the same one name for it (canon: "5 sets till failure perfect
    // pull ups", "Pullups" and "Pull-ups" are one; "Begin with 2 rounds of 45 second deadhangs" and "Deadhangs" too). No
    // longer "one name inside the other", which gave Romanian deadlifts the deadlift weight and decline push-ups the
    // push-up records ("Last time" and PRs).
    // The key of the name a report name reads as today (tidyName(exName)), kept (sameEx runs for every pair it compares).
    var nowKeys = {}, nowN = 0;
    function nowKey(x) { x = String(x); if (nowKeys.hasOwnProperty(x)) return nowKeys[x]; if (++nowN > 3000) { nowKeys = {}; nowN = 1; } return (nowKeys[x] = exKey(tidyName(exName(x)))); }
    function sameEx(a, b) {
      var ka = exKey(a), kb = exKey(b);
      if (!ka || !kb) return false;
      if (ka === kb || canon(a).key === canon(b).key) return true;
      // R13-10, R13-17 (28 Dec 2026): a report name from before a name fix joins today's: by the name both read as now ("You’ll
      // work up to the external rotation" → "External rotation", "Balancing on one foot while hooking …" → "Balancing on one
      // foot"), and a three-movement rounds line by its first movement (it was named "Diamond push ups").
      var ta = typeof tidyName === "function" && typeof exName === "function" ? nowKey(a) : "", tb = ta ? nowKey(b) : "";  // (a test may lift sameEx out alone)
      if (ta && ta === tb) return true;
      var lead = function (x, y) { return /,\s.+,\s+and\s/.test(y) && exKey(String(y).split(/,\s/)[0]) === exKey(x); };
      if (lead(a, b) || lead(b, a)) return true;
      // R1-28: a name cut short ("…": an older report kept 57 letters of a long line) is the same exercise as a name it
      // begins: its key (canon or exKey) is the start of the other's, so "Begin with 3 rounds of 30 second hollow holds to
      // activate…" keeps its "Last time" and Progress history beside today's tidier "Hollow holds to activate your core".
      var cut = /(?:…|\.\.\.)\s*$/;
      function pre(c, o) {
        var mine = [canon(c).key, exKey(c)], theirs = [canon(o).key, ckey(stripRx(o)), exKey(o)];
        return mine.some(function (k) { return k.length >= 10 && theirs.some(function (t) { return t.indexOf(k) === 0; }); });
      }
      return (cut.test(a) && pre(a, b)) || (cut.test(b) && pre(b, a));
    }
    // A plan line (Tom's whole sentence) that names a report's exercise: one inside the other, as sameEx used to. Only for
    // "did this week's report cover this day" (reportedThisWeek), where the plan side is the raw line.
    function looseEx(a, b) {
      var ka = exKey(a), kb = exKey(b);
      if (!ka || !kb) return false;
      if (ka === kb || (ka.length >= 6 && kb.length >= 6 && (ka.indexOf(kb) >= 0 || kb.indexOf(ka) >= 0))) return true;
      return canon(a).key === canon(b).key;
    }
    // Watch Coach Tom (preview only, see the top). Exact exKey match, not sameEx: sameEx's "one name inside the other"
    // (until 27 Dec 2026) would put the plain push-ups clip on "decline push ups". "Finish with hanging knee raises" and "Warm up with 2x10
    // scap pull ups" count as the lift.
    // demo (30 Dec 2026, Luke's Android): "warm up" or "cool down" said last comes off too, only to find a demo ("Scap pull
    // ups warm up", "Deadhangs to warm up"), and "perfect" said first ("Perfect pull ups", Luke's OK); names, charts and the search link keep the whole name.
    function liftName(name, demo) {
      var s = String(name || "").replace(/^(?:(?:warm[\s-]?up|cool[\s-]?down)\s*(?:with\s+)?[:,\-]?\s*|(?:finish|start|begin|end)\s+with\s+)/i, "").replace(PRESCRIPTION, "");
      return demo ? s.replace(/^\s*perfect\s+(?=[a-z])/i, "").replace(/[\s,:(–-]+(?:(?:to|as|for)\s+(?:an?\s+|the\s+|your\s+)?)?(?:warm[\s-]?up|cool[\s-]?down)[\s).]*$/i, "") : s;
    }
    function clipFor(name) {
      var list = window.HMF_CLIPS, k = exKey(liftName(name, true));
      if (!k || !Array.isArray(list)) return null;
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c && c.url && [c.name].concat(c.aliases || []).some(function (a) { return exKey(a) === k; })) return c;
      }
      return sameWords(list, k);
    }
    // 29 Dec 2026: no exact match → the same words written another way: "KB sumo deadlift" / "Kettlebell sumo deadlift", "Single
    // leg RDLs" / "One-leg RDL", "Deadhangs" / "Dead hang", "Standing barbell overhead press" / "Standing overhead barbell press".
    // Every word must be there, so "push ups" still never finds "decline push ups". Clients' plans need it: the public lists
    // carry no plan wordings.
    function demoWords(k) {
      return k.replace(/\bkb\b/g, "kettlebell").replace(/\bdb\b/g, "dumbbell").replace(/\bdeadhang\b/g, "dead hang").replace(/\bsingle\b/g, "one")
        .replace(/\bthe\b/g, " ").trim().split(/\s+/).sort().join(" ");
    }
    function sameWords(list, k) {
      var ix = demoIdx.filter(function (x) { return x.list === list; })[0];
      if (!ix) {
        ix = { list: list, by: new Map() };
        list.forEach(function (d) { if (d && (d.url || d.id)) [d.name].concat(d.aliases || []).forEach(function (a) { var w = demoWords(exKey(a)); if (w && !ix.by.has(w)) ix.by.set(w, d); }); });
        demoIdx = demoIdx.concat([ix]).slice(-2);  // the clips and the stand-ins on the page now
      }
      return ix.by.get(demoWords(k)) || null;
    }
    // The button (clipBox.btn, under the exercise name) and the player under the card. Nothing loads until the tap; one
    // player open at a time; Close (or opening another) stops it and drops the video.
    // What the search link sends (29 Dec 2026, privacy review): a short exercise name only, never a sentence of the plan. A
    // reason ("because my left knee …"), a second choice ("or an easy jog"), weights and counts come off; a line that still talks to the client, is about health or
    // meeting someone, has a number (but "figure-4", "90/90") or a list in it, or is over 7 words, gets no link.
    function searchName(name) {
      var q = liftName(name).replace(/[’]/g, "'").replace(/\s*(?:\([^)]*\)|[(;:!?]|\.(?=\s)|\s[-–—]\s|\b(?:because|since|due to|so that|so you|if|while|until|unless|or)\b).*$/i, " ")
        .replace(/\b(?:a\s+)?\d+(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b/gi, " ").replace(/^\s*\d+\s+(?:reps?\s+of\s+)?/i, "").replace(/\s+/g, " ").trim();
      if (!/[a-z]{3}/i.test(q) || /[\d,@\/]/.test(q.replace(/\bfigure[\s-]?[48]\b|\b90\s?[\/-]\s?90s?\b/gi, "")) || q.split(" ").length > 7) return "";
      if (/\b(?:i|i'm|i'll|i've|me|my|mine|you|you're|you'll|your|yours|we|we're|we'll|our|us|he|she|him|her|his|their|them|today|today's|tomorrow|tonight|session|gym|meet|call|text|email|circuit|rounds?|minutes?|seconds?|repeat|begin|physio\w*|physical therap\w*|therap\w*|doctor\w*|dr|surge\w*|injur\w*|pain\w*|hurt\w*|sore\w*|rehab\w*|recover\w*|herniat\w*|hernia|disc|slipped|torn|sprain\w*|strain\w*|arthrit\w*|tend[io]nitis|tendinopath\w*|bad|disk|bulg\w*|acl|mcl|pcl|menisc\w*|post[\s-]?op\w*|replacement|anxi\w*|depress\w*|weight loss|spasm\w*|period|cramps?|chemo\w*|cancer|concuss\w*|stroke|heart|blood|mum\w*|mom\w*|dad\w*|wife\w*|husband\w*|https?|www|sciatica|diagnos\w*|medic\w*|pregnan\w*|postpartum|postnatal|prenatal|asthma|diabet\w*)\b/i.test(q)) return "";
      return q;
    }
    // No clip of Tom's or stand-in → a quiet link to a YouTube search, opened outside the page (the app hands
    // other sites to the phone's browser or the YouTube app, like the Skool link on the Profile tab).
    function ytLink(name) {
      var q = searchName(name);
      if (!q) return null;
      clipCss();
      return h("a", { class: "yt-link", href: "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " exercise form"),
        target: "_blank", rel: "noopener noreferrer", text: "Search YouTube for this ↗", "aria-label": "Search YouTube for " + q + " (opens outside the app)" });
    }
    // A stand-in from YouTube (24 Dec 2026; everyone since 29 Dec 2026), matched like Tom's clips (exact exKey on the name or an alias).
    function standFor(name) {
      var list = window.HMF_YT, k = exKey(liftName(name, true));
      if (!k || !Array.isArray(list)) return null;
      for (var i = 0; i < list.length; i++) {
        var y = list[i];
        if (y && y.id && [y.name].concat(y.aliases || []).some(function (a) { return exKey(a) === k; })) return y;
      }
      return sameWords(list, k);
    }
    // Button under the exercise, player under the card. The iframe is made only on the tap and removed on Close, so
    // nothing loads from YouTube before. The page sends no referrer, but YouTube's player refuses to play without one:
    // this iframe alone sends the site's origin (strict-origin-when-cross-origin), never the page address or its #t= link.
    function standPlayer(y, pid, both) {
      clipCss();
      var box = h("div", { class: "tc-player yt-player", hidden: true }), frame = h("div", { class: "yt-frame" }), btn;
      function close() {
        frame.replaceChildren();
        box.hidden = true; btn.classList.remove("on"); btn.setAttribute("aria-expanded", "false");
        if (tcOpen === close) tcOpen = null;
        playerShut(pid);
      }
      btn = h("button", { type: "button", class: "tc-btn yt-btn", "aria-expanded": "false", text: "▶ Watch a demo" + (y.channel ? " · " + y.channel : "") + (both ? " · " + (y.label || y.name.split(" (")[0]) : ""), onclick: function () {
        if (!box.hidden) return close();
        if (tcOpen) tcOpen();
        tcOpen = close; box.hidden = false; btn.classList.add("on"); btn.setAttribute("aria-expanded", "true");
        // No connection: YouTube's frame would be a browser error page. Say so instead; nothing to wait for, so redraws aren't held.
        off.hidden = navigator.onLine !== false; frame.hidden = !off.hidden;
        if (!off.hidden) return;
        playerOpen(pid, null, 600000);
        frame.replaceChildren(h("iframe", { src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(y.id) + "?playsinline=1&rel=0&autoplay=" + (reopening ? "0" : "1") + (y.start ? "&start=" + y.start : ""),
          title: (y.title || y.name) + (y.channel ? " · " + y.channel : ""), allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true,
          referrerpolicy: "strict-origin-when-cross-origin", loading: "eager" }));
      } });
      var off = h("p", { class: "tc-note", hidden: true, role: "status", text: "You're offline. This video plays from YouTube, so it needs a connection. Close it and try again once you're back online." });
      box.appendChild(h("p", { class: "yt-tag", text: "Stand-in until " + CO.title + " records it" }));
      box.appendChild(frame); box.appendChild(off);
      box.appendChild(h("div", { class: "tc-bar" }, [h("span", { text: (y.channel || "YouTube") + (y.title ? " · " + y.title : "") }), h("button", { type: "button", class: "tc-close", text: "✕ Close", onclick: close })]));
      box.btn = btn;
      if (pid && openClip && openClip.id === pid) setTimeout(function () { if (box.isConnected && box.hidden) { pinScroll(btn); reopening = true; btn.click(); reopening = false; } }, 0);  // open before the redraw (not playing, 26 Dec 2026)
      return box;
    }
    function clipPlayer(clip, pid, both) {
      clipCss();
      var v = h("video", { controls: true, playsinline: true, "webkit-playsinline": true, preload: "none", "aria-label": CO.title + " showing " + clip.name });
      var box = h("div", { class: "tc-player", hidden: true }), btn, from = 0;
      function close(keep) {
        try { v.pause(); } catch (e) {}
        v.removeAttribute("src"); try { v.load(); } catch (e) {}
        note.hidden = true; box.hidden = true; btn.classList.remove("on"); btn.setAttribute("aria-expanded", "false");
        if (tcOpen === close) tcOpen = null;
        playerShut(pid, keep === true);
      }
      btn = h("button", { type: "button", class: "tc-btn", "aria-expanded": "false", text: "▶ Watch " + CO.title + (both ? " · " + clip.name : ""), onclick: function () {
        if (!box.hidden) return close();
        if (tcOpen) tcOpen();
        tcOpen = close; box.hidden = false; btn.classList.add("on"); btn.setAttribute("aria-expanded", "true");
        playerOpen(pid, v);
        note.hidden = true; v.src = clip.url; var p = v.play(); if (p && p.catch) p.catch(function () {});  // the tap allows sound; if not, the controls are there
      } });
      ["play", "playing", "timeupdate", "seeking", "pause", "waiting"].forEach(function (ev) { v.addEventListener(ev, function () { if (!box.hidden) playerTick(pid, v.currentTime, v.paused); }); });
      v.addEventListener("ended", function () { playerShut(pid); });  // watched: a redraw may come now
      v.addEventListener("loadedmetadata", function () { if (from > 0) { try { v.currentTime = from; } catch (e) {} from = 0; } });
      // The same clip was open before a redraw (25 Dec 2026): open it again where it was; the old one stops.
      if (pid && openClip && openClip.id === pid) {
        var was = openClip; from = was.v && !isNaN(was.v.currentTime) ? was.v.currentTime : was.t || 0;
        if (was.v && was.v !== v) { try { was.v.pause(); was.v.removeAttribute("src"); was.v.load(); } catch (e) {} }
        // Luke, 26 Dec 2026: a paused clip came back playing after he left the app and returned (a redraw reopened it), and
        // the page jumped. A paused one now opens paused where it was, and the card stays put on screen.
        var wasPaused = was.paused === true || (was.v && was.v.paused === true);
        setTimeout(function () {
          if (!box.isConnected || !box.hidden) return;
          pinScroll(btn);
          if (!wasPaused) { btn.click(); return; }
          if (tcOpen) tcOpen();
          tcOpen = close; box.hidden = false; btn.classList.add("on"); btn.setAttribute("aria-expanded", "true");
          playerOpen(pid, v); openClip.paused = true; openClip.t = from;
          v.preload = "metadata"; v.src = clip.url;
        }, 0);
      }
      // Luke-only (25 Dec 2026): the clip list may be a kept copy while his Mac is out of reach (Tailscale paused): say so.
      // XI-FREE (28 Dec 2026): a public clip (media/clips/, private.js) brings its own words: clip.fail.
      var note = h("p", { class: "tc-note", hidden: true, role: "status", text: clip.fail || "Couldn't reach Luke's Mac. Check that Tailscale is on, then try again." });
      v.addEventListener("error", function () { if (!box.hidden && v.getAttribute("src")) note.hidden = false; });
      box.appendChild(v);
      box.appendChild(note);
      box.appendChild(h("div", { class: "tc-bar" }, [h("span", { text: CO.title + " · " + clip.name }), h("button", { type: "button", class: "tc-close", text: "✕ Close", onclick: close })]));
      box.btn = btn;
      return box;
    }
    // R13-27 (28 Dec 2026): the plan in effect when a report was sent, from plans [{text, at}] (plansOf) or one plan's text.
    function planTextAt(plans, at) {
      if (!plans) return "";
      if (typeof plans === "string") return plans;
      var t = typeof at === "number" ? at : Date.parse(at), best = null;
      (plans || []).forEach(function (p) { var pa = typeof p.at === "number" ? p.at : Date.parse(p.at); if (p && p.text && (!(pa > 0) || !(t > 0) || pa <= t) && (!best || !(best.pa > pa))) best = { text: p.text, pa: pa || 0, fx: p.fixedAt }; });
      // R17-3: a report sent before the plan's last Fix: "" (its stored flags stand, as they did before R13-27).
      var fx = best && best.fx ? (typeof best.fx === "number" ? best.fx : Date.parse(best.fx)) : 0;
      if (fx > 0 && t > 0 && t < fx) return "";
      return best ? best.text : "";
    }
    // R13-27: Tom's line in plan (text) that a report item's name came from, or "" (none, or a part of a one-line superset).
    // Two different lines with the name (Monday's "Back squat 5x5", Thursday's "Back squat 3x10"): "" (can't tell which).
    // Kept per plan and name (lineMemo), as it runs for every report item on Tom's dashboard.
    var lineMemo = { plan: null, by: {} };
    function lineOf(name, plan) {
      if (!plan || !name) return "";
      plan = String(plan);
      if (lineMemo.plan !== plan) lineMemo = { plan: plan, by: {}, ls: planLines(plan).map(function (l) { return untag(String(l)).replace(/^\s*[A-H]\d\s*[.:)\-]?\s+/, "").trim(); })
        .filter(function (ln) { return /[a-z]{3}/i.test(ln) && !dayLine(ln) && !restLine(ln); }).map(function (ln) { var en = exName(ln); return { ln: ln, en: en, tn: tidyName(en) }; }) };
      var nm = String(name).replace(/^[A-H]\d\s+/, "");
      if (lineMemo.by.hasOwnProperty(nm)) return lineMemo.by[nm];
      var hits = lineMemo.ls.filter(function (x) { return sameEx(nm, x.tn) || sameEx(nm, x.en); }).map(function (x) { return x.ln; });
      var out = hits.length && hits.every(function (x) { return x === hits[0]; }) ? hits[0] : "";
      lineMemo.by[nm] = out;
      return out;
    }
    function reportItems(text, plan) {
      var lines = String(text || "").split("\n");
      if (!/^📋 WORKOUT REPORT/.test(lines[0])) return [];
      var date = (lines[0].split(" · ")[1] || "").trim();
      return lines.slice(1).map(function (l) { return /^(\d+)\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
        var p = m[2].split(" | "), it = { name: p[0], did: p[1] || "", date: date, pain: "", above: "", below: "", eff: "", note: "", pr: "", first: false, notePain: false };
        p.slice(2).forEach(function (x) {
          if (/^⚠ Pain: /.test(x)) it.pain = x.replace(/^⚠ Pain: /, ""); else if (/^⬆ Above plan: /.test(x)) it.above = x.replace(/^⬆ Above plan: /, "");
          else if (/^⬇ Below plan: /.test(x)) it.below = x.replace(/^⬇ Below plan: /, ""); else if (/^(Easy|Normal|Hard)$/.test(x)) it.eff = x;
          else if (/^📝 /.test(x)) it.note = x.replace(/^📝 /, "");  // D8: their note, and whether it reads as pain
          else if (/^🏆 PR: /.test(x)) it.pr = x.replace(/^🏆 PR: /, ""); else if (/^🆕 First time$/.test(x)) it.first = true; });
        it.notePain = !it.pain && typeof notePain === "function" && notePain(it.note);
        var lf = typeof liveFlags === "function" ? liveFlags(it.name, it.did, plan && typeof lineOf === "function" ? lineOf(it.name, plan) : "") : null;  // today's rules over a stale stored flag (R13-27: by Tom's line)
        if (lf) { it.above = lf.above; it.below = lf.below; }
        return it; });
    }
    // R11-43 (28 Dec 2026): alias, the name the pages before round 10 gave the same plan line (oldName), so a line Tom
    // re-sends keeps its "Last time", PRs and First time though its name is tidier now.
    function lastTime(history, name, before, alias) {
      var msgs = (history || []).filter(function (m) { return m && m.from === "client" && (!before || m.at < before); });
      for (var k = msgs.length - 1; k >= 0; k--) {
        var hit = reportItems(msgs[k].text).filter(function (x) { return x.did && x.did !== "not done" && x.did !== "done" && (sameEx(x.name, name) || (!!alias && alias !== name && sameEx(x.name, alias))); })[0];
        if (hit) return hit;
      }
      return null;
    }
    // PRs (24 Dec 2026). A set's score: estimated one-rep max (Epley, in lb) when it has a weight, otherwise its reps or
    // seconds. best() is the top score for this exercise in earlier workout reports; seen = it was done before at all.
    function setScore(w, r, timed) { if (!(r > 0)) return 0; if (timed) return r; return w > 0 ? w * (1 + r / 30) : r; }
    function best(history, name, timed, alias) {
      var out = { seen: false, score: 0 };
      (history || []).filter(function (m) { return m && m.from === "client"; }).forEach(function (m) {
        reportItems(m.text).forEach(function (x) {
          if (!x.did || x.did === "not done" || !(sameEx(x.name, name) || (!!alias && alias !== name && sameEx(x.name, alias)))) return;
          out.seen = true;
          var sets = setList(x.did);
          // R11-15 (28 Dec 2026): minutes, a distance, calories or rounds are never reps to beat (as bests() reads them).
          if (/\s(?:min|m|km|mi|yd|cal)(?:\s+each\s+side)?$/.test(String(x.did).split(" · RIR")[0].trim()) || /\brounds?\b/.test(x.did)) return;
          if (!sets.length) sets = plainNums(x.did).map(function (n) { return { w: 0, r: n }; });
          // R10-33: the best set's unit, weight (lb) and reps, for the LB ⇄ KG margin in prNow (R12-2: that set's own group's unit).
          sets.forEach(function (st) { var sc = setScore(st.w, st.r, timed); if (sc > 0) out.scored = true; if (sc > out.score) { out.score = sc; if (st.w > 0) { out.u = st.u || "lb"; out.w = st.w; out.r = st.r; } else { delete out.u; delete out.w; delete out.r; } } });
        });
      });
      return out;  // R2-15: scored = an earlier set had a number (a bare tick doesn't)
    }
    // The assessment comes first (Luke, 24 Dec 2026): what the person reported (push-ups, pull-ups, bench, squat, deadlift)
    // is the bar a logged set has to beat for a PR, and a lift they reported is never "First time".
    function plainKey(n) { return exKey(n).replace(/\b(barbell|strict|standard|regular|bodyweight|full)\b/g, " ").replace(/\s+/g, " ").trim(); }
    function assessedBest(result, name, timed) {
      if (timed || !result || !result.stats) return null;
      // R11-19 (28 Dec 2026): or the same one name (canon, as sameEx), so "Bench press 4x6-8 at 135 lb" is the assessed bench.
      var key = plainKey(name), ck = canon(String(name || "").replace(/^[A-H]\d\s+/, "")).key, hit = null;
      result.stats.forEach(function (st) { (st.parts || []).forEach(function (p) { if (!hit && (plainKey(p.name) === key || canon(p.name).key === ck)) hit = p; }); });
      if (!hit) return null;
      var m = String(hit.measured || ""), lift = /^(\d+(?:\.\d+)?)\s*(lb|kg)\s*×\s*(\d+)/.exec(m);
      if (lift) return setScore(parseFloat(lift[1]) * (lift[2] === "kg" ? 2.2046 : 1), parseInt(lift[3], 10), false);
      var reps = /^(\d+)/.exec(m);
      return reps ? setScore(0, parseInt(reps[1], 10), false) : null;
    }
    var prToast = null;
    // Hold an exercise card at the same place on screen through whatever a tap redraws (the set grid, the exercise tick,
    // the rest bar, a page redraw), for a moment after the tap. iPhone Safari has no scroll anchoring of its own.
    function pinScroll(el) {
      var card = el && el.closest ? el.closest("li.tp-ex") : null;
      if (!card) return;
      var dk = card.getAttribute ? card.getAttribute("data-k") : null;
      // 29 Dec 2026: a tick from a card a redraw has replaced (a countdown that ended after it): the copy on the page counts.
      if (!card.isConnected && dk && document.querySelector) { var lv = document.querySelector('li.tp-ex[data-k="' + dk + '"]'); if (!lv) return; card = lv; }
      var top0 = card.getBoundingClientRect().top, t0 = Date.now(), until = t0 + 700;
      var same = downAt && (downAt.card === card || (dk && downAt.card.getAttribute && downAt.card.getAttribute("data-k") === dk));
      if (same && Date.now() - downAt.at < 1500) top0 = downAt.top;  // before the tap moved the page
      downAt = null;
      function fix() {
        if (Date.now() > until || movedAt > t0) return;  // his own scroll after the tap wins
        // 29 Dec 2026: a redraw meanwhile put a new copy of the card on the page: keep that one in place instead.
        var c = card.isConnected ? card : dk && document.querySelector ? document.querySelector('li.tp-ex[data-k="' + dk + '"]') : null;
        if (!c || !c.isConnected) return;
        if (!c.getClientRects().length) return;  // XI-WARM review M1: folded away (a section that closed itself)
        var d = c.getBoundingClientRect().top - top0;
        if (Math.abs(d) > 2) window.scrollBy(0, d);
      }
      fix(); setTimeout(fix, 0); requestAnimationFrame(fix); setTimeout(fix, 120); setTimeout(fix, 300); setTimeout(fix, 500); setTimeout(fix, 680);
      try { el.blur(); } catch (e) {}
    }
    function toast(text) {
      try { if (prToast) prToast.remove(); } catch (e) {}
      prToast = document.createElement("div"); prToast.className = "pr-toast"; prToast.setAttribute("role", "status"); prToast.textContent = text;
      document.body.appendChild(prToast); var t = prToast; setTimeout(function () { try { t.remove(); } catch (e) {} }, 2600);
    }
    // Needs a look (Tom, 23 Dec 2026): what's worth his attention in a client's messages. Pain in any report of the last 7
    // days, below or above his range in their newest report (last 7 days), or no workout logged for 5+ days since he sent a
    // training plan.
    // handledAt (23 Dec 2026): Tom's "Handled" tap. A report he has handled, or answered with a new plan, stops showing;
    // pain never clears on its own (only Handled or a new plan, never just any message). 27 Dec 2026: pain was read from
    // the newest report only, so a normal workout sent after a pain report took the pain off the list. Now every report
    // of the last 7 days that Tom hasn't handled (and that's not older than his plan) still shows its pain, newest first.
    // 28 Dec 2026 (Tom on the call: "pain stays on Needs a look until handled"; flag pain_stays, opts.painStays from
    // coach.html): pain has no 7-day limit then. It goes only when Tom deals with it: ✓ Handled after the report, a new
    // plan after it, or his reply under that report (a coach message whose re is its id, or the id of the report it
    // updates), sent at or after the report's own time: for an update ("Send an update"), after the update, so pain added
    // in an update isn't cleared by a reply to the first version. Any other message of his never clears it. Above / below plan and notes still go after 7 days. Without
    // opts: as before.
    function signals(msgs, planAt, handledAt, plans, opts) {  // R13-27: plans [{text, at}] (plansOf), for the flags by Tom's line
      var now = Date.now(), reps = (msgs || []).filter(function (m) { return m && m.from === "client" && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !(typeof emptyReport === "function" && emptyReport(m.text)); });  // R12-21
      // D20: a custom workout (m.custom, label line already off) is a workout: its pain shows and it ends "no workout
      // logged". Above / below plan only from Tom's plan, so from the newest report that isn't a custom one.
      var last = reps[reps.length - 1], out = [];
      var wr = reps.filter(function (m) { return /^📋/.test(m.text); }), planReps = wr.filter(function (m) { return !m.custom; }), lastRep = planReps[planReps.length - 1];
      var dealt = function (at) { return (handledAt && handledAt >= at) || (planAt && planAt > at); };
      var open = function (m) { return now - Date.parse(m.at) < 7 * 86400000 && !dealt(m.at); };
      var stays = !!(opts && opts.painStays), reps0 = stays ? (msgs || []).filter(function (m) { return m && m.from === "coach" && m.re && m.at; }) : [];
      var repliedUnder = function (m) { return reps0.some(function (x) { var re = String(x.re); return (re === String(m.id || "") || (m.replaces && re === String(m.replaces))) && x.at >= m.at; }); };
      // Round 4 (28 Dec 2026): opts.painPlanAt, when given, is the plan time that deals with pain: coach.html leaves out a
      // plan he scheduled that went out on its own (it was written before the report), as awaiting() does.
      var painPlan = opts && "painPlanAt" in opts ? opts.painPlanAt : planAt;
      var painDealt = function (at) { return (handledAt && handledAt >= at) || (painPlan && painPlan > at); };
      var painOpen = function (m) { return stays ? !painDealt(m.at) && !repliedUnder(m) : open(m); };
      var short = function (t, n) { t = String(t).replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t; };
      // R13-17 (28 Dec 2026): only the first letter lowercased, so "Tuck L sits" reads "tuck L sits" (it read "tuck l sits").
      var exOf = function (x) { var t = x.name.replace(/^(standing|seated|barbell|dumbbell)\s+/gi, ""); return short(/^[A-Z](?:[a-z]|\s|$)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t, 32); };
      var seen = {}, notes = [];
      for (var k = wr.length - 1; k >= 0; k--) {
        if (!painOpen(wr[k])) continue;
        reportItems(wr[k].text).forEach(function (x) {
          if (!x.pain && !x.notePain) return;
          // D8: a note that reads as pain ("Lower back felt arched") is pain here too, in their words.
          var t = x.pain ? "pain: " + short(x.pain, 48) + " (" + exOf(x) + ")" : "note: " + short(x.note, 48) + " (" + exOf(x) + ")";
          if (seen[t]) return;  // the same pain in two reports: once, from the newer
          seen[t] = 1;
          // R14-5 (28 Dec 2026): a Pain box entry always comes before a note that reads as pain (fromNote), so the one Needs
          // a look row a client gets is the pain they tapped, whatever order the report lists them in.
          if (x.pain) out.push({ kind: "pain", at: wr[k].at, text: t }); else notes.push({ kind: "pain", at: wr[k].at, text: t, fromNote: true });
        });
      }
      out = out.concat(notes);
      if (lastRep && open(lastRep)) {
        reportItems(lastRep.text, plans && !lastRep.custom && typeof planTextAt === "function" ? planTextAt(plans, lastRep.at) : "").forEach(function (x) {  // R17-15: a custom workout isn't judged by Tom's lines
          if (x.pain || x.notePain) return;  // shown above
          if (x.below) out.push({ kind: "below", at: lastRep.at, text: "below plan on " + exOf(x) });
          else if (x.above) out.push({ kind: "above", at: lastRep.at, text: "above plan on " + exOf(x) });
          if (x.note) out.push({ kind: "note", at: lastRep.at, text: "note: " + short(x.note, 48) + " (" + exOf(x) + ")" });  // D8: any other note
        });
      }
      var since = Math.max(last ? Date.parse(last.at) : 0, planAt ? Date.parse(planAt) : 0);
      if (handledAt) since = Math.max(since, Date.parse(handledAt) || 0);
      if (planAt && since && now - since >= 5 * 86400000) out.push({ kind: "quiet", at: new Date(since).toISOString(), text: "no workout logged in " + Math.floor((now - since) / 86400000) + " days" });
      return out;
    }
    // Progress (Tom, 23 Dec 2026: approved from the call video): from a client's own workout reports. Top set over time for
    // their most-logged lift, weekly volume (weight × reps, in lb), workouts this month, pain flags. Nothing is made up:
    // with too few reports a part is left out.
    // R10-7 (27 Dec 2026): a distance, calories or minutes after the counts ("32 kg × 40, 40, 40 m", "50 lb × 20, 20 yd",
    // "45 min") are no reps either: no weight × reps for the weekly volume, the PR scores or Living rank (as weekview.js
    // setsOf). carry: metricOf's own reading, which still charts a loaded carry by its weight.
    function setList(did, carry) {
      // R12-2 (28 Dec 2026): each "w unit × reps" group in its own unit (R11-17 reports can mix lb and kg in one item); a group
      // with no unit takes the line's last stated one. Each set keeps its unit (u) for best().
      var t = String(did || "").split(" · RIR")[0].trim(), out = [], kg = /\bkg\b/.test(t), f = kg ? 2.2046 : 1, lu = (t.match(/\b(?:kg|lb)\b/g) || ["lb"]).pop();
      if (/\bsec\b/.test(t)) return out;  // D27: a loaded hold's numbers are seconds: no weight × reps (charted by its seconds)
      if (!carry && /\s(?:min|m|km|mi|yd|cal)(?:\s+each\s+side)?$/.test(t)) return out;
      t = t.replace(/\s+each side$/, "");
      if (/ × /.test(t)) t.split(/;\s*/).forEach(function (g) {
        var m = /^(\d+(?:\.\d+)?|bodyweight)\s*(lb|kg)?\s*×\s*(.+)$/.exec(g.trim()) || (/^[\d✓][\d✓,\s]*$/.test(g.trim()) ? [g, "bodyweight", "", g.trim()] : null); if (!m) return;  // R9-38: "20, 20; 95 lb × 9"
        var gu = m[2] || lu, gf = gu === "kg" ? 2.2046 : 1;
        m[3].split(/,\s*/).forEach(function (r) { var n = parseInt(r, 10); if (n > 0) out.push(m[1] === "bodyweight" ? { w: 0, r: n } : { w: parseFloat(m[1]) * gf, r: n, u: gu }); });
      });
      else (t.match(/\d+(?:\.\d+)?\s*×\s*\d+/g) || []).forEach(function (x) { var p = x.split(/\s*×\s*/); out.push({ w: parseFloat(p[0]) * f, r: parseInt(p[1], 10), u: kg ? "kg" : "lb" }); });
      return out;
    }
    // R12-21 (28 Dec 2026): a report with every exercise "not done" and nothing else said (no pain, no note, no After / Before
    // words) is no workout: one shared test for every count (weekStatus: the client header and Tom's card pill; highlight;
    // Progress; weekview.js, which dropped them first, R11-16). It counted in some places and not others.
    function emptyReport(text) {
      var l = String(text || "").split("\n"), t = CUSTOM_RX.test(l[0]) && l.length > 1 ? l.slice(1).join("\n") : String(text || "");
      if (!/^📋 WORKOUT REPORT/.test(t)) return false;
      var items = reportItems(t);
      return items.length > 0 && items.every(function (x) { return x.did === "not done" && !x.pain && !x.note; }) && !/^(?:After|Before): /m.test(t);
    }
    // R17-5 (28 Dec 2026): a report with no exercise done that still says something (pain, a note, words after) is listed and
    // its pain counts, but it is no workout (R13-8): the one test for Progress's month count, highlight's 7 days, weekStatus's
    // done count and weekview.js.
    function noWork(text) {
      var l = String(text || "").split("\n"), t = CUSTOM_RX.test(l[0]) && l.length > 1 ? l.slice(1).join("\n") : String(text || "");
      if (!/^📋 WORKOUT REPORT/.test(t)) return false;
      var items = reportItems(t);
      return items.length > 0 && items.every(function (x) { return x.did === "not done"; });
    }
    function workouts(msgs) {
      return (msgs || []).filter(function (m) { return m && m.from === "client" && /^📋 WORKOUT REPORT/.test(m.text || "") && !(typeof emptyReport === "function" && emptyReport(m.text)); })
        .map(function (m) { return { at: doneAt(m), items: reportItems(m.text), stretch: !!m.stretch, custom: !!m.custom }; });  // the day it was done (27 Dec 2026)
    }
    // Charts track lifts and skills (Luke, 25 Dec 2026): warm-ups, mobility drills and cool-down stretches stay in the plan,
    // the logging and the reports, but not in the progress charts, the lift chips or the weekly volume. Warm-up / cool-down
    // lines by liftName()'s prefix, stretching words, Tom's clips of kind "stretch", and whole reports from a stretching
    // track (private.js marks those m.stretch).
    // R11-23 (28 Dec 2026): easy cardio (a run, ride or walk said easy, recovery, zone 1-2, conversational…): done longer or
    // further than planned is no "above plan" (rangeFlags, by ex.easy); short of it still is "below".
    var EASY_CARDIO = /\b(?:easy|recovery|zone\s*[12]|conversational|light|gentle|relaxed|steady|walk(?:s|ing)?|hike|hiking|stroll(?:ing)?)\b/i;
    // R13-7 (28 Dec 2026): a line that declares warm-up sets, the one rule for the card (exerciseLog, liveFlags, rangeFlags)
    // and Draft next week (draftweek.js has the same literal for when plancards.js isn't loaded; test-r13-luke.js keeps them
    // equal): "N(-M) warm(-)up sets" ("2-3 warm up sets", "two warm-up sets"), or "work(ing) up to" followed by a set scheme or
    // a weight ("working up to a 5x5", "work up to 135 lb"). Not a technique cue: "work up to the external rotation", "work
    // up to the full range". → the most warm-up sets it allows (2-3 → 3), -1 for "working up to …" with no count, 0 for none.
    var WARM_SETS = /\b(\d|one|two|three|four|five)(?:\s*(?:[-–]|to|or)\s*(\d|one|two|three|four|five))?\s+warm[\s-]?up\s+sets?\b|\bwork(?:ing)?\s+up\s+to\s+(?:an?\s+)?\d+(?:\s*[x×]\s*\d+|(?:\.\d+)?\s*(?:kgs?|kilos?|lbs?|pounds?)\b)/i;
    function warmOf(line) {
      var m = WARM_SETS.exec(String(line || "")), nums = { one: 1, two: 2, three: 3, four: 4, five: 5 };
      if (!m) return 0;
      if (!m[1]) { var m2 = WARM_SETS.exec(String(line || "").slice(m.index + m[0].length)); if (!m2 || !m2[1]) return -1; m = m2; }
      var a = nums[String(m[1]).toLowerCase()] || +m[1], b = m[2] ? nums[String(m[2]).toLowerCase()] || +m[2] : 0;
      return Math.max(a, b) || -1;
    }
    // R14-1, R14-2, R14-18 (28 Dec 2026): THE warm-up rule, one function for the card's flags (rangeFlags), liveFlags (the
    // report card, Needs a look, Their training) and Draft next week (draftweek.js has this same text for when plancards.js
    // isn't loaded; test-r14-luke.js keeps them equal). Rounds 12-14 each patched a corner of three copies; this replaces them.
    // rows: the logged sets in order [{r: reps, w: weight in lb, 0 for none}]; n: the planned sets judged; own: the card's own
    // rows (its planned sets and its AMRAP or back-off rows); lo, hi: the planned reps. → how many leading rows are warm-ups.
    // 1. By weight: a leading row lighter than the heaviest logged weight is a warm-up when it lies beyond the card's own
    //    rows, and inside them when its reps miss the plan (45, 55, 65 lb × 2, then 75 lb × 5, 5, 5, 4: three warm-ups, "did
    //    4"); a lighter first working set that fits the plan stays one (45; 55; 70 lb × 5; 75 lb × 5, 5, 5, 5: five sets).
    // 2. Then, while rows past the card's own are left that weight can't tell apart (no weights, every row at one weight from
    //    the ticks' auto-fill, a warm-up at the working weight): the planned sets are the run of rows that best fits the plan;
    //    the rows before it are warm-ups, those after it extra sets. A tie goes to the later run when weight cut nothing (warm-
    //    ups come first), to the earlier when it did (the rest are extra sets).
    // The count the line declares ("2-3") is no limit: four warm-ups are four.
    // R15-17 (28 Dec 2026): "lighter" is lighter than the working weight, not the heaviest row: the heaviest weight that at
    // least min(n, 2) rows were done at in the planned reps (else at any reps, else the heaviest row). A heavier extra set
    // after the 5x5 (75 lb × 5 ×5, then 85 lb × 1) cut the first working set as a warm-up: "Below plan: did 1", no PR.
    // R15-7 (28 Dec 2026): plain (a line that declares no warm-ups): only rule 1, and only on rows past the card's own: the
    // leading rows lighter than the working weight when more rows are logged than the card has (135 × 5, 185 × 3, then 225
    // × 5 ×5 on a 5x5 read "Below plan: did 3"). Inside the card's own rows nothing is cut.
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
    var WARMUP = /^\s*(?:warm[\s-]?up|cool[\s-]?down)\b/i, LOOSEN = /\b(?:stretch(?:es|ing)?|mobility|foam[\s-]?roll(?:s|ing|er)?|cool[\s-]?down|warm[\s-]?up|warming\s+up)\b/i;  // R11-42: + "warming up"
    // R10-21 (27 Dec 2026): a warm-up, cool-down or loosening-up line (the lines notLift leaves out of the charts by their
    // words) is never flagged above or below plan.
    function noFlags(line) {
      var s = String(line || "").replace(/^[A-H]\d\s+/, "");
      return WARMUP.test(s) || LOOSEN.test(s);
    }
    function notLift(name) {
      name = String(name || "");
      if (WARMUP.test(name) || LOOSEN.test(name)) return true;
      // XI-FREE (review 2 L3): the stretch clips mark a line as "not a lift" only on Luke's device (as the alias map), so a
      // client's Progress matches Tom's dashboard, which has no clips.
      var list = window.HMFPrivate && window.HMFPrivate.on ? window.HMF_CLIPS : null, k = exKey(liftName(name));
      return !!(k && Array.isArray(list) && list.some(function (c) {
        return c && c.kind === "stretch" && [c.name].concat(c.aliases || []).some(function (a) { return exKey(a) === k; }); }));
    }
    function liftItems(w) { return w.stretch ? [] : w.items.filter(function (x) { return !notLift(x.name); }); }
    function liftSeries(ws) {  // the lift with the most weighted entries: [{at, top}] oldest first
      var by = {};
      ws.forEach(function (w) { liftItems(w).forEach(function (x) {
        var top = Math.max.apply(null, setList(x.did).map(function (s) { return s.w; }).concat([0]));
        if (top > 0) { var c = cutJoin(by, x.name, canon(x.name)); (by[c.key] = by[c.key] || { name: c.name, pts: [], raws: [] }).pts.push({ at: w.at, top: Math.round(top * 2) / 2 }); by[c.key].raws.push(x.name); }
      }); });
      var best = null; Object.keys(by).forEach(function (k) { if (!best || by[k].pts.length > best.pts.length) best = by[k]; });
      return best && best.pts.length >= 2 ? best : null;
    }
    function weekStart(d) { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
    function highlight(msgs, hopts) {  // one line for Tom's client list
      // D28 (27 Dec 2026): counted by the day each was done (doneAt), custom workouts included, as Their training counts.
      // hopts.noCount: the card's own "This week: N workouts" line (weekview.js) says it, so only the lift is left here.
      var ws = workouts(msgs), all = (msgs || []).filter(function (m) { return m && m.from === "client" && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !(typeof emptyReport === "function" && emptyReport(m.text)); });  // R12-21
      if (!all.length) return "";
      var wk = all.filter(function (m) { return !(typeof noWork === "function" && noWork(m.text)) && Date.now() - Date.parse(doneAt(m)) < 7 * 86400000; }).length, ls = liftSeries(ws);  // R17-5
      var bits = hopts && hopts.noCount ? [] : [wk + (wk === 1 ? " workout" : " workouts") + " in 7 days"];
      if (ls) { var d = ls.pts[ls.pts.length - 1].top - ls.pts[0].top; bits.push(ls.name.replace(/^((standing|seated|barbell|dumbbell)\s+)+/i, "").slice(0, 26) + " " + ls.pts[ls.pts.length - 1].top + " lb" + (d ? " (" + (d > 0 ? "+" : "") + d + ")" : "")); }
      return bits.join(" · ");
    }
    function svgEl(tag, attrs, kids) {
      var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      (kids || []).forEach(function (k) { e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); });
      return e;
    }
    function lineChart(pts, unitTxt) {  // one series, so no legend; first and last values labelled; hover shows each point
      var W = 340, H = 150, L = 8, R = 8, T = 22, B = 22, lo = Math.min.apply(null, pts.map(function (p) { return p.v; })), hi = Math.max.apply(null, pts.map(function (p) { return p.v; }));
      if (hi === lo) { hi += 5; lo -= 5; }
      var x = function (i) { return L + (pts.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (pts.length - 1)); }, y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
      var kids = [svgEl("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: "currentColor", "stroke-opacity": ".25" }),
        svgEl("polyline", { points: pts.map(function (p, i) { return x(i) + "," + y(p.v); }).join(" "), fill: "none", stroke: "#ffca57", "stroke-width": 2, "stroke-linejoin": "round" })];
      pts.forEach(function (p, i) {
        var g = svgEl("g", {}, [svgEl("title", {}, [p.label + ": " + p.v + " " + unitTxt]), svgEl("circle", { cx: x(i), cy: y(p.v), r: 12, fill: "transparent" }),
          svgEl("circle", { cx: x(i), cy: y(p.v), r: 4, fill: "#ffca57", stroke: "#03050b", "stroke-width": 2 })]);
        if (i === 0 || i === pts.length - 1 || p.v === hi) g.appendChild(svgEl("text", { x: x(i), y: y(p.v) - 9, "text-anchor": i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle", fill: "currentColor", "font-size": 12, "font-weight": 700 }, [String(p.v)]));
        g.appendChild(svgEl("text", { x: x(i), y: H - 6, "text-anchor": i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle", fill: "currentColor", "fill-opacity": ".6", "font-size": 11 }, [p.short]));
        kids.push(g);
      });
      return h("div", { class: "pg-chart" }, [svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": pts.map(function (p) { return p.label + " " + p.v + " " + unitTxt; }).join(", ") }, kids)]);
    }
    function barChart(bars, u) {
      u = u || "lb";  // weekly volume; this week in green, the rest blue; hover shows each week
      var W = 340, H = 140, T = 18, B = 22, gap = 6, n = bars.length, bw = (W - gap * (n - 1)) / n, hi = Math.max.apply(null, bars.map(function (b) { return b.v; }).concat([1]));
      var fmt = function (v) { return v >= 1000 ? (Math.round(v / 100) / 10) + "k" : String(Math.round(v)); };
      var kids = [svgEl("line", { x1: 0, x2: W, y1: H - B, y2: H - B, stroke: "currentColor", "stroke-opacity": ".25" })];
      bars.forEach(function (b, i) {
        var bh = b.v ? Math.max(3, (H - T - B) * b.v / hi) : 0, x0 = i * (bw + gap), y0 = H - B - bh;
        var g = svgEl("g", {}, [svgEl("title", {}, ["Week of " + b.label + ": " + Math.round(b.v).toLocaleString() + " " + u]), svgEl("rect", { x: x0, y: T - 14, width: bw, height: H - T - B + 14, fill: "transparent" })]);
        if (bh) g.appendChild(svgEl("path", { d: "M" + x0 + "," + (H - B) + "V" + (y0 + 4) + "q0,-4 4,-4H" + (x0 + bw - 4) + "q4,0 4,4V" + (H - B) + "Z", fill: i === n - 1 ? "#3ddc84" : "#3b8fd1" }));
        if (b.v) g.appendChild(svgEl("text", { x: x0 + bw / 2, y: y0 - 4, "text-anchor": "middle", fill: "currentColor", "font-size": 11, "font-weight": 700 }, [fmt(b.v)]));
        g.appendChild(svgEl("text", { x: x0 + bw / 2, y: H - 6, "text-anchor": "middle", fill: "currentColor", "fill-opacity": ".6", "font-size": 11 }, [b.short]));
        kids.push(g);
      });
      return h("div", { class: "pg-chart" }, [svgEl("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": bars.map(function (b) { return "week of " + b.label + " " + Math.round(b.v) + " " + u; }).join(", ") }, kids)]);
    }
    // title: "PROGRESS · Sam" (Tom) or "YOUR PROGRESS" (client). Returns null until there's at least one workout report.
    // Progress v2 (Luke, 25 Dec 2026: "Hevy organizes in a cooler way"): one row per exercise, history merged across every
    // spelling (canon), grouped Push / Pull / Legs / Core / Conditioning / Other. A row: the name, its best set, the day it
    // was last done, a small trend line, PR when the newest session beat every earlier one. Tap a row for its full chart.
    // Weighted lifts chart their top set, bodyweight moves their best reps, holds their best seconds, runs and other
    // training (the "Log other training" box) their minutes; weights follow the LB/KG switch.
    // The counts in "what they did" with no set rows in it: "12, 10 reps", "45 sec". A weight is never one of them: "70 lb ×
    // ✓, ✓" (sets ticked on a rep range before 27 Dec 2026) has no count, so it isn't charted, or scored, as 70 reps.
    function plainNums(did) {
      return (String(did || "").split(" · RIR")[0].replace(/\d+(?:\.\d+)?\s*(?:lb|kg)\s*×/g, " ").match(/\d+(?:\.\d+)?/g) || [])
        .map(Number).filter(function (n) { return n > 0; });
    }
    function metricOf(did) {
      var t = String(did || "");
      var sets = setList(t, true), top = Math.max.apply(null, sets.map(function (s) { return s.w; }).concat([0]));
      if (top > 0) {
        var bs = null; sets.forEach(function (x) { if (x.w > 0 && (!bs || setScore(x.w, x.r) > setScore(bs.w, bs.r))) bs = x; });
        var cu = /\s(min|m|km|mi|yd|cal)(?:\s+each\s+side)?$/.exec(t.split(" · RIR")[0].trim());  // R10-7: "70.5 lb × 40 m"
        return cu ? { kind: "w", v: top, score: setScore(bs.w, bs.r), set: bs, du: cu[1] } : { kind: "w", v: top, score: setScore(bs.w, bs.r), set: bs };
      }
      // R9-19 (27 Dec 2026): an EMOM or Tabata's "6 of 8 rounds · 4 min" is the minutes done (or, with none, the rounds
      // done), never the largest of 6, 8 and 4.
      var rr = /(\d+)\s+of\s+\d+\s+rounds?(?:\s*·\s*(\d+(?:\.\d+)?)\s*min)?/.exec(t);
      if (rr) return rr[2] ? { kind: "min", v: +rr[2], score: +rr[2] } : { kind: "rounds", v: +rr[1], score: +rr[1] };
      var nums = plainNums(t);
      if (!nums.length) return null;
      var v = Math.max.apply(null, nums), du = /\s(m|km|mi|yd|cal)(?:\s+each\s+side)?$/.exec(t.split(" · RIR")[0].trim());  // R10-40: "30, 30 m each side"
      if (du) return { kind: du[1], v: v, score: v };  // R9-20: a distance
      return { kind: /\bsec/.test(t) ? "sec" : /\bmin/.test(t) ? "min" : /\brounds\b/.test(t) ? "rounds" : "reps", v: v, score: v };  // R6-12: an AMRAP's rounds
    }
    var MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    // When a report's workout was done (27 Dec 2026): the day in its header when that's an earlier day than it was sent
    // (noon that day), else the time it was sent. Header dates were the send day before 27 Dec, so older reports keep their
    // times. The year is the one that puts the day on or before the send (as own_log.py reads it).
    function doneAt(m) {
      var at = m && m.at, sent = new Date(at), d = /·\s*[A-Z][a-z]{2},\s*([A-Z][a-z]{2})\s+(\d{1,2})\b/.exec(String((m && m.text) || "").split("\n")[0]);
      var mi = d ? MON.indexOf(d[1].toLowerCase()) : -1;
      if (mi < 0 || isNaN(sent)) return at;
      var day = new Date(sent.getFullYear(), mi, +d[2], 12);
      if (day - sent > 2 * 86400000) day.setFullYear(day.getFullYear() - 1);
      if (day.toDateString() === sent.toDateString() || day > sent || sent - day > 30 * 86400000) return at;
      return day.toISOString();
    }
    function trainingLogs(msgs) {  // "✅ TRAINING LOG · Tue, Dec 22\nJudo · 90 min · Hard": the day it says, else when it was sent
      return (msgs || []).filter(function (m) { return m && m.from === "client" && /^✅ TRAINING LOG/.test(m.text || ""); }).map(function (m) {
        var lines = String(m.text).split("\n"), what = (lines[1] || "").split(" · "), mins = /(\d+)\s*min/.exec(lines[1] || ""), at = m.at;
        var d = /([A-Za-z]{3})\w*\.? (\d{1,2})\s*$/.exec(lines[0] || ""), sent = new Date(m.at), mi = d ? MON.indexOf(d[1].toLowerCase()) : -1;
        if (mi >= 0 && !isNaN(sent)) { var day = new Date(sent.getFullYear(), mi, +d[2], 12); if (day - sent > 2 * 86400000) day.setFullYear(day.getFullYear() - 1); at = day.toISOString(); }
        return { at: at, type: String(what[0] || "").trim(), min: mins ? parseInt(mins[1], 10) : 0, custom: !!m.custom };
      }).filter(function (l) { return l.type; });
    }
    // R1-28: a name cut short ("…", an older report) joins the series of the exercise it begins (sameEx), so it isn't
    // listed twice in Progress; the series takes the whole name. by: series by key, each with .raws (the names in it).
    function cutJoin(by, raw, c) {
      if (by[c.key]) return c;
      var cut = /(?:…|\.\.\.)\s*$/, me = cut.test(raw);
      for (var k in by) {
        var s = by[k];
        if (!s.raws || !s.raws.some(function (r) { return (me || cut.test(r)) && sameEx(raw, r); })) continue;
        // R2-14 (27 Dec 2026): when every name so far is cut off, the full name wins, or else the longer cut-off one.
        if (s.raws.every(function (r) { return cut.test(r); }) && (!me || String(c.name).length > String(s.name).length)) s.name = c.name;
        return { key: k, name: s.name, group: s.group || c.group };
      }
      return c;
    }
    function allSeries(ws, msgs) {
      var by = {}, order = [];
      function add(c, at, m, group, custom, pr, raw) {
        if (raw) c = cutJoin(by, raw, c);
        var s = by[c.key];
        if (!s) { s = by[c.key] = { key: c.key, name: c.name, group: group || c.group, entries: [], raws: [] }; order.push(c.key); }
        if (raw) s.raws.push(raw);
        s.entries.push({ at: at, m: m, pr: !!pr });
        if (!custom) s.notCustom = true;  // "CUSTOM" only on exercises that never came from anything else (25 Dec 2026)
      }
      ws.forEach(function (w) { liftItems(w).forEach(function (x) {
        if (!x.did || x.did === "not done") return;
        add(canon(x.name), w.at, metricOf(x.did), null, w.custom, isPr(x), x.name);
      }); });
      trainingLogs(msgs).forEach(function (l) { add(canon(l.type), l.at, l.min > 0 ? { kind: "min", v: l.min, score: l.min } : null, "cond", l.custom); });
      return order.map(function (k) {
        var s = by[k], count = {}, last = "";
        s.entries.forEach(function (e) { if (e.at > last) last = e.at; if (e.m) count[e.m.kind] = (count[e.m.kind] || 0) + 1; });
        s.last = last; s.custom = !s.notCustom;
        s.kind = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; })[0] || "";
        var day = {};  // one point per session: its best
        s.entries.forEach(function (e) { if (!e.m || e.m.kind !== s.kind) return; var p = day[e.at]; if (!p || e.m.score > p.score) day[e.at] = { at: e.at, v: Math.max(e.m.v, p ? p.v : 0), score: e.m.score, set: e.m.set, du: e.m.du }; });
        s.pts = Object.keys(day).sort().map(function (a) { return day[a]; });
        s.sessions = Object.keys(s.entries.reduce(function (o, e) { o[e.at] = 1; return o; }, {})).length;
        s.best = s.pts.reduce(function (b, p) { return !b || p.score > b.score ? p : b; }, null);
        // D48: the badge is the PR the report itself carries (its latest session's 🏆), as Their training counts PRs.
        s.pr = s.entries.some(function (e) { return e.at === s.last && e.pr; });
        return s;
      });
    }
    // PRs (D48, 27 Dec 2026): one definition everywhere, the report's own 🏆 PR (scored when it was logged, against every
    // earlier report and the assessment), not counted where Tom's planned reps were missed (a below-plan flag, D8).
    // Their training (weekview.js prOf), the report card and this tile all count it.
    function isPr(x) { return !!x.pr && !x.below; }
    function prCount(ws) {  // PRs in reports of the last 30 days (for the summary tile)
      var since = new Date(Date.now() - 30 * 86400000).toISOString(), n = 0;
      ws.forEach(function (w) { if (w.at >= since) n += w.items.filter(isPr).length; });
      return n;
    }
    function spark(vals) {  // decoration only: the row's label says it in words
      var W = 64, H = 24, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (hi === lo) { hi += 1; lo -= 1; }
      var x = function (i) { return vals.length === 1 ? W / 2 : 2 + i * (W - 4) / (vals.length - 1); }, y = function (v) { return 3 + (hi - v) / (hi - lo) * (H - 6); };
      var kids = vals.length > 1 ? [svgEl("polyline", { points: vals.map(function (v, i) { return x(i) + "," + y(v); }).join(" "), fill: "none", stroke: "#ffca57", "stroke-width": 1.8, "stroke-linejoin": "round", "stroke-linecap": "round" })] : [];
      kids.push(svgEl("circle", { cx: x(vals.length - 1), cy: y(vals[vals.length - 1]), r: 2.6, fill: "#ffca57" }));
      return svgEl("svg", { class: "pg-spark", viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true", focusable: "false" }, kids);
    }
    // opts.openFirst: the first row starts open (the first-time tour's example shows a chart).
    function progress(msgs, title, popts) {
      var ws = workouts(msgs);
      if (!ws.length) return null;
      popts = popts || {};
      var root = h("div", { class: "win pg-win" }), st = PG[title] = PG[title] || {};
      function draw() {
        var u = unit(), conv = function (lb) { return u === "kg" ? Math.round(lb * 0.45359 * 2) / 2 : Math.round(lb * 2) / 2; };
        var now = new Date(), month = (msgs || []).filter(function (m) { var d = new Date(m.at); return m.from === "client" && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !(typeof emptyReport === "function" && emptyReport(m.text)) && !(typeof noWork === "function" && noWork(m.text)) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
        var pains = ws.filter(function (w) { return now - Date.parse(w.at) < 30 * 86400000; }).reduce(function (n, w) { return n + w.items.filter(function (x) { return x.pain || x.notePain; }).length; }, 0);
        var series = allSeries(ws, msgs), md = function (iso) { return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" }); };
        var unitOf = function (x) { return x.kind === "w" ? u : x.kind === "sec" ? "sec" : x.kind === "min" ? "min" : x.kind === "rounds" ? "rounds" : /^(?:m|km|mi|yd|cal)$/.test(x.kind) ? x.kind : "reps"; };
        var val = function (x, v) { return x.kind === "w" ? conv(v) : v; };
        var bestTxt = function (x) {
          var b = x.best; if (!b) return x.sessions === 1 ? "Done once" : "Done " + x.sessions + " times";
          return x.kind === "w" && b.set ? conv(b.set.w) + " " + u + " × " + b.set.r + (b.du ? " " + b.du : "") : b.v + " " + unitOf(x);  // R10-7: a carry's metres
        };
        var prs = prCount(ws);
        var tiles = [[String(month), month === 1 ? "workout this month" : "workouts this month"], [String(prs), prs === 1 ? "PR · 30 days" : "PRs · 30 days"],
          [String(pains), pains === 1 ? "pain flag · 30 days" : "pain flags · 30 days"]];
        var kids = [h("h2", { text: title }), h("div", { class: "pg-tiles" }, tiles.map(function (t) { return h("div", { class: "pg-tile" }, [h("b", { text: t[0] }), h("span", { text: t[1] })]); }))];
        var firstKey = null, seq = 0, tag = String(title).replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();
        GROUPS.forEach(function (g) {
          var rows = series.filter(function (x) { return x.group === g[0]; }).sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.sessions - a.sessions; });
          if (!rows.length) return;
          if (!firstKey) firstKey = rows[0].key;
          var open = popts.openFirst ? firstKey : st.open;
          kids.push(h("h3", { class: "pg-gh" }, [g[1], h("small", { text: " · " + rows.length }), h("span", { class: "sr", text: rows.length === 1 ? " exercise" : " exercises" })]),
            h("div", { class: "pg-rows" }, rows.map(function (x) {
              var isOpen = x.key === open, id = "pg-" + tag + "-" + (++seq), vals = x.pts.slice(-8).map(function (p) { return val(x, p.v); });
              var say = x.name + (x.custom ? " (custom workout)" : "") + ". " + (x.best ? "Best " + bestTxt(x) : bestTxt(x)) + ". Last done " + md(x.last) + "." + (x.pr ? " New personal record last time." : "") + (x.pts.length ? (isOpen ? " Hide chart." : " Show chart.") : "");
              var row = h(x.pts.length ? "button" : "div", { type: x.pts.length ? "button" : null, class: "pg-row", "aria-expanded": x.pts.length ? (isOpen ? "true" : "false") : null, "aria-controls": x.pts.length ? id : null, "aria-label": x.pts.length ? say : null,
                onclick: function () { if (!x.pts.length) return; st.open = isOpen ? null : x.key; popts.openFirst = false; draw(); var b = document.querySelector('[aria-controls="' + id + '"]'); if (b) b.focus(); } }, [
                h("span", { class: "pg-nm" }, [x.name, x.pr ? h("span", { class: "pg-pr", text: "PR" }) : null, x.custom ? h("span", { class: "pg-cu", text: "CUSTOM" }) : null]),
                h("span", { class: "pg-meta" }, [h("b", { text: bestTxt(x) }), " · " + md(x.last)]),
                vals.length ? spark(vals) : h("span", { class: "pg-spark" }),
                h("span", { class: "pg-chev", "aria-hidden": "true", text: x.pts.length ? "›" : "" })]);
              var item = h("div", { class: "pg-item" + (isOpen ? " open" : "") }, [row]);
              if (isOpen) item.appendChild(h("div", { class: "pg-more", id: id }, [
                h("p", { class: "pg-h", text: (x.kind === "w" ? "Top set (" + u + ")" : x.kind === "sec" ? "Best hold (sec)" : x.kind === "min" ? "Minutes" : x.kind === "rounds" ? "Most rounds" : /^(?:m|km|mi|yd|cal)$/.test(x.kind) ? "Distance (" + x.kind + ")" : "Best set (reps)") + " · last " + Math.min(8, x.pts.length) + (x.pts.length === 1 ? " session" : " sessions") }),
                lineChart(x.pts.slice(-8).map(function (p) { return { v: val(x, p.v), label: md(p.at), short: md(p.at) }; }), unitOf(x)),
                h("p", { class: "pg-hl", text: "Best: " + bestTxt(x) + (x.best ? " (" + md(x.best.at) + ")" : "") + " · " + x.sessions + (x.sessions === 1 ? " session" : " sessions") })]));
              return item;
            })));
        });
        var start = weekStart(now), weeks = [];
        for (var k = 5; k >= 0; k--) { var a = new Date(start.getTime() - k * 7 * 86400000); weeks.push({ a: a, b: new Date(a.getTime() + 7 * 86400000), v: 0 }); }
        ws.forEach(function (w) { var t = Date.parse(w.at); weeks.forEach(function (wk) { if (t >= wk.a && t < wk.b) liftItems(w).forEach(function (x) { setList(x.did).forEach(function (s) { wk.v += s.w * s.r; }); }); }); });
        if (weeks.some(function (wk) { return wk.v > 0; }))
          kids.push(h("p", { class: "pg-h", text: "Weekly volume (weight × reps, " + u + ")" }), barChart(weeks.map(function (wk) { return { v: u === "kg" ? wk.v * 0.45359 : wk.v, label: md(wk.a.toISOString()), short: md(wk.a.toISOString()) }; }), u));
        kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "From " + (title === "YOUR PROGRESS" ? "your" : "their") + " workout reports. Tap an exercise for its chart, and a point or bar for its value." }));
        root.replaceChildren.apply(root, kids);
      }
      draw();
      return root;
    }
    // Calendar (Luke, 23 Dec 2026): calls on a week or month view, for Tom (every client's next call) and for a client
    // (their own). Tap a day for its calls and the Join button. events: [{start, title, link, open}] (open: a function
    // for Tom, to open that client). key: where this phone keeps the view choice. The view keeps its state across redraws
    // (CAL, outside HMFPlan: R2-10).
    function calendar(events, key) {
      var st = CAL[key] = CAL[key] || {}, root = h("div", { class: "cal" });
      try { st.view = st.view || localStorage.getItem("hmf-cal:" + key) || "week"; } catch (e) { st.view = st.view || "week"; }
      var evs = (events || []).filter(function (e) { return e && e.start && !isNaN(Date.parse(e.start)); }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      function dk(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
      function mon(d) { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
      var byDay = {}; evs.forEach(function (e) { var k = dk(new Date(e.start)); (byDay[k] = byDay[k] || []).push(e); });
      if (!st.anchor) st.anchor = evs.length ? new Date(evs[0].start) : new Date();
      if (!st.sel) st.sel = dk(st.anchor);
      function draw() {
        var a = new Date(st.anchor), today = dk(new Date()), start, days;
        if (st.view === "month") { var first = new Date(a.getFullYear(), a.getMonth(), 1); start = mon(first); days = 42; }
        else { start = mon(a); days = 7; }
        var label = st.view === "month" ? a.toLocaleDateString([], { month: "long", year: "numeric" })
          : (function () { var e = new Date(start.getTime() + 6 * 86400000), m = function (d) { return d.toLocaleDateString([], { month: "short" }); };
              return start.getDate() + (m(start) === m(e) ? "" : " " + m(start)) + "–" + e.getDate() + " " + m(e); })();
        function shift(n) { var d = new Date(st.anchor); if (st.view === "month") d.setMonth(d.getMonth() + n, 1); else d.setDate(d.getDate() + 7 * n); st.anchor = d; draw(); }
        function setView(v) { st.view = v; try { localStorage.setItem("hmf-cal:" + key, v); } catch (e) {} draw(); }
        var head = h("div", { class: "cal-head" }, [
          h("div", { class: "cal-nav" }, [h("button", { type: "button", class: "cal-btn", "aria-label": "Earlier", text: "‹", onclick: function () { shift(-1); } }),
            h("button", { type: "button", class: "cal-btn", "aria-label": "Later", text: "›", onclick: function () { shift(1); } })]),
          h("b", { text: label }),
          h("div", { class: "cal-nav" }, [["week", "Week"], ["month", "Month"]].map(function (v) {
            return h("button", { type: "button", class: "cal-btn" + (st.view === v[0] ? " on" : ""), "aria-pressed": st.view === v[0] ? "true" : "false", text: v[1], onclick: function () { setView(v[0]); } }); }))]);
        var grid = h("div", { class: "cal-grid" }, ["M", "T", "W", "T", "F", "S", "S"].map(function (x) { return h("div", { class: "cal-dow", text: x }); }));
        for (var i = 0; i < days; i++) {
          (function (d) {
            var k = dk(d), list = byDay[k] || [];
            var cell = h("button", { type: "button", class: "cal-day" + (st.view === "month" && d.getMonth() !== a.getMonth() ? " out" : "") + (k === today ? " today" : "") + (k === st.sel ? " sel" : ""),
              "aria-label": d.toDateString() + (list.length ? ", " + list.length + " call" + (list.length > 1 ? "s" : "") : ""), onclick: function () { st.sel = k; draw(); } },
              [String(d.getDate()), list.length ? (st.view === "week" ? h("small", { text: new Date(list[0].start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) }) : h("i")) : null]);
            grid.appendChild(cell);
          })(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
        }
        var picked = byDay[st.sel] || [], soon = evs.filter(function (e) { return Date.parse(e.start) > Date.now() - 3600000; });
        var listEl = h("div", { class: "cal-list" }, (picked.length ? picked : []).map(function (e) {
          var t = new Date(e.start), live = Date.parse(e.start) - Date.now() < 15 * 60000 && Date.parse(e.start) - Date.now() > -45 * 60000;
          var join = e.link && /^https:\/\//.test(e.link) ? h("a", { class: "cal-join", href: e.link, target: "_blank", rel: "noopener", text: live ? "Join now" : "Call link" }) : null;
          return h("div", { class: "cal-ev" }, [h("div", {}, [e.open ? h("button", { type: "button", style: "display:block;background:none;border:none;padding:0;color:inherit;font:inherit;cursor:pointer;text-align:left", onclick: e.open }, [h("b", { text: e.title })]) : h("b", { text: e.title }),
            h("span", { text: t.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + " · " + t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) }),
            e.note ? h("span", { class: "cal-note", text: e.note }) : null]), join]);
        }));
        if (!picked.length) listEl.appendChild(h("p", { class: "note", style: "margin:0", text: soon.length ? "No call that day. Next: " + new Date(soon[0].start).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + "." : "No calls booked yet." }));
        root.replaceChildren(head, grid, listEl);
      }
      draw();
      return root;
    }
    // This week at a glance (Release B, 23 Dec 2026): workouts sent this week (reports and logs since Monday) against the
    // days in Tom's plan. total is 0 when the plan has no named days (then the header says "N this week" with no target).
    // R5-7 (27 Dec 2026): "This week N of M workouts" on the client's header counts as Tom's week view does: M is the plan
    // days that get Send (dayPlanned, so a named rest day isn't one), N the planned days a report this week covers (half
    // its exercises, or it names the day and did one of them), each report for one day. A cooldown or warm-up pack's
    // report, or a second report of the same day, no longer adds one. A plan without weekday names: the reports, as before.
    function weekStatus(planText, msgs) {
      var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      var since = d.toISOString(), mine = (msgs || []).filter(function (m) { return m && m.from === "client" && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(m.text || "") && !(typeof emptyReport === "function" && emptyReport(m.text)) && doneAt(m) >= since; });
      var days = planText ? planDays(planText).filter(function (x) { return x.dow >= 0; }) : [];
      if (days.length) days = days.filter(dayPlanned);
      var pain = mine.some(function (m) { return reportItems(m.text).some(function (x) { return x.pain || x.notePain; }); });  // D8: a note that reads as pain too
      var reps = mine.filter(function (m) { return /^📋/.test(m.text) && !(typeof noWork === "function" && noWork(m.text)); }), done = reps.length;  // R17-5: pain above still from every report
      if (days.length) {
        var used = [];
        done = days.filter(function (dd) {
          var lay = layout(dd.lines || []), want = lay.lines.filter(function (l, j) { return !lay.kind[j]; }).filter(function (l) { return exKey(noLinks(l)).length >= 3; });
          var named = new RegExp("·\\s*" + dd.name + "'s plan\\b", "i");
          var m = reps.filter(function (r) {
            if (used.indexOf(r) >= 0) return false;
            var items = reportItems(r.text).filter(function (x) { return x.did && x.did !== "not done"; });
            var hit = want.filter(function (l) { return items.some(function (x) { return looseEx(x.name, l); }); }).length;
            var nm = named.test(String(r.text).split("\n")[0]);
            return want.length ? hit >= Math.max(1, Math.ceil(want.length / 2)) || (nm && hit > 0) : nm;
          })[0];
          if (m) used.push(m);
          return !!m;
        }).length;
      }
      return { done: done, other: mine.filter(function (m) { return /^✅/.test(m.text); }).length, total: days.length, pain: pain };
    }
    // ctx (optional): {at, history}: this report's time and the client's messages, for "last time" on each exercise.
    function report(text, ctx) {
      ctx = ctx || {};
      var lines = String(text || "").split("\n");
      // A custom workout (25 Dec 2026): its first line becomes a banner over the usual card.
      if (CUSTOM_RX.test(lines[0]) && lines.length > 1) {
        var inner = report(lines.slice(1).join("\n"), Object.assign({}, ctx, { plans: null }));  // R17-15: not Tom's plan, so no flags by his lines
        return inner ? h("div", { class: "wr-cw" }, [h("p", { class: "wr-custom", role: "note", text: lines[0] }), inner]) : null;
      }
      if (/^✅ TRAINING LOG/.test(lines[0])) {
        var lk = [h("p", { class: "wr-h", text: lines[0].replace(/^✅\s*/, "") })];
        lines.slice(1).forEach(function (l) {
          var q = /^"(.*)"$/.exec(l);
          if (q) { lk.push(h("p", { class: "wr-note", text: "“" + q[1] + "”" })); return; }
          if (!l.trim()) return;
          var p = l.split(" · "), eff = /^(Easy|Normal|Hard)$/.test(p[p.length - 1]) ? p.pop() : "";
          lk.push(h("div", { class: "wr-log" }, [h("span", { text: p.join(" · ") }), eff ? h("span", { class: "wr-tag " + eff.toLowerCase(), text: eff.toUpperCase() }) : h("span")]));
        });
        return h("div", {}, lk);
      }
      if (!/^📋 WORKOUT REPORT/.test(lines[0])) return null;
      var kids = [h("p", { class: "wr-h", text: lines[0].replace(/^📋\s*/, "") })], pains = [], aboves = [], belows = [], rows = [], tally = { n: 0, done: 0, hard: 0 }, vidTotal = 0;
      // Shown 1, 2, 3… (27 Dec 2026): the message numbers exercises by their place in the plan, so a plan with Tom's notes
      // in it skips some ("2. … 3. … 5. …"); the number in the message still picks the form videos (ctx.videoBox).
      var shownNo = 0;
      lines.slice(1).forEach(function (l) {
        var m = /^(\d+)\. (.*)$/.exec(l), q = /^(Before|After): "(.*)"$/.exec(l);
        if (m) {
          var p = m[2].split(" | "), name = p[0], did = p[1] || "", eff = "", pain = "", above = "", below = "", note = "", vids = 0, pr = null, extra = [];
          tally.n++; if (did !== "not done") tally.done++; var no = String(++shownNo);
          p.slice(2).forEach(function (x) {
            if (/^📝 /.test(x)) note = x.replace(/^📝 /, "");
            else if (/^⚠ Pain: /.test(x)) pain = x.replace(/^⚠ Pain: /, "");
            else if (/^⬆ Above plan: /.test(x)) above = x.replace(/^⬆ Above plan: /, "");
            else if (/^⬇ Below plan: /.test(x)) below = x.replace(/^⬇ Below plan: /, "");
            else if (/^🎥 \d+ form videos?$/.test(x)) vids = parseInt(x.replace(/^🎥 /, ""), 10);  // 25 Dec 2026
            // A PR or first time (24 Dec 2026) is its own badge (27 Dec 2026: it used to take the effort tag's place, so Tom
            // lost Easy / Normal / Hard and the "N hard" count came up short). Only an effort word is the tag.
            else if (/^🏆 PR: /.test(x)) pr = { kind: "pr", text: "🏆 PR · " + x.replace(/^🏆 PR: /, "") };
            else if (/^🆕 First time$/.test(x)) pr = { kind: "first", text: "🆕 First time" };
            else if (/^(Easy|Normal|Hard|Right)$/.test(x)) eff = x;
            else if (x.trim()) extra.push(x.trim()); });
          vidTotal += vids;
          var lf = typeof liveFlags === "function" ? liveFlags(name, did, ctx && ctx.plans && typeof lineOf === "function" ? lineOf(name, planTextAt(ctx.plans, ctx.at)) : "") : null; if (lf) { above = lf.above; below = lf.below; }  // R13-27  // today's rules over a stale stored flag
          if (eff === "Hard") tally.hard++;
          if (below) belows.push(name + " (" + below + ")");
          if (pain) pains.push(no + ". " + name + ": " + pain);
          // D8: a note that reads as pain counts as pain here too (as in Needs a look), in their words.
          var notePained = !pain && !!note && typeof notePain === "function" && notePain(note);
          if (notePained) pains.push(no + ". " + name + ": “" + note + "”");
          // D8: not a PR when Tom's planned reps were missed (a heavier set with fewer reps can still score higher).
          if (pr && pr.kind === "pr" && below) pr = null;
          if (above) aboves.push(name + " (" + above + ")");
          rows.push({ node: h("div", { class: "wr-ex" + (did === "not done" ? " wr-skip" : "") + (ctx.onPick ? " wr-pick" : ""), title: ctx.onPick ? "Tap to reply about this lift" : null,
            onclick: ctx.onPick ? (function (nm, dd) { return function () { ctx.onPick(nm, dd); }; })(name, did) : null }, [h("span", { class: "n", text: no }),
            h("span", {}, [name, did && did !== "done" ? h("span", { class: "did", text: typeof tickText === "function" ? tickText(did) : did }) : null, above ? h("span", { class: "above", text: "⬆ Above plan: " + above }) : null,
              below ? h("span", { class: "below", text: "⬇ Below plan: " + below }) : null,
              pr ? h("span", { class: "pr" + (pr.kind === "first" ? " first" : ""), text: pr.text }) : null,
              extra.length ? h("span", { class: "did", text: extra.join(" · ") }) : null,
              pain ? h("span", { class: "pain", text: "⚠ " + pain }) : null, note ? h("span", { class: "note" + (notePained ? " pain" : ""), text: (notePained ? "⚠ " : "") + "“" + note + "”" }) : null,
              vids ? (ctx.videoBox && ctx.videoBox(parseInt(m[1], 10), vids, name, did)) || h("span", { class: "vids", text: "🎥 " + vids + " form video" + (vids === 1 ? "" : "s") }) : null,
              (function () { var lt = ctx.history ? lastTime(ctx.history, name, ctx.at) : null; return lt ? h("span", { class: "last", text: "Last time (" + lt.date + "): " + (typeof tickText === "function" ? tickText(lt.did) : lt.did) }) : null; })()]),
            eff ? h("span", { class: "wr-tag " + eff.toLowerCase(), text: (eff === "Right" ? "Normal" : eff).toUpperCase() }) : h("span")]) });
        } else if (q) {
          if (q[1] === "After") rows.push({ after: q[2] }); else kids.push(h("p", { class: "wr-note", text: "“" + q[2] + "”" }));
        } else if (/^Overall: /.test(l)) rows.push({ overall: l.replace(/^Overall: /, "") });
        else if (/^(Sleep|Energy): /.test(l)) kids.push(h("p", { class: "wr-line" }, [h("b", { text: "Coming in · " }), l]));
        else if (l.trim()) kids.push(h("p", { class: "wr-line", text: l }));
      });
      if (belows.length) kids.splice(1, 0, h("div", { class: "wr-below", text: "⬇ Below plan, worth a look: " + belows.join(" · ") }));
      if (aboves.length) kids.splice(1, 0, h("div", { class: "wr-above", text: "⬆ Above plan, worth a look: " + aboves.join(" · ") }));
      if (pains.length) kids.splice(1, 0, h("div", { class: "wr-pain", text: "⚠ Pain: " + pains.join(" · ") }));
      // Form videos (25 Dec 2026): one calm blue badge at the top, so a report with videos is never skimmed past.
      if (vidTotal) kids.splice(1, 0, (ctx.formBadge && ctx.formBadge(vidTotal)) || h("span", { class: "wr-fv", text: "🎥 Form check · " + vidTotal + " video" + (vidTotal === 1 ? "" : "s") }));
      // At a glance for Tom (22 Dec 2026): "5 of 6 done · 2 hard · 1 pain · 1 above plan".
      if (tally.n) kids.splice(1, 0, h("p", { class: "wr-sum", text: [tally.done + " of " + tally.n + " done"].concat(tally.hard ? [tally.hard + " hard"] : [],
        pains.length ? [pains.length + " pain"] : [], aboves.length ? [aboves.length + " above plan"] : [], belows.length ? [belows.length + " below plan"] : []).join(" · ") }));
      rows.forEach(function (r) {
        if (r.overall) kids.push(h("p", { class: "wr-line", style: "margin-top:8px" }, [h("b", { text: "Overall · " }), r.overall]));
        else if (r.after) kids.push(h("p", { class: "wr-note", text: "“" + r.after + "”" }));
        else kids.push(r.node);
      });
      return h("div", {}, kids);
    }
    // Supersets (Luke, 22 Dec 2026). Tom can write either way: lines starting A1 / A2 (B1, B2 …), or a line "Superset:"
    // (2 lines follow), "Tri-set:" (3) or "Giant set:" (4) before them. Returns the lines without those labels and, per
    // line, its group {id, size, rest} and position. A group's rest is the longest one written on it or its label line.
    // Tom's own wording too (23 Dec 2026): "Superset tricep extension" + the next line, "Superset: dips, curls",
    // "Upright row 3x15 superset bicep curl 3x8", and common misspellings (supperset, super set, suprset).
    var SS = "s[ua]p{1,2}[ea]?r{1,2}\\s*-?\\s*s[ea]{0,2}t{1,2}";
    // R6-9 (27 Dec 2026): a comma after the word too ("Tri-set, 3 rounds:", "Superset, 3 rounds:"), so the count reads as
    // the group's label, not a ", 3 rounds:" card. (groupsV1 keeps the older reading.)
    var SS_HEAD = new RegExp("^\\s*(" + SS + "|tri\\s*-?\\s*set|giant\\s*set)s?\\b\\s*(?:[:,\\-\u2013]\\s*)?(.*)$", "i");
    // 27 Dec 2026 (F16): "superset these / them with …" too, so the partner isn't named "These with …".
    var SS_INLINE = new RegExp("^(.+?)\\s+(?:" + SS + ")s?(?:\\s+(?:this|these|them|it))?(?:\\s+with)?\\s*[:\\-\u2013]?\\s+(.+)$", "i");
    var SS_SPLIT = new RegExp("\\s+(?:" + SS + ")s?(?:\\s+(?:this|these|them|it))?(?:\\s+with)?\\s+", "i");
    function cap(t) { return String(t).trim().replace(/^./, function (c) { return c.toUpperCase(); }); }
    // A superset partner list (27 Dec 2026, F16): "10 Lu raises with the 25lb plates, and 6 super man pull ups" is two
    // exercises (a tri-set with the one before "superset"), split on commas only when every part starts with a count or a
    // known exercise; a description after the last one (". You can take a longer rest…") stays with it.
    function knownEx(t) { var k = ckey(stripRx(t)); return !!(k && aliasMap()[k]); }
    function partners(t) {
      var cut = t.search(/[.!?]\s/), head = cut > 0 ? t.slice(0, cut) : t, tail = cut > 0 ? t.slice(cut) : "";
      var bits = head.split(/\s*,\s*(?:and\s+)?/).filter(function (b) { return b.trim(); });
      if (bits.length < 2 || !bits.every(function (b) { return /^(?:an?\s+)?\d/i.test(b) || knownEx(b); })) return [t];
      bits[bits.length - 1] += tail;
      return bits;
    }
    function groups(raw) {
      raw = (raw || []).map(untag);  // R10: a draft's "— this week: …" is no part of the line (layout keeps it as the card's note)
      var out = [], info = [], cur = null, left = 0, next = 0, src = [], ri = 0;  // src[i]: the raw line out[i] came from (R1-1, R1-15)
      // R3-18 (27 Dec 2026): a lead word before a superset line ("Lastly, superset …"); a part that is only a rest or break
      // clause ("60 seconds rest.", "rest 90 sec"); and "A <sets> with B <sets>" (both with a prescription, B not "a 20kg
      // dumbbell") as two exercises.
      var SS_LEAD = new RegExp("^\\s*(?:lastly|then|next|finally|now|and|after that|to finish)\\s*,?\\s+(?=(?:" + SS + "|tri\\s*-?\\s*set|giant\\s*set)s?\\b)", "i");
      function ssRestOnly(t) {
        return restOf(t) > 0 && !String(t).replace(/[\d:.,;!()]+/g, " ").split(/\s+/).some(function (w) {
          return w.length >= 3 && !/^(?:rest|resting|break|breaks|seconds?|secs?|minutes?|mins?|between|sets?|rounds?|supersets?|after|each|take|then|and|the|of|for|full|about)$/i.test(w); });
      }
      // R4-11 (27 Dec 2026): "A <sets> and B <sets>" too, on the same terms (both halves with a prescription, B not a rest
      // clause or "a 20kg dumbbell").
      // R6-8 (27 Dec 2026): a partner that starts with a piece of kit is one when it has its own sets and a name of two words
      // or more ("with Dumbbell shoulder press 3x10 at 16kg", "and cable flyes 3x12"); "with dumbbells 3x10" or "with a 20kg
      // dumbbell" is still how the first one is done.
      // R7-2 (27 Dec 2026): also a bare count after an exercise's name ("curls 12 and pushdowns 15", "pull ups 6 and dips
      // 10"), a count before the second name ("3x10 push ups and 3x10 squats") and, after one with Tom's numbers, a second
      // that is an exercise's name with none ("curls 3x12 and pushdowns"); labSets: the rounds the heading gave, which
      // lets a kit-word name take its reps alone ("band pushdowns 15 reps").
      // R8-45 (27 Dec 2026): a kit word after "with" is how the first one is done (R7-34), and the search goes on to the next
      // "and" / "with": "lunges 3x10 with dumbbells in each hand and push ups 3x15" is lunges (with dumbbells) and push ups.
      function ssWith(t, labSets) {
        t = String(t);
        var re = /\s+(?:with|and)\s+(?=(?!(?:a|an|the|your|my|one|two|some|light|heavy|rest|resting|break|breaks|then)\b)[a-z\d])/gi, mm;
        while ((mm = re.exec(t))) {
          var m = [t, t.slice(0, mm.index), t.slice(mm.index + mm[0].length)];
          if (!/\d/.test(m[1]) && !AMRAP_RE.test(m[1])) continue;  // R8-6: "push ups to failure and rows 12" too
          if (ssRestOnly(m[2]) || ssCue(m[2])) return [t];
          // R9-7 (27 Dec 2026): "A with <cue> and B <sets>" ("deadlift 3x5 with straps and shrugs 3x12", "bench 3x5 with 2
          // second pause and close grip bench 3x8"): what follows "with" up to "and" has no numbers of its own, so it is how A
          // is done, and B starts after the "and" (the search goes on to it).
          var ax = /^with$/i.test(mm[0].trim()) ? /\s+and\s+/i.exec(m[2]) : null;
          if (ax) { var pc = planOf(m[2].slice(0, ax.index)), pt = planOf(m[2].slice(ax.index + ax[0].length)); if (!pc.sets && !pc.plan && (pt.sets || pt.plan)) continue; }
          var a = planOf(m[1]), b = planOf(m[2]);
          if (/^\d/.test(m[2]) && !(b.sets && /[a-z]{3}/i.test(m[2]))) return [t];  // a count first: only with its sets
          if (/^(?:bodyweight|body|weights?|dumbbells?|kettlebells?|barbells?|bands?|cables?)\b/i.test(m[2]) &&
            !((ssOwnSets(m[2]) || labSets > 0 && (b.plan || bare(m[2]))) && m[2].split(/\s*\d/)[0].trim().split(/\s+/).length >= 2 &&
              !/\b(?:in|at|on|held|holding|each|both|your|per|to|from|by|over|under|against|across|around)\b/i.test(m[2].split(/\s*\d/)[0]))) continue;  // R7-34: "with dumbbells in each hand 3 sets", "with kettlebell held at your chest 3 sets": how, not a partner
          // R8-6 (27 Dec 2026): a member's own prescription may also be "to failure" / AMRAP, or a distance or calories, by its
          // name ("push ups to failure and rows 12", "Row 500m and burpees 10"); a kit-word name with a bare count is one when
          // the heading gives the rounds ("dumbbell curls 12 and band pushdowns 15").
          var aOk = presc(m[1], a), bOk = presc(m[2], b);
          if (aOk && !bOk && !/\d/.test(m[2]) && (a.sets || a.plan) && ssExName(m[2])) bOk = true;
          return aOk && bOk ? [m[1], m[2]] : [t];
        }
        return [t];
      }
      function presc(x, p) { return !!(p.sets || p.plan) || bare(x) || /[a-z]{3}/i.test(x) && (AMRAP_RE.test(x) || /\d\s*(?:m|metres?|meters?|km|kms|k|mi|miles?|yds?|yards?|cals?|calories)\b/i.test(x)); }
      function bare(x) { var n = /^(.*?[a-z]{3}.*?)\s+\d+(?:\s*[-\u2013]\s*\d+)?(?:\s*reps?)?\s*$/i.exec(String(x).trim()); return !!n && ssExName(n[1]); }
      // R5-4 (27 Dec 2026): a cue after "and" / "with" is how to do the first exercise, not a partner: "squats 3x10 and hold
      // the bottom for 5 seconds", "pull ups 3x8 with wide grip for 3 sets", "and slow negatives for 3 sets", "and stretch
      // your lats for 30 seconds". ("Hold a plank for 30 seconds" and "wide grip pull ups 3x8" are still exercises.)
      // R6-17 (27 Dec 2026): a cue word that starts an exercise with its own sets is a partner, not a cue: "with pause squats
      // 3x8", "tempo push ups 3x12", "squeeze press 3x12", "slow negative pull ups 3x5", "focus pads 3 rounds", "stretch band
      // pull aparts 3x15". A count after "for" stays the cue's ("slow negatives for 3 sets", "wide grip for 3 sets").
      function ssOwnSets(t) { var m = /(\bfor\s+)?\b\d+\s*(?:[x×]\s*\d|(?:sets?|rounds?)\b)/i.exec(String(t)); return !!m && !m[1]; }
      function ssCue(t) {
        t = String(t).trim();
        if (/^(?:hold\s+(?:the|it|them|each|at|for|your|still)\b|keep|pause|squeeze|stay|slow(?:ly)?|stretch|focus|control(?:led)?|tempo|breathe|brace|try|make\s+sure)\b/i.test(t)) return !ssOwnSets(t);
        return /^(?:(?:wide|narrow|close|neutral|overhand|underhand|mixed|grip|stance|negatives?|tempo|paused?|reps?|slow|controlled)\s*)+$/i.test(stripRx(t));
      }
      // R7-27, R7-2 (27 Dec 2026): a name that reads as an exercise ("pushdowns", "rows", "dips"; not "go heavy", "wide
      // grip"), and text with at least one such part or a part with Tom's numbers by a name ("curls 12", "3x10 squats").
      function ssExName(t) { t = String(t).trim(); return !!t && t.split(/\s+/).length <= 4 && !ssCue(t) && (knownEx(t) || canon(t).group !== "other"); }
      function ssMembers(t) {
        return String(t).split(/\s*(?:,|\+|&|\s\/\s|\s(?:and|with)\s)\s*/).some(function (x) {
          if (!/[a-z]{3}/i.test(x) || ssRestOnly(x) || ssCue(x)) return false;
          var p = planOf(x); return !!(p.sets || p.plan) || /\d/.test(x) && ssExName(x.replace(/\s+\d+(?:\s*[-–]\s*\d+)?(?:\s*reps?)?\s*$/i, "").replace(/^\d+(?:\s*[x×]\s*\d+)?\s+/i, "")) || ssExName(x);
        });
      }
      // A rest line in a group (R6-1, R7-28, R7-36): only a rest; a "Take <a rest>" or "Rest …" line with a time and no sets;
      // or a "Rest …" line with no numbers at all ("Rest between sets as needed"; not "Rest pause curls").
      function ssRestLine(t) { t = String(t || ""); return ssRestOnly(t) || (restLine(t) > 0 && !planOf(t).sets) || (/^\s*(?:then\s+)?rest\b(?![-\s]*pause)/i.test(t) && !planOf(t).sets && !planOf(t).plan); }
      // R8-23 (27 Dec 2026): a heading's rounds written "x3" / "× 4" too ("Superset x 3:", "Tri-set x3:"): each member got 1 set.
      function hSets(t) {
        var p = planOf(t).sets; if (p) return p;
        var x = /(?:^|[\s,(])[x×]\s*(\d{1,2})\b(?!\s*[x×\d])|\b(\d{1,2})\s*[x×]\s*(?=[:)\-\u2013]|$)/i.exec(String(t)), n = x ? +(x[1] || x[2]) : 0;
        return n >= 2 && n <= 10 ? n : 0;
      }
      function open(rest) { cur = { id: "ABCDEFGH".charAt(next++ % 8), size: 0, rest: rest || 0, sets: 0 }; }
      // sets: the group's set count (the first member that gives one), for partners written without their own (F16)
      function add(t) { out.push(cap(t).replace(/\s*[,;]\s*$/, "")); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(t)); cur.sets = cur.sets || planOf(t).sets; info.push({ g: cur, pos: cur.size }); }
      // R9-42 (27 Dec 2026): an exercise's name on a line of its own, then a line with only its sets ("Back squat" / "3 x 5 at
      // 225 lb"), is one card (the name's line is its place); and one line with two exercises joined by ", and N sets of …"
      // (Tom's real "hit 1 set of 5 seconds on each leg in a single leg L sit, (…) and 2 sets of 15 second tuck L sits") is
      // two cards, both from that line. (Logs saved under older readings are moved by plan line: fixLog.)
      var rw = [], rsrc = [];
      raw.forEach(function (l, li) {
        var nx0 = raw[li + 1];
        if (li > 0 && rsrc[rsrc.length - 1] === li - 1 && rw.joined === li) return;
        if (nx0 != null && !/\d/.test(l) && String(l).trim().split(/\s+/).length <= 5 && !SS_HEAD.test(l) && !/[:!?]\s*$/.test(l) && (knownEx(l) || canon(l).group !== "other") &&
          /^\s*(?:\d+\s*[x×]\s*\d+|\d+\s+(?:sets?|rounds?)\b)/i.test(nx0) && (planOf(nx0).sets || planOf(nx0).plan) &&
          !String(nx0).replace(PRESCRIPTION, " ").replace(/\b(?:at|with|rpe|rir|reps?|sets?|rounds?|of|each|side|leg|arm|per|lbs?|kgs?|pounds?|kilos?|percent)\b|[\d.@%x×,;:()\-–\s]/gi, "")) {
          rw.push(String(l).trim() + " " + String(nx0).trim()); rsrc.push(li); rw.joined = li + 1; return;
        }
        // R11-32 (28 Dec 2026): a back-off or drop set on its own line that names no exercise ("Back-off set: 1x8 at 155 lb",
        // "Drop sets: 2 x 10 at 60 lb") is more rows of the card right above (one with Tom's sets), as the same line reads it
        // ("Bench 3x8, then 1 back-off set of 12"); it was a card named "Back-off set", mixed up across lifts in Progress.
        if (li > 0 && rw.length && rsrc[rsrc.length - 1] === li - 1 && /^\s*(?:(?:\d+|one|an?)\s+)?(?:back[\s-]?off|drop)\s+sets?\b/i.test(l) &&
          !/[a-z]{3}/i.test(String(l).replace(/\b(?:back[\s-]?off|drop|sets?|reps?|of|at|with|each|side|leg|arm|per|then|lbs?|kgs?|pounds?|kilos?|rpe|rir|amrap|max|to|failure|lighter|same|weight|one|an?|the)\b|[\d.@%x×,;:()\-–\s]/gi, "")) &&
          planOf(rw[rw.length - 1]).sets) {
          rw[rw.length - 1] = String(rw[rw.length - 1]).replace(/[\s.,;:]+$/, "") + ". " + String(l).trim(); return;
        }
        // R10-39 (27 Dec 2026): "…, and 6 super man pull ups" too (Tom's real h11 "Finish with 15 shrugs with 32kg in each hand,
        // and 6 super man pull ups": the pull ups were lost); and an exercise named on its line, then "I want you to hit 3 sets
        // of 5 repetitions …" (h4) is one card.
        if (nx0 != null && !/\d/.test(l) && /\b(?:exercise|movement|move|lift)\s+(?:will\s+be|is)\s+/i.test(l) && /^\s*(?:i\s+want\s+you\s+to|you(?:['’]ll|\s+will)|we(?:['’]ll|\s+will))\s+(?:hit|do|perform|go\s+for)\s+\d+\s+(?:sets?|rounds?)\b/i.test(nx0)) {
          rw.push(String(l).trim() + " " + String(nx0).trim()); rsrc.push(li); rw.joined = li + 1; return;
        }
        var sp = /^(.*\S)\s*,?\s+and\s+(\d+\s+(?:sets?|rounds?)\s+of\s+.*[a-z]{3}.*|\d+\s+(?!(?:sets?|rounds?|times|seconds?|secs?|s|minutes?|mins?|reps?|more|of|or|to|x|kgs?|lbs?|pounds?|kilos?|m|km|mi|miles?|yards?|yds?|metres?|meters?)\b)[a-z]{3,}[a-z\s'’-]*)$/i.exec(l);
        if (sp && !/^\d+\s+(?:sets?|rounds?)\s+of\b/i.test(sp[2]) && new RegExp(SS + "|tri\\s*-?\\s*set|giant\\s*set", "i").test(l)) sp = null;  // a superset's partner list stays the superset's (Tom's real h8)
        // R11-14, R11-2 (28 Dec 2026): the bare "and N <exercise>" split only when the tail, its count taken off, reads as an
        // exercise ("6 super man pull ups"; not "1 max set", "3 drop sets", "15 each side", "2 warm up sets before", "4 strides
        // after"), and never under a rounds count that governs the list or a warm-up / circuit heading ("3 rounds of 10 push
        // ups and 15 squats", "Warm up: 2 rounds of 10 band pull aparts and 10 scap push ups" are one card each).
        if (sp && !/^\d+\s+(?:sets?|rounds?)\s+of\b/i.test(sp[2])) {
          var spTail = sp[2].replace(/^\d+\s+/, "");
          if (/\b\d+\s*(?:rounds?|sets?|times)\s+of\b|\brounds?\s*:/i.test(sp[1]) || /^\s*(?:warm[\s-]?up|cool[\s-]?down|circuit)\b/i.test(sp[1]) ||
            /\b(?:sets?|reps?|rounds?|each|per|before|after|warm[\s-]?ups?|cool[\s-]?downs?)\b/i.test(spTail) || AMRAP_RE.test(spTail) || !ssExName(spTail)) sp = null;
        }
        if (sp && !SS_HEAD.test(l) && (planOf(sp[1]).sets || planOf(sp[1]).plan) && /[a-z]{3}/i.test(sp[1].replace(PRESCRIPTION, ""))) { rw.push(sp[1].replace(/\s*,\s*$/, "")); rsrc.push(li); rw.push(sp[2]); rsrc.push(li); return; }
        rw.push(l); rsrc.push(li);
      });
      rw.forEach(function (l, li) {
        ri = rsrc[li];
        // R3-18: "Lastly, superset …" is a superset line; the lead word isn't an exercise.
        var hd = SS_HEAD.exec(l.replace(SS_LEAD, "")), pair = hd && /^(?:this|these|them|it)\s+with\s+(\S.*)$/i.exec(hd[2].trim());
        // "Superset this with the tuck L sit. Sit in a tucked position, then press…" (F16): the card above and this one.
        if (pair && out.length && !(cur && cur.letter) && !left) {
          var j = out.length - 1;
          if (info[j]) cur = info[j].g;
          else { open(restOf(out[j])); cur.size = 1; cur.sets = planOf(out[j]).sets; info[j] = { g: cur, pos: 1 }; }
          add(pair[1]); cur = null; return;
        }
        if (pair) hd[2] = pair[1];
        if (hd && !(cur && cur.letter)) {
          var size = /^tri/i.test(hd[1]) ? 3 : /^giant/i.test(hd[1]) ? 4 : 2, body = hd[2].trim();
          var label = !body || /^[A-H1-9](?:[:.),]|\s|$)\s*(?:(?:rest|break)\b.*)?$/i.test(body) || /^(?:\(|rest\b|break\b|[x×]\s*\d|\d+\s*(?:rounds?|sets?|[x×])(?![a-z\d])|of\b|for\b|these\b|the next\b)/i.test(body);
          // R6-9: a label with the exercises after its colon ("Superset 3 rounds: curls 12 and pushdowns 15", "Superset these:
          // face pulls 3x15, rest 1 min") lost them; its count is the group's sets and what follows is the body.
          // R7-27 (27 Dec 2026): only when what follows reads as exercises (Tom's numbers by a name, or an exercise's name):
          // a cue there ("Superset the next two: go heavy", "Superset 3 rounds: no rest between the two") is no member, and
          // the group takes the next lines, as before R6-9.
          var lab = label && body ? /^([^:]*):\s*(\S.*)$/.exec(body) : null, labSets = 0;
          if (lab && /[a-z]{3}/i.test(lab[2]) && !ssRestOnly(lab[2]) && !/^(?:rest|break)\b/i.test(lab[2]) && ssMembers(lab[2])) { labSets = hSets(lab[1]); body = lab[2].trim(); label = false; }
          // R8-32 (27 Dec 2026): a cue after "Superset:" or "Superset -" ("keep it tight", "no rest between", "go straight from
          // one to the other") is no member either: no numbers, no exercise; the group takes the next lines.
          var l2 = l.replace(SS_LEAD, ""), sep = /[:\-\u2013]$/.test(l2.slice(0, l2.length - hd[2].length).trim());
          if (!label && sep && !/\d/.test(body) && !ssMembers(body) && (ssCue(body) || /^(?:no|go|minimal|little|keep|back[\s-]+to[\s-]+back|straight|alternate|focus|slow|fast|quick|easy|heavy|light|don'?t|do\s+not)\b/i.test(body))) label = true;
          if (label) { open(restOf(l)); cur.sets = hSets(l); left = size; return; }
          var parts = body.split(SS_SPLIT).join(",").split(/\s*(?:,|\+|&|\s\/\s)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); });
          open(0); cur.sets = labSets;
          // R3-18 (27 Dec 2026): a part that is only the rest ("…, 60 seconds rest.") is the superset's rest, not a card;
          // "A 3 sets of 12 with B 3 sets of 15" is two exercises.
          var rs = parts.filter(ssRestOnly);
          if (rs.length) { parts = parts.filter(function (x) { return !ssRestOnly(x); }); rs.forEach(function (x) { cur.rest = Math.max(cur.rest, restOf(x)); }); cur.lineRest = true; }
          // R4-11: whenever one part is left, with or without a rest clause ("Lastly, superset curls 3x12 with pushdowns
          // 3x15" was one card that pulled in the next plan line as its partner).
          // R6-1 (27 Dec 2026): and while the group has room, every part ("Tri-set: push ups 3x15 with curls 3x12 and dips
          // 3x10", "…, curls 3x12 and dips 3x10"), so a tri-set written whole on its line doesn't pull in the next line.
          for (var k = 0; k < parts.length && parts.length < size; ) { var two = ssWith(parts[k], labSets); if (two.length === 2) parts.splice(k, 1, two[0], two[1]); else k++; }
          // R5-18 (27 Dec 2026): a tri-set or giant set split on its line ("Tri-set: push ups 3x15 with curls 3x12") keeps
          // its group open for the members still to come on the next lines.
          if (parts.length >= 2) { parts.forEach(add); cur.inline = parts.length; left = Math.max(0, size - parts.length); if (!left) cur = null; return; }
          if (rs.length && parts.length === 1) body = parts[0];
          add(body); left = size - 1; if (!left) cur = null; return;
        }
        var a = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+(.+)$/.exec(l);
        if (a) {
          if (!cur || !cur.letter || cur.id !== a[1]) { cur = { id: a[1], size: 0, rest: 0, letter: true }; next = Math.max(next, "ABCDEFGH".indexOf(a[1]) + 1); }
          left = 0; out.push(a[3]); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(a[3])); info.push({ g: cur, pos: cur.size }); return;
        }
        // R6-1: a rest line ("Rest 2 minutes", "Rest 90 seconds between rounds") is never a member of the group still open:
        // it ends the group (its rest is the group's) and stays a rest line. A group left with one exercise is no group.
        // R7-4, R7-36 (27 Dec 2026): a rest line with no number ("Rest between sets as needed") too; and when the members come
        // one to a line, the group has room and the next line is an exercise, a rest line between them ("Tri-set, 3 rounds:",
        // "Push ups 3x15", "Rest 60 seconds", "Curls 3x12", …) is no member and the group goes on (not after "between rounds"
        // or "after the …"). A group whose heading line held two members or more still ends at a rest line.
        if (left > 0 && cur && ssRestLine(l)) {
          cur.rest = Math.max(cur.rest, restOf(l));
          // R8-5 (27 Dec 2026): the next line is judged as a member is (its bare count by its name counts: "Pushdowns 15"
          // after "Superset 3 rounds:"), and a heading line that held some of its members goes on while there is room,
          // unless that line gave the group's rest ("Tri set: squats 3x10 with lunges 3x10, 60 seconds rest" is whole).
          var nx = rw[li + 1], np = nx != null ? planOf(nx, cur.sets || 0) : {};
          if (cur.size >= 1 && (!(cur.inline >= 2) || !cur.lineRest) && (np.sets || np.plan) && !ssRestLine(nx) && !SS_HEAD.test(nx.replace(SS_LEAD, "")) && !/^\s*[A-H][1-9]\b/.test(nx) &&
            !/\bbetween\s+rounds\b|\bafter\s+(?:the|each|every|both|all|this|these|that)\b/i.test(l)) { out.push(l); src.push(ri); info.push(null); return; }
          cur.rest = Math.max(cur.rest, restOf(l));
          if (cur.size === 1 && info[out.length - 1] && info[out.length - 1].g === cur) { info[out.length - 1] = null; if ("ABCDEFGH".charAt((next - 1) % 8) === cur.id) next--; }
          left = 0; cur = null; out.push(l); src.push(ri); info.push(null); return;
        }
        if (left > 0 && cur) { add(l); if (!--left) cur = null; return; }
        // R7-4: a rest line between A1 and A2 keeps their group (A2 was read as a new "A1/1").
        if (cur && cur.letter && ssRestLine(l)) {
          var nl = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+\S/.exec(rw[li + 1] || "");
          if (nl && nl[1] === cur.id) { cur.rest = Math.max(cur.rest, restOf(l)); out.push(l); src.push(ri); info.push(null); return; }
        }
        if (cur && cur.letter) cur = null;
        var inl = SS_INLINE.exec(l);
        if (inl && /[a-z]{3}/i.test(inl[1]) && /[a-z]{3}/i.test(inl[2]) && !/\b(?:a|as|in|the|this|these|into|do)\s*$/i.test(inl[1])) {
          open(0); var rest2 = inl[2].split(SS_SPLIT);
          [inl[1]].concat(rest2.reduce(function (a, p) { return a.concat(partners(p)); }, [])).forEach(add);
          cur = null; return;
        }
        out.push(l); src.push(ri); info.push(null);
      });
      return { lines: out, info: info, src: src };
    }
    // --- Logs kept under the old card numbering (R1-15, 27 Dec 2026) ---------------------------------------------------
    // A phone keeps ticks and sets by card place (key + i, fb.ex[i]). The superset reading that went live on 27 Dec 2026
    // at 07:05:49 HST (F16: "superset these with …", partner lists, "Superset this with …") made some lines of Tom's
    // plans into more or fewer cards, so a log begun before it put its sets on other cards from that card on (in one
    // real plan the rope curls' sets landed on the pull ups). groupsV1 is the older reading, kept only to count its
    // cards: → for each old card, the plan line it came from (as groups().src).
    var SS_INLINE1 = new RegExp("^(.+?)\\s+(?:" + SS + ")s?(?:\\s+with)?\\s*[:\\-\u2013]?\\s+(.+)$", "i");
    var SS_SPLIT1 = new RegExp("\\s+(?:" + SS + ")s?(?:\\s+with)?\\s+", "i");
    var SPLIT_AT = Date.parse("2026-12-27T15:08:39-10:00");  // R9-43: 1a68370 (one-line supersets split in two) went live
    // R9-43: the card reading of 7266a46 (27 Dec 2026, 14:12; pages from 07:05:49 to 15:08:39 kept a one-line "Superset: A
    // and B" as one card), kept only to count its cards: → for each old card, the plan line it came from (as groups().src).
    // Its own SS_HEAD (no comma after "Superset"); the helpers it calls (planOf, restOf, cap, partners) are today's.
    var SS_HEAD_V2 = new RegExp("^\\s*(" + SS + "|tri\\s*-?\\s*set|giant\\s*set)s?\\b\\s*(?:[:\\-\u2013]\\s*)?(.*)$", "i");
    function groupsV2(raw) {
      var out = [], info = [], cur = null, left = 0, next = 0, src = [], ri = 0;  // src[i]: the raw line out[i] came from (R1-1, R1-15)
      function open(rest) { cur = { id: "ABCDEFGH".charAt(next++ % 8), size: 0, rest: rest || 0, sets: 0 }; }
      // sets: the group's set count (the first member that gives one), for partners written without their own (F16)
      function add(t) { out.push(cap(t).replace(/\s*[,;]\s*$/, "")); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(t)); cur.sets = cur.sets || planOf(t).sets; info.push({ g: cur, pos: cur.size }); }
      raw.forEach(function (l, li) {
        ri = li;
        var hd = SS_HEAD_V2.exec(l), pair = hd && /^(?:this|these|them|it)\s+with\s+(\S.*)$/i.exec(hd[2].trim());
        // "Superset this with the tuck L sit. Sit in a tucked position, then press…" (F16): the card above and this one.
        if (pair && out.length && !(cur && cur.letter) && !left) {
          var j = out.length - 1;
          if (info[j]) cur = info[j].g;
          else { open(restOf(out[j])); cur.size = 1; cur.sets = planOf(out[j]).sets; info[j] = { g: cur, pos: 1 }; }
          add(pair[1]); cur = null; return;
        }
        if (pair) hd[2] = pair[1];
        if (hd && !(cur && cur.letter)) {
          var size = /^tri/i.test(hd[1]) ? 3 : /^giant/i.test(hd[1]) ? 4 : 2, body = hd[2].trim();
          var label = !body || /^[A-H1-9](?:[:.),]|\s|$)\s*(?:(?:rest|break)\b.*)?$/i.test(body) || /^(?:\(|rest\b|break\b|x\s*\d|\d+\s*(?:rounds?|sets?|x)\b|of\b|for\b|these\b|the next\b)/i.test(body);
          if (label) { open(restOf(l)); cur.sets = planOf(l).sets; left = size; return; }
          var parts = body.split(SS_SPLIT).join(",").split(/\s*(?:,|\+|&|\s\/\s)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); });
          open(0);
          if (parts.length >= 2) { parts.forEach(add); left = 0; cur = null; return; }
          add(body); left = size - 1; if (!left) cur = null; return;
        }
        var a = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+(.+)$/.exec(l);
        if (a) {
          if (!cur || !cur.letter || cur.id !== a[1]) { cur = { id: a[1], size: 0, rest: 0, letter: true }; next = Math.max(next, "ABCDEFGH".indexOf(a[1]) + 1); }
          left = 0; out.push(a[3]); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(a[3])); info.push({ g: cur, pos: cur.size }); return;
        }
        if (left > 0 && cur) { add(l); if (!--left) cur = null; return; }
        if (cur && cur.letter) cur = null;
        var inl = SS_INLINE.exec(l);
        if (inl && /[a-z]{3}/i.test(inl[1]) && /[a-z]{3}/i.test(inl[2]) && !/\b(?:a|as|in|the|this|these|into|do)\s*$/i.test(inl[1])) {
          open(0); var rest2 = inl[2].split(SS_SPLIT);
          [inl[1]].concat(rest2.reduce(function (a, p) { return a.concat(partners(p)); }, [])).forEach(add);
          cur = null; return;
        }
        out.push(l); src.push(ri); info.push(null);
      });
      return src;
    }
    // R10-42 (27 Dec 2026): the card reading of 85a9a45 (pages from 15:08:39 to 20:37:38 stamped no card sources, R8-53
    // came with 85a9a45), kept only to count its cards: → for each old card, the plan line it came from (as groups().src).
    // R9-42 made Tom's real "…single leg L sit, (…) and 2 sets of 15 second tuck L sits" two cards, so a log saved this
    // afternoon put its sets on the next card from there on. The helpers it calls (planOf, partners, cap, …) are today's;
    // tools/tests/test-r10-plan-readings.js checks it against 85a9a45's own groups() on every real plan.
    function groupsV3(raw) {
      var out = [], info = [], cur = null, left = 0, next = 0, src = [], ri = 0;  // src[i]: the raw line out[i] came from (R1-1, R1-15)
      // R3-18 (27 Dec 2026): a lead word before a superset line ("Lastly, superset …"); a part that is only a rest or break
      // clause ("60 seconds rest.", "rest 90 sec"); and "A <sets> with B <sets>" (both with a prescription, B not "a 20kg
      // dumbbell") as two exercises.
      var SS_LEAD = new RegExp("^\\s*(?:lastly|then|next|finally|now|and|after that|to finish)\\s*,?\\s+(?=(?:" + SS + "|tri\\s*-?\\s*set|giant\\s*set)s?\\b)", "i");
      function ssRestOnly(t) {
        return restOf(t) > 0 && !String(t).replace(/[\d:.,;!()]+/g, " ").split(/\s+/).some(function (w) {
          return w.length >= 3 && !/^(?:rest|resting|break|breaks|seconds?|secs?|minutes?|mins?|between|sets?|rounds?|supersets?|after|each|take|then|and|the|of|for|full|about)$/i.test(w); });
      }
      // R4-11 (27 Dec 2026): "A <sets> and B <sets>" too, on the same terms (both halves with a prescription, B not a rest
      // clause or "a 20kg dumbbell").
      // R6-8 (27 Dec 2026): a partner that starts with a piece of kit is one when it has its own sets and a name of two words
      // or more ("with Dumbbell shoulder press 3x10 at 16kg", "and cable flyes 3x12"); "with dumbbells 3x10" or "with a 20kg
      // dumbbell" is still how the first one is done.
      // R7-2 (27 Dec 2026): also a bare count after an exercise's name ("curls 12 and pushdowns 15", "pull ups 6 and dips
      // 10"), a count before the second name ("3x10 push ups and 3x10 squats") and, after one with Tom's numbers, a second
      // that is an exercise's name with none ("curls 3x12 and pushdowns"); labSets: the rounds the heading gave, which
      // lets a kit-word name take its reps alone ("band pushdowns 15 reps").
      // R8-45 (27 Dec 2026): a kit word after "with" is how the first one is done (R7-34), and the search goes on to the next
      // "and" / "with": "lunges 3x10 with dumbbells in each hand and push ups 3x15" is lunges (with dumbbells) and push ups.
      function ssWith(t, labSets) {
        t = String(t);
        var re = /\s+(?:with|and)\s+(?=(?!(?:a|an|the|your|my|one|two|some|light|heavy|rest|resting|break|breaks|then)\b)[a-z\d])/gi, mm;
        while ((mm = re.exec(t))) {
          var m = [t, t.slice(0, mm.index), t.slice(mm.index + mm[0].length)];
          if (!/\d/.test(m[1]) && !AMRAP_RE.test(m[1])) continue;  // R8-6: "push ups to failure and rows 12" too
          if (ssRestOnly(m[2]) || ssCue(m[2])) return [t];
          var a = planOf(m[1]), b = planOf(m[2]);
          if (/^\d/.test(m[2]) && !(b.sets && /[a-z]{3}/i.test(m[2]))) return [t];  // a count first: only with its sets
          if (/^(?:bodyweight|body|weights?|dumbbells?|kettlebells?|barbells?|bands?|cables?)\b/i.test(m[2]) &&
            !((ssOwnSets(m[2]) || labSets > 0 && (b.plan || bare(m[2]))) && m[2].split(/\s*\d/)[0].trim().split(/\s+/).length >= 2 &&
              !/\b(?:in|at|on|held|holding|each|both|your|per|to|from|by|over|under|against|across|around)\b/i.test(m[2].split(/\s*\d/)[0]))) continue;  // R7-34: "with dumbbells in each hand 3 sets", "with kettlebell held at your chest 3 sets": how, not a partner
          // R8-6 (27 Dec 2026): a member's own prescription may also be "to failure" / AMRAP, or a distance or calories, by its
          // name ("push ups to failure and rows 12", "Row 500m and burpees 10"); a kit-word name with a bare count is one when
          // the heading gives the rounds ("dumbbell curls 12 and band pushdowns 15").
          var aOk = presc(m[1], a), bOk = presc(m[2], b);
          if (aOk && !bOk && !/\d/.test(m[2]) && (a.sets || a.plan) && ssExName(m[2])) bOk = true;
          return aOk && bOk ? [m[1], m[2]] : [t];
        }
        return [t];
      }
      function presc(x, p) { return !!(p.sets || p.plan) || bare(x) || /[a-z]{3}/i.test(x) && (AMRAP_RE.test(x) || /\d\s*(?:m|metres?|meters?|km|kms|k|mi|miles?|yds?|yards?|cals?|calories)\b/i.test(x)); }
      function bare(x) { var n = /^(.*?[a-z]{3}.*?)\s+\d+(?:\s*[-\u2013]\s*\d+)?(?:\s*reps?)?\s*$/i.exec(String(x).trim()); return !!n && ssExName(n[1]); }
      // R5-4 (27 Dec 2026): a cue after "and" / "with" is how to do the first exercise, not a partner: "squats 3x10 and hold
      // the bottom for 5 seconds", "pull ups 3x8 with wide grip for 3 sets", "and slow negatives for 3 sets", "and stretch
      // your lats for 30 seconds". ("Hold a plank for 30 seconds" and "wide grip pull ups 3x8" are still exercises.)
      // R6-17 (27 Dec 2026): a cue word that starts an exercise with its own sets is a partner, not a cue: "with pause squats
      // 3x8", "tempo push ups 3x12", "squeeze press 3x12", "slow negative pull ups 3x5", "focus pads 3 rounds", "stretch band
      // pull aparts 3x15". A count after "for" stays the cue's ("slow negatives for 3 sets", "wide grip for 3 sets").
      function ssOwnSets(t) { var m = /(\bfor\s+)?\b\d+\s*(?:[x×]\s*\d|(?:sets?|rounds?)\b)/i.exec(String(t)); return !!m && !m[1]; }
      function ssCue(t) {
        t = String(t).trim();
        if (/^(?:hold\s+(?:the|it|them|each|at|for|your|still)\b|keep|pause|squeeze|stay|slow(?:ly)?|stretch|focus|control(?:led)?|tempo|breathe|brace|try|make\s+sure)\b/i.test(t)) return !ssOwnSets(t);
        return /^(?:(?:wide|narrow|close|neutral|overhand|underhand|mixed|grip|stance|negatives?|tempo|paused?|reps?|slow|controlled)\s*)+$/i.test(stripRx(t));
      }
      // R7-27, R7-2 (27 Dec 2026): a name that reads as an exercise ("pushdowns", "rows", "dips"; not "go heavy", "wide
      // grip"), and text with at least one such part or a part with Tom's numbers by a name ("curls 12", "3x10 squats").
      function ssExName(t) { t = String(t).trim(); return !!t && t.split(/\s+/).length <= 4 && !ssCue(t) && (knownEx(t) || canon(t).group !== "other"); }
      function ssMembers(t) {
        return String(t).split(/\s*(?:,|\+|&|\s\/\s|\s(?:and|with)\s)\s*/).some(function (x) {
          if (!/[a-z]{3}/i.test(x) || ssRestOnly(x) || ssCue(x)) return false;
          var p = planOf(x); return !!(p.sets || p.plan) || /\d/.test(x) && ssExName(x.replace(/\s+\d+(?:\s*[-–]\s*\d+)?(?:\s*reps?)?\s*$/i, "").replace(/^\d+(?:\s*[x×]\s*\d+)?\s+/i, "")) || ssExName(x);
        });
      }
      // A rest line in a group (R6-1, R7-28, R7-36): only a rest; a "Take <a rest>" or "Rest …" line with a time and no sets;
      // or a "Rest …" line with no numbers at all ("Rest between sets as needed"; not "Rest pause curls").
      function ssRestLine(t) { t = String(t || ""); return ssRestOnly(t) || (restLine(t) > 0 && !planOf(t).sets) || (/^\s*(?:then\s+)?rest\b(?![-\s]*pause)/i.test(t) && !planOf(t).sets && !planOf(t).plan); }
      // R8-23 (27 Dec 2026): a heading's rounds written "x3" / "× 4" too ("Superset x 3:", "Tri-set x3:"): each member got 1 set.
      function hSets(t) {
        var p = planOf(t).sets; if (p) return p;
        var x = /(?:^|[\s,(])[x×]\s*(\d{1,2})\b(?!\s*[x×\d])|\b(\d{1,2})\s*[x×]\s*(?=[:)\-\u2013]|$)/i.exec(String(t)), n = x ? +(x[1] || x[2]) : 0;
        return n >= 2 && n <= 10 ? n : 0;
      }
      function open(rest) { cur = { id: "ABCDEFGH".charAt(next++ % 8), size: 0, rest: rest || 0, sets: 0 }; }
      // sets: the group's set count (the first member that gives one), for partners written without their own (F16)
      function add(t) { out.push(cap(t).replace(/\s*[,;]\s*$/, "")); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(t)); cur.sets = cur.sets || planOf(t).sets; info.push({ g: cur, pos: cur.size }); }
      raw.forEach(function (l, li) {
        ri = li;
        // R3-18: "Lastly, superset …" is a superset line; the lead word isn't an exercise.
        var hd = SS_HEAD.exec(l.replace(SS_LEAD, "")), pair = hd && /^(?:this|these|them|it)\s+with\s+(\S.*)$/i.exec(hd[2].trim());
        // "Superset this with the tuck L sit. Sit in a tucked position, then press…" (F16): the card above and this one.
        if (pair && out.length && !(cur && cur.letter) && !left) {
          var j = out.length - 1;
          if (info[j]) cur = info[j].g;
          else { open(restOf(out[j])); cur.size = 1; cur.sets = planOf(out[j]).sets; info[j] = { g: cur, pos: 1 }; }
          add(pair[1]); cur = null; return;
        }
        if (pair) hd[2] = pair[1];
        if (hd && !(cur && cur.letter)) {
          var size = /^tri/i.test(hd[1]) ? 3 : /^giant/i.test(hd[1]) ? 4 : 2, body = hd[2].trim();
          var label = !body || /^[A-H1-9](?:[:.),]|\s|$)\s*(?:(?:rest|break)\b.*)?$/i.test(body) || /^(?:\(|rest\b|break\b|[x×]\s*\d|\d+\s*(?:rounds?|sets?|[x×])(?![a-z\d])|of\b|for\b|these\b|the next\b)/i.test(body);
          // R6-9: a label with the exercises after its colon ("Superset 3 rounds: curls 12 and pushdowns 15", "Superset these:
          // face pulls 3x15, rest 1 min") lost them; its count is the group's sets and what follows is the body.
          // R7-27 (27 Dec 2026): only when what follows reads as exercises (Tom's numbers by a name, or an exercise's name):
          // a cue there ("Superset the next two: go heavy", "Superset 3 rounds: no rest between the two") is no member, and
          // the group takes the next lines, as before R6-9.
          var lab = label && body ? /^([^:]*):\s*(\S.*)$/.exec(body) : null, labSets = 0;
          if (lab && /[a-z]{3}/i.test(lab[2]) && !ssRestOnly(lab[2]) && !/^(?:rest|break)\b/i.test(lab[2]) && ssMembers(lab[2])) { labSets = hSets(lab[1]); body = lab[2].trim(); label = false; }
          // R8-32 (27 Dec 2026): a cue after "Superset:" or "Superset -" ("keep it tight", "no rest between", "go straight from
          // one to the other") is no member either: no numbers, no exercise; the group takes the next lines.
          var l2 = l.replace(SS_LEAD, ""), sep = /[:\-\u2013]$/.test(l2.slice(0, l2.length - hd[2].length).trim());
          if (!label && sep && !/\d/.test(body) && !ssMembers(body) && (ssCue(body) || /^(?:no|go|minimal|little|keep|back[\s-]+to[\s-]+back|straight|alternate|focus|slow|fast|quick|easy|heavy|light|don'?t|do\s+not)\b/i.test(body))) label = true;
          if (label) { open(restOf(l)); cur.sets = hSets(l); left = size; return; }
          var parts = body.split(SS_SPLIT).join(",").split(/\s*(?:,|\+|&|\s\/\s)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); });
          open(0); cur.sets = labSets;
          // R3-18 (27 Dec 2026): a part that is only the rest ("…, 60 seconds rest.") is the superset's rest, not a card;
          // "A 3 sets of 12 with B 3 sets of 15" is two exercises.
          var rs = parts.filter(ssRestOnly);
          if (rs.length) { parts = parts.filter(function (x) { return !ssRestOnly(x); }); rs.forEach(function (x) { cur.rest = Math.max(cur.rest, restOf(x)); }); cur.lineRest = true; }
          // R4-11: whenever one part is left, with or without a rest clause ("Lastly, superset curls 3x12 with pushdowns
          // 3x15" was one card that pulled in the next plan line as its partner).
          // R6-1 (27 Dec 2026): and while the group has room, every part ("Tri-set: push ups 3x15 with curls 3x12 and dips
          // 3x10", "…, curls 3x12 and dips 3x10"), so a tri-set written whole on its line doesn't pull in the next line.
          for (var k = 0; k < parts.length && parts.length < size; ) { var two = ssWith(parts[k], labSets); if (two.length === 2) parts.splice(k, 1, two[0], two[1]); else k++; }
          // R5-18 (27 Dec 2026): a tri-set or giant set split on its line ("Tri-set: push ups 3x15 with curls 3x12") keeps
          // its group open for the members still to come on the next lines.
          if (parts.length >= 2) { parts.forEach(add); cur.inline = parts.length; left = Math.max(0, size - parts.length); if (!left) cur = null; return; }
          if (rs.length && parts.length === 1) body = parts[0];
          add(body); left = size - 1; if (!left) cur = null; return;
        }
        var a = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+(.+)$/.exec(l);
        if (a) {
          if (!cur || !cur.letter || cur.id !== a[1]) { cur = { id: a[1], size: 0, rest: 0, letter: true }; next = Math.max(next, "ABCDEFGH".indexOf(a[1]) + 1); }
          left = 0; out.push(a[3]); src.push(ri); cur.size++; cur.rest = Math.max(cur.rest, restOf(a[3])); info.push({ g: cur, pos: cur.size }); return;
        }
        // R6-1: a rest line ("Rest 2 minutes", "Rest 90 seconds between rounds") is never a member of the group still open:
        // it ends the group (its rest is the group's) and stays a rest line. A group left with one exercise is no group.
        // R7-4, R7-36 (27 Dec 2026): a rest line with no number ("Rest between sets as needed") too; and when the members come
        // one to a line, the group has room and the next line is an exercise, a rest line between them ("Tri-set, 3 rounds:",
        // "Push ups 3x15", "Rest 60 seconds", "Curls 3x12", …) is no member and the group goes on (not after "between rounds"
        // or "after the …"). A group whose heading line held two members or more still ends at a rest line.
        if (left > 0 && cur && ssRestLine(l)) {
          cur.rest = Math.max(cur.rest, restOf(l));
          // R8-5 (27 Dec 2026): the next line is judged as a member is (its bare count by its name counts: "Pushdowns 15"
          // after "Superset 3 rounds:"), and a heading line that held some of its members goes on while there is room,
          // unless that line gave the group's rest ("Tri set: squats 3x10 with lunges 3x10, 60 seconds rest" is whole).
          var nx = raw[li + 1], np = nx != null ? planOf(nx, cur.sets || 0) : {};
          if (cur.size >= 1 && (!(cur.inline >= 2) || !cur.lineRest) && (np.sets || np.plan) && !ssRestLine(nx) && !SS_HEAD.test(nx.replace(SS_LEAD, "")) && !/^\s*[A-H][1-9]\b/.test(nx) &&
            !/\bbetween\s+rounds\b|\bafter\s+(?:the|each|every|both|all|this|these|that)\b/i.test(l)) { out.push(l); src.push(ri); info.push(null); return; }
          cur.rest = Math.max(cur.rest, restOf(l));
          if (cur.size === 1 && info[out.length - 1] && info[out.length - 1].g === cur) { info[out.length - 1] = null; if ("ABCDEFGH".charAt((next - 1) % 8) === cur.id) next--; }
          left = 0; cur = null; out.push(l); src.push(ri); info.push(null); return;
        }
        if (left > 0 && cur) { add(l); if (!--left) cur = null; return; }
        // R7-4: a rest line between A1 and A2 keeps their group (A2 was read as a new "A1/1").
        if (cur && cur.letter && ssRestLine(l)) {
          var nl = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+\S/.exec(raw[li + 1] || "");
          if (nl && nl[1] === cur.id) { cur.rest = Math.max(cur.rest, restOf(l)); out.push(l); src.push(ri); info.push(null); return; }
        }
        if (cur && cur.letter) cur = null;
        var inl = SS_INLINE.exec(l);
        if (inl && /[a-z]{3}/i.test(inl[1]) && /[a-z]{3}/i.test(inl[2]) && !/\b(?:a|as|in|the|this|these|into|do)\s*$/i.test(inl[1])) {
          open(0); var rest2 = inl[2].split(SS_SPLIT);
          [inl[1]].concat(rest2.reduce(function (a, p) { return a.concat(partners(p)); }, [])).forEach(add);
          cur = null; return;
        }
        out.push(l); src.push(ri); info.push(null);
      });
      return src;
    }
    function groupsV1(raw) {
      var SS_HEAD1 = new RegExp("^\\s*(" + SS + "|tri\\s*-?\\s*set|giant\\s*set)s?\\b\\s*(?:[:\\-\u2013]\\s*)?(.*)$", "i");  // SS_HEAD before R6-9
      var src = [], cur = null, left = 0;
      raw.forEach(function (l, ri) {
        var hd = SS_HEAD1.exec(l), mark = function () { src.push(ri); };
        if (hd && !(cur && cur.letter)) {
          var size = /^tri/i.test(hd[1]) ? 3 : /^giant/i.test(hd[1]) ? 4 : 2, body = hd[2].trim();
          var label = !body || /^[A-H1-9](?:[:.),]|\s|$)\s*(?:(?:rest|break)\b.*)?$/i.test(body) || /^(?:\(|rest\b|break\b|x\s*\d|\d+\s*(?:rounds?|sets?|x)\b|of\b|for\b|these\b|the next\b)/i.test(body);
          if (label) { cur = {}; left = size; return; }
          var parts = body.split(SS_SPLIT1).join(",").split(/\s*(?:,|\+|&|\s\/\s)\s*/).filter(function (x) { return /[a-z]{3}/i.test(x); });
          cur = {};
          if (parts.length >= 2) { parts.forEach(mark); left = 0; cur = null; return; }
          mark(); left = size - 1; if (!left) cur = null; return;
        }
        var a = /^\s*([A-H])([1-9])\s*[.):\-\u2013]?\s+(.+)$/.exec(l);
        if (a) { if (!cur || !cur.letter || cur.id !== a[1]) cur = { id: a[1], letter: true }; left = 0; mark(); return; }
        if (left > 0 && cur) { mark(); if (!--left) cur = null; return; }
        if (cur && cur.letter) cur = null;
        var inl = SS_INLINE1.exec(l);
        if (inl && /[a-z]{3}/i.test(inl[1]) && /[a-z]{3}/i.test(inl[2]) && !/\b(?:a|as|in|the|this|these|into|do)\s*$/i.test(inl[1])) {
          [inl[1]].concat(inl[2].split(SS_SPLIT1)).forEach(mark); cur = null; return;
        }
        mark();
      });
      return src;
    }
    // A plan log (key: "hmf-tp:<sent_at>:w<Monday>:" + the day's part) begun before that reading, and its plan's lines
    // (raw, as exerciseList gets them): when the old and new card lists differ, its ticks and sets move to the card that
    // now shows the same plan line (an old card's line split in two: the first of them). Only for a log with something in
    // it. Changes nothing else and doesn't count as touching the day. exerciseList, dayStatus and today() call it first.
    // R2-16, R2-2 (27 Dec 2026): which places a log uses is decided by which page saved it, not only by the clock. A log
    // last touched before 07:05:49 is old places, as before (by its last touch now, not its first set). After that, the
    // stored log says which page saved it: every page from 06:14 on saves each exercise's entry with an "amrap" field
    // (ex.amrap, even when ""); the pages before never did. So sets with no "amrap" were only ever saved by an older page:
    // old places, even when logged after 07:05 on a phone still showing yesterday's saved page, and on a plan sent since
    // (R2-16). Sets with "amrap" were saved by a newer page: today's places; a log begun before 07:05 and carried on by a
    // newer page (R2-2) is a mix nobody can pull apart, so it stays as it is. A log of ticks only has no such mark: the
    // clock, as before. (The 06:14-07:05 page had "amrap" and the older places: only its own logs touched before 07:05,
    // which the clock covers, are told apart.)
    // Stamped key+"lv" "3" (checked) or "3m" (moved). The 11:23 page's "2" (checked by the clock) is checked again here;
    // its "2m" (moved) never moves twice. R3-14: this page also stamps "3" on its first write to a log (logPut), so a log
    // it began is never read by the clock or the "amrap" mark at all; those rules are only for logs older pages wrote.
    var LV_AT = Date.UTC(2026, 11, 27, 17, 5, 49);
    function fixLog(key, raw) {
      if (!key || !raw || !raw.length) return;
      // R8-53 (27 Dec 2026): a log keeps the card sources it was saved under (key+"src", groups().src: the plan line each card
      // came from), stamped on its first write. When today's reading of the same lines gives other cards (a later page splits
      // "Superset curls 3x12 and pushdowns" in two), its ticks and sets move to the card that now shows the same plan line,
      // as below for groupsV1, and the new sources are stamped. Logs saved before the stamp are read as before.
      // R9-43 (27 Dec 2026): a log with no sources stamped, last touched between 07:05:49 and 15:08:39 (before 1a68370 made
      // a one-line "Superset: A and B" / "Then superset A with B" two cards), was saved under groupsV2's cards: moved to
      // today's by plan line, as for groupsV1, and stamped. R10-42: one touched after 15:08:39, under groupsV3's (85a9a45's).
      function srcFix(key, raw) {
        if (!/^hmf-tp:/.test(key)) return;
        var cur = groups(raw).src.join(","), was = localStorage.getItem(key + "src");
        SRC_NOW[key] = cur;
        if (was == null) {
          var f0 = localStorage.getItem(key + "fb"), fbx = f0 ? JSON.parse(f0) || {} : {}, tl = Math.max(+localStorage.getItem(key + "t") || 0, +fbx.t1 || 0, +fbx.t0 || 0);
          if (!(tl >= LV_AT)) return;
          // R10-42 (27 Dec 2026): touched from 15:08:39 on, by a page that stamped no sources: 85a9a45's reading (groupsV3; every
          // page since 85a9a45, 20:37:38, stamps them on its first write, so such a log came from an earlier page).
          var v2 = (tl < SPLIT_AT ? groupsV2(raw) : groupsV3(raw)).join(",");
          if (v2 === cur) return;
          was = v2;
        }
        if (was === cur) return;
        moveLog(key, was.split(",").map(Number), cur.split(",").map(Number));
        localStorage.setItem(key + "src", cur);
      }
      // Moves a log's ticks (key+i) and sets (fb.ex[i]) from the cards of oldSrc to the cards of newSrc (each: the plan line
      // per card), by plan line: an old card's line split in two goes to the first of them; cards past the old list stay.
      function moveLog(key, oldSrc, newSrc) {
        var fs0 = localStorage.getItem(key + "fb"), fb = fs0 ? JSON.parse(fs0) || {} : null, ex = (fb && fb.ex) || {}, top = Math.max(oldSrc.length, newSrc.length), tk = [], i;
        for (i = 0; i < top; i++) tk[i] = localStorage.getItem(key + i) === "1";
        var to = oldSrc.map(function (r, i) {
          var s = i - oldSrc.indexOf(r), c = []; newSrc.forEach(function (x, j) { if (x === r) c.push(j); });
          return c.length ? c[Math.min(s, c.length - 1)] : -1;
        });
        var done = function (e) { return ((e && e.sets) || []).filter(function (r) { return r && r.done; }).length; };
        var nt = {}, nx = {};
        Object.keys(ex).forEach(function (k) { if (!(+k < oldSrc.length)) nx[k] = ex[k]; });  // past the old list: left where it is
        oldSrc.forEach(function (_, i) {
          var j = to[i];
          // R10-39 (27 Dec 2026): a line now joined to the card above (Tom's real h4 "The first movement will be the superman pull
          // up." / "I want you to hit 3 sets of 5 repetitions …") takes its sets there when that card had none of its own.
          if (j < 0 && i > 0 && oldSrc[i - 1] === oldSrc[i] - 1 && to[i - 1] >= 0 && done(ex[i]) && !done(ex[i - 1])) { if (!nx[to[i - 1]] || done(ex[i]) > done(nx[to[i - 1]])) nx[to[i - 1]] = ex[i]; return; }
          if (j < 0) return;
          if (tk[i]) nt[j] = 1;
          if (ex[i] && (!nx[j] || done(ex[i]) > done(nx[j]))) nx[j] = ex[i];
        });
        for (i = 0; i < top; i++) { if (nt[i]) localStorage.setItem(key + i, "1"); else localStorage.removeItem(key + i); }
        if (fb) { fb.ex = nx; localStorage.setItem(key + "fb", JSON.stringify(fb)); }
      }
      try {
        var lv = localStorage.getItem(key + "lv");
        if (lv && lv !== "2") { srcFix(key, raw); return; }
        if (/^hmf-tp:/.test(key)) SRC_NOW[key] = groups(raw).src.join(",");  // R8-53: stamped with its first write (logPut)
        var sent = /^hmf-tp:(.+?):w\d{4}-\d\d-\d\d:/.exec(key);
        if (!sent) return;
        var fs0 = localStorage.getItem(key + "fb"), fb = fs0 ? JSON.parse(fs0) || {} : null, ex = (fb && fb.ex) || {};
        var oldSrc = groupsV1(raw), newSrc = groups(raw).src, top = Math.max(oldSrc.length, newSrc.length), tk = [], any = Object.keys(ex).length > 0;
        for (var i = 0; i < top; i++) { tk[i] = localStorage.getItem(key + i) === "1"; if (tk[i]) any = true; }
        if (!any) return;  // nothing logged yet: whatever is logged from now on is by today's places
        var first = (fb && +fb.t0) || 0, last = Math.max(+localStorage.getItem(key + "t") || 0, (fb && +fb.t1) || 0, first), keys = Object.keys(ex);
        var marked = keys.some(function (k) { return ex[k] && typeof ex[k] === "object" && Object.prototype.hasOwnProperty.call(ex[k], "amrap"); });
        // Old places: all of it before 07:05:49 (or before the day stamps of 25 Dec), or (R2-16) sets only ever saved by a
        // page from before 06:14, used after 07:05. Otherwise today's places: saved by a newer page (one begun before 07:05
        // too is the R2-2 mix, left as it is), or ticks only touched after 07:05.
        var old = !last || last < LV_AT || (keys.length > 0 && !marked);
        if (!old || oldSrc.join() === newSrc.join()) { localStorage.setItem(key + "lv", "3"); srcFix(key, raw); return; }
        moveLog(key, oldSrc, newSrc);
        localStorage.setItem(key + "lv", "3m");
        // R15-22 (28 Dec 2026): stamp today's card sources too, so srcFix (the next fixLog call, several per render) never reads
        // this log as a groupsV2/groupsV3 one and moves it a second time.
        localStorage.setItem(key + "src", newSrc.join(","));
      } catch (e) {}
    }
    function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
    // --- What each line is (27 Dec 2026: F3 notes, F14 round blocks, C2 link lines) ---------------------------------------
    // Tom writes plans like a letter. Only lines without his numbers can become notes, and only by these rules, so a real
    // exercise stays a card (tools/tests/test-plan-notes.js runs every plan in Plan history through them):
    //   "Note: …" / "Tip: …" (even with numbers) · a greeting or sign-off ("Hey …", "Merry Christmas!", "As always let me
    //   know if you have any questions!") · a line ending in ! or ? · an intro ("Today we're going to…", "This is my exact
    //   back workout…", "The perfect pull up consists of…") · the first line as the session's title when it's short, has
    //   no numbers and names a day or a kind of session ("Saturday back intensive.", "Leg and hip mobility") · a short
    //   heading anywhere ("Pull up practice", "HIIT burnout") · a heading that ends in ":" or "are" ("The circuits will
    //   be:", "The 8 steps of pull ups are") and, after a "steps" heading, its lines with no numbers until a blank line.
    var NOTE_TAG = /^\s*(?:notes?|tips?|p\.?\s?s\.?|reminder|fyi|important)\s*[:\-–]\s*/i;
    var GREET = /^\s*(?:hey|hi|hello|yo|good\s+(?:morning|evening|afternoon|luck)|merry|happy|as\s+always|let\s+me\s+know|any\s+questions|enjoy|have\s+(?:a\s+)?(?:great|good|fun|nice)|great\s+(?:work|job)|nice\s+(?:work|job)|well\s+done|see\s+you|talk\s+(?:soon|later)|cheers|thanks|thank\s+you|keep\s+it\s+up|you\s+got\s+this)\b/i;
    var STORY = /^\s*(?:today\b|today['’]s\b|tomorrow\b|this\s+(?:is|was|may|might|will|week|session|workout|plan|program|skills?)\b|the\s+perfect\b|a\s+lot\s+of\s+people\b|an\s+advanced\b|remember\b|keep\s+in\s+mind\b|i\s+want\s+you\s+to\s+(?:think|focus|know)\b|the\s+reps\s+and\s+weights?\b)/i;
    var HEAD_WORD = /\b(?:day|session|workout|training|intensive|focus|mobility|recovery|strength|hypertrophy|hiit|conditioning|upper|lower|full\s+body|practice|skills?|burnout|finisher|week|program|routine|deload|endurance|cardio|basics|circuits?)\b/i;
    var DAY_WORD = /^\s*(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|tues|thurs)\b/i;
    var LEAD_VERB = /^\s*(?:begin|start|warm|cool|run|do|hit|go|next|then|finish|practice|work|now|from|lastly|finally|burn|take|hold|repeat|rest|grab|set|stand|sit|lie|lay|place|put|use|walk|jog|bounce|reach|swing|flap|roll|lift|shift)\b/i;
    // R9-31 (27 Dec 2026): "Rest as needed", "Rest when ready", "Rest as long as you need between sets": a rest with no time
    // and nothing else is a rest note (no tick, no timer of its own; the card above keeps its rest). Not "Rest-pause …".
    var REST_NOTE = /^\s*(?:then\s+)?rest\b(?![-\s]*pause)(?:[\s,]+(?:as|when|until|till|if|between|after|before|fully|completely|properly|well|up|you|need(?:ed)?|required|ready|recovered|long|much|necessary|is|it|each|every|sets?|rounds?|exercises?|movements?|the|your|a|an|and|then|to|for|of|feel|good|again|enough|in|there)\b)*[\s.!]*$/i;
    // R9-13 (27 Dec 2026): a coaching cue with no numbers ("If your shoulder pinches on bench, switch to dumbbells and tell
    // me.", "Make sure you brace hard on every rep.", "Don't go to failure on squats this week.", "Keep the weight light on
    // these.") is a note, not an exercise card. A line with a count stays a card ("Keep a neutral spine on deadlifts 3x5").
    var CUE_START = /^\s*(?:if|when|whenever|make\s+sure|be\s+sure|don'?t|do\s+not|never|keep|try\s+to|avoid|focus\s+on)\b/i;
    // R7-28 (27 Dec 2026): a line that starts "Take" is a rest line only when the rest itself follows ("Take 90 seconds
    // rest", "Take a 2 minute break", "Take a few minutes to catch your breath"), never "Take a 16kg kettlebell and do 20
    // swings, rest 60 seconds" (an exercise; its rest was the whole day's). The same test wherever a rest line is told
    // apart from an exercise (dayStatus, today(), the cards' rest and last exercise, groups(), the report).
    // R9-13 (27 Dec 2026): under a rest heading ("Sunday: Rest"), a line is a note (the day stays a rest day, on the page and
    // in the reminder alike) when it prescribes nothing (no sets, reps, hold, time, distance or interval: "Eat well and
    // sleep", "Nothing today", "Get 8k steps in", "Sleep in"), is about sleep, food or water ("Hydrate and sleep 8 hours."),
    // or is an optional walk ("Go for a walk if you like", "Walk 30 min if you feel like it"). "Foam roll 10 minutes",
    // "Stretch for 10 minutes if you're sore" and "Cat cow 2x10" there are still cards. remind.py rest_day_note, word for word.
    var REST_DAY_LIFE = /\b(?:sleep|nap|eat|meals?|food|nutrition|protein|hydrat\w*|drink|water|relax|chill|nothing|take\s+it\s+easy)\b/i;
    var REST_DAY_WALK = /\b(?:walk\w*|steps?|stroll\w*)\b[^.]*\b(?:if\s+you|optional(?:ly)?|feel\s+like)\b|\b(?:if\s+you|optional(?:ly)?)\b[^.]*\b(?:walk\w*|steps?|stroll\w*)\b/i;
    var PRESC_TIME = /\d\s*-?\s*(?:seconds?|secs?|s|minutes?|mins?|hours?|hrs?)\b|\d\s*(?:k|km|kms|mi|miles?|m|metres?|meters?|yds?|yards?)\b(?![^,;.]*\bsteps?\b)/i;
    // R10-8 (27 Dec 2026): read clause by clause (clausesOf): the sleep / food / water / relax clauses drop out, and on an
    // optional-walk line (REST_DAY_WALK) its walk and "if you" clauses too; the line is a note only when what is left
    // prescribes nothing. "Recovery run / 5 km easy, drink water after", "3x10 band pull aparts, then relax", "Easy swim 20
    // min, then eat a big meal" and "Bike 30 min easy, sip water throughout" are workouts (R9-13 read the whole line, so
    // the water clause made them notes); "Hydrate and sleep 8 hours.", "Walk 30 min if you feel like it, then relax" rest.
    var REST_DAY_OPT = /\b(?:walk\w*|steps?|stroll\w*|if\s+you|optional(?:ly)?|feel\s+like)\b/i;
    function prescribes(s) {
      var p = planOf(s);
      return !!(p.sets || p.plan || PRESC_TIME.test(s) || ivOf(s));
    }
    function restDayNote(l) {
      var s = String(l || "").trim(), opt = REST_DAY_WALK.test(s);
      var left = clausesOf(s).filter(function (c) { return !REST_DAY_LIFE.test(c) && !(opt && REST_DAY_OPT.test(c)); });
      return !left.length || !prescribes(left.join(", "));
    }
    // R10-27 (27 Dec 2026): a line that only says it is a rest day ("Rest day", "Rest day today", "Off day", "Day off") is a
    // note, never an exercise card (a plan of only that, too). R10-38, R10-19: a rest with no time ("Rest the remaining
    // minute", "Use the rest of the minute to rest") and a walk or jog back as recovery ("Walk back recovery", "Jog back as
    // recovery") are rest notes: no tick, no timer of their own. remind.py's _REST_DAY_ONLY / _REST_BARE.
    // R11-4 (28 Dec 2026): not a bare "Easy walk", "Easy jog" or "Recovery jog": that is the session itself (a card to tick).
    var REST_DAY_ONLY = /^\s*(?:(?:(?:full|complete|total|active)\s+)?(?:rest|recovery|off)[\s-]+day|day\s+off|off)(?:\s+today)?[\s.!]*$/i;
    var REST_BARE = /^\s*(?:then\s+)?(?:use\s+the\s+rest\s+of\s+the\s+(?:minute|interval|round)\s+to\s+(?:rest|recover)|rest\s+(?:for\s+)?the\s+(?:remaining|remainder|rest)(?:\s+of)?(?:\s+the)?(?:\s+(?:minute|interval|round|time))?|(?:(?:easy|slow)\s+)?(?:walk|jog)(?:\s+back)?(?:\s+(?:as|for))?\s+recovery|(?:walk|jog)\s+back(?:\s+to\s+(?:the\s+)?start)?)[\s.!]*$/i;
    // R11-4 (28 Dec 2026): a bare easy or recovery walk or jog is a rest note only right after a run's intervals or sprints
    // (layout); anywhere else it is the session ("Monday: Run / Easy walk", "Squats 3x10 / Easy jog": a card to tick).
    var REST_WALK = /^\s*(?:then\s+)?(?:recovery|easy|slow)\s+(?:walk|jog)[\s.!]*$/i;
    function noteKind(l, first) {
      var s = untag(l).trim(), p;
      if (!s.replace(/[^a-z0-9]/gi, "")) return "note";
      if (NOTE_TAG.test(s) || REST_DAY_ONLY.test(s)) return "note";  // R10-27
      if (REST_BARE.test(s)) return "rest";  // R10-38, R10-19
      p = planOf(s);
      // A rest on its own ("Rest 60 seconds", "60 second rest", "Take 2 minutes rest"): its own kind (no tick, as before).
      if (restOf(s) && !p.plan && !p.sets && !s.replace(/\b(?:take|then|and|a|an|the|for|of|full|rest(?:ing)?|break|between|each|sets?|rounds?|exercises?|seconds?|secs?|minutes?|mins?)\b|[^a-z]/gi, "")) return "rest";
      if (p.plan || p.sets || restOf(s) || (typeof ivOf === "function" && ivOf(s))) return restLine(s) && !p.sets ? "rest" : "";  // Tom's numbers: an exercise
      if (/^\s*(?:then\s+)?(?:take|rest)\b.*\b(?:breath|rest|break|recover)/i.test(s) && s.length <= 90 || REST_NOTE.test(s)) return "rest";  // "Take a few minutes to catch your breath", R9-31
      if (GREET.test(s) || /[!?][\s"”')\]]*$/.test(s)) return "note";
      if (CUE_START.test(s) && !/\d/.test(s)) return "note";  // R9-13
      var words = s.replace(/[^A-Za-z0-9' ]+/g, " ").trim().split(/\s+/).length, plain = !/\d/.test(s) && !knownEx(s) && !LEAD_VERB.test(s);
      // R8-48 (27 Dec 2026): "Tomorrow we go heavy again", "Today you rest up": a short sentence about the day is a note too
      // (three words or more; remind.py's _note_line reads every rule here the same way). R9-4: only with no numbers and no
      // lead verb ("Today finish with 100 burpees" is an exercise).
      if (STORY.test(s) && (s.length > 30 || plain && /^\s*(?:today|tomorrow)\b/i.test(s) && words >= 3)) return "note";
      if (first && plain && s.length <= 70 && words <= 10 && !/:\s*$/.test(s) && (HEAD_WORD.test(s) || DAY_WORD.test(s) || /\s[-–]\s/.test(s))) return "title";
      if (plain && s.length <= 40 && words <= 5 && (HEAD_WORD.test(s) || DAY_WORD.test(s))) return "head";
      if (s.length <= 90 && (/:\s*$/.test(s) || (/\b(?:are|include|will\s+be)\s*$/i.test(s) && !/[.,;]/.test(s)))) return "head";
      return "";
    }
    // "Monday upper intensive", "Saturday back intensive.": a day and a few words, as the first line of a one-day plan or
    // a day heading in a week plan (with ON_NOTES). → {name, dow, sub, lines: []} or null.
    // R7-3 (27 Dec 2026): remind.py loose_day reads it too (its regex is _LOOSE there, word for word; GREET and NOTE_TAG
    // are _GREET / _NOTE_TAG, for the notes a rest heading may have under it), so the reminder sees these days.
    function looseDay(l) {
      if (typeof ON_NOTES === "undefined" || !ON_NOTES) return null;
      var m = /^\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday|tues|thurs)\b[\s,.:\-–—]*(.*?)[.\s]*$/i.exec(String(l || ""));
      if (!m || /\d/.test(m[2]) || m[2].split(/\s+/).length > 6 || /[!?]/.test(m[2]) || noteKind(l, true) !== "title") return null;
      var w = m[1].toLowerCase(), dow = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(w.slice(0, 3));
      var full = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow];
      return { name: full, dow: dow, sub: m[2] ? m[2].replace(/^./, function (c) { return c.toUpperCase(); }) : "", lines: [], loose: true };
    }
    // A round block's header line (F14) → {n (rounds), rest, norest, iv (an EMOM header's timer)} or null.
    function blockHead(l) {
      var s = noLinks(l).trim(), m, n = 0, iv = null;
      if ((m = /^(?:then\s+)?(\d+)\s+(?:more\s+)?(?:rounds?|times)(?:\s+of)?(?:\s+(?:these|this|the\s+following))?\s*:?\s*$/i.exec(s))) n = m[1];
      else if ((m = /^(?:then\s+)?(\d+)\s+(?:more\s+)?rounds?\s*(?:of\s*)?(?:[-–:,(]|using\b|with\b)\s*(.*)$/i.exec(s)) && tailOk(m[2])) n = m[1];
      else if ((m = /^(?:circuit|round|block|part|hiit|amrap|finisher|burn[\s-]*out|complex)\b[^.]*?\b(?:repeat(?:ed)?|x|for|do)\s*(?:it\s+|this\s+)?(\d+)\s*(?:times|rounds|x)\b/i.exec(s))) n = m[1];
      // R8-36 (27 Dec 2026): "Circuit, 3 rounds:" too (its lines were cards of their own and the header a 3-set card); what
      // follows the rounds must hold no exercise ("Circuit, 3 rounds: 10 goblet squats, …" is a circuit on one line, R8-21).
      else if ((m = /^(?:circuit|block|part)\s*\d*\s*[:\-–,]\s*(\d+)\s+rounds?\b([^.]*)$/i.exec(s)) && tailOk(m[2])) n = m[1];
      else if ((m = /^(.*\S)\s+(\d+)\s+rounds?\s+(?:here|of\s+(?:these|this|the\s+following)|each)\s*[.:]?\s*$/i.exec(s)) && tailOk(m[1].replace(/\b\d+\s+rounds?\b/i, ""))) n = m[2];
      else if (/^(?:emom|every\s+minute\s+on\s+the\s+minute)\b[^.]*:\s*$|^\d+\s*-?\s*(?:minutes?|mins?)\s+emom\s*:?\s*$|^emom\s*(?:x\s*|for\s+)?\d+\s*(?:minutes?|mins?)?\s*:?\s*$/i.test(s) && (iv = ivOf(s))) {
        return { n: 0, rest: 0, norest: true, iv: iv };
      }
      // R9-40 (27 Dec 2026): "Do 3 rounds:", "Complete 3 rounds", "Repeat 3 times:" (with its colon: without one it may mean
      // the lines above), "Circuit x4" head a block like "3 rounds of:"; "12 min AMRAP", "AMRAP 12 min:", "As many rounds
      // as possible in 12 minutes:" head an AMRAP block (amrap: its minutes): its rounds are logged once, on its first line.
      else if ((m = /^(?:then\s+)?(?:do|complete|perform)\s+(\d+)\s+(?:more\s+)?(?:rounds?|times)(?:\s+of)?(?:\s+(?:these|this|the\s+following))?\s*[:.]?\s*$/i.exec(s))) n = m[1];
      else if (/:\s*$/.test(String(l)) && (m = /^repeat\s+(?:this\s+|these\s+|the\s+following\s+)?(\d+)\s*(?:times|rounds|x)\s*:?\s*$/i.exec(s))) n = m[1];
      else if ((m = /^(?:circuit|giant\s+set|round)\s*(?:[A-H]|\d)?\s*[x×]\s*(\d+)\s*:?\s*$/i.exec(s))) n = m[1];
      else if ((m = /^(?:(\d+)\s*-?\s*(?:minutes?|mins?)\s+AMRAP|AMRAP\s*(?:\(\s*)?(?:in\s+|for\s+)?(\d+)\s*-?\s*(?:minutes?|mins?)\s*\)?|as\s+many\s+rounds\s+as\s+possible\s+in\s+(\d+)\s*-?\s*(?:minutes?|mins?))\s*[:.]?\s*$/i.exec(s))) {
        return { n: 0, rest: 0, norest: true, iv: null, amrap: +(m[1] || m[2] || m[3]) };
      }
      n = parseInt(n, 10);
      if (!(n >= 2 && n <= 10)) return null;
      return { n: n, rest: restOf(s), norest: /\bno\s+(?:breaks?|rest(?:ing)?)\b/i.test(s), iv: null };
    }
    function tailOk(t) { t = String(t || "").replace(/\([^)]*\)/g, " "); var p = planOf(t); return !p.plan && !p.sets && !knownEx(t); }
    // groups() plus what each line is. → {lines, info, kind, wt, head}. Lines keep their places (a phone's ticks and sets
    // are kept by place). kind[i]: "" an exercise · "note" · "title" (the first line, the session's name) · "head" (a
    // heading) · "rest" (a rest line on its own, or "Take a few minutes to catch your breath") · "brest" (a round block's
    // rest line) · "block" (a block's header) · "link" (a line that is only a link: its button goes under the card above).
    // info[i] for a block's exercises: {g: {id, size, rest, sets, block: true, head, norest, iv}, pos}; head[i]: the block a
    // header opens. wt[i]: a weight carried from a heading ("Next put 135lb on the barbell and hit:") to the lines under it.
    function layout(raw) {
      var gp = groups(raw), lines = gp.lines, info = gp.info.slice(), kind = lines.map(function () { return ""; }), wt = [], head = [];
      // (typeof: the tests load these functions on their own, without the switches)
      var notes = typeof ON_NOTES !== "undefined" && ON_NOTES, blocks = typeof ON_BLOCKS !== "undefined" && ON_BLOCKS, links = typeof ON_LINKS !== "undefined" && ON_LINKS;
      // R1-1: a line right after a blank line, from this list's own marks (raw.brk, by place; planLines); as before, only
      // a line drawn as Tom wrote it (not a part split off a superset line).
      var rb = (raw && raw.brk) || {}, src = gp.src || [];
      // R11-3 (28 Dec 2026): compared without a draft's "— this week: …" (groups() reads lines untagged; raw keeps the tag).
      function brk(j) { return !!rb[src[j]] && lines[j] === untag(raw[src[j]]); }
      // R5-17: a rest day's lines (planDays' restDay mark) are notes, never exercise cards.
      if (raw && raw.restDay) { kind = kind.map(function (k) { return k || "note"; }); info = info.map(function () { return undefined; }); }
      if (!notes && !blocks && !links) return { lines: lines, info: info, kind: kind, wt: wt, head: head, src: src };
      var steps = false;
      lines.forEach(function (l, i) {
        if (raw && raw.restDay) return;  // R10-26: a rest day's lines stay plain notes ("Rest" was drawn as a ⏱ rest line)
        if (info[i]) { steps = false; return; }  // in a superset: an exercise
        if (links && linksOf(l).length && !noLinks(l).replace(/[^a-z]/gi, "")) { kind[i] = i ? "link" : "note"; return; }
        if (!notes) return;
        if (steps && !brk(i) && !/\d/.test(l) && !knownEx(l) && !(typeof ivOf === "function" && ivOf(l))) { kind[i] = "note"; return; }  // the steps under "The 8 steps of pull ups are"
        steps = false;
        kind[i] = noteKind(l, i === 0) || (raw.restDay || raw.restHead && typeof REST_LINE !== "undefined" && (REST_LINE.test(String(l).trim()) || restDayNote(l)) ? "note" : "");  // R5-17, R8-48, R9-13
        // R6-10 (27 Dec 2026): in the note before the first day, a long line of prose (more than 12 words) with no sets
        // ("Week 1, strength base. Keep 1-2 reps in the tank on everything this week…") is a note, though it holds a range:
        // it was a tickable "Week 1" exercise with its own Send. A line there with Tom's sets is still an exercise.
        if (kind[i] !== "rest" && REST_WALK.test(l) && i > 0) {  // R11-4
          var pv = i - 1; while (pv > 0 && kind[pv]) pv--;
          if (!kind[pv] && ((typeof ivOf === "function" && ivOf(lines[pv])) || planOf(lines[pv]).sets && /\b(?:sprints?|runs?|running|jog|strides?|hills?|repeats?|intervals?|row|rowing|bike|swim)\b/i.test(lines[pv]))) kind[i] = "rest";
        }
        if (!kind[i] && raw.intro && l.split(/\s+/).length > 12 && !planOf(l).sets && !(typeof ivOf === "function" && ivOf(l))) kind[i] = "note";
        if (kind[i] === "head" && /\b(?:steps?|cues?|points?|tips?)\b/i.test(l) && !/\d+\s+(?:rounds?|sets?)/i.test(l)) steps = true;
      });
      // R10-39 (27 Dec 2026): a lead-in with no numbers right before a heading or a round block ("From here, we'll get into ring
      // push ups supersetting with grip training. …" / "The circuits will be:", Tom's real h5) introduces it: a note.
      if (notes) lines.forEach(function (l, i) {
        if (kind[i] || info[i] || /\d/.test(l) || !/^\s*(?:(?:from\s+here|from\s+there|next|now|then)\s*,?\s+)?(?:we|you)(?:['’]ll|\s+will|['’]re\s+going\s+to)\s+(?:get\s+into|move\s+(?:on\s+)?to|go\s+into|work\s+on)\b/i.test(l)) return;
        var nx = lines[i + 1];
        if (nx != null && !info[i + 1] && (kind[i + 1] === "head" || (blocks && blockHead(nx)))) kind[i] = "note";
      });
      if (blocks) {
        var used = {}; info.forEach(function (x) { if (x) used[x.g.id] = 1; });
        var letters = "ABCDEFGH".split("").filter(function (c) { return !used[c]; });
        for (var i = 0; i < lines.length; i++) {
          if (info[i] || (kind[i] && kind[i] !== "head")) continue;
          // "… Repeat this superset for 5 rounds." right before a superset that gives no set count: its rounds.
          var rs = /\brepeat\s+(?:this|the|these)\s+(?:superset|super\s+set|circuit|pair|tri-?set)\s+(?:for\s+)?(\d+)\s*(?:rounds?|times|sets)\b[.!]?\s*$/i.exec(lines[i]);
          if (rs && info[i + 1] && info[i + 1].pos === 1 && !info[i + 1].g.sets && tailOk(lines[i].slice(0, rs.index)) && +rs[1] >= 2 && +rs[1] <= 10) {
            info[i + 1].g.sets = +rs[1]; info[i + 1].g.headed = true; kind[i] = "block"; head[i] = info[i + 1].g; continue;
          }
          var bh = blockHead(lines[i]);
          if (!bh) continue;
          var g = { id: letters.shift() || "H", size: 0, rest: bh.rest, sets: bh.n, block: true, head: lines[i], norest: bh.norest, iv: bh.iv, amrap: bh.amrap || 0 }, mem = [], j = i + 1;
          for (; j < lines.length; j++) {
            var lj = lines[j];
            if (j > i + 1 && brk(j)) break;                          // a blank line
            if (kind[j] === "link") continue;
            if (kind[j] === "rest") { kind[j] = "brest"; if (!g.norest) g.rest = g.rest || restOf(lj); continue; }
            if (info[j] || kind[j] || blockHead(lj) || planOf(lj).sets > 0 || (!g.iv && ivOf(lj)) ||
              /^\s*(?:next|then|from\s+there|lastly|finally|finish|burn[\s-]*out|after\s+that|now)\b/i.test(lj)) break;
            mem.push(j);
          }
          if (!mem.length) { g = null; continue; }
          kind[i] = "block"; head[i] = g;
          mem.forEach(function (k, p) { info[k] = { g: g, pos: p + 1 }; });
          g.size = mem.length;
          i = j - 1;
        }
      }
      if (typeof wtOf === "function") {
        var carry = null;
        lines.forEach(function (l, i) {
          if (brk(i) || kind[i] === "note" || kind[i] === "title") carry = null;
          if (kind[i] === "head" || kind[i] === "block") { var w = wtOf(l); carry = w && w.n === 1 ? w : null; return; }
          if (!kind[i] && carry && !wtOf(l)) wt[i] = carry;
        });
      }
      var tag = [], tagSeen = {};  // R10: a draft's suggestion, on the first card from its line
      // R11-33 (28 Dec 2026): a line split into several cards (a one-line superset) whose note has one "Name: …" part per card
      // ("— this week: Upright row: stay at 28 lb; Bicep curl: 22.5 lb") gives each card its own part, in card order (the
      // second card had no target); any other note stays whole on the first card.
      var perSrc = {}; lines.forEach(function (l, i) { var r = src[i]; if (r != null && !kind[i]) (perSrc[r] = perSrc[r] || []).push(i); });
      lines.forEach(function (l, i) {
        var r = src[i], say = r != null && raw ? draftTag(raw[r]) : "", mine = perSrc[r] || [];
        if (!say || tagSeen[r]) return;
        var parts = say.split(/\s*;\s*/);
        if (mine.length >= 2 && parts.length === mine.length && parts.every(function (x) { return /^[^:]*[a-z][^:]*:\s*\S/i.test(x); })) {
          // R12-26 (28 Dec 2026): each card its part without the label (the card names the movement): "This week: first: 22.5 kg"
          // and "This week: second: …" showed the draft's placeholder labels to the client.
          tagSeen[r] = 1; mine.forEach(function (j, k) { tag[j] = parts[k].replace(/^[^:]*[a-z][^:]*:\s*(?=\S)/i, ""); }); return; }
        tagSeen[r] = 1; tag[i] = say;
      });
      return { lines: lines, info: info, kind: kind, wt: wt, head: head, tag: tag, src: src };
    }
    function unit() { try { return localStorage.getItem("hmf-unit") === "kg" ? "kg" : "lb"; } catch (e) { return "lb"; } }
    var unitWatch = [];
    function setUnit(u) { try { localStorage.setItem("hmf-unit", u); } catch (e) {} unitWatch.forEach(function (f) { f(); }); }
    // "95 lb × 7, 8, 5 · RIR 2, 1, 0"; mixed weights "95×7, 100×8 lb"; no weight "7, 8, 5 reps". Unfilled sets are left out.
    // R10-23 (27 Dec 2026): one set of one rep is "1 rep". R10-40: side (each side) on a distance or minutes card says so
    // ("30, 30 m each side").
    function setsText(rows, kind, side) {
      // R11-17 (28 Dec 2026): each weight in the unit it was typed in (r.u; rows from before: the unit in use).
      var u = unit(), last = "", lastU = "", list = (rows || []).map(function (r) {
        var w = String(r.w || "").trim(), wu = w ? r.u || u : lastU || u; if (!w) w = last; last = w; lastU = wu;
        return { w: w, wu: wu, r: String(r.r || "").trim(), rir: r.rir || "", done: !!r.done };
      }).filter(function (r) { return r.r || r.done; });
      if (!list.length) return "";
      var reps = list.map(function (r) { return r.r || "✓"; }), ws = list.map(function (r) { return r.w; }), wk = list.map(function (r) { return r.w ? r.w + " " + r.wu : ""; });
      var same = wk.every(function (w) { return w === wk[0]; }), out;
      var what = kind === "each" ? " sec each side" : kind === "sec" ? " sec" : kind === "side" ? " reps each side" : kind === "rounds" ? " rounds" : /^(?:min|m|km|mi|yd|cal)$/.test(kind || "") ? " " + kind : " reps";  // R9-20: cardio minutes, a distance or calories
      // R5-10 (27 Dec 2026): sets only ticked (a circuit with no rep count): "✓, ✓, ✓ done", never "✓, ✓, ✓ reps".
      if (same && !ws[0] && reps.every(function (r) { return r === "✓"; })) out = reps.join(", ") + " done";
      else if (same && !ws[0]) out = reps.join(", ") + (what === " reps" && reps.length === 1 && reps[0] === "1" ? " rep" : what);
      else if (same) out = ws[0] + " " + list[0].wu + " × " + reps.join(", ");
      else {
        var groups = [];
        list.forEach(function (r) { var g = groups[groups.length - 1]; if (g && g.w === r.w && (!r.w || g.u === r.wu)) g.reps.push(r.r || "✓"); else groups.push({ w: r.w, u: r.wu, reps: [r.r || "✓"] }); });
        // R9-38 (27 Dec 2026): a set with no weight entered has no label ("20, 20; 95 lb × 9"): it wasn't "bodyweight" (Tom
        // wrote "with barbell"; the empty box only means nothing was typed). The report readers take such a group as no weight.
        out = groups.map(function (g) { return (g.w ? g.w + " " + g.u + " × " : "") + g.reps.join(", "); }).join("; ");
      }
      if (kind === "side" && ws.some(Boolean)) out += " each side";  // "20 lb × 15, 15 each side" (F19)
      if ((kind === "sec" || kind === "each") && ws.some(Boolean)) out += kind === "each" ? " sec each side" : " sec";  // D27: "20 lb × 30, 30 sec", a loaded hold, not reps
      if (/^(?:min|m|km|mi|yd|cal)$/.test(kind || "") && ws.some(Boolean)) out += " " + kind;  // R9-20: "50 lb × 40, 40 m", a loaded carry
      if (side && /^(?:min|m|km|mi|yd|cal)$/.test(kind || "")) out += " each side";  // R10-40
      if (list.some(function (r) { return r.rir; })) out += " · RIR " + list.map(function (r) { return r.rir || "–"; }).join(", ");
      return out;
    }
    function shortDate(d) { return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); }
    function log() {
      if (!opts.send) return null;  // Tom's preview, or a page without a link
      var key = /^hmf-log:[A-Za-z0-9_-]+:$/.test(opts.logKey || "") ? opts.logKey : "hmf-log:", fb = loadFb(key);  // XI-FREE (review 13): per link (index.html logKey)
      fb.mins = fb.mins || {}; fb.day = fb.day || "Today";
      var what = field(fb, key, ["what"], "What was it? e.g. surfing", 30);
      what.hidden = fb.type !== "Other";
      var mins = h("input", { class: "fb-in", type: "number", inputmode: "numeric", min: "1", max: "600", placeholder: "e.g. 90", "aria-label": "Minutes", style: "max-width:120px",
        oninput: function (e) { fb.mins[fb.type || ""] = e.target.value; saveFb(key, fb); } });
      mins.value = fb.mins[fb.type || ""] || "";
      var today = new Date(), iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
      var pick = h("input", { class: "fb-in", type: "date", max: iso(today), "aria-label": "Which day",
        oninput: function (e) { fb.date = e.target.value; saveFb(key, fb); } });
      pick.value = fb.date || ""; pick.hidden = fb.day !== "Earlier";
      var msg = h("div", { class: "fb-msg", hidden: true });
      // v65 (paid split, 28 Dec 2026): opts.free, a free member's log stays in their own app (Code.gs paid_reports).
      var logBtn = opts.free ? "Log it" : "Log it and tell " + CO.title;
      var sentText = function (l) { return "Logged: " + l + ". " + (opts.free ? "It's in your workout log on the Progress tab." : CO.title + " sees it in your messages below."); };
      if (fb.last && fb.last.cid && opts.queued) {  // logged offline (23 Dec 2026): waiting, sent, or cancelled
        var q = opts.queued(fb.last.cid);
        if (q !== "waiting") { if (q) fb.last = { at: q, line: sentText(fb.last.what) }; else delete fb.last; saveFb(key, fb); }
      }
      if (fb.last && Date.now() - Date.parse(fb.last.at) < 12 * 3600000) { msg.className = "fb-msg " + (fb.last.cid ? "wait" : "ok"); msg.hidden = false; msg.textContent = fb.last.line; }
      function day() {
        if (fb.day === "Yesterday") return new Date(Date.now() - 86400000);
        if (fb.day === "Earlier" && /^\d{4}-\d{2}-\d{2}$/.test(fb.date || "")) { var p = fb.date.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); }
        return fb.day === "Earlier" ? null : new Date();
      }
      var btn = h("button", { type: "button", class: "btn solid fb-send", text: logBtn, onclick: function () {
        var d = day(), type = fb.type === "Other" ? clean(fb.what, 30).replace(/·/g, "-") || "Other" : fb.type, m = parseInt(mins.value, 10);
        var err = !fb.type ? "Pick what you did first." : !d ? "Pick the day." : d > new Date() ? "That day hasn't happened yet." : "";
        if (err) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = err; return; }
        var text = ["✅ TRAINING LOG · " + shortDate(d), [type].concat(m > 0 && m <= 600 ? [m + " min"] : [], fb.effort ? [fb.effort] : []).join(" · ")];
        if (clean(fb.note, 300)) text.push("\"" + clean(fb.note, 300) + "\"");
        btn.disabled = true; btn.textContent = opts.free ? "Saving…" : "Sending…";  // v65
        opts.send(text.join("\n")).then(function (reply) {
          if (!reply || !reply.ok) throw new Error((reply && reply.error) || "");
          var said = type + ", " + shortDate(d);
          fb.last = reply.queued ? { at: new Date().toISOString(), cid: reply.cid, what: said, line: "Logged: " + said + ". Waiting to send — sends when you're back online." }
            : { at: new Date().toISOString(), line: sentText(said) };
          fb.note = ""; fb.effort = ""; fb.day = "Today"; fb.date = ""; saveFb(key, fb);
          if (opts.sent) opts.sent(reply);
        }).catch(function (e) {
          btn.disabled = false; btn.textContent = logBtn;
          msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = (e && e.message) || "That didn't send. Check your connection and try again.";
        });
      } });
      return h("div", { class: "fb-box lg-box" }, [h("p", { class: "fb-h" }, ["+ LOG OTHER TRAINING ", h("small", { text: "· judo, a run, anything not in the plan" })]),
        h("div", { class: "fb-row" }, ["What", seg(fb, key, ["type"], ["Judo", "Run", "Lift", "Other"], "What you did", function (v) {
          what.hidden = v !== "Other"; mins.value = fb.mins[v || ""] || ""; })]),
        what, h("div", { style: "height:8px" }),
        h("div", { class: "fb-row" }, ["Day", seg(fb, key, ["day"], ["Today", "Yesterday", "Earlier"], "Which day", function (v) {
          if (!v) { fb.day = "Today"; saveFb(key, fb); }
          pick.hidden = fb.day !== "Earlier"; })]), pick,
        h("div", { class: "fb-row" }, ["Minutes", mins]),
        h("div", { class: "fb-row" }, ["Effort", seg(fb, key, ["effort"], ["Easy", "Normal", "Hard"], "How hard was it")]),
        field(fb, key, ["note"], opts.free ? "Anything to remember? e.g. lots of randori, knee felt fine" : "Anything " + CO.name + " should know? e.g. lots of randori, knee felt fine", 300, 2),  // v65: a free member's own log
        h("div", { style: "height:8px" }), btn, msg]);
    }
    // Tom's preview (F3, 27 Dec 2026): how many of his lines show as notes. days: each day's lines. → a line or null.
    function notesSaid(days) {
      var n = 0;
      days.forEach(function (ls) { var gp = layout(ls); gp.kind.forEach(function (k) { if (k === "note" || k === "title" || k === "head") n++; }); });
      if (!n) return null;
      return h("p", { class: "tp-count-n", text: (n === 1 ? "1 line shows as a note" : n + " lines show as notes") + ": no tick, not counted, not in their report. Start a line with \u201cNote:\u201d to make it one." });
    }
    // kg plans log in kg (F13, 27 Dec 2026): a phone that never picked lb or kg, with nothing logged in lb (no set typed
    // on it, no report saying "lb ×"), takes kg once when most of Tom's weights are in kg. The LB ⇄ KG switch still works.
    function autoUnit(text) {
      if (typeof ON_WEIGHT === "undefined" || !ON_WEIGHT || !opts.history) return;  // only the client's own page (not Tom's "Logs as" check)
      try {
        if (localStorage.getItem("hmf-unit")) return;
        var kg = (String(text).match(/\d\s*(?:kgs?|kilos?)\b/gi) || []).length, lb = (String(text).match(/\d\s*(?:lbs?|pounds?)\b/gi) || []).length;
        if (kg <= lb) return;
        // XI-FREE (review 7): the track reports and the My week logs (hmf-wk) count too.
        if ((opts.history ? opts.history() || [] : []).concat(window.HMFPrivate && window.HMFPrivate.reports ? window.HMFPrivate.reports() : []).some(function (m) { return m && m.from === "client" && /\d\s*lb ×/.test(m.text || ""); })) return;
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && /^hmf-(?:tp|tk|wk|cw):.*fb$/.test(k) && /"w":"\s*\d/.test(localStorage.getItem(k) || "")) return; }
        localStorage.setItem("hmf-unit", "kg"); localStorage.setItem("hmf-unit-auto", new Date().toISOString());
      } catch (e) {}
    }
    // Exercises with sets but no rest, for Tom's "send without rest times?" check. None if a line of its own sets a rest.
    // R9-2 (27 Dec 2026): a rest line covers the cards cardRests gives it (the card or superset above it, or the whole day),
    // day by day, as the client's cards read it; any other exercise with Tom's sets and no rest is listed (it was "any rest
    // line anywhere: nothing to ask"). With several days, a superset or circuit is named with its day.
    // R11-29, R12-8 (28 Dec 2026): whether a card's bold title is its name (nm, the report's) rather than the first clause of
    // Tom's line (cutL = lineParts of the line, lead0 = its rest lead-in): when the name is another part of the line ("The
    // first exercise will be reverse nordics" → "Reverse nordics"), the first clause without Tom's sets ("3 sets of 15 second
    // tuck L sits" → "Tuck L sits"), a warm-up's name with what is done in it ("Warm up: scap pull ups"), or every movement
    // of a rounds line (R13-17). R13-9, R14-9: the card and the "Send without rest times?" ask (restCheck) both use it.
    function nameTitles(nm, cutL, lead0) {
      var first = cutL.first, plain0 = first.replace(/^(?:the|an?)\s+(?=\S)/i, "").replace(PRESCRIPTION, "").replace(/[.\s]+$/, "");
      if (!nm || !plain0 || cutL.head) return false;
      var n = nm.toLowerCase(), p = plain0.toLowerCase();
      if (!lead0 && n !== p && n.indexOf(p) !== 0) return true;
      return n === p ? first.replace(/^(?:the|an?)\s+(?=\S)/i, "").toLowerCase().indexOf(n) !== 0
        : n.indexOf(p + ": ") === 0 || (n.indexOf(p) === 0 && /^(?:,\s|\s+and\s)/i.test(nm.slice(plain0.length)) && !/\d/.test(nm.slice(plain0.length)));
    }
    // The card's bold title for a line, as the card draws it (without a superset's warm-up source): restCheck's names.
    function cardTitle(l) {
      var lead0 = restLead(l), cutL = lineParts(lead0 ? String(l).slice(lead0.at) : l), nm = tidyName(exName(l));
      return nameTitles(nm, cutL, lead0) ? nm : cutL.first;
    }
    function restCheck(text) {
      var days = planDays(text), segs = [], out = [];
      if (days.length) days.forEach(function (d) { if (!(d.lines && d.lines.restDay)) segs.push({ name: d.dow >= 0 || d.num ? d.name : "", lines: d.lines }); });
      else {
        var all = planLines(text), keep = [], raw0;
        all.forEach(function (l, i) { if (!dayLine(l)) keep.push(i); });
        raw0 = keep.map(function (i) { return all[i]; });
        if (all.brk) { var b0 = {}; Object.defineProperty(raw0, "brk", { value: b0, writable: true, configurable: true }); keep.forEach(function (i, k) { if (all.brk[i]) b0[k] = 1; }); }  // R1-1
        segs.push({ name: "", lines: raw0 });
      }
      segs.forEach(function (sg) {
        var gp = layout(sg.lines), lines = gp.lines, cr = cardRests(gp), tag = segs.length > 1 && sg.name ? " (" + sg.name + ")" : "";
        lines.forEach(function (l, i) {
          if (gp.kind[i] || restLine(l)) return;  // Tom's notes, a block's header, rest lines (27 Dec 2026)
          var g = gp.info[i] && (gp.info[i].g.size >= 2 || gp.info[i].g.block) ? gp.info[i] : null;
          if (g && g.g.block) { if (g.pos === g.g.size && !g.g.rest && !g.g.norest && !g.g.iv && !cr.day) out.push("Circuit " + g.g.id + tag); return; }  // F14: its rest between rounds
          if (g) { if (g.pos === g.g.size && !cr.rest[i]) out.push("Superset " + g.g.id + tag); return; }  // one rest, after its last exercise
          // R10-18 (27 Dec 2026): any card with set rows (planOf's rows, as the card draws them: "Dead hang 3 x max", "Plank 3
          // rounds of 45 sec"), not only a "3x8" or "3 sets" wording.
          var c0 = lineParts(noLinks(l)).line;
          // R11-6 (28 Dec 2026): an interval card (ivOf) runs its own work / rest timer, as the card draws it: nothing to ask.
          if (planOf(c0).rows > 1 && !amrapRounds(c0) && !ivOf(c0) && !ownRest(c0) && !cr.rest[i] && !cr.none[i]) out.push(l);
        });
      });
      return out.map(function (l) {
        if (/^(?:Superset|Circuit) [A-H](?: \(|$)/.test(l)) return l;
        // R11-30 (28 Dec 2026): the card's own bold title (lineParts), without a trailing stop, cut at a word with "…" past 70
        // letters (it was cut mid-word at 50: "Barbell back squat - 2x20 with barbell 1xAMRAP wit").
        // R13-9, R14-9 (28 Dec 2026): the title the card below shows (cardTitle), not the line's raw first clause ("3 sets of 30
        // second one arm straight arm planks …" for the card "One arm straight arm planks on each side").
        var first = cardTitle(noLinks(l)).replace(/[\s.,;:!]+$/, "");
        first = shortName(first, 70);
        return first;
      });
    }
    // Where a client's ticks, sets and videos are kept (27 Dec 2026, D1): a Fix keeps the plan's sent_at, so they stay by
    // place. → one entry per day as training() lays them out (k: the day's part of the log key, "" for a one-day plan,
    // else "0:", "1:", …), each with its exercise lines' places (i, as exerciseList counts them, notes included) and names.
    // Tom's dashboard compares a Fix with the plan it replaces (HMFPlan(h, {shape: fn}) hands this over). Changes nothing.
    function logShape(text) {
      var days = planDays(text), out = [];
      function one(k, lines) {
        var gp = layout(lines), ex = [];
        gp.lines.forEach(function (l, i) { if (!gp.kind[i]) ex.push({ i: i, name: exName(noLinks(l)) }); });
        out.push({ k: k, ex: ex });
      }
      if (days.length < 2) {
        var lines = planLines(text), d1 = lines.length > 1 ? dayLine(lines[0]) : null;
        one("", d1 ? brkCat(d1.lines, lines, 1) : lines);
      } else days.forEach(function (d, i) { one(i + ":", d.lines); });
      return out;
    }
    if (typeof opts.shape === "function") opts.shape(logShape);
    // Workout tracks (Luke-only until Tom agrees, private.js): one workout's cards with the same logger, rest timer and
    // report, kept under key (weekKey gives this week's), and its done / in-progress state.
    // day ("Monday", My week in private.js): today's set grids start open, other days folded, and the report names the day.
    function workout(lines, key, day) { return exerciseList(planLines((lines || []).join("\n")), key, day || ""); }
    function weekKey(prefix) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return prefix + "w" + d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + ":"; }
    // Living rank (private.js, Luke-only, 25 Dec 2026): per exercise (its canon name), the best set in the workout reports:
    // the most reps in one set (any weight), the most reps with no added weight, and the best estimated 1RM in lb (Epley,
    // reps capped at 12, as the assessment scores a lift). Timed holds are left out.
    function bests(msgs) {
      var out = {};
      workouts(msgs).forEach(function (w) { w.items.forEach(function (x) {
        if (!x.did || x.did === "not done" || x.did === "done" || /\bsec\b/.test(x.did)) return;
        // R10-7 (27 Dec 2026): a distance, calories or minutes is never reps ("400, 400 m", "45 min"), nor an EMOM's rounds.
        if (/\s(?:min|m|km|mi|yd|cal)(?:\s+each\s+side)?$/.test(String(x.did).split(" · RIR")[0].trim()) || /\bof\s+\d+\s+rounds\b/.test(x.did)) return;
        var c = canon(x.name), b = out[c.name] = out[c.name] || { reps: 0, repsAt: "", e1rm: 0, e1rmAt: "", set: "" };
        var sets = setList(x.did);
        if (!sets.length) sets = (String(x.did).split(" · RIR")[0].match(/\d+/g) || []).map(function (n) { return { w: 0, r: parseInt(n, 10) }; });
        sets.forEach(function (st) {
          if (!(st.r > 0) || st.r > 500) return;
          if (st.r > b.reps) { b.reps = st.r; b.repsAt = w.at; }
          if (st.w > 0) { var e = st.r > 1 ? st.w * (1 + Math.min(st.r, 12) / 30) : st.w; if (e > b.e1rm) { b.e1rm = e; b.e1rmAt = w.at; b.set = (Math.round(st.w * 2) / 2) + " lb × " + st.r; } }
        });
      }); });
      return out;
    }
    // The demo library (private.js, Luke-only, 25 Dec 2026): the very buttons and players shown under an exercise, for one
    // of Tom's clips and/or a stand-in (both: side by side, each button named), plus the demo's note. pid: a redraw
    // opens the same player again.
    function demo(clip, stand, pid) {
      var both = !!(clip && stand), cb = clip ? clipPlayer(clip, pid && pid + "tc", both) : null, sb = stand ? standPlayer(stand, pid && pid + "yt", both) : null;
      var note = (stand && stand.note) || (clip && clip.note) || "";
      return { btns: [cb && cb.btn, sb && sb.btn].filter(Boolean), boxes: [cb, sb].filter(Boolean), note: note ? h("p", { class: "tc-info", text: note }) : null };
    }
    // Finish an unsent report (27 Dec 2026, Luke: fix all bugs). Ticks and sets are kept under the plan's sent_at, so when
    // Coach Tom sent a new plan before a workout's report went, that workout dropped off the page and never reached him.
    // For a training plan replaced in the last 8 days, each day with something logged (this week or last) and no report
    // sent from this phone gets a card on top, "Finish your report for Tuesday": Open and send shows that day's cards as
    // they were, with the usual Send button; Not now hides it on this phone. A Fix keeps sent_at, so it never needs this.
    // earlier: the page's Earlier plans; cur: the current training plan. → [] when there's nothing to finish.
    function unsent(earlier, cur) {
      if (!opts.send || !Array.isArray(earlier)) return [];
      var out = [], seen = {}, now = Date.now(), mons = [0, 7].map(function (back) {
        var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - back);
        return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      });
      earlier.forEach(function (p) {
        if (!p || p.kind !== "training" || p.fix || !p.text || !p.sent_at || (cur && cur.sent_at === p.sent_at)) return;
        var gone = Date.parse(p.replaced_at || "") || 0;
        if (!gone || now - gone > 8 * 86400000) return;
        var days = planDays(p.text), list;
        if (days.length < 2) {
          var lines = planLines(p.text), one = lines.length > 1 ? dayLine(lines[0]) : null;
          var loose = !one && lines.length > 1 && typeof looseDay === "function" ? looseDay(lines[0]) : null, nm = one ? one.name : loose ? loose.name : "";  // F3
          list = [{ name: nm, day: nm, sub: one ? one.sub || "" : "", lines: one ? brkCat(one.lines, lines, 1) : lines, sfx: "" }];
        } else list = days.map(function (d, i) { return { name: d.name, day: d.dow >= 0 || d.num ? d.name : "", sub: d.sub || "", lines: d.lines, sfx: i + ":" }; });  // D4: "Day 2" too
        mons.forEach(function (mon, w) { list.forEach(function (d) {
          var k = "hmf-tp:" + p.sent_at + ":w" + mon + ":" + d.sfx;
          if (seen[k] || dayState(k) !== "going" || (!w && reportedThisWeek(d.lines))) return;
          try { if (localStorage.getItem(k + "nx")) return; } catch (e) {}
          seen[k] = 1; out.push(finishCard(k, d, p));
        }); });
      });
      return out;
    }
    function finishCard(k, d, p) {
      var body = h("div", { hidden: true }), btns, from = new Date(p.sent_at);
      var card = h("div", { class: "tp-unsent", style: "margin:12px 0;padding:12px;border:1px solid var(--gold-dim, rgba(255,202,87,.35));border-left:3px solid var(--gold)" }, [
        h("p", { style: "margin:0 0 4px;font:700 14px/1.35 var(--body);color:var(--gold)", text: "Finish your report for " + (d.name || "your last workout") }),
        h("p", { class: "note", style: "margin:0 0 10px", text: "A new plan came before this workout's report went. What you logged is still here" +
          (isNaN(from) ? "" : ", from " + CO.poss(CO.title) + " plan of " + from.toLocaleDateString([], { day: "numeric", month: "long" })) + (opts.free ? ". Save it to your log." : ". Send it so " + CO.title + " sees it.") }),  // v65 review M2
        btns = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px" }, [
          h("button", { type: "button", class: "btn solid", text: opts.free ? "Open and save" : "Open and send", onclick: function () { btns.style.display = "none"; body.hidden = false; body.replaceChildren.apply(body, exerciseList(d.lines, k, d.day, { sub: d.sub })); } }),
          h("button", { type: "button", class: "btn", text: "Not now", onclick: function () { try { localStorage.setItem(k + "nx", "1"); } catch (e) {} card.remove(); } })]),
        body]);
      return card;
    }
    return { training: training, restOf: restOf, restCheck: restCheck, log: log, calendar: calendar, workout: workout, weekKey: weekKey, state: dayState, demo: demo, today: today, unsent: unsent,
      report: function (text, ctx) { return report(text, ctx && ctx.history ? Object.assign({}, ctx, { history: latestReports(ctx.history) }) : ctx); },
      // D20: custom workouts are read as reports here (unlabel), so their pain and their workouts count too.
      signals: function (msgs, planAt, handledAt, plans, opts) { return signals(unlabel(latestReports(msgs)), planAt, handledAt, plans, opts); },
      progress: function (msgs, title, popts) { return progress(unlabel(latestReports(msgs)), title, popts); },
      highlight: function (msgs, hopts) { return highlight(unlabel(latestReports(msgs)), hopts); },
      emptyReport: emptyReport,  // R12-21
      // The week's workouts stay Tom's plan workouts (a custom one never fills his plan); pain counts from every report.
      weekStatus: function (planText, msgs) { var l = latestReports(msgs), w = weekStatus(planText, l); if (!w.pain) w.pain = weekStatus(planText, unlabel(l)).pain; return w; },
      bests: function (msgs) { return bests(latestReports(msgs)); } };
  };
  // index.html: while the video picker or a clip player is open, hold redraws; onFree(fn) runs fn once neither is
  // (25 Dec 2026). picking/onPicked are the older names.
  window.HMFPlan.busy = busy;
  window.HMFPlan.linkify = linkify;  // C2: Coach Tom's messages on the client page (index.html), links as buttons
  window.HMFPlan.intervals = timer.intervals;  // custom cardio's interval timer (private.js, 25 Dec 2026)
  window.HMFPlan.intervalsOn = timer.running;
  window.HMFPlan.latestReports = latestReports;  // D19: weekview.js, draftweek.js, draftnotes.js and coach.html count with it
  window.HMFPlan.replacedReports = replacedReports;
  window.HMFPlan.unlabel = unlabel;  // D20: custom workouts as reports, for every count
  window.HMFPlan.notePain = notePain;  // D8: a report note that reads as pain (weekview.js, draftnotes.js)
  // Above / below plan by today's rules from Tom's line (liveFlags, inside HMFPlan; D25 follow-up), for readers outside
  // it: draftweek.js. One reader instance, made the first time it's asked for; changes nothing.
  var flagReader = null;
  // R13-27 (28 Dec 2026): a client's plans as [{text, at}] (the current one and the earlier ones, not fixes), for the readers'
  // flags by Tom's line (signals, report, weekview).
  window.HMFPlan.plansOf = function (it) {
    var out = ((it && it.earlier) || []).filter(function (p) { return p && p.kind === "training" && !p.fix && p.text; }).map(function (p) { return { text: String(p.text), at: p.sent_at }; });
    // R17-3 (28 Dec 2026): fixedAt, when a Fix last changed the current plan (a Fix keeps sent_at): reports sent before it
    // were written against the text before the Fix, which the dashboard doesn't have, so they keep their stored flags.
    if (it && it.training && (it.training.plan || it.training.text)) out.push({ text: String(it.training.plan || it.training.text), at: it.training.sent_at, fixedAt: it.training.fixed_at || "" });
    return out;
  };
  window.HMFPlan.liveFlags = function (name, did, line) {
    if (!flagReader) window.HMFPlan(function () { return null; }, { read: function (x) { flagReader = x; } });
    return flagReader && flagReader.liveFlags ? flagReader.liveFlags(name, did, line) : null;
  };
  // R13-27: the plan line a report item came from (weekview.js), "" for none.
  window.HMFPlan.lineOf = function (name, plan) {
    if (!flagReader) window.HMFPlan(function () { return null; }, { read: function (x) { flagReader = x; } });
    return flagReader && flagReader.lineOf ? flagReader.lineOf(name, plan) : "";
  };
  // R17-5: the one no-work test (every exercise not done, pain or a note said), for weekview.js and readers outside.
  window.HMFPlan.noWork = function (text) {
    if (!flagReader) window.HMFPlan(function () { return null; }, { read: function (x) { flagReader = x; } });
    return !!(flagReader && flagReader.noWork && flagReader.noWork(text));
  };
  // R12-21: the one "empty report" test (every exercise not done, nothing said), for draftweek.js; changes nothing.
  window.HMFPlan.emptyReport = function (text) {
    if (!flagReader) window.HMFPlan(function () { return null; }, { read: function (x) { flagReader = x; } });
    return !!(flagReader && flagReader.emptyReport && flagReader.emptyReport(text));
  };
  // Round 5/6 (28 Dec 2026): Needs a look's options for one client (coach.html, both places it reads signals). painPlanAt
  // is when a plan of his last dealt with pain: only his own fresh send, the training plan's sent_at. A plan he scheduled
  // that went out on its own (written before the report) doesn't count, and a Fix (often a typo) never does, for any plan.
  window.HMFPlan.painPlanAt = function (it) {
    var p = it && it.training;
    if (!p || typeof p !== "object") return "";
    var rel = p.released === true || (it.released || []).some(function (x) { return x && x.kind === "training" && String(x.sent_at) === String(p.sent_at); });
    return rel ? "" : String(p.sent_at || "");
  };
  window.HMFPlan.painOpts = function (it, painStays) { return { painStays: !!painStays, painPlanAt: window.HMFPlan.painPlanAt(it) }; };
  window.HMFPlan.isCustom = function (text) { var l = String(text || "").split("\n"); return CUSTOM_RX.test(l[0]) && /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(l[1] || ""); };
  window.HMFPlan.onFree = function (fn) { if (!busy()) fn(); else pickWaiters.push(fn); };
  window.HMFPlan.picking = busy;
  // A tap on a bottom tab (index.html) is the person's own move: the open clip closes and the page redraws at once (the
  // clip's hold is only for redraws that come by themselves). The video picker's hold stays.
  window.HMFPlan.letGo = function () { if (tcOpen) { try { tcOpen(); } catch (e) {} } if (playing) { playing = null; openClip = null; freed(); } };
  window.HMFPlan.onPicked = window.HMFPlan.onFree;
})();
