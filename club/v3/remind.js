// Training-day reminders (F55; Luke, 27 Dec 2026: live for all clients, each feature with its own on/off switch).
// The Mac sends one gentle notification on the morning of a day with a workout in Coach Tom's plan, if nothing was logged
// yet, never on a rest day, once a day at most (sync/src/fitcoach/remind.py). This file only:
// - adds the phone's time zone ("tz", an IANA name) to the notification sign-up the page already sends (push_sub), so
//   the morning is the client's own morning;
// - adds "remind": "off" to it when the client turns the Profile switch off (default on), and sends it again at once;
//   R1-34 (27 Dec 2026): "remind": "on" otherwise, always explicit, so the script can tell this page's "on" from an old
//   page's sign-up that says nothing (which keeps the phone's earlier choice and time zone);
// - draws that switch on the Profile tab (index.html calls HMFRemind.box);
// - 28 Dec 2026 (Coach Tom on the call: some clients train in the evening; flag remind_time in Code.gs, result.features):
//   a "Remind me" time under the switch. Round 3: ONE hour per client, kept by the script ("Reminder times"), not per
//   phone and not on the sign-up: a pick posts remind_set {hour, or '' for "In the morning"}; result.remind_hour gives it
//   back (take), so every phone shows the same choice; the Mac reads it from events_since. This phone keeps a copy per
//   link ("hmf-remind-hour:<link>") only to draw the picker offline. No time zone on this phone: a short note instead of
//   the picker (the hour is in the phone's own time, so it can't be set without one).
// The setting is kept on this phone (localStorage "hmf-remind") and travels with its sign-up; the Mac skips a client
// when any of their phones says off. No message text, nothing else about the client, goes anywhere.
window.HMFRemind = (function () {
  var KEY = "hmf-remind", ZONE_SENT = "hmf-remind-tz", HOUR_KEY = "hmf-remind-hour:";  // + the link number (round 3)
  var HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];  // the picker's choices
  var APP_ID = "com.heromadelabs.fit";
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function on() { return get(KEY) !== "off"; }
  // The time picker is on for this person (the script's flag remind_time, kept by tomfeat.js).
  function timeOn() { var T = window.HMFTom; return !!(T && T.on && T.on("remind_time")); }
  // Round 3: the client's hour as the script last said (or as just saved here), per link: null = the morning.
  // Round 5: done counts finished saves (index.html notes it when a result request starts, seq(), and passes it to take,
  // so an answer to a request that started before the last save finished is ignored); saving / pending: a save is out
  // and the hour it will keep (a redraw shows it, disabled); queued: a pick made while one is out, sent after it, so the
  // script keeps the last pick. note: the status line, kept across redraws. els: the picker on screen now.
  var S = { link: "", done: 0, saving: false, pending: null, queued: null, note: "", els: null };
  function cell(v) { if (v == null || !/^\d{1,2}$/.test(String(v))) return null; var n = +v; return n >= 0 && n <= 23 ? n : null; }
  function hour() { return timeOn() && S.link ? cell(get(HOUR_KEY + S.link)) : null; }
  function keep(h) { if (S.link) set(HOUR_KEY + S.link, h == null ? "" : String(h)); }
  // Which link this page is (index.html, on opening, so the picker draws offline from the kept copy).
  function load(link) { S.link = String(link || ""); }
  function seq() { return S.done; }
  // What the picker shows: the hour being saved while a save is out, else the kept one.
  function shown() { return S.saving || S.queued != null ? cell(S.pending) : hour(); }
  // One save at a time (round 5): a pick while one is out waits and goes after it.
  function pick(v, post) {
    v = v == null ? "" : String(v);
    S.pending = v; S.note = "Saving…";
    if (S.saving) { S.queued = v; paint(); return; }
    S.saving = true; S.queued = null; paint();
    Promise.resolve().then(function () { return post({ action: "remind_set", hour: v, tz: zone() }); }).then(function (reply) {
      if (!reply || !reply.ok) throw new Error("not saved");
      keep(cell(reply.remind_hour));
      S.note = reply.remind_hour == null ? "Saved: in the morning (8 to 11 a.m.), on all your phones." : "Saved: around " + hourWord(cell(reply.remind_hour)) + ", on all your phones.";
    }).catch(function () {
      S.note = "Couldn't save just now. Check your connection and try again.";
    }).then(function () {
      S.done++; S.saving = false;
      if (S.queued != null) { var q = S.queued; S.queued = null; pick(q, post); return; }
      S.pending = null; paint();
    });
  }
  // The picker on screen follows S (value, disabled, status line), whichever box() drew it.
  function paint() {
    var e = S.els; if (!e) return;
    var v = shown();
    e.pick.value = v == null ? "" : String(v);
    e.pick.disabled = S.saving || !on();
    if (S.note) { e.msg.hidden = false; e.msg.textContent = S.note; }
  }
  // The script's answer to "result": its remind_hour (a number, or null for the morning; left out while the flag is off).
  // Returns true when it changed what the picker shows, so the page redraws.
  function take(reply, link, since) {
    if (link != null) S.link = String(link);
    if (!reply || !reply.ok || !S.link || !("remind_hour" in reply)) return false;
    // Round 5: never while a save is out, nor an answer to a request that started before the last save finished.
    if (S.saving || S.queued != null || (typeof since === "number" && since < S.done)) return false;
    var was = get(HOUR_KEY + S.link), now = cell(reply.remind_hour) == null ? "" : String(cell(reply.remind_hour));
    if (was === now) return false;
    set(HOUR_KEY + S.link, now);
    return true;
  }
  function hourWord(n) { return n === 0 ? "12 a.m." : n < 12 ? n + " a.m." : n === 12 ? "12 p.m." : (n - 12) + " p.m."; }
  function zone() {
    try {
      var z = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      return z.length <= 40 && /^(?:UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+\-]+){1,2})$/.test(z) ? z : "";
    } catch (e) { return ""; }
  }
  // The sign-up JSON with this phone's time zone and remind: "on" or "off". Anything unreadable goes as is.
  function tag(json) {
    try {
      var s = JSON.parse(json);
      if (!s || typeof s !== "object") return json;
      var z = zone();
      if (z) s.tz = z; else delete s.tz;
      s.remind = on() ? "on" : "off";
      delete s.remind_hour;  // round 3: the hour is the client's (remind_set), never on a sign-up
      return JSON.stringify(s);
    } catch (e) { return json; }
  }
  // Once after this update, and whenever the phone's time zone changes (travel): app.js's own check on opening the page
  // (HMFApp.refresh) sends the sign-up again when its last-sent time is old, so it's marked old here. Nothing is asked.
  (function () {
    var z = zone();
    if (z && get(ZONE_SENT) !== z) { set("hmf-push-at", "0"); set("hmf-npush-at", "0"); set(ZONE_SENT, z); }
  })();
  // This phone's current sign-up JSON, or null when it isn't signed up. Same shapes as app.js sends (nativeSub there).
  function current() {
    var C = window.Capacitor, plat = C && C.isNativePlatform && C.isNativePlatform() && C.getPlatform ? C.getPlatform() : "";
    if (plat === "ios" || plat === "android") {
      var t = get("hmf-npush-tok");
      if (get("hmf-npush-on") !== "1" || !t) return Promise.resolve(null);
      return Promise.resolve(JSON.stringify(plat === "ios" ? { type: "apns", token: String(t).toLowerCase(), env: "production", app: APP_ID }
        : { type: "fcm", token: String(t), app: APP_ID }));
    }
    if (get("hmf-push-on") !== "1" || !("serviceWorker" in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); })
      .then(function (s) { return s && s.endpoint ? JSON.stringify(s) : null; }, function () { return null; });
  }
  // The Profile box. save(json) posts a sign-up (index.html's pushSave, which tags it); canNotify: this phone can get
  // notifications at all (the same test as the Coach tab's NOTIFICATIONS box).
  // post (round 3): the page's post, for remind_set.
  function box(h, save, canNotify, post) {
    var coach = (window.HMF_COACH && window.HMF_COACH.title) || "your coach";
    var st = window.HMFApp && HMFApp.state ? HMFApp.state() : "";
    var msg = h("p", { class: "note", role: "status", style: "margin:8px 0 0", hidden: true });
    // Sends this phone's sign-up again with the new choice; done(true) once the script has it.
    function send(savedText, offText) {
      msg.hidden = false; msg.textContent = "Saving…";
      current().then(function (json) {
        if (!json) { msg.textContent = on() ? "On. Turn on notifications on the Coach tab to get them." : "Off."; return; }
        return save(json).then(function (reply) {
          if (!reply || !reply.ok) throw new Error("not saved");
          set("hmf-push-at", String(Date.now())); set("hmf-npush-at", String(Date.now()));
          msg.textContent = on() ? savedText : offText;
        });
      }).catch(function () {
        set("hmf-push-at", "0"); set("hmf-npush-at", "0");  // sent again the next time the app opens
        msg.textContent = "Couldn't save just now. It will try again the next time you open the app.";
      });
    }
    var timed = timeOn() && !!post && !!S.link, tzOk = !!zone(), hr = shown(), sel = null;
    var input = h("input", { type: "checkbox", checked: on(), "aria-describedby": "remind-what", onchange: function () {
      set(KEY, input.checked ? "on" : "off");
      if (sel) sel.disabled = !input.checked || S.saving;
      send("On. Saved.", "Off. Saved: no training-day reminders.");
    } });
    var kids = [h("h2", { text: "REMINDERS" }),
      h("label", { class: "toggle" }, ["Training-day reminders", input])];
    if (timed && !tzOk) kids.push(h("p", { class: "note", style: "margin:10px 0 0", text: "This phone doesn't share its time zone, so a reminder time can't be set here. Reminders follow the time picked on your other phone, or come in the morning." }));
    else if (timed) {
      // 28 Dec 2026 (flag remind_time): the hour they want it, for all their phones. '' is the morning default.
      sel = h("select", { id: "remind-hour", class: "fb-in", style: "max-width:220px", disabled: !on() || S.saving ? true : null, onchange: function () {
        pick(sel.value, post);
      } }, [h("option", { value: "", text: "In the morning (8 to 11 a.m.)", selected: hr == null ? true : null })].concat(HOURS.map(function (n) {
        return h("option", { value: String(n), text: "At " + hourWord(n), selected: hr === n ? true : null });
      })));
      S.els = { pick: sel, msg: msg };
      if (S.note && S.saving) { msg.hidden = false; msg.textContent = S.note; }
      kids.push(h("div", { style: "display:flex;align-items:center;gap:10px;margin:10px 0 0;flex-wrap:wrap" }, [h("label", { for: "remind-hour", text: "Remind me" }), sel]));
    }
    kids.push(h("p", { id: "remind-what", class: "note", style: "margin:8px 0 0", text: timed && tzOk
      ? "One notification on a day with a workout in " + coach + "'s plan, at the time you pick (your phone's time), unless you've already logged it. Never on rest days."
      : "One notification on the morning of a day with a workout in " + coach + "'s plan, unless you've already logged it. Never on rest days." }));
    if (!canNotify) kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "This phone can't show notifications from here yet." }));
    else if (st && st !== "on") kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "Notifications are off on this phone. Turn them on on the Coach tab to get reminders." }));
    kids.push(msg);
    return h("div", { class: "win" }, kids);
  }
  return { tag: tag, on: on, zone: zone, current: current, box: box, hour: hour, hourWord: hourWord, take: take, load: load, seq: seq, pick: pick, shown: shown, state: S };
})();
