// Seen + reply under each workout report (Coach Tom features, 25 Dec 2026; flag seen_replies, see tomfeat.js).
// When Tom opens a client on his dashboard, their newer reports are marked seen (coach_seen). He can reply under one
// report: it goes out as a normal message that keeps the report's id (coach_message with re), so it also shows in
// Messages. The client sees "✓ Seen by Coach Tom · Sat 9:14 a.m." and his replies under that report.
// Both pages load this file; each part is drawn only when tomfeat.js says the feature is on.
(function (g) {
  "use strict";
  var REPORT = /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/;
  var SEEN_DAYS = 14;  // opening a client marks reports from the last two weeks; older ones stay as they were

  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".sr-under{margin-top:8px;display:grid;gap:6px;white-space:normal}" +
      ".sr-seen{font:600 12px var(--mono);color:var(--done)}" +
      ".sr-reply{border-left:3px solid var(--gold);background:rgba(255,202,87,.07);padding:7px 10px;white-space:pre-line;font:400 15px/1.45 var(--body);color:var(--text)}" +
      ".sr-reply b{display:block;font:700 12px var(--mono);color:var(--gold);letter-spacing:.04em;margin-bottom:2px}" +
      ".sr-reply small{display:block;margin-top:3px;font:500 11px var(--mono);color:var(--muted)}" +
      ".sr-tag{display:block;margin-bottom:3px;font:600 11px var(--mono);color:var(--gold)}" +
      "textarea.sr-in{width:100%;min-height:56px;resize:vertical;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--gold-dim);padding:9px;font:400 16px/1.45 var(--body)}" +
      ".sr-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}" +
      ".sr-acts button{background:none;border:1px solid var(--gold-dim);color:var(--gold);font:700 13px var(--body);padding:7px 14px;cursor:pointer}" +
      ".sr-acts button.go{background:var(--gold);color:#1a1405;border-color:var(--gold)}" +
      ".sr-acts button:disabled{opacity:.5;cursor:default}" +
      ".sr-err{color:var(--warn);font:600 13px var(--body)}";
    document.head.appendChild(st);
  })();

  // "Sat 9:14 a.m." within the last six days, otherwise "Dec 12, 9:14 a.m."
  function stamp(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var hr = d.getHours(), t = ((hr % 12) || 12) + ":" + ("0" + d.getMinutes()).slice(-2) + (hr < 12 ? " a.m." : " p.m.");
    var days = (Date.now() - d.getTime()) / 86400000;
    var day = days < 6 && days > -1 ? d.toLocaleDateString("en-US", { weekday: "short" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ",";
    return day + " " + t;
  }
  // 28 Dec 2026: a custom workout's report has its label line ("⚠️ CUSTOM WORKOUT · …") first and the report on the next
  // line; its report line is read (as Code.gs reportKind_ does), so it gets the seen mark and replies too.
  var CUSTOM = /^\u26A0\uFE0F?\s*CUSTOM WORKOUT/;
  function headLine(m) {
    var l = String((m && m.text) || "").split("\n");
    return REPORT.test(l[0]) ? l[0] : l.length > 1 && CUSTOM.test(l[0]) && REPORT.test(l[1]) ? l[1] : "";
  }
  function isReport(m) { return !!m && m.from === "client" && !!headLine(m); }
  function repliesTo(m, msgs) { return (msgs || []).filter(function (x) { return x && x.from === "coach" && x.re === m.id; }); }
  // "Sat, Dec 26" from "📋 WORKOUT REPORT · Sat, Dec 26 …", or "" when the header has no date.
  function reportDay(m) { return headLine(m).replace(/^(📋\s*WORKOUT REPORT|✅\s*TRAINING LOG)\s*·?\s*/, "").split(" · ")[0].trim(); }

  // --- The client's page ---
  // Under one of their reports: the seen mark and Tom's replies to it, or null.
  function clientUnder(h, m, msgs, CO) {
    var reps = repliesTo(m, msgs);
    if (!m.seen_at && !reps.length) return null;
    return h("div", { class: "sr-under" }, [m.seen_at ? h("div", { class: "sr-seen", text: "✓ Seen by " + CO.title + " · " + stamp(m.seen_at) }) : null]
      .concat(reps.map(function (x) { return h("div", { class: "sr-reply" }, [h("b", { text: CO.title.toUpperCase() }), x.text, h("small", { text: stamp(x.at) })]); })));
  }
  // In Messages: what a reply of Tom's is about ("↳ About your workout report · Sat, Dec 26"), or null.
  function tag(h, m, msgs, own) {
    if (!m || m.from !== "coach" || !m.re) return null;
    var rep = (msgs || []).filter(function (x) { return x && x.id === m.re; })[0];
    if (!rep) return null;
    var day = reportDay(rep), log = /^✅/.test(rep.text || "");
    return h("span", { class: "sr-tag", text: "↳ About " + (own || "your") + " " + (log ? "training log" : "workout report") + (day ? " · " + day : "") });
  }

  // --- Tom's dashboard ---
  // Report ids to mark seen now: their reports from the last SEEN_DAYS days that aren't marked yet.
  function unseen(msgs) {
    var since = Date.now() - SEEN_DAYS * 86400000;
    return (msgs || []).filter(function (m) { return isReport(m) && !m.seen_at && Date.parse(m.at) > since; }).map(function (m) { return m.id; });
  }
  // Under one report on his dashboard. o: {m, msgs, name, open, draft, busy, err, may, previewNote,
  //   onInput(text), onSend(), onCancel()}. Returns the seen line, his replies, and (open) the reply box.
  function coachUnder(h, o) {
    var reps = repliesTo(o.m, o.msgs), kids = [];
    if (o.m.seen_at) kids.push(h("div", { class: "sr-seen", text: "✓ Seen " + stamp(o.m.seen_at) + " · " + o.name + " sees that you've read it" }));
    reps.forEach(function (x) { kids.push(h("div", { class: "sr-reply" }, [h("b", { text: "YOUR REPLY" }), x.text, h("small", { text: stamp(x.at) })])); });
    if (o.open) {
      var send = h("button", { type: "button", class: "go", text: o.busy ? "Sending…" : "Send reply", onclick: function (e) { e.stopPropagation(); o.onSend(); } });
      var box = h("textarea", { class: "sr-in", maxlength: "2000", "aria-label": "Reply under this report", placeholder: "Reply under this report…",
        onclick: function (e) { e.stopPropagation(); },
        oninput: function (e) { o.onInput(e.target.value); send.disabled = !e.target.value.trim() || o.busy || !o.may; } });
      box.value = o.draft || "";
      send.disabled = !box.value.trim() || o.busy || !o.may;
      kids.push(box, h("div", { class: "sr-acts" }, [send, h("button", { type: "button", text: "Cancel", onclick: function (e) { e.stopPropagation(); o.onCancel(); } })]));
      if (!o.may) kids.push(h("p", { class: "note", style: "margin:0", text: o.previewNote }));
      kids.push(h("p", { class: "note", style: "margin:0", text: o.name + " sees it under this report and in your messages." }));
      if (o.err) kids.push(h("div", { class: "sr-err", text: o.err }));
      setTimeout(function () { if (document.activeElement !== box && o.focus) { box.focus(); try { box.setSelectionRange(box.value.length, box.value.length); } catch (e) {} } }, 0);
    }
    return kids.length ? h("div", { class: "sr-under" }, kids) : null;
  }

  g.HMFSeen = { stamp: stamp, clientUnder: clientUnder, tag: tag, unseen: unseen, coachUnder: coachUnder, isReport: isReport };
})(window);
