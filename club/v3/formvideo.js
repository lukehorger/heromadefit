// Form-check videos (Luke, 25 Dec 2026: "a feature for the one-on-one clients where they can upload one or multiple
// videos to the exercise to include in the workout report to share with Tom that he can provide form check feedback on").
// Totally optional (Luke, 25 Dec 2026): nobody has to film themselves; it's there if they want Tom's form feedback.
//
// Only for Tom's 1:1 clients: the page turns this on only when the script's result says form_videos (one of Tom's
// listed clients with his training plan; never free members, friend links, test phones or held sign-ups).
//
//   var fv = HMFVideo({ post(fields, waitMs) → Promise<reply>, link, limits, online() → bool, onIdle() });
//   fv.add(file, {ex, name, wk}) → Promise<meta>       checks it (type, size, length), keeps it on this phone, uploads
//   fv.remove(vid)                                    off the report, off this phone, and off Google (for good)
//   fv.meta(vid) → {vid, state, have, parts, thumb, dur, size, error} or null      (state: wait, up, done, error)
//   fv.pending(vids) → true while any of them still has to upload
//   fv.progress(vids) → {pct, n, done}                fv.onChange(fn(meta))      fv.kick()  (start or carry on)
//
// The phone keeps each video in IndexedDB (not localStorage: videos are far too big for it) until it has gone up, then
// drops the video and keeps a small picture of it. Uploads go in pieces (the script's chunk, 4 MiB) one after another,
// each retried; with no connection they wait and carry on from the last piece once it's back. No transcoding on the
// phone: the limits (60 seconds, 100 MB) keep them small enough, and iPhones already shrink a video picked from Photos.
(function () {
  var DB_NAME = "hmf-form-videos", STORE = "videos", KEEP_DAYS = 35;
  var EXT = { mp4: "video/mp4", m4v: "video/x-m4v", mov: "video/quicktime", qt: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp" };
  var OK_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v", "video/3gpp"];
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("This phone can't keep videos for later."));
      var rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore(STORE, { keyPath: "vid" }); };
      rq.onsuccess = function () { ok(rq.result); };
      rq.onerror = function () { no(rq.error || new Error("no database")); };
    });
    return dbp;
  }
  function store(mode, fn) {
    return db().then(function (d) { return new Promise(function (ok, no) {
      var t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s);
      t.oncomplete = function () { ok(out && "result" in out ? out.result : out); };
      t.onerror = t.onabort = function () { no(t.error || new Error("storage")); };
    }); });
  }
  // This visit's own copies of the videos (25 Dec 2026), so an upload never depends on reading them back.
  var held = {};
  // The picked file's bytes, read now in 8 MB pieces, as a Blob of our own.
  function copyBytes(file, mime) {
    var STEP = 8388608, parts = [], i = 0;
    function piece(b) {
      if (b.arrayBuffer) return b.arrayBuffer();
      return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.readAsArrayBuffer(b); });
    }
    function next() {
      if (i >= file.size) return Promise.resolve(new Blob(parts, { type: mime }));
      var end = Math.min(file.size, i + STEP);
      return piece(file.slice(i, end)).then(function (buf) { parts.push(buf); i = end; return next(); });
    }
    return next();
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
  function probe(file) {
    return new Promise(function (ok) {
      var url = URL.createObjectURL(file), v = document.createElement("video"), done = false, dur = NaN;
      function end(thumb) { if (done) return; done = true; clearTimeout(timer); try { v.removeAttribute("src"); v.load(); } catch (e) {} URL.revokeObjectURL(url); ok({ dur: dur, thumb: thumb || "" }); }
      var timer = setTimeout(function () { end(""); }, 8000);
      v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "metadata";
      v.onloadedmetadata = function () {
        dur = isFinite(v.duration) ? v.duration : NaN;
        try { v.currentTime = Math.min(0.5, (isFinite(v.duration) ? v.duration : 1) / 2); } catch (e) { end(""); }
      };
      v.onseeked = function () {
        try {
          var w = 120, hh = Math.round(w * (v.videoHeight || 160) / (v.videoWidth || 120)), c = document.createElement("canvas");
          c.width = w; c.height = Math.max(60, Math.min(240, hh));
          c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
          end(c.toDataURL("image/jpeg", 0.7));
        } catch (e) { end(""); }
      };
      v.onerror = function () { end(""); };
      v.src = url;
    });
  }
  function readB64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""); ok(s.slice(s.indexOf(",") + 1)); };
      r.onerror = function () { no(r.error || new Error("read")); };
      r.readAsDataURL(blob);
    });
  }

  window.HMFVideo = function (cfg) {
    var L, CHUNK, MAX_BYTES, MAX_S, LIM = {};
    // The limits can change after the page loaded (a saved copy's, then the script's): setLimits keeps them current, and
    // the page's limits object (LIM) is updated in place (25 Dec 2026: a 108 MB clip met the old 100 MB limit).
    function setLimits(l) {
      L = l || {}; CHUNK = L.chunk || 4194304; MAX_BYTES = L.max_bytes || 104857600; MAX_S = L.max_seconds || 60;
      LIM.perEx = L.per_exercise || 3; LIM.perReport = L.per_report || 6; LIM.maxS = MAX_S; LIM.maxMb = mb(MAX_BYTES); LIM.keepDays = L.keep_days || 30;
    }
    setLimits(cfg.limits);
    var metas = {}, subs = [], busy = false, retryTimer = 0, ready = null;
    function emit(m) { subs.forEach(function (f) { try { f(m); } catch (e) {} }); }
    function pub(rec) {  // what the page sees: never the video itself
      return { vid: rec.vid, ex: rec.ex, name: rec.name, wk: rec.wk, state: rec.state, have: rec.have || 0, size: rec.size, dur: rec.dur,
        parts: Math.max(1, Math.ceil(rec.size / CHUNK)), thumb: rec.thumb || "", error: rec.error || "", at: rec.at };
    }
    function save(rec) { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); return putRec(rec).catch(function () {}); }
    // What this phone still holds for this link. Old ones (sent and done long ago) are tidied away.
    ready = allRecs().then(function (list) {
      var cut = Date.now() - KEEP_DAYS * 86400000;
      (list || []).forEach(function (rec) {
        if (rec.link !== cfg.link) return;
        if (rec.state === "done" && Date.parse(rec.at) < cut) { delRec(rec.vid); return; }
        metas[rec.vid] = pub(rec);
      });
    }).catch(function () {});

    function add(file, info) {
      if (!file) return Promise.reject(new Error("No video picked."));
      var mime = mimeOf(file);
      if (!mime) return Promise.reject(new Error("That file isn't a video this can take (MP4, MOV or WebM)."));
      if (file.size > MAX_BYTES) return Promise.reject(new Error("That video is " + mb(file.size) + " MB; " + mb(MAX_BYTES) + " MB at most. Trim it, or film in 1080p rather than 4K, then add it again."));
      if (!file.size) return Promise.reject(new Error("That video is empty. Try another."));
      return probe(file).then(function (p) {
        if (p.dur > MAX_S + 0.5) throw new Error("That video is " + Math.round(p.dur) + " seconds; " + MAX_S + " at most. Trim it in your Photos app, then add it again.");
        // Copy the bytes now (Luke, 25 Dec 2026: "! Failed · The object can not be found here."): on an iPhone the picked
        // video is a temporary file that iOS can drop soon after, and a stored reference to it then can't be read.
        return copyBytes(file, mime).then(function (blob) {
        var rec = { vid: newVid(), link: cfg.link, ex: info.ex, name: String(info.name || "").slice(0, 60), wk: info.wk || "", size: blob.size, mime: mime,
          dur: isFinite(p.dur) ? Math.round(p.dur * 10) / 10 : "", thumb: p.thumb, blob: blob, have: 0, state: "wait", at: new Date().toISOString() };
        held[rec.vid] = blob;
        return putRec(rec).then(function () { metas[rec.vid] = pub(rec); emit(metas[rec.vid]); setTimeout(kick, 0); return metas[rec.vid]; },
          function () { throw new Error("This phone has no room to keep that video. Free some space and try again."); });
        }, function () { throw new Error("Couldn't read that video from your phone. Try adding it again, or save it to Photos first."); });
      });
    }
    function remove(vid) {
      var m = metas[vid];
      delete metas[vid];
      if (m) emit({ vid: vid, state: "removed" });
      return getRec(vid).then(function (rec) {
        if (!rec) return;
        if (rec.state === "wait" && !rec.have) return delRec(vid);  // Google never saw it
        rec.state = "cancel"; rec.blob = null; delete held[rec.vid];  // tell the script (now, or once back online), then forget it
        return putRec(rec).then(kick);
      }).catch(function () {});
    }
    function pending(vids) { return (vids || []).some(function (v) { var m = metas[v]; return m && (m.state === "wait" || m.state === "up"); }); }
    function progress(vids) {
      var tot = 0, got = 0, n = 0, done = 0;
      (vids || []).forEach(function (v) { var m = metas[v]; if (!m || m.state === "error") return; n++; tot += m.parts; got += m.state === "done" ? m.parts : m.have; if (m.state === "done") done++; });
      return { pct: tot ? Math.round(got * 100 / tot) : 100, n: n, done: done };
    }
    function later() { clearTimeout(retryTimer); retryTimer = setTimeout(kick, 20000); }
    function kick() {
      if (busy) return;
      ready.then(function () {
        if (busy || (cfg.online && !cfg.online())) return;
        allRecs().then(function (list) {
          list = (list || []).filter(function (r) { return r.link === cfg.link && (r.state === "cancel" || r.state === "wait" || r.state === "up"); })
            .sort(function (a, b) { return (a.state === "cancel" ? 0 : 1) - (b.state === "cancel" ? 0 : 1) || (a.at < b.at ? -1 : 1); });
          var rec = list[0];
          if (!rec || busy) { if (!rec && cfg.onIdle) cfg.onIdle(); return; }
          busy = true;
          (rec.state === "cancel" ? cancelOne(rec) : uploadOne(rec)).then(function () { busy = false; kick(); }, function (e) {
            busy = false;
            if (e && e.network) return later();  // no connection: carry on when it's back (or in 20 s)
            if (rec.state !== "cancel") { rec.state = "error"; rec.error = (e && e.message) || "That video didn't upload."; rec.blob = null; save(rec); }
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
    function uploadOne(rec) {
      if (held[rec.vid]) rec.blob = held[rec.vid];
      if (!rec.blob) return Promise.reject(bad(null, "This video isn't on this phone any more. Add it again."));
      var tries = 0;
      return cfg.post({ action: "video_start", vid: rec.vid, ex: rec.ex, name: rec.name, size: rec.size, mime: rec.mime, dur: rec.dur }).then(function (r) {
        if (!r || !r.ok) throw bad(r, "That video didn't upload.");
        var chunk = r.chunk || CHUNK, parts = Math.max(1, Math.ceil(rec.size / chunk));
        rec.have = r.have || 0; rec.state = "up"; save(rec);
        function next() {
          if (!metas[rec.vid]) return Promise.resolve();  // taken off while uploading: remove() tells the script
          if (rec.have >= parts) return cfg.post({ action: "video_done", vid: rec.vid }).then(function (d) {
            if (!d || !d.ok) throw bad(d, "That video didn't upload.");
            rec.state = "done"; rec.blob = null; delete held[rec.vid]; rec.error = ""; return save(rec);  // up: the phone keeps only the picture
          });
          var i = rec.have;
          return readB64(rec.blob.slice(i * chunk, Math.min(rec.size, (i + 1) * chunk))).then(function (data) {
            return cfg.post({ action: "video_chunk", vid: rec.vid, i: i, data: data }, 120000);
          }).then(function (c) {
            if (c && c.ok) { tries = 0; rec.have = c.have; save(rec); return next(); }
            if (!c || c.gone || c.have == null || ++tries > 3) throw bad(c, "That video didn't upload.");
            rec.have = c.have; return next();  // the script says where it is: carry on from there
          });
        }
        return next();
      });
    }
    if (cfg.online) window.addEventListener("online", function () { setTimeout(kick, 1000); });
    if (cfg.online) setInterval(function () { if (!busy && cfg.online()) kick(); }, 60000);  // the page marks itself online again on any answer
    setTimeout(kick, 0);
    return { add: add, remove: remove, meta: function (vid) { return metas[vid] || null; }, pending: pending, progress: progress,
      onChange: function (f) { subs.push(f); }, kick: kick, ready: ready, limits: LIM, setLimits: setLimits };
  };
  // The account was deleted (or the link closed): forget every video this phone kept for that link.
  window.HMFVideo.wipe = function (link) {
    allRecs().then(function (list) { (list || []).forEach(function (r) { if (r.link === link) delRec(r.vid); }); }).catch(function () {});
  };
})();
