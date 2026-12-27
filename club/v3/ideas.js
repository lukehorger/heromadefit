// Feedback box: "Something's broken" or "Idea for a workout or the app" (Coach Tom features, 25 Dec 2026; flag ideas,
// see tomfeat.js). Both go to Luke as before (the script's Feedback tab, now with a kind: bug or idea); an idea also
// joins "Ideas from clients" on Coach Tom's dashboard. Agenda for the 28 Dec call: app bugs go to Luke and get fixed,
// workout ideas go to Tom.
(function (g) {
  "use strict";
  var KINDS = [["bug", "Something's broken"], ["idea", "Idea for a workout or the app"]];

  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".id-list{margin:0;padding:0;list-style:none;display:grid;gap:8px}" +
      ".id-list li{border-left:3px solid var(--gold-dim);padding:2px 0 2px 9px;font:400 15px/1.45 var(--body);color:var(--text);white-space:pre-line;overflow-wrap:anywhere;min-width:0}" +
      ".id-list li small{display:block;font:500 11px var(--mono);color:var(--muted);margin-top:2px}";
    document.head.appendChild(st);
  })();

  // --- The client's page ---
  // The two choices above the box. f: the page's feedback state (f.kind is kept there).
  function kindPick(h, f, render) {
    return h("div", { class: "chips", style: "margin:0 0 10px", role: "group", "aria-label": "What is it about?" }, KINDS.map(function (k) {
      return h("button", { type: "button", class: "chip" + (f.kind === k[0] ? " on" : ""), "aria-pressed": f.kind === k[0] ? "true" : "false", text: k[1],
        onclick: function () { f.kind = k[0]; render(); setTimeout(function () { var a = document.getElementById("fb-text"); if (a) a.focus(); }, 0); } });
    }));
  }
  // D51 (27 Dec 2026): who builds the app and reads the notes comes from coach.js (support), not written in here.
  function who(CO) { return (CO && CO.support) || "the Hero Made Fit team"; }
  function intro(CO) { return "Something broken, or an idea for a workout or the app? Broken things go to " + who(CO) + ", who builds this app and fixes them. Workout ideas go to " + CO.title + " too."; }
  function placeholder(kind) { return kind === "bug" ? "What happened, and where? (e.g. the timer stopped on my second set)" : kind === "idea" ? "Your idea (e.g. a different pulling routine)" : ""; }
  function thanks(kind, CO) { return kind === "idea" ? "Thanks! " + CO.title + " and " + who(CO) + " read every idea." : "Thanks! " + who(CO).charAt(0).toUpperCase() + who(CO).slice(1) + " reads every note and fixes what's broken."; }

  // --- Tom's dashboard ---
  function coachBox(h, ideas, CO) {
    CO = CO || g.HMF_COACH;
    var list = (ideas || []).slice(0, 30);
    var day = function (iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
    return h("div", { class: "win" }, [h("h2", { text: "IDEAS FROM CLIENTS" }),
      h("p", { class: "note", style: "margin:0 0 10px", text: list.length ? "Workout and app ideas your clients left in the app, newest first. " + who(CO).charAt(0).toUpperCase() + who(CO).slice(1) + " sees them too." : "No ideas yet. When a client leaves an idea for a workout or the app, it shows here." }),
      list.length ? h("ul", { class: "id-list" }, list.map(function (i) { return h("li", {}, [i.text, h("small", { text: (i.name || "A client") + " · " + day(i.at) })]); })) : null]);
  }

  g.HMFIdeas = { kindPick: kindPick, intro: intro, placeholder: placeholder, thanks: thanks, coachBox: coachBox };
})(window);
