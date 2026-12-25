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
// FLAG (until Coach Tom confirms on the 28 Dec call): ALL = false shows it on Luke's own link only (private.js
// HMFPrivate.mine, the same SHA-256 check as the Luke-only tracks; no request, works offline). Set ALL = true for every
// free member. Luke's account has Tom's plan, so on his link ?preview=free shows it as a free member would see it
// (both cards at once, the Plan one without waiting for a workout). ?preview=free does nothing on anyone else's link.
//
// Not built (needs Code.gs, owned by another helper): SHARE_TICK, "Share my app data with Coach Tom for this call".
// It only adds "shared app data: yes/no" to the note until the script can actually share the person's app data, so it
// stays false. Calendly fills a1 into the event's first custom question; check on Monday which question that is.
//   HMFFitCall.check(link, redraw)   once, at start: is this Luke's link? redraw() when the answer changes anything.
//   HMFFitCall.cards(h, ctx)         {profile, after}: nodes or null. ctx = {free, first, rank, msgs, render}.
//   HMFFitCall.url(ctx, where)       the Calendly link with the prefill (for tests).
(function () {
  "use strict";
  var ALL = false;          // ← the one switch: false = Luke only, true = every free member
  var SHARE_TICK = false;   // needs a Code.gs action first (see above)
  // Per coach (coach.js id), so a second coach is one more line. The link stays exactly as Tom's Instagram bot sends it.
  var CALLS = { tom: "https://calendly.com/thomas-ashmanathletics/30min" };
  var KEY = "hmf-fitcall";  // this device: {last, shown, until, no, pno, tap} (times in ms)
  var WEEK = 7 * 864e5, MONTH = 30 * 864e5, STAY = 3 * 36e5, FRESH = 2 * 36e5;
  var F = window.HMFFitCall = { check: check, cards: cards, url: url, luke: false };
  var CO = window.HMF_COACH || { id: "tom", name: "Tom", title: "Coach Tom", his: "his" };
  var previewFree = /[?&]preview=free(&|$)/.test(location.search);
  var hiddenNow = { profile: false, after: false };  // "Not now" under ?preview=free: for this visit only

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function open() { return !!CALLS[CO.id] && (ALL || F.luke); }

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
      SHARE_TICK ? ["shared app data: " + (ctx.share ? "yes" : "no")] : []).join(" · ");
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
    if (SHARE_TICK) {
      box = h("input", { type: "checkbox", id: "fc-share-" + where, onchange: function () { ctx.share = box.checked; a.href = url(ctx, where); } });
      tick = h("label", { for: "fc-share-" + where, style: "display:flex;gap:10px;align-items:flex-start;margin:0 0 12px;font:400 15px/1.45 var(--body);cursor:pointer" },
        [box, "Share my app data with " + c + " for this call"]);
    }
    var a = h("a", { class: "cta alt", href: url(ctx, where), target: "_blank", rel: "noopener", text: "See if it's a fit · free call",
      onclick: function () { var st = load(); st.tap = Date.now(); st.until = 0; save(st); hiddenNow.after = true; setTimeout(function () { if (ctx.render) ctx.render(); }, 400); } });
    return h("div", { class: "win", "data-fitcall": where }, [
      h("h2", { text: "1:1 COACHING WITH " + c.toUpperCase() }),
      h("p", { style: "margin:0 0 14px;font:400 15px/1.55 var(--body)", text: "45 minutes with " + c + " to talk about your goals and whether " + CO.his + " 1:1 coaching is right for you." }),
      tick, a,
      h("p", { class: "note", style: "margin:10px 0 0;text-align:center", text: "Opens " + (CO.poss ? CO.poss(c) : c + "'s") + " calendar on Calendly." }),
      h("button", { type: "button", style: "display:block;margin:2px auto 0;min-height:44px;background:none;border:0;padding:0 8px;color:var(--muted);text-decoration:underline;font:14px var(--body);cursor:pointer",
        text: "Not now", onclick: gone })]);
  }

  function cards(h, ctx) {
    if (!open()) return {};
    var demo = previewFree && F.luke;
    if (!ctx.free && !demo) return {};
    var st = load(), now = Date.now(), out = {};
    var due = afterDue(ctx, st);
    save(st);
    if (demo ? !hiddenNow.profile : !(st.pno && now - st.pno < MONTH))
      out.profile = card(h, ctx, "profile", function () { if (demo) hiddenNow.profile = true; else { var x = load(); x.pno = Date.now(); save(x); } if (ctx.render) ctx.render(); });
    if (demo ? !hiddenNow.after : due && !hiddenNow.after)
      out.after = card(h, ctx, "after-workout", function () { hiddenNow.after = true; if (!demo) { var x = load(); x.no = Date.now(); x.until = 0; save(x); } if (ctx.render) ctx.render(); });
    return out;
  }
})();
