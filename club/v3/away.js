// Coach Tom's away note (Coach Tom features, 25 Dec 2026; flag away, see tomfeat.js; call card "away-note").
// He sets "Away until Mon 4 Jan: replies may be slower" (his words and the date he's back) on his dashboard; until that
// date his 1:1 clients see a calm banner on the Coach tab and a short line above each Send report button.
// Script action: coach_away {text, until}; result and coach_list give away {text, until}.
(function (g) {
  "use strict";
  (function css() {
    var st = document.createElement("style");
    st.textContent =
      ".aw-banner{border:1px solid rgba(178,227,255,.35);background:rgba(77,186,255,.08);padding:12px 14px;display:grid;gap:4px}" +
      ".aw-banner b{font:700 15px var(--body);color:var(--ice)}.aw-banner span{font:400 15px/1.45 var(--body);color:var(--text);overflow-wrap:anywhere;min-width:0}" +
      ".aw-banner small{font:500 12px/1.4 var(--mono);color:var(--muted)}" +
      ".aw-line{font:500 12px/1.4 var(--mono);color:var(--ice);margin:6px 0 4px}" +
      ".aw-form{display:grid;gap:8px}.aw-form input{width:100%;box-sizing:border-box;background:rgba(3,5,11,.6);color:var(--text);border:1px solid var(--frame-dim);padding:9px;font:400 15px var(--body)}" +
      ".aw-err{color:var(--warn);font:600 13px var(--body)}";
    document.head.appendChild(st);
  })();
  function dateOf(until) { var p = String(until || "").split("-").map(Number); return p.length === 3 ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function long(until) { var d = dateOf(until); return d ? d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : ""; }
  // Still away here? Until the end of that date on this phone.
  function active(a) { var d = a && dateOf(a.until); if (!d) return false; d.setDate(d.getDate() + 1); return Date.now() < d.getTime(); }

  // --- The client's page ---
  function banner(h, a, CO) {
    if (!active(a)) return null;
    return h("div", { class: "aw-banner", role: "status" }, [h("b", { text: CO.title + " is away until " + long(a.until) }),
      a.text ? h("span", { text: a.text }) : null,
      h("small", { text: "Your workout reports and messages are saved. " + CO.cap(CO.he) + " sees them when " + CO.he + "'s back." })]);
  }
  // A short line above each Send report button. Plancards redraws parts of the plan on its own, so this watches #main.
  var cur = { a: null, CO: null }, watching = false;
  function line() { var el = document.createElement("p"); el.className = "aw-line"; el.textContent = "↓ " + cur.CO.title + " is away until " + long(cur.a.until) + ". Your report is saved for when " + cur.CO.he + "'s back."; return el; }
  function mark(root) {
    if (!root) return;
    var on = active(cur.a);
    root.querySelectorAll(".aw-line").forEach(function (x) { if (!on) x.remove(); });
    if (!on) return;
    root.querySelectorAll("button.fb-send").forEach(function (b) {
      var prev = b.previousElementSibling;
      if (!(prev && prev.classList && prev.classList.contains("aw-line"))) b.parentNode.insertBefore(line(), b);
    });
  }
  function decorate(root, a, CO) {
    cur.a = a; cur.CO = CO; mark(root);
    if (!watching && root && window.MutationObserver) {
      watching = true;
      var t = null;
      new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; if (active(cur.a)) mark(root); }, 50); })
        .observe(root, { childList: true, subtree: true });
    }
  }

  // --- Tom's dashboard --- o: {away, render(), save(text, until) → Promise<reply>}
  var st = { edit: false, text: "", until: "", busy: false, err: "" };
  function editor(h, o) {
    var a = o.away, kids = [h("h2", { text: "AWAY NOTE" })];
    if (a && active(a) && !st.edit) {
      kids.push(h("p", { class: "note", style: "margin:0 0 8px", text: "Your 1:1 clients see this until " + long(a.until) + ":" }),
        h("div", { class: "aw-banner", style: "margin-bottom:10px" }, [h("b", { text: "Away until " + long(a.until) }), a.text ? h("span", { text: a.text }) : null]),
        h("div", { style: "display:grid;gap:8px" }, [h("button", { type: "button", class: "btn", text: "Change", onclick: function () { st.edit = true; st.text = a.text || ""; st.until = a.until; o.render(); } }),
          h("button", { type: "button", class: "btn", style: "border-color:var(--frame-dim);color:var(--muted)", disabled: st.busy, text: st.busy ? "Clearing…" : "I'm back: clear it", onclick: function () { go("", ""); } })]));
      if (st.err) kids.push(h("div", { class: "aw-err", text: st.err }));
      return h("div", { class: "win" }, kids);
    }
    if (!st.edit) {
      kids.push(h("p", { class: "note", style: "margin:0 0 10px", text: "Going away? Your 1:1 clients see a calm note on their Coach tab and above Send report until the date you're back." }),
        h("button", { type: "button", class: "btn", text: "Set an away note", onclick: function () { st.edit = true; st.err = ""; o.render(); } }));
      return h("div", { class: "win" }, kids);
    }
    var min = new Date(); var iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
    var max = new Date(Date.now() + 59 * 86400000);
    var date = h("input", { type: "date", "aria-label": "Back on", min: iso(min), max: iso(max), value: st.until || "", oninput: function (e) { st.until = e.target.value; save.disabled = !st.until || st.busy; } });
    var text = h("input", { type: "text", maxlength: "200", "aria-label": "Your note", value: st.text || "", placeholder: "e.g. Away for the holidays: replies may be slower", oninput: function (e) { st.text = e.target.value; } });
    var save = h("button", { type: "button", class: "btn solid", text: st.busy ? "Saving…" : "Save away note", onclick: function () { if (st.until) go(st.text, st.until); } });
    save.disabled = !st.until || st.busy;
    kids.push(h("div", { class: "aw-form" }, [h("label", { class: "note", text: "Away until (the last day away)" }), date, h("label", { class: "note", text: "A line in your words (optional)" }), text,
      st.err ? h("div", { class: "aw-err", text: st.err }) : null, save,
      h("button", { type: "button", class: "btn", style: "border-color:var(--frame-dim);color:var(--muted)", text: "Cancel", onclick: function () { st.edit = false; st.err = ""; o.render(); } })]));
    return h("div", { class: "win" }, kids);
    function go(t, u) {
      st.busy = true; st.err = ""; o.render();
      o.save(t, u).then(function (reply) {
        st.busy = false;
        if (reply && reply.ok) st.edit = false; else st.err = (reply && reply.error) || "That didn't save. Please try again.";
        o.render();
      }).catch(function () { st.busy = false; st.err = "That didn't save. Check your connection and try again."; o.render(); });
    }
  }
  g.HMFAway = { banner: banner, decorate: decorate, editor: editor, active: active };
})(window);
