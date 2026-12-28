/* A small tile on one card, and what it opens (27 Dec 2026). coach.html: ON_EGG; index.html: the top of Profile.
   Only a card whose item (or reply) carries `levels` (the script decides which) gets the tile; every other card is left
   as it is. All text is set with textContent; icons are this site's own files under egg/<skill>/. */
(function () {
  "use strict";
  var SKILLS = ["strength", "magic"];
  var V = "1";
  var CSS = [
    ".egg-host{position:relative}",
    ".egg-host>.client{padding-right:62px}",
    ".egg-tile{position:absolute;top:8px;right:8px;width:46px;height:46px;padding:3px 4px;display:grid;grid-template-rows:1fr 1fr;align-items:center;gap:1px;",
    "background:#4a4034;border:2px solid;border-color:#766851 #2a231a #2a231a #766851;box-shadow:0 0 0 1px #0c0906;cursor:pointer;font:700 13px/1 'Trebuchet MS',Verdana,sans-serif;color:#ffe63b;opacity:.9}",
    ".egg-tile:hover,.egg-tile:focus-visible{opacity:1}.egg-tile:focus-visible{outline:2px solid #ffe63b;outline-offset:2px}",
    ".egg-tile span{display:flex;align-items:center;justify-content:space-between;gap:2px;text-shadow:1px 1px 0 #000}.egg-tile img{width:17px;height:17px;display:block}",
    ".egg-back{position:fixed;inset:0;z-index:120;background:rgba(8,6,4,.78);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px 10px;padding-top:calc(16px + env(safe-area-inset-top,0px));padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));overscroll-behavior:contain}",
    ".egg-box{position:relative;width:100%;max-width:440px;color:#e9dcc0;font:16px/1.4 'Trebuchet MS',Verdana,sans-serif;text-align:left;margin:auto 0}",
    ".egg-box *{box-sizing:border-box;margin:0}",
    ".egg-bar{display:flex;align-items:stretch;gap:6px;margin-bottom:6px}",
    ".egg-tabs{display:flex;gap:6px;flex:1}",
    ".egg-tab,.egg-x{font:700 15px/1 'Trebuchet MS',Verdana,sans-serif;color:#d2c3a3;background:#2b2319;border:2px solid;border-color:#5f533f #1a140d #1a140d #5f533f;padding:9px 14px;cursor:pointer;min-height:40px}",
    ".egg-tab{flex:1}.egg-tab[aria-selected=true]{color:#ffb33a;background:#4a4034;border-color:#766851 #2a231a #2a231a #766851}",
    ".egg-x{width:44px;padding:0;font-size:22px;color:#ffe63b}",
    ".egg-tab:focus-visible,.egg-x:focus-visible,.egg-g button:focus-visible{outline:2px solid #ffe63b;outline-offset:1px}",
    ".egg-panes{display:grid;gap:12px}",
    ".egg-pane{background:#4a4034;border:3px solid;border-color:#766851 #2a231a #2a231a #766851;padding:10px;box-shadow:0 0 0 2px #0c0906}",
    ".egg-pane[hidden]{display:none}",
    ".egg-in{background:#2b2319;border:2px solid;border-color:#1a140d #5f533f #5f533f #1a140d}",
    ".egg-hd{display:flex;align-items:center;gap:12px;padding:10px 12px}.egg-hd img{width:58px;height:58px;flex:none}",
    ".egg-hd h2{font-size:23px;line-height:1.2;color:#ffb33a;text-shadow:1px 1px 0 #000}.egg-hd p{font-size:14px;color:#d2c3a3}",
    ".egg-lv{margin-left:auto;font-size:30px;font-weight:700;color:#ffe63b;text-shadow:2px 2px 0 #000;white-space:nowrap}",
    ".egg-d{margin-top:8px;padding:12px;min-height:178px;display:flex;gap:12px}.egg-d img{width:92px;height:92px;flex:none}",
    ".egg-d h3{font-size:19px;line-height:1.25;color:#ffb33a;text-shadow:1px 1px 0 #000}.egg-d .egg-s{font-size:14px;font-weight:700;margin:1px 0 6px}",
    ".egg-d .egg-on{color:#6be05a}.egg-d .egg-lock{color:#b0a48d}.egg-d p+p{margin-top:6px}.egg-d.egg-off img{filter:grayscale(1) brightness(.62)}",
    ".egg-g{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:8px;padding:6px}",
    ".egg-g button{font:inherit;color:inherit;background:none;border:2px solid transparent;padding:4px 2px 3px;cursor:pointer;min-width:0}",
    ".egg-g button img{width:100%;max-width:74px;aspect-ratio:1;display:block;margin:0 auto}",
    ".egg-g button b{display:block;font-size:15px;color:#ffe63b;text-shadow:1px 1px 0 #000;text-align:center}",
    ".egg-g button.egg-off img{filter:grayscale(1) brightness(.62)}.egg-g button.egg-off b{color:#b0a48d}",
    ".egg-g button[aria-pressed=true]{border-color:#ffb33a;background:#3d3222}",
    "@media (max-width:360px){.egg-hd{gap:8px;padding:8px}.egg-hd img{width:46px;height:46px}.egg-lv{font-size:25px}.egg-d img{width:72px;height:72px}}",
    "@media (min-width:940px){.egg-box{max-width:900px}.egg-tabs{visibility:hidden}.egg-panes{grid-template-columns:1fr 1fr;align-items:start}.egg-pane[hidden]{display:block}",
    ".egg-d{min-height:150px}.egg-g button img{max-width:64px}}"
  ].join("\n");

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function src(skill, icon) {
    var m = /^([a-z0-9][a-z0-9-]{0,60})\.png$/.exec(typeof icon === "string" ? icon : "");
    return m ? "egg/" + skill + "/" + m[1] + ".webp?v=" + V : "";
  }
  function img(skill, icon) { var i = el("img"); i.alt = ""; i.decoding = "async"; var s = src(skill, icon); if (s) i.src = s; return i; }
  function lvOf(v) { return typeof v === "number" && Math.floor(v) === v && v >= 1 && v <= 99 ? v : 0; }
  function clean(levels) {  // only what this page draws; null if a skill is missing or broken
    if (!levels || typeof levels !== "object") return null;
    var out = {};
    for (var k = 0; k < SKILLS.length; k++) {
      var g = levels[SKILLS[k]], items = g && Array.isArray(g.items) ? g.items : null;
      if (!items || !items.length || !lvOf(g.level)) return null;
      var list = items.filter(function (x) { return x && lvOf(x.level) && typeof x.name === "string" && src(SKILLS[k], x.icon); });
      if (!list.length) return null;
      out[SKILLS[k]] = { skill: typeof g.skill === "string" && g.skill ? g.skill : SKILLS[k], level: g.level, header: src(SKILLS[k], g.header_icon) ? g.header_icon : list[0].icon, items: list };
    }
    return out;
  }
  function style() {
    if (document.getElementById("egg-css")) return;
    var s = el("style"); s.id = "egg-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  var open = null;  // { back, opener, keydown }

  function pane(skill, g, id) {
    var p = el("section", "egg-pane"); p.id = id; p.setAttribute("role", "tabpanel");
    var nextItem = g.items.filter(function (x) { return x.unlocked !== true; })[0];
    var hd = el("header", "egg-in egg-hd"), who = el("div");
    hd.appendChild(img(skill, g.header));
    var h2 = el("h2", "", g.skill); h2.id = id + "-h"; who.appendChild(h2);
    if (nextItem) who.appendChild(el("p", "", "Next: " + nextItem.name + " at " + nextItem.level));
    hd.appendChild(who);
    hd.appendChild(el("div", "egg-lv", g.level + " / 99"));
    p.setAttribute("aria-labelledby", h2.id);
    var d = el("div", "egg-in egg-d"); d.setAttribute("aria-live", "polite");
    var grid = el("div", "egg-in egg-g");
    var btns = g.items.map(function (x, i) {
      var b = el("button", x.unlocked === true ? "" : "egg-off"); b.type = "button";
      b.setAttribute("aria-label", x.name + ", level " + x.level + (x.unlocked === true ? ", unlocked" : ", locked"));
      b.setAttribute("aria-pressed", "false");
      b.appendChild(img(skill, x.icon)); b.appendChild(el("b", "", x.level));
      b.addEventListener("click", function () { show(i); });
      b.addEventListener("keydown", function (e) {  // arrows move around the 4-column grid
        var to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 4, ArrowUp: i - 4, Home: 0, End: btns.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        if (to >= 0 && to < btns.length) btns[to].focus();
      });
      grid.appendChild(b);
      return b;
    });
    function show(i) {
      var x = g.items[i];
      btns.forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      d.className = "egg-in egg-d" + (x.unlocked === true ? "" : " egg-off");
      var txt = el("div"), s = el("div", "egg-s " + (x.unlocked === true ? "egg-on" : "egg-lock"), "Level " + x.level + (x.unlocked === true ? " · Unlocked" : " · Locked"));
      txt.appendChild(el("h3", "", x.name)); txt.appendChild(s);
      if (typeof x.what === "string" && x.what) txt.appendChild(el("p", "", x.what));
      if (typeof x.note === "string" && x.note) txt.appendChild(el("p", "", x.note));
      d.replaceChildren(img(skill, x.icon), txt);
    }
    // The newest unlock: the unlocked item at the skill's level, else the highest unlocked one, else the first.
    var at = -1;
    g.items.forEach(function (x, k) { if (x.unlocked === true && (at === -1 || x.level === g.level || (g.items[at].level !== g.level && x.level > g.items[at].level))) at = k; });
    show(at === -1 ? 0 : at);
    p.appendChild(hd); p.appendChild(d); p.appendChild(grid);
    return p;
  }

  function close() {
    if (!open) return;
    var o = open; open = null;
    document.removeEventListener("keydown", o.keydown, true);
    o.back.remove();
    document.documentElement.style.overflow = o.overflow;
    var t = o.opener && o.opener.isConnected ? o.opener : document.querySelector(".egg-tile");  // the list may have been redrawn
    if (t) t.focus();
  }

  function show(levels, opener) {
    close();
    style();
    var back = el("div", "egg-back");
    var box = el("div", "egg-box"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    var bar = el("div", "egg-bar"), tabs = el("div", "egg-tabs"); tabs.setAttribute("role", "tablist");
    var x = el("button", "egg-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.addEventListener("click", close);
    var panes = el("div", "egg-panes"), uid = "egg" + Date.now().toString(36);
    var tabEls = SKILLS.map(function (k, i) {
      var p = pane(k, levels[k], uid + "-" + k);
      var t = el("button", "egg-tab", levels[k].skill); t.type = "button"; t.id = p.id + "-t";
      t.setAttribute("role", "tab"); t.setAttribute("aria-controls", p.id);
      t.addEventListener("click", function () { pick(i); });
      t.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault(); var j = (i + (e.key === "ArrowRight" ? 1 : SKILLS.length - 1)) % SKILLS.length; pick(j); tabEls[j].t.focus();
      });
      tabs.appendChild(t); panes.appendChild(p);
      return { t: t, p: p };
    });
    function pick(i) {
      tabEls.forEach(function (o, k) { o.t.setAttribute("aria-selected", k === i ? "true" : "false"); o.t.tabIndex = k === i ? 0 : -1; o.p.hidden = k !== i; });
    }
    pick(0);
    box.setAttribute("aria-labelledby", tabEls.map(function (o) { return o.p.id + "-h"; }).join(" "));
    bar.appendChild(tabs); bar.appendChild(x);
    box.appendChild(bar); box.appendChild(panes); back.appendChild(box);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    var keydown = function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      var f = Array.prototype.filter.call(box.querySelectorAll("button"), function (b) { return b.offsetParent !== null && b.tabIndex !== -1 && getComputedStyle(b).visibility !== "hidden"; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown, true);
    open = { back: back, opener: opener, keydown: keydown, overflow: document.documentElement.style.overflow };
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(back);
    x.focus();
  }

  /** The card as it is, or (when its item carries levels) inside a holder with the tile in its corner.
   *  cls (optional): a class for the holder, so a page can place the tile its own way. */
  function wrap(card, levels, cls) {
    var lv = clean(levels);
    if (!lv) return card;
    style();
    var host = el("div", "egg-host" + (typeof cls === "string" && cls ? " " + cls : "")), t = el("button", "egg-tile"); t.type = "button";
    t.setAttribute("aria-label", lv.strength.skill + " " + lv.strength.level + ", " + lv.magic.skill + " " + lv.magic.level);
    t.setAttribute("aria-haspopup", "dialog");
    SKILLS.forEach(function (k) { var row = el("span"); row.appendChild(img(k, lv[k].header)); row.appendChild(el("i", "", lv[k].level)); row.lastChild.style.fontStyle = "normal"; t.appendChild(row); });
    t.addEventListener("click", function (e) { e.stopPropagation(); show(lv, t); });
    host.appendChild(card); host.appendChild(t);
    return host;
  }

  /** Once a page: fetch any of the icons not saved yet, so a page with a service worker can open the panel offline. */
  var warmed = false;
  function warm(levels) {
    var lv = clean(levels);
    if (warmed || !lv || !window.caches || !window.fetch || navigator.onLine === false) return;
    warmed = true;
    var urls = [];
    SKILLS.forEach(function (k) { lv[k].items.forEach(function (x) { var u = src(k, x.icon); if (u && urls.indexOf(u) === -1) urls.push(u); }); });
    setTimeout(function () {  // after the page's own loading
      urls.forEach(function (u) {
        var abs = new URL(u, location.href).href;
        caches.match(abs).then(function (hit) { if (!hit) return fetch(abs, { credentials: "same-origin" }); }).catch(function () {});
      });
    }, 3000);
  }

  window.HMFEgg = { wrap: wrap, warm: warm, close: close, _clean: clean };
})();
