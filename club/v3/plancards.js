// Coach Tom's training plans as cards (Luke, 21 Dec 2026), shared by the client page (index.html) and Tom's dashboard
// (coach.html, as a live preview under his training box). Plain rules run on the phone, no AI: Tom keeps writing free
// text, one exercise per line. Each line becomes a numbered card with its sets, reps, holds and rests in gold and a Done
// tick (kept on that phone only). Day names on their own lines ("Monday:", "Tue - legs") fold a week by day, today's
// first; a one-day plan's "Tuesday: Easy run" first line is its heading.
//   HMFPlan(h).training(title, {text, sent_at}, preview) → nodes. preview: Tom's view, nothing is kept.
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
    "details.tp-day .tp-sub { font: 500 13px/1.4 var(--body); color: var(--muted); margin: 0 0 8px; }"
  ].join("\n");
  document.head.appendChild(st);

  window.HMFPlan = function (h) {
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
        return [head, label, when].filter(Boolean).concat(exerciseList(lines, key));
      }
      var today = new Date().getDay();
      return [head, when].filter(Boolean).concat(days.map(function (d, i) {
        var box = h("details", { class: "tp-day" }, [h("summary", {}, [d.name, d.dow === today ? h("small", { text: "TODAY" }) : null]),
          d.sub ? h("p", { class: "tp-sub", text: d.sub }) : null].concat(exerciseList(d.lines, key && key + i + ":")));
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
    // key: where this phone keeps the ticks (null in Tom's preview: nothing is kept).
    function exerciseList(lines, key) {
      var done = lines.map(function (_, i) { try { return !!key && localStorage.getItem(key + i) === "1"; } catch (e) { return false; } });
      var count = h("p", { class: "tp-count" });
      function tally() { var n = done.filter(Boolean).length; count.textContent = n ? n + " of " + lines.length + " done" : ""; count.style.display = n ? "" : "none"; }
      var items = lines.map(function (l, i) {
        var line = l.replace(LEAD, "");
        line = line.charAt(0).toUpperCase() + line.slice(1);
        var cut = line.search(/[,.]\s/), first = cut > 0 && cut <= 70 ? line.slice(0, cut) : line, rest = cut > 0 && cut <= 70 ? line.slice(cut + 1).trim() : "";
        rest = rest.charAt(0).toUpperCase() + rest.slice(1);
        var li = h("li", { class: "tp-ex" + (done[i] ? " done" : "") }), btn = h("button", { type: "button", class: "tick", "aria-pressed": done[i] ? "true" : "false",
          "aria-label": "Mark exercise " + (i + 1) + " done", text: "✓", onclick: function () {
            done[i] = !done[i]; li.classList.toggle("done", done[i]); btn.setAttribute("aria-pressed", done[i] ? "true" : "false");
            if (key) try { if (done[i]) localStorage.setItem(key + i, "1"); else localStorage.removeItem(key + i); } catch (e) {}
            tally(); } });
        [h("div", { class: "n", text: String(i + 1) }), h("div", { class: "t" }, [h("b", {}, withNumbers(first))].concat(rest ? withNumbers(rest) : [])), btn]
          .forEach(function (c) { li.appendChild(c); });
        return li;
      });
      tally();
      return [count, h("ol", { class: "tp-list" }, items)];
    }
    return { training: training };
  };
})();
