// Shrinks a form-check video on the phone before it's sent (Luke, 25 Dec 2026, after a 60 s iPhone 4K clip came to
// 108 MB: "Can we build a compressor into the app for cases like these?"). Tom's videos live in Luke's Google Drive and
// go up on gym signal, so a smaller file matters more than a perfect one.
//
//   HMFShrink.can()                       → { codecs, recorder }   which ways this phone has (quick, no work)
//   HMFShrink.need(file, {w, h})          → true for a video worth shrinking (over 25 MB, or bigger than 1080p)
//   HMFShrink.shrink(file, {dur, start, end, onProgress(pct), signal}) → Promise<{ blob, mime, w, h, path, audio }>
//                                         start/end (seconds, 25 Dec 2026, trim): only that part is decoded and kept
//                                         file: a File/Blob, or anything with size, type, slice(a, b).arrayBuffer() and
//                                         toBlob() (formvideo.js's IndexedDB pieces, 25 Dec 2026)
//
// What it makes: an MP4 (H.264, at most 1280 × 720, portrait or landscape as filmed, ~2.5 Mbps, at most 30 frames a
// second) that Safari on Tom's iPhone or Mac and Chrome both play. About 19-21 MB for 60 seconds.
//
// Two ways, tried in order; if both fail (or time out) the caller sends the original as before, so nobody is blocked:
// 1. WebCodecs (iPhone/iPad iOS 16.4+, Mac Safari 16.4+, Chrome/Android 94+): this file reads the MP4/MOV itself (no
//    library), decodes each frame with the phone's video decoder (H.264 or HEVC), draws it smaller on a canvas, encodes
//    it with the phone's H.264 encoder and writes the MP4 itself (moov first, so it plays at once). Frames are streamed
//    a few at a time (an older iPhone never holds more than ~6 decoded frames), and it runs faster than real time. The
//    sound is copied across untouched (AAC, as phones record it): nothing is re-encoded, so it costs ~1 MB a minute and
//    can't fail on phones without an audio encoder. Rotation (an iPhone's portrait flag) is kept the same way.
// 2. A canvas + MediaRecorder (real time: a 60 s clip takes ~60 s), only where it records H.264 MP4 (Safari 14.5+,
//    Chrome 126+). It plays the video muted and records the canvas, so this way the video has NO sound (form checks
//    don't need it; capturing sound would need the page to play it aloud). Never WebM: Tom's Safari can't play VP8/VP9.
//
// Nothing leaves the phone here: no library from a CDN, no upload; the original stays untouched (the caller decides).
(function () {
  "use strict";
  var LONG = 1280, SHORT = 720, VBR = 2500000, FPS = 30, KEY_S = 2, NEED_BYTES = 25 * 1024 * 1024;

  function fail(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  // --- Reading MP4 / MOV boxes -------------------------------------------------------------------------------------
  function s4(u, o) { return String.fromCharCode(u[o], u[o + 1], u[o + 2], u[o + 3]); }
  function u32(u, o) { return (u[o] * 16777216) + ((u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]); }
  function u16(u, o) { return (u[o] << 8) | u[o + 1]; }
  function u64(u, o) { return u32(u, o) * 4294967296 + u32(u, o + 4); }
  function kids(u, start, end) {
    var out = [], o = start;
    while (o + 8 <= end) {
      var size = u32(u, o), hdr = 8;
      if (size === 1) { size = u64(u, o + 8); hdr = 16; } else if (size === 0) size = end - o;
      if (size < hdr || o + size > end) break;
      out.push({ type: s4(u, o + 4), start: o, body: o + hdr, end: o + size });
      o += size;
    }
    return out;
  }
  function child(u, box, type) { return box ? kids(u, box.body, box.end).filter(function (b) { return b.type === type; })[0] || null : null; }
  function path(u, box, types) { for (var i = 0; i < types.length && box; i++) box = child(u, box, types[i]); return box; }

  // The top-level boxes, read a few bytes at a time (the file can be hundreds of MB), then the whole moov.
  function readMoov(file) {
    function at(off) {
      if (off + 8 > file.size) return Promise.resolve(null);
      return file.slice(off, Math.min(file.size, off + 16)).arrayBuffer().then(function (b) {
        var u = new Uint8Array(b), size = u32(u, 0), hdr = 8;
        if (size === 1) { size = u64(u, 8); hdr = 16; } else if (size === 0) size = file.size - off;
        if (size < hdr) return null;
        if (s4(u, 4) === "moov") {
          if (size > 64 * 1048576) throw fail("unsupported", "moov too big");
          return file.slice(off, off + size).arrayBuffer().then(function (m) { var mu = new Uint8Array(m); return { u: mu, box: { type: "moov", start: 0, body: hdr, end: mu.length } }; });
        }
        if (s4(u, 4) === "moof") throw fail("unsupported", "fragmented");
        return at(off + size);
      });
    }
    return at(0).then(function (m) { if (!m) throw fail("unsupported", "no moov"); return m; });
  }

  function table(u, stbl) {
    var sz = child(u, stbl, "stsz"), co = child(u, stbl, "stco"), co64 = child(u, stbl, "co64"), sc = child(u, stbl, "stsc"), tt = child(u, stbl, "stts");
    if (!sz || !(co || co64) || !sc || !tt) throw fail("unsupported", "sample table");
    var n = u32(u, sz.body + 8), fixed = u32(u, sz.body + 4);
    if (!n) throw fail("unsupported", "no samples");
    var size = new Uint32Array(n), off = new Float64Array(n), dts = new Float64Array(n), cts = new Float64Array(n), key = new Uint8Array(n), i, j, k;
    for (i = 0; i < n; i++) size[i] = fixed || u32(u, sz.body + 12 + 4 * i);
    var nc = co ? u32(u, co.body + 4) : u32(u, co64.body + 4), chunkOff = function (c) { return co ? u32(u, co.body + 8 + 4 * c) : u64(u, co64.body + 8 + 8 * c); };
    var ne = u32(u, sc.body + 4), s = 0;
    for (k = 0; k < ne && s < n; k++) {
      var first = u32(u, sc.body + 8 + 12 * k) - 1, per = u32(u, sc.body + 12 + 12 * k), last = k + 1 < ne ? u32(u, sc.body + 8 + 12 * (k + 1)) - 1 : nc;
      for (var c = first; c < last && s < n; c++) { var o = chunkOff(c); for (j = 0; j < per && s < n; j++) { off[s] = o; o += size[s]; s++; } }
    }
    if (s < n) throw fail("unsupported", "chunk table");
    var t = 0; s = 0;
    for (k = 0, ne = u32(u, tt.body + 4); k < ne; k++) { var cnt = u32(u, tt.body + 8 + 8 * k), d = u32(u, tt.body + 12 + 8 * k); for (j = 0; j < cnt && s < n; j++) { dts[s++] = t; t += d; } }
    for (; s < n; s++) dts[s] = t;
    var ct = child(u, stbl, "ctts");
    for (i = 0; i < n; i++) cts[i] = dts[i];
    if (ct) { s = 0; for (k = 0, ne = u32(u, ct.body + 4); k < ne; k++) { var cc = u32(u, ct.body + 8 + 8 * k), co_ = u32(u, ct.body + 12 + 8 * k) | 0; for (j = 0; j < cc && s < n; j++) cts[s] = dts[s++] + co_; } }
    var ss = child(u, stbl, "stss");
    if (ss) { for (k = 0, ne = u32(u, ss.body + 4); k < ne; k++) { var x = u32(u, ss.body + 8 + 4 * k) - 1; if (x >= 0 && x < n) key[x] = 1; } } else key.fill(1);
    return { n: n, size: size, off: off, dts: dts, cts: cts, key: key, end: t };
  }

  function hex2(b) { return ("0" + b.toString(16)).slice(-2); }
  function hevcCodec(type, c) {  // ISO/IEC 14496-15 annex E: hvc1.1.6.L120.B0
    var space = c[1] >> 6, tier = (c[1] >> 5) & 1, prof = c[1] & 31, flags = u32(c, 2), rev = 0;
    for (var i = 0; i < 32; i++) { rev = (rev << 1) | (flags & 1); flags >>>= 1; }
    var cons = [], last = -1;
    for (i = 0; i < 6; i++) { cons.push(c[6 + i].toString(16).toUpperCase()); if (c[6 + i]) last = i; }
    return type + "." + ["", "A", "B", "C"][space] + prof + "." + (rev >>> 0).toString(16).toUpperCase() + "." + (tier ? "H" : "L") + c[12] + (last >= 0 ? "." + cons.slice(0, last + 1).join(".") : "");
  }

  function track(u, trak) {
    var hd = path(u, trak, ["mdia", "hdlr"]), md = path(u, trak, ["mdia", "mdhd"]), th = child(u, trak, "tkhd"), stbl = path(u, trak, ["mdia", "minf", "stbl"]);
    if (!hd || !md || !th || !stbl) return null;
    var kind = s4(u, hd.body + 8), mv = u[md.body], ts = u32(u, md.body + (mv === 1 ? 20 : 12));
    var stsd = child(u, stbl, "stsd"), entry = stsd ? kids(u, stsd.body + 8, stsd.end)[0] : null;
    if (!entry || !ts) return null;
    var tv = u[th.body], mo = th.body + (tv === 1 ? 52 : 40), matrix = [];
    for (var i = 0; i < 9; i++) matrix.push(u32(u, mo + 4 * i) | 0);
    var t = { kind: kind, ts: ts, type: entry.type, matrix: matrix, stbl: stbl };
    if (kind === "vide") {
      t.w = u16(u, entry.body + 24); t.h = u16(u, entry.body + 26);
      var subs = kids(u, entry.body + 78, entry.end), cfg;
      if (/^avc[13]$/.test(entry.type) && (cfg = subs.filter(function (b) { return b.type === "avcC"; })[0])) {
        t.desc = u.slice(cfg.body, cfg.end); t.codec = "avc1." + hex2(t.desc[1]) + hex2(t.desc[2]) + hex2(t.desc[3]);
      } else if (/^(hvc1|hev1)$/.test(entry.type) && (cfg = subs.filter(function (b) { return b.type === "hvcC"; })[0])) {
        t.desc = u.slice(cfg.body, cfg.end); t.codec = hevcCodec(entry.type, t.desc);
      } else return null;
    } else if (kind === "soun") {
      if (entry.type !== "mp4a") return null;  // AAC only: copied across as it is
      var ver = u16(u, entry.body + 8), from = entry.body + 28 + (ver === 1 ? 16 : ver === 2 ? 36 : 0), esds = null;
      kids(u, from, entry.end).forEach(function (b) {
        if (b.type === "esds") esds = esds || b;
        if (b.type === "wave") kids(u, b.body, b.end).forEach(function (w) { if (w.type === "esds") esds = esds || w; });
      });
      if (!esds) return null;
      t.esds = u.slice(esds.start, esds.end); t.channels = u16(u, entry.body + 16) || 2;
      t.rate = ver === 2 || u32(u, entry.body + 24) >>> 16 === 0 ? ts : u32(u, entry.body + 24) >>> 16;
    } else return null;
    return t;
  }

  function demux(file) {
    return readMoov(file).then(function (m) {
      var out = { video: null, audio: null };
      kids(m.u, m.box.body, m.box.end).forEach(function (b) {
        if (b.type !== "trak") return;
        var t = track(m.u, b);
        if (!t) return;
        if (t.kind === "vide" && !out.video) out.video = t;
        if (t.kind === "soun" && !out.audio) out.audio = t;
      });
      if (!out.video) throw fail("unsupported", "no video track this can read");
      out.video.tab = table(m.u, out.video.stbl);
      if (out.audio) { try { out.audio.tab = table(m.u, out.audio.stbl); } catch (e) { out.audio = null; } }
      return out;
    });
  }

  // Reads samples through a 4 MiB window (samples come in file order, so most reads are already in memory).
  function reader(file) {
    var start = 0, buf = null;
    return function (off, size) {
      if (buf && off >= start && off + size <= start + buf.length) return Promise.resolve(buf.subarray(off - start, off - start + size));
      return file.slice(off, Math.min(file.size, off + Math.max(size, 4194304))).arrayBuffer().then(function (b) {
        buf = new Uint8Array(b); start = off;
        if (buf.length < size) throw fail("unsupported", "short file");
        return buf.subarray(0, size);
      });
    };
  }

  // --- Writing the MP4 ---------------------------------------------------------------------------------------------
  function cat(parts) {
    var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length;
    var out = new Uint8Array(n), o = 0; for (i = 0; i < parts.length; i++) { out.set(parts[i], o); o += parts[i].length; }
    return out;
  }
  function b32(v) { v = v >>> 0; return new Uint8Array([v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]); }
  function b16(v) { return new Uint8Array([(v >>> 8) & 255, v & 255]); }
  function txt(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function zeros(n) { return new Uint8Array(n); }
  function box(type, parts) { var body = cat(parts); return cat([b32(body.length + 8), txt(type), body]); }
  function full(type, v, flags, parts) { return box(type, [new Uint8Array([v, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255])].concat(parts)); }
  function ints(list) { var u = new Uint8Array(list.length * 4); for (var i = 0; i < list.length; i++) u.set(b32(list[i]), i * 4); return u; }
  function runs(vals) { var out = []; for (var i = 0; i < vals.length; i++) { if (out.length && out[out.length - 1][1] === vals[i]) out[out.length - 1][0]++; else out.push([1, vals[i]]); } return out; }
  function runBox(type, vals) { var r = runs(vals), flat = []; r.forEach(function (x) { flat.push(x[0], x[1]); }); return full(type, 0, 0, [b32(r.length), ints(flat)]); }
  var IDENT = [65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824];

  // tr: { id, kind, ts, w, h, matrix, entry (sample entry box), dur (in ts), deltas[], ctts[]|null, keys[]|null,
  //       sizes[], offs[], shift }
  function trakBox(tr, movieDur) {
    var vid = tr.kind === "vide";
    var tk = full("tkhd", 0, 3, [b32(0), b32(0), b32(tr.id), b32(0), b32(movieDur), zeros(8), b16(0), b16(0), b16(vid ? 0 : 0x0100), b16(0),
      ints(tr.matrix || IDENT), b32(vid ? tr.w * 65536 : 0), b32(vid ? tr.h * 65536 : 0)]);
    var edts = tr.shift ? box("edts", [full("elst", 0, 0, [b32(1), b32(movieDur), b32(tr.shift), b16(1), b16(0)])]) : null;
    var stbl = box("stbl", [full("stsd", 0, 0, [b32(1), tr.entry]), runBox("stts", tr.deltas)]
      .concat(tr.ctts ? [runBox("ctts", tr.ctts)] : [], tr.keys ? [full("stss", 0, 0, [b32(tr.keys.length), ints(tr.keys)])] : [],
        [full("stsc", 0, 0, [b32(1), b32(1), b32(1), b32(1)]), full("stsz", 0, 0, [b32(0), b32(tr.sizes.length), ints(tr.sizes)]),
          full("stco", 0, 0, [b32(tr.offs.length), ints(tr.offs)])]));
    var minf = box("minf", [vid ? full("vmhd", 0, 1, [zeros(8)]) : full("smhd", 0, 0, [zeros(4)]),
      box("dinf", [full("dref", 0, 0, [b32(1), full("url ", 0, 1, [])])]), stbl]);
    var mdia = box("mdia", [full("mdhd", 0, 0, [b32(0), b32(0), b32(tr.ts), b32(tr.dur), b16(0x55c4), b16(0)]),
      full("hdlr", 0, 0, [b32(0), txt(vid ? "vide" : "soun"), zeros(12), txt(vid ? "VideoHandler\0" : "SoundHandler\0")]), minf]);
    return box("trak", [tk].concat(edts ? [edts] : [], [mdia]));
  }

  // video: { w, h, desc (avcC), matrix, frames: [{data, pts (µs), key}] in decode order }
  // audio: { ts, channels, rate, esds, samples: [{data, dts, dur}] } or null
  function mux(video, audio) {
    var VT = 90000, fr = video.frames, n = fr.length, i;
    var pts = fr.map(function (f) { return Math.round(f.pts * VT / 1e6); });
    var sorted = pts.slice().sort(function (a, b) { return a - b; }), base = sorted[0], dts = [], cto = [], reorder = false;
    for (i = 0; i < n; i++) { dts.push(sorted[i] - base); cto.push(pts[i] - base - dts[i]); if (cto[i]) reorder = true; }
    var shift = 0; if (reorder) { shift = Math.max(0, -Math.min.apply(null, cto)); cto = cto.map(function (c) { return c + shift; }); }
    var deltas = []; for (i = 0; i + 1 < n; i++) deltas.push(Math.max(1, dts[i + 1] - dts[i]));
    deltas.push(deltas.length ? deltas[deltas.length - 1] : Math.round(VT / FPS));
    var vdur = deltas.reduce(function (a, b) { return a + b; }, 0), keys = [];
    fr.forEach(function (f, k) { if (f.key) keys.push(k + 1); });
    var vEntry = box("avc1", [zeros(6), b16(1), zeros(16), b16(video.w), b16(video.h), b32(0x00480000), b32(0x00480000), b32(0), b16(1), zeros(32), b16(0x18), b16(0xffff), box("avcC", [video.desc])]);
    var V = { id: 1, kind: "vide", ts: VT, w: video.w, h: video.h, matrix: video.matrix, entry: vEntry, dur: vdur, deltas: deltas, ctts: reorder ? cto : null,
      keys: keys.length === n ? null : keys, sizes: fr.map(function (f) { return f.data.length; }), offs: [], shift: shift };
    var order = fr.map(function (f, k) { return { t: dts[k] / VT, data: f.data, tr: V }; }), A = null;
    if (audio && audio.samples.length) {
      var as = audio.samples, a0 = as[0].dts;
      var aEntry = box("mp4a", [zeros(6), b16(1), b16(0), b16(0), b32(0), b16(audio.channels), b16(16), b16(0), b16(0), b32(audio.rate * 65536), audio.esds]);
      A = { id: 2, kind: "soun", ts: audio.ts, entry: aEntry, dur: 0, deltas: as.map(function (s) { return s.dur; }), ctts: null, keys: null,
        sizes: as.map(function (s) { return s.data.length; }), offs: [], shift: 0 };
      A.dur = A.deltas.reduce(function (a, b) { return a + b; }, 0);
      as.forEach(function (s) { order.push({ t: (s.dts - a0) / audio.ts, data: s.data, tr: A }); });
    }
    order.sort(function (a, b) { return a.t - b.t || (a.tr === b.tr ? 0 : a.tr === V ? -1 : 1); });  // interleaved by time
    var movieDur = Math.round(Math.max(vdur / VT, A ? A.dur / A.ts : 0) * 1000);
    var ftyp = box("ftyp", [txt("isom"), b32(512), txt("isomiso2avc1mp41")]);
    function moov() {
      var mvhd = full("mvhd", 0, 0, [b32(0), b32(0), b32(1000), b32(movieDur), b32(0x00010000), b16(0x0100), zeros(10), ints(IDENT), zeros(24), b32(A ? 3 : 2)]);
      return box("moov", [mvhd, trakBox(V, Math.round(vdur / VT * 1000))].concat(A ? [trakBox(A, Math.round(A.dur / A.ts * 1000))] : []));
    }
    order.forEach(function (s) { s.tr.offs.push(0); });
    var size0 = moov().length, total = 0;
    V.offs = []; if (A) A.offs = [];
    var off = ftyp.length + size0 + 8;
    order.forEach(function (s) { s.tr.offs.push(off); off += s.data.length; total += s.data.length; });
    var mv = moov();
    if (mv.length !== size0) throw fail("mux", "moov size moved");
    return new Blob([ftyp, mv, b32(total + 8), txt("mdat")].concat(order.map(function (s) { return s.data; })), { type: "video/mp4" });
  }

  // --- Sizes, encoder choice, pacing --------------------------------------------------------------------------------
  function outDims(w, h) {
    var s = Math.min(1, LONG / Math.max(w, h), SHORT / Math.min(w, h));
    return { w: Math.max(2, Math.round(w * s / 2) * 2), h: Math.max(2, Math.round(h * s / 2) * 2) };
  }
  // The H.264 encoder to use: the first in the list (High, Main, then Baseline) that both says yes and really encodes.
  // 25 Dec 2026: in the iOS simulator's web view High and Main say they're supported, encode the first ~4 frames, then
  // stall for good (queue stuck, nothing out; Baseline, without B-frames, works). So each candidate first encodes
  // PROBE_N small frames and must hand all of them back (flush) within PROBE_MS, else the next one. On a phone where
  // High works (Luke's iPhone: 112.6 → 14.1 MB) that costs one quick probe (~0.1 s), once a visit.
  var PROBE_MS = 1500, PROBE_N = 10, encOk = null, encBad = {};  // encOk: the "codec|hw" that worked this visit; encBad: ones that didn't
  function probeEncoder(cfg) {
    return new Promise(function (ok) {
      var done = false, enc = null, got = 0, t = setTimeout(function () { end(false); }, PROBE_MS);
      function end(v) {
        if (done) return; done = true; clearTimeout(t);
        try { if (enc && enc.state !== "closed") enc.close(); } catch (e) {}
        ok(v);
      }
      try {
        enc = new VideoEncoder({ output: function () { got++; }, error: function () { end(false); } });
        enc.configure(cfg);
        var c = document.createElement("canvas"); c.width = cfg.width; c.height = cfg.height;
        var x = c.getContext("2d", { alpha: false });
        for (var i = 0; i < PROBE_N; i++) {
          x.fillStyle = "hsl(" + i * 30 + ",60%,45%)"; x.fillRect(0, 0, c.width, c.height);
          x.fillStyle = "#fff"; x.fillRect(i * 16 % c.width, c.height >> 2, c.width >> 4, c.height >> 4);
          var f = new VideoFrame(c, { timestamp: i * 33333 });
          try { enc.encode(f, { keyFrame: i === 0 }); } finally { f.close(); }
        }
        enc.flush().then(function () { end(got >= PROBE_N); }, function () { end(false); });  // every frame back: good
      } catch (e) { end(false); }
    });
  }
  function pickEncoder(w, h) {
    var list = [];
    ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"].forEach(function (c) {
      ["prefer-hardware", "no-preference"].forEach(function (hw) {
        list.push({ codec: c, width: w, height: h, bitrate: VBR, framerate: FPS, avc: { format: "avc" }, hardwareAcceleration: hw, latencyMode: "quality", bitrateMode: "variable" });
      });
    });
    function id(cfg) { return cfg.codec + "|" + cfg.hardwareAcceleration; }
    if (encOk) list.sort(function (a, b) { return (id(b) === encOk) - (id(a) === encOk); });  // this visit's good one first
    list = list.filter(function (cfg) { return !encBad[id(cfg)]; });
    function next(i) {
      if (i >= list.length) return Promise.resolve(null);
      var cfg = list[i];
      return Promise.resolve().then(function () { return VideoEncoder.isConfigSupported(cfg); })
        .then(function (r) {
          if (!r || !r.supported) return next(i + 1);
          if (encOk === id(cfg)) return cfg;  // already proven this visit
          return probeEncoder(cfg).then(function (good) {
            if (good) { encOk = id(cfg); return cfg; }
            encBad[id(cfg)] = 1;
            if (window.console) console.warn("[shrink] " + id(cfg) + " gave no frames; trying the next encoder");
            return next(i + 1);
          });
        }, function () { return next(i + 1); });
    }
    return next(0);
  }
  function settle(codec) {  // until the codec's queue moves (or 15 ms)
    return new Promise(function (ok) {
      var done = false, t = 0;
      function fin() { if (done) return; done = true; clearTimeout(t); try { codec.removeEventListener("dequeue", fin); } catch (e) {} ok(); }
      try { codec.addEventListener("dequeue", fin); } catch (e) {}
      t = setTimeout(fin, 15);
    });
  }
  // The matrix keeps the phone's rotation; its move (in pixels) scales with the picture.
  function scaleMatrix(m, w0, h0, w1, h1) {
    var out = m.slice();
    [6, 7].forEach(function (k) {
      var px = m[k] / 65536, v = Math.abs(Math.abs(px) - w0) < 2 ? w1 * Math.sign(px) : Math.abs(Math.abs(px) - h0) < 2 ? h1 * Math.sign(px) : px * w1 / w0;
      out[k] = Math.round(v * 65536);
    });
    return out;
  }

  // --- Way 1: WebCodecs ---------------------------------------------------------------------------------------------
  function viaCodecs(file, st) {
    var vt, at, dims, ecfg, rd = reader(file), ard = reader(file);
    return demux(file).then(function (mv) {
      vt = mv.video; at = mv.audio;
      var dcfg = { codec: vt.codec, codedWidth: vt.w, codedHeight: vt.h, description: vt.desc };
      return VideoDecoder.isConfigSupported(dcfg).then(function (r) {
        if (!r || !r.supported) throw fail("unsupported", "can't decode " + vt.codec);
        dims = outDims(vt.w, vt.h);
        return pickEncoder(dims.w, dims.h);
      }).then(function (cfg) {
        if (!cfg) throw fail("unsupported", "no H.264 encoder");
        ecfg = cfg;
        return readAudio();
      }).then(function (audio) { return encode(dcfg, audio); });
    });
    function readAudio() {
      if (!at) return Promise.resolve(null);
      var t = at.tab, out = [], i = 0, rg = st.range, a0 = t.dts[0];
      function more() {
        if (st.stop) throw st.stop;
        if (i >= t.n) return { ts: at.ts, channels: at.channels, rate: at.rate, esds: at.esds, samples: out };
        var k = i++, sec = (t.dts[k] - a0) / at.ts;
        if (rg && (sec < rg.a || sec >= rg.b)) return more();  // trim: only the chosen part's sound
        return ard(t.off[k], t.size[k]).then(function (d) { out.push({ data: d.slice(), dts: t.dts[k], dur: (k + 1 < t.n ? t.dts[k + 1] : t.end) - t.dts[k] }); return more(); });
      }
      return Promise.resolve().then(more).catch(function (e) { if (e === st.stop) throw e; return null; });  // no sound rather than no video
    }
    function encode(dcfg, audio) {
      var t = vt.tab, n = t.n, minC = Infinity, minD = t.dts[0], i;
      for (i = 0; i < n; i++) if (t.cts[i] < minC) minC = t.cts[i];
      // Trim (25 Dec 2026): decode from the key frame at or before the start, keep frames from start to end (moved to
      // begin at 0), and stop reading a second past the end.
      var rg = st.range, aUs = rg ? rg.a * 1e6 : 0, bUs = rg ? rg.b * 1e6 : Infinity, first = 0;
      if (rg) {
        for (i = 0; i < n; i++) { if ((t.cts[i] - minC) / vt.ts > rg.a) break; if (t.key[i]) first = i; }
        for (i = first; i < n; i++) if ((t.dts[i] - minD) / vt.ts > rg.b + 1) break;
        n = i;
      }
      var canvas = document.createElement("canvas"); canvas.width = dims.w; canvas.height = dims.h;
      var ctx = canvas.getContext("2d", { alpha: false });
      var frames = [], desc = null, err = null, queue = [], lastKept = -1e15, keyAt = -1e15;
      var enc = new VideoEncoder({ output: function (ch, md) {
        if (!desc && md && md.decoderConfig && md.decoderConfig.description) {
          var d = md.decoderConfig.description; desc = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
        }
        var b = new Uint8Array(ch.byteLength); ch.copyTo(b); frames.push({ data: b, pts: ch.timestamp, key: ch.type === "key" });
      }, error: function (e) { err = err || e; } });
      var dec = new VideoDecoder({ output: function (f) { queue.push(f); }, error: function (e) { err = err || e; } });
      st.codecs = [enc, dec];
      enc.configure(ecfg); dec.configure(dcfg);
      function check() { if (st.stop) throw st.stop; if (err) throw fail("codec", String(err && err.message || err)); }
      function one(f) {  // one decoded frame: drawn smaller and encoded, at most FPS a second
        if (f.timestamp < aUs - 1000 || f.timestamp > bUs) return;  // outside the chosen part
        var ts = f.timestamp - aUs;
        if (ts - lastKept < 1e6 / FPS * 0.9) return;
        lastKept = ts;
        ctx.drawImage(f, 0, 0, dims.w, dims.h);
        var vf = new VideoFrame(canvas, { timestamp: ts }), key = ts - keyAt >= KEY_S * 1e6;
        if (key) keyAt = ts;
        try { enc.encode(vf, { keyFrame: key }); } finally { vf.close(); }
      }
      function drain() {
        var p = Promise.resolve();
        function step() {
          check();
          if (!queue.length) return;
          var f = queue.shift();
          try { one(f); } finally { f.close(); }
          return (enc.encodeQueueSize > 2 ? waitEnc() : Promise.resolve()).then(step);
        }
        function waitEnc() { return settle(enc).then(function () { check(); if (enc.encodeQueueSize > 2) return waitEnc(); }); }
        return p.then(step);
      }
      var next = first;
      function feed() {
        check();
        if (next >= n) return null;
        if (dec.decodeQueueSize > 3 || queue.length > 2) return drain().then(function () { return dec.decodeQueueSize > 3 ? settle(dec) : null; }).then(feed);
        var k = next++;
        return rd(t.off[k], t.size[k]).then(function (data) {
          check();
          dec.decode(new EncodedVideoChunk({ type: t.key[k] || k === 0 ? "key" : "delta", timestamp: Math.round((t.cts[k] - minC) * 1e6 / vt.ts), data: data }));
          st.progress(Math.round((next - first) / Math.max(1, n - first) * 96));
          return drain();
        }).then(feed);
      }
      return Promise.resolve().then(feed)
        .then(function () { return dec.flush(); }).then(drain)
        .then(function () { return enc.flush(); })
        .then(function () {
          check();
          try { dec.close(); } catch (e) {} try { enc.close(); } catch (e) {}
          if (!desc || !frames.length) throw fail("codec", "the encoder gave nothing");
          var blob = mux({ w: dims.w, h: dims.h, desc: desc, matrix: scaleMatrix(vt.matrix, vt.w, vt.h, dims.w, dims.h), frames: frames }, audio);
          frames = null;
          var rot = Math.abs(vt.matrix[1]) > Math.abs(vt.matrix[0]);
          return { blob: blob, mime: "video/mp4", w: rot ? dims.h : dims.w, h: rot ? dims.w : dims.h, path: "webcodecs", encoder: ecfg.codec, audio: !!(audio && audio.samples.length) };
        });
    }
  }

  // --- Way 2: canvas + MediaRecorder (real time, no sound) -------------------------------------------------------------
  function recorderType() {
    if (typeof MediaRecorder !== "function" || !MediaRecorder.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return "";
    var list = ["video/mp4;codecs=avc1.42E01F", "video/mp4;codecs=avc1", 'video/mp4;codecs="avc1"'], ua = navigator.userAgent || "";
    // Safari and the iPhone app's web view record H.264 in plain video/mp4 (Chrome's plain mp4 may be another codec).
    if (/AppleWebKit/.test(ua) && !/Chrome|CriOS|Android|Firefox|FxiOS/.test(ua)) list.push("video/mp4");
    for (var i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {} }
    return "";
  }
  function viaRecorder(src, st) {
    var type = recorderType();
    if (!type) return Promise.reject(fail("unsupported", "no H.264 recorder"));
    // A video kept as IndexedDB pieces (formvideo.js) becomes a real Blob only here: the <video> element needs one.
    return Promise.resolve(src instanceof Blob ? src : src.toBlob()).then(function (file) { return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), v = document.createElement("video"), done = false, rec = null, chunks = [], dims, ctx, canvas;
      function end(e, out) {
        if (done) return; done = true; clearInterval(watch);
        try { if (rec && rec.state !== "inactive") rec.stop(); } catch (x) {}
        try { v.pause(); v.removeAttribute("src"); v.load(); } catch (x) {}
        URL.revokeObjectURL(url);
        if (e) no(e); else ok(out);
      }
      var watch = setInterval(function () { if (st.stop) end(st.stop); }, 250);
      v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.preload = "auto";
      v.onerror = function () { end(fail("unsupported", "this phone can't play that video")); };
      v.onloadedmetadata = function () {
        dims = outDims(v.videoWidth || 1280, v.videoHeight || 720);
        canvas = document.createElement("canvas"); canvas.width = dims.w; canvas.height = dims.h; ctx = canvas.getContext("2d", { alpha: false });
        var dur = isFinite(v.duration) ? v.duration : 60, rg = st.range, a = rg ? rg.a : 0, b = rg ? Math.min(rg.b, dur) : dur, stopping = false;
        function draw() { try { ctx.drawImage(v, 0, 0, dims.w, dims.h); } catch (x) {} st.progress(Math.min(96, Math.max(0, Math.round((v.currentTime - a) / Math.max(0.1, b - a) * 96)))); }
        function finish() { if (stopping) return; stopping = true; draw(); try { v.pause(); } catch (x) {} setTimeout(function () { try { rec.stop(); } catch (x) {} }, 200); }
        function loop() { if (done || v.ended || stopping) return; if (rg && v.currentTime >= b) return finish(); draw(); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop); else requestAnimationFrame(loop); }
        try { rec = new MediaRecorder(canvas.captureStream(FPS), { mimeType: type, videoBitsPerSecond: VBR }); } catch (x) { return end(fail("unsupported", "recorder")); }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = function () { end(fail("codec", "recorder failed")); };
        rec.onstop = function () {
          if (done) return;
          var blob = new Blob(chunks, { type: "video/mp4" });
          if (!blob.size) return end(fail("codec", "recorder gave nothing"));
          end(null, { blob: blob, mime: "video/mp4", w: dims.w, h: dims.h, path: "recorder", audio: false });
        };
        v.onended = finish;
        function go() {
          draw(); rec.start(1000);
          var pl = v.play();
          if (pl && pl.then) pl.then(loop, function () { end(fail("unsupported", "couldn't play")); }); else loop();
        }
        if (a > 0) { v.onseeked = function () { v.onseeked = null; go(); }; v.currentTime = a; } else go();  // trim: start at the chosen part
      };
      v.src = url;
    }); });
  }

  // --- The front door ---------------------------------------------------------------------------------------------------
  function codecsOk() { return typeof VideoEncoder === "function" && typeof VideoDecoder === "function" && typeof EncodedVideoChunk === "function" && typeof VideoFrame === "function"; }
  function can() {
    var f = window.HMF_SHRINK_FORCE;  // tests only: "recorder" or "none"
    return { codecs: f ? false : codecsOk(), recorder: f === "none" ? false : !!recorderType() };
  }
  function need(file, info) {
    info = info || {};
    var w = info.w || 0, h = info.h || 0;
    return file.size > NEED_BYTES || (w > 0 && h > 0 && (Math.max(w, h) > 1920 || Math.min(w, h) > 1080));
  }
  // One way, watched: it stops if the caller cancels, after 30 s without progress, or past its time budget.
  function run(way, file, o, budgetMs) {
    var st = { stop: null, codecs: [], range: o.range || null }, last = Date.now(), t0 = last, shown = -1, hid = !!document.hidden;
    function onVis() { if (document.hidden) hid = true; }
    document.addEventListener("visibilitychange", onVis);
    st.progress = function (p) { last = Date.now(); if (p > shown) { shown = p; if (o.onProgress) try { o.onProgress(p); } catch (e) {} } };
    function stop(code) { if (st.stop) return; st.stop = fail(code); st.codecs.forEach(function (c) { try { c.close(); } catch (e) {} }); }
    var dog = setInterval(function () {
      if (o.signal && o.signal.aborted) stop("cancel");
      else if (Date.now() - last > 30000) stop("stall");
      else if (Date.now() - t0 > budgetMs) stop("timeout");
    }, 500);
    return way(file, st).then(function (out) { clearInterval(dog); document.removeEventListener("visibilitychange", onVis); if (st.stop) throw st.stop; return out; },
      function (e) { clearInterval(dog); document.removeEventListener("visibilitychange", onVis); e = st.stop || e || fail("codec"); if (hid && e.code !== "cancel") e.hidden = true; throw e; });
  }
  function shrink(file, o) {
    o = o || {};
    var c = can(), rg = o.end > 0 && o.end > (o.start || 0) ? { a: Math.max(0, o.start || 0), b: o.end } : null;
    var dur = rg ? rg.b - rg.a : o.dur > 0 ? o.dur : 60, tried = [];
    o = Object.assign({}, o, { range: rg });
    function viaRec() {
      if (!c.recorder) throw tried[0] || fail("unsupported", "no way to shrink here");
      return run(viaRecorder, file, o, 20000 + dur * 1600);
    }
    if (!c.codecs) return Promise.resolve().then(viaRec);
    return run(viaCodecs, file, o, 20000 + dur * 3000).catch(function (e) {
      if (e.code === "cancel" || e.hidden) throw e;  // cancelled, or the app went to the background: the caller decides
      tried.push(e);
      if (window.console) console.warn("[shrink] WebCodecs:", e.code, e.message);
      return viaRec();
    });
  }
  window.HMFShrink = { can: can, need: need, shrink: shrink, _mux: mux, _demux: demux };
})();
