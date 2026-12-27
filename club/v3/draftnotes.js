// The client's own words in "Draft next week" (F37, Luke said Yes 27 Dec 2026). The draft's suggestions come from the
// numbers only, so a lift they said felt wrong could still get an "up". This adds, from the same reports the draft read
// (since his plan, else the last 10 days): under each suggested change, their note and any pain on that lift ("their
// note: …"), marked "check their note" on an Up or Hold; and above the list, their last report's comments and their
// latest check-in answer. Display only: the draft's rules and text don't change. ON_DRAFT_NOTES = false switches it off.
(function (g) {
  "use strict";
  var ON_DRAFT_NOTES = true;
  var DAY = 86400000;

  (function css() {
    var st = document.createElement("style");
    st.textContent = ".dn-said{display:block;margin-top:3px;font:italic 400 13px/1.4 var(--body);color:var(--text)}" +
      ".dn-said.pain{color:var(--warn);font-style:normal;font-weight:600}" +
      ".dn-chk{display:inline-block;margin-left:6px;font:700 10px var(--mono);letter-spacing:.06em;color:#1a1405;background:var(--gold);padding:1px 5px;vertical-align:middle}" +
      ".dn-box{border-left:2px solid var(--gold-dim);padding:2px 0 2px 10px;margin:0 0 10px;font:400 14px/1.45 var(--body)}" +
      ".dn-box p{margin:2px 0}.dn-box b{font:700 11px var(--mono);letter-spacing:.06em;color:var(--gold)}";
    document.head.appendChild(st);
  })();

  var R = null;
  function rd(h) { if (!R && g.HMFPlan) g.HMFPlan(h, { read: function (x) { R = x; } }); return R; }
  function short(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }); }  // R1-5: "Sat, Dec 26", as the dashboard
  // The reports the draft reads (draftweek.js): since the plan was sent, else the last 10 days. Newest first.
  function reports(msgs, planAt) {
    if (g.HMFPlan && g.HMFPlan.latestReports) msgs = g.HMFPlan.latestReports(msgs || []);  // an updated report counts once (D19)
    var reps = (msgs || []).filter(function (m) { return m && m.from === "client" && /^📋 WORKOUT REPORT/.test(m.text || ""); });
    var since = reps.filter(function (m) { return !planAt || m.at > planAt; });
    if (!since.length) since = reps.filter(function (m) { return Date.now() - Date.parse(m.at) < 10 * DAY; });
    return since.slice().reverse();
  }
  function said(text) {  // per exercise: {name, note, pain}, from "1. Name | did | … | 📝 note | ⚠ Pain: …"
    return String(text || "").split("\n").slice(1).map(function (l) { return /^\d+\. (.*)$/.exec(l); }).filter(Boolean).map(function (m) {
      var p = m[1].split(" | "), o = { name: p[0], note: "", pain: "" };
      p.slice(2).forEach(function (x) { if (/^📝 /.test(x)) o.note = x.slice(3); else if (/^⚠ Pain: /.test(x)) o.pain = x.replace(/^⚠ Pain: /, ""); });
      return o;
    }).filter(function (o) { return o.note || o.pain; });
  }
  // el: the draft box HMFDraft.box drew; o: {planAt, msgs, checkins, st}
  function add(h, el, o) {
    if (!ON_DRAFT_NOTES || !el || !o.st || !o.st.open || !o.st.d) return el;
    var r = rd(h), reps = reports(o.msgs, o.planAt);
    if (!reps.length || !r) return el;
    // Under each change: their words on that lift, newest report first.
    [].forEach.call(el.querySelectorAll(".dw-ch li"), function (li) {
      var b = li.querySelector("b"), ex = b ? b.textContent.split(" · ")[0] : "";
      if (!ex) return;
      var got = [];
      reps.forEach(function (m) { said(m.text).forEach(function (x) { if (r.sameEx(x.name, ex) && got.length < 3) got.push({ x: x, at: m.at }); }); });
      if (!got.length) return;
      got.forEach(function (g2) {
        if (g2.x.pain) li.appendChild(h("span", { class: "dn-said pain", text: "⚠ their pain note (" + short(g2.at) + "): " + g2.x.pain }));
        // D8: a note that reads as pain shows as pain, as Needs a look shows it.
        var np = !g2.x.pain && g2.x.note && g.HMFPlan && g.HMFPlan.notePain && g.HMFPlan.notePain(g2.x.note);
        if (g2.x.note) li.appendChild(h("span", { class: "dn-said" + (np ? " pain" : ""), text: (np ? "⚠ " : "") + "their note (" + short(g2.at) + "): “" + g2.x.note + "”" }));
      });
      if (/\b(up|hold)\b/.test(li.className) && b) b.appendChild(h("span", { class: "dn-chk", text: "CHECK THEIR NOTE" }));
    });
    // Above the list: the newest report's own comments, and the latest check-in's written answer.
    var last = reps[0], lines = String(last.text).split("\n"), bits = [];
    lines.forEach(function (l) {
      var q = /^(Before|After): "(.*)"$/.exec(l); if (q) bits.push((q[1] === "Before" ? "before: " : "after: ") + "“" + q[2] + "”");
      if (/^Overall: /.test(l)) bits.push("overall: " + l.replace(/^Overall: /, "").toLowerCase());
    });
    var ci = (o.checkins || []).slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; })[0], ciText = "";
    if (ci && Date.now() - Date.parse(ci.at) < 14 * DAY) ciText = (ci.answers || []).filter(function (a) { return a && a.kind === "text" && String(a.a || "").trim(); })
      .map(function (a) { return (a.q || "") + ": “" + a.a + "”"; }).join(" · ");
    if (bits.length || ciText) {
      var box = h("div", { class: "dn-box" }, [bits.length ? h("p", {}, [h("b", { text: "LAST REPORT · " + short(last.at).toUpperCase() + " " }), bits.join(" · ")]) : null,
        ciText ? h("p", {}, [h("b", { text: "CHECK-IN · " + short(ci.at).toUpperCase() + " " }), ciText]) : null]);
      var list = el.querySelector(".dw-ch");
      if (list) list.parentNode.insertBefore(box, list);
      else { var ta = el.querySelector("textarea.dw-t"); if (ta) ta.parentNode.insertBefore(box, ta); }
    }
    return el;
  }
  g.HMFDraftNotes = { add: add };
})(window);
