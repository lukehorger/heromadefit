// Who the coach is (Release C part 2, 23 Dec 2026). Luke, Dec 2026: keep the door open to other coaches and a trainer
// marketplace, so everything about Coach Tom that the client page (index.html), his dashboard (coach.html),
// plancards.js, sharecard.js, app.js and the service worker (sw.js) show comes from this one object. Load it before
// those scripts. A second coach is a second copy of this object; nothing else on the page names a coach.
// Product-wide things stay where they are: "Hero Made Fit", support@ and privacy@heromadefit.com, the privacy page.
// Not here yet, because they come from elsewhere: the consent text, belt names and Skool link (catalog.js, made on
// the Mac), the home-screen names (manifest-client.json, manifest-coach.json) and the Apps Script's own wording.
(function (g) {
  "use strict";
  var c = {
    id: "tom",
    name: "Tom",                     // in sentences: "So Tom can keep you safe."
    fullName: "Tom Ashman",          // first-touch public pages, where people know him from Instagram/Skool (Luke, 24 Dec 2026)
    title: "Coach Tom",              // how clients address him: "Send to Coach Tom", "WEEKLY CALL WITH COACH TOM"
    he: "he", him: "him", his: "his",  // "the code he gave you", "helps him coach you", "his dashboard"
    club: "Body Improvement Club",   // the gold line at the top of both pages, and "his Body Improvement Club courses"
    site: "heromadefit.com/club/v3", // his assessment's address: share cards, the personal-code message
    fileSlug: "coach-tom",           // downloads: call-with-coach-tom.ics, coach-tom-clients-2026-12-23.csv
    calendarUid: "tommy",            // the .ics UID ends -tommy@heromadefit.com; kept, so a re-added call isn't a second event
    // "Meet Coach Tom" (meettom.js, 26 Dec 2026, Luke-only until Tom approves): his public links, two lines in his own words
    // (intro: empty until Tom writes them; the card says "DRAFT: Tom to write") and a photo he picks (photo: empty → initials).
    skool: "https://www.skool.com/bodyimprovementclub",  // public on heromadefit.com
    instagram: "https://www.instagram.com/tommyashman/",
    intro: "", photo: "",
    // Stretching packs (Tom, 23 Dec 2026): from his own full body stretching routine on Skool. DRAFT until he marks the
    // Google Doc "Coach Tom - cooldown stretching packs"; then these lines and names follow his yay / nay / edits.
    // Warm-up packs go in warmups once he sends his routines (asked by email, 23 Dec 2026). Holds are written
    // "1 set of 30 seconds" so the client's countdown timer runs ("each side" runs both sides in turn).
    packs: {
      cooldowns: [
        ["Shoulders + chest", ["Cooldown: wall chest stretch at 3 heights, 1 set of 30 seconds each side at each height",
          "Cross-body arm wrap, shoulder toward the spine, 1 set of 30 seconds each side",
          "Push one arm forward and round the upper back, 5 slow raises each side",
          "Hand on waist, pull the elbow forward and across, 1 set of 30 seconds each side",
          "Stick pass-overs (towel if no stick), pause at the tightest point, 1 set of 30 seconds",
          "Seated reach back, slide away from the hands, 1 set of 30 seconds"]],
        ["Hips", ["Cooldown: long kneeling lunge, squeeze the back glute, 1 set of 30 seconds each side",
          "Lunge holding the back foot (quad), 1 set of 30 seconds each side",
          "Reverse lunge hamstring reach, 1 set of 20 seconds each side",
          "Seated figure-4, then 90/90, 1 set of 20 seconds each side",
          "Standing straddle toward middle splits, 1 set of 60 seconds",
          "Butterfly, knees held open, then fold forward, 1 set of 20 seconds"]],
        ["Legs", ["Cooldown: standing breath-led forward fold, 1 set of 45 seconds",
          "Crossed-leg fold toward the IT band, 1 set of 45 seconds each side",
          "Seated straddle, reach down each leg, 1 set of 30 seconds each side",
          "Lying spinal twist, look at the opposite hand, 1 set of 30 seconds each side",
          "Downward dog calf walks, 5 steps each side at 3 angles",
          "Standing quad stretch plus glute squeeze, 1 set of 40 seconds each side"]],
        ["Core + back", ["Cooldown: knee hug and rock, 10 times",
          "Bridge at your level, 1 set of 60 seconds",
          "Standing side bend with elbow pull, 1 set of 20 seconds each side",
          "Seated twist, elbow outside the crossed knee, 1 set of 30 seconds each side"]],
        ["Neck", ["Cooldown: ear to shoulder at 3 head angles, 1 set of 30 seconds each side",
          "Chin to chest, then toward each shoulder, 1 set of 30 seconds each",
          "Slow neck circles, 5 each way"]]],
      warmups: []
    }
  };
  // Wording helpers, so sentences stay natural: poss(c.title) → "Coach Tom's", poss(c.name) → "Tom's", cap(c.his) → "His".
  c.poss = function (who) { return who + "'s"; };
  c.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  g.HMF_COACH = c;
})(typeof self !== "undefined" ? self : this);  // self: the page and the service worker (importScripts) alike
