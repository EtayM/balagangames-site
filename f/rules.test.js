// node f/rules.test.js
const assert = require("assert"), R = require("./rules.js"), D = require("../d/rules.js");

// The code: 8 characters, any case; a dare's 6 is never one, and the dare page never takes these.
assert.strictEqual(R.codeFromQuery("?K7QX2MAB"), "K7QX2MAB");
assert.strictEqual(R.codeFromQuery("?k7qx2mab&utm_source=x"), "K7QX2MAB");
assert.strictEqual(R.codeFromQuery("?api=http://127.0.0.1:8803&K7QX2MAB"), "K7QX2MAB");
for (const bad of ["", "?", "?K7QX2M", "?K7QX2MA0", "?K7QX2MABC", "?code=K7QX2MAB", "?%E0%A4%A"]) assert.strictEqual(R.codeFromQuery(bad), "", bad);
assert.strictEqual(D.codeFromQuery("?K7QX2MAB"), "");
assert.strictEqual(D.codeFromQuery("?K7QX2M"), "K7QX2M");

// What shows: whose it is, a link that ran out, and never a dead end because the server is away.
const open = { status: 200, body: { state: "open", owner: { name: " Sunny  Ox " }, now: 1 } };
assert.deepStrictEqual(R.view("K7QX2MAB", open), { kind: "open", name: "Sunny Ox" });
assert.deepStrictEqual(R.view("K7QX2MAB", { status: 200, body: { state: "gone", owner: null } }), { kind: "gone", name: "" });
for (const away of [null, { status: 500, body: {} }, { status: 404, body: { error: "not_found" } }, { status: 429, body: {} }, { status: 200, body: {} }])
  assert.deepStrictEqual(R.view("K7QX2MAB", away), { kind: "open", name: "" });
assert.deepStrictEqual(R.view("", open), { kind: "broken", name: "" });

// Links: the code goes through a Play install in utm_term (FriendLinkRules.referrer reads it).
const S = { play: { url: "https://play.google.com/store/apps/details?id=x" }, steam: { url: "https://store.steampowered.com/app/1" }, appstore: { url: "https://apps.apple.com/app/id9", pt: "77" } };
assert.strictEqual(R.storeUrl("play", S, "K7QX2MAB"), "https://play.google.com/store/apps/details?id=x&referrer=" + encodeURIComponent("utm_source=friend&utm_medium=web&utm_campaign=friend&utm_term=K7QX2MAB"));
assert.ok(!R.storeUrl("play", S, "").includes("utm_term"));
assert.strictEqual(R.storeUrl("appstore", S, "K7QX2MAB"), "https://apps.apple.com/app/apple-store/id9?pt=77&ct=friend&mt=8");
assert.ok(R.storeUrl("steam", S, "K7QX2MAB").endsWith("/?utm_source=friend&utm_medium=web&utm_campaign=friend"));
assert.strictEqual(R.intentUrl("K7QX2MAB"), "intent://balagangames.com/f?K7QX2MAB#Intent;scheme=https;package=com.balagangames.sneaklings.game;end");
assert.strictEqual(R.link("K7QX2MAB"), "https://balagangames.com/f?K7QX2MAB");

// Counted without saying who.
const e = R.event("k", "42", { step: "open", secs: 1 }, "2026-12-18T00:00:00Z");
assert.strictEqual(e.event, "web_friend");
assert.deepStrictEqual(Object.keys(e.properties).sort(), ["$geoip_disable", "$lib", "$process_person_profile", "web_secs", "web_step"]);
console.log("friend rules ok");
