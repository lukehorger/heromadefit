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
    return P && typeof P.pick === "function" ? P : null;
  }
  function fail(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function available() { return !!plugin(); }
  function release(P, tokens) { try { Promise.resolve(P.release({ tokens: tokens })).catch(function () {}); } catch (e) {} }

  // One picked clip's bytes, as a File of the page's own (the app's copy can go once this has them).
  function read(r) {
    return fetch(r.url).then(function (res) {
      if (!res.ok) throw fail("read-failed", "Couldn't read the picked video (" + res.status + ").");
      return res.blob();
    }).then(function (blob) {
      var type = r.mime || blob.type || "video/quicktime", name = r.name || "video.mov", file;
      if (r.size && blob.size !== r.size) throw fail("read-short", "Only part of the video came through. Try again.");
      try { file = new File([blob], name, { type: type, lastModified: Date.now() }); }
      catch (e) { file = blob.slice(0, blob.size, type); file.name = name; file.lastModified = Date.now(); }  // very old WebKit
      file.hmf = { duration: r.duration, width: r.width, height: r.height, codec: r.codec, size: r.size };
      return file;
    });
  }

  var busy = null;
  function pick(o) {
    o = o || {};
    var P = plugin();
    if (!P) return Promise.reject(fail("unavailable", "The app's video picker isn't here."));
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
        return read(r1).then(function (f) { files.push(f); }, function (e) { failed.push({ index: at, message: e.message }); }).then(next);
      }
      return next().then(function () {
        release(P, tokens);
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

// --- Wiring it in (for Fit, once plancards.js / index.html are free) -------------------------------------------------
// index.html, before plancards.js:   <script src="nativepick.js?v=20261225a"></script>
// plancards.js videoRow(): move the body of the file box's onchange into got(f), and let the label's click try the app's
// picker first, asking for as many clips as the exercise has room for. The file box stays for browsers, Android, older
// app builds, and as the fallback:
//
//   var nativeOff = false;  // after a failure this visit, the file box only
//   var input = h("input", { type: "file", accept: "video/*", class: "fv-file", oncancel: pickDone, onchange: function () {
//     var f = input.files && input.files[0]; input.value = ""; got(f);
//   } });
//   function got(f) { if (!f) { pickDone(); return; } pickHold(); /* …the rest of today's onchange body, unchanged… */ }
//   function gotAll(files) {  // several clips, in the order picked: one opts.video.add at a time, then one redraw
//     if (!files.length) { pickDone(); draw(); return; }
//     pickHold(); delete fvErrs[spot]; showErr(); input.disabled = true; addBtn.firstChild.textContent = "Checking the video…";
//     var added = [], why = (files.failed || []).map(function (x) { return x.message; });
//     files.reduce(function (p, f) {
//       return p.then(function () { return opts.video.add(f, { ex: i, name: name, wk: key }).then(function (m) { added.push(m.vid); },
//         function (e) { why.push((e && e.message) || "That video couldn't be added."); }); });
//     }, Promise.resolve()).then(function () {
//       if (added.length) try { localStorage.setItem("hmf-fv-used", "1"); } catch (e) {}
//       if (why.length) fvErrs[spot] = why.join(" ");
//       pickDone();
//       if (input.isConnected) { ex.vids = (ex.vids || []).concat(added); saveFb(key, fb); if (added.length && hint) hint.hidden = true; showErr(); draw(); return; }
//       var cur = loadFb(key); cur.ex = cur.ex || {}; cur.ex[i] = cur.ex[i] || {};  // this page was redrawn meanwhile
//       cur.ex[i].vids = (cur.ex[i].vids || []).concat(added); saveFb(key, cur);
//       if (opts.redraw) opts.redraw();
//     });
//   }
//   var addBtn = h("label", { class: "fv-add", onclick: function (e) {
//     if (input.disabled) return;
//     pickStart();
//     if (nativeOff || !window.HMFNativePick || !HMFNativePick.available()) return;  // the label opens the file box
//     e.preventDefault();                                                              // the app's picker instead
//     var room = Math.min(L.perEx - live().length, L.perReport - allVids(fb).length, 3), say = function (t) { addBtn.firstChild.textContent = t; };
//     HMFNativePick.pick({ max: room, onState: function (s) { pickHold(); say(s === "loading" ? "Downloading from iCloud…" : "Getting the video…"); },
//                          onProgress: function (p) { say("Downloading from iCloud " + Math.round(p * 100) + "%"); } })
//       .then(gotAll, function () { nativeOff = true; fvErrs[spot] = "Tap Add form video again to choose it another way."; pickDone(); showErr(); draw(); });
//   } }, [/* same children as today */]);
//
// pickHold() on the first state keeps redraws held while chosen clips are still coming (iCloud can take a while).
// (A fallback can't open the file box by itself after an async failure: iOS only opens it from a tap, hence "tap again".)
// The file box itself could take several too (input multiple + the same gotAll), but on iPhone that's the slow
// converting picker again, so it's left at one.
// Optional, formvideo.js add(): a File from here is already the page's own bytes (file.hmf is set), so copyBytes() can be
// skipped for it to save one in-memory copy of a big clip:  (file.hmf ? Promise.resolve(file.slice(0, file.size, mime)) : copyBytes(file, mime))
