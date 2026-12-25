// First-time tour (24 Dec 2026). Luke: "a first time, skippable onboarding experience for all users. I like when the
// experience jumps around the app to show them where things are." Coach marks: the page dims, one thing is lit, a short
// bubble says what it is, with Back / Next / Skip and step dots. The page tells it which tab each step is on and how to
// switch tabs (it owns the tabs); the tour only finds the element and draws over it. Shows once per device and kind
// ("new" before Coach Tom sends a plan, "client" after), and the Me tab's "Show me around" replays it.
//
//   HMFTour.seen(kind) → true once that kind has been shown on this device
//   HMFTour.run({ kind, steps: [{ tab, find: () => Element|null, text: string | () => string }], go(tab, done), end(how) })
//   HMFTour.active() → true while a tour is on screen
(function () {
  var KEY = "hmf-tour-";
  var css = [
    ".hmf-tour { position: fixed; inset: 0; z-index: 1000; }",
    ".hmf-tour-hole { position: fixed; border-radius: 10px; box-shadow: 0 0 0 9999px rgba(3,5,11,.78); outline: 2px solid var(--gold, #ffca57); outline-offset: 2px;",
    "  pointer-events: none; transition: opacity .18s ease; }",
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
    "@media (prefers-reduced-motion: reduce) { .hmf-tour-hole, .hmf-tour-bub { transition: none; } }"
  ].join("\n");
  var cur = null;
  function reduced() { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function seen(kind) { try { return !!localStorage.getItem(KEY + kind); } catch (e) { return true; } }  // no storage: don't nag every visit
  function mark(kind, how) { try { localStorage.setItem(KEY + kind, how + " " + new Date().toISOString()); } catch (e) {} }

  function run(o) {
    if (cur) return;
    if (!document.getElementById("hmf-tour-css")) { var st = el("style"); st.id = "hmf-tour-css"; st.textContent = css; document.head.appendChild(st); }
    mark(o.kind, "shown");
    var root = el("div", "hmf-tour"), hole = el("div", "hmf-tour-hole"), bub = el("div", "hmf-tour-bub");
    var txt = el("p"), row = el("div", "hmf-tour-row"), dots = el("div", "hmf-tour-dots");
    var back = el("button", "hmf-tour-back", "Back"), next = el("button", "hmf-tour-next", "Next"), skip = el("button", "hmf-tour-skip", "Skip");
    [back, next, skip].forEach(function (b) { b.type = "button"; });
    txt.id = "hmf-tour-txt";
    bub.setAttribute("role", "dialog"); bub.setAttribute("aria-modal", "true"); bub.setAttribute("aria-labelledby", "hmf-tour-txt");
    row.appendChild(dots); row.appendChild(skip); row.appendChild(back); row.appendChild(next);
    bub.appendChild(txt); bub.appendChild(row); root.appendChild(hole); root.appendChild(bub);
    var steps = o.steps.slice(), i = -1, target = null, timer = 0, before = document.activeElement;
    cur = { stop: stop };
    document.body.appendChild(root);

    function place() {
      if (target && !target.isConnected && steps[i]) target = steps[i].find();  // the page redrew (a refresh)
      if (!target) return;
      var vh = window.innerHeight, nav = document.querySelector("nav.tabs"), bottom = nav ? nav.getBoundingClientRect().top - 8 : vh - 8;
      var r = target.getBoundingClientRect(), top = Math.max(r.top, 8), bot = Math.min(r.bottom, bottom);
      if (bot < top + 24) bot = Math.min(top + 24, bottom);
      var pad = 6;
      hole.style.top = (top - pad) + "px"; hole.style.left = Math.max(r.left - pad, 4) + "px";
      hole.style.width = Math.min(r.width + pad * 2, window.innerWidth - 8) + "px"; hole.style.height = (bot - top + pad * 2) + "px";
      var bh = bub.offsetHeight, y;
      if (bottom - (bot + pad) >= bh + 14) y = bot + pad + 10;               // room below the lit part
      else if (top - pad - 8 >= bh + 14) y = top - pad - bh - 10;             // room above it
      else y = Math.max(8, bottom - bh - 4);                                  // a tall target: over its lower part
      bub.style.top = y + "px";
    }
    function show(k) {
      clearTimeout(timer);
      // The next step whose element exists (an optional one, like the share card, may not be there).
      var dir = k >= i ? 1 : -1;
      while (k >= 0 && k < steps.length) {
        var stp = steps[k];
        o.go(stp.tab);
        var t = stp.find();
        if (t) { i = k; target = t; break; }
        steps.splice(k, 1); if (dir < 0) k--;
      }
      if (k < 0 || k >= steps.length) return stop(k < 0 ? "skipped" : "done");
      var s = steps[i];
      txt.textContent = typeof s.text === "function" ? s.text() : s.text;
      dots.replaceChildren.apply(dots, steps.map(function (x, j) { return el("i", j === i ? "on" : ""); }));
      dots.setAttribute("aria-label", "Step " + (i + 1) + " of " + steps.length);
      back.hidden = i === 0;
      next.textContent = i === steps.length - 1 ? "Done" : "Next";
      var r = target.getBoundingClientRect(), vh = window.innerHeight;
      if (r.top < 70 || r.bottom > vh - 150) {
        var y = window.scrollY + r.top - (r.height > vh * 0.55 ? 70 : Math.max(70, (vh - r.height) / 2 - 60));
        window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? "auto" : "smooth" });
      }
      // Fade out, let the tab switch and scroll settle, then fade in at the new spot (24 Dec: no sliding, which lagged
      // behind the page and looked misaligned mid-move).
      hole.style.opacity = bub.style.opacity = "0";
      place();
      // Fade in once the scroll has stopped (two equal readings 60 ms apart), or after 1.2 s at most.
      var last = -1, waited = 0;
      (function settle() {
        var y = window.scrollY;
        if ((y === last && waited >= 180) || waited >= 1200 || reduced()) { place(); hole.style.opacity = bub.style.opacity = "1"; return; }
        last = y; waited += 60; timer = setTimeout(settle, 60);
      })();
      next.focus({ preventScroll: true });
    }
    function stop(how) {
      clearTimeout(timer);
      window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); document.removeEventListener("keydown", key, true);
      if (root.parentNode) root.parentNode.removeChild(root);
      cur = null;
      mark(o.kind, how);
      if (o.end) o.end(how);
      try { if (before && before.isConnected) before.focus({ preventScroll: true }); } catch (e) {}
    }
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
    show(0);
  }
  window.HMFTour = { seen: seen, run: run, active: function () { return !!cur; } };
})();
