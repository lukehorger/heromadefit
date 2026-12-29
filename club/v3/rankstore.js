// The living rank across devices (26 Dec 2026, call card "rank-trials"; flag FLAG_LIVING_RANK in the script).
// private.js works out a higher rank from the person's own logged bests (Luke-only today) and, when they tap "Rank-up
// ready" and claim it, the page sends rank_up. The script keeps the highest claim per link and gives it back in result as
// living_rank, so a phone or computer that can't work it out itself (no rank inputs there) still shows the raised rank.
// apply() puts a stored claim over the result when it's higher than what this device worked out. Never lower.
(function (g) {
  "use strict";
  var BANDS = [[0, "E"], [20, "D"], [40, "C"], [60, "B"], [75, "A"], [90, "S"], [100, "National Level"]];  // sync stats.py
  // L4 (review 8): which assessment a result is, as the script's resKey_ and livingrank.js keyOf work it out.
  function keyOf(r) { return !r || typeof r !== "object" ? "" : r.assessed_at ? String(r.assessed_at) : hashOf(r); }
  // M1 (review 9): a stored key matches the result's assessed_at or its content hash (assessed_at left out).
  function keyIs(k, r) { return !!k && !!r && ((!!r.assessed_at && String(k) === String(r.assessed_at)) || String(k) === hashOf(r)); }
  function hashOf(r) {
    if (!r || typeof r !== "object") return "";
    var s = [r.rank, r.power].concat((Array.isArray(r.stats) ? r.stats : []).map(function (x) { return (x && x.key) + ":" + (x && x.value) + ":" + ((x && Array.isArray(x.parts)) ? x.parts : []).map(function (p) { return (p && p.measured) || ""; }).join(";"); })).join("|");
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return "h" + h.toString(36);
  }
  function next(power) { var b = BANDS.filter(function (x) { return x[0] > power; })[0]; return b ? { rank: b[1], power: b[0] } : null; }
  // cur: the result as this device sees it (maybe already raised by private.js); base: the assessment's own result;
  // lr: the stored living_rank {rank, power, from_rank, from_power, stats, changes}.
  function apply(cur, base, lr) {
    if (!cur || !base || !lr || !base.rank || typeof lr.power !== "number") return cur;
    if (lr.from_power !== base.power || lr.from_rank !== base.rank || (lr.from_at && !keyIs(lr.from_at, base))) return cur;  // stored for an earlier assessment
    // Review 16 (L8): taken when the power is higher, or when a stat is (a stat-only rise keeps this device's rank and power).
    var by = {}, up = false; (lr.stats || []).forEach(function (s) { if (s && s.key) by[s.key] = s; });
    var stats = (cur.stats || []).map(function (x) {
      var s = by[x.key]; if (!(s && typeof s.value === "number" && s.value > (x.value || 0))) return x;
      up = true; return Object.assign({}, x, { value: s.value, rank: s.rank, next: null, top: null, raised: true });
    });
    var pw = lr.power > (cur.power || 0);
    if (!pw && !up) return cur;
    if (!pw) return Object.assign({}, cur, { stats: stats, living: cur.living || { from: base.rank, to: cur.rank, power0: base.power, power: cur.power, changes: lr.changes || [], stored: true } });
    return Object.assign({}, cur, { rank: lr.rank, power: lr.power, stats: stats, next_rank: next(lr.power),
      living: { from: base.rank, to: lr.rank, power0: base.power, power: lr.power, changes: lr.changes || [], stored: true } });
  }
  // What rank_up sends, from private.js's living rank L: the power and a short summary (stat values, what raised them).
  function claimFields(L) {
    // 28 Dec 2026 (review): which assessment it's for (the script refuses another), and only part names and scores: no set
    // words, weights or dates. The script works the power out itself from the stats.
    var f = { action: "rank_up", power: String(L.power), from_power: String(L.power0), from_rank: String(L.from || ""), inputs: JSON.stringify({
      stats: (L.stats || []).filter(function (s) { return s.in_rank || s.changed; }).map(function (s) { return { key: s.key, value: s.value }; }),
      changes: (L.changes || []).slice(0, 12).map(function (c) { return { stat: c.stat, part: c.part, from: c.from, to: c.to }; }) }) };
    if (L.key) f.from_at = String(L.key);  // L4 (review 8): livingrank.js's claim names its assessment
    return f;
  }
  g.HMFRankStore = { apply: apply, claimFields: claimFields, keyOf: keyOf, keyIs: keyIs };
})(window);
