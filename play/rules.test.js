// node play/rules.test.js — checks the web round's pure logic.
const assert = require("assert");
const R = require("./rules.js");

// Which painting a visit gets: the link can say, otherwise a coin toss; a bad value is never an arm.
assert.deepStrictEqual(R.options("?boost5&p=exact", 0.9), { arm: "exact", test: false });
assert.deepStrictEqual(R.options("?boost5&p=assist&test=1", 0.1), { arm: "assist", test: true });
assert.strictEqual(R.options("?boost5", 0.49).arm, "exact");
assert.strictEqual(R.options("?boost5&p=zzz", 0.5).arm, "assist");

assert.strictEqual(R.inApp("Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 400.0"), "instagram");
assert.strictEqual(R.inApp("Mozilla/5.0 (iPhone) Safari/604.1"), "browser");
assert.strictEqual(R.inApp(undefined), "browser");

// A line is sampled end to end, evenly.
const line = R.along([0, 0, 100, 0], 5);
assert.strictEqual(line.length, 21);
assert.deepStrictEqual(line[20], [100, 0]);
const c = R.curve([0, 0, 50, 20, 100, 0]);
assert.deepStrictEqual(c.slice(0, 2), [0, 0]);
assert.deepStrictEqual(c.slice(-2), [100, 0]);

// A stroke beside the line counts inside the game's reach and not outside it.
const hit = () => new Uint8Array(line.length);
let h = hit(); R.cover(line, h, [0, 14], [100, 14]); assert.ok(R.traced(h));
h = hit(); R.cover(line, h, [0, 17], [100, 17]); assert.ok(!R.traced(h));
// Stopping early never counts, however much is covered; nor does a dab on the end.
h = hit(); R.cover(line, h, [0, 0], [70, 0], 1); assert.ok(!R.traced(h));
h = hit(); R.cover(line, h, [100, 0], [100, 0]); assert.ok(!R.traced(h));
// Two strokes add up.
h = hit(); R.cover(line, h, [60, 0], [100, 0]); assert.ok(!R.traced(h)); R.cover(line, h, [0, 0], [40, 0]); assert.ok(R.traced(h));
assert.ok(!R.traced(new Uint8Array(0)));

// The seeker: right colours pass, also a little off their line; bare white and wrong colours don't.
const full = new Uint8ClampedArray(R.N * R.N * 4).fill(255), paint = (f) => { const d = new Uint8ClampedArray(R.N * R.N * 4); for (let y = 0; y < R.N; y++) for (let x = 0; x < R.N; x++) d.set([...f(x, y), 255], (y * R.N + x) * 4); return d; };
const stripes = (dx) => paint((x) => ((x + dx) >> 5) % 2 ? [200, 40, 30] : [20, 20, 20]);
assert.strictEqual(R.match(stripes(0), stripes(0), full), 1);
assert.ok(R.match(stripes(5), stripes(0), full) > R.FOOLED);
assert.ok(R.match(stripes(16), stripes(0), full) < R.FOOLED);
assert.strictEqual(R.match(new Uint8ClampedArray(R.N * R.N * 4), stripes(0), full), 0);
assert.ok(R.match(paint(() => [200, 40, 30]), stripes(0), full) < R.FOOLED);

// Nothing that says who it is.
const e = R.event("k", "42", { step: "open", secs: 1.5 }, "2026-12-13T00:00:00Z");
assert.strictEqual(e.distinct_id, "web-42");
assert.deepStrictEqual(Object.keys(e.properties).sort(), ["$geoip_disable", "$lib", "$process_person_profile", "web_secs", "web_step"]);
console.log("round rules ok");
