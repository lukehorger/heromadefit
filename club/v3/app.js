// Tommy's v3 web app (18 Nov 2026; Luke: "Yes, web app first"): install to the home screen and phone notifications,
// shared by the client page (index.html) and Tommy's dashboard (coach.html). The Mac sends the notifications
// (sync/src/fitcoach/push.py); this file only signs the phone up. No message text ever goes through a notification.
// 24 Dec 2026: in the Hero Made Fit app it signs up with Apple's or Google's push service instead (see "The app's own
// notifications" below).
window.HMFApp = (function () {
  var PUBLIC_KEY = "BI234uoE9aC4RKMpbygd-bBFmCHNIIAyPaktDADycUh6SHo3NDKCP3hsnL7Xxg9xeQWUJmKa00cflhP6iNKsNYY";  // the Mac's Web Push public key: safe to publish
  var DAY = 86400000, reg = null, installEvent = null, onRefresh = null;
  var ua = navigator.userAgent || "";
  var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function standalone() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }
  function supported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function key() {
    var b = PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/"), s = atob(b + "===".slice((b.length + 3) % 4)), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // --- The app's own notifications (24 Dec 2026; Luke approved native push the same day) ----------------------------
  // In the Hero Made Fit app (Capacitor) the page can't use Web Push. With the push plugin in the app (the first iPhone and
  // Android builds after 24 Dec 2026) it signs up with the phone's own push service instead, Apple's (APNs) or Google's
  // (Firebase), and sends the device token with the same push_sub / coach_push_sub call as the web sign-up:
  // {"type":"apns","token":"<hex>","env":"production","app":"com.heromadelabs.fit"} or {"type":"fcm",...}. The Mac sends
  // to it (push.py). Older app builds have no plugin and keep the box hidden as before; on the web nothing changes.
  var APP_ID = "com.heromadelabs.fit";
  var nPerm = get("hmf-npush-perm") || "", regWait = null, lastSave = null, onTap = null, pendingTap = null, listening = false;
  function pushPlugin() {
    var C = window.Capacitor;
    return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.PushNotifications || null;
  }
  // "ios", "android", or "" (the web, or an app build without the plugin).
  function nativePlat() {
    var C = window.Capacitor, p = pushPlugin() && C.getPlatform ? C.getPlatform() : "";
    return p === "ios" || p === "android" ? p : "";
  }
  function setPerm(p) { if (p && p !== nPerm) { nPerm = p; set("hmf-npush-perm", p); return true; } return false; }
  function nativeSub(tok) {
    return nativePlat() === "ios" ? { type: "apns", token: String(tok).toLowerCase(), env: "production", app: APP_ID }
      : { type: "fcm", token: String(tok), app: APP_ID };
  }
  function nativeSend(save, tok) {
    lastSave = save;
    return save(JSON.stringify(nativeSub(tok))).then(function (reply) {
      if (!reply || !reply.ok) throw new Error((reply && reply.error) || "not saved");
      set("hmf-npush-on", "1"); set("hmf-npush-at", String(Date.now())); set("hmf-npush-tok", String(tok));
    });
  }
  // The plugin's events, once. A tap on a notice is kept until the page says where to go (onTap).
  function listen() {
    var P = pushPlugin(); if (!P || listening) return; listening = true;
    P.addListener("registration", function (t) {
      var tok = t && t.value;
      if (regWait) { var w = regWait; regWait = null; if (tok) w.ok(tok); else w.no(new Error("no token")); return; }
      // A new token on its own (Firebase can change it): send it if this phone is signed up.
      if (tok && lastSave && get("hmf-npush-on") === "1" && tok !== get("hmf-npush-tok")) nativeSend(lastSave, tok).catch(function () {});
    });
    P.addListener("registrationError", function () { if (regWait) { var w = regWait; regWait = null; w.no(new Error("no token")); } });
    // A notice that comes while the app is open isn't shown; the page just checks for what's new.
    P.addListener("pushNotificationReceived", function () { if (onRefresh) onRefresh("push"); });
    P.addListener("pushNotificationActionPerformed", function (a) {
      var d = (a && a.notification && a.notification.data) || {};
      if (onTap) onTap(d); else pendingTap = d;
    });
  }
  // Android needs a channel for the notices (its own settings switch, "Coach Tom"); the Mac sends to it by id.
  function channel() {
    var P = pushPlugin();
    if (nativePlat() !== "android" || !P.createChannel) return Promise.resolve();
    var who = window.HMF_COACH && window.HMF_COACH.title || "Coach Tom";  // D46: the coach's name from coach.js (the same words for Tom)
    return P.createChannel({ id: "coach", name: who, description: "New messages and plans from " + who, importance: 4, visibility: 0 })
      .catch(function () {});
  }
  function nativeToken() {
    listen();
    var P = pushPlugin();
    var wait = new Promise(function (ok, no) {
      var timer, me = regWait = { ok: function (t) { clearTimeout(timer); ok(t); }, no: function (e) { clearTimeout(timer); no(e); } };
      timer = setTimeout(function () { if (regWait === me) { regWait = null; no(new Error("timeout")); } }, 20000);
    });
    return channel().then(function () { return P.register(); }).then(function () { return wait; });
  }
  function nativeEnable(save) {
    var P = pushPlugin();
    return P.checkPermissions().then(function (r) { return r && r.receive === "granted" ? r : P.requestPermissions(); }).then(function (r) {
      var p = (r && r.receive) || "denied"; setPerm(p);
      if (p !== "granted") throw new Error(p === "denied" ? "denied" : "dismissed");
      return nativeToken();
    }).then(function (tok) { return nativeSend(save, tok); });
  }
  // On every open, for a phone that was signed up: register again (Apple asks for that on every launch) and send the
  // token if it changed, or once a day. If notifications were switched off in Settings, the box offers them again.
  function nativeRefresh(save) {
    var was = get("hmf-npush-on"), P = pushPlugin();
    lastSave = save;
    if (was !== "1" && was !== "0") return;  // never turned on here: nothing is asked
    P.checkPermissions().then(function (r) {
      var p = (r && r.receive) || "", changed = setPerm(p);
      if (p !== "granted") { if (was === "1") set("hmf-npush-on", "0"); if ((changed || was === "1") && onRefresh) onRefresh("signup"); return; }
      return nativeToken().then(function (tok) {
        if (was === "1" && tok === get("hmf-npush-tok") && Date.now() - Number(get("hmf-npush-at") || 0) < DAY) return;
        return nativeSend(save, tok).then(function () { if (was !== "1" && onRefresh) onRefresh("signup"); });
      });
    }).catch(function () {});  // tried again next open
  }
  // Back from the phone's Settings: if notifications were switched on or off there, draw the box again.
  function nativePermCheck() {
    var P = pushPlugin(); if (!P) return;
    P.checkPermissions().then(function (r) { if (setPerm(r && r.receive) && onRefresh) onRefresh("signup"); }).catch(function () {});
  }
  if (pushPlugin()) {
    listen();
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") nativePermCheck(); });
  }

  // "on", "off", "denied", "ios-install" (an iPhone has to add it to the home screen first) or "unsupported".
  function state() {
    if (nativePlat()) return nPerm === "denied" ? "denied" : nPerm === "granted" && get("hmf-npush-on") === "1" ? "on" : "off";
    if (ios && !standalone()) return "ios-install";
    if (!supported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    return Notification.permission === "granted" && get("hmf-push-on") === "1" ? "on" : "off";
  }
  function ready() {
    if (!("serviceWorker" in navigator)) return Promise.reject(new Error("no service worker"));
    return reg ? Promise.resolve(reg) : navigator.serviceWorker.register("sw.js").then(function (r) { reg = r; return navigator.serviceWorker.ready; });
  }
  // Ask for permission, sign the phone up, and hand the sign-up to `save` (a function that posts it to the script).
  function enable(save) {
    if (nativePlat()) return nativeEnable(save);
    return Notification.requestPermission().then(function (p) {
      if (p !== "granted") throw new Error(p === "denied" ? "denied" : "dismissed");
      return ready();
    }).then(function (r) {
      return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }); });
    }).then(function (sub) {
      return save(JSON.stringify(sub)).then(function (reply) {
        if (!reply || !reply.ok) throw new Error((reply && reply.error) || "not saved");
        set("hmf-push-on", "1"); set("hmf-push-at", String(Date.now())); set("hmf-push-end", sub.endpoint);
      });
    });
  }
  // On every open, check the phone's real sign-up, quietly. A phone can lose its sign-up on its own (Luke's iPhone,
  // 21 Dec 2026: Tom's plan notice was sent but never shown, and the page asked him to turn notifications on again).
  // If it's gone but permission is still on, sign up again without a tap; a new or changed sign-up is sent at once,
  // an unchanged one once a day. "0" means this phone was on before and lost it; only if signing up again fails
  // does the page show the button.
  function refresh(save) {
    if (nativePlat()) return nativeRefresh(save);
    var was = get("hmf-push-on");
    if ((was !== "1" && was !== "0") || !supported() || (ios && !standalone()) || Notification.permission !== "granted") return;
    ready().then(function (r) {
      return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }); });
    }).then(function (sub) {
      if (!sub || !sub.endpoint) throw new Error("no sign-up");
      return sub;
    }, function () { return null; }).then(function (sub) {
      if (!sub) { set("hmf-push-on", "0"); return; }  // couldn't sign up again: show the button
      var json = JSON.stringify(sub), changed = sub.endpoint !== get("hmf-push-end");
      if (was === "1" && !changed && Date.now() - Number(get("hmf-push-at") || 0) < DAY) return;
      return save(json).then(function (reply) {
        if (!reply || !reply.ok) return;
        set("hmf-push-on", "1"); set("hmf-push-at", String(Date.now())); set("hmf-push-end", sub.endpoint);
        if (was !== "1" && onRefresh) onRefresh("signup");  // the box said "off": draw it again as "On"
      });
    }).catch(function () {});  // a failed save is tried again next open
  }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvent = e; if (onRefresh) onRefresh("install"); });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.type === "refresh" && onRefresh) onRefresh("push"); });
    ready().catch(function () {});
  }

  // The "Get notified" box, built with the page's own h(). who: "client" or "coach". save posts the sign-up.
  // fresh: false when this page's link was set after it loaded (a client who just sent the form). iOS saves the
  // address the page loaded with, so it needs a reload first or the home screen copy opens at the start (Luke, 18 Nov).
  function box(h, who, save, rerender, fresh) {
    var st = state(), msg = null;
    var what = who === "coach" ? "a client messages you" : window.HMF_COACH.title + " messages you or sends a new plan";
    var kids = [h("h2", { text: "NOTIFICATIONS" })];
    if (st === "on") kids.push(h("p", { class: "note", style: "margin:0", text: "On. This phone gets a notification when " + what + "." }));
    else if (st === "ios-install") kids.push(
      h("p", { style: "margin:0 0 8px", text: "Get a notification when " + what + "." }),
      h("ol", { style: "margin:0;padding-left:20px;line-height:1.6" }, [
        fresh === false ? h("li", { text: "Reload this page first: pull it down from the top and let go." }) : null,
        h("li", { text: "Tap the Share button (the square with an arrow) at the bottom of Safari." }),
        h("li", { text: "Tap “Add to Home Screen”, then Add." }),
        h("li", { text: "Open it from your home screen, and turn on notifications here." })]),
      h("p", { class: "note", style: "margin:8px 0 0", text: "Needs iOS 16.4 or newer." }));
    else if (st === "unsupported") kids.push(h("p", { class: "note", style: "margin:0", text: "This browser can't show notifications. On an iPhone, open this link in Safari; on Android, in Chrome." }));
    else if (st === "denied") kids.push(h("p", { class: "note", style: "margin:0", text: nativePlat() === "ios" ? "Notifications are off for Hero Made Fit. Turn them on in Settings › Notifications › Hero Made Fit, then come back."
      : nativePlat() === "android" ? "Notifications are off for Hero Made Fit. Turn them on in Settings › Apps › Hero Made Fit › Notifications, then come back."
      : "Notifications are blocked for this page. Turn them on in your phone's settings for this app or site, then come back." }));
    else {
      var btn = h("button", { type: "button", class: "btn solid", text: "Turn on notifications", onclick: function () {
        btn.disabled = true; btn.textContent = "Turning on…";
        enable(save).then(rerender).catch(function (e) {
          btn.disabled = false; btn.textContent = "Turn on notifications";
          if (e && e.message === "denied" && nativePlat()) { rerender(); return; }  // the box now says where to switch them on
          msg.textContent = e && e.message === "denied" ? "Notifications are blocked. Turn them on in your phone's settings, then try again." : "That didn't work. Please try again.";
          msg.hidden = false;
        });
      } });
      msg = h("div", { class: "err", hidden: true });
      kids.push(h("p", { style: "margin:0 0 10px", text: "Get a notification when " + what + ". It just says there's something new; the message stays here." }), btn, msg);
    }
    if (installEvent && !standalone()) kids.push(h("button", { type: "button", class: "btn", style: "margin-top:10px", text: "Add to home screen",
      onclick: function () { installEvent.prompt(); installEvent = null; } }));
    return h("div", { class: "win" }, kids);
  }
  return { state: state, standalone: standalone, enable: enable, refresh: refresh, box: box, ios: ios,
           onRefresh: function (fn) { onRefresh = fn; },
           // The app's own notifications: "ios", "android" or "" (the web, or an app build without push).
           native: nativePlat,
           // fn(data) when a notice is tapped in the app: data.tab ("coach" or "plan") and data.who ("client" or "coach").
           onTap: function (fn) { onTap = fn; if (pendingTap) { var d = pendingTap; pendingTap = null; fn(d); } } };
})();
