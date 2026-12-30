// XI-FREE (28 Dec 2026). Coach Tom's demo clips and free workout tracks from this site, for every member.
// Tom on the 28 Dec call: his demo clips for free members AND 1:1 clients; the free tracks from his courses (Pushing,
// Pulling, Legs, stretching) with "Full lessons in Body Improvement Club" links; free members build their own week.
//   true  → media/clips.json (+ media/clips/*.mp4, played on tap) and media/tracks.json load for everyone (private.js).
//   false → back to before: clips and tracks only on Luke's devices, from his Mac over Tailscale. Bump this file's ?v= in
//           index.html after changing it (the service worker fetches this file network-first anyway, so phones pick the
//           change up on their next online visit). The media files can stay; nothing asks for them.
window.HMF_PUBLIC_MEDIA = true;
// The "▶ Exercise demos" library (search, every clip) for everyone too. false: Luke's devices only, as before.
window.HMF_PUBLIC_LIBRARY = true;
// Other coaches' YouTube demos (media/youtube.json, played from YouTube on tap) and the "Search YouTube" link, for exercises
// Coach Tom has no clip of yet, for everyone (Luke, 29 Dec 2026). false: Luke's devices only, as before.
window.HMF_PUBLIC_YOUTUBE = true;
// Raise when media/clips.json, media/youtube.json or media/tracks.json changes, so phones fetch the new lists at once.
window.HMF_MEDIA_V = "20261229all";
