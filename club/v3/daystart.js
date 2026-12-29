// Started today (Luke, 29 Dec 2026: "I'd like users to not get their daily reminder if they've at least marked complete
// 1 warmup exercise or 1 set for an exercise that same day"; he was mid-workout when "Today's workout from Coach Tom is
// ready" came at 8:02). On the first tick of the client's own day in Coach Tom's plan (a warm-up or cooldown line, a set
// row or an exercise: plancards.js calls HMFDayStart.tick()), ONE small post goes to the script: day_started {day: the
// phone's own date, YYYY-MM-DD}. The Mac's reminder (remind.py) skips a client who started on their day.
// - At most once a day per link: the day is kept on the phone (hmf-day-started:<link> = {day, sent}).
// - No signal: kept as not sent, and tried again when the phone is back online, the page comes back, or on the next load
//   (only for today; yesterday's is dropped).
// - Any answer from the script counts as done for the day, also an older script's refusal (it doesn't know the action and
//   keeps nothing), so an old script never gets asked again and the reminder goes as before. Not a busy reply ("… try again"):
//   that's kept as not sent and tried again.
// - Never part of a report, Tom's view or the client's own data beyond this one date. Delete my data clears it (index.html).
(function () {
  "use strict";
  var post = null, link = "", busy = false;
  function key() { return "hmf-day-started:" + link; }
  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function get() { try { var x = JSON.parse(localStorage.getItem(key()) || "null"); return x && typeof x === "object" ? x : null; } catch (e) { return null; } }
  function put(x) { try { localStorage.setItem(key(), JSON.stringify(x)); } catch (e) {} }
  function send() {
    var x = get(), today = ymd(new Date());
    if (!post || !link || busy || !x || x.sent || x.day !== today) return;
    busy = true;
    var p;
    try { p = Promise.resolve(post({ action: "day_started", day: x.day })); } catch (e) { p = Promise.reject(e); }
    p.then(function (r) {
      busy = false;
      if (!r || typeof r !== "object") return;  // not an answer: try again later
      // Launch verify L1: a busy script ("Busy. Please try again …", "Something went wrong. Please try again.") hasn't kept it:
      // not done for the day. An older script's refusal ("The answers didn't come through. Please try again.", its form path
      // for an action it doesn't know) still ends it, so an old script isn't asked again all day.
      if (r.ok === false && /try again/i.test(String(r.error || "")) && !/didn.t come through/i.test(String(r.error || ""))) return;
      var y = get(); if (y && y.day === x.day) { y.sent = true; put(y); }
    }, function () { busy = false; });  // no signal: kept, tried again (online, back on screen, next load)
  }
  // The first tick of today: kept, then sent. Later ticks today change nothing.
  function tick() {
    if (!post || !link) return;
    var x = get(), today = ymd(new Date());
    if (x && x.day === today) { if (!x.sent) send(); return; }
    put({ day: today, sent: false });
    send();
  }
  // index.html: the page's post (a promise of the script's JSON) and this link's number. Only for a client with a link.
  function setup(p, no) {
    post = typeof p === "function" ? p : null; link = String(no || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
    send();
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("online", send);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", function () { if (!document.hidden) send(); });
  }
  window.HMFDayStart = { setup: setup, tick: tick, ymd: ymd };
})();
