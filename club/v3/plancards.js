// Coach Tom's training plans as cards (Luke, 21 Dec 2026), shared by the client page (index.html) and Tom's dashboard
// (coach.html, as a live preview under his training box). Plain rules run on the phone, no AI: Tom keeps writing free
// text, one exercise per line. Each line becomes a numbered card with its sets, reps, holds and rests in gold and a Done
// tick (kept on that phone only). Day names on their own lines ("Monday:", "Tue - legs") fold a week by day, today's
// first; a one-day plan's "Tuesday: Easy run" first line is its heading.
//   HMFPlan(h).training(title, {text, sent_at}, preview) → nodes. preview: Tom's view, nothing is kept.
// Workout reports (Luke, 22 Dec 2026): on the client page each workout gets an optional check-in (sleep, energy, a
// note), a log on each ticked exercise (what they did, Easy / Normal / Hard, pain) and "How did it go?". Send makes
// one plain-text message ("📋 WORKOUT REPORT …", under the script's 2,000 characters) in their thread with Tom;
// report(text) draws that message as a card on both pages. Kept on the phone until sent, under the ticks' key + "fb".
//   HMFPlan(h, {send(text) → Promise<reply>, sent(reply)}).training(...);  HMFPlan(h).report(text) → node or null.
(function () {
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
    ".tp-ex .tick { width: 40px; height: 40px; border: 1px solid var(--frame-dim); background: transparent; color: var(--muted); font: 700 18px var(--body); cursor: pointer; }",
    ".tp-ex.done { border-color: rgba(95,237,187,.45); }",
    ".tp-ex.done .t { color: var(--muted); }",
    ".tp-ex.done .tick { border-color: var(--done); color: #03140d; background: var(--done); }",
    "details.tp-day { border-top: 1px solid var(--frame-dim); padding: 10px 0 2px; }",
    "details.tp-day summary { cursor: pointer; font: 700 14px var(--body); color: var(--ice); letter-spacing: .04em; padding: 4px 0 8px; }",
    "details.tp-day summary small { color: var(--muted); font: 500 12px var(--mono); margin-left: 6px; }",
    "details.tp-day .tp-sub { font: 500 13px/1.4 var(--body); color: var(--muted); margin: 0 0 8px; }",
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
    "textarea.fb-in { overflow: hidden; resize: none; }",
    ".fb-send { margin-top: 4px; width: 100%; }",
    ".fb-ex[hidden], .fb-in[hidden], .fb-msg[hidden] { display: none !important; }",
    ".fb-msg { font: 500 13px/1.4 var(--body); margin-top: 8px; color: var(--muted); }",
    ".fb-msg.ok { color: var(--done); } .fb-msg.err { color: var(--warn); }",
    ".thread:has(.bubble.report) { max-height: 78vh; }",
    ".bubble.report { max-width: 100%; width: 100%; box-sizing: border-box; white-space: normal; }",
    ".wr-h { font: 700 12px var(--mono); letter-spacing: .12em; color: var(--gold); margin: 0 0 8px; }",
    ".wr-pain { border: 1px solid var(--warn); color: var(--warn); padding: 8px 10px; margin: 0 0 8px; font: 600 14px/1.4 var(--body); }",
    ".wr-line { margin: 0 0 6px; font: 400 14px/1.45 var(--body); }",
    ".wr-line b { color: var(--muted); font-weight: 600; }",
    ".wr-note { margin: 0 0 8px; font: italic 400 14px/1.45 var(--body); color: var(--text); }",
    ".wr-ex { display: grid; grid-template-columns: 22px 1fr auto; gap: 8px; padding: 7px 0; border-top: 1px solid var(--frame-dim); font: 400 14px/1.4 var(--body); }",
    ".wr-ex .n { color: var(--frame); font-weight: 800; }",
    ".wr-ex .did { display: block; color: var(--muted); font-size: 13px; }",
    ".wr-ex .pain { display: block; color: var(--warn); font-size: 13px; }",
    ".wr-ex.wr-skip { opacity: .55; }",
    ".wr-tag { font: 700 11px var(--mono); letter-spacing: .08em; padding: 3px 6px; border: 1px solid var(--frame-dim); align-self: start; white-space: nowrap; }",
    ".wr-tag.easy { color: var(--ice); border-color: var(--ice); } .wr-tag.right, .wr-tag.normal { color: var(--done); border-color: var(--done); } .wr-tag.hard { color: var(--gold); border-color: var(--gold); }"
  ].join("\n");
  document.head.appendChild(st);

  window.HMFPlan = function (h, opts) {
    opts = opts || {};
    function training(title, p, preview) {
      if (!p || !p.text) return [];
      var days = planDays(p.text), sent = new Date(p.sent_at || 0), key = preview ? null : "hmf-tp:" + (p.sent_at || "") + ":";
      var when = preview ? h("p", { class: "tp-when", text: "Preview · how it looks on their page" })
        : p.sent_at ? h("p", { class: "tp-when", text: "From Coach Tom · " + sent.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) }) : null;
      var head = title ? h("h3", { style: "margin:14px 0 4px;font:700 13px/1.3 var(--body);letter-spacing:.12em;color:var(--gold)", text: title }) : null;
      if (days.length < 2) {
        var lines = planLines(p.text), one = lines.length > 1 ? dayLine(lines[0]) : null;
        if (one) lines = one.lines.concat(lines.slice(1));
        var label = one ? h("p", { class: "tp-day1", text: one.name + (one.sub ? " · " + one.sub : "") }) : null;
        return [head, label, when].filter(Boolean).concat(exerciseList(lines, key, one ? one.name : ""));
      }
      var today = new Date().getDay();
      return [head, when].filter(Boolean).concat(days.map(function (d, i) {
        var box = h("details", { class: "tp-day" }, [h("summary", {}, [d.name, d.dow === today ? h("small", { text: "TODAY" }) : null]),
          d.sub ? h("p", { class: "tp-sub", text: d.sub }) : null].concat(exerciseList(d.lines, key && key + i + ":", d.dow >= 0 ? d.name : "")));
        if (d.dow === today || (preview && i === 0)) box.open = true;
        return box;
      }));
    }
    function planLines(text) {
      return String(text).split(/\n+/).map(function (l) { return l.replace(/^\s*(?:[•\-*·–]|\d+[.)])\s*/, "").trim(); }).filter(Boolean);
    }
    var DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    // "Tuesday: Easy run" → {name "Tuesday", sub "Easy run"}; a longer or numbered rest becomes its first exercise.
    function dayLine(l) {
      var m = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s*(?:[:\-–—]\s*(.*))?$/i.exec(l);
      var full = m && /^(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thur?s?|fri|sat)\b/i.test(l);
      if (!(m && full && (m[2] != null || l.length <= 12))) return null;
      var d = { name: l.replace(/\s*[:\-–—].*$/, "").replace(/^./, function (c) { return c.toUpperCase(); }), dow: DOW.indexOf(m[1].toLowerCase()), sub: "", lines: [] };
      var rest = (m[2] || "").trim();
      if (rest) { if (rest.length <= 40 && !/\d/.test(rest)) d.sub = rest.replace(/^./, function (c) { return c.toUpperCase(); }); else d.lines.push(rest); }
      return d;
    }
    function planDays(text) {
      var out = [], cur = null;
      planLines(text).forEach(function (l) {
        var d = dayLine(l);
        if (d) out.push(cur = d);
        else if (cur) cur.lines.push(l);
        else { cur = { name: "Before the week", dow: -1, sub: "", lines: [l] }; out.push(cur); }
      });
      return out.filter(function (d) { return d.dow >= 0; }).length >= 2 ? out : [];
    }
    // "Next go into decline push ups, elevate…" → bold "Decline push ups", then the rest; numbers in gold.
    var LEAD = /^(?:(?:next|then|from there|after that|lastly|finally|to finish|and)\s*,?\s*)+(?:(?:go into|move (?:on )?to|hit|do)\s+)?/i;
    var NUM = /(\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?|\d+(?:\s*[-–]\s*\d+)?\s+sets?(?:\s+of\s+\d+(?:\s*[-–]\s*\d+)?(?:\s+(?:seconds?|secs?|minutes?|mins?|reps?))?)?|\d+(?:\s*[-–]\s*\d+)?\s*(?:seconds?|secs?|minutes?|mins?|reps?)\b)/gi;
    function withNumbers(text) {
      var parts = [], last = 0, m; NUM.lastIndex = 0;
      while ((m = NUM.exec(text))) {
        if (m.index > last) parts.push(text.slice(last, m.index));
        parts.push(h("span", { class: "num", text: m[0].replace(/(\d)\s*x\s*(\d)/i, "$1×$2") }));
        last = m.index + m[0].length;
      }
      if (last < text.length) parts.push(text.slice(last));
      return parts;
    }
    // key: where this phone keeps the ticks (null in Tom's preview: nothing is kept). day: "Tuesday" or "".
    function exerciseList(lines, key, day) {
      var done = lines.map(function (_, i) { try { return !!key && localStorage.getItem(key + i) === "1"; } catch (e) { return false; } });
      var fb = key && opts.send ? loadFb(key) : null;
      var count = h("p", { class: "tp-count" });
      function tally() { var n = done.filter(Boolean).length; count.textContent = n ? n + " of " + lines.length + " done" : ""; count.style.display = n ? "" : "none"; }
      var names = [];
      var items = lines.map(function (l, i) {
        var line = l.replace(LEAD, "");
        line = line.charAt(0).toUpperCase() + line.slice(1);
        var cut = line.search(/[,.]\s/), first = cut > 0 && cut <= 70 ? line.slice(0, cut) : line, rest = cut > 0 && cut <= 70 ? line.slice(cut + 1).trim() : "";
        rest = rest.charAt(0).toUpperCase() + rest.slice(1);
        names.push(first.length > 60 ? first.slice(0, 57) + "…" : first);
        var log = fb ? exerciseLog(fb, key, i, line) : null;
        var li = h("li", { class: "tp-ex" + (done[i] ? " done" : "") }), btn = h("button", { type: "button", class: "tick", "aria-pressed": done[i] ? "true" : "false",
          "aria-label": "Mark exercise " + (i + 1) + " done", text: "✓", onclick: function () {
            done[i] = !done[i]; li.classList.toggle("done", done[i]); btn.setAttribute("aria-pressed", done[i] ? "true" : "false");
            if (key) try { if (done[i]) localStorage.setItem(key + i, "1"); else localStorage.removeItem(key + i); } catch (e) {}
            if (log) log.hidden = !done[i];
            tally(); } });
        [h("div", { class: "n", text: String(i + 1) }), h("div", { class: "t" }, [h("b", {}, withNumbers(first))].concat(rest ? withNumbers(rest) : [])), btn, log]
          .forEach(function (c) { if (c) li.appendChild(c); });
        if (log) log.hidden = !done[i];
        return li;
      });
      tally();
      var list = h("ol", { class: "tp-list" }, items);
      if (!fb) return [count, list];
      return [checkIn(fb, key), count, list, finish(fb, key, names, done, day)];
    }

    // --- Workout reports (22 Dec 2026) ---
    function loadFb(key) {
      var fb; try { fb = JSON.parse(localStorage.getItem(key + "fb") || "{}") || {}; } catch (e) { fb = {}; }
      Object.keys(fb.ex || {}).forEach(function (i) { if (fb.ex[i] && fb.ex[i].effort === "Right") fb.ex[i].effort = "Normal"; });  // renamed 22 Dec 2026
      return fb;
    }
    function growBox(el) { el.style.height = "auto"; el.style.height = (el.scrollHeight + 2) + "px"; }
    function saveFb(key, fb) { try { localStorage.setItem(key + "fb", JSON.stringify(fb)); } catch (e) {} }
    function clean(v, n) { return String(v || "").replace(/\s*\n\s*/g, " ").replace(/\|/g, "/").replace(/^["“”\s]+|["“”\s]+$/g, "").slice(0, n); }
    // A row of choices; tapping the chosen one again clears it.
    function seg(fb, key, path, choices, label) {
      var get = function () { return path.reduce(function (o, k) { return o && o[k]; }, fb); };
      var set = function (v) { var o = fb; path.slice(0, -1).forEach(function (k) { o = o[k] = o[k] || {}; }); o[path[path.length - 1]] = v; saveFb(key, fb); };
      var btns = choices.map(function (c) {
        return h("button", { type: "button", class: get() === c ? "on" : null, "aria-pressed": get() === c ? "true" : "false", text: c, onclick: function () {
          set(get() === c ? "" : c);
          btns.forEach(function (b) { var on = b.textContent === get(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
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
        field(fb, key, ["note"], "Anything Tom should know? e.g. busy weekend, sore legs", 300, 2)]);
    }
    // line: the plan's text for this exercise. Its "2×10" becomes a one-tap fill the client can edit ("2×8").
    function exerciseLog(fb, key, i, line) {
      var ex = (fb.ex = fb.ex || {})[i] = fb.ex[i] || {};
      var plan = /(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)/i.exec(line || "") || /(\d+)\s+sets?\s+of\s+(\d+(?:\s*[-–]\s*\d+)?)(\s*(?:seconds?|secs?|minutes?|mins?)\b)?/i.exec(line || "");
      var planned = plan ? plan[1] + "×" + plan[2].replace(/\s+/g, "") + (plan[3] ? " " + plan[3].trim().replace(/^(sec|min)[a-z]*$/i, "$1") : "") : "";
      var pain = field(fb, key, ["ex", i, "pain"], "Where, and what kind of pain?", 120);
      pain.hidden = !ex.painOn && !ex.pain;
      var pb = h("button", { type: "button", class: "fb-pain" + (pain.hidden ? "" : " on"), text: "⚠ Pain or discomfort", onclick: function () {
        pain.hidden = !pain.hidden; ex.painOn = !pain.hidden; if (pain.hidden) ex.pain = ""; pain.value = ex.pain || "";
        pb.classList.toggle("on", !pain.hidden); saveFb(key, fb); if (!pain.hidden) pain.focus(); } });
      var did = field(fb, key, ["ex", i, "did"], "What you did: sets × reps, weight, anything else", 80), fill = null;
      if (planned) {
        fill = h("button", { type: "button", class: "fb-fill", text: "As planned: " + planned, onclick: function () {
          did.value = ex.did = planned + " "; saveFb(key, fb); fill.hidden = true; did.focus(); try { did.setSelectionRange(did.value.length, did.value.length); } catch (e) {} } });
        did.onfill = function () { fill.hidden = !!did.value.trim(); };
        fill.hidden = !!(ex.did || "").trim();
      }
      return h("div", { class: "fb-ex" }, [did, fill,
        seg(fb, key, ["ex", i, "effort"], ["Easy", "Normal", "Hard"], "How hard was it"), pb, pain].filter(Boolean));
    }
    function finish(fb, key, names, done, day) {
      var msg = h("div", { class: "fb-msg", hidden: true });
      var sentLine = function () { if (!fb.sent_at) return; var d = new Date(fb.sent_at); msg.className = "fb-msg ok"; msg.hidden = false;
        msg.textContent = "Sent to Coach Tom · " + d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". It's in your messages below; change anything and send an update."; };
      var btn = h("button", { type: "button", class: "btn solid fb-send", text: fb.sent_at ? "Send an update to Coach Tom" : "Send workout report to Coach Tom", onclick: function () {
        var text = reportText(fb, names, done, day);
        if (text.length > 2000) { msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = "This report is a little long. Shorten a note or two and send again."; return; }
        btn.disabled = true; btn.textContent = "Sending…";
        opts.send(text).then(function (reply) {
          if (!reply || !reply.ok) throw new Error((reply && reply.error) || "");
          fb.sent_at = new Date().toISOString(); saveFb(key, fb);
          if (opts.sent) opts.sent(reply);
          btn.disabled = false; btn.textContent = "Send an update to Coach Tom"; sentLine();
        }).catch(function (e) {
          btn.disabled = false; btn.textContent = fb.sent_at ? "Send an update to Coach Tom" : "Send workout report to Coach Tom";
          msg.className = "fb-msg err"; msg.hidden = false; msg.textContent = (e && e.message) || "That didn't send. Check your connection and try again.";
        });
      } });
      sentLine();
      return h("div", { class: "fb-box" }, [h("p", { class: "fb-h", text: "HOW DID IT GO?" }),
        seg(fb, key, ["overall"], ["Too easy", "Just right", "Too hard"], "How did the workout go"),
        h("div", { style: "height:8px" }), field(fb, key, ["after"], "Anything else for Tom? What felt good, what didn't", 300, 2),
        h("p", { class: "note", style: "margin:8px 0", text: "Tick each exercise you did to log it. Everything here is optional." }), btn, msg]);
    }
    // The message Tom gets. Plain text, so it reads fine anywhere; report() draws it as a card.
    function reportText(fb, names, done, day) {
      var now = new Date(), out = ["📋 WORKOUT REPORT · " + now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) + (day ? " · " + day + "'s plan" : "")];
      var ready = [fb.sleep && "Sleep: " + fb.sleep, fb.energy && "Energy: " + fb.energy].filter(Boolean);
      if (ready.length) out.push(ready.join(" · "));
      if (clean(fb.note, 300)) out.push("Before: \"" + clean(fb.note, 300) + "\"");
      names.forEach(function (n, i) {
        var ex = (fb.ex || {})[i] || {}, parts = [(i + 1) + ". " + clean(n, 60)];
        parts.push(done[i] ? clean(ex.did, 80) || "done" : "not done");
        if (done[i] && ex.effort) parts.push(ex.effort);
        if (clean(ex.pain, 120)) parts.push("⚠ Pain: " + clean(ex.pain, 120));
        out.push(parts.join(" | "));
      });
      if (fb.overall) out.push("Overall: " + fb.overall);
      if (clean(fb.after, 300)) out.push("After: \"" + clean(fb.after, 300) + "\"");
      return out.join("\n");
    }
    // A "📋 WORKOUT REPORT" message as a card (both pages); anything else → null.
    function report(text) {
      var lines = String(text || "").split("\n");
      if (!/^📋 WORKOUT REPORT/.test(lines[0])) return null;
      var kids = [h("p", { class: "wr-h", text: lines[0].replace(/^📋\s*/, "") })], pains = [], rows = [];
      lines.slice(1).forEach(function (l) {
        var m = /^(\d+)\. (.*)$/.exec(l), q = /^(Before|After): "(.*)"$/.exec(l);
        if (m) {
          var p = m[2].split(" | "), name = p[0], did = p[1] || "", eff = "", pain = "";
          p.slice(2).forEach(function (x) { if (/^⚠ Pain: /.test(x)) pain = x.replace(/^⚠ Pain: /, ""); else eff = x; });
          if (pain) pains.push(m[1] + ". " + name + ": " + pain);
          rows.push({ node: h("div", { class: "wr-ex" + (did === "not done" ? " wr-skip" : "") }, [h("span", { class: "n", text: m[1] }),
            h("span", {}, [name, did && did !== "done" ? h("span", { class: "did", text: did }) : null, pain ? h("span", { class: "pain", text: "⚠ " + pain }) : null]),
            eff ? h("span", { class: "wr-tag " + eff.toLowerCase(), text: (eff === "Right" ? "Normal" : eff).toUpperCase() }) : h("span")]) });
        } else if (q) {
          if (q[1] === "After") rows.push({ after: q[2] }); else kids.push(h("p", { class: "wr-note", text: "“" + q[2] + "”" }));
        } else if (/^Overall: /.test(l)) rows.push({ overall: l.replace(/^Overall: /, "") });
        else if (/^(Sleep|Energy): /.test(l)) kids.push(h("p", { class: "wr-line" }, [h("b", { text: "Coming in · " }), l]));
        else if (l.trim()) kids.push(h("p", { class: "wr-line", text: l }));
      });
      if (pains.length) kids.splice(1, 0, h("div", { class: "wr-pain", text: "⚠ Pain: " + pains.join(" · ") }));
      rows.forEach(function (r) {
        if (r.overall) kids.push(h("p", { class: "wr-line", style: "margin-top:8px" }, [h("b", { text: "Overall · " }), r.overall]));
        else if (r.after) kids.push(h("p", { class: "wr-note", text: "“" + r.after + "”" }));
        else kids.push(r.node);
      });
      return h("div", {}, kids);
    }
    return { training: training, report: report };
  };
})();
