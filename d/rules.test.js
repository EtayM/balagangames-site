// node d/rules.test.js — checks the dare page's pure logic.
const assert = require("assert");
const R = require("./rules.js");

// The link: 6 characters of the game's alphabet, any case; anything else is no code.
assert.strictEqual(R.codeFromQuery("?K7QX2M"), "K7QX2M");
assert.strictEqual(R.codeFromQuery("?k7qx2m&api=http://127.0.0.1:8803"), "K7QX2M");
assert.strictEqual(R.codeFromQuery("?api=x&k7qx2m"), "K7QX2M");
assert.strictEqual(R.codeFromQuery("?K7QX2"), "");
assert.strictEqual(R.codeFromQuery("?K7QX2O"), "");      // no O
assert.strictEqual(R.codeFromQuery("?K7QX21"), "");      // no 1
assert.strictEqual(R.codeFromQuery(""), "");
assert.strictEqual(R.codeFromQuery("?%E0%A4%A"), "");    // a broken escape is no code, never a crash

// The server: production, unless the page runs on this machine and says where.
assert.strictEqual(R.apiBase("?K7QX2M&api=http://127.0.0.1:8803", "localhost"), "http://127.0.0.1:8803/v1");
assert.strictEqual(R.apiBase("?K7QX2M&api=http://evil.example", "localhost"), "https://sneaklings-album.balagangames.workers.dev/v1");
assert.strictEqual(R.apiBase("?K7QX2M&api=http://127.0.0.1:8803", "balagangames.com"), "https://sneaklings-album.balagangames.workers.dev/v1");

// Names: trimmed, one space, 24 at most.
assert.strictEqual(R.cleanName("  Bo   Peep  "), "Bo Peep");
assert.strictEqual(R.cleanName("   "), "");
assert.strictEqual(R.cleanName("x".repeat(30)).length, 24);
assert.strictEqual(R.token(Array.from({ length: 16 }, (_, i) => i * 17)), "00112233445566778899aabbccddeeff");

// Balloons, rolled as DareBalloonRules rolls them.
assert.deepStrictEqual(R.balloonTimes(0, () => 0.5), []);
assert.deepStrictEqual(R.balloonTimes(1, () => 0), [12]);
assert.deepStrictEqual(R.balloonTimes(1, () => 0.999999).map(Math.round), [45]);
assert.deepStrictEqual(R.balloonTimes(2, () => 0.5), [26, 70]);
assert.deepStrictEqual(R.balloonTimes(7, () => 0), [12, 62]);
for (let i = 0; i < 200; i++) { const [a, b] = R.balloonTimes(2, Math.random); assert.ok(a >= 12 && a <= 40 && b >= 62 && b <= 78); }
// The game's bands: HOT inside the light, WARM within 1000, COLD past it.
assert.deepStrictEqual([R.band(0), R.band(450), R.band(451), R.band(1000), R.band(1001)], [0, 0, 1, 1, 2]);

// A catch: in the light and on them (50 px past the body, never less than 1.5 x its half).
assert.strictEqual(R.catchReach(200), 150);
assert.strictEqual(R.catchReach(400), 300);
assert.strictEqual(R.catchReach(0), 150);
assert.strictEqual(R.judgeTap([100, 0], [0, 0], [100, 140], 200), "caught");
assert.strictEqual(R.judgeTap([100, 0], [0, 0], [100, 160], 200), "miss");
assert.strictEqual(R.judgeTap([600, 0], [0, 0], [600, 0], 200), "dark");
assert.strictEqual(R.judgeTap([900, 0], [0, 0], [0, 0], 200), "far");

// Walking: 520 px a second towards the finger, stopping on it, never off the map.
assert.deepStrictEqual(R.walk([0, 0], [1000, 0], 0.5), [260, 0]);
assert.deepStrictEqual(R.walk([0, 0], [100, 0], 0.5), [100, 0]);
assert.deepStrictEqual(R.walk([1190, 0], [1500, 0], 0.5), [1200, 0]);
assert.deepStrictEqual(R.startPoint([800, 400]), [0, 0]);
assert.ok(R.dist(R.startPoint([100, 50]), [100, 50]) > 850);

// Clues at 40, 75, 90% of 1:30; none: the shape at 90%.
assert.deepStrictEqual(R.clueLadder(["near the jar", "by something red", "clue: up high"], "Jar").map(c => [Math.round(c.at * 10) / 10, c.lead + c.word]),
  [[36, "clue: near the jar"], [67.5, "clue: by something red"], [81, "clue: up high"]]);
assert.deepStrictEqual(R.clueLadder([], "Plush Bear").map(c => [c.at, c.lead + c.word]), [[81, "clue: they’re a plush bear"]]);
assert.deepStrictEqual(R.clueLadder(null, "Armchair")[0].lead + R.clueLadder(null, "Armchair")[0].word, "clue: they’re an armchair");
assert.deepStrictEqual(R.clueLadder([{ text: "under a lamp" }], "Jar").map(c => c.at), [36]);
assert.deepStrictEqual(R.clueLadder([], ""), []);
assert.strictEqual(R.clock(90), "1:30"); assert.strictEqual(R.clock(9.9), "0:09"); assert.strictEqual(R.clock(-2), "0:00");

