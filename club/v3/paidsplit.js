// The free / 1:1 split (v65, 28 Dec 2026; Coach Tom gave Luke full discretion on a Strava-style split).
//   FREE: assessment, rank, hero, share cards, living rank, Coach Tom's free tracks, logging, rest timer, PR badges and the
//   last 4 weeks of progress. 1:1 ONLY: Coach Tom's plan, replies, seen marks, form checks, messages, weekly calls,
//   check-ins, long-term progress, the daily habit, cooldown packs and nutrition plans.
// The Apps Script decides (Code.gs paid_, flags paid_gates, paid_messages, paid_booking, paid_reports, paid_history,
// paid_plan, paid_tick, paid_group, fitcall_button). This file keeps its answer and draws the locked previews.
//
// Client page (index.html): result.access = {paid, locks: {messages, booking, reports, history, plan}, history_days,
// fitcall_button}. No access (an older script): nothing is locked, the page is exactly as before.
//   HMFPaid.load(link) / take(reply)   this link's saved copy (so it draws offline) / a result reply; take → changed?
//   HMFPaid.wipe(link)                 forgetLink (deleted / closed): that link's copy goes
//   HMFPaid.known() paid() lock(name) button() days()
//   HMFPaid.recent(msgs)               only the last days() of them while history is locked (else msgs as they are)
//   HMFPaid.olderCount(msgs)           workouts older than that (for the progress preview's line)
//   HMFPaid.card(h, kind, ctx)         a locked preview window: kind 'coach' (messages + weekly call), 'trend' (progress
//                                      past 4 weeks); ctx = {CO, button (node or null), older (count)}
//   HMFPaid.planLock(h, ctx)           the inside of the empty plan window for a free member (kind 'plan')
// Coach dashboard (coach.html): coach_list items carry paid, paid_by ('owner' | 'link' | 'tick' | 'plan' | ''),
// paid_tick ('1' | 'end' | ''); the reply carries paid_flags {tick, group}. Nothing from an older script: no tick, no fold.
//   HMFPaid.coachTake(reply)           the flags
//   HMFPaid.split(items)               {paid, free}: free members apart while the fold is on (else every one in paid)
//   HMFPaid.freeFold(h, n, node, open) "Free members (n)", folded unless open (a search is on)
//   HMFPaid.tick(h, it, ctx)           the "1:1 client" tick under a client card; ctx = {name, save(on, end) → Promise, render}
//   HMFPaid.coachNote(h, it)           a line over a free member's messages on his client page (from the gates that are on)
//   HMFPaid.afterSend(it, reply, name) after his Send: the script's paid state; "Ann's 1:1 reopened" under the tick for a minute
//   HMFPaid.afterUndo(it, reply, name) after his Undo: the same; "Ann's 1:1 is ended again" when it undid the reopening plan
//   HMFPaid.sendNote(h, it, name)      over an ended client's Send buttons: "This reopens Ann's 1:1"
// Client text says "Coach Tom" (CO.title). No arrow functions (old Safari, the app's web view).
(function (g) {
  "use strict";
  var KEY = "hmf-paid:", DAY = 864e5, GATES = ["messages", "booking", "reports", "history", "plan"];
  var A = { access: null, link: "" };
  var C = { flags: null, busy: {}, ask: {}, err: {}, note: {} };

  function clean(a) {
    if (!a || typeof a !== "object") return null;
    var locks = {};
    GATES.forEach(function (k) { locks[k] = !!(a.locks && a.locks[k] === true); });
    var d = parseInt(a.history_days, 10);
    return { paid: a.paid === true, locks: locks, history_days: d >= 7 && d <= 366 ? d : 31, fitcall_button: a.fitcall_button === true };
  }
  function load(link) {
    A.link = String(link || "");
    A.access = null;  // review 8 L3: nothing carries over from another link
    if (!A.link) return;
    try { A.access = clean(JSON.parse(localStorage.getItem(KEY + A.link) || "null")); } catch (e) { A.access = null; }
  }
  // A result reply. One without access (an older script) clears it, so nothing stays locked. link (review 8 L3): the page's
  // link now; a different one than loaded switches first, so the answer is saved under that link and never another's.
  function take(reply, link) {
    if (!reply || !reply.ok || !reply.result) return false;
    if (link !== undefined && String(link || "") !== A.link) load(link);
    var was = JSON.stringify(A.access), a = clean(reply.access);
    A.access = a;
    if (A.link) try { if (a) localStorage.setItem(KEY + A.link, JSON.stringify(a)); else localStorage.removeItem(KEY + A.link); } catch (e) {}
    return was !== JSON.stringify(a);
  }
  // Account deleted or link closed (index.html forgetLink): this link's copy goes, and nothing stays locked in memory.
  function wipe(link) {
    link = String(link || A.link || "");
    try { if (link) localStorage.removeItem(KEY + link); } catch (e) {}
    if (!link || link === A.link) A.access = null;
  }
  function known() { return !!A.access; }
  function paid() { return !A.access || A.access.paid === true; }
  function lock(name) { return !!(A.access && A.access.paid !== true && A.access.locks[name] === true); }
  function button() { return !!(A.access && A.access.paid !== true && A.access.fitcall_button === true); }
  function days() { return A.access ? A.access.history_days : 31; }
  // review 2 L6: 31 days by default (Code.gs FREE_HISTORY_DAYS), so the Progress tiles "this month" and "30 days" count
  // every workout they name; said as "the last month".
  function period() { var d = days(); return d >= 28 && d <= 31 ? "the last month" : "the last " + Math.round(d / 7) + " weeks"; }
  function cut() { return Date.now() - days() * DAY; }
  function recent(msgs) {
    if (!lock("history")) return msgs;
    var c = cut();
    return (msgs || []).filter(function (m) { var t = Date.parse(m && m.at); return !m || m.pending || isNaN(t) || t >= c; });
  }
  var WORKOUT = /^(📋 WORKOUT REPORT|✅ TRAINING LOG)/;
  function olderCount(msgs) {
    if (!lock("history")) return 0;
    var c = cut();
    return (msgs || []).filter(function (m) { var t = Date.parse(m && m.at); return m && !m.pending && m.from === "client" && WORKOUT.test(String(m.text || "")) && !isNaN(t) && t < c; }).length;
  }

  (function css() {
    if (typeof document === "undefined" || !document.head) return;
    var st = document.createElement("style");
    st.textContent =
      ".pd-tag{display:inline-block;margin-left:8px;padding:1px 7px;border:1px solid var(--gold-dim,#6b5a2a);border-radius:999px;font:700 10px var(--mono,monospace);letter-spacing:.1em;color:var(--gold,#e8c15a);vertical-align:middle}" +
      ".pd-dim{opacity:.32;filter:saturate(.4);pointer-events:none;user-select:none;-webkit-user-select:none;margin:0 0 12px;display:grid;gap:8px}" +
      ".pd-cap{font:700 11px var(--mono,monospace);letter-spacing:.12em;color:var(--muted,#8796b3);margin:4px 0 6px}" +
      ".pd-say{margin:0 0 4px;font:600 15px/1.5 var(--body,sans-serif)}" +
      ".pd-row{display:flex;justify-content:space-between;gap:10px;font:400 14px var(--body,sans-serif);border-bottom:1px solid rgba(135,150,179,.18);padding:6px 0}" +
      ".pd-tick{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 14px;background:rgba(7,14,30,.7);border:1px solid rgba(135,150,179,.25);border-top:0;font:600 13px var(--body,sans-serif);color:var(--text,#e6ecf7)}" +
      ".pd-tick label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}" +
      ".pd-tick input{width:20px;height:20px;accent-color:#3ddc84}" +
      ".pd-tick small{font:400 12px var(--body,sans-serif);color:var(--muted,#8796b3)}" +
      ".pd-tick .pd-ask{flex-basis:100%;display:grid;gap:8px;margin:4px 0}" +
      ".pd-fold>summary{cursor:pointer;list-style:none;font:700 13px var(--mono,monospace);letter-spacing:.1em;color:var(--ice,#4dbaff);padding:12px 14px;border:1px solid var(--frame-dim,#26324a);margin-top:14px}" +
      ".pd-fold[open]>summary{border-color:var(--ice,#4dbaff)}";
    document.head.appendChild(st);
  })();

  // --- Client page: locked previews ---
  function title(h, t) { return h("h2", {}, [t, h("span", { class: "pd-tag", text: "1:1" })]); }
  function bubble(h, me, text) { return h("div", { class: "bubble" + (me ? " me" : "") }, [text]); }
  function sampleChart(h) {
    var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), pl = document.createElementNS(NS, "polyline");
    svg.setAttribute("viewBox", "0 0 240 70"); svg.setAttribute("width", "100%"); svg.setAttribute("height", "70"); svg.setAttribute("aria-hidden", "true");
    pl.setAttribute("points", "0,60 20,57 40,58 60,50 80,48 100,44 120,45 140,37 160,34 180,30 200,24 220,22 240,14");
    pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--gold, #e8c15a)"); pl.setAttribute("stroke-width", "3");
    svg.appendChild(pl);
    return h("div", {}, [svg]);
  }
  function dim(h, kids) { return h("div", { class: "pd-dim", "aria-hidden": "true" }, kids); }
  function say(h, text) { return h("p", { class: "pd-say", text: text }); }
  function card(h, kind, ctx) {
    var CO = ctx.CO, c = CO.title, kids;
    if (kind === "trend") {
      var n = ctx.older || 0;
      kids = [title(h, "YOUR 12-WEEK STRENGTH TREND"),
        dim(h, [h("div", { class: "pd-cap", text: "SQUAT · 12 WEEKS" }), sampleChart(h), h("div", { class: "pd-row" }, [h("span", { text: "Best set" }), h("span", { text: "+15%" })])]),
        say(h, "Your progress from before " + period() + ": " + c + "'s 1:1 clients see this."),
        h("p", { class: "note", style: "margin:0", text: n ? (n === 1 ? "1 older workout is kept safe and shows" : n + " older workouts are kept safe and show") + " here when you train 1:1." :
          "Every workout you log is kept. Above you see " + period() + "." })];
    } else {  // 'coach': messages and / or the weekly call (ctx.messages, ctx.call: which are locked; neither said: both)
      var m = ctx.messages !== false, k = ctx.call !== false;
      if (!m && !k) m = k = true;
      kids = [title(h, "1:1 WITH " + c.toUpperCase())];
      if (m) kids.push(h("div", { class: "pd-cap", text: "MESSAGES" }),
        dim(h, [bubble(h, false, "How did the squats feel today?"), bubble(h, true, "Heavy but good. Knee felt fine.")]));
      if (k) kids.push(h("div", { class: "pd-cap", text: "WEEKLY CALL" }),
        dim(h, [h("div", { class: "pd-row" }, [h("span", { text: "Thursday, 5:00 PM" }), h("span", { text: "30 min with " + c })])]));
      kids.push(say(h, (m && k ? "Messages and weekly calls" : m ? "Messages" : "Weekly calls") + " with " + c + ": " + CO.his + " 1:1 clients get " + (m && k ? "these." : "this.")),
        h("p", { class: "note", style: "margin:0", text: "Logging, your rank, your hero and " + CO.poss(c) + " free workouts stay free." }));
    }
    if (ctx.button) kids.push(ctx.button);
    return h("div", { class: "win", "data-paid-lock": kind }, kids);
  }
  function planLock(h, ctx) {
    var CO = ctx.CO, c = CO.title;
    var kids = [dim(h, [h("div", { class: "pd-cap", text: "MONDAY · UPPER" }), h("div", { class: "pd-row" }, [h("span", { text: "1. Bench press" }), h("span", { text: "3 × 8 · rest 2:00" })]),
        h("div", { class: "pd-row" }, [h("span", { text: "2. Pull-ups" }), h("span", { text: "3 × 6" })]), h("div", { class: "pd-row" }, [h("span", { text: "Nutrition" }), h("span", { text: "your plan" })])]),
      say(h, c + " writes a weekly plan, with nutrition, for " + CO.his + " 1:1 clients."),
      h("p", { class: "note", style: "margin:0", text: ctx.own ? "Log any workout below; it's kept in your own log." : "Log any workout below and " + c + " sees it." })];  // review 4 L4: ctx.own, the reports gate
    if (ctx.button) kids.push(ctx.button);
    return h("div", { "data-paid-lock": "plan" }, kids);
  }

  // --- Coach dashboard ---
  function coachTake(reply) {
    var f = reply && reply.paid_flags && typeof reply.paid_flags === "object" ? reply.paid_flags : null, g = f && f.gates && typeof f.gates === "object" ? f.gates : null;
    // gates (review L2): which gates are on, so his page says only what free members really can't do. An older script
    // without them: the v65 defaults (messages and calls closed).
    C.flags = f ? { tick: f.tick === true, group: f.group === true, gates: { messages: g ? g.messages === true : true, booking: g ? g.booking === true : true,
      plan: g ? g.plan === true : true, reports: g ? g.reports === true : true } } : null;  // review 5: plan ("FREE MEMBER" only while plans are 1:1); review 7: reports
  }
  // review 5: is the plan gate on (his list says FREE MEMBER instead of PLAN TO WRITE)? An older script: yes.
  function planGate() { return !!C.flags && C.flags.gates.plan !== false; }  // launch review 1: an older script has no plan gate
  // review 7: drop Needs a look's "no workout logged in N days" for this client? Yes for someone not paid while the reports
  // gate is on (their workouts go to their own log, so his list can't see them). Pain and the rest stay.
  function quietOff(it) { return !!(C.flags && C.flags.gates.reports && it && it.paid === false); }
  // review 10 L2: Needs a look's "no workout logged in N days" (x from plancards' signals), or null. None for quietOff; for
  // someone paid since a tick or reopen, the quiet days count from the later of then and their last workout.
  function quiet(x, it) {
    if (quietOff(it)) return null;
    var ps = Date.parse((it && it.paid_since) || ""), at = Date.parse(x && x.at);
    if (isNaN(ps) || isNaN(at) || ps <= at) return x;
    var days = Math.floor((Date.now() - ps) / 864e5);
    return days >= 5 ? { kind: "quiet", at: new Date(ps).toISOString(), text: "no workout logged in " + days + " days" } : null;
  }
  function split(items) {
    if (!C.flags || !C.flags.group || !(items || []).some(function (it) { return it.paid === false; })) return { paid: items || [], free: [] };
    return { paid: items.filter(function (it) { return it.paid !== false; }), free: items.filter(function (it) { return it.paid === false; }) };
  }
  // "They can't message you or book calls" from the gates that are on (review L2); "" when neither is.
  function cant() {
    var m = C.flags && C.flags.gates.messages, b = C.flags && C.flags.gates.booking;
    return m && b ? "message you or book calls" : m ? "message you" : b ? "book calls" : "";
  }
  // Stays open across the dashboard's redraws (its list refreshes every minute) once he opens it, until he folds it again.
  function freeFold(h, n, node, open) {
    var c = cant(), words = "On the free app: assessment, logging and your free workouts." + (c ? " They can't " + c + "." : "") +
      (C.flags && C.flags.tick ? " Tick 1:1 client on anyone who signs up for coaching and they move up." : "");  // review L2: no tick, no "Tick"
    var auto = false, d = h("details", { class: "pd-fold", "data-free-fold": "1", ontoggle: function () { if (auto) { auto = false; return; } C.foldOpen = !!d.open; } }, [h("summary", { text: "FREE MEMBERS (" + n + ")" }),
      h("p", { class: "note", style: "margin:10px 0", text: words }), node]);
    if (open || C.foldOpen) { auto = !C.foldOpen; d.open = true; }  // opened for a search: not his choice, so not kept
    return d;
  }
  var RULE = "1:1 client · on while ticked or while they have your plan";  // the rule as one line (tests, notes)
  var RULE_SHORT = "On while ticked or while they have your plan";
  function hasPlan(it) { return !!(it.training || it.sent); }  // review M3: a training or a nutrition plan from him
  // review M1: after his Send, the script's paid state for this client, and "Ann's 1:1 reopened" when the plan reopened it.
  function afterSend(it, reply, name) {
    if (!reply || !reply.ok) return;
    if (typeof reply.paid === "boolean") { it.paid = reply.paid; it.paid_by = String(reply.paid_by || ""); it.paid_tick = String(reply.paid_tick || ""); it.paid_since = String(reply.paid_since || ""); it.paid_gap_from = String(reply.paid_gap_from || ""); }
    else if (it.paid === false && it.paid_tick !== "end") { it.paid = true; it.paid_by = "plan"; }  // an older script: his plan makes them paid
    if (reply.reopened) C.note[it.token] = { text: name + "'s 1:1 reopened", until: Date.now() + 60000 };
  }
  // review 2 M2: after his Undo, the script's paid state; undoing the plan that reopened 1:1 ends it again.
  function afterUndo(it, reply, name) {
    if (!reply || !reply.ok || typeof reply.paid !== "boolean") return;
    it.paid = reply.paid; it.paid_by = String(reply.paid_by || ""); it.paid_tick = String(reply.paid_tick || ""); it.paid_since = String(reply.paid_since || ""); it.paid_gap_from = String(reply.paid_gap_from || "");
    if (reply.reclosed && Array.isArray(reply.scheduled)) it.scheduled = reply.scheduled;  // review 4 L1: ending again cancelled their waiting plans
    C.note[it.token] = reply.reclosed ? { text: name + "'s 1:1 is ended again", until: Date.now() + 60000 } : C.note[it.token];
  }
  // review 2 L1: over the Send buttons of an ended client. A new plan reopens 1:1; a Fix doesn't.
  function sendNote(h, it, name) {
    if (it.paid_tick !== "end") return null;
    return h("p", { class: "note", "data-paid-reopen": "1", style: "margin:0;color:var(--gold)", text: "This reopens " + name + "'s 1:1: a new plan opens it again. A Fix doesn't." });
  }
  var ENDED = "1:1 ended · tick or send a plan to reopen", ENDED_RO = "1:1 ended · send a plan to reopen";  // review 4 L3: with the tick off
  // review 2 L2: "Their Thu 5 PM call stays booked." for an upcoming call.
  function callLine(it) {
    var b = it.booking, d = b && b.start ? new Date(b.start) : null;
    if (!d || isNaN(d) || d < new Date()) return "";
    return " Their " + d.toLocaleDateString("en-US", { weekday: "short" }) + " " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "") + " call stays booked.";
  }
  function tick(h, it, ctx) {
    if (C.flags && !C.flags.tick && it.paid_tick === "end") return h("div", { class: "pd-tick", "data-paid-tick": "ro" }, [h("small", { text: ENDED_RO })]);  // review 2 L5: read-only; review 4 L3: no tick to offer
    if (!C.flags || !C.flags.tick || typeof it.paid !== "boolean") return null;
    var t = it.token, by = it.paid_by || "", luke = by === "owner" || by === "link";
    var box = h("input", { type: "checkbox", disabled: luke || !!C.busy[t], "aria-label": "1:1 client: " + ctx.name });
    box.checked = it.paid === true;
    function save(on, end) {
      C.busy[t] = true; delete C.err[t]; delete C.ask[t]; delete C.note[t]; ctx.render();
      ctx.save(on, end).then(function (reply) {
        delete C.busy[t];
        if (reply && reply.ok) { it.paid = reply.paid === true; it.paid_by = String(reply.paid_by || ""); it.paid_tick = String(reply.paid_tick || ""); it.paid_since = String(reply.paid_since || ""); it.paid_gap_from = String(reply.paid_gap_from || "");
          if (Array.isArray(reply.scheduled)) it.scheduled = reply.scheduled; }  // review 3: End cancelled their waiting scheduled plans
        else C.err[t] = (reply && reply.error) || "That didn't save. Try again.";
        ctx.render();
      }, function () { delete C.busy[t]; C.err[t] = "Couldn't reach the server. Check your connection and try again."; ctx.render(); });
    }
    // review L3: every untick asks first; review 3: it is always his "End 1:1" (on 0, end 1), for a client with his plan or
    // ticked only, and it cancels their waiting scheduled plans.
    box.onchange = function () {
      if (box.checked) { save(true, false); return; }
      box.checked = true; C.ask[t] = hasPlan(it) ? "plan" : "tick"; ctx.render();
    };
    var why = luke ? (by === "owner" ? "Luke's own account" : "set by Luke") : it.paid_tick === "end" ? "tick or send a plan to reopen" : by === "plan" ? "they have your plan" : "";
    var nt = C.note[t] && C.note[t].until > Date.now() ? C.note[t].text : "";
    var kids = [h("label", {}, [box, "1:1 client"]), h("small", { text: C.busy[t] ? "Saving…" : nt || (it.paid_tick === "end" ? ENDED : RULE_SHORT + (why ? " · " + why : "")) })];
    if (C.ask[t]) {
      var c = cant(), closes = (c === "message you or book calls" ? "Messages, calls" : c === "message you" ? "Messages" : c === "book calls" ? "Calls" : "Check-ins") + " and form checks close";
      var ns = (it.scheduled || []).length, more = (ns ? " Their " + (ns === 1 ? "scheduled plan" : ns + " scheduled plans") + " will be cancelled." : "") + callLine(it);  // review 3, review 2 L2
      kids.push(h("div", { class: "pd-ask" }, [
        h("p", { class: "note", style: "margin:0", text: "End 1:1 for " + ctx.name + "? " + closes + " for them" + (C.ask[t] === "plan" ? "; your plan stays on their page." : ".") + more }),
        h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
          h("button", { type: "button", class: "btn", text: "End 1:1", onclick: function () { save(false, true); } }),  // review 3 M2: always end
          h("button", { type: "button", class: "btn", style: "border-color:var(--frame-dim);color:var(--muted)", text: "Keep as 1:1", onclick: function () { delete C.ask[t]; ctx.render(); } })])]));
    }
    if (C.err[t]) kids.push(h("div", { class: "err", style: "flex-basis:100%", text: C.err[t] }));
    return h("div", { class: "pd-tick", "data-paid-tick": "1", onclick: function (e) { if (e && e.stopPropagation) e.stopPropagation(); } }, kids);
  }
  function coachNote(h, it) {
    var c = cant(), rep = !!(C.flags && C.flags.gates.reports);  // review 9: the reports gate too (their workouts stay in their own log)
    if (!C.flags || it.paid !== false || (!c && !rep)) return null;
    var words = [c ? "they can't " + c + " in the app" : "", rep ? "the workouts they log stay in their own log" : ""].filter(Boolean).join(", and ");
    var open = rep ? " Tick 1:1 client to change that." : " Tick 1:1 client to open " + (c === "message you or book calls" ? "both" : "it") + ".";
    return h("p", { class: "note", style: "margin:0", text: "Free member: " + words + "." + (C.flags.tick ? open : "") });
  }

  g.HMFPaid = { load: load, take: take, wipe: wipe, known: known, paid: paid, lock: lock, button: button, days: days, recent: recent, olderCount: olderCount,
    card: card, planLock: planLock, coachTake: coachTake, split: split, freeFold: freeFold, tick: tick, coachNote: coachNote, planGate: planGate, quietOff: quietOff, quiet: quiet, afterSend: afterSend, afterUndo: afterUndo, sendNote: sendNote, ENDED: ENDED, RULE: RULE };
})(window);
