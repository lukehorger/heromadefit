// Trim a form video before it's sent (Luke, 25 Dec 2026: form videos often have "a walk to the bar, walk back from the
// bar"). Optional: the sheet opens on the whole clip, so "Use whole video" (or "Use this part" untouched) skips it.
//
//   HMFTrim.open(file, { dur, maxS, index, count }) → Promise<{ start, end, all } | null>   null: cancelled (✕, Escape)
//                                         index/count: several picked at once ("Trim video 2 of 3", and "Use all as they
//                                         are", which answers all: true so the page skips the sheet for the rest)
//
// A bottom sheet over the page (not part of it, so a redraw of the page underneath never closes it): the video, a
// filmstrip with start and end handles (44 px wide, for thumbs), "0:42 selected", and the chosen part playing on a loop
// (muted). A clip longer than maxS opens on its first maxS seconds, and "Use whole video" is off until it fits ("Trim it
// to 2 minutes or less"). The filmstrip is drawn one picture at a time from a second, hidden video, so a long clip
// never freezes the page; if this phone can't show the video (some HEVC files in some browsers), the handles still work
// on the times.
(function () {
  "use strict";
  var CSS = [
    ".vt-back { position: fixed; inset: 0; z-index: 90; background: rgba(3,5,11,.72); display: flex; align-items: flex-end; justify-content: center; }",
    ".vt-sheet { width: 100%; max-width: 560px; max-height: 100dvh; overflow: auto; box-sizing: border-box; background: #0b1224; border-top: 2px solid var(--gold, #f2b843); padding: 12px 14px calc(14px + env(safe-area-inset-bottom)); display: grid; gap: 10px; }",
    ".vt-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }",
    ".vt-head b { font: 700 16px var(--body, system-ui); color: var(--text, #fff); }",
    ".vt-x { min-width: 44px; min-height: 44px; background: none; border: 1px solid var(--frame-dim, #2a3a5a); color: var(--text, #fff); font: 700 14px var(--body, system-ui); cursor: pointer; }",
    ".vt-sub { margin: -4px 0 0; font: 400 13px/1.4 var(--body, system-ui); color: var(--muted, #9aa7bd); }",
    ".vt-vid { position: relative; background: #000; border: 1px solid var(--frame-dim, #2a3a5a); display: flex; justify-content: center; }",
    ".vt-vid video { display: block; max-width: 100%; max-height: 38vh; }",
    ".vt-novid { margin: 0; padding: 28px 12px; font: 500 13px/1.4 var(--body, system-ui); color: var(--muted, #9aa7bd); text-align: center; }",
    ".vt-novid[hidden], .vt-warn[hidden] { display: none; }",
    ".vt-strip { position: relative; height: 56px; margin: 0 22px; background: #111a30; touch-action: none; user-select: none; -webkit-user-select: none; }",
    ".vt-film { position: absolute; inset: 0; display: flex; overflow: hidden; }",
    ".vt-film canvas { flex: 1 1 0; min-width: 0; height: 100%; object-fit: cover; }",
    ".vt-shade { position: absolute; top: 0; bottom: 0; background: rgba(3,5,11,.7); pointer-events: none; }",
    ".vt-sel { position: absolute; top: -2px; bottom: -2px; border: 2px solid var(--gold, #f2b843); box-sizing: border-box; pointer-events: none; }",
    ".vt-h { position: absolute; top: -6px; bottom: -6px; width: 44px; margin-left: -22px; background: none; border: 0; padding: 0; cursor: ew-resize; touch-action: none; }",
    ".vt-h::after { content: ''; position: absolute; left: 16px; top: 0; bottom: 0; width: 12px; border-radius: 4px; background: var(--gold, #f2b843); box-shadow: 0 0 0 1px #03050b; }",
    ".vt-h:focus-visible::after { box-shadow: 0 0 0 3px var(--ice, #4dbaff); }",
    ".vt-times { display: flex; justify-content: space-between; align-items: baseline; font: 600 12px var(--mono, ui-monospace); color: var(--muted, #9aa7bd); }",
    ".vt-times b { font: 800 15px var(--mono, ui-monospace); color: var(--text, #fff); }",
    ".vt-warn { margin: 0; font: 600 13px/1.4 var(--body, system-ui); color: var(--warn, #ffb86b); text-align: center; }",
    ".vt-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }",
    ".vt-btns button { min-height: 48px; font: 700 14px var(--body, system-ui); cursor: pointer; border: 1px solid var(--frame-dim, #2a3a5a); background: none; color: var(--text, #fff); }",
    ".vt-btns .vt-use { background: var(--gold, #f2b843); border-color: var(--gold, #f2b843); color: #03050b; }",
    ".vt-btns button:disabled { opacity: .45; cursor: default; }",
    ".vt-all { min-height: 44px; background: none; border: 0; color: var(--ice, #4dbaff); font: 600 14px var(--body, system-ui); text-decoration: underline; cursor: pointer; }"
  ].join("\n");
  var cssOn = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function long(s) { return s >= 120 && s % 60 === 0 ? s / 60 + " minutes" : s + " seconds"; }

  function open(file, o) {
    o = o || {};
    var dur = Number(o.dur), maxS = o.maxS || 120;
    if (!(dur > 0)) return Promise.resolve({ start: 0, end: 0 });  // no length known: nothing to trim by
    if (!cssOn) { var st = el("style"); st.textContent = CSS; document.head.appendChild(st); cssOn = true; }
    return new Promise(function (resolve) {
      var a = 0, b = Math.min(dur, maxS), MIN = Math.min(1, dur), url = URL.createObjectURL(file), closed = false, prevFocus = document.activeElement;
      var back = el("div", "vt-back"), sheet = el("div", "vt-sheet");
      back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true"); back.setAttribute("aria-label", "Choose the part of the video to send");
      var x = el("button", "vt-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Cancel: don't add this video");
      var many = o.count > 1, head = el("div", "vt-head");
      head.appendChild(el("b", "", many ? "Trim video " + (o.index + 1) + " of " + o.count : "Trim your video")); head.appendChild(x);
      var sub = el("p", "vt-sub", dur > maxS ? "Videos can be up to " + long(maxS) + ". Drag the handles to the part to send."
        : "Optional: drag the handles to cut the walk to the bar and back.");
      var box = el("div", "vt-vid"), v = el("video"), novid = el("p", "vt-novid", "This phone can't show a preview of this video, but you can still trim it by time.");
      novid.hidden = true; v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.preload = "auto";
      box.appendChild(v); box.appendChild(novid);
      var strip = el("div", "vt-strip"), film = el("div", "vt-film"), shL = el("div", "vt-shade"), shR = el("div", "vt-shade"), sel = el("div", "vt-sel");
      var hA = el("button", "vt-h"), hB = el("button", "vt-h");
      [hA, hB].forEach(function (hh, k) { hh.type = "button"; hh.setAttribute("role", "slider"); hh.setAttribute("aria-label", k ? "End of the part" : "Start of the part");
        hh.setAttribute("aria-valuemin", "0"); hh.setAttribute("aria-valuemax", String(Math.round(dur))); });
      [film, shL, shR, sel, hA, hB].forEach(function (c) { strip.appendChild(c); });
      var tA = el("span"), tLen = el("b"), tB = el("span"), times = el("div", "vt-times");
      [tA, tLen, tB].forEach(function (c) { times.appendChild(c); });
      var warn = el("p", "vt-warn", "Trim it to " + long(maxS) + " or less."); warn.hidden = true;
      var whole = el("button", "vt-whole", "Use whole video"), use = el("button", "vt-use", "Use this part"), btns = el("div", "vt-btns");
      whole.type = use.type = "button"; btns.appendChild(whole); btns.appendChild(use);
      // Several picked: one quick way past every sheet left (a clip over the limit still asks).
      var allBtn = many && o.index < o.count - 1 && dur <= maxS + 0.5 ? el("button", "vt-all", "Use all as they are") : null;
      if (allBtn) allBtn.type = "button";
      [head, sub, box, strip, times, warn, btns].concat(allBtn ? [allBtn] : []).forEach(function (c) { sheet.appendChild(c); });
      back.appendChild(sheet); document.body.appendChild(back);
      var bodyOverflow = document.body.style.overflow; document.body.style.overflow = "hidden";

      function draw() {
        var pa = a / dur * 100, pb = b / dur * 100, len = b - a;
        shL.style.left = "0"; shL.style.width = pa + "%"; shR.style.left = pb + "%"; shR.style.right = "0";
        sel.style.left = pa + "%"; sel.style.width = (pb - pa) + "%"; hA.style.left = pa + "%"; hB.style.left = pb + "%";
        hA.setAttribute("aria-valuenow", String(Math.round(a))); hA.setAttribute("aria-valuetext", clock(a));
        hB.setAttribute("aria-valuenow", String(Math.round(b))); hB.setAttribute("aria-valuetext", clock(b));
        tA.textContent = clock(a); tB.textContent = clock(b); tLen.textContent = clock(len) + " selected";
        var tooLong = len > maxS + 0.5;
        warn.hidden = !tooLong; use.disabled = tooLong; whole.disabled = dur > maxS + 0.5;
        use.textContent = a < 0.25 && b > dur - 0.25 ? "Use whole video" : "Use this part";
        whole.hidden = !use.disabled && use.textContent === "Use whole video";  // one button when nothing's trimmed
        btns.style.gridTemplateColumns = whole.hidden ? "1fr" : "1fr 1fr";
      }
      // Dragging a handle: the preview shows that moment; let go and the part plays from its start, on a loop.
      var drag = null, seekWant = null, seeking = false;
      function seekTo(t) { seekWant = t; if (!seeking) pump(); }
      function pump() { if (seekWant == null || novidOn()) return; seeking = true; var t = seekWant; seekWant = null; try { v.currentTime = t; } catch (e) { seeking = false; } }
      v.addEventListener("seeked", function () { seeking = false; if (seekWant != null) pump(); });
      function novidOn() { return !novid.hidden; }
      function timeAt(clientX) { var r = strip.getBoundingClientRect(); return Math.max(0, Math.min(dur, (clientX - r.left) / Math.max(1, r.width) * dur)); }
      function setA(t) { a = Math.max(0, Math.min(t, b - MIN)); draw(); }
      function setB(t) { b = Math.min(dur, Math.max(t, a + MIN)); draw(); }
      [[hA, setA, function () { return a; }], [hB, setB, function () { return b; }]].forEach(function (z) {
        var hh = z[0], set = z[1], get = z[2];
        hh.addEventListener("pointerdown", function (e) { e.preventDefault(); drag = { set: set, get: get }; try { hh.setPointerCapture(e.pointerId); } catch (x) {} try { v.pause(); } catch (x) {} });
        hh.addEventListener("pointermove", function (e) { if (!drag || drag.set !== set) return; set(timeAt(e.clientX)); seekTo(get()); });
        function up() { if (!drag) return; drag = null; playPart(); }
        hh.addEventListener("pointerup", up); hh.addEventListener("pointercancel", up);
        hh.addEventListener("keydown", function (e) {  // arrows nudge half a second (a screen reader's slider)
          var d = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.5 : e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.5 : 0;
          if (!d) return; e.preventDefault(); set(get() + d); seekTo(get()); clearTimeout(hh._t); hh._t = setTimeout(playPart, 600);
        });
      });
      function playPart() { if (novidOn() || closed) return; seekWant = null; try { v.currentTime = a; } catch (e) {} var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      v.addEventListener("timeupdate", function () { if (!drag && v.currentTime >= b - 0.05) { try { v.currentTime = a; } catch (e) {} } });
      v.addEventListener("ended", function () { if (!drag) playPart(); });
      v.addEventListener("loadedmetadata", function () { playPart(); });
      v.addEventListener("error", function () { novid.hidden = false; v.style.display = "none"; });
      v.src = url;

      // The filmstrip, one picture at a time.
      var fv = el("video"), N = Math.max(5, Math.min(10, Math.round((strip.getBoundingClientRect().width || 300) / 44))), k = 0, cans = [];
      fv.muted = true; fv.playsInline = true; fv.setAttribute("playsinline", ""); fv.preload = "auto";
      for (var i = 0; i < N; i++) { var c = el("canvas"); c.width = 80; c.height = 112; cans.push(c); film.appendChild(c); }
      function nextThumb() { if (closed || k >= N) return; try { fv.currentTime = Math.min(dur - 0.05, (k + 0.5) * dur / N); } catch (e) {} }
      fv.addEventListener("loadedmetadata", function () {  // each slot's shape, so the picture is cropped, never squashed
        var r = strip.getBoundingClientRect(), sw = Math.max(20, Math.round((r.width || 300) / N)), sh = Math.round(r.height || 56);
        cans.forEach(function (c) { c.width = sw * 2; c.height = sh * 2; });
        nextThumb();
      });
      fv.addEventListener("seeked", function () {
        if (closed) return;
        try {
          var c = cans[k], vw = fv.videoWidth || c.width, vh = fv.videoHeight || c.height, sc = Math.max(c.width / vw, c.height / vh), w = c.width / sc, hh = c.height / sc;
          c.getContext("2d").drawImage(fv, (vw - w) / 2, (vh - hh) / 2, w, hh, 0, 0, c.width, c.height);
        } catch (e) {}
        k++; setTimeout(nextThumb, 0);
      });
      fv.addEventListener("error", function () {});
      fv.src = url;

      function close(out) {
        if (closed) return; closed = true;
        try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) {}
        try { fv.removeAttribute("src"); fv.load(); } catch (e) {}
        URL.revokeObjectURL(url);
        document.removeEventListener("keydown", onKey, true);
        document.body.style.overflow = bodyOverflow;
        back.remove();
        try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) {}
        resolve(out);
      }
      function onKey(e) { if (e.key === "Escape") { e.preventDefault(); close(null); } }
      document.addEventListener("keydown", onKey, true);
      x.onclick = function () { close(null); };
      back.addEventListener("click", function (e) { if (e.target === back) close(null); });
      whole.onclick = function () { close({ start: 0, end: dur }); };
      if (allBtn) allBtn.onclick = function () { close({ start: 0, end: dur, all: true }); };
      use.onclick = function () { close({ start: Math.round(a * 10) / 10, end: Math.round(b * 10) / 10 }); };
      draw();
      setTimeout(function () { try { use.focus(); } catch (e) {} }, 0);
    });
  }
  window.HMFTrim = { open: open };
})();
