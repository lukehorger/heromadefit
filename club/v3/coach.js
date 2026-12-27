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
    // His free intake call (fitcall.js, Luke-only for now), exactly as his Instagram bot sends it (27 Dec 2026, D46: was
    // hard-wired in fitcall.js). Empty: no intake-call card.
    introCall: "https://calendly.com/thomas-ashmanathletics/30min",
    intro: "", photo: "",
    // Who this coach asks for help, and who reads the app's bug reports (D51, 27 Dec 2026): "Ask Luke for a new link",
    // "Broken things go to Luke, who builds this app". The dashboard and the feedback box take the name from here.
    support: "Luke",
    // Notes under "Add a pack" on the dashboard about this coach's own packs (D51): only while they're drafts.
    packNotes: {
      cooldowns: "Cooldown packs are drafts from your stretching routine until you mark the Google Doc.",
      warmups: "Warm-up packs are drafts made from moves in your plans, for your yes, changes or no."
    },
    // Stretching packs (Tom, 23 Dec 2026): from his own full body stretching routine on Skool. DRAFT until he marks the
    // Google Doc "Coach Tom - cooldown stretching packs"; then these lines and names follow his yay / nay / edits.
    // Warm-up packs (26 Dec 2026): DRAFTED BY FIT, not Tom's own routine, for his yes / edit / no on the 28 Dec 2026 call.
    // Made only from moves already in his plans and Skool lessons (ankle warm-up, arm circles, wall twist, side lunges,
    // thread the needle, scapular push-ups, downward dog to upward dog, bounce and shake out); a band, a stick or towel and
    // bodyweight only. Shown behind the same packs flag as the cooldowns. Holds are written "1 set of 30 seconds" so the
    // client's countdown timer runs ("each side" runs both sides in turn); write timed lines in seconds, not minutes.
    // Each warm-up line says "rest 10 seconds", so the rest timer doesn't run its usual 90 seconds between sets and moves.
    packs: {
      cooldowns: [
        ["Shoulders + chest", ["Cooldown: wall chest stretch at 3 heights, 1 set of 30 seconds each side at each height, no rest",
          "Cross-body arm wrap, shoulder toward the spine, 1 set of 30 seconds each side, no rest",
          "Push one arm forward and round the upper back, 5 slow raises each side, no rest",
          "Hand on waist, pull the elbow forward and across, 1 set of 30 seconds each side, no rest",
          "Stick pass-overs (towel if no stick), pause at the tightest point, 1 set of 30 seconds, no rest",
          "Seated reach back, slide away from the hands, 1 set of 30 seconds, no rest"]],
        ["Hips", ["Cooldown: long kneeling lunge, squeeze the back glute, 1 set of 30 seconds each side, no rest",
          "Lunge holding the back foot (quad), 1 set of 30 seconds each side, no rest",
          "Reverse lunge hamstring reach, 1 set of 20 seconds each side, no rest",
          "Seated figure-4, then 90/90, 1 set of 20 seconds each side, no rest",
          "Standing straddle toward middle splits, 1 set of 60 seconds, no rest",
          "Butterfly, knees held open, then fold forward, 1 set of 20 seconds, no rest"]],
        ["Legs", ["Cooldown: standing breath-led forward fold, 1 set of 45 seconds, no rest",
          "Crossed-leg fold toward the IT band, 1 set of 45 seconds each side, no rest",
          "Seated straddle, reach down each leg, 1 set of 30 seconds each side, no rest",
          "Lying spinal twist, look at the opposite hand, 1 set of 30 seconds each side, no rest",
          "Downward dog calf walks, 5 steps each side at 3 angles, no rest",
          "Standing quad stretch plus glute squeeze, 1 set of 40 seconds each side, no rest"]],
        ["Core + back", ["Cooldown: knee hug and rock, 10 times, no rest",
          "Bridge at your level, 1 set of 60 seconds, no rest",
          "Standing side bend with elbow pull, 1 set of 20 seconds each side, no rest",
          "Seated twist, elbow outside the crossed knee, 1 set of 30 seconds each side, no rest"]],
        ["Neck", ["Cooldown: ear to shoulder at 3 head angles, 1 set of 30 seconds each side, no rest",
          "Chin to chest, then toward each shoulder, 1 set of 30 seconds each, no rest",
          "Slow neck circles, 5 each way, no rest"]]],
      warmups: [
        ["Lower body day", ["Warm-up: jumping jacks or an easy jog on the spot, finish with quick bounces on your toes, 1 set of 90 seconds, rest 10 seconds",
          "Ankle rocks, up on the toes, back on the heels, then roll onto the outside and inside edges, 10 of each, rest 10 seconds",
          "Deep side lunges, sit back into one hip and keep the other leg straight, 1 set of 8 each side, rest 10 seconds",
          "World's greatest stretch, long lunge, elbow down inside the front foot, then reach that arm to the ceiling, 5 each side, rest 10 seconds",
          "Glute bridges, squeeze hard at the top for 2 seconds, 1 set of 12, rest 10 seconds",
          "Hip hinge, hands on hips, push the hips back until the backs of the legs pull, then stand tall, 1 set of 10, rest 10 seconds",
          "Bodyweight squats, slow on the way down, chest up, knees over the toes, 2 sets of 10, rest 10 seconds"]],
        ["Upper body day", ["Warm-up: jumping jacks, or jog on the spot swinging the arms from a big hug to wide open, 1 set of 90 seconds, rest 10 seconds",
          "One-arm circles, reach tall and draw big slow circles, 10 forward then 10 back each arm, rest 10 seconds",
          "Stick pass-overs (towel if no stick), wide grip, slowly over the head and behind you, 1 set of 10, rest 10 seconds",
          "Thread the needle, on hands and knees, reach one arm under, then open it up to the ceiling, 6 each side, rest 10 seconds",
          "Band pull-aparts (or pull a towel apart hard), arms straight, squeeze the shoulder blades together, 2 sets of 15, rest 10 seconds",
          "Scapular push-ups, arms straight, let the chest sink between the shoulders, then push the floor away, 1 set of 10, rest 10 seconds",
          "Downward dog to upward dog, slow and smooth, breathe out as you come up, 1 set of 6, rest 10 seconds"]],
        ["Full body / run day", ["Warm-up: brisk walk building to an easy jog (or jog on the spot), 1 set of 120 seconds, rest 10 seconds",
          "Ankle rocks, up on the toes, back on the heels, then roll onto the outside and inside edges, 10 of each, rest 10 seconds",
          "World's greatest stretch, long lunge, elbow down inside the front foot, then reach that arm to the ceiling, 5 each side, rest 10 seconds",
          "Wall twist, stand a small step in front of a wall facing away, turn and put both hands on it, 6 each side, rest 10 seconds",
          "Glute bridges, squeeze hard at the top for 2 seconds, 1 set of 12, rest 10 seconds",
          "Squat to reach, sit into a bodyweight squat, then stand and reach both arms up tall, 1 set of 10, rest 10 seconds",
          "Bounce on your toes and shake out the arms, quick and light, 1 set of 30 seconds, rest 10 seconds"]]]
    }
  };
  // Wording helpers, so sentences stay natural: poss(c.title) → "Coach Tom's", poss(c.name) → "Tom's", cap(c.his) → "His".
  c.poss = function (who) { return who + "'s"; };
  c.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  g.HMF_COACH = c;
})(typeof self !== "undefined" ? self : this);  // self: the page and the service worker (importScripts) alike
