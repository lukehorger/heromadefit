// Tommy's v3 web app (18 Nov 2026): shows the phone notifications the Mac sends (sync/src/fitcoach/push.py) and opens
// the right page when one is tapped.
//
// Offline (Luke, 23 Dec 2026: "workout plan and tracking should still work via local memory"): the client page
// (index.html, or the folder URL) is fetched from the network first and kept here as a fallback, so it still opens with
// no connection. Its scripts, pictures and fonts are served from here first and refreshed in the background; a new
// deploy reaches people because the page is always fetched fresh when online and its scripts carry ?v= versions.
// Never touched: POSTs (the Apps Script), app-latest.json, coach.html and anything on other hosts but Google Fonts.
// The coach's name for a notification that comes without a title (coach.js, Release C part 2). If it can't load, the
// worker still starts and such a notification says "Hero Made Fit".
try { importScripts("coach.js"); } catch (e) {}
var CACHE = "hmf-client-v1";  // raise when this file's caching changes; activate removes the older caches
var FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
var PAGE_WAIT_MS = 6000;      // a slow network (not none) falls back to the saved page after this (see pageResponse)

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("hmf-client-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function scopePath() { return new URL(self.registration.scope).pathname; }
// "" or "index.html" inside the scope: the client page.
function isClientPage(url) {
  if (url.origin !== self.location.origin) return false;
  var sp = scopePath(); if (url.pathname.indexOf(sp) !== 0) return false;
  var rest = url.pathname.slice(sp.length);
  return rest === "" || rest === "index.html";
}
function isAsset(url) {
  if (url.origin !== self.location.origin) return false;
  var sp = scopePath(); if (url.pathname.indexOf(sp) !== 0) return false;
  var rest = url.pathname.slice(sp.length);
  if (!rest || rest === "index.html" || /\.html$/.test(rest)) return false;  // pages: only the client page, handled above
  if (rest === "sw.js" || rest === "app-latest.json") return false;           // always the network
  return /\.(js|png|jpe?g|webp|svg|json|css|woff2?)$/.test(rest);
}
function pageKey(url) { var u = new URL(url); u.hash = ""; return u.href; }
function ok(res) { return res && (res.ok || res.type === "opaque"); }

// The page: network first; on failure (or a very slow answer) the saved copy. Any copy of the page will do, since the
// folder URL and index.html are the same file and ?friend / ?preview only change what the script draws.
// R3-17 (27 Dec 2026): the saved page must match the scripts saved with it. A network page that wins is saved at once (its
// scripts load next, through assetResponse). One that comes after the saved copy was served (over PAGE_WAIT_MS) is saved
// only once its own ?v= scripts and styles are saved too (storeWithAssets): the page that ran was the older one, and it
// lists only its own scripts, so saving the newer page alone left one that opened blank with no signal.
function pageResponse(req, ev) {
  var key = pageKey(req.url), finish = null;
  if (ev && ev.waitUntil) ev.waitUntil(new Promise(function (r) { finish = r; }));  // keeps the worker up for the saving
  function end() { if (finish) finish(); }
  var net = fetch(req);
  function saved() {
    return caches.open(CACHE).then(function (c) {
      return c.match(key).then(function (hit) { return hit || c.match(key, { ignoreSearch: true }); }).then(function (hit) {
        if (hit) return hit;
        return c.keys().then(function (reqs) {
          var any = reqs.filter(function (r) { return isClientPage(new URL(r.url)); })[0];
          return any ? c.match(any) : null;
        });
      });
    });
  }
  return new Promise(function (resolve, reject) {
    var done = false;
    var timer = setTimeout(function () { saved().then(function (hit) { if (hit && !done) { done = true; resolve(hit); } }); }, PAGE_WAIT_MS);
    net.then(function (res) {
      clearTimeout(timer);
      var copy = res && res.ok ? res.clone() : null;
      if (!done) {
        done = true; resolve(res);
        if (copy) caches.open(CACHE).then(function (c) { return c.put(key, copy); }).then(end, end); else end();
      } else if (copy) storeWithAssets(key, copy).then(end, end);
      else end();
    }, function (err) {
      clearTimeout(timer);
      saved().then(function (hit) { if (!done) { done = true; if (hit) resolve(hit); else reject(err); } end(); }, function () {
        if (!done) { done = true; reject(err); } end(); });
    });
  });
}

// The same-origin scripts and styles a page's HTML loads (<script src>, <link href>), as absolute URLs.
function pageAssets(html, base) {
  var out = [], rx = /<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi, m;
  while ((m = rx.exec(html))) {
    try { var u = new URL(m[1], base); if (isAsset(u) && /\.(js|css)$/.test(u.pathname) && out.indexOf(u.href) === -1) out.push(u.href); } catch (e) {}
  }
  return out;
}
// R3-17: save a page that came late only after every script and style it loads is saved; if any can't be fetched now,
// the older page stays (it still matches its scripts) and the next quick open saves the new one.
function storeWithAssets(key, res) {
  return res.clone().text().then(function (html) {
    return caches.open(CACHE).then(function (c) {
      return Promise.all(pageAssets(html, key).map(function (u) {
        return c.match(u).then(function (hit) {
          if (hit) return;
          return fetch(u).then(function (r) { if (!ok(r)) throw new Error("not saved"); return c.put(u, r); });
        });
      })).then(function () { return c.put(key, res); });
    });
  }).catch(function () {});
}

// Scripts, pictures, fonts: the saved copy straight away, refreshed in the background; the network when there is none.
// Google's font CSS is asked for with CORS, so it's saved as a normal (not opaque) answer.
function assetResponse(req, url) {
  var font = FONT_HOSTS.indexOf(url.hostname) !== -1;
  var fetchReq = font ? new Request(url.href, { mode: "cors", credentials: "omit" }) : req;
  return caches.open(CACHE).then(function (c) {
    return c.match(url.href).then(function (hit) {
      var net = fetch(fetchReq).then(function (res) {
        if (ok(res)) c.put(url.href, res.clone());
        return res;
      });
      if (hit) { net.catch(function () {}); return hit; }
      return net.catch(function (err) { return font ? fetch(req) : Promise.reject(err); });
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;  // the Apps Script POSTs go straight through
  var url = new URL(req.url);
  if (req.mode === "navigate" || (req.destination === "document")) {
    if (isClientPage(url)) e.respondWith(pageResponse(req, e));
    return;
  }
  if (isAsset(url) || FONT_HOSTS.indexOf(url.hostname) !== -1) e.respondWith(assetResponse(req, url));
});

// The client page lists what it loaded (its own URL, scripts, styles, pictures) once the worker is running, so the very
// first visit, which loaded before the worker was in charge, is saved too. Old ?v= versions of the same files go.
self.addEventListener("message", function (e) {
  var d = e.data || {};
  if (d.type !== "cache-urls" || !Array.isArray(d.urls)) return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    var want = {}, jobs = [];
    d.urls.forEach(function (raw) {
      var u; try { u = new URL(raw, self.registration.scope); } catch (err) { return; }
      var font = FONT_HOSTS.indexOf(u.hostname) !== -1, page = isClientPage(u);
      if (!page && !font && !isAsset(u)) return;
      var key = page ? pageKey(u.href) : u.href;
      want[key] = true;
      jobs.push(c.match(key).then(function (hit) {
        if (hit) return;  // the page itself stays fresh through its own (network-first) loads
        return fetch(font ? new Request(u.href, { mode: "cors", credentials: "omit" }) : key)
          .then(function (res) { if (ok(res)) return c.put(key, res); }).catch(function () {});
      }));
    });
    return Promise.all(jobs).then(function () { return c.keys(); }).then(function (reqs) {
      // R3-17: what any saved copy of the client page loads stays, so an older page that ran (after a slow open) can't
      // drop the scripts of the newer page saved meanwhile.
      // R4-13 (27 Dec 2026): and any of those not saved yet are fetched now. Yesterday's worker could save a late page
      // without its scripts; this worker keeps that page (same CACHE), and the older page that ran posts only its own
      // scripts, so the saved page opened blank offline.
      var pages = reqs.filter(function (r) { return isClientPage(new URL(r.url)); });
      return Promise.all(pages.map(function (r) {
        return c.match(r).then(function (res) { return res ? res.text() : ""; }).then(function (html) {
          return Promise.all(pageAssets(html, r.url).map(function (u) {
            want[u] = true;
            return c.match(u).then(function (hit) {
              if (hit) return;
              return fetch(u).then(function (res) { if (ok(res)) return c.put(u, res); }).catch(function () {});
            });
          }));
        }).catch(function () {});
      })).then(function () { return reqs; });
    }).then(function (reqs) {
      // Drop older versions of files the page now loads with a different ?v=, so the cache doesn't grow with each deploy.
      var paths = {}; Object.keys(want).forEach(function (k) { var u = new URL(k); paths[u.origin + u.pathname] = true; });
      return Promise.all(reqs.filter(function (r) {
        var u = new URL(r.url);
        return !want[r.url] && paths[u.origin + u.pathname] && !isClientPage(u) && FONT_HOSTS.indexOf(u.hostname) === -1;
      }).map(function (r) { return c.delete(r); }));
    });
  }));
});

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || (self.HMF_COACH ? self.HMF_COACH.title : "Hero Made Fit"), {
    body: d.body || "Something new is waiting for you.", tag: d.tag || undefined, renotify: !!d.tag,
    icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || "./" } }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  var page = url.split("#")[0];
  // D31 (27 Dec 2026): Tom's dashboard opened from a notice uses the key this phone keeps; without #n=1 the plain address is the demo.
  if (/\/coach\.html$/.test(page) && url.indexOf("#") === -1) url = page + "#n=1";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    // An open copy of the same page comes to the front and refreshes; otherwise a new one opens.
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.split("#")[0] === page && "focus" in list[i]) {
        list[i].postMessage({ type: "refresh" });
        return list[i].focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
