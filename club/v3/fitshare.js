// Fit-call shares on Coach Tom's dashboard (25 Dec 2026; flag fitcall_share, off by default, see tomfeat.js).
// A free member who books his free intake call can tick "Share my app data with Coach Tom" (fitcall.js, SHARE_TICK;
// the page then sends fitcall_share with its last 10 workouts). For up to 30 days (was 14; Luke 27 Dec) Tom sees their first name, rank, ranked
// stats and those workouts here, so he can look before the call. Never their health answers, age, weight or messages.
(function (g) {
  "use strict";
  (function css() {
    var st = document.createElement("style");
    st.textContent = ".fs-one{border:1px solid var(--frame-dim);padding:10px 12px;display:grid;gap:6px}" +
      ".fs-one h3{margin:0;font:700 16px var(--body);color:var(--text)}.fs-one h3 i{font:600 12px var(--mono);color:var(--gold);font-style:normal}" +
      ".fs-stats{display:flex;flex-wrap:wrap;gap:6px}.fs-stats span{font:600 12px var(--mono);color:var(--ice);border:1px solid var(--frame-dim);padding:3px 7px}" +
      ".fs-one details summary{cursor:pointer;font:600 13px var(--body);color:var(--gold)}.fs-one .bubble{margin-top:6px;max-width:100%}";
    document.head.appendChild(st);
  })();
  function day(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  // shares: coach_list's fitcall_shares. report(text, at): a workout card (HMFPlan's), or null for plain text.
  function coachBox(h, shares, report) {
    if (!shares || !shares.length) return null;
    return h("div", { class: "win" }, [h("h2", { text: "FIT-CALL SHARES" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: "People booking your free call who chose to share their app data with you. Each shows for up to 30 days." }),
      h("div", { style: "display:grid;gap:10px" }, shares.map(function (x) {
        return h("div", { class: "fs-one" }, [h("h3", {}, [(x.name || "A member") + " ", x.rank ? h("i", { text: x.rank + "-RANK" }) : null]),
          h("p", { class: "note", style: "margin:0", text: x.workouts + " workout" + (x.workouts === 1 ? "" : "s") + " logged · shared " + day(x.shared_at) + ", until " + day(x.until) }),
          x.stats && x.stats.length ? h("div", { class: "fs-stats" }, x.stats.map(function (s) { return h("span", { text: s.name + " " + s.value + (s.rank ? " · " + s.rank : "") }); })) : null,
          x.recent && x.recent.length ? h("details", {}, [h("summary", { text: "Their last " + x.recent.length + " workout" + (x.recent.length === 1 ? "" : "s") })].concat(
            x.recent.slice().reverse().map(function (w) { return h("div", { class: "bubble report" }, [(report && report(w.text, w.at)) || w.text, h("small", { text: day(w.at) })]); }))) : null]);
      }))]);
  }
  g.HMFFitShare = { coachBox: coachBox };
})(window);
