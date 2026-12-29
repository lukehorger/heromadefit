// "Share your hero" (Luke, 24 Dec 2026; Tom approved share cards on the 7 Dec call). A picture of the client's hero
// art and rank, drawn on the phone (canvas), to post or keep. Ported from the approved prototype
// (business/share-card-proto). Two kinds (hero + rank, or hero + rank + stats), two sizes (post 1080×1350, story
// 1080×1920 with Instagram's top and bottom bars kept clear), first name off by default.
// Never on a card: health or injury answers, age, weight, last name, coaching answers, messages. The page passes only
// {first, rank, power, next, stats:[{name, rank, value}], avatar}; nothing else reaches this file.
// The hero art comes in as base64 JPEG and the badges are on this site, so the canvas is never tainted.
//   HMFShare.box(h, data) → the SHARE YOUR HERO window (a .win), or null with no art or no rank.
// Sharing: the phone's share sheet where it takes files (Web Share), else a PNG download; in the phone app
// (Capacitor: Android's WebView has neither) and whenever those fail, the picture opens large to press and hold.
(function () {
  "use strict";
  var COLOUR = { E: "#e08f5e", D: "#b2e3ff", C: "#5fedbb", B: "#4dbaff", A: "#bf80ff", S: "#ffca57" };
  var ORDER = ["E", "D", "C", "B", "A", "S"];
  var CO = window.HMF_COACH;  // coach.js: who ranked them and where to get yours (Release C part 2)
  var SITE = CO.site;  // the front page isn't Tom's assessment yet (24 Dec 2026)
  var SHARE_TEXT = "What's your hero rank? " + SITE;
  var W = 1080;
  // Kept across the page's redraws (it rebuilds every window each minute).
  var st = { kind: "rank", size: "post", showName: false, cache: {}, imgs: {}, dataKey: "", els: null, busy: 0 };

  function inApp() { var C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); }
  function load(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  function img(key, src) { return st.imgs[key] || (st.imgs[key] = load(src).catch(function (e) { delete st.imgs[key]; throw e; })); }
  function fonts() {
    if (!document.fonts) return Promise.resolve();
    return Promise.all(["900 40px Archivo", "700 40px Inter", "600 40px Inter"].map(function (f) { return document.fonts.load(f).catch(function () {}); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }
  // Text never runs past maxW: the size steps down until it fits (a long first name, "WORLD CLASS").
  // The card's footer words. 28 Dec 2026 (Tom said yes on the call): the rank is the app's and the assessment carries the
  // coach's name, word for word as Tom's post card ("Hero Made Fit rank · Coach Tom's assessment", in capitals there too);
  // a rank raised from logged workouts (the living rank) says so on a line of its own. rankLine is the page's switch
  // (index.html rankLineOn: the script's flag rank_line); without it, the old "Ranked by Coach Tom".
  function footerLines(d) {
    // A rank raised from logged workouts never says "Ranked by Coach Tom" (he didn't): the app's rank, and the line.
    if (d && !d.rankLine && d.raised) return { head: "HERO MADE FIT RANK", sub: "Updated from logged workouts" };
    if (!d || !d.rankLine) return { head: ("Ranked by " + CO.title).toUpperCase(), sub: "" };
    return { head: ("Hero Made Fit rank \u00b7 " + CO.title + "'s assessment").toUpperCase(), sub: d.raised ? "Updated from logged workouts" : "" };
  }
  function fit(ctx, text, weight, size, family, maxW) {
    var px = size;
    do { ctx.font = weight + " " + px + "px " + family; } while (ctx.measureText(text).width > maxW && (px -= 2) > 12);
    return px;
  }
  var ARCHIVO = "Archivo, Inter, sans-serif", INTER = "Inter, sans-serif";

  function rankInfo(d) {
    var top = ORDER.indexOf(d.rank) < 0;  // "National Level": world class
    return { top: top, letter: top ? "S" : d.rank, label: top ? "WORLD CLASS" : "RANK " + d.rank, col: COLOUR[top ? "S" : d.rank] };
  }
  function nextText(d, ri) {
    if (d.next) return d.next;
    var i = ORDER.indexOf(d.rank);
    return ri.top ? "Top rank" : ORDER[i + 1] ? "Next: Rank " + ORDER[i + 1] : "Top rank";
  }
  // The page's hexagon, for when a badge can't load (offline).
  function hexBadge(ctx, x, y, size, letter, col) {
    var cx = x + size / 2, cy = y + size / 2, r = size * 0.46;
    ctx.save(); ctx.beginPath();
    for (var k = 0; k < 6; k++) { var a = Math.PI / 3 * k - Math.PI / 2; ctx[k ? "lineTo" : "moveTo"](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
    ctx.closePath();
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(77,186,255,.45)"); g.addColorStop(1, "#03050b");
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = col; ctx.font = "900 " + Math.round(size * 0.45) + "px " + ARCHIVO; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.fillText(letter, cx, cy + 4); ctx.restore();
  }

  function draw(d, kind, size, showName) {
    var story = size === "story", stats = kind === "stats" && d.stats.length > 0, ri = rankInfo(d);
    var H = story ? 1920 : 1350;
    // Instagram covers the top ~250 px and bottom ~300 px of a story with its own buttons.
    var topPad = story ? 250 : 60, bottomPad = story ? 300 : 64;
    return Promise.all([fonts(), img("hero:" + d.avatar.length + d.avatar.slice(-40), "data:image/jpeg;base64," + d.avatar),
      img("badge" + ri.letter, "img/rank-" + ri.letter + ".png").catch(function () { return null; })]).then(function (got) {
      var hero = got[1], badge = got[2];
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#03050b"; ctx.fillRect(0, 0, W, H);

      // Lay out from the bottom up: footer, stats (optional), rank block; the hero fills the rest.
      var foot = footerLines(d), footerH = foot.sub ? 190 : 150, statsH = stats ? d.stats.length * 84 + 20 : 0, rankH = 280;
      var footerY = H - bottomPad - footerH, statsY = footerY - statsH, rankY = statsY - rankH, heroBottom = rankY + 170;

      // Hero: cover the width, keep the face (top of the art).
      var sc = Math.max(W / hero.width, heroBottom / hero.height), hw = hero.width * sc, hh = hero.height * sc;
      ctx.drawImage(hero, (W - hw) / 2, 0, hw, hh);
      var fade = ctx.createLinearGradient(0, heroBottom - 420, 0, heroBottom);
      fade.addColorStop(0, "rgba(3,5,11,0)"); fade.addColorStop(1, "rgba(3,5,11,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, heroBottom - 420, W, 420);
      ctx.fillStyle = "#03050b"; ctx.fillRect(0, heroBottom, W, H - heroBottom);
      if (story) { var tg = ctx.createLinearGradient(0, 0, 0, 380); tg.addColorStop(0, "rgba(3,5,11,.75)"); tg.addColorStop(1, "rgba(3,5,11,0)"); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 380); }

      // Brand chip, top left.
      ctx.font = "900 30px " + ARCHIVO;
      var brand = "HERO MADE FIT", bw = ctx.measureText(brand).width + 44;
      ctx.fillStyle = "rgba(3,5,11,.72)"; rr(ctx, 56, topPad, bw, 58, 29); ctx.fill();
      ctx.strokeStyle = "rgba(77,186,255,.55)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#b2e3ff"; ctx.textBaseline = "middle"; ctx.fillText(brand, 78, topPad + 30);

      // Rank block: badge left, words right.
      ctx.textBaseline = "alphabetic";
      var bSize = 250, bx = 56, by = rankY + 10, tx = bx + bSize + 36, tw = W - tx - 56;
      if (badge) { ctx.save(); ctx.shadowColor = ri.col; ctx.shadowBlur = 40; ctx.drawImage(badge, bx, by, bSize, bSize); ctx.restore(); }
      else hexBadge(ctx, bx, by, bSize, ri.top ? "W" : ri.letter, ri.col);
      var who = showName && d.first ? d.first.toUpperCase() + "'S HERO RANK" : "MY HERO RANK";
      ctx.fillStyle = "#9fb3d4"; fit(ctx, who, 700, 32, INTER, tw); ctx.fillText(who, tx, by + 62);
      ctx.fillStyle = ri.col; fit(ctx, ri.label, 900, 118, ARCHIVO, tw); ctx.fillText(ri.label, tx, by + 180);
      var line = (d.power != null ? "Power " + d.power + "   ·   " : "") + nextText(d, ri);
      ctx.fillStyle = "#e1edff"; fit(ctx, line, 600, 36, INTER, tw); ctx.fillText(line, tx, by + 240);

      // Stats rows: only the ones in the rank, as on the page.
      if (stats) {
        d.stats.forEach(function (x, k) {
          var y = statsY + 20 + k * 84, col = COLOUR[x.rank] || "#4dbaff", v = Math.max(0, Math.min(100, x.value || 0));
          ctx.fillStyle = "#e1edff"; fit(ctx, x.name, 700, 36, INTER, 240); ctx.textAlign = "left";
          ctx.fillText(x.name, 70, y + 40);
          var x0 = 330, x1 = 900, bh = 24;
          ctx.fillStyle = "rgba(126,148,183,.22)"; rr(ctx, x0, y + 20, x1 - x0, bh, 12); ctx.fill();
          ctx.fillStyle = col; rr(ctx, x0, y + 20, Math.max(bh, (x1 - x0) * v / 100), bh, 12); ctx.fill();
          ctx.fillStyle = col; ctx.font = "900 50px " + ARCHIVO; ctx.textAlign = "right";
          ctx.fillText(String(x.rank), W - 70, y + 50);
          ctx.textAlign = "left";
        });
      }

      // Footer: who ranked them, and where to get yours.
      ctx.strokeStyle = "rgba(255,202,87,.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(70, footerY + 20); ctx.lineTo(W - 70, footerY + 20); ctx.stroke();
      ctx.textAlign = "center";
      // 28 Dec 2026 (Tom said yes on the call): footerLines. Two lines (head, the link), or three when a living rank raised it.
      ctx.fillStyle = "#ffca57"; fit(ctx, foot.head, 900, 42, ARCHIVO, W - 140); ctx.fillText(foot.head, W / 2, footerY + (foot.sub ? 80 : 85));
      if (foot.sub) { ctx.fillStyle = "#c9d6ec"; fit(ctx, foot.sub, 500, 30, INTER, W - 140); ctx.fillText(foot.sub, W / 2, footerY + 124); }
      var cta = "What's yours?  " + SITE;
      ctx.fillStyle = "#e1edff"; fit(ctx, cta, 600, 34, INTER, W - 140); ctx.fillText(cta, W / 2, footerY + (foot.sub ? 172 : 135));
      ctx.textAlign = "left";
      return c;
    });
  }

  function key() { return st.kind + "|" + st.size + "|" + (st.showName ? 1 : 0); }
  function altText(d) {
    var ri = rankInfo(d);
    return "Your share card: your hero art, " + (ri.top ? "world class" : "Rank " + d.rank) + (d.power != null ? ", power " + d.power : "") +
      (st.kind === "stats" && d.stats.length ? ", " + d.stats.map(function (x) { return x.name + " " + x.rank; }).join(", ") : "") +
      (st.showName && d.first ? ", with your first name" : "") + ". " + (st.size === "story" ? "Story size." : "Post size.");
  }
  // Draws the current choice (once per choice) and shows it in the newest copy of the box.
  function refresh(d) {
    var k = key(), els = st.els;
    if (els) { els.prev.classList.toggle("story", st.size === "story"); els.img.alt = altText(d); }
    var hit = st.cache[k];
    if (hit && hit.url) { if (els) { els.img.src = hit.url; els.wrap.removeAttribute("aria-busy"); } return; }
    if (els) els.wrap.setAttribute("aria-busy", "true");
    if (!hit) {
      // Kept as a PNG blob, not a canvas or a data URL: eight full-size canvases are a lot of memory on a phone.
      st.cache[k] = hit = { p: draw(d, st.kind, st.size, st.showName).then(function (c) {
        return toBlob(c).then(function (b) { c.width = c.height = 0; hit.blob = b; hit.url = URL.createObjectURL(b); return hit; }); }) };
      hit.p.catch(function () { delete st.cache[k]; if (st.els) say("Couldn't draw your card. Please try again."); });
    }
    hit.p.then(function () { if (key() === k && st.cache[k] === hit && st.els) { st.els.img.src = hit.url; st.els.wrap.removeAttribute("aria-busy"); } }, function () {});
  }
  function current(d) { refresh(d); var k = key(); return st.cache[k] ? st.cache[k].p : Promise.reject(new Error("no card")); }
  function fileName() { return "hero-rank-" + st.kind + "-" + st.size + ".png"; }
  function toBlob(c) { return new Promise(function (res, rej) { try { c.toBlob(function (b) { b ? res(b) : rej(new Error("no blob")); }, "image/png"); } catch (e) { rej(e); } }); }
  function say(t) {
    var e = st.els && st.els.status; if (!e) return;
    e.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { if (st.els) st.els.status.textContent = ""; }, 4000);
  }

  // The picture, large, to press and hold (the phone app, or when sharing and saving don't work). A data URL, so the
  // phone's "Save image" has the picture itself, not a blob: link.
  function overlay(hit) {
    var r = new FileReader();
    r.onload = function () { showLarge(r.result); }; r.onerror = function () { showLarge(hit.url); };
    r.readAsDataURL(hit.blob);
  }
  function showLarge(url) {
    var prev = document.activeElement;
    var close = document.createElement("button"); close.type = "button"; close.className = "btn"; close.textContent = "Close";
    var pic = document.createElement("img"); pic.src = url; pic.alt = "Your share card. Press and hold it to save it.";
    var tip = document.createElement("p"); tip.className = "share-tip"; tip.textContent = "Press and hold the picture to save it";
    var o = document.createElement("div"); o.className = "share-over"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Your share card");
    o.append(tip, pic, close);
    function done() { document.removeEventListener("keydown", esc); o.remove(); if (prev && prev.focus && document.contains(prev)) prev.focus(); }
    function esc(e) { if (e.key === "Escape") done(); }
    close.addEventListener("click", done);
    document.addEventListener("keydown", esc);
    document.body.appendChild(o); close.focus();
  }
  function download(hit) {
    return new Promise(function (res) {
      var a = document.createElement("a");
      a.href = hit.url; a.download = fileName(); a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      say("Saved. Look in your downloads or photos."); res();
    });
  }
  // App build 6+ (24 Dec 2026): the phone's own share sheet (Save Image, Instagram, Messages…) through the Share and
  // Filesystem plugins: the card is written to the app's cache, then shared as a file. Older builds don't have the
  // plugins, so this answers false and the card opens large to press and hold, as before.
  function nativeShare(hit) {
    var P = window.Capacitor && Capacitor.Plugins, Sh = P && P.Share, Fs = P && P.Filesystem;
    if (!inApp() || !Sh || !Sh.share || !Fs || !Fs.writeFile) return Promise.resolve(false);
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1]); }; r.onerror = rej; r.readAsDataURL(hit.blob); })
      .then(function (b64) { return Fs.writeFile({ path: fileName(), data: b64, directory: "CACHE" }); })
      .then(function (w) { return Sh.share({ title: "My hero rank", text: SHARE_TEXT, files: [w.uri] }); })
      .then(function () { return true; }, function (e) { return /cancel/i.test(String(e && (e.message || e))) ? true : false; });
  }
  function save(d) {
    return current(d).then(function (hit) {
      if (inApp()) return nativeShare(hit).then(function (ok) { if (!ok) overlay(hit); });
      if (!("download" in HTMLAnchorElement.prototype)) return overlay(hit);
      return download(hit).catch(function () { overlay(hit); });
    }).catch(function () { say("Couldn't make your card. Please try again."); });
  }
  function share(d) {
    return current(d).then(function (hit) {
      return nativeShare(hit).then(function (done) { if (done) return true; return hit.blob; }).then(function (b) {
        if (b === true) return;
        var file = typeof File === "function" ? new File([b], fileName(), { type: "image/png" }) : null;
        if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], text: SHARE_TEXT }).catch(function (e) {
            if (e && e.name === "AbortError") return;  // they closed the share sheet
            return inApp() ? overlay(hit) : download(hit).catch(function () { overlay(hit); });
          });
        }
        if (inApp() || !("download" in HTMLAnchorElement.prototype)) return overlay(hit);
        return download(hit);
      }).catch(function () { overlay(hit); });
    }).catch(function () { say("Couldn't make your card. Please try again."); });
  }

  function box(h, d) {
    if (!d || !d.avatar || !d.rank) return null;
    d.stats = (d.stats || []).filter(function (x) { return x && x.name && x.rank; }).slice(0, 3);
    var dk = [d.avatar.length, d.avatar.slice(-40), d.first, d.rank, d.power, d.next, JSON.stringify(d.stats), !!d.rankLine, !!d.raised].join("|");
    if (dk !== st.dataKey) {  // new art or a new rank: draw again
      st.dataKey = dk;
      Object.keys(st.cache).forEach(function (k) { var u = st.cache[k].url; if (u) setTimeout(function () { URL.revokeObjectURL(u); }, 30000); });
      st.cache = {};
    }
    function seg(label, field, opts) {
      return h("div", { class: "seg", role: "group", "aria-label": label }, opts.map(function (o) {
        var on = st[field] === o[0];
        return h("button", { type: "button", class: on ? "on" : null, "aria-pressed": on ? "true" : "false", text: o[1], onclick: function (e) {
          st[field] = o[0];
          Array.prototype.forEach.call(e.currentTarget.parentNode.children, function (b) { var me = b === e.currentTarget; b.classList.toggle("on", me); b.setAttribute("aria-pressed", me ? "true" : "false"); });
          refresh(d);
        } });
      }));
    }
    var name = h("input", { type: "checkbox", checked: st.showName, onchange: function () { st.showName = name.checked; refresh(d); } });
    var pic = h("img", { alt: altText(d) });
    var wrap = h("div", { class: "share-prev" + (st.size === "story" ? " story" : ""), "aria-busy": "true" }, [pic]);
    var status = h("p", { class: "share-status", role: "status" });
    st.els = { img: pic, prev: wrap, wrap: wrap, status: status };
    var el = h("div", { class: "win share" }, [h("h2", { text: "SHARE YOUR HERO" }),
      h("p", { style: "margin:0 0 12px", text: "Post your rank and see who in your crew can beat it." }),
      seg("What to show", "kind", [["rank", "Hero + rank"], ["stats", "Hero + rank + stats"]]),
      seg("Size", "size", [["post", "Post"], ["story", "Story"]]),
      h("label", { class: "toggle", style: "margin:12px 0" }, [h("span", { text: "Show my first name" }), name]),
      wrap,
      h("div", { class: "share-acts" }, [
        h("button", { type: "button", class: "btn-file go", text: "Share", onclick: function () { share(d); } }),
        h("button", { type: "button", class: "btn", text: "Save image", onclick: function () { save(d); } })]),
      status]);
    refresh(d);
    return el;
  }

  // draw() is exposed for checks in the browser (canvas sizes); the page only uses box().
  window.HMFShare = { box: box, draw: draw, footerLines: footerLines };
})();
