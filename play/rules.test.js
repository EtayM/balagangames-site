// node play/rules.test.js — checks the web round's pure logic.
const assert = require("assert");
const R = require("./rules.js");

// Everyone gets the guided painting; the free-hand one is kept behind the link's p=exact.
assert.deepStrictEqual(R.options("?boost5&p=exact"), { arm: "exact", test: false });
assert.deepStrictEqual(R.options("?boost5&p=assist&test=1"), { arm: "assist", test: true });
assert.strictEqual(R.options("?boost5").arm, "assist");
assert.strictEqual(R.options("?boost5&p=zzz").arm, "assist");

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

// Nothing that says who it is.
const e = R.event("k", "42", { step: "open", secs: 1.5 }, "2026-12-13T00:00:00Z");
assert.strictEqual(e.distinct_id, "web-42");
assert.deepStrictEqual(Object.keys(e.properties).sort(), ["$geoip_disable", "$lib", "$process_person_profile", "web_secs", "web_step"]);
console.log("round rules ok");