// The run's bytes, exactly: "DRUN", v1, 10 Hz, 2 samples, 2 events, little endian.
const run = R.newRun();
R.sampleTo(run, 0, [1, -2]);
R.sampleTo(run, 0.1, [300.4, -300.6]);
R.note(run, R.KIND.TAP, 0.05, [5, 6], 0);
R.note(run, R.KIND.FOUND, 70, [-1, 256], 0);
const want = Uint8Array.from([
  0x44, 0x52, 0x55, 0x4e, 1, 10, 2, 0,
  1, 0, 0xfe, 0xff, 64,
  0x2c, 0x01, 0xd3, 0xfe, 64,
  2, 0,
  1, 50, 0, 0, 0, 5, 0, 6, 0, 0,
  3, 0x70, 0x11, 0x01, 0, 0xff, 0xff, 0, 1, 0]);
assert.deepStrictEqual(R.encodeRun(run), want);
assert.strictEqual(R.base64(want), Buffer.from(want).toString("base64"));
assert.strictEqual(R.base64(Uint8Array.from([1])), "AQ==");
assert.strictEqual(R.base64(Uint8Array.from([1, 2])), "AQI=");
assert.deepStrictEqual(R.unbase64(R.base64(want)), want);
// It decodes back, and anything cut short or out of order is no run.
const back = R.decodeRun(want);
assert.deepStrictEqual(back.pts, [[1, -2], [300, -301]]);
assert.deepStrictEqual(back.events.map(e => [e.kind, e.ms, e.x, e.y, e.arg]), [[1, 50, 5, 6, 0], [3, 70000, -1, 256, 0]]);
assert.strictEqual(R.decodeRun(want.slice(0, want.length - 1)), null);
const swapped = want.slice(); swapped[30] = 1; swapped[31] = 0; swapped[32] = 0; swapped[33] = 0; // the find before the tap
assert.strictEqual(R.decodeRun(swapped), null);

// A whole try fills 90 s at 10 Hz: 901 samples, and stays under the server's 16 KB.
const full = R.newRun();
for (let t = 0; t <= 90; t += 1 / 60) R.sampleTo(full, t, [Math.cos(t) * 800, Math.sin(t) * 800]);
assert.strictEqual(full.pts.length, 901);
assert.ok(R.encodeRun(full).length < R.T.RUN_MAX_BYTES);

// What it comes to, judged from the run: twice in the light for 0.8 s or more; a brush past doesn't count.
const walkBy = R.newRun(), path = t => (t < 10 ? [1000, 0] : t < 12 ? [100, 0] : t < 20 ? [1000, 0] : t < 20.5 ? [100, 0] : t < 30 ? [1000, 0] : t < 33 ? [0, 0] : [1000, 0]);
for (let t = 0; t <= 90 + 1e-9; t += 0.1) R.sampleTo(walkBy, t, path(t));
R.note(walkBy, R.KIND.TAP, 31, [400, 0], 0);
const tl = R.tally(walkBy, [0, 0]);
assert.strictEqual(tl.times, 2);
assert.strictEqual(tl.wrong, 1);
assert.strictEqual(tl.closest_px, 0);
assert.ok(Math.abs(tl.sight_s - 5) < 0.4, tl.sight_s);
assert.strictEqual(tl.end_s, 90);

// The words.
assert.strictEqual(R.resultTitle(false, "Peeking Dustpan"), "PEEKING DUSTPAN FOOLED YOU!");
assert.strictEqual(R.resultTitle(true, " bo "), "YOU FOUND BO!");
assert.strictEqual(R.resultLine(false, { times: 2 }), "You looked right at them. Twice.");
assert.strictEqual(R.resultLine(false, { times: 0 }), "You didn’t find them.");
assert.strictEqual(R.resultLine(true, { wrong: 0, end_s: 41.7 }), "You found them in 0:41.");
assert.strictEqual(R.resultLine(true, { wrong: 2, end_s: 41.7 }), "You found them in 0:41. 2 wrong taps first.");
assert.strictEqual(R.triesLine({ n: 4, found: 1 }), "4 friends tried · 1 found them");
assert.strictEqual(R.triesLine({ n: 3, found: 0 }), "3 friends tried · nobody found them");
assert.strictEqual(R.triesLine({ n: 1, found: 0 }), "You’re the first to try");

// Links: Play carries the try's token (and the code) through the install, in creator.js's referrer pattern.
const S = { play: { url: "https://play.google.com/store/apps/details?id=x" }, steam: { url: "https://store.steampowered.com/app/1" }, appstore: { url: "https://apps.apple.com/app/id9", pt: "77" } };
const play = R.storeUrl("play", S, "K7QX2M", "ab".repeat(16));
assert.strictEqual(play, "https://play.google.com/store/apps/details?id=x&referrer=" + encodeURIComponent("utm_source=dare&utm_medium=web&utm_campaign=dare&utm_content=" + "ab".repeat(16) + "&utm_term=K7QX2M"));
assert.ok(!R.storeUrl("play", S, "K7QX2M", "").includes("utm_content"));
assert.strictEqual(R.storeUrl("appstore", S, "K7QX2M", "t"), "https://apps.apple.com/app/apple-store/id9?pt=77&ct=dare&mt=8");
assert.strictEqual(R.intentUrl("K7QX2M", ""), "intent://balagangames.com/d?K7QX2M#Intent;scheme=https;package=com.balagangames.sneaklings.game;end");
assert.ok(R.intentUrl("K7QX2M", "ab").includes("d?K7QX2M&t=ab#Intent"));

// Nothing that says who it is.
const e = R.event("k", "42", { step: "open", secs: 1.5 }, "2026-12-17T00:00:00Z");
assert.strictEqual(e.event, "web_dare");
assert.deepStrictEqual(Object.keys(e.properties).sort(), ["$geoip_disable", "$lib", "$process_person_profile", "web_secs", "web_step"]);
console.log("dare rules ok");
