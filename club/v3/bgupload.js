// Background uploads of form-video pieces in the phone app (25 Dec 2026, overnight queue items 26 and 29).
// LUKE-ONLY FOR NOW: used only inside the iPhone/Android app (with the HMFBgUpload plugin) AND on Luke's own link
// (HMFPrivate.mine). Everyone else, and every browser, keeps today's path in formvideo.js exactly as it was.
// Native side: business/app/ios/App/App/HMFBgUpload.swift (background URLSession) and
// business/app/android/app/src/main/java/com/lukehorger/heromadefit/HMFBgUpload*.java (JobScheduler jobs).
//
// From the page, form-video pieces (video_chunk) stop when the app goes to the background or the screen locks. With
// this, formvideo.js still sends video_start itself (its answer says which pieces the script already has), then hands
// each missing piece's finished POST body, and the closing video_done, to the app. The app keeps them as files and
// sends them itself: in the background, with the screen locked, and after the phone closes the app (on an iPhone, not
// after the person swipes the app away: iOS stops that app's transfers). video_done goes once every piece is in, so
// the video is finished on Google's side without the app being opened again. The request bodies are exactly what the
// page posts today (token, action, vid, i, data in web-safe base64), so the Apps Script sees no difference.
//
//   HMFBgSend.available()                  → true in the app with the plugin (any link)
//   HMFBgSend.gate(link, done)             asks HMFPrivate.mine(link) once; done(active) when known
//   HMFBgSend.active()                     → available() and the gate said yes: new videos go to the app
//   HMFBgSend.setup({ url, body(fields) → urlencoded string })   index.html: ENDPOINT, and its token added
//   HMFBgSend.url() / HMFBgSend.body(fields)  what setup gave: nativeprep.js builds the app's bodies with them
//   HMFBgSend.piece(vid, i, fields)        → Promise   queued in the app at once (fields: what the page posts today)
//   HMFBgSend.finish(vid, fields)          → Promise   the video_done post, sent by the app after every piece
//   HMFBgSend.status(vid)                  → Promise<{ got: {i: 1}, done, failed: [i | "done"], sending, total }>
//   HMFBgSend.cancel(vid) / HMFBgSend.forget(vid)
//   HMFBgSend.listen(fn) → unlisten        fn({ vid, i | "done", state }) while the page is open
// formvideo.js does the rest (handing over, progress, "✓ Sent", and falling back to the page's own sending when the
// app gives up on a piece). The app keeps each queued piece as a file (~5.6 MB per 4 MB piece) until it's sent.
(function () {
  "use strict";
  var NAME = "HMFBgUpload", cfg = { url: "", body: null }, gate = { asked: false, yes: false };
  function plugin() {
    var C = window.Capacitor;
    if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform() || typeof C.getPlatform !== "function") return null;
    var pf = C.getPlatform();
    if (pf !== "ios" && pf !== "android") return null;
    var P = C.Plugins && C.Plugins[NAME];
    return P && typeof P.enqueue === "function" && typeof P.status === "function" ? P : null;
  }
  function form(fields) {
    if (cfg.body) return cfg.body(fields);
    return new URLSearchParams(fields).toString();
  }
  function need() {
    var P = plugin();
    if (!P) throw new Error("Background sending isn't in this app.");
    if (!cfg.url) throw new Error("HMFBgSend.setup first.");
    return P;
  }
  var api = {
    available: function () { return !!plugin(); },
    active: function () { return gate.yes && !!plugin() && !!cfg.url; },
    gate: function (link, done) {
      function out() { if (done) try { done(api.active()); } catch (e) {} }
      if (gate.asked) return out();
      if (!plugin() || !link || !window.HMFPrivate || typeof window.HMFPrivate.mine !== "function") return out();
      gate.asked = true;
      window.HMFPrivate.mine(link, function (yes) { gate.yes = yes === true; out(); });
    },
    setup: function (o) { cfg.url = o.url; cfg.body = o.body || null; },
    // For the app's own preparing (nativeprep.js, build 11): the address and the exact body the page would post.
    url: function () { return cfg.url; },
    body: function (fields) { return form(fields); },
    piece: function (vid, i, fields) {
      return Promise.resolve().then(function () { return need().enqueue({ group: vid, id: String(i), url: cfg.url, body: form(fields) }); });
    },
    finish: function (vid, fields) {
      return Promise.resolve().then(function () { return need().enqueue({ group: vid, id: "done", url: cfg.url, body: form(fields), final: true }); });
    },
    status: function (vid) {
      return Promise.resolve().then(function () { return need().status({ group: vid }); }).then(function (r) {
        var out = { got: {}, done: false, failed: [], sending: 0, total: 0 };
        (r && r.jobs || []).forEach(function (j) {
          if (j.group !== vid) return;
          out.total++;
          if (j.id === "done") { if (j.state === "done") out.done = true; else if (j.state === "failed") out.failed.push("done"); return; }
          if (j.state === "done") out.got[j.id] = 1;
          else if (j.state === "failed") out.failed.push(+j.id);
          else if (j.state === "sending") out.sending++;
        });
        return out;
      });
    },
    cancel: function (vid) { var P = plugin(); return P ? Promise.resolve(P.cancel({ group: vid })).catch(function () {}) : Promise.resolve(); },
    forget: function (vid) { var P = plugin(); return P ? Promise.resolve(P.forget({ group: vid })).catch(function () {}) : Promise.resolve(); },
    listen: function (fn) {
      var P = plugin(); if (!P || typeof P.addListener !== "function") return function () {};
      var h = null;
      try { h = P.addListener("bgUpload", function (e) { try { fn({ vid: e.group, i: e.id === "done" ? "done" : +e.id, state: e.state }); } catch (x) {} }); } catch (x) { return function () {}; }
      return function () { Promise.resolve(h).then(function (x) { if (x && x.remove) x.remove(); }).catch(function () {}); };
    }
  };
  window.HMFBgSend = api;
})();
