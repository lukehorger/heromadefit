// "Meet Coach Tom" (call card "meet-tom", 26 Dec 2026): for people who find the app without knowing him. A card on the
// results page (Profile) for free members: his photo, two lines in his own words, and his Skool and Instagram links.
// What's public today: the landing page's line about him and the Skool link. There's no photo of Tom on heromadefit.com
// and no lines from him yet, so the card shows his initials and "DRAFT: Tom to write" until coach.js has photo / intro
// (never one of his private videos or a picture from them).
// FLAG: ALL = false shows it only on Luke's own link (HMFPrivate.mine, as fitcall.js). Luke has Tom's plan, so on his
// link ?preview=free shows it as a free member would see it.
//   HMFMeetTom.check(link, redraw)  once, at start.   HMFMeetTom.card(h, {free})  → the card or null.
(function () {
  "use strict";
  var ALL = false;  // ← after Tom approves the card (and sends a photo and his two lines): true
  var F = window.HMFMeetTom = { check: check, card: card, luke: false };
  var previewFree = /[?&]preview=free(&|$)/.test(location.search);
  (function css() {
    var st = document.createElement("style");
    st.textContent = ".mt-top{display:flex;gap:14px;align-items:center;margin:0 0 10px}" +
      ".mt-pic{flex:none;width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)}" +
      ".mt-ini{flex:none;width:72px;height:72px;border-radius:50%;border:2px solid var(--gold);display:grid;place-items:center;font:900 24px var(--wide);color:var(--gold);background:rgba(255,202,87,.08)}" +
      ".mt-name{font:700 18px var(--body);color:var(--text)}.mt-name small{display:block;font:500 12px var(--mono);color:var(--muted)}" +
      ".mt-q{margin:0 0 10px;font:italic 400 16px/1.5 var(--body);color:var(--text);border-left:3px solid var(--gold-dim);padding-left:10px}" +
      ".mt-draft{font:600 11px var(--mono);color:var(--gold);letter-spacing:.06em;margin:0 0 8px}" +
      ".mt-links{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mt-links a{text-align:center;text-decoration:none;border:1px solid var(--gold);color:var(--gold);padding:12px 8px;font:600 15px var(--body)}";
    document.head.appendChild(st);
  })();
  function check(link, redraw) {
    if (ALL || !window.HMFPrivate || !HMFPrivate.mine) return;
    HMFPrivate.mine(link, function (yes) { if (yes && !F.luke) { F.luke = true; if (redraw) redraw(); } });
  }
  function card(h, ctx) {
    var CO = window.HMF_COACH;
    if (!CO || !(ALL || F.luke) || !(ctx.free || (previewFree && F.luke))) return null;
    var ini = String(CO.fullName || CO.name || "").split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
    var drafts = [];
    if (!CO.photo) drafts.push("photo: Tom to choose");
    if (!CO.intro) drafts.push("his two lines: Tom to write");
    var kids = [h("h2", { text: "MEET " + CO.title.toUpperCase() }),
      drafts.length ? h("p", { class: "mt-draft", text: "DRAFT · " + drafts.join(" · ").toUpperCase() }) : null,
      h("div", { class: "mt-top" }, [CO.photo ? h("img", { class: "mt-pic", src: CO.photo, alt: CO.fullName }) : h("div", { class: "mt-ini", "aria-hidden": "true", text: ini }),
        h("div", { class: "mt-name" }, [CO.fullName || CO.title, h("small", { text: "Personal trainer · " + CO.club })])]),
      CO.intro ? h("p", { class: "mt-q", text: CO.intro }) : h("p", { class: "mt-q", text: "DRAFT: Tom to write two lines in his own words." }),
      h("p", { class: "note", style: "margin:0 0 10px", text: (CO.fullName || CO.title) + " is a personal trainer who coaches people one-to-one and runs the " + CO.club + "." }),
      h("div", { class: "mt-links" }, [CO.skool ? h("a", { href: CO.skool, target: "_blank", rel: "noopener", text: "Skool ↗", "aria-label": "The " + CO.club + " on Skool (opens outside the app)" }) : null,
        CO.instagram ? h("a", { href: CO.instagram, target: "_blank", rel: "noopener", text: "Instagram ↗", "aria-label": CO.poss(CO.title) + " Instagram (opens outside the app)" }) : null])];
    return h("div", { class: "win" }, kids);
  }
})();
