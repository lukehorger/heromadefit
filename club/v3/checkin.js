// Weekly check-in with Coach Tom's own questions (Coach Tom features, 25 Dec 2026; flag checkin, see tomfeat.js).
// Tom keeps a short list of questions on his dashboard (default: stress this week 1 to 5, body weight and how the week
// went, both optional; no sleep question, as the workout report already asks it) and picks the day (default Sunday).
// Slim version (Luke, 25 Dec 2026): on that day only, by the client's own calendar, one thin line sits at the top of
// their Plan tab: "Weekly check-in for Coach Tom · 30 sec ›". Tapping it opens the questions in a bottom sheet over the
// page, so the plan underneath doesn't move. ✕ hides it for the rest of that day. Once they answer, or when the day
// ends, it's gone until next week: no carry-over, no nagging. Answers go to Tom's dashboard, per client, with a trend.
// Script actions: checkin {answers, tz} (client), coach_checkin_questions {day, questions} (Tom).
(function (g) {
  "use strict";
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var KINDS = [["scale", "1 to 5"], ["number", "Number"], ["text", "Short answer"]];
  var MAX_Q = 6;

  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".ci-q{margin:0 0 14px}.ci-q:last-of-type{margin-bottom:10px}" +
      ".ci-l{font:700 14px var(--body);color:var(--text);margin:0 0 6px}.ci-l i{font:500 12px var(--mono);color:var(--muted);font-style:normal}" +
      ".ci-scale{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}" +
      ".ci-scale button{background:none;border:1px solid var(--gold-dim);color:var(--text);font:700 16px var(--body);padding:10px 0;cursor:pointer}" +
      ".ci-scale button.on{border:2px solid var(--gold);background:rgba(255,202,87,.16);padding:9px 0}" +
      ".ci-ends{display:flex;justify-content:space-between;font:500 11px var(--mono);color:var(--muted);margin-top:3px}" +
      ".ci-num{display:flex;gap:8px;align-items:center}" +
      ".ci-num input{width:7em;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:10px;font:400 16px var(--body)}" +
      ".ci-num button{background:none;border:1px solid var(--gold-dim);color:var(--muted);font:600 14px var(--body);padding:9px 12px;cursor:pointer}" +
      ".ci-num button.on{color:var(--text);background:rgba(255,202,87,.16);border-color:var(--gold)}" +
      "textarea.ci-t{width:100%;min-height:56px;resize:vertical;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:9px;font:400 16px/1.45 var(--body)}" +
      ".ci-err{color:var(--warn);font:600 13px var(--body);margin-top:8px}" +
      // The thin line on the Plan tab, and the sheet it opens (as vtrim.js's trim sheet).
      ".ci-strip{display:flex;align-items:stretch;border:1px solid var(--gold-dim);background:rgba(255,202,87,.06);min-width:0}" +
      ".ci-open{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 8px 0 10px;background:none;border:0;color:var(--text);font:600 13px var(--body);text-align:left;cursor:pointer}" +
      ".ci-open span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}" +
      ".ci-open small{flex:none;margin-left:auto;font:600 11px var(--mono);color:var(--gold);white-space:nowrap}" +
      ".ci-x{flex:none;width:42px;background:none;border:0;border-left:1px solid var(--gold-dim);color:var(--muted);font:600 14px var(--body);cursor:pointer}" +
      ".ci-open:focus-visible,.ci-x:focus-visible{outline:2px solid var(--ice);outline-offset:-2px}" +
      ".ci-back{position:fixed;inset:0;z-index:90;background:rgba(3,5,11,.72);display:flex;align-items:flex-end;justify-content:center}" +
      ".ci-sheet{width:100%;max-width:560px;max-height:92dvh;overflow:auto;box-sizing:border-box;background:#0b1224;border-top:2px solid var(--gold);padding:12px 14px calc(14px + env(safe-area-inset-bottom));outline:none}" +
      ".ci-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 4px}" +
      ".ci-head b{font:700 16px var(--body);color:var(--text)}" +
      ".ci-close{min-width:44px;min-height:44px;background:none;border:1px solid var(--frame-dim);color:var(--text);font:700 14px var(--body);cursor:pointer}" +
      ".ci-sub{margin:0 0 14px;font:400 13px/1.4 var(--body);color:var(--muted)}" +
      ".ci-sheet textarea.ci-t,.ci-sheet .ci-num input{box-sizing:border-box}" +
      ".ci-send{display:block;width:100%;min-height:48px;margin-top:4px;background:var(--gold);border:1px solid var(--gold);color:#03050b;font:700 15px var(--body);cursor:pointer}" +
      ".ci-send:disabled{opacity:.45;cursor:default}" +
      ".ci-thanks{margin:6px 0 14px;font:400 15px/1.45 var(--body);color:var(--text)}" +
      ".ci-trend{display:grid;gap:10px;margin-top:10px}" +
      ".ci-row{display:grid;grid-template-columns:8.5em 1fr;gap:10px;align-items:end}" +
      ".ci-row>span{font:600 13px var(--body);color:var(--text)}.ci-row>span small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      ".ci-bars{display:flex;gap:4px;align-items:flex-end;height:44px}" +
      ".ci-bars i{flex:1;max-width:26px;background:var(--frame-dim);position:relative;min-height:3px}" +
      ".ci-bars i.last{background:var(--gold)}" +
      ".ci-bars i b{position:absolute;top:-15px;left:-12px;right:-12px;text-align:center;font:600 10px var(--mono);color:var(--muted);white-space:nowrap}" +
      ".ci-bars i.last b{color:var(--gold)}" +
      ".ci-notes{margin:10px 0 0;padding:0;list-style:none;display:grid;gap:6px}" +
      ".ci-notes li{font:400 14px/1.4 var(--body);color:var(--text);border-left:2px solid var(--frame-dim);padding-left:8px}" +
      ".ci-notes li small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      ".ci-ed{display:grid;gap:10px}.ci-edq{display:grid;gap:6px;border:1px solid var(--frame-dim);padding:10px}" +
      ".ci-edq input[type=text]{width:100%;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:9px;font:400 15px var(--body)}" +
      ".ci-edq select,.ci-ed select{background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:8px;font:400 14px var(--body)}" +
      ".ci-edrow{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font:500 13px var(--body);color:var(--muted)}" +
      ".ci-edrow button{background:none;border:0;color:var(--warn);font:600 13px var(--body);cursor:pointer;margin-left:auto}" +
      ".ci-ok{color:var(--done);font:600 13px var(--body)}";
    document.head.appendChild(st);
  })();

  // The start of the latest check-in day (Tom's pick) at or before now, at midnight here.
  function periodStart(day, now) {
    var d = new Date(now || Date.now()); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() - (day || 0) + 7) % 7));
    return d.getTime();
  }
  function dateKey(now) { var d = new Date(now || Date.now()); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  // Due on this phone now: today is Tom's check-in day here, there are questions, and nothing has gone in since midnight.
  function due(ci, now) {
    if (!ci || !Array.isArray(ci.questions) || !ci.questions.length) return false;
    var t = now || Date.now();
    return new Date(t).getDay() === (ci.day || 0) && !(Date.parse(ci.last_at || "") >= periodStart(ci.day, t));
  }
  // ✕, or an answer sent from this phone: hidden for the rest of that day (that date's key; next week's is new).
  var HIDE_KEY = "hmf-ci-hide";
  function hiddenToday() { try { return localStorage.getItem(HIDE_KEY) === dateKey(); } catch (e) { return false; } }
  function hideToday() { try { localStorage.setItem(HIDE_KEY, dateKey()); } catch (e) {} }
  function short(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

  // --- The client's page ---
  // strip(h, o): the thin line for the top of the Plan tab, or null. o: {ci, post(fields) → Promise, render(),
  // done(checkin), CO, offline() → bool}. The sheet is its own layer on <body>, so the page redrawing underneath (every
  // minute, for messages) never closes it or drops what they've typed.
  var st = { a: {}, unit: null, busy: false, open: null, midnight: 0 };
  function strip(h, o) {
    if (!due(o.ci) || hiddenToday()) return null;
    if (!st.midnight) {  // a page left open past midnight: the line goes when the day does
      var next = new Date(); next.setHours(24, 0, 1, 0);
      st.midnight = setTimeout(function () { st.midnight = 0; o.render(); }, Math.min(next.getTime() - Date.now(), 2147483000));
    }
    return h("div", { class: "ci-strip", role: "region", "aria-label": "Weekly check-in" }, [
      h("button", { type: "button", class: "ci-open", "aria-haspopup": "dialog", onclick: function () { openSheet(h, o); } },
        [h("span", { text: "Weekly check-in for " + o.CO.title }), h("small", { text: "30 sec ›", "aria-hidden": "true" })]),
      h("button", { type: "button", class: "ci-x", text: "✕", "aria-label": "Hide the check-in for today", onclick: function () { hideToday(); o.render(); } })]);
  }

  function openSheet(h, o) {
    if (st.open) return;
    var ci = o.ci, CO = o.CO, prevFocus = document.activeElement, bodyOverflow = document.body.style.overflow;
    if (!st.unit) { try { st.unit = localStorage.getItem("hmf-ci-unit") || ""; } catch (e) {} if (!st.unit) st.unit = /^en-US/.test(navigator.language || "") ? "lb" : "kg"; }
    var close = h("button", { type: "button", class: "ci-close", text: "✕", "aria-label": "Close (your answers are kept)", onclick: function () { shut(); } });
    var sheet = h("div", { class: "ci-sheet", tabindex: "-1" });
    var back = h("div", { class: "ci-back", role: "dialog", "aria-modal": "true", "aria-label": "Weekly check-in for " + CO.title }, [sheet]);
    var send = h("button", { type: "button", class: "ci-send", text: "Send check-in", onclick: function () { go(); } });
    var err = h("div", { class: "ci-err", role: "alert" });
    function answered(q) { var v = st.a[q.id]; return v != null && String(v).trim() !== ""; }
    function ready() { return ci.questions.some(answered) && ci.questions.every(function (q) { return q.optional || answered(q); }); }
    function sync() { send.disabled = st.busy || !ready(); send.textContent = st.busy ? "Sending…" : "Send check-in"; }
    var kids = [h("div", { class: "ci-head" }, [h("b", { text: "Weekly check-in" }), close]),
      h("p", { class: "ci-sub", text: "For " + CO.title + ": how your week went. " + CO.cap(CO.he) + " reads it before your next plan." })];
    ci.questions.forEach(function (q) {
      var lab = h("p", { class: "ci-l" }, [q.text, q.optional ? h("i", { text: " (optional)" }) : null]), body;
      if (q.kind === "scale") {
        var btns = [1, 2, 3, 4, 5].map(function (n) {
          return h("button", { type: "button", class: st.a[q.id] === n ? "on" : "", "aria-pressed": st.a[q.id] === n ? "true" : "false", text: String(n), "aria-label": q.text + ": " + n,
            onclick: function () { st.a[q.id] = st.a[q.id] === n ? null : n; btns.forEach(function (b, i) { b.className = st.a[q.id] === i + 1 ? "on" : ""; b.setAttribute("aria-pressed", st.a[q.id] === i + 1 ? "true" : "false"); }); sync(); } });
        });
        body = [h("div", { class: "ci-scale" }, btns), h("div", { class: "ci-ends" }, [h("span", { text: "1 · " + (q.low || "Low") }), h("span", { text: (q.high || "High") + " · 5" })])];
      } else if (q.kind === "number") {
        var inp = h("input", { type: "text", inputmode: "decimal", "aria-label": q.text, value: st.a[q.id] || "",
          oninput: function (e) { var v = e.target.value.replace(/[^0-9.]/g, "").slice(0, 6); if (v !== e.target.value) e.target.value = v; st.a[q.id] = v; sync(); } });
        var units = /weight/i.test(q.text) ? ["lb", "kg"].map(function (u) {
          return h("button", { type: "button", class: st.unit === u ? "on" : "", "aria-pressed": st.unit === u ? "true" : "false", text: u, onclick: function () {
            st.unit = u; try { localStorage.setItem("hmf-ci-unit", u); } catch (e) {}
            units.forEach(function (b) { b.className = b.textContent === st.unit ? "on" : ""; b.setAttribute("aria-pressed", b.textContent === st.unit ? "true" : "false"); }); } });
        }) : [];
        body = [h("div", { class: "ci-num" }, [inp].concat(units))];
      } else {
        var ta = h("textarea", { class: "ci-t", maxlength: "500", rows: "2", "aria-label": q.text, oninput: function (e) { st.a[q.id] = e.target.value; sync(); } });
        ta.value = st.a[q.id] || "";
        body = [ta];
      }
      kids.push(h("div", { class: "ci-q" }, [lab].concat(body)));
    });
    kids.push(send, err);
    kids.forEach(function (k) { sheet.appendChild(k); });
    sync();

    function go() {
      if (st.busy || !ready()) return;
      if (o.offline && o.offline()) { err.textContent = "You're offline. Send it when you're back online."; return; }
      var answers = ci.questions.map(function (q) {
        if (!answered(q)) return null;
        var v = st.a[q.id], x = { id: q.id, a: q.kind === "text" ? String(v).trim() : Number(v) };
        if (q.kind === "number" && /weight/i.test(q.text)) x.unit = st.unit;
        return x;
      }).filter(Boolean);
      st.busy = true; err.textContent = ""; sync();
      o.post({ action: "checkin", answers: JSON.stringify(answers), tz: String(-new Date().getTimezoneOffset()) }).then(function (reply) {
        st.busy = false;
        if (reply && reply.ok) {
          st.a = {}; hideToday();
          sheet.replaceChildren(h("div", { class: "ci-head" }, [h("b", { text: "Weekly check-in" }), close]),
            h("p", { class: "ci-thanks", text: "Thanks! " + CO.title + " sees your check-in on " + CO.his + " dashboard." }),
            h("button", { type: "button", class: "ci-send", text: "Done", onclick: function () { shut(); } }));
          if (reply.checkin) o.done(reply.checkin);
          o.render();
          return;
        }
        if (reply && reply.closed) hideToday();  // the day is over by now: the line goes with the sheet
        err.textContent = (reply && reply.error) || "That didn't send. Please try again."; sync();
      }).catch(function () { st.busy = false; err.textContent = "That didn't send. Check your connection and try again."; sync(); });
    }
    function shut() {
      if (!st.open) return;
      st.open = null;
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = bodyOverflow;
      back.remove();
      o.render();
      try { if (prevFocus && prevFocus.isConnected && prevFocus.focus) prevFocus.focus(); } catch (e) {}
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); shut(); } }
    document.addEventListener("keydown", onKey, true);
    back.addEventListener("click", function (e) { if (e.target === back) shut(); });
    st.open = back;
    document.body.style.overflow = "hidden";
    document.body.appendChild(back);
    setTimeout(function () { try { sheet.focus(); } catch (e) {} }, 0);
  }

  // --- Tom's dashboard ---
  // One client's check-ins: the newest answers, a small bar trend for 1-to-5 and number questions, and recent notes.
  // Body weight (27 Dec 2026): a line chart over every weigh-in (weightchart.js) in place of its bars, when it can draw.
  function coachBox(h, o) {  // o: {checkins, name, day, weights, key}
    var list = (o.checkins || []).slice(-8), name = o.name;
    var kids = [h("h2", { text: "WEEKLY CHECK-IN" })];
    if (!list.length) {
      kids.push(h("p", { class: "note", style: "margin:0", text: "No check-ins yet. " + name + " gets the check-in on " + DAYS[o.day || 0] + "s; the answers show here." }));
      return h("div", { class: "win" }, kids);
    }
    var last = list[list.length - 1];
    var ps = periodStart(o.day), today = new Date().getDay() === (o.day || 0);  // by this phone's calendar
    kids.push(h("p", { class: "note", style: "margin:0 0 6px", text: "Latest " + short(last.at) +
      (Date.parse(last.at) < ps ? (today ? " · today's isn't in yet" : " · none on " + DAYS[o.day || 0]) : "") }));
    // Every 1-to-5 or number question seen in these weeks, by id, in the newest check-in's order.
    var seen = {}, rows = [];
    list.slice().reverse().forEach(function (c) { (c.answers || []).forEach(function (a) { if ((a.kind === "scale" || a.kind === "number") && !seen[a.id]) { seen[a.id] = a; rows.push(a); } }); });
    var wChart = g.HMFWeight ? g.HMFWeight.chart(h, { weights: o.weights, checkins: o.checkins, key: "box:" + (o.key || name) }) : null;
    if (wChart) {  // the chart replaces only the weight's bars; stress and the rest keep theirs
      var wIds = {};
      list.forEach(function (c) { var a = g.HMFWeight.weightAnswer(c.answers); if (a) wIds[a.id] = true; });
      rows = rows.filter(function (a) { return !wIds[a.id]; });
      kids.push(wChart);
    }
    var trend = h("div", { class: "ci-trend" }, rows.map(function (q) {
      var pts = list.map(function (c) { var a = (c.answers || []).filter(function (x) { return x.id === q.id; })[0]; return a ? { v: Number(a.a), at: c.at, unit: a.unit || "" } : null; });
      var vals = pts.filter(Boolean).map(function (p) { return p.v; }), lo = q.kind === "scale" ? 0 : Math.min.apply(null, vals) - 1, hi = q.kind === "scale" ? 5 : Math.max.apply(null, vals) + 1;
      var lastPt = pts.filter(Boolean).pop(), first = pts.filter(Boolean)[0];
      var change = q.kind === "number" && first && lastPt && pts.filter(Boolean).length > 1 ? (lastPt.v - first.v) : null;
      return h("div", { class: "ci-row" }, [h("span", {}, [q.q, h("small", { text: lastPt ? "now " + lastPt.v + (lastPt.unit ? " " + lastPt.unit : "") + (q.kind === "scale" ? " of 5" : "") +
          (change != null ? " · " + (change > 0 ? "+" : "") + Math.round(change * 10) / 10 + " since " + short(first.at) : "") : "" })]),
        h("div", { class: "ci-bars", title: q.q }, pts.map(function (p, i) {
          if (!p) return h("i", { style: "opacity:.25;height:3px" });
          var pct = Math.max(8, Math.round((p.v - lo) / ((hi - lo) || 1) * 100));
          var lastBar = i === pts.length - 1;  // numbers like 183.6 don't fit over every bar: only the newest is written
          return h("i", { class: lastBar ? "last" : "", style: "height:" + pct + "%", title: short(p.at) + ": " + p.v }, q.kind === "scale" || lastBar ? [h("b", { text: String(p.v) })] : []);
        }))]);
    }));
    if (rows.length) kids.push(trend);
    var notes = [];
    list.slice().reverse().forEach(function (c) { (c.answers || []).forEach(function (a) { if (a.kind === "text" && notes.length < 4) notes.push({ q: a.q, a: a.a, at: c.at }); }); });
    if (notes.length) kids.push(h("ul", { class: "ci-notes" }, notes.map(function (n) { return h("li", {}, [n.a, h("small", { text: n.q + " · " + short(n.at) })]); })));
    return h("div", { class: "win" }, kids);
  }

  // Tom's questions, on his client list. o: {config, may, save(day, questions) → Promise, render(), previewNote}
  var ed = { open: false, qs: null, day: 0, busy: false, err: "", ok: false };
  function editor(h, o) {
    var cfg = o.config || { day: 0, questions: [] };
    if (!ed.open) {
      return h("div", { class: "win" }, [h("h2", { text: "WEEKLY CHECK-IN" }),
        h("p", { class: "note", style: "margin:0 0 8px", text: "Your clients get these questions every " + DAYS[cfg.day || 0] + ": " + cfg.questions.map(function (q) { return q.text + (q.optional ? " (optional)" : ""); }).join(" · ") }),
        ed.ok ? h("p", { class: "ci-ok", style: "margin:0 0 8px", text: "Saved ✓" }) : null,
        h("button", { type: "button", class: "btn", text: "Edit questions", onclick: function () { ed.open = true; ed.ok = false; ed.err = ""; ed.day = cfg.day || 0; ed.qs = JSON.parse(JSON.stringify(cfg.questions)); o.render(); } })]);
    }
    var rows = ed.qs.map(function (q, i) {
      var txt = h("input", { type: "text", maxlength: "80", value: q.text, "aria-label": "Question " + (i + 1), oninput: function (e) { q.text = e.target.value; } });
      var kind = h("select", { "aria-label": "Answer type", onchange: function (e) { q.kind = e.target.value; o.render(); } }, KINDS.map(function (k) { var op = h("option", { value: k[0], text: k[1] }); if (q.kind === k[0]) op.selected = true; return op; }));
      var opt = h("label", {}, [h("input", { type: "checkbox", checked: !!q.optional, onchange: function (e) { q.optional = e.target.checked; } }), " Optional"]);
      var ends = q.kind === "scale" ? h("div", { class: "ci-edrow" }, ["1 =", h("input", { type: "text", maxlength: "20", value: q.low || "Low", style: "width:8em", "aria-label": "Label for 1", oninput: function (e) { q.low = e.target.value; } }),
        "5 =", h("input", { type: "text", maxlength: "20", value: q.high || "High", style: "width:8em", "aria-label": "Label for 5", oninput: function (e) { q.high = e.target.value; } })]) : null;
      return h("div", { class: "ci-edq" }, [txt, h("div", { class: "ci-edrow" }, [kind, opt, h("button", { type: "button", text: "Remove", onclick: function () { ed.qs.splice(i, 1); o.render(); } })]), ends]);
    });
    var day = h("select", { "aria-label": "Check-in day", onchange: function (e) { ed.day = Number(e.target.value); } }, DAYS.map(function (d, i) { var op = h("option", { value: String(i), text: d }); if (i === ed.day) op.selected = true; return op; }));
    var save = h("button", { type: "button", class: "btn solid", text: ed.busy ? "Saving…" : "Save questions", disabled: ed.busy || !o.may, onclick: function () {
      var qs = ed.qs.filter(function (q) { return String(q.text || "").trim(); });
      if (!qs.length) { ed.err = "Add at least one question."; o.render(); return; }
      ed.busy = true; ed.err = ""; o.render();
      o.save(ed.day, qs).then(function (reply) {
        ed.busy = false;
        if (reply && reply.ok) { ed.open = false; ed.ok = true; } else ed.err = (reply && reply.error) || "That didn't save. Please try again.";
        o.render();
      }).catch(function () { ed.busy = false; ed.err = "That didn't save. Check your connection and try again."; o.render(); });
    } });
    return h("div", { class: "win" }, [h("h2", { text: "WEEKLY CHECK-IN · YOUR QUESTIONS" }),
      h("div", { class: "ci-ed" }, [h("div", { class: "ci-edrow" }, ["Check-in day", day]),
        h("p", { class: "note", style: "margin:0", text: "Clients see it on that day only, as a short line at the top of their plan. If they skip it, it's gone at the end of the day." })].concat(rows,
        [ed.qs.length < MAX_Q ? h("button", { type: "button", class: "btn", text: "+ Add a question", onclick: function () { ed.qs.push({ text: "", kind: "text" }); o.render(); } }) : null,
          o.may ? null : h("p", { class: "note", style: "margin:0", text: o.previewNote }),
          ed.err ? h("div", { class: "ci-err", text: ed.err }) : null, save,
          h("button", { type: "button", class: "btn", style: "border-color:var(--frame-dim);color:var(--muted)", text: "Cancel", onclick: function () { ed.open = false; ed.err = ""; o.render(); } })]))]);
  }

  g.HMFCheckin = { strip: strip, coachBox: coachBox, editor: editor, due: due, periodStart: periodStart };
})(window);
