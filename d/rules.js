// The dare page's rules (balagangames.com/d?CODE): pure functions, no page. A friend who hid in Sneaklings sends the
// link; whoever opens it gets one try at finding them, right here (game repo: docs/superpowers/specs/
// 2026-12-17-dares-design.md §4, build spec §4). The numbers are the game's (scripts/dares/, NetConfig, TauntRules);
// `node d/rules.test.js` checks them. The run is the game's DareRun bytes, so the hider's replay plays a browser try too.
(function (root) {
  "use strict";
  var ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // DareConfig.CODE_ALPHABET: no 0/1/I/O
  var CODE_LEN = 6;

  var T = {
    SEEK_S: 90,                       // DareConfig.SEEK_S: one try is 1:30
    TICK_S: 10,                       // CountdownRules.URGENCY_WINDOW_S: the last seconds tick aloud, one a second
    MAP_PX: 2400,                     // the map in world px, its centre at 0,0
    SCENE_PX: 1200,                   // the baked scene picture: world / 2
    LIGHT_PX: 450,                    // NetConfig.SEEKER_VISION_RADIUS_PX: the looker's light, and HOT
    WARM_PX: 1000,                    // RoundConfig.TAUNT_WARM_RADIUS_PX: WARM, else COLD
    WALK_PX_S: 520,                   // the looker walks towards the finger at the game's walk speed
    VIEW_PX: 1080,                    // world px across the view's short side (the game's 1080 x 1920)
    CATCH_PAD_PX: 50,                 // the game's catch: 50 px past the body...
    CATCH_HALF_K: 1.5,                // ...and never less than 1.5 x the body's half-size (forgiving on a phone)
    BODY_PX: 200,                     // a body's size when the dare doesn't say
    STICKER_PX_PER_WORLD: 1,          // the game bakes sticker.webp at 1 px per world px, centred on the spot (turn and outline included: `DarePics.STICKER_K`)
    CLUE_AT: [0.40, 0.75, 0.90],      // RoundConfig.CLUE_LEVEL_FRACTIONS of the clock
    HZ: 10,                           // DareConfig.RUN_HZ
    ZOOM: 64,                         // the view's zoom per sample, 1/64 steps; the browser's is always 1.0
    RUN_VERSION: 1,
    RUN_MAX_BYTES: 16384,
    SIGHT_MIN_S: 0.8,                 // DareMomentRules.SIGHT_MIN_S: "in their light" counts from 0.8 s
    STEP_S: 0.05,                     // DareMomentRules.STEP_S
    NAME_MAX: 24,                     // the server's NAME_MAX_CHARS
    TAP_SLOP_PX: 14,                  // screen px a finger may slide and still be a tap
    TAP_MAX_MS: 450
  };
  // DareBalloonRules: one balloon somewhere in 12-45 s; two at 12-40 s and 62-78 s, so 12 s are left to use the hint.
  var BALLOONS = { 1: [[12, 45]], 2: [[12, 40], [62, 78]] };
  var KIND = { TAP: 1, BALLOON: 2, FOUND: 3 };
  var BAND = ["HOT", "WARM", "COLD"];

  // The dare's code in "?K7QX2M", "?k7qx2m&api=...", or "". `len`: another page's (a friend link's has 8, /f).
  function codeFromQuery(search, len) {
    len = len || CODE_LEN;
    var items = String(search || "").replace(/^\?/, "").split("&");
    for (var i = 0; i < items.length; i++) {
      if (!items[i] || items[i].indexOf("=") >= 0) continue;
      var code;
      try { code = decodeURIComponent(items[i]); } catch (e) { return ""; }
      code = code.toUpperCase().replace(/[\s-]/g, "");
      if (code.length !== len) return "";
      for (var k = 0; k < len; k++) if (ALPHABET.indexOf(code[k]) < 0) return "";
      return code;
    }
    return "";
  }

  // The album server: production, or ?api=http://127.0.0.1:8803 when the page itself runs on this machine.
  function apiBase(search, hostname) {
    var local = /^(localhost|127\.0\.0\.1)$/.test(String(hostname || ""));
    var q = new URLSearchParams(search || ""), api = q.get("api");
    if (local && api && /^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(api)) return api.replace(/\/$/, "") + "/v1";
    return "https://sneaklings-album.balagangames.workers.dev/v1";
  }

  // What the name field keeps: trimmed, one space between words, at most 24 characters; "" is not a name.
  function cleanName(s) {
    var t = String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
    return Array.from(t).slice(0, T.NAME_MAX).join("").trim();
  }

  // 32 hex characters from `bytes` (16 random bytes).
  function token(bytes) {
    var s = "";
    for (var i = 0; i < 16; i++) s += ((bytes[i] & 255) + 256).toString(16).slice(1);
    return s;
  }

  // The throw times, seconds into the try, ascending. `rand` returns [0, 1).
  function balloonTimes(n, rand) {
    var w = BALLOONS[Math.max(0, Math.min(2, n | 0))] || [];
    return w.map(function (r) { return r[0] + rand() * (r[1] - r[0]); });
  }

  // The band a balloon splashes: 0 HOT (inside the light), 1 WARM, 2 COLD. Both edges count in.
  function band(px) { return px <= T.LIGHT_PX ? 0 : px <= T.WARM_PX ? 1 : 2; }

  // How near the spot a tap has to land to catch.
  function catchReach(size) {
    var h = (size > 0 ? size : T.BODY_PX) / 2;
    return Math.max(h + T.CATCH_PAD_PX, h * T.CATCH_HALF_K);
  }

  // A tap at `tap` with the light at `looker`: "caught", "dark" (on them, but out of the light) or "miss".
  function judgeTap(tap, looker, spot, size) {
    var onThem = dist(tap, spot) <= catchReach(size);
    if (dist(tap, looker) > T.LIGHT_PX) return onThem ? "dark" : "far";
    return onThem ? "caught" : "miss";
  }

  // The light walks from `p` towards `to`, at most WALK_PX_S x dt, and never off the map.
  function walk(p, to, dt) {
    var dx = to[0] - p[0], dy = to[1] - p[1], d = Math.hypot(dx, dy), s = T.WALK_PX_S * dt, e = T.MAP_PX / 2;
    var q = d <= s ? [to[0], to[1]] : [p[0] + dx / d * s, p[1] + dy / d * s];
    return [Math.max(-e, Math.min(e, q[0])), Math.max(-e, Math.min(e, q[1]))];
  }

  // Where the light starts: the map's middle, unless they hide near it; then 900 px away from them, on the map.
  function startPoint(spot) {
    if (Math.hypot(spot[0], spot[1]) >= 700) return [0, 0];
    var a = Math.hypot(spot[0], spot[1]) < 1 ? Math.PI / 2 : Math.atan2(-spot[1], -spot[0]), e = T.MAP_PX / 2 - 200;
    return [Math.max(-e, Math.min(e, spot[0] + Math.cos(a) * 900)), Math.max(-e, Math.min(e, spot[1] + Math.sin(a) * 900))];
  }

  // A clue's words: a string, or {text}/{line}; "" when there is nothing to say.
  function clueWords(c) {
    if (c == null) return "";
    if (typeof c === "string") return c.trim();
    if (typeof c === "object") return String(c.text || c.line || c.clue || "").trim();
    return String(c).trim();
  }
  var article = function (w) { return /^[aeiou]/i.test(w) ? "an" : "a"; };

  // The clue ladder: [{at (s), lead, word}]. The dare's clues at 40, 75 and 90% of the clock; none: the shape at 90%.
  function clueLadder(clues, shapeName, seekS) {
    var S = seekS || T.SEEK_S, list = Array.isArray(clues) ? clues.map(clueWords).filter(Boolean).slice(0, 3) : [];
    if (!list.length) {
      var w = String(shapeName || "").trim().toLowerCase();
      return w ? [{ at: S * T.CLUE_AT[2], lead: "clue: they’re " + article(w) + " ", word: w }] : [];
    }
    var at = list.length === 1 ? [T.CLUE_AT[0]] : list.length === 2 ? [T.CLUE_AT[0], T.CLUE_AT[1]] : T.CLUE_AT;
    return list.map(function (c, i) { return { at: S * at[i], lead: /^clue\b/i.test(c) ? "" : "clue: ", word: c }; });
  }

  // m:ss, never below 0:00.
  function clock(s) { var t = Math.max(0, Math.floor(s)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }

  // ---- the run (DareRun): samples at 10 Hz for the whole try, and what happened ----
  function newRun() { return { hz: T.HZ, pts: [], events: [] }; }
  // Adds every sample due up to `t` seconds, at `p` (the light's point now; a slow frame fills the gap with it).
  function sampleTo(run, t, p) {
    while (run.pts.length <= Math.floor(t * run.hz + 1e-6)) run.pts.push([Math.round(p[0]), Math.round(p[1])]);
  }
  function note(run, kind, t, at, arg) {
    run.events.push({ kind: kind, ms: Math.max(0, Math.round(t * 1000)), x: Math.round(at[0]), y: Math.round(at[1]), arg: (arg | 0) & 255 });
  }
  var i16 = function (v) { return Math.max(-32768, Math.min(32767, Math.round(v))); };
  // Little endian: "DRUN", u8 version, u8 hz, u16 n, n x (i16 x, i16 y, u8 zoom), u16 m, m x (u8 kind, u32 ms, i16 x, i16 y, u8 arg).
  function encodeRun(run) {
    var n = Math.min(run.pts.length, 65535), m = Math.min(run.events.length, 65535);
    var b = new Uint8Array(8 + n * 5 + 2 + m * 10), v = new DataView(b.buffer), o = 8;
    b.set([68, 82, 85, 78], 0); v.setUint8(4, T.RUN_VERSION); v.setUint8(5, run.hz); v.setUint16(6, n, true);
    for (var i = 0; i < n; i++) { v.setInt16(o, i16(run.pts[i][0]), true); v.setInt16(o + 2, i16(run.pts[i][1]), true); v.setUint8(o + 4, T.ZOOM); o += 5; }
    v.setUint16(o, m, true); o += 2;
    for (var j = 0; j < m; j++) { var e = run.events[j]; v.setUint8(o, e.kind); v.setUint32(o + 1, e.ms, true); v.setInt16(o + 5, i16(e.x), true); v.setInt16(o + 7, i16(e.y), true); v.setUint8(o + 9, e.arg); o += 10; }
    return b;
  }
  // The run back from its bytes, or null for anything that isn't one (as DareRun.decode).
  function decodeRun(b) {
    if (!b || b.length < 10 || b.length > T.RUN_MAX_BYTES) return null;
    var v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== "DRUN" || b[4] !== T.RUN_VERSION || !b[5]) return null;
    var n = v.getUint16(6, true), run = { hz: b[5], pts: [], zoom: [], events: [] }, o = 8;
    if (b.length < 8 + n * 5 + 2) return null;
    for (var i = 0; i < n; i++) { run.pts.push([v.getInt16(o, true), v.getInt16(o + 2, true)]); run.zoom.push(b[o + 4]); o += 5; }
    var m = v.getUint16(o, true); o += 2;
    if (b.length !== o + m * 10) return null;
    for (var j = 0, last = -1; j < m; j++) {
      var e = { kind: b[o], ms: v.getUint32(o + 1, true), x: v.getInt16(o + 5, true), y: v.getInt16(o + 7, true), arg: b[o + 9] };
      if (e.kind < 1 || e.kind > 3 || e.ms < last) return null;
      last = e.ms; run.events.push(e); o += 10;
    }
    return run;
  }
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function base64(b) {
    var s = "";
    for (var i = 0; i < b.length; i += 3) {
      var n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0);
      s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : "=") + (i + 2 < b.length ? B64[n & 63] : "=");
    }
    return s;
  }
  function unbase64(s) {
    s = String(s).replace(/=+$/, ""); var out = [], acc = 0, bits = 0;
    for (var i = 0; i < s.length; i++) { var k = B64.indexOf(s[i]); if (k < 0) return null; acc = (acc << 6) | k; bits += 6; if (bits >= 8) { bits -= 8; out.push(acc >> bits & 255); } }
    return new Uint8Array(out);
  }

  // ---- what the try comes to (DareMomentRules.tally): judged from the run itself, as the hider's replay will ----
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function at(run, t) {
    var p = run.pts; if (!p.length) return [0, 0];
    var f = Math.max(0, Math.min(p.length - 1, t * run.hz)), i = Math.floor(f);
    if (i >= p.length - 1) return p[p.length - 1];
    return [p[i][0] + (p[i + 1][0] - p[i][0]) * (f - i), p[i][1] + (p[i + 1][1] - p[i][1]) * (f - i)];
  }
  function endOf(run) {
    for (var i = 0; i < run.events.length; i++) if (run.events[i].kind === KIND.FOUND) return run.events[i].ms / 1000;
    return Math.min(Math.max(0, (run.pts.length - 1) / run.hz), T.SEEK_S);
  }
  // {times (in their light, 0.8 s or more each), sight_s, closest_px, wrong, end_s}
  function tally(run, spot) {
    var end = endOf(run), a = -1, times = 0, sight = 0, best = Infinity, wrong = 0;
    for (var t = 0; t <= end + 1e-4; t += T.STEP_S) {
      var d = dist(at(run, t), spot), on = d < T.LIGHT_PX;
      if (d < best) best = d;
      if (on && a < 0) a = t;
      if (!on && a >= 0) { if (t - a >= T.SIGHT_MIN_S) { times++; sight += t - a; } a = -1; }
    }
    if (a >= 0 && end - a >= T.SIGHT_MIN_S) { times++; sight += end - a; }
    run.events.forEach(function (e) { if (e.kind === KIND.TAP && !e.arg && e.ms / 1000 <= end) wrong++; });
    return { times: times, sight_s: sight, closest_px: best === Infinity ? 0 : best, wrong: wrong, end_s: end };
  }

  // ---- the words (DareCopyRules, from the looker's side) ----
  var upper = function (n) { return String(n || "").trim().toUpperCase(); };
  function resultTitle(found, name) { return found ? "YOU FOUND " + upper(name) + "!" : upper(name) + " FOOLED YOU!"; }
  function timesWord(n) { return n === 1 ? "once" : n === 2 ? "twice" : n + " times"; }
  function resultLine(found, t) {
    if (found) return "You found them in " + clock(t.end_s) + "." + (t.wrong ? " " + (t.wrong === 1 ? "1 wrong tap" : t.wrong + " wrong taps") + " first." : "");
    if (t.times > 0) { var w = timesWord(t.times); return "You looked right at them. " + w[0].toUpperCase() + w.slice(1) + "."; }
    return "You didn’t find them.";
  }
  // "4 friends tried · 1 found them" (the tally includes this try).
  function triesLine(tries) {
    var n = tries && tries.n | 0, f = tries && tries.found | 0;
    if (n <= 1) return "You’re the first to try";
    return n + " friends tried · " + (f ? f + " found them" : "nobody found them");
  }

  // ---- links ----
  // The Play link carries the try through the install: the game joins it to the new player (build spec §1).
  function playUrl(stores, code, tok) {
    var url = stores.play.url, r = "utm_source=dare&utm_medium=web&utm_campaign=dare";
    if (tok) r += "&utm_content=" + tok + "&utm_term=" + code;
    return url + "&referrer=" + encodeURIComponent(r);
  }
  function storeUrl(key, stores, code, tok) {
    if (key === "play") return playUrl(stores, code, tok);
    if (key === "steam") return stores.steam.url + "/?utm_source=dare&utm_medium=web&utm_campaign=dare";
    if (key === "appstore" && stores.appstore.pt)
      return stores.appstore.url.replace("/app/", "/app/apple-store/") + "?pt=" + stores.appstore.pt + "&ct=dare&mt=8";
    return stores[key].url;
  }
  // Android: open the installed game on this dare (its link filter takes /d), the try's token along.
  function intentUrl(code, tok) {
    return "intent://balagangames.com/d?" + code + (tok ? "&t=" + tok : "") + "#Intent;scheme=https;package=com.balagangames.sneaklings.game;end";
  }

  // One step of one visit, as PostHog wants it. No name, no cookie, no code: `visit` dies with the page.
  function event(key, visit, props, when) {
    var p = { $process_person_profile: false, $geoip_disable: true, $lib: "web-dare" };
    for (var k in props) p["web_" + k] = props[k];
    return { api_key: key, event: "web_dare", distinct_id: "web-" + visit, timestamp: when, properties: p };
  }

  var api = {
    T: T, KIND: KIND, BAND: BAND, ALPHABET: ALPHABET, codeFromQuery: codeFromQuery, apiBase: apiBase, cleanName: cleanName, token: token,
    balloonTimes: balloonTimes, band: band, catchReach: catchReach, judgeTap: judgeTap, walk: walk, startPoint: startPoint,
    clueLadder: clueLadder, clock: clock, newRun: newRun, sampleTo: sampleTo, note: note, encodeRun: encodeRun, decodeRun: decodeRun,
    base64: base64, unbase64: unbase64, dist: dist, tally: tally, resultTitle: resultTitle, resultLine: resultLine, triesLine: triesLine,
    storeUrl: storeUrl, intentUrl: intentUrl, event: event
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DareRules = api;
})(this);
