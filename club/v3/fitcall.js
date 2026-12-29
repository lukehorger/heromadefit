// Free call with the coach (queue 18; Luke approved the wording 25 Dec 2026). People without a plan from Coach Tom (free
// members, not his 1:1 clients) see a calm card: "1:1 coaching with Coach Tom", "45 minutes with Coach Tom to talk about
// your goals and whether his 1:1 coaching is right for you.", button "See if it's a fit · free call". The button opens his
// Calendly intake ("Superhuman Protocol Intake", 45 minutes; the link's slug says 30min, keep it exactly as it is: his
// Instagram bot sends the same link), with the name and a short note filled in, and utm_* so his Calendly shows where the
// booking came from. Clients with his plan keep the in-app "Weekly call" (index.html callBox) and never see this.
//
// Where it shows (index.html, resultScreen):
//   Profile tab   under the rank and hero, until "Not now" (then hidden for 30 days on this device).
//   Plan tab      right after a free member finishes a workout (a Tom-plan report, a training log or a track workout),
//                 at most once a week, gone after "Not now", a tap on the button, or 3 hours. Never twice in a week.
// Never on friend links, Google's test phones, the prototype (?preview=1), the tour's example or a closed account
// (index.html checks those before it asks).
//
// v65 (paid split, 28 Dec 2026): the script decides now. Its flag fitcall_button (Code.gs, default 'all') comes as
// result.access.fitcall_button (paidsplit.js), and index.html passes it as ctx.button: true shows the cards to that free
// member. ctx.free is "not a paid 1:1 client" (access.paid; an older script: no plan from Tom). Paid clients never see it.
// HMFFitCall.button(h, ctx, where) is the same button on its own, under the locked previews (paidsplit.js): no "Not now".
// Until v65: ALL = false showed it on Luke's own link only (private.js
// HMFPrivate.mine, the same SHA-256 check as the Luke-only tracks; no request, works offline). Set ALL = true for every
// free member. Luke's account has Tom's plan, so on his link ?preview=free shows it as a free member would see it
// (both cards at once, the Plan one without waiting for a workout). ?preview=free does nothing on anyone else's link.
//
// Share my app data (26 Dec 2026): "Share my app data with Coach Tom for this call" shows above the button only when the
// script says the fitcall_share flag is on for this link (result.features.fitcall_share, kept by tomfeat.js; index.html
// passes it as ctx.shareOn). Today the flag is 'off', so nobody sees it; 'luke' shows it on Luke's link only, 'all' for
// every free member who sees the card. SHARE = false hides it whatever the script says. With the tick on, tapping
// "See if it's a fit · free call" opens Calendly as always and, alongside, sends fitcall_share (share=1) with the last 10
// workout reports and training logs on this phone (only texts starting "📋 WORKOUT REPORT" or "✅ TRAINING LOG"; never
// health answers, weight or messages) and how many it holds. The script keeps them for up to 30 days (Luke 27 Dec; was 14) for Coach Tom's
// dashboard (fitshare.js). While a share runs, Profile shows "Sharing your app data with Coach Tom until <date> · Stop
// sharing" (share=0). The script's result doesn't carry the share yet, so this device keeps its own copy after a send
// (hmf-fitcall-share:<link number>: {shared_at, until}); if the result ever has fitcall_share, take() follows it.
// The Calendly note says "shared app data: yes/no" whenever the tick is shown. Calendly fills a1 into the event's first
// custom question; check on Monday which question that is.
//   HMFFitCall.check(link, redraw)   once, at start: is this Luke's link? redraw() when the answer changes anything.
//   HMFFitCall.cards(h, ctx)         {profile, after, sharing}: nodes or null. ctx = {free, first, rank, msgs, render,
//                                    link (link number), shareOn (the script's flag for this link), send(fields) → Promise}.
//   HMFFitCall.take(link, share)     the script's fitcall_share ({shared_at, until} or null), if a reply carries it.
//   HMFFitCall.payload(msgs)         {workouts, count}: what a share sends (for tests).
//   HMFFitCall.url(ctx, where)       the Calendly link with the prefill (for tests).
(function () {
  "use strict";
  var ALL = false;          // ← the one switch: false = Luke only, true = every free member
  var SHARE = true;         // false hides "Share my app data" for everyone, whatever the script's flag says
  // Per coach: the coach's introCall in coach.js (D46, 27 Dec 2026; it was a list here by coach id).
  var KEY = "hmf-fitcall";  // this device: {last, shown, until, no, pno, tap} (times in ms)
  var WEEK = 7 * 864e5, MONTH = 30 * 864e5, STAY = 3 * 36e5, FRESH = 2 * 36e5;
  var SKEY = "hmf-fitcall-share:";  // + link number: {shared_at, until} while a share runs (this device's copy)
  var REPORT = /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/;
  var F = window.HMFFitCall = { check: check, cards: cards, button: button, url: url, take: take, payload: payload, luke: false };
  var CO = window.HMF_COACH || { id: "tom", name: "Tom", title: "Coach Tom", his: "his" };
  var CALLS = {}; if (CO.introCall) CALLS[CO.id] = CO.introCall;
  var previewFree = /[?&]preview=free(&|$)/.test(location.search);
  var hiddenNow = { profile: false, after: false };  // "Not now" under ?preview=free: for this visit only
  var ticked = null;     // the tick, for this visit (null: not touched yet → on while a share runs)
  var stop = { busy: false, err: "" };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function open(ctx) { return !!CALLS[CO.id] && (ALL || F.luke || !!(ctx && ctx.button === true)); }  // v65: ctx.button, the script's flag

  // --- Share my app data ---
  function shareOn(ctx) { return SHARE && ctx.shareOn === true && typeof ctx.send === "function" && !!ctx.link; }
  function shareGet(link) {
    var v = null; try { v = JSON.parse(localStorage.getItem(SKEY + link) || "null"); } catch (e) {}
    return v && v.until && Date.parse(v.until) > Date.now() ? v : null;
  }
  function shareSet(link, v) {
    try { if (v && v.until) localStorage.setItem(SKEY + link, JSON.stringify({ shared_at: String(v.shared_at || ""), until: String(v.until) })); else localStorage.removeItem(SKEY + link); } catch (e) {}
  }
  function take(link, v) { if (link && v !== undefined) shareSet(String(link).split(".")[0], v && typeof v === "object" ? v : null); }
  function isTicked(ctx) { return shareOn(ctx) && (ticked == null ? !!shareGet(ctx.link) : ticked); }
  // Only workout reports and training logs, oldest first; the last 10 go, with how many this phone holds.
  function payload(msgs) {
    var all = (msgs || []).filter(function (m) { return m && m.from === "client" && REPORT.test(String(m.text || "")) && !isNaN(Date.parse(m.at)); })
      .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
    return { workouts: all.slice(-10).map(function (m) { return { at: new Date(Date.parse(m.at)).toISOString(), text: String(m.text) }; }), count: all.length };
  }
  function startShare(ctx) {
    var p = payload(ctx.msgs), link = ctx.link, render = ctx.render;
    try {
      ctx.send({ action: "fitcall_share", share: "1", workouts: JSON.stringify(p.workouts), count: String(p.count) }).then(function (reply) {
        if (reply && reply.ok && reply.share && reply.share.until) { shareSet(link, reply.share); if (render) render(); }
      }, function () {});
    } catch (e) {}
  }
  function untilDay(v) { var d = new Date(v.until); return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function sharingLine(h, ctx) {
    var v = ctx.link ? shareGet(ctx.link) : null;
    if (!v || typeof ctx.send !== "function") return null;
    function stopNow() {
      if (stop.busy) return;
      stop.busy = true; stop.err = ""; if (ctx.render) ctx.render();
      ctx.send({ action: "fitcall_share", share: "0" }).then(function (reply) {
        stop.busy = false;
        // off: the flag was switched off, and Coach Tom's dashboard shows no shares then, so it's gone from his view.
        if (reply && (reply.ok || reply.off)) { shareSet(ctx.link, null); ticked = false; }
        else stop.err = "That didn't go through. Please try again.";
        if (ctx.render) ctx.render();
      }, function () { stop.busy = false; stop.err = "Couldn't reach the server. Check your connection and try again."; if (ctx.render) ctx.render(); });
    }
    return h("div", { class: "win", "data-fitcall-sharing": "1", style: "padding-top:12px;padding-bottom:12px" }, [
      h("p", { class: "note", style: "margin:0" }, ["Sharing your app data with " + CO.title + " until " + untilDay(v) + " · ",
        h("button", { type: "button", disabled: stop.busy, style: "background:none;border:0;padding:0 4px;min-height:44px;color:inherit;text-decoration:underline;font:inherit;cursor:pointer",
          text: stop.busy ? "Stopping…" : "Stop sharing", onclick: stopNow })]),
      stop.err ? h("p", { class: "note", role: "alert", style: "margin:6px 0 0;color:#ff8a80", text: stop.err }) : null]);
  }

  function check(link, redraw) {
    if (ALL || !window.HMFPrivate || !HMFPrivate.mine) return;
    HMFPrivate.mine(link, function (yes) { if (yes && !F.luke) { F.luke = true; if (redraw) redraw(); } });
  }

  // Workouts logged: reports and training logs (Tom's plan or not) plus Luke-only track workouts (ctx.msgs).
  function workouts(msgs) {
    return (msgs || []).filter(function (m) {
      var t = String((m && m.text) || "");
      return m && m.from === "client" && (/^(📋 WORKOUT REPORT|✅ TRAINING LOG)/.test(t) || !!(window.HMFPlan && HMFPlan.isCustom && HMFPlan.isCustom(t)));
    });
  }
  function note(ctx) {
    var n = workouts(ctx.msgs).length, rk = ctx.rank === "National Level" ? "world class" : /^[SABCDE]$/.test(ctx.rank || "") ? "rank " + ctx.rank : "";
    return ["From the Hero Made Fit app"].concat(rk ? [rk] : [], [n ? n + (n === 1 ? " workout" : " workouts") + " logged" : "no workouts logged yet"],
      shareOn(ctx) ? ["shared app data: " + (isTicked(ctx) ? "yes" : "no")] : []).join(" · ");
  }
  function url(ctx, where) {
    var q = [], first = String(ctx.first || "").trim();
    if (first) q.push(["name", first]);
    q.push(["a1", note(ctx)], ["utm_source", "heromadefit-app"], ["utm_medium", "app"], ["utm_campaign", "fit-call"], ["utm_content", where]);
    return CALLS[CO.id] + "?" + q.map(function (p) { return p[0] + "=" + encodeURIComponent(p[1]); }).join("&");
  }

  // Did a free member just finish a workout? The newest one is newer than the last seen here and under 2 hours old.
  function afterDue(ctx, st) {
    var now = Date.now(), newest = 0;
    workouts(ctx.msgs).forEach(function (m) { var t = Date.parse(m.at) || 0; if (t > newest) newest = t; });
    if (st.last == null) { st.last = newest; return false; }  // first look on this device: nothing is "just finished"
    if (newest <= st.last) return now < (st.until || 0);
    st.last = newest;
    if (now - newest > FRESH) return now < (st.until || 0);
    var quiet = (!st.shown || now - st.shown > WEEK) && (!st.no || now - st.no > WEEK) && (!st.tap || now - st.tap > MONTH);
    if (quiet) { st.shown = now; st.until = now + STAY; }
    return now < (st.until || 0);
  }

  function card(h, ctx, where, gone) {
    var c = CO.title, tick = null, box = null;
    if (shareOn(ctx)) {
      box = h("input", { type: "checkbox", id: "fc-share-" + where, onchange: function () { ticked = box.checked; a.href = url(ctx, where); } });
      box.checked = isTicked(ctx);
      tick = h("div", { style: "margin:0 0 12px" }, [
        h("label", { for: "fc-share-" + where, style: "display:flex;gap:10px;align-items:flex-start;font:400 15px/1.45 var(--body);cursor:pointer" },
          [box, "Share my app data with " + c + " for this call"]),
        h("p", { class: "note", style: "margin:4px 0 0 30px", text: "Your rank, scores and last 10 workouts, for up to 30 days. Stop anytime on Profile." })]);
    }
    var a = h("a", { class: "cta alt", href: url(ctx, where), target: "_blank", rel: "noopener", text: "See if it's a fit · free call",
      onclick: function () {
        if (isTicked(ctx)) startShare(ctx);  // alongside: Calendly opens in its own tab whatever the answer
        var st = load(); st.tap = Date.now(); st.until = 0; save(st); hiddenNow.after = true; setTimeout(function () { if (ctx.render) ctx.render(); }, 400); } });
    return h("div", { class: "win", "data-fitcall": where }, [
      h("h2", { text: "1:1 COACHING WITH " + c.toUpperCase() }),
      h("p", { style: "margin:0 0 14px;font:400 15px/1.55 var(--body)", text: "45 minutes with " + c + " to talk about your goals and whether " + CO.his + " 1:1 coaching is right for you." }),
      tick, a,
      h("p", { class: "note", style: "margin:10px 0 0;text-align:center", text: "Opens " + (CO.poss ? CO.poss(c) : c + "'s") + " calendar on Calendly." }),
      h("button", { type: "button", style: "display:block;margin:2px auto 0;min-height:44px;background:none;border:0;padding:0 8px;color:var(--muted);text-decoration:underline;font:14px var(--body);cursor:pointer",
        text: "Not now", onclick: gone })]);
  }

  // v65: the button alone, for a locked preview ("Coach Tom's 1:1 clients see this"). Free members only; null otherwise.
  function button(h, ctx, where) {
    if (!open(ctx) || !(ctx.free || (previewFree && F.luke))) return null;
    var a = h("a", { class: "cta alt", href: url(ctx, where), target: "_blank", rel: "noopener", text: "See if it's a fit · free call",
      onclick: function () { var st = load(); st.tap = Date.now(); st.until = 0; save(st); } });
    return h("div", { "data-fitcall": where, style: "margin-top:12px" }, [a,
      h("p", { class: "note", style: "margin:8px 0 0;text-align:center", text: "1:1 coaching with " + CO.title + " · opens " + (CO.poss ? CO.poss(CO.title) : CO.title + "'s") + " calendar on Calendly." })]);
  }

  function cards(h, ctx) {
    var line = sharingLine(h, ctx);  // while a share runs, whatever else shows (it can only start from the card)
    if (!open(ctx)) return line ? { sharing: line } : {};
    var demo = previewFree && F.luke;
    if (!ctx.free && !demo) return line ? { sharing: line } : {};
    var st = load(), now = Date.now(), out = line ? { sharing: line } : {};
    var due = afterDue(ctx, st);
    save(st);
    if (demo ? !hiddenNow.profile : !(st.pno && now - st.pno < MONTH))
      out.profile = card(h, ctx, "profile", function () { if (demo) hiddenNow.profile = true; else { var x = load(); x.pno = Date.now(); save(x); } if (ctx.render) ctx.render(); });
    if (demo ? !hiddenNow.after : due && !hiddenNow.after)
      out.after = card(h, ctx, "after-workout", function () { hiddenNow.after = true; if (!demo) { var x = load(); x.no = Date.now(); x.until = 0; save(x); } if (ctx.render) ctx.render(); });
    return out;
  }
})();
