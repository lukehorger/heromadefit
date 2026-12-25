// First-time tour (24 Dec 2026). Luke: "a first time, skippable onboarding experience for all users. I like when the
// experience jumps around the app to show them where things are." Coach marks: the page dims, one thing is lit, a short
// bubble says what it is, with Back / Next / Skip and step dots. The page tells it which tab each step is on and how to
// switch tabs (it owns the tabs); the tour only finds the element and draws over it. Shows once per device and kind
// ("new" before Coach Tom sends a plan, "client" after), and the Profile tab's "Show me around" replays it.
//
// Tour v2 (25 Dec 2026, Luke after trying it with his own data: "use hypothetical data instead of real to get better
// 'perfect' examples"). The page may draw made-up example screens during a step (step.tag "EXAMPLE" puts a small tag on
// the lit part). So nothing from an example can ever be kept or sent, a tour run with sandbox: true
//   - keeps every localStorage write in memory only (reads see those first; seed: {key: value} starts it), and drops
//     them all when the tour ends. The tour's own "seen" mark is the one real write.
//   - holds every fetch() until the tour has ended and the page has drawn its real self again; then they go as normal.
// The tour also ends (and the page restores itself through end) when the app goes to the background or the page unloads.
//
//   HMFTour.seen(kind) → true once that kind has been shown on this device
//   HMFTour.run({ kind, steps: [{ tab, find, text: string | () => string, tag?, pad? }], go(tab, step), end(how), sandbox?, seed? })
//     find() → an Element, or a list of parts (each an Element, a list of Elements lit as one box, or {el, rect()}),
//     or null when the step doesn't apply here (it's skipped). Parts are lit separately; what lies between them stays dim.
//   HMFTour.active() → true while a tour is on screen;  HMFTour.stop(how) ends it.
(function () {
  var KEY = "hmf-tour-";
  var css = [
    ".hmf-tour { position: fixed; inset: 0; z-index: 1000; }",
    ".hmf-tour-hole { position: fixed; border-radius: 10px; box-shadow: 0 0 0 9999px rgba(3,5,11,.78); outline: 2px solid var(--gold, #ffca57); outline-offset: 2px;",
    "  pointer-events: none; transition: opacity .18s ease; }",
    ".hmf-tour-hole.multi { outline: 0; }",
    ".hmf-tour-ring { position: fixed; border-radius: 10px; outline: 2px solid var(--gold, #ffca57); outline-offset: 2px; pointer-events: none; transition: opacity .18s ease; }",
    ".hmf-tour-gap { position: fixed; background: rgba(3,5,11,.78); pointer-events: none; transition: opacity .18s ease; }",
    ".hmf-tour-tag { position: fixed; padding: 2px 8px; border-radius: 999px; background: var(--deep, #070e1e); border: 1.5px solid var(--gold, #ffca57); color: var(--gold, #ffca57);",
    "  font: 800 11px/1.4 var(--mono, ui-monospace, monospace); letter-spacing: .14em; pointer-events: none; transition: opacity .18s ease; white-space: nowrap; }",
    ".hmf-tour-bub { position: fixed; left: 12px; right: 12px; max-width: 420px; margin: 0 auto; box-sizing: border-box; padding: 14px 14px 12px;",
    "  background: var(--deep, #070e1e); border: 1px solid var(--gold-dim, rgba(255,202,87,.35)); border-radius: 12px; color: var(--text, #e1edff);",
    "  box-shadow: 0 12px 40px rgba(0,0,0,.6); transition: opacity .18s ease; }",
    ".hmf-tour-bub p { margin: 0 0 12px; font: 500 16px/1.45 var(--body, system-ui); }",
    ".hmf-tour-row { display: flex; align-items: center; gap: 8px; }",
    ".hmf-tour-dots { display: flex; gap: 6px; margin-right: auto; }",
    ".hmf-tour-dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--frame-dim, rgba(77,186,255,.3)); }",
    ".hmf-tour-dots i.on { background: var(--gold, #ffca57); }",
    ".hmf-tour-bub button { flex: none; width: auto; min-height: 44px; min-width: 44px; padding: 0 14px; border-radius: 8px; font: 700 15px var(--body, system-ui); cursor: pointer;",
    "  background: none; border: 1px solid var(--frame-dim, rgba(77,186,255,.3)); color: var(--ice, #b2e3ff); }",
    ".hmf-tour-bub button.hmf-tour-next { background: var(--gold, #ffca57); border-color: var(--gold, #ffca57); color: #03050b; }",
    ".hmf-tour-bub button.hmf-tour-skip { border: 0; color: var(--muted, #8796b3); text-decoration: underline; padding: 0 6px; }",
    ".hmf-tour-bub button:focus-visible { outline: 2px solid var(--frame, #4dbaff); outline-offset: 2px; }",
    "@media (prefers-reduced-motion: reduce) { .hmf-tour-hole, .hmf-tour-bub, .hmf-tour-ring, .hmf-tour-gap, .hmf-tour-tag { transition: none; } }"
  ].join("\n");
  var cur = null;
  // The real storage calls, taken before any sandbox: the tour's own mark always goes to the real storage.
  var SP = window.Storage && Storage.prototype, REAL = SP ? { get: SP.getItem, set: SP.setItem, del: SP.removeItem, clear: SP.clear } : null;
  function reduced() { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function seen(kind) { try { return !!(REAL ? REAL.get.call(localStorage, KEY + kind) : localStorage.getItem(KEY + kind)); } catch (e) { return true; } }  // no storage: don't nag every visit
  function mark(kind, how) { try { var v = how + " " + new Date().toISOString(); if (REAL) REAL.set.call(localStorage, KEY + kind, v); else localStorage.setItem(KEY + kind, v); } catch (e) {} }

  // --- The sandbox (tour v2): example screens can't keep or send anything ---------------------------------------
  function sandbox(seed) {
    var ls = null; try { ls = window.localStorage; } catch (e) {}
    var mem = {}, has = function (k) { return Object.prototype.hasOwnProperty.call(mem, k); };
    Object.keys(seed || {}).forEach(function (k) { mem[k] = String(seed[k]); });
    if (SP && ls) {
      SP.getItem = function (k) { return this === ls && has(String(k)) ? mem[String(k)] : REAL.get.call(this, k); };
      SP.setItem = function (k, v) { if (this !== ls) return REAL.set.call(this, k, v); mem[String(k)] = String(v); };
      SP.removeItem = function (k) { if (this !== ls) return REAL.del.call(this, k); mem[String(k)] = null; };
      SP.clear = function () { if (this !== ls) return REAL.clear.call(this); };
    }
    var realFetch = window.fetch, held = [], mine = null;
    if (realFetch) window.fetch = mine = function (input, init) {
      return new Promise(function (ok, no) {
        held.push(function () {
          var sig = init && init.signal;
          if (sig && sig.aborted) { var e; try { e = new DOMException("The request was held during the tour and then cancelled.", "AbortError"); } catch (x) { e = new Error("AbortError"); e.name = "AbortError"; } no(e); return; }
          realFetch.call(window, input, init).then(ok, no);
        });
      });
    };
    return {
      storage: function () { if (SP && ls) { SP.getItem = REAL.get; SP.setItem = REAL.set; SP.removeItem = REAL.del; SP.clear = REAL.clear; } mem = {}; },
      network: function () { if (mine && window.fetch === mine) window.fetch = realFetch; held.splice(0).forEach(function (f) { try { f(); } catch (e) {} }); }
    };
  }
  // A safe area at the top (the iPhone's notch): nothing is lit under it.
  function safeTop() {
    var p = el("div"); p.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px)";
    document.body.appendChild(p); var v = p.offsetHeight || 0; p.remove(); return v;
  }

  function run(o) {
    if (cur) return;
    if (!document.getElementById("hmf-tour-css")) { var st = el("style"); st.id = "hmf-tour-css"; st.textContent = css; document.head.appendChild(st); }
    mark(o.kind, "shown");
    var box = o.sandbox ? sandbox(o.seed) : null;
    var root = el("div", "hmf-tour"), hole = el("div", "hmf-tour-hole"), tag = el("div", "hmf-tour-tag"), bub = el("div", "hmf-tour-bub");
    var txt = el("p"), row = el("div", "hmf-tour-row"), dots = el("div", "hmf-tour-dots");
    var back = el("button", "hmf-tour-back", "Back"), next = el("button", "hmf-tour-next", "Next"), skip = el("button", "hmf-tour-skip", "Skip");
    [back, next, skip].forEach(function (b) { b.type = "button"; });
    txt.id = "hmf-tour-txt"; tag.setAttribute("aria-hidden", "true"); tag.hidden = true;
    bub.setAttribute("role", "dialog"); bub.setAttribute("aria-modal", "true"); bub.setAttribute("aria-labelledby", "hmf-tour-txt");
    row.appendChild(dots); row.appendChild(skip); row.appendChild(back); row.appendChild(next);
    bub.appendChild(txt); bub.appendChild(row); root.appendChild(hole); root.appendChild(tag); root.appendChild(bub);
    var steps = o.steps.slice(), i = -1, parts = null, extras = [], timer = 0, keeper = 0, before = document.activeElement, topSafe = safeTop() + 8;
    cur = { stop: stop };
    document.body.appendChild(root);

    // The lit parts of a step: each {el, rect()} (a list of elements is one box around them all).
    function partsOf(t) {
      if (!t) return null;
      var list = Array.isArray(t) ? t : [t];
      var out = list.map(function (p) {
        if (!p) return null;
        if (p.rect && p.el) return p;
        var els = (Array.isArray(p) ? p : [p]).filter(Boolean);
        if (!els.length) return null;
        return { el: els[0], els: els, rect: function () { return union(els.map(function (e) { return e.getBoundingClientRect(); })); } };
      }).filter(Boolean);
      return out.length ? out : null;
    }
    function union(rs) {
      rs = rs.filter(function (r) { return r && (r.width || r.height); });
      if (!rs.length) return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
      var u = { top: Infinity, bottom: -Infinity, left: Infinity, right: -Infinity };
      rs.forEach(function (r) { u.top = Math.min(u.top, r.top); u.bottom = Math.max(u.bottom, r.bottom); u.left = Math.min(u.left, r.left); u.right = Math.max(u.right, r.right); });
      u.width = u.right - u.left; u.height = u.bottom - u.top; return u;
    }
    function connected() { return parts && parts.every(function (p) { return (p.els || [p.el]).every(function (e) { return e.isConnected; }); }); }
    function setBox(e, top, left, w, ht) { e.style.top = top + "px"; e.style.left = left + "px"; e.style.width = Math.max(0, w) + "px"; e.style.height = Math.max(0, ht) + "px"; }
    function clip(r, pad, bottom) {  // a part's box on screen: inside the safe top and above the tabs
      var top = Math.max(r.top, topSafe), bot = Math.min(r.bottom, bottom);
      if (bot < top + 24) bot = Math.min(top + 24, bottom);
      var left = Math.max(r.left - pad, 4), right = Math.min(r.right + pad, window.innerWidth - 4);
      return { top: top - pad, bottom: bot + pad, left: left, right: right };
    }
    function place() {
      if (parts && !connected() && steps[i]) { var again = partsOf(steps[i].find()); if (again) parts = again; }  // the page redrew
      if (!parts) return;
      var nav = document.querySelector("nav.tabs"), bottom = nav && nav.getClientRects().length ? nav.getBoundingClientRect().top - 8 : window.innerHeight - 8;
      var pad = steps[i] && steps[i].pad != null ? steps[i].pad : 6;
      var boxes = parts.map(function (p) { return clip(p.rect(), pad, bottom); });
      var u = union(boxes.map(function (b) { return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.right - b.left, height: b.bottom - b.top }; }));
      setBox(hole, u.top, u.left, u.width, u.height);
      hole.classList.toggle("multi", boxes.length > 1);
      // More than one part: a ring around each, and the space between them dimmed again.
      var need = boxes.length > 1 ? boxes.length * 2 - 1 : 0;
      while (extras.length < need) { var x = el("div"); root.insertBefore(x, tag); extras.push(x); }
      extras.forEach(function (x, k) { x.hidden = k >= need; });
      if (need) {
        var sorted = boxes.slice().sort(function (a, b) { return a.top - b.top; });
        sorted.forEach(function (b, k) {
          var ring = extras[k]; ring.className = "hmf-tour-ring"; ring.style.opacity = hole.style.opacity;
          setBox(ring, b.top, b.left, b.right - b.left, b.bottom - b.top);
          if (k) { var gap = extras[boxes.length + k - 1], a = sorted[k - 1]; gap.className = "hmf-tour-gap"; gap.style.opacity = hole.style.opacity;
            setBox(gap, a.bottom + 4, u.left - 4, u.width + 8, b.top - a.bottom - 8); }
        });
      }
      var t = steps[i] && steps[i].tag;
      tag.hidden = !t;
      if (t) { tag.textContent = t; tag.style.opacity = hole.style.opacity; tag.style.top = Math.max(topSafe - 6, u.top - 11) + "px";
        tag.style.left = Math.max(8, u.right - tag.offsetWidth - 14) + "px"; }
      var bh = bub.offsetHeight, y;
      if (bottom - (u.bottom) >= bh + 14) y = u.bottom + 10;                 // room below the lit part
      else if (u.top - topSafe >= bh + 14) y = u.top - bh - 10;              // room above it
      else y = Math.max(topSafe, bottom - bh - 4);                           // a tall target: over its lower part
      bub.style.top = y + "px";
    }
    function fade(v) { [hole, tag, bub].concat(extras).forEach(function (e) { e.style.opacity = v; }); }
    function show(k) {
      clearTimeout(timer);
      // The next step whose element exists (an optional one, like the share card, may not be there).
      var dir = k >= i ? 1 : -1;
      try {
        while (k >= 0 && k < steps.length) {
          var stp = steps[k];
          o.go(stp.tab, stp);
          var t = partsOf(stp.find());
          if (t) { i = k; parts = t; break; }
          steps.splice(k, 1); if (dir < 0) k--;
        }
      } catch (e) { return stop("error"); }  // never leave an example on screen
      if (k < 0 || k >= steps.length) return stop(k < 0 ? "skipped" : "done");
      var s = steps[i];
      txt.textContent = typeof s.text === "function" ? s.text() : s.text;
      dots.replaceChildren.apply(dots, steps.map(function (x, j) { return el("i", j === i ? "on" : ""); }));
      dots.setAttribute("aria-label", "Step " + (i + 1) + " of " + steps.length);
      back.hidden = i === 0;
      next.textContent = i === steps.length - 1 ? "Done" : "Next";
      // Scroll so the lit part sits in the clear space between the top and the bubble's room above the tabs.
      var r = union(parts.map(function (p) { return p.rect(); })), vh = window.innerHeight, lo = topSafe + 62, want = -1;
      if (r.top < lo || r.bottom > vh - 150) {
        var y = window.scrollY + r.top - (r.height > vh * 0.55 ? lo : Math.max(lo, (vh - r.height) / 2 - 60));
        var most = Math.max(0, (document.scrollingElement || document.documentElement).scrollHeight - vh);
        want = Math.round(Math.min(most, Math.max(0, y)));
        window.scrollTo({ top: want, behavior: reduced() ? "auto" : "smooth" });
      }
      // Fade out, let the tab switch and scroll settle, then fade in at the new spot (24 Dec: no sliding, which lagged
      // behind the page and looked misaligned mid-move).
      fade("0");
      place();
      // Fade in once the scroll has arrived and stopped (two equal readings 60 ms apart), or after 1.5 s at most. A smooth
      // scroll can start late (a busy phone), so "stopped" alone isn't enough while it hasn't reached where it's going.
      var last = -1, waited = 0;
      (function settle() {
        var y = window.scrollY, there = want < 0 || Math.abs(y - want) <= 2;
        if ((y === last && waited >= 180 && (there || waited >= 600)) || waited >= 1500 || reduced()) { place(); fade("1"); return; }
        last = y; waited += 60; timer = setTimeout(settle, 60);
      })();
      next.focus({ preventScroll: true });
    }
    function stop(how) {
      clearTimeout(timer); clearInterval(keeper);
      window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); document.removeEventListener("keydown", key, true);
      document.removeEventListener("visibilitychange", away); window.removeEventListener("pagehide", away);
      if (root.parentNode) root.parentNode.removeChild(root);
      cur = null;
      mark(o.kind, how);
      if (box) box.storage();                 // real storage again before the page draws its real self
      try { if (o.end) o.end(how); } catch (e) {}
      if (box) box.network();                 // then anything held goes, against the real page
      try { if (before && before.isConnected) before.focus({ preventScroll: true }); } catch (e) {}
    }
    function away(e) { if (cur && (e.type === "pagehide" || document.visibilityState === "hidden")) stop("left"); }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); stop("skipped"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); show(i + 1); }
      else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); show(i - 1); }
      else if (e.key === "Tab") {  // keep focus in the bubble
        var b = [skip, back, next].filter(function (x) { return !x.hidden; }), at = b.indexOf(document.activeElement);
        e.preventDefault(); b[(at + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
      }
    }
    next.onclick = function () { show(i + 1); };
    back.onclick = function () { show(i - 1); };
    skip.onclick = function () { stop("skipped"); };
    root.addEventListener("click", function (e) { if (!bub.contains(e.target)) e.preventDefault(); });
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true); document.addEventListener("keydown", key, true);
    document.addEventListener("visibilitychange", away); window.addEventListener("pagehide", away);
    // The lit part follows the page if it moves under it (a late image or a redraw), not only on scroll and resize.
    keeper = setInterval(function () { if (cur) place(); }, 250);
    show(0);
  }
  window.HMFTour = { seen: seen, run: run, active: function () { return !!cur; }, stop: function (how) { if (cur) cur.stop(how || "skipped"); } };
})();
