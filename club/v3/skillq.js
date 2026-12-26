// The optional skill question in Coach Tom's assessment (call card "skill-section", 25 Dec 2026). On the Training
// screen: a sport or martial art they train, with their belt or grade, and "Competed?" with their level. It is sent as
// skill {system, level, discipline} and skill_competed {level, discipline}; the Mac counts the higher of the two as
// Skill (sync v3._skill), and only when it raises their rank (demo.score). Unanswered, nothing changes.
// FLAG: ALL = false shows it only in the prototype (?preview=1, nothing is sent), on Luke's own devices (private.js),
// or with ?skill=1 in the address (Luke trying a real submission). Set ALL = true for everyone once Coach Tom agrees.
(function (g) {
  "use strict";
  var ALL = false;
  var q = new URLSearchParams(location.search);
  function on() { return ALL || q.get("preview") === "1" || q.get("skill") === "1" || !!(window.HMFPrivate && window.HMFPrivate.on); }
  (function css() {
    var st = document.createElement("style");
    st.textContent = ".sq{display:grid;gap:10px;border-top:1px solid var(--frame-dim);padding-top:14px}" +
      ".sq select,.sq input[type=text]{width:100%;box-sizing:border-box;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:11px;font:400 16px var(--body)}";
    document.head.appendChild(st);
  })();
  function systems(C) { return ((C && C.skills) || []).filter(function (x) { return x.key !== "competition"; }); }
  function comp(C) { return ((C && C.skills) || []).filter(function (x) { return x.key === "competition"; })[0]; }
  function st(s) { return s.skillQ || (s.skillQ = { system: "", level: "", discipline: "", competed: "", clevel: "", csport: "" }); }

  // The block under the Training questions. ctx: {h, s, C, render, label(t), chips: fn(options, current, pick)}
  function block(h, s, C, render, label) {
    var k = st(s), list = systems(C), cur = list.filter(function (x) { return x.key === k.system; })[0], cp = comp(C);
    var chip = function (text, onNow, pick) { return h("button", { type: "button", class: "chip" + (onNow ? " on" : ""), "aria-pressed": onNow ? "true" : "false", text: text, onclick: pick }); };
    var kids = [label("Do you train a sport or martial art? (optional)"),
      h("p", { class: "hint", style: "margin:-4px 0 0", text: "Your belt or grade can add a Skill score. It only counts when it raises your rank." }),
      h("div", { class: "chips" }, list.map(function (x) {
        return chip(x.name, k.system === x.key, function () { k.system = k.system === x.key ? "" : x.key; k.level = ""; render(); });
      }))];
    if (cur) {
      var sel = h("select", { "aria-label": cur.level_label || "Grade", onchange: function (e) { k.level = e.target.value; } },
        [h("option", { value: "", text: (cur.level_label || "Grade") + "…" })].concat(cur.levels.map(function (l) { var o = h("option", { value: l, text: l }); if (l === k.level) o.selected = true; return o; })));
      kids.push(label(cur.level_label && cur.level_label !== "Grade" ? cur.level_label : "Your belt or grade"), sel);
      if (cur.ask_discipline) kids.push(h("input", { type: "text", maxlength: "60", placeholder: cur.discipline_hint || "Which one?", value: k.discipline, "aria-label": "Which art", oninput: function (e) { k.discipline = e.target.value; } }));
    }
    if (cp) {
      kids.push(label("Competed?"), h("div", { class: "chips" }, [["yes", "Yes"], ["no", "No"]].map(function (o) {
        return chip(o[1], k.competed === o[0], function () { k.competed = k.competed === o[0] ? "" : o[0]; render(); });
      })));
      if (k.competed === "yes") {
        kids.push(h("select", { "aria-label": "Highest level you competed at", onchange: function (e) { k.clevel = e.target.value; } },
          [h("option", { value: "", text: "Highest level…" })].concat(cp.levels.map(function (l) { var o = h("option", { value: l, text: l }); if (l === k.clevel) o.selected = true; return o; }))),
          h("input", { type: "text", maxlength: "60", placeholder: cur && !cur.ask_discipline ? "Sport (optional if it's " + cur.name + ")" : "Which sport? e.g. Wrestling", value: k.csport, "aria-label": "Which sport", oninput: function (e) { k.csport = e.target.value; } }));
      }
    }
    return h("div", { class: "sq" }, kids);
  }
  // Adds skill / skill_competed to the form when answered.
  function addTo(f, s, C) {
    var k = st(s), cur = systems(C).filter(function (x) { return x.key === k.system; })[0];
    if (cur && k.level && (!cur.ask_discipline || k.discipline.trim())) f.skill = { system: cur.key, level: k.level, discipline: cur.ask_discipline ? k.discipline.trim().slice(0, 60) : null };
    if (k.competed === "yes" && k.clevel) {
      var sport = k.csport.trim() || (cur ? (cur.ask_discipline ? k.discipline.trim() : cur.name) : "");
      if (sport) f.skill_competed = { level: k.clevel, discipline: sport.slice(0, 60) };
    }
    return f;
  }
  // One line for the review screen, or "".
  function said(s, C) {
    var f = addTo({}, s, C), out = [];
    if (f.skill) { var x = systems(C).filter(function (y) { return y.key === f.skill.system; })[0]; out.push((f.skill.discipline || x.name) + ": " + f.skill.level); }
    if (f.skill_competed) out.push("Competed: " + f.skill_competed.level + " (" + f.skill_competed.discipline + ")");
    return out.join("\n");
  }
  g.HMFSkillQ = { on: on, block: block, addTo: addTo, said: said };
})(window);
