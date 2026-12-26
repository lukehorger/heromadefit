// The iPhone app's own video picker for form-check videos (25 Dec 2026, for Luke's 28 Dec call with Coach Tom).
//
// With <input type="file" accept="video/*"> iOS converts an HEVC clip to H.264 (and downloads it from iCloud) before
// the page gets it: a spinner on the clip for a long time with a 4K or long video. The app (build 9 and later) has a
// native picker, HMFVideoPick (business/app/ios/App/App/HMFVideoPick.swift), that takes the clips as they are stored, so
// there's no conversion; this file turns its answer into Files the page can hand to opts.video.add as before.
//
//   HMFNativePick.available()   → true only in the iPhone app with the picker (false in browsers, on Android and in
//                                 iPhone app builds before 9, which keep the file box)
//   HMFNativePick.pick({ max, onState(state), onProgress(fraction) })
//                               → Promise<File[]>   in the order they were tapped; [] when they cancel. max = how many
//                                 the exercise still has room for (1-3; Luke, 25 Dec 2026: more than one at a time).
//                                 Rejects (err.code) only when none could be had; the caller then offers the file box.
//                                 The array's .failed lists clips that didn't come ([{ index, message }]), if any.
//   HMFNativePick.cancel()      stops a pick that is still downloading from iCloud
//
// States, in order: "preparing" (they chose), "loading" (Photos is downloading from iCloud; onProgress has the fraction
// for all picked clips together), "copying", "reading" (the page is reading the bytes), then the promise resolves.
// Clips already on the phone go from "preparing" to done in well under a second, plus reading (~1 s per 100-200 MB).
//
// Each File keeps the clip's own format: an iPhone clip is usually HEVC in a .mov (video/quicktime). Safari on iPhone/Mac
// plays that; Chrome on Windows usually doesn't, which vshrink.js deals with when it re-encodes big clips to H.264.
// Extra facts from the phone are on file.hmf: { duration, width, height, codec ("hvc1", "avc1"…), size }.
(function () {
  "use strict";
  var NAME = "HMFVideoPick", MAX = 3;

  function plugin() {
    var C = window.Capacitor;
    if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform()) return null;
    if (typeof C.getPlatform !== "function" || C.getPlatform() !== "ios") return null;
    var P = C.Plugins && C.Plugins[NAME];
    return P && typeof P.pick === "function" && typeof P.read === "function" ? P : null;
  }
  function fail(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function available() { return !!plugin(); }
  // Luke's link in the app with HMFVideoPrep (build 11, nativeprep.js): the picked copies stay for the app to prepare
  // from; formvideo.js lets each go (or the app deletes it once it's sent; any left are cleared after a day).
  function keep() { var N = window.HMFNativePrep; return !!(N && typeof N.usable === "function" && N.usable()); }
  function release(P, tokens) { try { Promise.resolve(P.release({ tokens: tokens })).catch(function () {}); } catch (e) {} }

  // One picked clip's bytes, as a File of the page's own, read from the app in 4 MB pieces. (WebKit won't let this
  // https page fetch() the app's hmfpick:// address, so the bytes come over the bridge as base64; a data: URL decodes
  // them natively. Simulator, 25 Dec 2026: a 100 MB 4K clip in 0.6 s; a phone is a few times slower.)
  var STEP = 4194304;
  function read(P, r, onPart) {
    var parts = [], off = 0;
    function next() {
      if (off >= r.size) return Promise.resolve();
      return Promise.resolve(P.read({ token: r.token, offset: off, length: STEP })).then(function (c) {
        if (!c || !c.length) throw fail("read-short", "Only part of the video came through. Try again.");
        return fetch("data:application/octet-stream;base64," + c.data).then(function (x) { return x.arrayBuffer(); });
      }).then(function (buf) { parts.push(buf); off += buf.byteLength; if (onPart) onPart(off / r.size); return next(); });
    }
    return next().then(function () {
      var type = r.mime || "video/quicktime", name = r.name || "video.mov", file;
      try { file = new File(parts, name, { type: type, lastModified: Date.now() }); }
      catch (e) { file = new Blob(parts, { type: type }); file.name = name; file.lastModified = Date.now(); }  // very old WebKit
      if (r.size && file.size !== r.size) throw fail("read-short", "Only part of the video came through. Try again.");
      file.hmf = { duration: r.duration, width: r.width, height: r.height, codec: r.codec, size: r.size };
      if (keep()) { file.hmf.token = r.token; file.hmf.path = r.path || ""; }  // the app prepares it from its own copy
      return file;
    }, function (e) { throw e && e.code ? e : fail("read-failed", "Couldn't read the picked video. " + ((e && e.message) || "")); });
  }

  var busy = null;
  function pick(o) {
    o = o || {};
    var P = plugin();
    if (!P || typeof P.read !== "function") return Promise.reject(fail("unavailable", "The app's video picker isn't here."));
    if (busy) return Promise.reject(fail("busy", "A video is already being picked."));
    var max = Math.max(1, Math.min(MAX, Math.floor(Number(o.max)) || 1));
    var subs = [];
    function on(ev, fn) {
      try { subs.push(P.addListener(ev, function (d) { try { fn(d || {}); } catch (e) {} })); } catch (e) {}
    }
    function say(s) { if (o.onState) try { o.onState(s); } catch (e) {} }
    on("pickState", function (d) { if (d.state && d.state !== "ready" && d.state !== "cancelled" && d.state !== "error") say(d.state); });
    on("pickProgress", function (d) { if (o.onProgress && typeof d.fraction === "number") try { o.onProgress(d.fraction); } catch (e) {} });
    function unhook() { subs.forEach(function (h) { Promise.resolve(h).then(function (x) { if (x && x.remove) x.remove(); }).catch(function () {}); }); subs = []; }

    busy = Promise.resolve().then(function () { return P.pick({ max: max }); }).then(function (r) {
      var list = (r && !r.cancelled && r.files) || [], failed = ((r && r.failed) || []).slice();
      if (!list.length) { var none = []; none.failed = failed; return none; }
      say("reading");
      var files = [], tokens = list.map(function (x) { return x.token; }), i = 0;
      function next() {  // one at a time: a big clip's bytes are in memory while they're read
        if (i >= list.length) return Promise.resolve();
        var r1 = list[i], at = i++;
        return read(P, r1).then(function (f) { files.push(f); }, function (e) { failed.push({ index: at, message: e.message }); }).then(next);
      }
      return next().then(function () {
        var kept = {};
        files.forEach(function (f) { if (f.hmf && f.hmf.token) kept[f.hmf.token] = 1; });
        release(P, tokens.filter(function (t) { return !kept[t]; }));
        if (!files.length) throw fail("read-failed", (failed[0] && failed[0].message) || "Couldn't read the picked video.");
        files.failed = failed;
        return files;
      }, function (e) { release(P, tokens); throw e; });
    }, function (e) {
      throw fail((e && e.code) || "pick-failed", (e && e.message) || "The app's video picker failed.");
    });
    return busy.then(function (f) { unhook(); busy = null; return f; }, function (e) { unhook(); busy = null; throw e; });
  }

  function cancel() { var P = plugin(); if (P && P.cancel) try { Promise.resolve(P.cancel()).catch(function () {}); } catch (e) {} }

  window.HMFNativePick = { available: available, pick: pick, cancel: cancel };
})();

// --- Where it's used ------------------------------------------------------------------------------------------------
// plancards.js videoRow(): nativePick() on the Add form video tap when available(); the picked Files go through took(),
// the same path as the file box (checks, trim sheet, queue). After a failure the visit uses the file box (tap again).
// Optional, formvideo.js add(): a File from here is already the page's own bytes (file.hmf is set), so the first copy
// of its bytes could be skipped to save memory with a big clip.
