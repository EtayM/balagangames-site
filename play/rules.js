// The web round's rules (balagangames.com/play?TAG): pure functions, no page. An ad opens this page
// (game repo: docs/marketing/web-round.md). `node play/rules.test.js` checks them. The link's tag and
// the store links are the creator page's (c/creator.js), the device is the invite page's (j/invite.js).
(function (root) {
  "use strict";
  var N = 256;                 // a body is painted on an N x N canvas, as in the game
  // The game's guide rules (scripts/rules/guide_rules.gd): how near the line counts as painted, how much
  // of the line has to be, and its last samples always have to be, so a stroke can't end early.
  var REACH = 0.06 * N, MATCH = 0.7, TAIL = 3;
  var ARMS = ["exact", "assist"];

  // "?boost5&p=exact&test=1" -> {arm: "exact", test: true}. No (or an unknown) p: a coin toss.
  function options(search, random) {
    var q = new URLSearchParams(search || "");
    var arm = q.get("p");
    if (ARMS.indexOf(arm) < 0) arm = random < 0.5 ? "exact" : "assist";
    return { arm: arm, test: q.has("test") };
  }

  // The app whose own browser opened the page, or "browser".
  function inApp(userAgent) {
    var ua = String(userAgent || "");
    if (/Instagram/i.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    return "browser";
  }

  // [x0,y0,x1,y1,...] -> the same points joined by a smooth curve.
  function curve(p) {
    var n = p.length / 2, out = [];
    var at = function (i) { i = Math.max(0, Math.min(n - 1, i)); return [p[2 * i], p[2 * i + 1]]; };
    for (var i = 0; i < n - 1; i++) {
      var a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (var k = 0; k < 8; k++) {
        var t = k / 8;
        for (var m = 0; m < 2; m++)
          out.push(0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t +
            (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t));
      }
    }
    out.push(p[p.length - 2], p[p.length - 1]);
    return out;
  }

  // Points every `gap` along the line [x0,y0,x1,y1,...]: where a brush leaves its dabs.
  function along(p, gap) {
    var out = [[p[0], p[1]]], a = p[0], b = p[1], carry = 0;
    for (var i = 2; i < p.length; i += 2) {
      var dx = p[i] - a, dy = p[i + 1] - b, len = Math.hypot(dx, dy);
      if (!len) continue;
      var t = gap - carry;
      while (t <= len) { out.push([a + dx / len * t, b + dy / len * t]); t += gap; }
      carry = len - (t - gap); a = p[i]; b = p[i + 1];
    }
    return out;
  }

  // Marks every sample of the line that a stroke from a to b passes within reach of.
  function cover(samples, hit, a, b, reach) {
    reach = reach || REACH;
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    samples.forEach(function (s, i) {
      if (hit[i]) return;
      var t = l2 ? Math.max(0, Math.min(1, ((s[0] - a[0]) * dx + (s[1] - a[1]) * dy) / l2)) : 0;
      if (Math.hypot(s[0] - a[0] - dx * t, s[1] - a[1] - dy * t) <= reach) hit[i] = 1;
    });
  }

  // Has the line been traced? The game's own answer.
  function traced(hit) {
    var n = hit.length, sum = 0;
    if (!n) return false;
    for (var i = 0; i < n; i++) { sum += hit[i]; if (i >= n - TAIL && !hit[i]) return false; }
    return sum / n >= MATCH;
  }

  // Would the seeker walk past? The share of the body whose paint is the finished painting's colour there,
  // or within SLIP of there, so a wobbly line still counts. The three are RGBA bytes, N x N. Measured: every
  // step with a 9 px wobble 0.92, three clean steps 0.85, red and stick 0.66, red alone 0.55, one flat wrong colour 0.4.
  var SLIP = 6, NEAR_COLOUR = 62, FOOLED = 0.75;
  function match(paint, ideal, mask) {
    var off = [[0, 0]], n = 0, ok = 0;
    for (var k = 0; k < 8; k++) [SLIP, SLIP / 2].forEach(function (r) {
      off.push([Math.round(Math.cos(k * Math.PI / 4) * r), Math.round(Math.sin(k * Math.PI / 4) * r)]);
    });
    for (var y = 0; y < N; y += 3) for (var x = 0; x < N; x += 3) {
      var i = (y * N + x) * 4;
      if (mask[i + 3] < 200) continue;
      n++;
      if (paint[i + 3] < 130) continue;
      for (k = 0; k < off.length; k++) {
        var X = x + off[k][0], Y = y + off[k][1], j = (Y * N + X) * 4;
        if (X < 0 || Y < 0 || X >= N || Y >= N || mask[j + 3] < 200) continue;
        if (Math.hypot(paint[i] - ideal[j], paint[i + 1] - ideal[j + 1], paint[i + 2] - ideal[j + 2]) < NEAR_COLOUR) { ok++; break; }
      }
    }
    return n ? ok / n : 0;
  }

  // One step of one visit, as PostHog wants it. No name, no cookie: `visit` is a random number that dies with the page.
  function event(key, visit, props, when) {
    var p = { $process_person_profile: false, $geoip_disable: true, $lib: "web-round" };
    for (var k in props) p["web_" + k] = props[k];
    return { api_key: key, event: "web_round", distinct_id: "web-" + visit, timestamp: when, properties: p };
  }

  var api = { N: N, REACH: REACH, options: options, inApp: inApp, curve: curve, along: along, cover: cover, traced: traced, match: match, FOOLED: FOOLED, event: event };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RoundRules = api;
})(this);
