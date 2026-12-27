// Training-day reminders (F55; Luke, 27 Dec 2026: live for all clients, each feature with its own on/off switch).
// The Mac sends one gentle notification on the morning of a day with a workout in Coach Tom's plan, if nothing was logged
// yet, never on a rest day, once a day at most (sync/src/fitcoach/remind.py). This file only:
// - adds the phone's time zone ("tz", an IANA name) to the notification sign-up the page already sends (push_sub), so
//   the morning is the client's own morning;
// - adds "remind": "off" to it when the client turns the Profile switch off (default on), and sends it again at once;
//   R1-34 (27 Dec 2026): "remind": "on" otherwise, always explicit, so the script can tell this page's "on" from an old
//   page's sign-up that says nothing (which keeps the phone's earlier choice and time zone);
// - draws that switch on the Profile tab (index.html calls HMFRemind.box).
// The setting is kept on this phone (localStorage "hmf-remind") and travels with its sign-up; the Mac skips a client
// when any of their phones says off. No message text, nothing else about the client, goes anywhere.
window.HMFRemind = (function () {
  var KEY = "hmf-remind", ZONE_SENT = "hmf-remind-tz";
  var APP_ID = "com.heromadelabs.fit";
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function on() { return get(KEY) !== "off"; }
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
  function box(h, save, canNotify) {
    var coach = (window.HMF_COACH && window.HMF_COACH.title) || "your coach";
    var st = window.HMFApp && HMFApp.state ? HMFApp.state() : "";
    var msg = h("p", { class: "note", role: "status", style: "margin:8px 0 0", hidden: true });
    var input = h("input", { type: "checkbox", checked: on(), "aria-describedby": "remind-what", onchange: function () {
      set(KEY, input.checked ? "on" : "off");
      msg.hidden = false; msg.textContent = "Saving…";
      current().then(function (json) {
        if (!json) { msg.textContent = input.checked ? "On. Turn on notifications on the Coach tab to get them." : "Off."; return; }
        return save(json).then(function (reply) {
          if (!reply || !reply.ok) throw new Error("not saved");
          set("hmf-push-at", String(Date.now())); set("hmf-npush-at", String(Date.now()));
          msg.textContent = input.checked ? "On. Saved." : "Off. Saved: no training-day reminders.";
        });
      }).catch(function () {
        set("hmf-push-at", "0"); set("hmf-npush-at", "0");  // sent again the next time the app opens
        msg.textContent = "Couldn't save just now. It will try again the next time you open the app.";
      });
    } });
    var kids = [h("h2", { text: "REMINDERS" }),
      h("label", { class: "toggle" }, ["Training-day reminders", input]),
      h("p", { id: "remind-what", class: "note", style: "margin:8px 0 0", text: "One notification on the morning of a day with a workout in " + coach + "'s plan, unless you've already logged it. Never on rest days." })];
    if (!canNotify) kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "This phone can't show notifications from here yet." }));
    else if (st && st !== "on") kids.push(h("p", { class: "note", style: "margin:8px 0 0", text: "Notifications are off on this phone. Turn them on on the Coach tab to get reminders." }));
    kids.push(msg);
    return h("div", { class: "win" }, kids);
  }
  return { tag: tag, on: on, zone: zone, current: current, box: box };
})();
