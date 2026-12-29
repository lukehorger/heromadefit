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
//   a "Remind me" time under the switch. The hour (0-23, this phone's own time; "hmf-remind-hour", '' = the morning
//   default, sent as null) rides on the sign-up as "remind_hour"; the Mac sends the reminder from that hour (remind.py).
//   With the flag off the picker is hidden and no hour is sent, so the morning (8-11) comes back; a flip either way
//   sends the sign-up again at once (sync).
// The setting is kept on this phone (localStorage "hmf-remind") and travels with its sign-up; the Mac skips a client
// when any of their phones says off. No message text, nothing else about the client, goes anywhere.
window.HMFRemind = (function () {
  var KEY = "hmf-remind", ZONE_SENT = "hmf-remind-tz", HOUR_KEY = "hmf-remind-hour";
  var HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];  // the picker's choices
  var APP_ID = "com.heromadelabs.fit";
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function on() { return get(KEY) !== "off"; }
  // The time picker is on for this person (the script's flag remind_time, kept by tomfeat.js).
  function timeOn() { var T = window.HMFTom; return !!(T && T.on && T.on("remind_time")); }
  // The picked hour (0-23), or null for the morning default (or while the picker is off).
  function hour() {
    if (!timeOn()) return null;
    var v = get(HOUR_KEY);
    if (v == null || !/^\d{1,2}$/.test(v)) return null;
    var n = +v; return n >= 0 && n <= 23 ? n : null;
  }
  // Round 2 (28 Dec 2026): has someone picked on this phone? Until then its sign-up says nothing about an hour, so it never
  // overrides a choice made on the client's other phone (the Mac reads the newest sign-up that has one).
  function picked() { return timeOn() && get(HOUR_KEY) != null; }
  // What the picker shows: this phone's pick, else the client's saved choice from the script (result.remind_hour, take).
  var SAVED_KEY = "hmf-remind-saved";
  function shown() {
    if (!timeOn()) return null;
    if (get(HOUR_KEY) != null) return hour();
    var v = get(SAVED_KEY);
    if (v == null || !/^\d{1,2}$/.test(v)) return null;
    var n = +v; return n >= 0 && n <= 23 ? n : null;
  }
  // The script's answer to "result": the client's saved choice (a number, or null for the morning), or none yet.
  function take(reply) {
    if (!reply || !reply.ok) return;
    if ("remind_hour" in reply) set(SAVED_KEY, reply.remind_hour == null ? "" : String(reply.remind_hour));
    else { try { localStorage.removeItem(SAVED_KEY); } catch (e) {} }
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
      // 28 Dec 2026 (flag remind_time): the picked hour, or null for "In the morning" said out loud, so this phone's newer
      // morning choice replaces an hour an older sign-up still has. With the flag off: nothing (the script keeps none).
      if (picked()) s.remind_hour = hour(); else delete s.remind_hour;  // round 2: only once someone picked on this phone
      return JSON.stringify(s);
    } catch (e) { return json; }
  }
  // Once after this update, and whenever the phone's time zone changes (travel): app.js's own check on opening the page
  // (HMFApp.refresh) sends the sign-up again when its last-sent time is old, so it's marked old here. Nothing is asked.
  (function () {
    var z = zone();
    if (z && get(ZONE_SENT) !== z) { set("hmf-push-at", "0"); set("hmf-npush-at", "0"); set(ZONE_SENT, z); }
  })();
  // 28 Dec 2026: when remind_time turns on or off for this person (the script's answer, kept by tomfeat.js), the
  // sign-up goes again now (refresh: index.html's HMFApp.refresh(pushSave)), so the hour the picker shows and the one the
  // script keeps agree. The first look with the flag off changes nothing. Returns true when it asked for a re-send.
  var TIME_SENT = "hmf-remind-timeon";
  function sync(refresh) {
    var now = timeOn() ? "1" : "0", was = get(TIME_SENT);
    if (was === now) return false;
    set(TIME_SENT, now);
    if (was == null && now === "0") return false;
    set("hmf-push-at", "0"); set("hmf-npush-at", "0");
    if (refresh) try { refresh(); } catch (e) {}
    return true;
  }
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
  function box(h, save, canNotify) {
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
    var timed = timeOn(), hr = shown(), pick = null;
    var input = h("input", { type: "checkbox", checked: on(), "aria-describedby": "remind-what", onchange: function () {
      set(KEY, input.checked ? "on" : "off");
      if (pick) pick.disabled = !input.checked;
      send("On. Saved.", "Off. Saved: no training-day reminders.");
    } });
    var kids = [h("h2", { text: "REMINDERS" }),
      h("label", { class: "toggle" }, ["Training-day reminders", input])];
    if (timed) {
      // 28 Dec 2026 (flag remind_time): the hour they want it. '' is the morning default.
      pick = h("select", { id: "remind-hour", class: "fb-in", style: "max-width:220px", disabled: !on() ? true : null, onchange: function () {
        var v = pick.value;
        set(HOUR_KEY, v);
        send(v === "" ? "Saved: in the morning (8 to 11 a.m.)." : "Saved: around " + hourWord(+v) + ".", "Off.");
      } }, [h("option", { value: "", text: "In the morning (8 to 11 a.m.)", selected: hr == null ? true : null })].concat(HOURS.map(function (n) {
        return h("option", { value: String(n), text: "At " + hourWord(n), selected: hr === n ? true : null });
      })));
      kids.push(h("div", { style: "display:flex;align-items:center;gap:10px;margin:10px 0 0;flex-wrap:wrap" }, [h("label", { for: "remind-hour", text: "Remind me" }), pick]));
    }
    kids.push(h("p", { id: "remind-what", class: "note", style: "margin:8px 0 0", text: timed
      ? "One notification on a day with a workout in " + coach + "'s plan, at the time you pick (your phone's time), unless you've already logged it. Never on rest days."
      : "One notification on the morning of a day with a workout in " + coach + "'s plan, unless you've already logged it. Never on rest days." }));
    if (!canNotify) kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "This phone can't show notifications from here yet." }));
    else if (st && st !== "on") kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "Notifications are off on this phone. Turn them on on the Coach tab to get reminders." }));
    kids.push(msg);
    return h("div", { class: "win" }, kids);
  }
  return { tag: tag, on: on, zone: zone, current: current, box: box, hour: hour, hourWord: hourWord, sync: sync, take: take, shown: shown };
})();
