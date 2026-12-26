// "Preparing" done by the iPhone app itself (26 Dec 2026, app build 11). LUKE-ONLY FOR NOW, like bgupload.js: used only
// in the iPhone app with the HMFVideoPrep plugin, on Luke's own link (HMFBgSend.active()), for a clip from the app's own
// picker (nativepick.js). Everyone else, every browser and every other clip keeps vshrink.js exactly as before.
//
// Luke, 25 Dec 2026 (build 10): he picked a video, minimized the app, came back, and "Preparing" had started again from
// 0%. vshrink.js runs in the web view, which stops in the background. The app's HMFVideoPrep
// (business/app/ios/App/App/HMFVideoPrep.swift) makes the same ~720p H.264 MP4 from the picked copy it already has (no
// bytes cross the bridge), in ~10 s parts kept as they're done (back in front it carries on from the last one, never from
// 0), keeps going in the background for as long as iOS allows, then sends video_start itself and hands every missing
// piece and video_done to the background uploader (HMFBgUpload), with the same bodies the page would post.
//
//   HMFNativePrep.available()   → true in the iPhone app with the plugin (any link)
//   HMFNativePrep.usable()      → available() and HMFBgSend.active() (Luke's link): nativepick.js then keeps the picked
//                                 copy (file.hmf.token / .path) for this instead of deleting it once read
//   HMFNativePrep.run(vid, { token, path, start, end, startFields, onProgress(0-100) })
//                               → Promise<status> once the app has handed it to the uploader (state "handed") or given up
//                                 (state "failed", stage "export" | "nogain" | "start"). A job already in the app for vid
//                                 (the page was reloaded) is followed, not started again.
//   HMFNativePrep.pieces(vid, size, step, each(i, ArrayBuffer) → Promise) → Promise   the made file, for the page to send
//                                 it itself (when video_start couldn't go from the app, or the uploader gave up)
//   HMFNativePrep.cancel(vid) / forget(vid) / release(token)
(function () {
  "use strict";
  var NAME = "HMFVideoPrep";
  function plugin() {
    var C = window.Capacitor;
    if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform() || typeof C.getPlatform !== "function" || C.getPlatform() !== "ios") return null;
    var P = C.Plugins && C.Plugins[NAME];
    return P && typeof P.prepare === "function" && typeof P.status === "function" ? P : null;
  }
  function bg() { var B = window.HMFBgSend; return B && typeof B.body === "function" && typeof B.url === "function" ? B : null; }
  function quiet(p) { try { Promise.resolve(p).catch(function () {}); } catch (e) {} }
  var api = {
    available: function () { return !!plugin() && !!bg(); },
    usable: function () { var B = bg(); return api.available() && typeof B.active === "function" && B.active(); },
    run: function (vid, o) {
      var P = plugin(), B = bg();
      if (!P || !B) return Promise.reject(new Error("The app can't prepare videos."));
      return new Promise(function (ok) {
        var over = false, sub = null, timer = 0, lastPct = -1;
        function end(st) {
          if (over) return; over = true; clearTimeout(timer);
          Promise.resolve(sub).then(function (h) { if (h && h.remove) h.remove(); }).catch(function () {});
          ok(st);
        }
        function look(st) {
          if (over || !st) return;
          if (typeof st.progress === "number" && o.onProgress) { var p = Math.round(st.progress * 100); if (p !== lastPct) { lastPct = p; try { o.onProgress(p); } catch (e) {} } }
          if (st.state === "handed" || st.state === "failed") return end(st);
          if (st.state === "none") return end({ state: "failed", stage: "export", error: "The app no longer has it." });
        }
        function ask() { return Promise.resolve(P.status({ id: vid })).then(look); }
        function poll() {  // events can be missed (page reloaded, web view asleep): a look every few seconds too
          clearTimeout(timer); if (over) return;
          timer = setTimeout(function () { (document.hidden ? Promise.resolve() : ask()).catch(function () {}).then(poll); }, 2500);
        }
        try {
          sub = P.addListener("prepState", function (e) {
            if (!e || e.id !== vid) return;
            if (e.state === "handed" || e.state === "failed") ask().catch(function () {}); else look(e);
          });
        } catch (e) {}
        Promise.resolve(P.status({ id: vid })).then(function (st) {
          if (st && st.state && st.state !== "none") return look(st);
          var f = Object.assign({}, o.startFields, { size: "__HMFSIZE__" });
          return Promise.resolve(P.prepare({ id: vid, token: o.token || "", path: o.path || "", start: o.start || 0, end: o.end || 0, url: B.url(),
            startBody: B.body(f), chunkBody: B.body({ action: "video_chunk", vid: vid, i: "__HMFI__", data: "__HMFDATA__" }),
            doneBody: B.body({ action: "video_done", vid: vid }) })).then(look);
        }).then(poll, function (e) { end({ state: "failed", stage: "export", error: (e && e.message) || "The app couldn't prepare it." }); });
      });
    },
    pieces: function (vid, size, step, each) {
      var P = plugin(), off = 0, i = 0;
      if (!P || typeof P.read !== "function") return Promise.reject(new Error("The app's copy is gone."));
      function next() {
        if (off >= size) return Promise.resolve();
        return Promise.resolve(P.read({ id: vid, offset: off, length: Math.min(step, size - off) })).then(function (c) {
          if (!c || !c.length || c.size !== size) throw new Error("The app's copy didn't come through.");
          return fetch("data:application/octet-stream;base64," + c.data).then(function (x) { return x.arrayBuffer(); });
        }).then(function (buf) { var k = i++; off += buf.byteLength; return each(k, buf); }).then(next);
      }
      return next();
    },
    cancel: function (vid) { var P = plugin(); if (P && P.cancel) quiet(P.cancel({ id: vid })); },
    forget: function (vid) { var P = plugin(); if (P && P.forget) quiet(P.forget({ id: vid })); },
    release: function (token) {
      var C = window.Capacitor, V = C && C.Plugins && C.Plugins.HMFVideoPick;
      if (token && V && typeof V.release === "function") quiet(V.release({ token: token }));
    }
  };
  window.HMFNativePrep = api;
})();
