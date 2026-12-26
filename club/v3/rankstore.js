// The living rank across devices (26 Dec 2026, call card "rank-trials"; flag FLAG_LIVING_RANK in the script).
// private.js works out a higher rank from the person's own logged bests (Luke-only today) and, when they tap "Rank-up
// ready" and claim it, the page sends rank_up. The script keeps the highest claim per link and gives it back in result as
// living_rank, so a phone or computer that can't work it out itself (no rank inputs there) still shows the raised rank.
// apply() puts a stored claim over the result when it's higher than what this device worked out. Never lower.
(function (g) {
  "use strict";
  var BANDS = [[0, "E"], [20, "D"], [40, "C"], [60, "B"], [75, "A"], [90, "S"], [100, "National Level"]];  // sync stats.py
  function next(power) { var b = BANDS.filter(function (x) { return x[0] > power; })[0]; return b ? { rank: b[1], power: b[0] } : null; }
  // cur: the result as this device sees it (maybe already raised by private.js); base: the assessment's own result;
  // lr: the stored living_rank {rank, power, from_rank, from_power, stats, changes}.
  function apply(cur, base, lr) {
    if (!cur || !base || !lr || !base.rank || typeof lr.power !== "number") return cur;
    if (lr.from_power !== base.power || lr.from_rank !== base.rank) return cur;  // stored for an earlier assessment
    if (!(lr.power > (cur.power || 0))) return cur;
    var by = {}; (lr.stats || []).forEach(function (s) { by[s.key] = s; });
    var stats = (cur.stats || []).map(function (x) {
      var s = by[x.key]; return s && s.value > (x.value || 0) ? Object.assign({}, x, { value: s.value, rank: s.rank, next: null, top: null, raised: true }) : x;
    });
    return Object.assign({}, cur, { rank: lr.rank, power: lr.power, stats: stats, next_rank: next(lr.power),
      living: { from: base.rank, to: lr.rank, power0: base.power, power: lr.power, changes: lr.changes || [], stored: true } });
  }
  // What rank_up sends, from private.js's living rank L: the power and a short summary (stat values, what raised them).
  function claimFields(L) {
    return { action: "rank_up", power: String(L.power), inputs: JSON.stringify({
      stats: (L.stats || []).filter(function (s) { return s.in_rank || s.changed; }).map(function (s) { return { key: s.key, value: s.value }; }),
      changes: (L.changes || []).slice(0, 12).map(function (c) { return { stat: c.stat, part: c.part, from: c.from, to: c.to, text: c.text }; }) }) };
  }
  g.HMFRankStore = { apply: apply, claimFields: claimFields };
})(window);
