// Coach Tom's cooldown stretching packs for clients (call card "packs", 25 Dec 2026; flag packs in the script).
// The packs are the ones on his dashboard (coach.js packs.cooldowns, from his Skool stretching routine). They are
// DRAFT until he marks the Google Doc "Coach Tom - cooldown stretching packs"; that doc isn't on this Mac, so the lines
// here are coach.js's as they stand. A client picks one ("Add Coach Tom's hips cooldown to today") and it shows as a
// workout card under his plan, with the same timers and logging; its report goes to him like any workout report.
// The pick is kept for today on this phone. Script: result.features.packs (true/false).
(function (g) {
  "use strict";
  var KEY = "hmf-cooldown";
  (function css() {
    var st = document.createElement("style");
    st.textContent = ".cd-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.cd-draft{font:600 11px var(--mono);color:var(--gold);letter-spacing:.06em}";
    document.head.appendChild(st);
  })();
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function picked() { try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && v.day === today() ? v.pack : ""; } catch (e) { return ""; } }
  function pick(name) { try { if (name) localStorage.setItem(KEY, JSON.stringify({ day: today(), pack: name })); else localStorage.removeItem(KEY); } catch (e) {} }
  var DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  // ctx: {CO, render(), send(text, vids) → Promise, sent(reply), history(), assessed()}
  function box(h, ctx) {
    var CO = ctx.CO, packs = (CO.packs && CO.packs.cooldowns) || [];
    if (!packs.length || !window.HMFPlan || !HMFPlan(h).workout) return null;
    var cur = picked(), p = packs.filter(function (x) { return x[0] === cur; })[0];
    var kids = [h("h2", { text: "COOLDOWN · " + CO.poss(CO.title).toUpperCase() + " STRETCHES" }),
      h("p", { class: "cd-draft", text: "DRAFT · " + CO.title.toUpperCase() + " HASN'T CONFIRMED THESE YET" })];
    if (!p) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: "Add one of " + CO.poss(CO.title) + " cooldowns to today: about 5 minutes, from " + CO.his + " full-body stretching routine." }),
        h("div", { class: "cd-chips" }, packs.map(function (x) {
          return h("button", { type: "button", class: "chip", text: "+ " + x[0], onclick: function () { pick(x[0]); ctx.render(); } });
        })));
      return h("div", { class: "win" }, kids);
    }
    var plan = HMFPlan(h, { send: ctx.send, sent: ctx.sent, history: ctx.history, assessed: ctx.assessed });
    var key = plan.weekKey("hmf-cd:" + p[0] + ":") + today() + ":";
    kids.push(h("p", { class: "note", style: "margin:0 0 8px", text: p[0] + " cooldown, added to today. Hold each stretch with slow, deep breaths: challenging but comfortable." }));
    kids = kids.concat(plan.workout(p[1], key, DAYN[new Date().getDay()]));
    kids.push(h("button", { type: "button", class: "btn", style: "margin-top:10px;border-color:var(--frame-dim);color:var(--muted)", text: "Pick a different cooldown", onclick: function () { pick(""); ctx.render(); } }));
    return h("div", { class: "win" }, kids);
  }
  g.HMFPacks = { box: box };
})(window);
