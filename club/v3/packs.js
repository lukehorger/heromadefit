// Coach Tom's cooldown stretching packs for clients (call card "packs", 25 Dec 2026; flag packs in the script).
// The packs are the ones on his dashboard (coach.js packs.cooldowns, from his Skool stretching routine). He confirmed them
// (28 Dec 2026 call; Luke, 29 Dec: "He has confirmed them"), so they carry no draft label. A client picks one ("Add Coach Tom's hips cooldown to today") and it shows as a
// workout card under his plan, with the same timers and logging; its report goes to him like any workout report.
// Warm-up packs (26 Dec 2026, coach.js packs.warmups, drafted by Fit, not seen by Tom yet: his yes / edit / no
// comes on the 4 Jan 2027 call, and until then their window says DRAFT) work
// the same way, behind the same flag, in their own window before the cooldown one. box() gives both (the warm-up
// first); a page that places the warm-up itself, above the plan, calls warmBox() and passes noWarm: true to box().
// The pick is kept for today on this phone. Script: result.features.packs (true/false).
(function (g) {
  "use strict";
  (function css() {
    var st = document.createElement("style");
    st.textContent = ".cd-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.cd-chips .chip{min-height:44px}.cd-draft{font:600 11px var(--mono);color:var(--gold);letter-spacing:.06em}";
    document.head.appendChild(st);
  })();
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  var DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  // The two kinds: the list in coach.js, the phone's key for today's pick, the logger's key prefix and the words.
  var KINDS = {
    cooldown: { list: "cooldowns", key: "hmf-cooldown", log: "hmf-cd:",
      title: function (CO) { return "COOLDOWN · " + CO.poss(CO.title).toUpperCase() + " STRETCHES"; },
      ask: function (CO) { return "Add one of " + CO.poss(CO.title) + " cooldowns to today: about 5 minutes, from " + CO.his + " full-body stretching routine."; },
      added: function (n) { return n + " cooldown, added to today. Hold each stretch with slow, deep breaths: challenging but comfortable."; },
      other: "Pick a different cooldown" },
    warmup: { draft: true, list: "warmups", key: "hmf-warmup", log: "hmf-wu:",
      title: function () { return "WARM-UP · BEFORE YOUR WORKOUT"; },
      ask: function () { return "Add a warm-up to today: about 7 minutes, before you start your workout."; },
      added: function (n) { return n + " warm-up, added to today. Do it before your workout: easy pace, smooth movements, no straining."; },
      other: "Pick a different warm-up" }
  };
  function picked(k) { try { var v = JSON.parse(localStorage.getItem(k.key) || "null"); return v && v.day === today() ? v.pack : ""; } catch (e) { return ""; } }
  function pick(k, name) { try { if (name) localStorage.setItem(k.key, JSON.stringify({ day: today(), pack: name })); else localStorage.removeItem(k.key); } catch (e) {} }

  // One kind's window: its chips, or the picked pack as a workout card. null when coach.js has none of that kind.
  // ctx: {CO, render(), send(text, vids) → Promise, sent(reply), history(), assessed()}
  function packWin(h, ctx, k) {
    var CO = ctx.CO, packs = (CO.packs && CO.packs[k.list]) || [];
    if (!packs.length || !window.HMFPlan || !HMFPlan(h).workout) return null;
    var cur = picked(k), p = packs.filter(function (x) { return x[0] === cur; })[0];
    var kids = [h("h2", { text: k.title(CO) }),
      k.draft ? h("p", { class: "cd-draft", text: "DRAFT · " + CO.title.toUpperCase() + " HASN'T CONFIRMED THESE YET" }) : null].filter(Boolean);
    if (!p) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: k.ask(CO) }),
        h("div", { class: "cd-chips" }, packs.map(function (x) {
          return h("button", { type: "button", class: "chip", text: "+ " + x[0], onclick: function () { pick(k, x[0]); ctx.render(); } });
        })));
      return h("div", { class: "win" }, kids);
    }
    // R5-3 (27 Dec 2026): sentId, so an update to a report that waited in the outbox replaces it (as the plan's do).
    var plan = HMFPlan(h, { send: ctx.send, sent: ctx.sent, history: ctx.history, assessed: ctx.assessed, sentId: ctx.sentId, free: !!ctx.free });  // v65 review M2: free, "Saved to your log"
    var key = plan.weekKey(k.log + p[0] + ":") + today() + ":";
    kids.push(h("p", { class: "note", style: "margin:0 0 8px", text: k.added(p[0]) }));
    kids = kids.concat(plan.workout(p[1], key, DAYN[new Date().getDay()]));
    kids.push(h("button", { type: "button", class: "btn", style: "margin-top:10px;border-color:var(--frame-dim);color:var(--muted)", text: k.other, onclick: function () { pick(k, ""); ctx.render(); } }));
    return h("div", { class: "win" }, kids);
  }
  function warmBox(h, ctx) { return packWin(h, ctx, KINDS.warmup); }
  // The page puts box() under the plan. With warm-ups too, both windows come in one see-through wrapper
  // (display: contents), so the page's spacing between windows still applies; with one kind, just that window.
  function box(h, ctx) {
    var wins = [ctx.noWarm ? null : warmBox(h, ctx), packWin(h, ctx, KINDS.cooldown)].filter(Boolean);
    return wins.length > 1 ? h("div", { style: "display:contents" }, wins) : wins[0] || null;
  }
  g.HMFPacks = { box: box, warmBox: warmBox };
})(window);
