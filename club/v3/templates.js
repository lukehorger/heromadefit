// Plan templates on Coach Tom's dashboard (Coach Tom features, 25 Dec 2026; flag templates, see tomfeat.js; call card
// "templates"). He saves any plan he has sent as a template, keeps a list, and starts a client's plan from one: it is
// copied into that client's plan box to edit, and nothing goes out until he taps Send there.
// Script actions: coach_template_save {name, kind, text}, coach_template_delete {id}; coach_list gives templates.
(function (g) {
  "use strict";
  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".tp-list{display:grid;gap:8px;margin:0 0 12px}" +
      ".tp-row{display:flex;gap:10px;align-items:center;justify-content:space-between;border:1px solid var(--frame-dim);padding:8px 10px}" +
      ".tp-row b{font:700 15px var(--body);color:var(--text);overflow-wrap:anywhere}.tp-row>:first-child{min-width:0}.tp-row small{display:block;font:500 11px var(--mono);color:var(--muted)}" +
      ".tp-row button{flex:none;background:none;border:1px solid var(--gold-dim);color:var(--gold);font:700 13px var(--body);padding:7px 12px;cursor:pointer}" +
      ".tp-row button.del{border-color:transparent;color:var(--warn)}" +
      ".tp-save{display:grid;gap:8px}.tp-save select,.tp-save input{width:100%;box-sizing:border-box;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:9px;font:400 15px var(--body)}" +
      ".tp-ok{color:var(--done);font:600 13px var(--body)}.tp-err{color:var(--warn);font:600 13px var(--body)}" +
      ".tp-h{font:700 13px var(--mono);color:var(--ice);letter-spacing:.05em;margin:4px 0 8px}";
    document.head.appendChild(st);
  })();
  var KIND = { training: "Training", nutrition: "Nutrition" };
  function day(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

  // One client's page. o: {name, templates, sent: [{label, kind, text}], st (kept per client), render(),
  //   use(kind, text) (copy into the plan box), save(name, kind, text) → Promise<reply>}
  function clientBox(h, o) {
    var st = o.st, kids = [h("h2", { text: "PLAN TEMPLATES" })];
    if (st.ok) kids.push(h("p", { class: "tp-ok", style: "margin:0 0 8px", text: st.ok }));
    kids.push(h("p", { class: "tp-h", text: "START FROM A TEMPLATE" }));
    if (o.templates.length) {
      kids.push(h("div", { class: "tp-list" }, o.templates.slice(0, 12).map(function (t) {
        return h("div", { class: "tp-row" }, [h("span", {}, [h("b", { text: t.name }), h("small", { text: KIND[t.kind] + " · saved " + day(t.made_at) })]),
          h("button", { type: "button", text: "Use", onclick: function () { st.ok = "Copied into " + o.name + "'s " + t.kind + " plan box below. Edit it, then send."; o.use(t.kind, t.text); } })]);
      })));
    } else kids.push(h("p", { class: "note", style: "margin:0 0 12px", text: "No templates yet. Save a plan you've sent (below) and it shows here for every client." }));
    if (o.sent.length) {
      var pick = h("select", { "aria-label": "Plan to save", onchange: function (e) { st.pick = Number(e.target.value); st.name = ""; o.render(); } },
        o.sent.map(function (p, i) { var op = h("option", { value: String(i), text: p.label }); if (i === (st.pick || 0)) op.selected = true; return op; }));
      var chosen = o.sent[st.pick || 0];
      var nm = h("input", { type: "text", maxlength: "60", "aria-label": "Template name", value: st.name || "", placeholder: "Name, e.g. Beginner upper body",
        oninput: function (e) { st.name = e.target.value; save.disabled = !st.name.trim() || st.busy; } });
      var save = h("button", { type: "button", class: "btn", text: st.busy ? "Saving…" : "Save as template", onclick: function () {
        if (!(st.name || "").trim() || st.busy) return;
        st.busy = true; st.err = ""; st.ok = ""; o.render();
        o.save(st.name.trim(), chosen.kind, chosen.text).then(function (reply) {
          st.busy = false;
          if (reply && reply.ok) { st.ok = "Saved “" + st.name.trim() + "” ✓"; st.name = ""; } else st.err = (reply && reply.error) || "That didn't save. Please try again.";
          o.render();
        }).catch(function () { st.busy = false; st.err = "That didn't save. Check your connection and try again."; o.render(); });
      } });
      save.disabled = !(st.name || "").trim() || st.busy;
      kids.push(h("p", { class: "tp-h", text: "SAVE AS TEMPLATE" }), h("div", { class: "tp-save" }, [pick, nm, st.err ? h("div", { class: "tp-err", text: st.err }) : null, save,
        h("p", { class: "note", style: "margin:0", text: "Saves a copy for your templates. " + o.name + "'s plan doesn't change." })]));
    }
    return h("div", { class: "win" }, kids);
  }

  // The list on his client page: every template, with Delete (tap twice). o: {templates, render(), del(id) → Promise}
  var dl = { sure: null, busy: false };
  function listBox(h, o) {
    var kids = [h("h2", { text: "PLAN TEMPLATES · " + o.templates.length })];
    if (!o.templates.length) kids.push(h("p", { class: "note", style: "margin:0", text: "Open a client and tap \"Save as template\" on a plan you've sent. Then any client's plan can start from it." }));
    else kids.push(h("div", { class: "tp-list" }, o.templates.map(function (t) {
      var sure = dl.sure === t.id;
      return h("div", { class: "tp-row" }, [h("span", {}, [h("b", { text: t.name }), h("small", { text: KIND[t.kind] + " · saved " + day(t.made_at) + " · " + t.text.split("\n").filter(Boolean).length + " lines" })]),
        h("button", { type: "button", class: "del", disabled: dl.busy, text: sure ? "Yes, delete" : "Delete", onclick: function () {
          if (!sure) { dl.sure = t.id; o.render(); return; }
          dl.busy = true; o.render();
          o.del(t.id).then(function () { dl.busy = false; dl.sure = null; o.render(); }, function () { dl.busy = false; o.render(); });
        } })]);
    })));
    return h("div", { class: "win" }, kids);
  }
  g.HMFTemplates = { clientBox: clientBox, listBox: listBox };
})(window);
