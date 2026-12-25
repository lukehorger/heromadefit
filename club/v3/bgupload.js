// Background uploads of form-video pieces in the iPhone app (25 Dec 2026, overnight queue item 26). PROTOTYPE: not
// loaded by index.html yet. Native side: business/app/ios/App/App/HMFBgUpload.swift (app build 10+).
//
// Today formvideo.js posts each piece (video_chunk) from the page, which stops when the app goes to the background or
// the screen locks. With this, each piece's finished POST body goes to the app, which sends it with a background
// URLSession: it keeps going in the background, with the screen locked, and after iOS closes the app (not after the
// person swipes the app away). When all of a video's pieces are in, the app sends video_done itself.
//
//   HMFBgSend.available()                         → true in the iPhone app with the plugin
//   HMFBgSend.piece(vid, i, fields)               → Promise   fields = what formvideo.js posts today for video_chunk
//                                                   (token is added here from cfg.body), queued in the app at once
//   HMFBgSend.finish(vid, fields)                 → Promise   the video_done post, sent by the app after every piece
//   HMFBgSend.status(vid)                         → Promise<{ got: {i: 1}, done: bool, failed: [i], sending: n }>
//   HMFBgSend.cancel(vid) / HMFBgSend.forget(vid)
//   HMFBgSend.on(fn)                              fn({ vid, i | "done", state }) while the page is open
//   HMFBgSend.setup({ url, body(fields) → urlencoded string })   index.html: ENDPOINT, and its token added
//
// How formvideo.js would use it (uploadPieces), once tested on a real iPhone:
//   1. video_start from the page as today (it answers chunk and got).
//   2. If HMFBgSend.available(): for each piece not in got, read it (readRange → base64 → webSafe, as today) and
//      HMFBgSend.piece(vid, i, { action: "video_chunk", vid, i, data }); then HMFBgSend.finish(vid, { action:
//      "video_done", vid }). Reading and queueing goes as fast as the phone reads (no waiting for the network), so the
//      whole video is in the app's queue within seconds; then the page may sleep.
//   3. Progress: HMFBgSend.on(...) events move rec.have; "done" for the final → rec.state = "done", delPieces.
//   4. Back in front (visibilitychange), and on every page load: HMFBgSend.status(vid) for videos in state "up"; done →
//      mark done; failed pieces → back to the page's own sending (today's path), which asks video_start for got first.
//   5. ✕ on a video: HMFBgSend.cancel(vid) as well as video_cancel.
// The app keeps each queued piece as a file (~5.6 MB per 4 MB piece) in Application Support until it's sent.
(function () {
  "use strict";
  var NAME = "HMFBgUpload", cfg = { url: "", body: null };
  function plugin() {
    var C = window.Capacitor;
    if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform() || !C.getPlatform || C.getPlatform() !== "ios") return null;
    var P = C.Plugins && C.Plugins[NAME];
    return P && typeof P.enqueue === "function" ? P : null;
  }
  function form(fields) {
    if (cfg.body) return cfg.body(fields);
    return new URLSearchParams(fields).toString();
  }
  function need() { var P = plugin(); if (!P) throw new Error("Background sending isn't in this app."); if (!cfg.url) throw new Error("HMFBgSend.setup first."); return P; }
  var api = {
    available: function () { return !!plugin(); },
    setup: function (o) { cfg.url = o.url; cfg.body = o.body || null; },
    piece: function (vid, i, fields) {
      return Promise.resolve().then(function () { return need().enqueue({ group: vid, id: String(i), url: cfg.url, body: form(fields) }); });
    },
    finish: function (vid, fields) {
      return Promise.resolve().then(function () { return need().enqueue({ group: vid, id: "done", url: cfg.url, body: form(fields), final: true }); });
    },
    status: function (vid) {
      return Promise.resolve().then(function () { return need().status({ group: vid }); }).then(function (r) {
        var out = { got: {}, done: false, failed: [], sending: 0 };
        (r.jobs || []).forEach(function (j) {
          if (j.id === "done") { if (j.state === "done") out.done = true; else if (j.state === "failed") out.failed.push("done"); return; }
          if (j.state === "done") out.got[j.id] = 1;
          else if (j.state === "failed") out.failed.push(+j.id);
          else out.sending++;
        });
        return out;
      });
    },
    cancel: function (vid) { var P = plugin(); return P ? P.cancel({ group: vid }) : Promise.resolve(); },
    forget: function (vid) { var P = plugin(); return P ? P.forget({ group: vid }) : Promise.resolve(); },
    on: function (fn) {
      var P = plugin(); if (!P) return function () {};
      var h = P.addListener("bgUpload", function (e) { try { fn({ vid: e.group, i: e.id === "done" ? "done" : +e.id, state: e.state, reply: e.reply }); } catch (x) {} });
      return function () { Promise.resolve(h).then(function (x) { if (x && x.remove) x.remove(); }); };
    }
  };
  window.HMFBgSend = api;
})();
