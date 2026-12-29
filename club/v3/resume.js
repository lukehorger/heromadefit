// Back to the workout (Luke approved 26 Dec 2026). Two small helps while today's workout from Coach Tom's plan is under
// way (plancards.js HMFPlan(h, opts).today: today's day says IN PROGRESS and was ticked or logged today):
//
//   1. A fresh open lands on the next exercise. Only on the first draw after the page loads (the app was closed or
//      restarted), only on the Plan tab, and only if nothing else has moved the page yet: one jump, no smooth scrolling,
//      the first exercise not ticked about 90 px from the top. A folded set grid stays folded; a folded day is left alone.
//      Never on a later redraw, a tab switch, coming back from the background, a notification tap, a link that asks for
//      something else (anything in the address after #t=…), or while the first-time tour is showing or about to.
//   2. A bar just above the bottom tabs (above the rest timer when that shows): "Workout in progress", the next
//      exercise's name and "· exercise n of N" (Luke, 28 Dec 2026: "(4 of 9)" read as set 4 of 9), and "Resume". It
//      shows on Progress, Coach and Profile, and on Plan once that exercise is off the screen. Tapping it opens Plan
//      the usual way (the Plan tab's own button) and puts that exercise about 90 px from the top; that tap is the only
//      time it moves the page. Hidden while typing (body.typing), under
//      the tour, and gone once the report is sent, every exercise is ticked, or the day changes.
// Only Tom's plan (his 1:1 clients). Free members' training logs, workout tracks and "My week" are left out.
//
// FLAG: ALL = false shows both on Luke's own link only (private.js HMFPrivate.mine, the same SHA-256 check as
// fitcall.js and bgupload.js; no request, works offline). ALL = true turns them on for every client with a plan.
// Tests: window.HMFResumeForce = true before this file loads (or HMFResume.force = true later) acts as Luke's link.
//
//   HMFResume.setup(ctx)   index.html, once: ctx = { state() → plancards today() or null, tab() → "plan"…, done() → the
//                          results page is up, busy() → typing / picking a video / the tour, tourSoon() → the tour is
//                          showing or will start, planButton() → the Plan tab's button }
//   HMFResume.gate(link)   asks HMFPrivate.mine(link) once
//   HMFResume.drawn()      index.html, at the end of every render()
//   HMFResume.cancel()     no landing this visit (a notification tap)
(function () {
  "use strict";
  var ALL = false;  // ← the one switch: false = Luke only, true = every client with Coach Tom's plan
  var TOP = 90;     // where the exercise lands, in px from the top of the screen
  var R = window.HMFResume = { force: !!window.HMFResumeForce, landed: "", setup: setup, gate: gate, drawn: drawn, cancel: cancel, update: function () { refresh(true); }, want: want };
  var ctx = null, gateAsked = false, gateKnown = false, gateYes = false;
  var land = { armed: true, first: 0, moved: false };
  var st = null, bar = null, nameEl = null, padOn = false, ro = null, rtSeen = null, tick = 0, scrollT = 0;

  function on() { return ALL || R.force || gateYes; }
  function setup(c) { ctx = c; }
  function gate(link) {
    if (gateAsked) return;
    gateAsked = true;
    if (!link || !window.HMFPrivate || typeof HMFPrivate.mine !== "function") { gateKnown = true; return; }
    HMFPrivate.mine(link, function (yes) { gateKnown = true; gateYes = yes === true; tryLand(); refresh(true); });
  }
  function cancel() { land.armed = false; }
  function drawn() {
    if (!ctx) return;
    if (!land.first && ctx.done()) land.first = Date.now();
    tryLand();
    clearTimeout(tick); tick = setTimeout(function () { refresh(true); }, 0);  // after the caller's own scrollTo(0, 0)
  }

  // --- 1. Landing on a fresh open ---
  // Any scroll of their own before the plan draws wins (a finger, the wheel, the keyboard).
  function moved() { land.moved = true; }
  // 29 Dec 2026: the first touch counts too (a landing still on its way never moves a page the finger is on).
  ["touchstart", "touchmove", "wheel"].forEach(function (t) { window.addEventListener(t, moved, { passive: true, capture: true }); });
  window.addEventListener("keydown", function (e) { if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) moved(); }, true);
  function askedElse() {  // the address asks for something besides the page (#t=… only is the plain link)
    try { var q = new URLSearchParams(location.hash.slice(1)), other = false; q.forEach(function (_, k) { if (k !== "t") other = true; }); return other; } catch (e) { return false; }
  }
  function tryLand() {
    if (!land.armed || !land.first || !ctx) return;
    if (!gateKnown && !ALL && !R.force) return;  // the gate answers within milliseconds of the first draw
    land.armed = false;  // one try, whatever happens
    if (Date.now() - land.first > 2000) return why("late");
    if (!ok()) return why(R.landed);
    var target = find(ctx.state());
    if (!target || !shown(target)) return why(target ? "folded day" : "no workout under way");  // a folded day stays folded
    var went = false, go = function () {
      if (went) return;
      went = true;
      if (!ok()) return why(R.landed);
      var t = find(ctx.state());  // again: the script's answer may have redrawn the page in the meantime
      if (!t || !shown(t)) return why(t ? "folded day" : "no workout under way");
      jump(t); why("landed");
    };
    var fr = document.fonts && document.fonts.status !== "loaded" ? document.fonts.ready : null;  // the cards' final height
    var wait = fr ? Promise.race([fr, new Promise(function (r) { setTimeout(r, 600); })]) : Promise.resolve();
    wait.then(function () { requestAnimationFrame(go); setTimeout(go, 120); });  // rAF waits while a page is hidden
  }
  function ok() {  // HMFResume.landed says what happened (for tests)
    var no = !on() ? "off" : land.moved ? "they scrolled" : (window.pageYOffset || 0) > 2 ? "page already moved" : !ctx.done() ? "not up" : ctx.tab() !== "plan" ? "not on Plan"
      : ctx.busy() ? "busy" : ctx.tourSoon() ? "tour" : askedElse() ? "link asks for something else" : "";
    R.landed = no;
    return !no;
  }
  function why(t) { R.landed = t; }

  // --- Finding and showing the exercise ---
  function find(x) {
    if (!x) return null;
    var els = document.querySelectorAll("li.tp-ex[data-k]"), want = x.key + x.i;
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute("data-k") === want && !(els[i].closest && els[i].closest(".tp-sec"))) return els[i];  // Coach Tom's cards only
    return null;
  }
  function shown(li) { var d = li.closest("details"); return !d || d.open; }
  function jump(li) {
    var y = (window.pageYOffset || 0) + li.getBoundingClientRect().top - TOP;
    window.scrollTo(0, Math.max(0, Math.round(y)));
  }
  // What covers the bottom of the screen: the rest timer if it shows, else the tabs. → its top, in px from the top.
  function floor() {
    var rt = document.querySelector(".rt-bar");
    if (rt && !rt.hidden && getComputedStyle(rt).display !== "none") { var a = rt.getBoundingClientRect(); if (a.height) return a.top; }
    var tb = document.querySelector("nav.tabs");
    if (tb && getComputedStyle(tb).display !== "none") { var b = tb.getBoundingClientRect(); if (b.height) return b.top; }
    return window.innerHeight;
  }
  function onScreen(li) {
    var r = li.getBoundingClientRect();
    return r.height > 0 && r.bottom > 70 && r.top < floor() - 48;
  }
  // Luke, 29 Dec 2026: "Workout in progress tab flickers in and out while I scroll" (the next card kept crossing the line
  // while he scrolled through exercise 1). Now with a gap between the two lines (hysteresis): the bar goes away only once
  // the card's top is well inside the screen, clear of the bar; it comes back only once the card is more than half a
  // screen out of view. In between, it stays as it is. → true (show), false (hide) or null (keep). Pure, for the tests.
  function want(r, fl, hgt) {
    if (!r || !(r.height > 0)) return true;
    if (r.top >= 80 && r.top <= fl - 120) return false;
    if (r.bottom < -hgt / 2 || r.top > fl + hgt / 2) return true;
    return null;
  }

  // --- 2. The bar ---
  var css = document.createElement("style");
  css.textContent = [
    ".rs-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 49; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center;",
    "  width: 100%; min-height: 52px; margin: 0; padding: 6px max(12px, env(safe-area-inset-right, 0px)) 6px max(12px, env(safe-area-inset-left, 0px)); text-align: left;",
    "  background: #0b1224; border: 0; border-top: 1px solid rgba(77,186,255,.35); box-shadow: 0 -6px 18px rgba(3,5,11,.55); color: var(--text, #e8eefc); font: inherit; cursor: pointer; }",
    ".rs-bar[hidden] { display: none !important; }",
    ".rs-bar { transition: opacity .15s ease; } .rs-bar.rs-out { opacity: 0; pointer-events: none; }",  // 29 Dec 2026: a fade, not a pop
    "body.typing .rs-bar { display: none !important; }",
    ".rs-bar .rs-w { min-width: 0; }",
    ".rs-bar .rs-l { display: block; font: 600 10px/1.4 var(--mono, monospace); letter-spacing: .1em; text-transform: uppercase; color: var(--gold, #ffca57); }",
    ".rs-bar .rs-n { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font: 700 15px/1.3 var(--body, sans-serif); color: var(--text, #e8eefc); }",
    ".rs-bar .rs-n small { font: 600 13px var(--body, sans-serif); color: var(--muted, #9fb0cc); white-space: nowrap; }",
    ".rs-bar .rs-go { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; box-sizing: border-box; background: var(--gold, #ffca57); color: #03050b;",
    "  font: 800 15px var(--body, sans-serif); letter-spacing: .02em; white-space: nowrap; }",
    // Room at the bottom of the page so the bar never hides the last of it. Added once, kept until the page reloads:
    // taking it away could shorten the page under someone at the bottom and move what they see.
    "body.rs-pad:has(nav.tabs) .app { padding-bottom: calc(var(--tabs-h) + 84px); }",
    "body.rs-pad.typing:has(nav.tabs) .app { padding-bottom: 8px; }"
  ].join("\n");
  document.head.appendChild(css);

  function make() {
    if (bar) return bar;
    nameEl = document.createElement("span"); nameEl.className = "rs-n";
    var lbl = document.createElement("span"); lbl.className = "rs-l"; lbl.textContent = "Workout in progress";
    var w = document.createElement("span"); w.className = "rs-w"; w.appendChild(lbl); w.appendChild(nameEl);
    var go = document.createElement("span"); go.className = "rs-go"; go.textContent = "Resume";
    bar = document.createElement("button"); bar.type = "button"; bar.className = "rs-bar"; bar.hidden = true;
    bar.appendChild(w); bar.appendChild(go);
    // 29 Dec 2026: a tap aimed at the page just as the bar comes up isn't a Resume.
    bar.addEventListener("click", function (e) { if (Date.now() - shownAt < 500) { if (e && e.preventDefault) e.preventDefault(); return; } resume(); });
    document.body.appendChild(bar);
    return bar;
  }
  function place() {
    if (!bar || bar.hidden) return;
    var f = floor(), b = Math.max(0, Math.round(window.innerHeight - f));
    bar.style.bottom = b ? b + "px" : "";
    if (!b) bar.style.paddingBottom = "calc(6px + env(safe-area-inset-bottom, 0px))"; else bar.style.paddingBottom = "";
    // The rest timer comes and goes without a redraw: follow its size and showing.
    var rt = document.querySelector(".rt-bar");
    if (rt && rt !== rtSeen && window.ResizeObserver) { rtSeen = rt; if (!ro) ro = new ResizeObserver(function () { place(); }); ro.observe(rt); }
  }
  function show(x) {
    make();
    nameEl.replaceChildren(document.createTextNode(x.name + " "), Object.assign(document.createElement("small"), { textContent: "· exercise " + x.n + " of " + x.of }));
    bar.setAttribute("aria-label", "Workout in progress · " + x.name + " · exercise " + x.n + " of " + x.of + " · Resume");
    clearTimeout(fadeT);
    if (bar.hidden || bar.classList.contains("rs-out")) shownAt = Date.now();
    if (bar.hidden) { bar.classList.add("rs-out"); bar.hidden = false; place(); void bar.offsetWidth; }
    bar.classList.remove("rs-out");
    place();
  }
  function hide() {
    if (!bar || bar.hidden || bar.classList.contains("rs-out")) return;
    bar.classList.add("rs-out"); clearTimeout(fadeT);
    fadeT = setTimeout(function () { if (bar.classList.contains("rs-out")) bar.hidden = true; }, 160);
  }
  function secOnScreen() {
    var bs = document.querySelectorAll(".tp-sec-b");
    for (var i = 0; i < bs.length; i++) { if (bs[i].hidden) continue; var r = bs[i].getBoundingClientRect(); if (r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return true; }
    return false;
  }
  function showing() { return !!(bar && !bar.hidden && !bar.classList.contains("rs-out")); }
  // 29 Dec 2026 (the flicker): on Plan, nothing changes while a finger is on the screen or the page is still scrolling;
  // after it stops, a change waits until it has held for HOLD ms (pend), then applies with the fade.
  var shownAt = 0, HOLD = 400, STILL = 250, fadeT = 0, pend = null, pendT = 0, lastScroll = 0, touching = false, settleT = 0;
  function moving() { return touching || Date.now() - lastScroll < STILL; }
  function settle(v, x) {  // v: what the card's place asks for (want), x: the exercise to show
    if (v === null || v === showing()) { pend = null; if (v && showing()) show(x); return; }
    if (moving()) { pend = null; return; }  // decided after the scroll stops (the scroll handler calls back)
    var now = Date.now();
    if (!pend || pend.v !== v) { pend = { v: v, at: now }; clearTimeout(pendT); pendT = setTimeout(function () { refresh(false); }, HOLD + 20); return; }
    if (now - pend.at < HOLD) return;
    pend = null;
    if (v) show(x); else hide();
  }

  // fresh: work out the state again (after a draw, a tap, the clock); otherwise only check what's on screen (scrolling).
  function refresh(fresh) {
    if (!ctx) return;
    if (fresh) st = on() && ctx.done() ? ctx.state() : null;
    if (!st || !on() || !ctx.done() || document.hidden || (window.HMFTour && HMFTour.active && HMFTour.active())) return hide();
    if (!padOn) { padOn = true; document.body.classList.add("rs-pad"); }  // only ever added: see the CSS above
    if (ctx.tab() === "plan") {
      var li = find(st);
      if (!li || !shown(li)) { pend = null; return hide(); }
      // 29 Dec 2026 (Luke, ticking his cooldown: "the app kept force jumping me up to the second workout"): never while one of
      // his own warm-up or cooldown sections is open on screen, where a tap near the bottom could land on Resume.
      return settle(secOnScreen() ? false : want(li.getBoundingClientRect(), floor(), window.innerHeight), st);
    }
    pend = null;
    show(st);
  }
  function resume() {
    st = ctx && on() ? ctx.state() : null;
    if (!st) return hide();
    if (ctx.tab() !== "plan") { var b = ctx.planButton(); if (b) b.click(); }  // the tabs' own switch (redraw, top of page)
    var li = find(st);
    if (li) {
      var d = li.closest("details");
      if (d && !d.open) { var sm = d.querySelector("summary"); if (sm) sm.click(); else d.open = true; }  // remembered as opened
      jump(li);
      pend = null; hide();  // there now: the bar goes with the tap, not after the scroll settles
    }
    refresh(true);
  }

  // Ticks and set rows change the log without a redraw; scrolling changes what's on screen; the day can change.
  document.addEventListener("click", function (e) { if (bar && bar.contains(e.target)) return; setTimeout(function () { refresh(true); }, 60); });
  // 29 Dec 2026: scrolling only marks the time; the bar is decided once the page has been still for STILL ms.
  window.addEventListener("scroll", function () { lastScroll = Date.now(); pend = null; clearTimeout(settleT); settleT = setTimeout(function () { if (!moving()) refresh(false); }, STILL + 20); }, { passive: true });
  window.addEventListener("touchstart", function () { touching = true; pend = null; }, { passive: true, capture: true });
  ["touchend", "touchcancel"].forEach(function (t) { window.addEventListener(t, function () { touching = false; lastScroll = Date.now(); clearTimeout(settleT); settleT = setTimeout(function () { if (!moving()) refresh(false); }, STILL + 20); }, { passive: true, capture: true }); });
  window.addEventListener("resize", function () { refresh(false); place(); });
  document.addEventListener("visibilitychange", function () { refresh(true); });
  setInterval(function () { if (!document.hidden) refresh(true); }, 30000);
})();
