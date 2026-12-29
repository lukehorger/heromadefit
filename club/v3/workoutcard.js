// "Share this workout" (Luke, 25 Dec 2026): after a workout, a picture of it to post (Instagram story or feed, the Skool
// community): exercises, sets, total weight moved, up to 3 new bests, the hero art and rank, who
// coaches them, heromadefit.com. Another way to draw attention to the app, like the hero rank picture (sharecard.js,
// whose look, fonts and colours this follows). Drawn on the phone (canvas); nothing is sent anywhere by this file.
//
// THE SWITCH: HMF_FLAGS.shareCard, set just below. Tom said yes on the 28 Dec call; on for everyone since 29 Dec 2026.
//   "owner" → only Luke's own link (HMFPrivate.mine, private.js: the existing Luke-only check, done on the phone)
//   true    → everyone (Tom's 1:1 clients and free members alike)
//   false   → no one
// A page can set window.HMF_FLAGS = { shareCard: … } before this file loads to override it (tests do).
//
// Never on a card: pain notes, body weight, notes, check-in answers, messages, last name. It reads only, from the workout
// log plancards.js keeps: the exercise names, which were done, the set rows (weight × reps, done), the PRs plancards.js
// already worked out (fb.ex[i].pr, the Progress tab's rule), fb.t0 / fb.t1 (first and last ticked set) and fb.sent_at;
// from the page: the hero art and the rank letter.
//
//   HMFWorkoutCard.start(link, info)  index.html, once: info() → {on, avatar, rank}; on is false for previews, friend
//                                    links, test phones and the tour's example.
//   HMFWorkoutCard.slot(h, key, get)  plancards.js, under each workout's report button: get() → {fb, names, done, unit,
//                                    track, day}. Returns an element that stays empty until the switch allows it and
//                                    the workout is finished: 1:1 report sent (or waiting in the outbox); a free
//                                    member's track workout saved, or every exercise ticked. el._upd() re-checks.
//   HMFWorkoutCard.draw(sum, opts)    → Promise<canvas>, for checks in the browser.  HMFWorkoutCard.summary(get()).
(function () {
  "use strict";
  var FLAGS = window.HMF_FLAGS = window.HMF_FLAGS || {};
  if (!("shareCard" in FLAGS)) FLAGS.shareCard = true;  // Luke, 29 Dec 2026: on for everyone ("owner" = Luke only, false = off)

  var CO = window.HMF_COACH || { title: "Coach Tom", fullName: "Tom Ashman", poss: function (n) { return n + "'s"; } };
  var SITE = "heromadefit.com";
  var SHARE_TEXT = "Workout done \uD83D\uDCAA " + SITE;
  var COLOUR = { E: "#e08f5e", D: "#b2e3ff", C: "#5fedbb", B: "#4dbaff", A: "#bf80ff", S: "#ffca57" };
  var ORDER = ["E", "D", "C", "B", "A", "S"];
  var W = 1080, ARCHIVO = "Archivo, Inter, sans-serif", INTER = "Inter, sans-serif";
  var BG = "#03050b", GOLD = "#ffca57", ICE = "#b2e3ff", TEXT = "#e1edff", MUTED = "#9fb3d4", FRAME = "#4dbaff";

  // Kept across the page's redraws: the choices, which panels are open, the drawn pictures.
  var st = { size: "story", exercises: true, weights: true, bests: true, hero: true, open: {}, cache: {}, imgs: {} };
  var gate = { info: null, mine: null };
  var slots = [];

  // --- The switch ---------------------------------------------------------------------------------------------------
  function info() { try { return (gate.info && gate.info()) || {}; } catch (e) { return {}; } }
  function allowed() {
    var f = FLAGS.shareCard;
    if (!info().on) return false;
    return f === true || (f === "owner" && gate.mine === true);
  }
  function start(link, fn) {
    gate.info = fn;
    if (FLAGS.shareCard === "owner") {
      if (window.HMFPrivate && HMFPrivate.mine) HMFPrivate.mine(link, function (ok) { gate.mine = !!ok; updAll(); });
      else gate.mine = false;
    }
    updAll();
  }
  function updAll() {
    slots = slots.filter(function (el) { if (el.isConnected) el._seen = true; return el.isConnected || !el._seen; }).slice(-60);
    slots.forEach(function (el) { try { el._upd(); } catch (e) {} });
  }

  // --- What the workout was -----------------------------------------------------------------------------------------
  // R8-8 (27 Dec 2026): the client page's own rest-line test (plancards.js restLine, through HMFPlanRest.line): "Take a 16kg
  // kettlebell and do 20 swings" is an exercise. (The older rule only where plancards.js isn't loaded.)
  function isRestLine(n) {
    var hr = window.HMFPlanRest, t = String(n || "").replace(/^[A-H]\d+\s+/, "");
    if (hr && hr.line) return !!hr.line(t);
    return /^\s*(?:rest|take)\b/i.test(t) && !/\b(?:press|row|curl|squat|pull|push)\b/i.test(t);
  }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).trim()); return isFinite(n) ? n : 0; }
  function canonName(n) {
    n = String(n || "").split(/[,.]\s/)[0];  // the name before any "work up to…" (plancards.js names are cut the same way)
    try { if (window.HMFCanon) return HMFCanon(n).name; } catch (e) {}
    return n.replace(/^[A-H]\d+\s+/, "");
  }
  // {exercises, sets, volume, bwReps, reps, minutes, bests:[{name, text, weighted}], unit, title, day, track, date, finished}
  function summary(w) {
    var fb = (w && w.fb) || {}, ex = fb.ex || {}, names = (w && w.names) || [], done = (w && w.done) || [];
    var out = { exercises: 0, sets: 0, volume: 0, bwReps: 0, reps: 0, minutes: 0, bests: [], list: [], unit: w && w.unit === "kg" ? "kg" : "lb",
      track: (w && w.track) || "", day: (w && w.day) || "", all: true, any: false };
    names.forEach(function (n, i) {
      if (!n) return;  // Coach Tom's notes and headings (plancards.js, 27 Dec 2026): not exercises
      if (isRestLine(n) && !(ex[i] && (ex[i].sets || []).length)) return;
      var e = ex[i] || {}, rows = e.sets || [];
      var did = !!done[i] || rows.some(function (r) { return r && (r.done || String(r.r || "").trim()); });
      if (!done[i]) out.all = false;
      if (!did) return;
      out.any = true; out.exercises++;
      var timed = e.kind === "sec" || e.kind === "each", last = "";
      // R10-36 (28 Dec 2026): minutes, a distance or calories (plancards.js ex.kind min / m / km / mi / yd / cal, R9-20) and an
      // AMRAP's rounds (ex.rounds, R6-12) aren't reps: a 45-minute run counted 45 reps, and a carry's metres times its weight
      // went into "total weight moved". They count as sets only, and the exercise list shows their unit.
      var other = /^(?:min|m|km|mi|yd|cal)$/.test(e.kind || "") ? e.kind : e.rounds ? "rounds" : "";
      // "Show exercises" (Luke, 26 Dec 2026): each exercise done, with its sets (cooldown stretches left out).
      var one = /\bno rest\b/i.test(n) ? null : { name: canonName(n), kind: timed ? e.kind : other, sets: 0, top: null, same: true, sameR: true, first: null };
      if (one) out.list.push(one);
      rows.forEach(function (r) {
        if (!r) return;
        var wt = String(r.w || "").trim() || last; last = wt;
        var reps = num(r.r);
        if (!(r.done || reps > 0)) return;
        out.sets++;
        if (one) {
          var cur = { w: timed ? 0 : num(wt), r: reps };
          one.sets++;
          if (!one.first) one.first = cur; else { if (cur.w !== one.first.w || cur.r !== one.first.r) one.same = false; if (cur.r !== one.first.r) one.sameR = false; }
          if (!one.top || cur.w > one.top.w || (cur.w === one.top.w && cur.r > one.top.r)) one.top = cur;
        }
        if (timed || other || !(reps > 0)) return;
        out.reps += reps;
        if (num(wt) > 0) out.volume += num(wt) * reps; else out.bwReps += reps;  // bodyweight moves: reps, not volume
      });
      if (e.pr && e.pr.kind === "pr" && e.pr.text && out.bests.length < 3)
        out.bests.push({ name: canonName(n), text: String(e.pr.text).slice(0, 40), weighted: /\b(?:lb|kg)\b/.test(e.pr.text) });
    });
    out.volume = Math.round(out.volume); out.reps = Math.round(out.reps); out.bwReps = Math.round(out.bwReps);
    var t0 = +fb.t0 || 0, t1 = +fb.t1 || 0, mins = t0 && t1 ? Math.round((t1 - t0) / 60000) : 0;
    if (mins >= 5 && mins <= 240) out.minutes = mins;
    // The day it was done (Luke, 26 Dec 2026): the last ticked set, else when the report went, never the day it was planned for.
    var when = t1 ? new Date(t1) : fb.sent_at ? new Date(fb.sent_at) : new Date();
    if (isNaN(when)) when = new Date();
    out.date = when.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    out.doneDay = when.toLocaleDateString("en-US", { weekday: "long" });
    out.sent = !!(fb.sent_at || fb.queued);
    out.finished = out.any && (out.sent || (!!out.track && out.all));
    return out;
  }
  // The workout's name: a track workout's own name, else the day's focus from Tom's plan ("Upper body at home"), else the day.
  function titleOf(sum, el) {
    if (sum.track) return sum.track;
    var day = el && el.closest && el.closest("details.tp-day"), f = day && day.querySelector("summary .tp-focus");
    var focus = f && f.textContent.trim();
    if (focus) return focus;
    return (sum.doneDay || sum.day) ? (sum.doneDay || sum.day) + "'s workout" : "Today's workout";  // the day it was done
  }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function volText(sum) { return fmt(sum.volume) + " " + sum.unit; }
  function minText(m) { return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; }
  // One exercise's sets for the card: "4 × 5 @ 185 lb" when every set matched, else "4 sets · best 185 lb × 5".
  function exText(x, weights, unit) {
    var t = x.top;
    if (!x.sets || !t || !(t.r > 0)) return "\u2713";
    var what = x.kind === "each" ? " sec each side" : x.kind === "sec" ? " sec" : x.kind ? " " + x.kind : "";  // R10-36: " min", " m", " rounds"
    var wt = weights && t.w > 0 ? fmt(t.w) + " " + unit : "";
    var fr = /^(?:km|mi)$/.test(x.kind || "") ? function (v) { return String(Math.round(v * 100) / 100); } : fmt;  // R10-36: "2.5 km", not "3 km"
    if (x.sets === 1) return wt ? wt + " \u00D7 " + fr(t.r) + what : fr(t.r) + (what || " reps");
    if (wt ? x.same : x.sameR) return x.sets + " \u00D7 " + fr(t.r) + what + (wt ? " @ " + wt : "");
    return x.sets + " sets \u00B7 best " + (wt ? wt + " \u00D7 " + fr(t.r) + what : fr(t.r) + (what || " reps"));
  }
  function bestText(b, weights) { return weights || !b.weighted ? b.name + " " + b.text : b.name; }

  // --- Drawing (as sharecard.js: Archivo / Inter, void navy, gold, the rank colours) -----------------------------------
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
  function fit(ctx, text, weight, size, family, maxW) {
    var px = size;
    do { ctx.font = weight + " " + px + "px " + family; } while (ctx.measureText(text).width > maxW && (px -= 2) > 12);
    return px;
  }
  // A title over at most two lines, each fitting maxW; the size steps down until it does.
  function lines2(ctx, text, weight, size, family, maxW, min) {
    var words = String(text).split(/\s+/), px = size;
    for (; px >= min; px -= 2) {
      ctx.font = weight + " " + px + "px " + family;
      if (ctx.measureText(text).width <= maxW) return { px: px, lines: [text] };
      for (var k = words.length - 1; k > 0; k--) {
        var a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
        if (ctx.measureText(a).width <= maxW && ctx.measureText(b).width <= maxW) return { px: px, lines: [a, b] };
      }
    }
    return { px: fit(ctx, text, weight, min, family, maxW), lines: [text] };
  }
  function rankInfo(rank) {
    if (!rank) return null;
    var top = ORDER.indexOf(rank) < 0;  // "National Level": world class
    return { letter: top ? "S" : rank, label: top ? "WORLD CLASS" : "RANK " + rank, col: COLOUR[top ? "S" : rank] };
  }

  // sum: summary() plus title; o: {size, exercises, weights, bests, hero, avatar, rank, coached}
  function draw(sum, o) {
    var story = o.size !== "square", H = story ? 1920 : 1080, k = story ? 1 : 0.8;
    var topPad = story ? 250 : 52, bottomPad = story ? 300 : 52, side = story ? 70 : 60;  // Instagram's own bars on a story
    var ri = o.hero ? rankInfo(o.rank) : null, wantHero = !!(o.hero && o.avatar);
    return Promise.all([fonts(),
      wantHero ? img("hero:" + o.avatar.length + o.avatar.slice(-40), "data:image/jpeg;base64," + o.avatar).catch(function () { return null; }) : null,
      ri ? img("badge" + ri.letter, "img/rank-" + ri.letter + ".png").catch(function () { return null; }) : null]).then(function (got) {
      var hero = got[1], badge = got[2];
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var ctx = c.getContext("2d");
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

      // What goes on it, so the blocks can be measured from the bottom up.
      var big = null;  // the headline number
      if (o.weights && sum.volume > 0) big = { label: "TOTAL WEIGHT MOVED", value: volText(sum), sub: sum.bwReps ? "+ " + fmt(sum.bwReps) + " bodyweight reps" : "" };
      else if (sum.reps > 0) big = { label: o.weights ? "BODYWEIGHT REPS" : "TOTAL REPS", value: fmt(sum.reps) + " reps", sub: "" };
      var bests = o.bests ? sum.bests.slice(0, 3) : [];
      var MAXEX = story ? 8 : 6, exs = o.exercises ? (sum.list || []) : [], exMore = 0;
      if (exs.length > MAXEX) { exMore = exs.length - (MAXEX - 1); exs = exs.slice(0, MAXEX - 1); }
      var tiles = [[String(sum.exercises), sum.exercises === 1 ? "EXERCISE" : "EXERCISES"]];
      if (sum.sets) tiles.push([String(sum.sets), sum.sets === 1 ? "SET" : "SETS"]);  // ticked without logging sets: no tile
      // No time tile (Luke, 26 Dec 2026: no card needs it; it was first to last ticked set, and only newer workouts had it).

      // Sizes scale with k; a long workout (a two-line name, 3 bests) shrinks k until it fits under the brand chip.
      var footerH, rowH, bestsH, bigH, tilesH, titleH, tl, exRowH, exH;
      function measure() {
        footerH = 150 * k; rowH = 96 * k; bestsH = bests.length ? 64 * k + bests.length * rowH : 0;
        exRowH = 62 * k; exH = exs.length ? 70 * k + (exs.length + (exMore ? 1 : 0)) * exRowH + 14 * k : 0;
        bigH = big ? (big.sub ? 245 : 210) * k : 0; tilesH = 190 * k; titleH = 264 * k;
        tl = lines2(ctx, sum.title, 900, Math.round(92 * k), ARCHIVO, W - side * 2, Math.round(56 * k));
        if (tl.lines.length > 1) titleH += tl.px * 1.05;
        return titleH + tilesH + bigH + exH + bestsH + footerH;
      }
      var room = H - bottomPad - (topPad + 58 * k + 30 * k);
      for (var pass = 0; pass < 3; pass++) { var need = measure(); if (need <= room) break; k = k * room / need; }
      var blockH = titleH + tilesH + bigH + exH + bestsH + footerH;
      var footerY = H - bottomPad - footerH;
      var spare = footerY + footerH - blockH - (topPad + 110 * k);  // room above the blocks, under the brand chip
      if (!hero && spare > 0) footerY -= spare / 2;  // no hero art: centre the blocks instead
      var bestsY = footerY - bestsH, exY = bestsY - exH, bigY = exY - bigH, tilesY = bigY - tilesH, titleY = tilesY - titleH;

      // Hero art (a story: across the top; a square: the right side), faded into the navy.
      if (hero) {
        if (story) {
          var hb = Math.max(titleY + 180, 700), sc = Math.max(W / hero.width, hb / hero.height), hw = hero.width * sc, hh = hero.height * sc;
          ctx.drawImage(hero, (W - hw) / 2, 0, hw, hh);
          var fade = ctx.createLinearGradient(0, hb - 520, 0, hb);
          fade.addColorStop(0, "rgba(3,5,11,0)"); fade.addColorStop(0.5, "rgba(3,5,11,.62)"); fade.addColorStop(0.8, "rgba(3,5,11,.93)"); fade.addColorStop(1, "rgba(3,5,11,1)");
          ctx.fillStyle = fade; ctx.fillRect(0, hb - 520, W, 520);
          ctx.fillStyle = BG; ctx.fillRect(0, hb, W, H - hb);
          var tg = ctx.createLinearGradient(0, 0, 0, 380); tg.addColorStop(0, "rgba(3,5,11,.75)"); tg.addColorStop(1, "rgba(3,5,11,0)");
          ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 380);
        } else {
          var x0 = 420, ww = W - x0, hh2 = 760, sc2 = Math.max(ww / hero.width, hh2 / hero.height), dw = hero.width * sc2, dh = hero.height * sc2;
          ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, ww, hh2); ctx.clip();
          ctx.drawImage(hero, x0 + (ww - dw) / 2, 0, dw, dh); ctx.restore();
          var lf = ctx.createLinearGradient(x0, 0, x0 + 360, 0); lf.addColorStop(0, "rgba(3,5,11,1)"); lf.addColorStop(1, "rgba(3,5,11,0)");
          ctx.fillStyle = lf; ctx.fillRect(x0, 0, 362, hh2);
          var bf = ctx.createLinearGradient(0, hh2 - 380, 0, hh2); bf.addColorStop(0, "rgba(3,5,11,0)"); bf.addColorStop(1, "rgba(3,5,11,1)");
          ctx.fillStyle = bf; ctx.fillRect(x0, hh2 - 380, ww, 382);
          var dim = ctx.createLinearGradient(0, titleY - 40, 0, titleY + 120); dim.addColorStop(0, "rgba(3,5,11,0)"); dim.addColorStop(1, "rgba(3,5,11,.55)");
          ctx.fillStyle = dim; ctx.fillRect(x0, titleY - 40, ww, 160);
        }
      } else {
        var glow = ctx.createRadialGradient(W / 2, H * 0.28, 0, W / 2, H * 0.28, W * 0.9);
        glow.addColorStop(0, "rgba(77,186,255,.16)"); glow.addColorStop(1, "rgba(3,5,11,0)");
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      }

      // Brand chip (top left) and the rank (top right), as on the hero card.
      ctx.textBaseline = "middle"; ctx.textAlign = "left";
      var chipH = 58 * k, chipY = topPad;
      ctx.font = "900 " + Math.round(30 * k) + "px " + ARCHIVO;
      var brand = "HERO MADE FIT", bw = ctx.measureText(brand).width + 44 * k;
      ctx.fillStyle = "rgba(3,5,11,.72)"; rr(ctx, side - 14, chipY, bw, chipH, chipH / 2); ctx.fill();
      ctx.strokeStyle = "rgba(77,186,255,.55)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ICE; ctx.fillText(brand, side - 14 + 22 * k, chipY + chipH / 2 + 1);
      if (ri) {
        ctx.font = "900 " + Math.round(30 * k) + "px " + ARCHIVO;
        var bs = badge ? 74 * k : 0, rw = ctx.measureText(ri.label).width + 44 * k + (bs ? bs - 8 * k : 0), rx = W - side + 14 - rw;
        ctx.fillStyle = "rgba(3,5,11,.72)"; rr(ctx, rx, chipY, rw, chipH, chipH / 2); ctx.fill();
        ctx.strokeStyle = ri.col; ctx.lineWidth = 2; ctx.stroke();
        if (badge) { ctx.save(); ctx.shadowColor = ri.col; ctx.shadowBlur = 18; ctx.drawImage(badge, rx + 4 * k, chipY + chipH / 2 - bs / 2, bs, bs); ctx.restore(); }
        ctx.fillStyle = ri.col; ctx.fillText(ri.label, rx + 22 * k + (bs ? bs - 8 * k : 0), chipY + chipH / 2 + 1);
      }

      // Title: WORKOUT COMPLETE, the workout's name, the date.
      ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
      ctx.fillStyle = GOLD; ctx.font = "900 " + Math.round(34 * k) + "px " + ARCHIVO;
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = Math.round(6 * k) + "px";
      ctx.fillText("WORKOUT COMPLETE", side, titleY + 60 * k);
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px";
      ctx.fillStyle = TEXT; ctx.font = "900 " + tl.px + "px " + ARCHIVO;
      ctx.save(); ctx.shadowColor = "rgba(3,5,11,.9)"; ctx.shadowBlur = 20;
      tl.lines.forEach(function (ln, j) { ctx.fillText(ln, side, titleY + 60 * k + tl.px * 1.12 + j * tl.px * 1.05); });
      ctx.restore();
      var dateLine = sum.date;  // one day only: when it was done (Luke, 26 Dec 2026)
      ctx.fillStyle = MUTED; fit(ctx, dateLine, 600, Math.round(36 * k), INTER, W - side * 2);
      ctx.fillText(dateLine, side, titleY + titleH - 46 * k);

      // Tiles: exercises, sets, minutes.
      var gap = 24 * k, tw = (W - side * 2 - gap * (tiles.length - 1)) / tiles.length, th = tilesH - 40 * k;
      tiles.forEach(function (t, j) {
        var x = side + j * (tw + gap), y = tilesY + 10 * k;
        ctx.fillStyle = "rgba(10,23,46,.85)"; rr(ctx, x, y, tw, th, 18 * k); ctx.fill();
        ctx.strokeStyle = "rgba(77,186,255,.35)"; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = TEXT; fit(ctx, t[0], 900, Math.round(84 * k), ARCHIVO, tw - 30 * k); ctx.fillText(t[0], x + tw / 2, y + th * 0.56);
        ctx.fillStyle = MUTED; fit(ctx, t[1], 700, Math.round(26 * k), INTER, tw - 24 * k); ctx.fillText(t[1], x + tw / 2, y + th - 26 * k);
      });
      ctx.textAlign = "left";

      // The headline number: total weight moved (or reps).
      if (big) {
        ctx.fillStyle = MUTED; ctx.font = "700 " + Math.round(30 * k) + "px " + INTER;
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = Math.round(4 * k) + "px";
        ctx.fillText(big.label, side, bigY + 50 * k);
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px";
        ctx.save(); ctx.fillStyle = GOLD; ctx.shadowColor = "rgba(255,202,87,.45)"; ctx.shadowBlur = 30;
        fit(ctx, big.value, 900, Math.round(132 * k), ARCHIVO, W - side * 2); ctx.fillText(big.value, side - 4, bigY + 175 * k); ctx.restore();
        if (big.sub) { ctx.fillStyle = TEXT; fit(ctx, big.sub, 600, Math.round(34 * k), INTER, W - side * 2); ctx.fillText(big.sub, side, bigY + 228 * k); }
      }

      // Exercises: each one done, its sets on the right (Luke, 26 Dec 2026).
      if (exs.length) {
        ctx.fillStyle = MUTED; ctx.font = "700 " + Math.round(30 * k) + "px " + INTER;
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = Math.round(4 * k) + "px";
        ctx.fillText("EXERCISES", side, exY + 46 * k);
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px";
        var rows2 = exs.map(function (x) { return [x.name, exText(x, o.weights, sum.unit)]; });
        if (exMore) rows2.push(["+ " + exMore + " more", ""]);
        rows2.forEach(function (r, j) {
          var cy = exY + 70 * k + j * exRowH + exRowH / 2, vx = W - side;
          if (j) { ctx.strokeStyle = "rgba(77,186,255,.18)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(side, cy - exRowH / 2); ctx.lineTo(W - side, cy - exRowH / 2); ctx.stroke(); }
          ctx.textBaseline = "middle"; ctx.textAlign = "right"; ctx.fillStyle = ICE;
          var vw = 0; if (r[1]) { fit(ctx, r[1], 700, Math.round(34 * k), INTER, 430 * k); vw = ctx.measureText(r[1]).width; ctx.fillText(r[1], vx, cy + 1); }
          ctx.textAlign = "left"; ctx.fillStyle = r[1] ? TEXT : MUTED; fit(ctx, r[0], 600, Math.round(36 * k), INTER, vx - side - vw - 28 * k); ctx.fillText(r[0], side, cy + 1);
          ctx.textBaseline = "alphabetic";
        });
      }

      // New bests: a gold PR pill, the lift, the set (the app's PR rule: plancards.js, Progress tab).
      if (bests.length) {
        ctx.fillStyle = MUTED; ctx.font = "700 " + Math.round(30 * k) + "px " + INTER;
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = Math.round(4 * k) + "px";
        ctx.fillText(bests.length === 1 ? "NEW BEST" : "NEW BESTS", side, bestsY + 44 * k);
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px";
        bests.forEach(function (b, j) {
          var y = bestsY + 64 * k + j * rowH, ph = 52 * k, pw = 86 * k, cy = y + rowH / 2;
          ctx.fillStyle = "rgba(10,23,46,.85)"; rr(ctx, side, y + 8 * k, W - side * 2, rowH - 16 * k, 16 * k); ctx.fill();
          ctx.strokeStyle = "rgba(255,202,87,.4)"; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = GOLD; rr(ctx, side + 18 * k, cy - ph / 2, pw, ph, ph / 2); ctx.fill();
          ctx.fillStyle = "#1a1203"; ctx.font = "900 " + Math.round(28 * k) + "px " + ARCHIVO; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("PR", side + 18 * k + pw / 2, cy + 1);
          var val = o.weights || !b.weighted ? b.text : "", vx = W - side - 24 * k, nx = side + 18 * k + pw + 22 * k;
          ctx.textAlign = "right"; ctx.fillStyle = GOLD;
          var vw = 0; if (val) { fit(ctx, val, 900, Math.round(40 * k), ARCHIVO, 380 * k); vw = ctx.measureText(val).width; ctx.fillText(val, vx, cy + 2); }
          ctx.textAlign = "left"; ctx.fillStyle = TEXT; fit(ctx, b.name, 700, Math.round(38 * k), INTER, vx - nx - vw - 24 * k); ctx.fillText(b.name, nx, cy + 2);
          ctx.textBaseline = "alphabetic";
        });
      }

      // Footer: who coaches them, and where.
      ctx.strokeStyle = "rgba(255,202,87,.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(side, footerY + 22 * k); ctx.lineTo(W - side, footerY + 22 * k); ctx.stroke();
      ctx.textAlign = "center";
      var who = (o.coached ? "Coached by " + (CO.fullName || CO.title) : "Training with " + CO.poss(CO.title) + " free workouts").toUpperCase();
      ctx.fillStyle = GOLD; fit(ctx, who, 900, Math.round(40 * k), ARCHIVO, W - side * 2); ctx.fillText(who, W / 2, footerY + 88 * k);
      ctx.fillStyle = TEXT; fit(ctx, SITE, 600, Math.round(36 * k), INTER, W - side * 2); ctx.fillText(SITE, W / 2, footerY + 138 * k);
      ctx.textAlign = "left";
      return c;
    });
  }

  // --- Captions --------------------------------------------------------------------------------------------------------
  function statBits(sum) {
    var bits = [sum.exercises + (sum.exercises === 1 ? " exercise" : " exercises")];
    if (sum.sets) bits.push(sum.sets + (sum.sets === 1 ? " set" : " sets"));
    if (st.weights && sum.volume > 0) bits.push(volText(sum) + " moved");
    else if (sum.reps > 0) bits.push(fmt(sum.reps) + " reps");
    // no minutes in the captions either (Luke, 26 Dec 2026)
    return bits;
  }
  function bestBits(sum) { return st.bests ? sum.bests.map(function (b) { return "New best: " + bestText(b, st.weights); }) : []; }
  function caption(sum) {
    return "Workout done \uD83D\uDCAA " + sum.title + ": " + statBits(sum).join(", ") + "." + (bestBits(sum).length ? " " + bestBits(sum).join(". ") + "." : "") + " " + SITE;
  }
  // Skool has no posting API: a short line and the link, to paste into a post in the community.
  function skoolCaption(sum, coached) {
    return "Just finished " + sum.title + " \uD83D\uDCAA " + statBits(sum).join(" \u00B7 ") + (bestBits(sum).length ? "\n" + bestBits(sum).join("\n") : "") +
      "\n" + (coached ? "Coached by " + (CO.fullName || CO.title) : "Training with " + CO.poss(CO.title) + " free workouts") + ", logged in the Hero Made Fit app: " + SITE;
  }

  // --- Sharing (as sharecard.js) -----------------------------------------------------------------------------------------
  function inApp() { var C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); }
  function toBlob(c) { return new Promise(function (res, rej) { try { c.toBlob(function (b) { b ? res(b) : rej(new Error("no blob")); }, "image/png"); } catch (e) { rej(e); } }); }
  function fileName() { return "hero-made-workout-" + st.size + ".png"; }
  function canShareFiles() {
    try { return !!(navigator.canShare && navigator.share && typeof File === "function" && navigator.canShare({ files: [new File(["x"], "x.png", { type: "image/png" })] })); }
    catch (e) { return false; }
  }
  function nativeShare(hit) {
    var P = window.Capacitor && Capacitor.Plugins, Sh = P && P.Share, Fs = P && P.Filesystem;
    if (!inApp() || !Sh || !Sh.share || !Fs || !Fs.writeFile) return Promise.resolve(false);
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1]); }; r.onerror = rej; r.readAsDataURL(hit.blob); })
      .then(function (b64) { return Fs.writeFile({ path: fileName(), data: b64, directory: "CACHE" }); })
      .then(function (w) { return Sh.share({ title: "My workout", text: SHARE_TEXT, files: [w.uri] }); })
      .then(function () { return true; }, function (e) { return /cancel/i.test(String(e && (e.message || e))); });
  }
  function overlay(hit) {
    var r = new FileReader();
    r.onload = function () { showLarge(r.result); }; r.onerror = function () { showLarge(hit.url); };
    r.readAsDataURL(hit.blob);
  }
  function showLarge(url) {
    var prev = document.activeElement;
    var close = document.createElement("button"); close.type = "button"; close.className = "btn"; close.textContent = "Close";
    var pic = document.createElement("img"); pic.src = url; pic.alt = "Your workout card. Press and hold it to save it.";
    var tip = document.createElement("p"); tip.className = "share-tip"; tip.textContent = "Press and hold the picture to save it";
    var o = document.createElement("div"); o.className = "share-over"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Your workout card");
    o.append(tip, pic, close);
    function done() { document.removeEventListener("keydown", esc); o.remove(); if (prev && prev.focus && document.contains(prev)) prev.focus(); }
    function esc(e) { if (e.key === "Escape") done(); }
    close.addEventListener("click", done); document.addEventListener("keydown", esc);
    document.body.appendChild(o); close.focus();
  }
  function download(hit) {
    var a = document.createElement("a");
    a.href = hit.url; a.download = fileName(); a.style.display = "none";
    document.body.appendChild(a); a.click(); a.remove();
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(function () { return oldCopy(text); });
    return Promise.resolve().then(function () { return oldCopy(text); });
  }
  function oldCopy(text) {
    var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} t.remove();
    if (!ok) throw new Error("copy");
  }

  // --- The slot under the report button ----------------------------------------------------------------------------------
  var CSS = [
    ".wsc { margin-top: 12px; }",
    ".wsc-open { width: 100%; padding: 12px; background: transparent; border: 1px solid var(--gold-dim, rgba(255,202,87,.35)); color: var(--gold, #ffca57); font: 700 14px var(--body); letter-spacing: .02em; cursor: pointer; }",
    ".wsc-open[aria-expanded=true] { background: rgba(255,202,87,.08); }",
    ".wsc-panel { margin-top: 10px; padding: 12px; border: 1px solid var(--frame-dim, rgba(77,186,255,.3)); background: rgba(3,5,11,.45); }",
    ".wsc-panel .seg { margin-bottom: 8px; }",
    ".wsc-tg { display: grid; gap: 2px; margin: 6px 0 10px; }",
    ".wsc-tg label { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 2px; font: 500 14px var(--body); color: var(--text, #e1edff); }",
    ".wsc-tg input { width: 22px; height: 22px; accent-color: var(--gold, #ffca57); }",
    ".wsc .share-prev img { max-width: 230px; }",
    ".wsc .share-prev.square img { max-width: 280px; }",
    ".wsc .share-prev.square img:not([src]) { aspect-ratio: 1 / 1; }",
    ".wsc .share-acts .wide { grid-column: 1 / -1; }",
    ".wsc-hint { margin: 8px 0 0; font: 400 12px/1.4 var(--body); color: var(--muted, #8796b3); }"
  ].join("\n");
  var cssOn = false;
  function css() { if (cssOn) return; cssOn = true; var s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); }

  function slot(h, key, get) {
    var el = h("div", { class: "wsc" });
    el._upd = function () {
      var sum = null; try { sum = summary(get()); } catch (e) {}
      var show = allowed() && sum && sum.finished;
      if (!show) { if (el.firstChild) el.replaceChildren(); el._on = false; return; }
      if (el._on) return;  // already drawn: the panel keeps its own state
      el._on = true; css(); build(h, el, key, get);
    };
    slots.push(el);
    el._upd();
    return el;
  }

  function build(h, el, key, get) {
    var els = {};
    function data() {
      var sum = summary(get()); sum.title = titleOf(sum, el);
      var me = info();
      return { sum: sum, o: { size: st.size, exercises: st.exercises, weights: st.weights, bests: st.bests, hero: st.hero, avatar: me.avatar || "", rank: me.rank || "", coached: !sum.track } };
    }
    function ckey(d) {
      var s = d.sum, o = d.o;
      return [key, o.size, o.exercises, JSON.stringify(s.list), o.weights, o.bests, o.hero, s.title, s.exercises, s.sets, s.volume, s.reps, s.minutes, s.unit, s.date,
        JSON.stringify(s.bests), o.rank, o.avatar.length, o.avatar.slice(-24)].join("|");
    }
    function say(t) { if (!els.status) return; els.status.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { if (els.status) els.status.textContent = ""; }, 4000); }
    function current() {
      var d = data(), k = ckey(d), hit = st.cache[k];
      if (!hit) {
        // A PNG blob per choice, not a canvas: full-size canvases are a lot of memory on a phone.
        Object.keys(st.cache).forEach(function (x) { if (x.split("|")[0] === key && x !== k) { var u = st.cache[x].url; if (u) setTimeout(function () { URL.revokeObjectURL(u); }, 30000); delete st.cache[x]; } });
        st.cache[k] = hit = { p: draw(d.sum, d.o).then(function (c) { return toBlob(c).then(function (b) { c.width = c.height = 0; hit.blob = b; hit.url = URL.createObjectURL(b); return hit; }); }) };
        hit.p.catch(function () { delete st.cache[k]; });
      }
      return { k: k, hit: hit, d: d };
    }
    function refresh() {
      if (!els.img) return;
      var cur = current();
      els.prev.className = "share-prev" + (st.size === "story" ? " story" : " square");
      els.prev.setAttribute("aria-busy", "true");
      els.img.alt = "Your workout card: " + cur.d.sum.title + ", " + statBits(cur.d.sum).join(", ") + (st.bests && cur.d.sum.bests.length ? ", " + bestBits(cur.d.sum).join(", ") : "") + ". " + (st.size === "story" ? "Story size." : "Square.");
      cur.hit.p.then(function (hit) { if (current().k === cur.k && els.img) { els.img.src = hit.url; els.prev.removeAttribute("aria-busy"); } },
        function () { say("Couldn't draw your card. Please try again."); });
    }
    function seg(label, opts) {
      return h("div", { class: "seg", role: "group", "aria-label": label }, opts.map(function (op) {
        var on = st.size === op[0];
        return h("button", { type: "button", class: on ? "on" : null, "aria-pressed": on ? "true" : "false", text: op[1], onclick: function (e) {
          st.size = op[0];
          Array.prototype.forEach.call(e.currentTarget.parentNode.children, function (b) { var me = b === e.currentTarget; b.classList.toggle("on", me); b.setAttribute("aria-pressed", me ? "true" : "false"); });
          refresh();
        } });
      }));
    }
    function toggle(label, field) {
      var box = h("input", { type: "checkbox", checked: st[field], onchange: function () { st[field] = box.checked; refresh(); } });
      return h("label", {}, [h("span", { text: label }), box]);
    }
    function share() {
      var cur = current();
      cur.hit.p.then(function (hit) {
        return nativeShare(hit).then(function (done) {
          if (done) return;
          var file = typeof File === "function" ? new File([hit.blob], fileName(), { type: "image/png" }) : null;
          if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] }))
            return navigator.share({ files: [file], text: SHARE_TEXT }).catch(function (e) { if (!e || e.name !== "AbortError") save(); });
          save();
        });
      }).catch(function () { say("Couldn't make your card. Please try again."); });
    }
    function save() {
      current().hit.p.then(function (hit) {
        if (inApp()) return nativeShare(hit).then(function (ok) { if (!ok) overlay(hit); });
        if (!("download" in HTMLAnchorElement.prototype)) return overlay(hit);
        download(hit); say("Saved. Look in your downloads or photos.");
      }).catch(function () { say("Couldn't make your card. Please try again."); });
    }
    function copyIt(text, what) { copy(text).then(function () { say(what + " copied."); }, function () { say("Couldn't copy. Press and hold to copy it instead."); }); }

    var open = !!st.open[key];
    var btn = h("button", { type: "button", class: "wsc-open", "aria-expanded": open ? "true" : "false", text: "Share this workout", onclick: function () {
      open = st.open[key] = !st.open[key]; btn.setAttribute("aria-expanded", open ? "true" : "false"); panel.hidden = !open; if (open) refresh(); } });
    els.img = h("img", { alt: "" });
    els.prev = h("div", { class: "share-prev" + (st.size === "story" ? " story" : " square"), "aria-busy": "true" }, [els.img]);
    els.status = h("p", { class: "share-status", role: "status" });
    var shareable = inApp() || canShareFiles();
    var panel = h("div", { class: "wsc-panel", hidden: !open }, [
      seg("Size", [["story", "Story"], ["square", "Square"]]),
      h("div", { class: "wsc-tg" }, [toggle("Show exercises", "exercises"), toggle("Show weights", "weights"), toggle("Show new bests", "bests"), toggle("Show my hero", "hero")]),
      els.prev,
      h("div", { class: "share-acts" }, [
        shareable ? h("button", { type: "button", class: "btn-file go wide", text: "Share", onclick: share }) : null,
        h("button", { type: "button", class: "btn" + (shareable ? "" : " wide"), text: "Save image", onclick: save }),
        h("button", { type: "button", class: "btn", text: "Copy caption", onclick: function () { copyIt(caption(data().sum), "Caption"); } }),
        h("button", { type: "button", class: "btn" + (shareable ? " wide" : ""), text: "Copy caption for Skool", onclick: function () { var d = data(); copyIt(skoolCaption(d.sum, d.o.coached), "Skool caption"); } })]),
      els.status,
      h("p", { class: "wsc-hint", text: "Only what's on the picture is shared: no notes, pain answers or body weight. For Skool, save the picture, then paste the caption into a new post." })]);
    el.replaceChildren(btn, panel);
    if (open) refresh();
  }

  window.HMFWorkoutCard = { start: start, slot: slot, draw: draw, summary: summary, caption: function (sum) { return caption(sum); }, skoolCaption: skoolCaption, allowed: allowed, update: updAll,
    _exText: exText };  // R10-36: for tools/tests/test-r10-card-cardio.js
})();
