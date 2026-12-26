// Form-check videos (Luke, 25 Dec 2026: "a feature for the one-on-one clients where they can upload one or multiple
// videos to the exercise to include in the workout report to share with Tom that he can provide form check feedback on").
// Totally optional (Luke, 25 Dec 2026): nobody has to film themselves; it's there if they want Tom's form feedback.
//
// Only for Tom's 1:1 clients: the page turns this on only when the script's result says form_videos (one of Tom's
// listed clients with his training plan; never free members, friend links, test phones or held sign-ups).
//
//   var fv = HMFVideo({ post(fields, waitMs, signal) → Promise<reply>, link, limits, online() → bool, onIdle() });
//   fv.add(file, {ex, name, wk, choose}) → Promise<meta>   checks it (type, size, length), keeps it on this phone, uploads
//                                                     choose(file, {dur, maxS}) → Promise<{start, end} | null>: the trim
//                                                     sheet (vtrim.js); null cancels (the promise rejects with .cancel)
//   fv.remove(vid)                                    off the report, off this phone, and off Google (for good)
//   fv.full(vid)                                      stop shrinking it and send it as it is (only if within the limit)
//   fv.meta(vid) → {vid, state, pct, have, parts, thumb, dur, size, error, shrink, canFull, trim} or null
//                                                     (pct: one number from pick to sent: 0-30 preparing, 30-99 sending)
//                                                     (state: shrink, wait, up, done, error; shrink: 0-100 while shrinking)
//   fv.pending(vids) → true while any of them still has to shrink or upload
//   fv.progress(vids) → {pct, n, done, shrinking, shrinkPct}    fv.onChange(fn(meta))    fv.kick()  (start or carry on)
//
// The phone keeps each video in IndexedDB (not localStorage: videos are far too big for it) until it has gone up, then
// drops the video and keeps a small picture of it.
// Shrinking (25 Dec 2026, vshrink.js; Luke: "Can we build a compressor into the app?"): a video over 25 MB or bigger
// than 1080p is first made into a ~720p MP4 on the phone (about 20 MB a minute), and that goes up instead. The original
// stays in IndexedDB while it shrinks, so if the app is closed mid-way it starts again next time (a second cut-short try
// sends the original). If this phone can't shrink it, or shrinking fails, the original goes as before when it's within
// the script's limit: nobody is ever stuck.
// Uploads (25 Dec 2026, Luke: "anything we can do to speed up the video upload?") go in pieces (the script's chunk,
// 4 MiB) 3 at a time (the script takes them in any order), each retried; after a failed or slow piece it drops to one at
// a time and works back up. Pieces go as web-safe base64 (- and _ need no escaping in a form post: ~6% less to send
// than plain base64 there). With no connection they wait and carry on with the missing pieces once it's back, and pick
// up again as soon as the app is back in front.
// In the phone app on Luke's own link (bgupload.js, cfg.bg; 25 Dec 2026, overnight queue 29): once a video is prepared,
// video_start still goes from the page, and then every missing piece and the closing video_done are handed to the app,
// which sends them itself, also with the app in the background or the screen locked. The record is marked bg; the page
// follows the app's progress (its events, and status() on load, back in front and every few seconds) and shows "✓ Sent"
// once the app's video_done is answered. If the app gives up on a piece, the page sends the rest itself, as before.
// Without cfg.bg, or outside the app, or on anyone else's link, none of this runs: no record is ever marked bg.
// Preparing in the iPhone app itself (nativeprep.js, app build 11, 26 Dec 2026; Luke, 25 Dec: "Preparing" started again
// from 0% after he minimized the app). Same gate as above, and only for a clip from the app's own picker (file.hmf.token):
// the record keeps rec.nat, and instead of vshrink.js the app makes the ~720p copy from its own copy of the clip, sends
// video_start and hands the pieces to its background uploader itself (it carries on from where it was when the app comes
// back, never from 0). The page follows it (0-30% preparing), then follows the uploader as above. If the app can't make
// it, vshrink.js does, as before; if it made it but couldn't send video_start, the page reads the made copy
// (rec.natOut: the record's size and gen are the made copy's, its pieces not read yet) and sends it its own way.
(function () {
  var DB_NAME = "hmf-form-videos", STORE = "videos", KEEP_DAYS = 35;
  var EXT = { mp4: "video/mp4", m4v: "video/x-m4v", mov: "video/quicktime", qt: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp" };
  var OK_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v", "video/3gpp"];
  // The video's bytes live in IndexedDB as ArrayBuffer pieces of PIECE bytes (25 Dec 2026, Luke's iPhone: "! Failed · The
  // object can not be found here."): a Blob kept in IndexedDB can't be read back after the iPhone app's web view
  // reloads (iOS does that under memory pressure), while ArrayBuffers come back fine. Pieces are keyed
  // "<vid>/<gen>/<i>"; a prepared (smaller) copy is written as the next gen, the record switched to it, then the old gen
  // deleted, so an app closed half-way never mixes them. The record itself is small (no video in it).
  var PIECES = "pieces", PIECE = 4194304, dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("This phone can't keep videos for later."));
      var rq = indexedDB.open(DB_NAME, 2);
      rq.onupgradeneeded = function () {  // 1 → 2 keeps the records (an old one's blob is read once, below)
        var d = rq.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: "vid" });
        if (!d.objectStoreNames.contains(PIECES)) d.createObjectStore(PIECES);
      };
      rq.onsuccess = function () { ok(rq.result); };
      rq.onerror = function () { no(rq.error || new Error("no database")); };
    });
    return dbp;
  }
  function store(mode, fn, name) {
    return db().then(function (d) { return new Promise(function (ok, no) {
      var t = d.transaction(name || STORE, mode), s = t.objectStore(name || STORE), out = fn(s);
      t.oncomplete = function () { ok(out && "result" in out ? out.result : out); };
      t.onerror = t.onabort = function () { no(t.error || new Error("storage")); };
    }); });
  }
  function pkey(vid, gen, i) { return vid + "/" + (gen || 0) + "/" + i; }
  function putPiece(vid, gen, i, buf) { return store("readwrite", function (s) { s.put(buf, pkey(vid, gen, i)); }, PIECES); }
  function getPiece(vid, gen, i) { return store("readonly", function (s) { return s.get(pkey(vid, gen, i)); }, PIECES); }
  function delPieces(vid, gen) {  // one gen, or (gen undefined) every gen of that video
    var lo = gen == null ? vid + "/" : vid + "/" + gen + "/";
    return store("readwrite", function (s) { s["delete"](IDBKeyRange.bound(lo, lo + "\uffff")); }, PIECES).catch(function () {});
  }
  // What the person reads when an upload stops for good: never a raw storage error ("The object can not be found here.").
  function upErr(e) {
    if (!e) return "That video didn't upload.";
    if (e.lost || /^(NotFoundError|NotReadableError|UnknownError|InvalidStateError|DataError)$/.test(e.name || "") || /can ?not be found|could not be read|not readable/i.test(e.message || "")) return lost().message;
    return e.message || "That video didn't upload.";
  }
  function lost() { var e = new Error("This phone lost that video. Tap ✕ and add it again."); e.permanent = true; e.lost = true; return e; }
  function readBuf(b) {
    if (b.arrayBuffer) return b.arrayBuffer();
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.readAsArrayBuffer(b); });
  }
  // A file or Blob into pieces, one PIECE at a time (never the whole video in memory). → the byte count.
  function writePieces(vid, gen, src) {
    var i = 0, n = Math.max(1, Math.ceil(src.size / PIECE));
    function next() {
      if (i >= n) return Promise.resolve(src.size);
      var k = i++;
      return readBuf(src.slice(k * PIECE, Math.min(src.size, (k + 1) * PIECE))).then(function (buf) { return putPiece(vid, gen, k, buf); }).then(next);
    }
    return next();
  }
  // Bytes [a, b) of a stored video, from its pieces. A missing piece: lost().
  function readRange(rec, a, b) {
    var first = Math.floor(a / PIECE), last = Math.floor(Math.max(a, b - 1) / PIECE), got = [], k = first;
    function next() {
      if (k > last) {
        var out = new Uint8Array(b - a), o = 0;
        got.forEach(function (buf, j) {
          var base = (first + j) * PIECE, from = Math.max(a, base) - base, to = Math.min(b, base + buf.byteLength) - base;
          if (to > from) { out.set(new Uint8Array(buf, from, to - from), o); o += to - from; }
        });
        if (o !== b - a) throw lost();
        return out;
      }
      var j = k++;
      return getPiece(rec.vid, rec.gen, j).then(function (buf) { if (!buf || !buf.byteLength) throw lost(); got.push(buf); return next(); });
    }
    return next();
  }
  // What the shrinker reads: size, type, slice(a, b).arrayBuffer(), straight from the pieces; toBlob() makes a real Blob
  // (all of it in memory) only for the slower MediaRecorder way, which needs one.
  function pieceFile(rec) {
    return { size: rec.size, type: rec.mime, slice: function (a, b) {
      a = Math.max(0, a || 0); b = Math.min(rec.size, b == null ? rec.size : b);
      return { arrayBuffer: function () { return readRange(rec, a, b).then(function (u) { return u.buffer; }); } };
    }, toBlob: function () {
      var n = Math.max(1, Math.ceil(rec.size / PIECE)), parts = [], k = 0;
      function next() { if (k >= n) return new Blob(parts, { type: rec.mime }); var j = k++; return getPiece(rec.vid, rec.gen, j).then(function (buf) { if (!buf) throw lost(); parts.push(buf); return next(); }); }
      return Promise.resolve().then(next);
    } };
  }
  // A record from before pieces (it still holds a blob): copy it into pieces once, if it can still be read.
  function ensurePieces(rec) {
    if (rec.gen != null || !rec.blob) return rec.gen != null ? Promise.resolve(rec) : Promise.reject(lost());
    var blob = rec.blob;
    return writePieces(rec.vid, 0, blob).then(function () { rec.gen = 0; delete rec.blob; return putRec(rec); }, function () { throw lost(); }).then(function () { return rec; });
  }
  function getRec(vid) { return store("readonly", function (s) { return s.get(vid); }); }
  function putRec(rec) { return store("readwrite", function (s) { s.put(rec); }); }
  function delRec(vid) { return store("readwrite", function (s) { s["delete"](vid); }); }
  function allRecs() { return store("readonly", function (s) { return s.getAll(); }); }

  function newVid() {
    var a = window.crypto && crypto.getRandomValues ? Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(10)), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("")
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
    return "v" + a.slice(0, 20);
  }
  function mimeOf(file) {
    var t = String(file.type || "").toLowerCase().split(";")[0];
    if (OK_TYPES.indexOf(t) !== -1) return t;
    var ext = (/\.([a-z0-9]+)$/i.exec(file.name || "") || [])[1];
    return EXT[String(ext || "").toLowerCase()] || "";
  }
  function mb(n) { return Math.round(n / 104857.6) / 10; }
  // Its length and a small first picture, read on the phone. A video the phone can't open (some HEVC files in some
  // browsers) still goes, by its size alone; the script's limits hold either way.
  function probe(file, at) {  // at: where the small picture is taken (the trimmed start, 25 Dec 2026)
    return new Promise(function (ok) {
      var url = URL.createObjectURL(file), v = document.createElement("video"), done = false, dur = NaN;
      function end(thumb) { if (done) return; done = true; clearTimeout(timer); var w = v.videoWidth || 0, hh = v.videoHeight || 0; try { v.removeAttribute("src"); v.load(); } catch (e) {} URL.revokeObjectURL(url); ok({ dur: dur, thumb: thumb || "", w: w, h: hh }); }
      var timer = setTimeout(function () { end(""); }, 8000);
      v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "metadata";
      v.onloadedmetadata = function () {
        dur = isFinite(v.duration) ? v.duration : NaN;
        try { v.currentTime = at > 0 && isFinite(v.duration) ? Math.min(at, v.duration - 0.1) : Math.min(0.5, (isFinite(v.duration) ? v.duration : 1) / 2); } catch (e) { end(""); }
      };
      // The picture once the seeked frame is really there (Luke, 25 Dec 2026: black tiles for clips from the app's own
      // picker). WebKit fires "seeked" before that frame is decoded, so drawing at once gave black (simulator: every clip
      // at 0.5 s, HEVC and H.264). Wait for the frame (requestVideoFrameCallback, else two animation frames; 1 s at most),
      // and if it still comes out black, look again a few times (a clip that really starts dark keeps its dark picture).
      v.onseeked = function () {
        var went = false, tries = 0;
        function snap() {
          try {
            var w = 120, hh = Math.round(w * (v.videoHeight || 160) / (v.videoWidth || 120)), c = document.createElement("canvas");
            c.width = w; c.height = Math.max(60, Math.min(240, hh));
            var x = c.getContext("2d"); x.drawImage(v, 0, 0, c.width, c.height);
            if (tries++ < 6 && dark(x, c.width, c.height)) { setTimeout(snap, 150); return; }
            end(c.toDataURL("image/jpeg", 0.7));
          } catch (e) { end(""); }
        }
        function go() { if (went) return; went = true; snap(); }
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go);
        else requestAnimationFrame(function () { requestAnimationFrame(go); });
        setTimeout(go, 1000);  // a hidden page gets no animation frames
      };
      v.onerror = function () { end(""); };
      v.src = url;
    });
  }
  function dark(x, w, h) {  // every pixel near black (a frame not drawn yet)
    try { var d = x.getImageData(0, 0, w, h).data; for (var i = 0; i < d.length; i += 4) if (d[i] > 12 || d[i + 1] > 12 || d[i + 2] > 12) return false; return true; } catch (e) { return false; }
  }
  function readB64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""); ok(s.slice(s.indexOf(",") + 1)); };
      r.onerror = function () { no(r.error || new Error("read")); };
      r.readAsDataURL(blob);
    });
  }
  function webSafe(b64) { return b64.replace(/\+/g, "-").replace(/\//g, "_"); }

  window.HMFVideo = function (cfg) {
    var L, CHUNK, MAX_BYTES, MAX_S, LIM = {};
    // The limits can change after the page loaded (a saved copy's, then the script's): setLimits keeps them current, and
    // the page's limits object (LIM) is updated in place (25 Dec 2026: a 108 MB clip met the old 100 MB limit).
    function setLimits(l) {
      L = l || {}; CHUNK = L.chunk || 4194304; MAX_BYTES = L.max_bytes || 104857600; MAX_S = L.max_seconds || 60;
      LIM.perEx = L.per_exercise || 3; LIM.perReport = L.per_report || 6; LIM.maxS = MAX_S; LIM.maxMb = mb(MAX_BYTES); LIM.keepDays = L.keep_days || 30;
    }
    setLimits(cfg.limits);
    var LANES = 3;  // pieces at once at most; lanes drops to 1 after a failed or slow piece, and climbs back after quick ones
    var metas = {}, subs = [], busy = false, retryTimer = 0, ready = null, lanes = LANES, quick = 0;
    var shrinkPct = {}, shrinking = null, shrinkTimer = 0, inflight = [];
    function emit(m) { subs.forEach(function (f) { try { f(m); } catch (e) {} }); }
    function shrinker() { return window.HMFShrink || null; }
    // One number per video from pick to sent (Luke, 25 Dec 2026): preparing fills 0-30%, sending 30-99%; a video that
    // isn't prepared starts at 30%. Never 100 until the script confirms the video (then the page says "✓ Sent"). Pieces
    // on their way creep forward by the time pieces have been taking (byte progress would need an XHR upload listener,
    // which makes the browser ask the script permission first (a CORS preflight), and Apps Script can't answer that).
    var flight = {}, flightRec = {}, pieceMs = 0;  // flight[vid]: {piece number: when it was sent}; pieceMs: how long a piece takes, lately
    function landed(vid, i) { if (flight[vid]) { delete flight[vid][i]; if (!Object.keys(flight[vid]).length) { delete flight[vid]; delete flightRec[vid]; } } }
    setInterval(function () {  // the creep: tiles and lines move while pieces are on their way
      Object.keys(flightRec).forEach(function (vid) { var rec = flightRec[vid]; if (metas[vid] && rec) { var m = pub(rec); if (m.pct !== metas[vid].pct) { metas[vid] = m; emit(m); } } });
    }, 700);
    function moving(rec) {
      var f = flight[rec.vid], n = 0, now = Date.now(), est = pieceMs || 8000;
      if (f) Object.keys(f).forEach(function (i) { n += Math.min(0.9, (now - f[i]) / est); });
      return n;
    }
    function pctOf(rec, parts) {
      if (rec.state === "done") return 100;
      if (rec.state === "shrink") return Math.min(30, Math.round((shrinkPct[rec.vid] || 0) * 0.3));
      if (rec.state === "wait" || rec.state === "up") return Math.min(99, 30 + Math.round(Math.min((rec.have || 0) + moving(rec), parts) * 69 / parts));
      return 0;
    }
    function pub(rec) {  // what the page sees: never the video itself
      var nParts = Math.max(1, Math.ceil(rec.size / CHUNK));
      return { pct: pctOf(rec, nParts), vid: rec.vid, ex: rec.ex, name: rec.name, wk: rec.wk, state: rec.state, have: rec.have || 0, size: rec.size, dur: rec.dur,
        parts: Math.max(1, Math.ceil(rec.size / CHUNK)), thumb: rec.thumb || "", error: rec.error || "", at: rec.at,
        shrink: rec.state === "shrink" ? shrinkPct[rec.vid] || rec.natPct || 0 : null, canFull: rec.state === "shrink" && rec.size <= MAX_BYTES && !rec.nat,
        shrunk: rec.shrunk || null, trim: rec.trim || null, bg: !!((rec.bg && rec.state === "up") || (rec.nat && rec.state === "shrink" && bgApi())), nat: !!rec.nat };
    }
    function save(rec) { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); return putRec(rec).catch(function () {}); }
    // What this phone still holds for this link. Old ones (sent and done long ago) are tidied away.
    ready = allRecs().then(function (list) {
      var cut = Date.now() - KEEP_DAYS * 86400000;
      (list || []).forEach(function (rec) {
        if (rec.link !== cfg.link) return;
        if (rec.state === "done" && Date.parse(rec.at) < cut) { delRec(rec.vid); delPieces(rec.vid); return; }
        if ((rec.state === "done" || rec.state === "error") && (rec.blob || rec.gen != null)) { delPieces(rec.vid); if (rec.blob) { delete rec.blob; putRec(rec); } }  // nothing left to send
        metas[rec.vid] = pub(rec);
      });
    }).catch(function () {});
    ready.then(function () { setTimeout(bgAll, 0); });  // videos the app was sending while the page was closed

    function add(file, info) {
      if (!file) return Promise.reject(new Error("No video picked."));
      var mime = mimeOf(file), S = shrinker(), ways = S ? S.can() : {}, canShrink = !!(ways.codecs || ways.recorder);
      if (!mime) return Promise.reject(new Error("That file isn't a video this can take (MP4, MOV or WebM)."));
      // Too big to send as it is: fine if this phone can shrink it (checked again once it has).
      if (file.size > MAX_BYTES && !canShrink) return Promise.reject(new Error("That video is " + mb(file.size) + " MB; " + mb(MAX_BYTES) + " MB at most. Trim it, or film in 1080p rather than 4K, then add it again."));
      if (!file.size) return Promise.reject(new Error("That video is empty. Try another."));
      var mins = function (x) { return x >= 120 && x % 60 === 0 ? x / 60 + " minutes" : x + " seconds"; };
      var vid = newVid();
      // The app's own copy of a clip from its picker, kept for the app to prepare from (Luke-only, nativeprep.js).
      var natTok = file.hmf && file.hmf.token ? { token: file.hmf.token, path: file.hmf.path || "" } : null, N = natTok ? natUse() : null;
      function letGo() { if (natTok && window.HMFNativePrep) window.HMFNativePrep.release(natTok.token); natTok = null; }
      return probe(file).then(function (p) {
        // Trim (25 Dec 2026): with info.choose (the trim sheet), a clip longer than the limit is fine as long as the part
        // chosen fits; without it, the old check.
        if (!info.choose && p.dur > MAX_S + 0.5) throw new Error("That video is " + Math.round(p.dur) + " seconds; " + MAX_S + " at most. Trim it to " + mins(MAX_S) + " or less, then add it again.");
        var shrink = (canShrink || !!(N && S)) && S.need(file, p);
        // Copy the bytes now (Luke, 25 Dec 2026: "! Failed · The object can not be found here."): on an iPhone the picked
        // video is a temporary file that iOS can drop soon after. They go straight into IndexedDB pieces, one at a time.
        return writePieces(vid, 0, file).then(function (size) { return { size: size }; }, function (e) {
          delPieces(vid);
          if (e && e.name === "QuotaExceededError") throw new Error("This phone has no room to keep that video. Free some space and try again.");
          throw new Error("Couldn't read that video from your phone. Try adding it again, or save it to Photos first.");
        }).then(function (c) {
          if (!info.choose || !(p.dur > 0)) return c;
          return Promise.resolve(info.choose(file, { dur: p.dur, w: p.w, h: p.h, maxS: MAX_S })).then(function (part) {
            if (!part) { var e = new Error("cancelled"); e.cancel = true; throw e; }
            var len = (part.end || p.dur) - (part.start || 0);
            if (len > MAX_S + 0.5) throw new Error("That part is " + Math.round(len) + " seconds. Trim it to " + mins(MAX_S) + " or less.");
            if (part.end > 0 && (part.start > 0.25 || part.end < p.dur - 0.25)) c.trim = { start: Math.max(0, part.start || 0), end: Math.min(p.dur, part.end) };
            return c.trim && c.trim.start > 0.3 ? probe(file, c.trim.start + 0.2).then(function (q) { if (q.thumb) p.thumb = q.thumb; return c; }) : c;
          });
        }).then(function (c) {
          var len = c.trim ? c.trim.end - c.trim.start : p.dur;
          // Too big to send as it is and this phone can't make it smaller: a trim sent as times doesn't shrink the file.
          if (c.size > MAX_BYTES && !shrink) throw new Error("That video is " + mb(c.size) + " MB; " + mb(MAX_BYTES) + " MB at most. Film in 1080p rather than 4K, then add it again.");
          var rec = { vid: vid, link: cfg.link, ex: info.ex, name: String(info.name || "").slice(0, 60), wk: info.wk || "", size: c.size, mime: mime, gen: 0,
            dur: isFinite(len) ? Math.round(len * 10) / 10 : "", full: isFinite(p.dur) ? Math.round(p.dur * 10) / 10 : "", trim: c.trim || null,
            thumb: p.thumb, have: 0, state: shrink ? "shrink" : "wait", tries: 0, at: new Date().toISOString() };
          if (shrink && N) rec.nat = natTok; else letGo();
          return putRec(rec).then(function () { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); setTimeout(shrink ? kickShrink : kick, 0); return metas[rec.vid]; });
        }).catch(function (e) { delPieces(vid); throw e; });
      }).catch(function (e) { letGo(); throw e; });
    }

    // --- Shrinking, one video at a time, while the app is in front (it needs the phone's video encoder) ----------------
    function kickShrink() {
      clearTimeout(shrinkTimer);
      if (shrinking || document.hidden) return;
      ready.then(allRecs).then(function (list) {
        if (shrinking || document.hidden) return;
        var rec = (list || []).filter(function (r) { return r.link === cfg.link && r.state === "shrink"; }).sort(function (a, b) { return a.at < b.at ? -1 : 1; })[0];
        if (!rec) return;
        // Prepared by the app (nativepick + Luke's link): started, or followed if it's already on it (page reloaded).
        if (rec.nat) {
          if (natHere()) return natShrink(rec);
          rec.nat = null;  // can't be: a record from the app read outside it. The page's own way.
        }
        var S = shrinker();
        // Two tries cut short (the app closed mid-way), or nothing here can shrink: send the original.
        if (!S || rec.tries >= 2) return shrunk(rec, null, null);
        rec.tries = (rec.tries || 0) + 1;  // counted before it starts, so a try the app's closing cut short still counts
        var ctl = window.AbortController ? new AbortController() : { signal: { aborted: false }, abort: function () { this.signal.aborted = true; } };
        shrinking = { vid: rec.vid, ctl: ctl };
        shrinkPct[rec.vid] = 0;
        putRec(rec).then(function () { return ensurePieces(rec); }).then(function () {
          return S.shrink(pieceFile(rec), { dur: rec.dur || 60, start: rec.trim ? rec.trim.start : 0, end: rec.trim ? rec.trim.end : 0, signal: ctl.signal, onProgress: function (p) {
            shrinkPct[rec.vid] = p; if (metas[rec.vid]) { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); }
          } });
        }).then(function (out) { shrunk(rec, out, null); }, function (e) { shrunk(rec, null, e || new Error("shrink")); });
      }).catch(function () { shrinking = null; });
    }
    // The shrink finished (out), failed (err), or is skipped (neither): the smaller file, else the original, goes up.
    function shrunk(rec, out, err) {
      var was = shrinking && shrinking.vid === rec.vid; if (was) shrinking = null;
      delete shrinkPct[rec.vid];
      return getRec(rec.vid).then(function (cur) {
        if (!cur || cur.state !== "shrink") return;  // taken off, or "send full size" meanwhile
        if (err && (err.code === "cancel" || err.hidden)) {  // stopped on purpose, or the app went to the background
          if (err.hidden) cur.tries = Math.max(0, (cur.tries || 1) - 1);  // that try doesn't count: start again in front
          return putRec(cur).then(function () { metas[cur.vid] = pub(cur); emit(metas[cur.vid]); });
        }
        if (err && window.console) console.warn("[form video] shrink failed, sending the original:", err.code || "", err.message);
        var smaller = out && out.blob && out.blob.size && out.blob.size < cur.size * 0.85, oldGen = cur.gen || 0;
        // The smaller copy goes in as the next gen of pieces; the record switches to it; then the original's pieces go.
        return (smaller ? writePieces(cur.vid, oldGen + 1, out.blob).then(function () { return true; }, function () { delPieces(cur.vid, oldGen + 1); return false; }) : Promise.resolve(false)).then(function (wrote) {
        if (wrote) {
          cur.shrunk = { from: cur.size, to: out.blob.size, path: out.path, audio: !!out.audio, w: out.w, h: out.h };
          cur.size = out.blob.size; cur.mime = "video/mp4"; cur.gen = oldGen + 1;
          if (cur.trim) { cur.shrunk.cut = cur.trim; cur.trim = null; }  // the file is the chosen part now: no times to send
        }
        out = null;  // the smaller copy is in IndexedDB now: let it go
        if (cur.size > MAX_BYTES) {
          cur.state = "error"; delPieces(cur.vid);
          cur.error = "That video is " + mb(cur.size) + " MB and this phone couldn't make it smaller; " + mb(MAX_BYTES) + " MB at most. Trim it, or film in 1080p, then add it again.";
        } else cur.state = "wait";
        return save(cur).then(function () { if (wrote) delPieces(cur.vid, oldGen); setTimeout(kick, 0); });
        });
      }).catch(function () {}).then(function () { setTimeout(kickShrink, 50); });
    }
    function full(vid) {  // "Send full size instead": stop shrinking this one and send it as it is
      return getRec(vid).then(function (rec) {
        if (!rec || rec.state !== "shrink" || rec.size > MAX_BYTES || rec.nat) return;  // the app may have told the script its size
        if (shrinking && shrinking.vid === vid) { try { shrinking.ctl.abort(); } catch (e) {} shrinking = null; }
        delete shrinkPct[vid]; rec.state = "wait";
        return save(rec).then(function () { setTimeout(kick, 0); setTimeout(kickShrink, 50); });
      }).catch(function () {});
    }

    function remove(vid) {
      var m = metas[vid];
      delete metas[vid];
      if (m) emit({ vid: vid, state: "removed" });
      if (shrinking && shrinking.vid === vid) { try { shrinking.ctl.abort(); } catch (e) {} }
      return getRec(vid).then(function (rec) {
        if (!rec) return;
        delPieces(vid);
        if (rec.nat || rec.natOut) {  // the app stops preparing it and forgets its copies; it may have told the script already
          if (window.HMFNativePrep) window.HMFNativePrep.cancel(vid);
          if (bgApi()) bgApi().cancel(vid);
          if (shrinking && shrinking.vid === vid) shrinking = null;
          rec.state = "cancel"; rec.nat = null; delete rec.natOut;
          return putRec(rec).then(kick);
        }
        // Google never saw it: only when no video_start was ever sent for it (25 Dec 2026: a record left at "wait", have 0
        // by a page that closed mid-upload had 2 pieces on Google, and ✕ didn't tell the script).
        if ((rec.state === "shrink" && !rec.started) || (rec.state === "wait" && !rec.have && !rec.started)) return delRec(vid);  // started in shrink: the app told the script, then gave up making it
        if (rec.bg && bgApi()) bgApi().cancel(vid);  // the app stops sending it too
        rec.state = "cancel"; delete rec.blob;  // tell the script (now, or once back online), then forget it
        return putRec(rec).then(kick);
      }).catch(function () {});
    }
    // true when every video of these still on its way is being sent by the app (so leaving the app doesn't pause it)
    function away(vids) {
      var any = false;
      var ok = (vids || []).every(function (v) { var m = metas[v]; if (!m || !(m.state === "shrink" || m.state === "wait" || m.state === "up")) return true; any = true; return !!m.bg; });
      return any && ok;
    }
    function pending(vids) { return (vids || []).some(function (v) { var m = metas[v]; return m && (m.state === "shrink" || m.state === "wait" || m.state === "up"); }); }
    function progress(vids) {  // pct: the videos' one number, averaged; 99 at most until every one is confirmed
      var sum = 0, n = 0, done = 0, sh = 0, shSum = 0;
      (vids || []).forEach(function (v) {
        var m = metas[v]; if (!m || m.state === "error") return; n++; sum += m.pct || 0;
        if (m.state === "shrink") { sh++; shSum += m.shrink || 0; }
        if (m.state === "done") done++;
      });
      return { pct: !n ? 100 : done === n ? 100 : Math.min(99, Math.round(sum / n)), n: n, done: done, shrinking: sh, shrinkPct: sh ? Math.round(shSum / sh) : 0 };
    }
    function later() { clearTimeout(retryTimer); retryTimer = setTimeout(kick, 20000); }
    function kick() {
      if (busy) return;
      ready.then(function () {
        if (busy || (cfg.online && !cfg.online())) return;
        allRecs().then(function (list) {
          // Handed to the app (bg): the app sends those; the page only follows them (bgCheck). While any is on its way the
          // page isn't idle, so onIdle (the outbox) waits for its "done" (onChange) instead of asking again at once.
          var B = bgApi(), bgOut = !!B && (list || []).some(function (r) { return r.link === cfg.link && r.bg && r.state === "up"; });
          list = (list || []).filter(function (r) { return r.link === cfg.link && (r.state === "cancel" || r.state === "wait" || r.state === "up") && !(B && r.bg && r.state === "up"); })
            .sort(function (a, b) { return (a.state === "cancel" ? 0 : 1) - (b.state === "cancel" ? 0 : 1) || (a.at < b.at ? -1 : 1); });
          var rec = list[0];
          if (!rec || busy) { if (!rec && cfg.onIdle && !shrinking && !bgOut) cfg.onIdle(); if (bgOut) bgWatch(); return; }
          busy = true;
          (rec.state === "cancel" ? cancelOne(rec) : uploadOne(rec)).then(function () { busy = false; kick(); }, function (e) {
            busy = false;
            if (e && e.network) { lanes = 1; quick = 0; return later(); }  // no connection: carry on when it's back (or in 20 s)
            if (rec.state !== "cancel") { if (rec.natOut && window.HMFNativePrep) window.HMFNativePrep.forget(rec.vid); delete rec.natOut; rec.state = "error"; rec.error = upErr(e); delete rec.blob; save(rec); delPieces(rec.vid); }
            else delRec(rec.vid);
            kick();
          });
        });
      });
    }
    function cancelOne(rec) {
      return cfg.post({ action: "video_cancel", vid: rec.vid }).then(function () { return delRec(rec.vid); });
    }
    function bad(reply, fallback) { var e = new Error((reply && reply.error) || fallback); e.permanent = true; return e; }
    // The pieces the script has: got (any order, 25 Dec 2026), else the first `have` (an older script).
    function gotFrom(reply, into) {
      if (reply && Array.isArray(reply.got)) reply.got.forEach(function (i) { into[i] = 1; });
      else if (reply && reply.have > 0) for (var i = 0; i < reply.have; i++) into[i] = 1;
    }
    function count(got) { var n = 0; for (var k in got) if (got[k]) n++; return n; }
    function uploadOne(rec) {
      if (rec.natOut) return natImport(rec).then(function () { return uploadPieces(rec); });
      return ensurePieces(rec).then(function () { return uploadPieces(rec); });
    }
    function uploadPieces(rec) {
      var start = { action: "video_start", vid: rec.vid, ex: rec.ex, name: rec.name, size: rec.size, mime: rec.mime, dur: rec.dur };
      if (rec.trim) { start.start_s = rec.trim.start; start.end_s = rec.trim.end; }  // the whole file goes; Tom's player shows this part
      rec.started = true;  // from now on ✕ always tells the script
      return putRec(rec).catch(function () {}).then(function () { return cfg.post(start); }).then(function (r) {
        // The script started this video again for a file of another size (script v37, restarted: true, got: []): whatever
        // the app still has queued for it belongs to the old file, so that goes first (its pieces are 4 MB too).
        if (r && r.ok && r.restarted && bgApi()) return bgApi().cancel(rec.vid).then(function () { return r; });
        return r;
      }).then(function (r) {
        if (!r || !r.ok) throw bad(r, "That video didn't upload.");
        var chunk = r.chunk || CHUNK, parts = Math.max(1, Math.ceil(rec.size / chunk)), got = {}, tries = {};
        // A script that answers got takes pieces in any order; an older one (no got) wants them one after another.
        var most = Array.isArray(r.got) ? LANES : 1;
        if (lanes > most) lanes = most;
        gotFrom(r, got);
        rec.have = count(got); rec.state = "up"; save(rec);
        // In the phone app on Luke's link (any-order script only): the app sends the pieces; if it can't take them, as before.
        if (bgUse() && Array.isArray(r.got) && !rec.bgOff) return handOff(rec, chunk, parts, got).then(function (handed) { return handed ? null : lanesUp(); });
        return lanesUp();
        function lanesUp() {
        if (rec.bg) { rec.bg = false; save(rec); }
        return new Promise(function (ok, no) {
          var active = 0, failed = null, want = [];
          for (var i = 0; i < parts; i++) if (!got[i]) want.push(i);
          function finish() {
            if (failed) return no(failed);
            if (!metas[rec.vid]) return ok();  // taken off while uploading: remove() tells the script
            cfg.post({ action: "video_done", vid: rec.vid }).then(function (d) {
              if (d && d.ok) { rec.state = "done"; rec.error = ""; return save(rec).then(function () { delPieces(rec.vid); ok(); }); }  // up: the phone keeps only the picture
              // The script is missing a piece (a reply lost on the way): send what it lacks, then ask again.
              if (d && (Array.isArray(d.got) || d.have != null) && !d.gone && (tries.done = (tries.done || 0) + 1) <= 3) {
                got = {}; gotFrom(d, got); want = [];
                for (var k = 0; k < parts; k++) if (!got[k]) want.push(k);
                if (want.length) return pump();
              }
              throw bad(d, "That video didn't upload.");
            }).catch(no);
          }
          function pump() {
            if (failed || !metas[rec.vid]) { if (!active) finish(); return; }
            if (!want.length) { if (!active) finish(); return; }
            while (active < lanes && want.length && !failed) send(want.shift());
          }
          function send(i) {
            active++;
            var t0 = Date.now(), slot = { abort: null };
            inflight.push(slot);
            readRange(rec, i * chunk, Math.min(rec.size, (i + 1) * chunk)).then(function (u) { return readB64(new Blob([u])); }).then(function (data) {
              if (failed) throw failed;
              var ctl = window.AbortController ? new AbortController() : null; slot.abort = ctl ? function () { ctl.abort(); } : null;
              (flight[rec.vid] = flight[rec.vid] || {})[i] = t0 = Date.now(); flightRec[rec.vid] = rec;
              return cfg.post({ action: "video_chunk", vid: rec.vid, i: i, data: webSafe(data) }, 120000, ctl ? ctl.signal : undefined);
            }).then(function (c) {
              active--; inflight.splice(inflight.indexOf(slot), 1); landed(rec.vid, i);
              if (c && c.ok) {
                var took = Date.now() - t0;
                pieceMs = pieceMs ? Math.round(pieceMs * 0.6 + took * 0.4) : took;  // how long pieces take now, for the creep
                got[i] = 1; gotFrom(c, got); rec.have = count(got); if (metas[rec.vid]) save(rec);  // never over a ✕ meanwhile
                if (took > 45000) { lanes = 1; quick = 0; }  // a slow piece: one at a time
                else if (took < 20000 && ++quick >= 2 && lanes < most) { lanes++; quick = 0; }  // quick ones: back up to 3
                return pump();
              }
              if (!c || c.gone || ((tries[i] = (tries[i] || 0) + 1) > 3)) { failed = failed || bad(c, "That video didn't upload."); return pump(); }
              lanes = 1; quick = 0;  // the script says that piece didn't come through: again, one at a time
              gotFrom(c, got); if (!got[i]) { want.push(i); want.sort(function (a, b) { return a - b; }); }  // lowest first
              return pump();
            }, function (e) {
              active--; var at = inflight.indexOf(slot); if (at >= 0) inflight.splice(at, 1); landed(rec.vid, i);
              failed = failed || e; pump();  // no connection (or read error): stop, the rest carry on next time
            });
          }
          pump();
        });
        }
      });
    }
    // --- The phone app sends it (bgupload.js; Luke-only, see the top) -------------------------------------------------
    function bgApi() { var B = cfg.bg; return B && typeof B.available === "function" && B.available() ? B : null; }
    function bgUse() { var B = bgApi(); return !!(B && typeof B.active === "function" && B.active()); }
    // Every missing piece, read and queued in the app one after another (as fast as the phone reads them, no network
    // wait), then video_done. → true once the app has them all (the record is then bg), false if the app couldn't take
    // them (the page sends it itself). A video lost on this phone still fails as before.
    function handOff(rec, chunk, parts, got) {
      var B = bgApi(), want = [], k = 0;
      for (var i = 0; i < parts; i++) if (!got[i]) want.push(i);
      function next() {
        if (!metas[rec.vid]) throw new Error("removed");
        if (k >= want.length) return;
        var j = want[k++];
        return readRange(rec, j * chunk, Math.min(rec.size, (j + 1) * chunk)).then(function (u) { return readB64(new Blob([u])); }).then(function (data) {
          return B.piece(rec.vid, j, { action: "video_chunk", vid: rec.vid, i: j, data: webSafe(data) });
        }).then(next);
      }
      return Promise.resolve().then(next).then(function () {
        if (!metas[rec.vid]) throw new Error("removed");
        return B.finish(rec.vid, { action: "video_done", vid: rec.vid });
      }).then(function () {
        if (!metas[rec.vid]) { B.cancel(rec.vid); return true; }  // ✕ meanwhile: remove() tells the script
        rec.bg = true; rec.bgBase = count(got);
        return save(rec).then(function () { bgWatch(); return true; });
      }, function (e) {
        B.cancel(rec.vid);
        if (!metas[rec.vid]) return true;
        if (e && e.lost) throw e;
        if (window.console) console.warn("[form video] the app couldn't take it, sending from the page:", e && e.message);
        rec.bgOff = true;  // this video goes the page's way from now on
        return false;
      });
    }
    var bgTimer = 0, bgUnlisten = null, bgBusy = {};
    // Follow the app while any video is with it: its events while the page is open, and a look every few seconds.
    function bgWatch() {
      var B = bgApi(); if (!B) return;
      if (!bgUnlisten) bgUnlisten = B.listen(function (e) { if (e && e.vid && metas[e.vid]) bgCheck(e.vid); });
      clearTimeout(bgTimer);
      bgTimer = setTimeout(bgAll, 4000);
    }
    function bgAll() {
      if (!bgApi()) return;
      clearTimeout(bgTimer);
      allRecs().then(function (list) {
        var out = (list || []).filter(function (r) { return r.link === cfg.link && r.bg && r.state === "up"; });
        return Promise.all(out.map(function (r) { return bgCheck(r.vid); })).then(function () {
          if (out.length && !document.hidden) bgWatch();
        });
      }).catch(function () {});
    }
    function bgCheck(vid) {
      var B = bgApi(); if (!B || bgBusy[vid]) return Promise.resolve();
      bgBusy[vid] = 1;
      return Promise.all([getRec(vid), B.status(vid)]).then(function (a) {
        var rec = a[0], st = a[1];
        if (!rec || !rec.bg || rec.state !== "up" || !metas[vid]) return;
        var parts = Math.max(1, Math.ceil(rec.size / CHUNK)), f = flight[vid] = flight[vid] || {};
        if (st.done) {  // the app's video_done was answered: up
          delete flight[vid]; delete flightRec[vid];
          rec.state = "done"; rec.error = ""; rec.bg = false; rec.have = parts;
          if (rec.natOut && window.HMFNativePrep) window.HMFNativePrep.forget(vid);
          delete rec.natOut;
          return save(rec).then(function () { delPieces(vid); B.forget(vid); });
        }
        if (st.failed.length || !st.total) {  // the app gave up on a piece (or no longer has them): the page sends the rest
          delete flight[vid]; delete flightRec[vid];
          return B.cancel(vid).then(function () {
            rec.bg = false; rec.bgOff = true;
            return save(rec).then(function () { setTimeout(kick, 0); });
          });
        }
        // Progress: what the script had before, plus what the app has sent since; pieces on their way creep forward.
        var have = Math.min(parts, (rec.bgBase || 0) + Object.keys(st.got).length), moved = have !== (rec.have || 0);
        if (!st.sending) { delete flight[vid]; delete flightRec[vid]; }
        else { flightRec[vid] = rec; if (moved || !f.s) f.s = Date.now(); }  // one creeping piece, restarted at each landed one
        if (moved) { rec.have = have; return save(rec); }
      }).catch(function () {}).then(function () { delete bgBusy[vid]; });
    }
    // --- The phone app prepares it (nativeprep.js; Luke-only, see the top) ---------------------------------------------
    function natHere() { var N = window.HMFNativePrep; return !!(N && typeof N.available === "function" && N.available() && bgApi()); }
    function natUse() { var N = window.HMFNativePrep; return bgUse() && N && typeof N.usable === "function" && N.usable() ? N : null; }
    function natShrink(rec) {
      var N = window.HMFNativePrep;
      shrinking = { vid: rec.vid, ctl: { abort: function () {} }, nat: true };  // ✕ cancels it in the app (remove())
      // The app keeps preparing while the page is away (Luke, 26 Dec 2026: back in the app it read "Preparing 0%" and then
      // jumped up): start from the last number the page saw, kept in the record, until the app answers.
      shrinkPct[rec.vid] = Math.max(shrinkPct[rec.vid] || 0, rec.natPct || 0);
      N.run(rec.vid, { token: rec.nat.token, path: rec.nat.path, start: rec.trim ? rec.trim.start : 0, end: rec.trim ? rec.trim.end : 0,
        // video_start as uploadPieces sends it after the page's own preparing (the size is the made copy's; no trim times)
        startFields: { action: "video_start", vid: rec.vid, ex: rec.ex, name: rec.name, size: "", mime: "video/mp4", dur: rec.dur },
        onProgress: function (p) {
          p = Math.max(p, shrinkPct[rec.vid] || 0); shrinkPct[rec.vid] = p;
          if (metas[rec.vid]) { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); }
          if (p - (rec.natPct || 0) >= 5) { rec.natPct = p;  // kept every 5 points, only while it's still being prepared
            getRec(rec.vid).then(function (cur) { if (cur && cur.state === "shrink" && cur.nat) { cur.natPct = p; return putRec(cur); } }).catch(function () {}); }
        }
      }).then(function (st) { return natDone(rec, st); }, function (e) { return natDone(rec, { state: "failed", stage: "export", error: e && e.message }); });
    }
    function natDone(rec, st) {
      if (shrinking && shrinking.vid === rec.vid) shrinking = null;
      var N = window.HMFNativePrep;
      return getRec(rec.vid).then(function (cur) {
        if (!cur || cur.state !== "shrink" || !cur.nat) return;  // taken off meanwhile: remove() told the app and the script
        delete shrinkPct[cur.vid];
        if (st.state === "handed" || (st.state === "failed" && st.stage === "start" && st.size > 0)) {
          // The made copy is the video now. Its bytes stay in the app (rec.natOut) until the page needs them; the original's
          // pieces go (the script has, or will have, the made copy's size).
          var oldGen = cur.gen || 0;
          cur.shrunk = { from: cur.size, to: st.size, path: "app", audio: !!st.audio, w: st.width, h: st.height };
          if (cur.trim) { cur.shrunk.cut = cur.trim; cur.trim = null; }
          cur.size = st.size; cur.mime = "video/mp4"; cur.gen = oldGen + 1; cur.natOut = true; cur.nat = null;
          if (st.started) cur.started = true;
          if (st.state === "handed") {  // the app's uploader has every missing piece and video_done
            cur.state = "up"; cur.bg = true; cur.bgBase = (st.got || []).length; cur.have = cur.bgBase;
            return save(cur).then(function () { delPieces(cur.vid, oldGen); bgWatch(); });
          }
          if (window.console) console.warn("[form video] the app made it but couldn't start sending it, the page sends it:", st.error);
          if (cur.size > MAX_BYTES) { cur.state = "error"; cur.error = "That video is " + mb(cur.size) + " MB; " + mb(MAX_BYTES) + " MB at most. Trim it, then add it again."; N.forget(cur.vid); delete cur.natOut; }
          else cur.state = "wait";
          return save(cur).then(function () { delPieces(cur.vid, oldGen); setTimeout(kick, 0); });
        }
        cur.nat = null; delete cur.natPct;
        if (st.started) cur.started = true;  // the app told the script about its copy: ✕ must tell the script too
        if (N) N.forget(cur.vid);
        if (st.stage === "nogain") return putRec(cur).then(function () { return shrunk(cur, null, null); });  // the original as it is
        if (window.console) console.warn("[form video] the app couldn't prepare it, the page does:", st.error);
        return putRec(cur).then(function () { metas[cur.vid] = pub(cur); emit(metas[cur.vid]); });
      }).catch(function () {}).then(function () { setTimeout(kickShrink, 50); });
    }
    // The made copy from the app into this phone's pieces (as the page's own preparing leaves it), before the page sends it.
    function natImport(rec) {
      var N = window.HMFNativePrep;
      if (!N || !N.available()) return Promise.reject(lost());
      delPieces(rec.vid, rec.gen);
      return N.pieces(rec.vid, rec.size, PIECE, function (i, buf) { return putPiece(rec.vid, rec.gen, i, buf); }).then(function () {
        delete rec.natOut;
        return putRec(rec).then(function () { N.forget(rec.vid); });
      }, function () { delPieces(rec.vid, rec.gen); throw lost(); });
    }
    // Back in front (screen unlocked, app reopened): shrinking and uploads carry on at once, not after the next timer.
    // A piece that was on its way while the phone slept for a while is sent again (its request may never answer).
    var hiddenAt = 0;
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 20000) inflight.slice().forEach(function (s) { if (s.abort) try { s.abort(); } catch (e) {} });
      hiddenAt = 0;
      setTimeout(kickShrink, 300);
      setTimeout(kick, 1500);  // after the page's own check has marked it online again
      setTimeout(bgAll, 500);  // what the app sent meanwhile (nothing to do outside the app)
    });
    if (cfg.online) window.addEventListener("online", function () { setTimeout(kick, 1000); });
    if (cfg.online) setInterval(function () { if (!busy && cfg.online()) kick(); }, 60000);  // the page marks itself online again on any answer
    setTimeout(kick, 0);
    setTimeout(kickShrink, 0);
    return { add: add, remove: remove, full: full, meta: function (vid) { return metas[vid] || null; }, pending: pending, progress: progress, away: away,
      onChange: function (f) { subs.push(f); }, kick: function () { kick(); kickShrink(); }, ready: ready, limits: LIM, setLimits: setLimits };
  };
  // The account was deleted (or the link closed): forget every video this phone kept for that link.
  window.HMFVideo.wipe = function (link) {
    allRecs().then(function (list) { (list || []).forEach(function (r) { if (r.link === link) { if ((r.nat || r.natOut) && window.HMFNativePrep) window.HMFNativePrep.cancel(r.vid); delRec(r.vid); delPieces(r.vid); } }); }).catch(function () {});
  };
})();
