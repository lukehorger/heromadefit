// Body-weight line chart for Coach Tom's dashboard, from the client's weekly check-ins (Luke, 27 Dec 2026: "I want a
// proper line chart. Perhaps default can be last 4 weeks but it should go as long as the client provides data... If I
// skip that Sunday, but provide weight the Sunday following, the chart should be able to adapt.").
//   · x is real time: a skipped week leaves a gap and the line just joins the weigh-ins either side (a lighter dashed
//     piece when they are more than 10 days apart). A dot for every weigh-in; tap, hover or Tab to a dot for its date and
//     value (arrow keys move between dots).
//   · y fits the weigh-ins shown, with some room and 3 to 5 labelled steps. Mixed units are drawn in the newest one's
//     unit (1 kg = 2.20462 lb). No red or green: weight going up or down isn't good or bad by itself.
//   · Ranges: 4 weeks (default), 3 months (only when there's older data than that) and All (first to last weigh-in);
//     none when everything fits in 4 weeks. In Their training (weekview.js) the range is Tom's dates there, plus All.
//   · One weigh-in: its dot, value and date, and a quiet note. None: nothing at all.
// Data: coach_list items' weights [{at, v, unit}] (Code.gs weightsFrom_, every check-in, at most 260); from an older
// script, the weight answers in checkins (its last 12) instead. Behind the checkin flag: the callers decide (checkin.js
// coachBox, weekview.js). Client text never goes in as HTML.
(function (g) {
  "use strict";
  var DAY = 864e5, KG = 2.20462, GAP_DAYS = 10, NS = "http://www.w3.org/2000/svg";
  var RANGES = { "4w": ["4 weeks", 28], "3m": ["3 months", 91] };
  var MINUS = "\u2212";
  var sel = {};  // the range Tom picked, per chart (kept across the dashboard's redraws in this tab; never saved)
  var uid = 0;

  (function css() {
    if (typeof document === "undefined" || !document.head) return;
    var st = document.createElement("style");
    st.textContent =
      ".wc{display:grid;gap:8px;min-width:0}" +
      ".wc-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 14px}" +
      ".wc-k{display:block;font:500 11px var(--mono);letter-spacing:.12em;color:var(--gold);text-transform:uppercase}" +
      ".wc-now{font:700 22px var(--mono);color:var(--text)}.wc-now small{font:500 12px var(--mono);color:var(--muted);margin-left:8px}" +
      ".wc-chg{margin:2px 0 0;font:500 13px/1.4 var(--body);color:var(--text)}.wc-chg i{font-style:normal;color:var(--muted)}" +
      ".wc-seg{display:inline-flex;border:1px solid var(--gold-dim);flex:none}" +
      ".wc-seg button{background:none;border:0;color:var(--muted);padding:0 12px;min-height:40px;font:600 13px var(--body);cursor:pointer}" +
      ".wc-seg button+button{border-left:1px solid var(--gold-dim)}" +
      ".wc-seg button.on{background:rgba(255,202,87,.16);color:var(--text)}" +
      ".wc-seg button:focus-visible{outline:2px solid var(--ice);outline-offset:-2px}" +
      ".wc-plot{position:relative;min-width:0;width:100%}" +
      ".wc-plot svg{display:block;width:100%;height:auto;overflow:visible;touch-action:pan-y;-webkit-tap-highlight-color:transparent}" +
      ".wc-plot .gr{stroke:rgba(77,186,255,.13);stroke-width:1}" +
      ".wc-plot .ax{fill:var(--muted);font:500 10px var(--mono)}" +
      ".wc-plot .ln{stroke:var(--frame);stroke-width:2;fill:none;stroke-linecap:round}" +
      ".wc-plot .gap{stroke:var(--frame);stroke-opacity:.45;stroke-width:1.5;stroke-dasharray:4 4;fill:none}" +
      ".wc-plot .pt{cursor:pointer;outline:none}.wc-plot .pt .hit{fill:transparent}" +
      ".wc-plot .pt .v{fill:var(--ice);stroke:var(--void);stroke-width:1.5}" +
      ".wc-plot .pt.last .v{fill:var(--gold)}" +
      ".wc-plot .pt.on .v,.wc-plot .pt:focus-visible .v{stroke:var(--text);stroke-width:2}" +
      ".wc-plot .pt:focus-visible .hit{stroke:var(--ice);stroke-width:1.5;fill:rgba(178,227,255,.08)}" +
      ".wc-plot .one{fill:var(--text);font:700 13px var(--mono)}.wc-plot .one-d{fill:var(--muted);font:500 11px var(--mono)}" +
      ".wc-tip{position:absolute;z-index:2;pointer-events:none;white-space:nowrap;background:#0b1224;border:1px solid var(--frame-dim);" +
        "color:var(--text);font:600 12px var(--mono);padding:5px 8px;transform:translate(-50%,calc(-100% - 10px))}" +
      ".wc-tip small{display:block;font:500 10px var(--mono);color:var(--muted)}" +
      ".wc-note{margin:0;font:400 13px/1.4 var(--body);color:var(--muted)}";
    document.head.appendChild(st);
  })();

  // --- Numbers (no drawing; tested in node) ---------------------------------------------------------------------------
  function weightAnswer(answers) {  // as Code.gs weightsFrom_: id 'weight', or else a number question that says weight
    var nums = (answers || []).filter(function (a) { return a && a.kind === "number"; });
    return nums.filter(function (a) { return String(a.id) === "weight"; })[0] || nums.filter(function (a) { return /weight/i.test(String(a.q || "")); })[0] || null;
  }
  function fromCheckins(cis) {
    return (cis || []).map(function (c) { var a = c && weightAnswer(c.answers); return a ? { at: c.at, v: a.a, unit: a.unit } : null; }).filter(Boolean);
  }
  // [{t, v, unit}] oldest first, from weights or (an older script) the check-ins.
  function points(weights, checkins) {
    var src = Array.isArray(weights) && weights.length ? weights : fromCheckins(checkins);
    return src.map(function (p) {
      var t = Date.parse(p && p.at || ""), v = Number(p && p.v);
      return isNaN(t) || !(v > 0 && v < 2000) ? null : { t: t, v: v, unit: p.unit === "kg" || p.unit === "lb" ? p.unit : "" };
    }).filter(Boolean).sort(function (a, b) { return a.t - b.t; });
  }
  function unitOf(pts) { for (var i = pts.length - 1; i >= 0; i--) if (pts[i].unit) return pts[i].unit; return ""; }
  function conv(v, from, to) { return !from || !to || from === to ? v : from === "kg" ? v * KG : v / KG; }
  // Every point in the newest weigh-in's unit; raw/rawUnit keep what was entered.
  function series(pts) {
    var u = unitOf(pts);
    return { unit: u, pts: pts.map(function (p) { var pu = p.unit || u; return { t: p.t, v: conv(p.v, pu, u), raw: p.v, rawUnit: pu }; }) };
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  function fmt(v) { var x = r1(v); return (Math.abs(x) % 1 ? x.toFixed(1) : String(x)).replace("-", MINUS); }
  function withUnit(v, u) { return fmt(v) + (u ? " " + u : ""); }
  function signed(d, u) { var x = r1(d); return x === 0 ? "no change" : (x > 0 ? "+" : MINUS) + fmt(Math.abs(x)) + (u ? " " + u : ""); }
  function spanText(days) {
    if (days < 10) { var d = Math.max(1, Math.round(days)); return "in " + d + (d === 1 ? " day" : " days"); }
    var w = Math.round(days / 7); if (w <= 15) return "in " + w + " weeks";
    var m = Math.round(days / 30.44); if (m < 24) return "in " + m + " months";
    return "in " + r1(days / 365.25) + " years";
  }
  // y: a little room above and below, at least 2 lb (1 kg) tall, steps of 1, 2 or 5 × 10^n, 3 to 5 ticks.
  function yTicks(lo, hi, unit) {
    var min = unit === "kg" ? 1 : 2;
    if (hi - lo < min) { var mid = (hi + lo) / 2; lo = mid - min / 2; hi = mid + min / 2; }
    var pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    var raw = (hi - lo) / 3, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = mag * 10;
    [1, 2, 5, 10].some(function (k) { if (k * mag >= raw) { step = k * mag; return true; } return false; });
    var a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, ticks = [];
    for (var v = a; v <= b + step / 1e6; v += step) ticks.push(Math.round(v * 1000) / 1000);
    return { lo: a, hi: b, step: step, ticks: ticks };
  }
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function monthName(t, year) { var d = new Date(t), s = d.toLocaleDateString("en-US", { month: "short" }); return year ? s + " '" + String(d.getFullYear()).slice(-2) : s; }
  function dayName(t) { return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  // x: date labels that fit (at most maxN), weekly ones on the newest weigh-in's weekday so they sit under the dots.
  function xTicks(a, b, maxN, anchor) {
    var span = (b - a) / DAY, out = [], i, t;
    var daySteps = [1, 2, 3, 7, 14], monSteps = [1, 2, 3, 6, 12, 24];
    for (i = 0; i < daySteps.length; i++) {
      var s = daySteps[i];
      if (span / s + 1 > maxN) continue;
      // Each label at noon, under that day's weigh-ins; only those inside the span.
      var days = [];
      if (s >= 7) { t = dayStart(anchor || b); while (t > b) t = dayStart(t - s * DAY + DAY / 2); for (; t + DAY > a; t = dayStart(t - s * DAY + DAY / 2)) days.unshift(t); }
      else for (t = dayStart(a); t <= b; t = dayStart(t + s * DAY + DAY / 2)) days.push(t);
      days.forEach(function (d) { if (d + DAY / 2 >= a && d + DAY / 2 <= b) out.push({ t: d + DAY / 2, label: dayName(d) }); });
      return out;
    }
    for (i = 0; i < monSteps.length; i++) {
      var m = monSteps[i];
      if (span / (30.44 * m) + 1 > maxN && i < monSteps.length - 1) continue;
      var d0 = new Date(a); d0 = new Date(d0.getFullYear(), d0.getMonth() + 1, 1);
      while (d0.getMonth() % m) d0.setMonth(d0.getMonth() + 1);
      var year = span > 300 || new Date(a).getFullYear() !== new Date(b).getFullYear();
      for (; d0.getTime() <= b; d0.setMonth(d0.getMonth() + m)) out.push({ t: d0.getTime(), label: monthName(d0.getTime(), year) });
      return out;
    }
    return out;
  }
  // The ranges offered, and which is shown first: the shortest that has a weigh-in in it.
  function choices(pts, now, range) {
    if (!pts.length) return [];
    if (range) return pts.some(function (p) { return p.t < range.a || p.t >= range.b; }) ? ["range", "all"] : [];
    var first = pts[0].t;
    if (first >= now - RANGES["4w"][1] * DAY) return [];
    return ["4w"].concat(first < now - RANGES["3m"][1] * DAY ? ["3m"] : [], ["all"]);
  }
  function defaultKind(pts, now, range) {
    if (range) return "range";
    var last = pts.length ? pts[pts.length - 1].t : 0;
    return last >= now - 28 * DAY ? "4w" : last >= now - 91 * DAY ? "3m" : "all";
  }
  // The x span shown: {a, b}. 4 weeks / 3 months end now; while everything fits in 4 weeks it starts at the first
  // weigh-in, so two of them fill the width. All: first to last weigh-in. Tom's dates: those dates, up to now.
  function span(kind, pts, now, range) {
    var first = pts[0].t, last = pts[pts.length - 1].t;
    if (kind === "range" && range) return { a: range.a, b: Math.max(range.a + DAY / 2, Math.min(range.b, Math.max(now, last))) };
    if (kind === "all") return { a: first, b: last > first ? last : first + DAY };
    var days = (RANGES[kind] || RANGES["4w"])[1], a = now - days * DAY, b = Math.max(now, last);
    if (first >= a) a = Math.min(first, b - DAY);
    return { a: a, b: b };
  }
  // What the numbers say over the weigh-ins shown: latest, change first → last, a week on average from 3 weigh-ins.
  function summary(shown) {
    var n = shown.length, f = shown[0], l = shown[n - 1];
    if (!n) return { n: 0 };
    var days = (l.t - f.t) / DAY, out = { n: n, latest: l, first: f, days: days, change: n > 1 ? l.v - f.v : null, perWeek: null };
    if (n >= 3 && days >= 7) out.perWeek = (l.v - f.v) / (days / 7);
    return out;
  }

  // --- Drawing ----------------------------------------------------------------------------------------------------------
  function s(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function longDate(t) {
    var d = new Date(t), o = { weekday: "short", month: "short", day: "numeric" };
    if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric";
    return d.toLocaleDateString("en-US", o);
  }

  // chart(h, o) → an element, or null with no weigh-ins. o: {weights, checkins, key, now?, range?: {a, b, label},
  // label?: false to leave out the small "BODY WEIGHT" title}.
  function chart(h, o) {
    var now = o.now || Date.now(), raw = points(o.weights, o.checkins);
    if (!raw.length) return null;
    var S = series(raw), pts = S.pts, unit = S.unit, key = o.key || "w";
    var opts = choices(pts, now, o.range);
    // R6-2 (27 Dec 2026): the first range shown is one of the buttons (3 months when it isn't offered: All), so one is lit
    // and it stays put across redraws.
    var start = defaultKind(pts, now, o.range);
    if (!sel[key] || opts.indexOf(sel[key]) === -1) sel[key] = opts.length ? (opts.indexOf(start) !== -1 ? start : "all") : (o.range ? "range" : "4w");
    var title = o.label === false ? null : h("span", { class: "wc-k", text: "Body weight" });
    var nowEl = h("div", { class: "wc-now" }), chg = h("p", { class: "wc-chg" });
    var seg = opts.length ? h("div", { class: "wc-seg", role: "group", "aria-label": "Weight chart range" }) : null;
    var plot = h("div", { class: "wc-plot" }), tip = h("div", { class: "wc-tip", hidden: true, "aria-hidden": "true" });
    var note = h("p", { class: "wc-note", hidden: true });
    var root = h("div", { class: "wc" }, [h("div", { class: "wc-top" }, [h("div", {}, [title, nowEl, chg]), seg]), plot, note]);
    var lastW = 0, active = -1, shown = [], xy = [];

    function label(kind) { return kind === "all" ? "All" : kind === "range" ? (o.range.label || "These dates") : RANGES[kind][0]; }
    function buttons() {
      if (!seg) return;
      seg.replaceChildren.apply(seg, opts.map(function (k) {
        var on = sel[key] === k;
        return h("button", { type: "button", class: on ? "on" : null, "aria-pressed": on ? "true" : "false", text: label(k),
          onclick: function () { if (sel[key] === k) return; sel[key] = k; buttons(); draw(); } });
      }));
    }
    function heads() {
      var sm = summary(shown);
      nowEl.hidden = chg.hidden = false;
      if (!sm.n) {
        var l = pts[pts.length - 1];
        nowEl.replaceChildren(document.createTextNode(withUnit(l.v, unit)), h("small", { text: "latest · " + dayName(l.t) }));
        chg.replaceChildren(h("i", { text: "No weigh-in in these dates." }));
        return;
      }
      nowEl.replaceChildren(document.createTextNode(withUnit(sm.latest.v, unit)), h("small", { text: dayName(sm.latest.t) }));
      nowEl.hidden = chg.hidden = pts.length === 1;  // one weigh-in: the dot below says its value and date
      if (pts.length === 1) return;
      if (sm.n === 1) { chg.replaceChildren(h("i", { text: "One weigh-in in these dates." })); return; }
      // R6-5 (27 Dec 2026): no weekly average (under 3 weigh-ins or a week) adds nothing; replaceChildren would print a
      // null as the word "null".
      var kids = [document.createTextNode(signed(sm.change, unit) + " " + spanText(sm.days))];
      if (sm.perWeek != null) kids.push(h("i", { text: " · " + signed(sm.perWeek, unit) + " a week on average" }));
      chg.replaceChildren.apply(chg, kids);
    }
    function showTip(i) {
      var p = shown[i], c = xy[i];
      if (!p || !c) { tip.hidden = true; return; }
      active = i;
      Array.prototype.forEach.call(plot.querySelectorAll(".pt"), function (e, j) { e.classList.toggle("on", j === i); });
      var main = withUnit(p.v, unit) + (p.rawUnit !== unit && unit ? " (" + withUnit(p.raw, p.rawUnit) + " entered)" : "");
      tip.replaceChildren(document.createTextNode(main), h("small", { text: longDate(p.t) }));
      tip.hidden = false;
      var w = plot.clientWidth || lastW, sc = w && lastW ? w / lastW : 1, half = (tip.offsetWidth || 120) / 2;
      tip.style.left = Math.max(half, Math.min(w - half, c.x * sc)) + "px";
      tip.style.top = (c.y * sc) + "px";
    }
    function hideTip() {
      tip.hidden = true; active = -1;
      Array.prototype.forEach.call(plot.querySelectorAll(".pt.on"), function (e) { e.classList.remove("on"); });
    }

    function draw() {
      var kind = sel[key], sp = span(kind, pts, now, o.range);
      shown = pts.filter(function (p) { return p.t >= sp.a && p.t <= sp.b; });
      heads();
      note.hidden = pts.length !== 1;
      if (pts.length === 1) note.textContent = "One weigh-in so far · the line starts with the next one.";
      drawPlot(sp);
    }
    function drawPlot(sp) {
      sp = sp || span(sel[key], pts, now, o.range);
      var W = Math.round(plot.clientWidth) || 640;
      lastW = W; xy = [];
      if (!shown.length) { plot.replaceChildren(); return; }
      if (pts.length === 1) return drawOne(W);
      var H = W < 480 ? 160 : 190, L = 40, R = 12, T = 18, B = 24, PADX = 8;
      var x0 = L + PADX, x1 = W - R - PADX, y0 = T, y1 = H - B;
      // y fits the weigh-ins shown (the neighbours just outside only carry the line in, clipped).
      var vs = shown.map(function (p) { return p.v; }), Y = yTicks(Math.min.apply(null, vs), Math.max.apply(null, vs), unit);
      var X = function (t) { return x0 + (t - sp.a) / ((sp.b - sp.a) || 1) * (x1 - x0); };
      var Yp = function (v) { return y1 - (v - Y.lo) / ((Y.hi - Y.lo) || 1) * (y1 - y0); };
      var id = "wc-clip-" + (++uid);
      var kids = [s("defs", {}, [s("clipPath", { id: id }, [s("rect", { x: L, y: y0 - 6, width: W - L - R, height: y1 - y0 + 12 })])])];
      Y.ticks.forEach(function (v) {
        var y = Yp(v);
        kids.push(s("line", { class: "gr", x1: L, x2: W - R, y1: y, y2: y }));
        kids.push(s("text", { class: "ax", x: L - 6, y: y + 3, "text-anchor": "end" }, [Math.abs(v - Math.round(v)) > 1e-6 ? v.toFixed(1) : String(Math.round(v))]));
      });
      if (unit) kids.push(s("text", { class: "ax", x: L - 6, y: 9, "text-anchor": "end" }, [unit]));
      var xt = xTicks(sp.a, sp.b, Math.max(2, Math.min(8, Math.floor((x1 - x0) / 58) + 1)), pts[pts.length - 1].t);
      xt.forEach(function (tk) {
        var x = X(tk.t); if (x < L - 1 || x > W - R + 1) return;
        var anchor = x < L + 22 ? "start" : x > W - R - 22 ? "end" : "middle";
        kids.push(s("line", { class: "gr", x1: x, x2: x, y1: y1, y2: y1 + 4 }));
        kids.push(s("text", { class: "ax", x: x, y: H - 6, "text-anchor": anchor }, [tk.label]));
      });
      // The line: the weigh-ins shown, plus one either side so it runs to the edge; dashed across a gap of > 10 days.
      var i0 = pts.indexOf(shown[0]), i1 = pts.indexOf(shown[shown.length - 1]);
      var run = pts.slice(Math.max(0, i0 - 1), Math.min(pts.length, i1 + 2));
      var solid = "", dashed = "";
      for (var i = 1; i < run.length; i++) {
        var a = run[i - 1], b = run[i], piece = "M" + X(a.t).toFixed(1) + " " + Yp(a.v).toFixed(1) + "L" + X(b.t).toFixed(1) + " " + Yp(b.v).toFixed(1);
        if (b.t - a.t > GAP_DAYS * DAY) dashed += piece; else solid += piece;
      }
      var lines = s("g", { "clip-path": "url(#" + id + ")" }, [dashed ? s("path", { class: "gap", d: dashed }) : null, solid ? s("path", { class: "ln", d: solid }) : null]);
      kids.push(lines);
      // Dots: every weigh-in shown. One is in the Tab order at a time (the newest); arrows move between them.
      var dots = shown.map(function (p, j) {
        var x = X(p.t), y = Yp(p.v), last = p === pts[pts.length - 1];
        xy.push({ x: x, y: y });
        var gEl = s("g", { class: "pt" + (last ? " last" : ""), tabindex: j === shown.length - 1 ? "0" : "-1", role: "img",
          "aria-label": longDate(p.t) + ": " + withUnit(p.v, unit) }, [s("circle", { class: "hit", cx: x, cy: y, r: 11 }), s("circle", { class: "v", cx: x, cy: y, r: last ? 5 : 4 })]);
        gEl.addEventListener("focus", function () { showTip(j); });
        gEl.addEventListener("blur", function () { setTimeout(function () { if (!plot.contains(document.activeElement)) hideTip(); }, 0); });
        gEl.addEventListener("keydown", function (e) {
          var to = e.key === "ArrowRight" || e.key === "ArrowUp" ? j + 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? j - 1 : e.key === "Home" ? 0 : e.key === "End" ? shown.length - 1 : null;
          if (e.key === "Escape") { hideTip(); return; }
          if (to == null) return;
          e.preventDefault();
          to = Math.max(0, Math.min(shown.length - 1, to));
          var all = plot.querySelectorAll(".pt"); if (!all[to]) return;
          all[j].setAttribute("tabindex", "-1"); all[to].setAttribute("tabindex", "0"); all[to].focus();
        });
        return gEl;
      });
      kids = kids.concat(dots);
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "group", "aria-label": "Body weight, " + shown.length + " weigh-ins from " + longDate(shown[0].t) + " to " + longDate(shown[shown.length - 1].t) }, kids);
      // Hover or tap anywhere on the chart: the nearest weigh-in by date.
      var near = function (e) {
        var rc = svg.getBoundingClientRect(), x = (e.clientX - rc.left) * (W / (rc.width || W)), best = -1, bd = 1e9;
        xy.forEach(function (c, j) { var d = Math.abs(c.x - x); if (d < bd) { bd = d; best = j; } });
        if (best !== -1 && best !== active) showTip(best);
      };
      svg.addEventListener("pointermove", near);
      svg.addEventListener("pointerdown", near);
      svg.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch" && !plot.contains(document.activeElement)) hideTip(); });
      tip.hidden = true; active = -1;
      plot.replaceChildren(svg, tip);
    }
    function drawOne(W) {
      var p = shown[0], H = 64, x = 20, y = 30;
      xy = [{ x: x, y: y }];
      var gEl = s("g", { class: "pt last", tabindex: "0", role: "img", "aria-label": longDate(p.t) + ": " + withUnit(p.v, unit) },
        [s("circle", { class: "hit", cx: x, cy: y, r: 11 }), s("circle", { class: "v", cx: x, cy: y, r: 6 })]);
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "group", "aria-label": "Body weight, one weigh-in" }, [
        s("line", { class: "gr", x1: x, x2: W - 12, y1: y, y2: y, "stroke-dasharray": "2 5" }), gEl,
        s("text", { class: "one", x: x + 16, y: y - 4 }, [withUnit(p.v, unit)]),
        s("text", { class: "one-d", x: x + 16, y: y + 13 }, [longDate(p.t)])]);
      plot.replaceChildren(svg);
    }

    buttons();
    draw();
    // Drawn at the box's own width: again whenever that changes (laptop window, phone turned).
    if (typeof g.ResizeObserver === "function") {
      var seen = false, ro = new g.ResizeObserver(function (en) {
        if (!plot.isConnected) { if (seen) ro.disconnect(); return; }  // redrawn away: let it go
        seen = true;
        var w = Math.round((en[0] && en[0].contentRect.width) || plot.clientWidth);
        if (w && w !== lastW) { var keep = active; drawPlot(); if (keep !== -1 && plot.contains(document.activeElement)) showTip(keep); }
      });
      ro.observe(plot);
    }
    return root;
  }

  g.HMFWeight = { chart: chart, weightAnswer: weightAnswer,
    _t: { points: points, series: series, conv: conv, unitOf: unitOf, yTicks: yTicks, xTicks: xTicks, choices: choices, defaultKind: defaultKind,
      span: span, summary: summary, signed: signed, spanText: spanText, fmt: fmt, sel: sel } };
})(window);
