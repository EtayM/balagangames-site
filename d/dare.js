// The dare page (balagangames.com/d?CODE): a friend hid in Sneaklings and sent this link. Whoever opens it gets one try,
// 1:30, at finding them in the map the friend's game baked (the scene), with the game's light, clues and water balloons.
// The try goes to the album server with its run (the game's DareRun bytes), so the hider watches it as a replay; the
// stores come after. Grown out of /play (the web round): one canvas, no library. Design: the game repo's
// docs/superpowers/specs/2026-12-17-dares-design.md §4, build spec §4; the server's contract: server/album/README.md "Dares".
(() => {
"use strict";
const D = window.DareRules, R = window.RoundRules, I = window.SneakInvite, S = window.STORES, T = D.T;

const KEY = "phc_zcsp7VXNwaRugpgqRnZ9poZTUWijazx6KFurhRV9rNyT", HOST = "https://eu.i.posthog.com/i/v0/e/"; // public, write-only
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), test = new URLSearchParams(location.search).has("test");
const code = D.codeFromQuery(location.search), API = D.apiBase(location.search, location.hostname);
const device = I.device(navigator.userAgent, navigator.maxTouchPoints), plan = I.plan(device, S), pc = device === "desktop";

// ---- counting: one small event a step, no cookie, nothing about the person (privacy.html) ----
const visit = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2), born = performance.now(), once = {};
function count(step, more, again) {
  if (once[step] && !again) return; once[step] = 1;
  const e = D.event(KEY, visit, { step, secs: Math.round((performance.now() - born) / 100) / 10, device, app: R.inApp(navigator.userAgent), ...more }, new Date().toISOString());
  if (local || test) { if (local) console.info("count", step, e.properties); return; }
  const body = JSON.stringify(e);
  try { if (!navigator.sendBeacon(HOST, new Blob([body], { type: "text/plain" }))) fetch(HOST, { method: "POST", body, keepalive: true, mode: "no-cors" }); } catch (x) { /* a blocked count never stops the dare */ }
}

// ---- small tools ----
const $ = s => document.querySelector(s), ui = $("#ui"), cv = $("#c"), x = cv.getContext("2d");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const outCubic = t => 1 - (1 - clamp(t)) ** 3, ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; };
const outBack = (t, o = 1.9) => { t = clamp(t) - 1; return 1 + (o + 1) * t ** 3 + o * t * t; }; // RevealPeelRules.LIFT_OVERSHOOT
const mk = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), TAU = Math.PI * 2;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const INK = "#322A5E", PAPER = "#F8F6FF", GOLD = "#FFD23F", PARTY = ["#7C4DFF", GOLD, "#FF4D9D", "#35D0FF"], WATER = ["#35D0FF", "#8fe6ff", "#c9f3ff"];
const keep = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: the try still plays */ } } };
const NAME_KEY = "dare:name", TRY_KEY = "dare:try:" + code, SEEN_KEY = "dare:example"; // SEEN_KEY: this browser has had the example
const img = src => new Promise((ok, no) => { const i = new Image; i.onload = () => ok(i); i.onerror = () => no(Error("picture")); i.src = src; });
const getJson = (path, ms = 12000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(API + path, { signal: c.signal }).then(async r => { clearTimeout(t); const j = await r.json().catch(() => ({})); return { status: r.status, body: j }; }); };

// ---- sound: the game's own (the web round's files), fetched once the map is in, heard from the first touch ----
const MUSIC = { at: .1, bars: 20.208, vol: .22 };
const snd = { ctx: null, raw: {}, buf: {}, off: false, bus: null, fetched: false };
function fetchSounds() { if (snd.fetched) return; snd.fetched = true; for (const n of ["music", "pop", "miss", "catch", "splat", "button", "confetti", "phew", "win", "brush", "tick"]) fetch(n === "tick" ? "/d/sfx/tick.mp3" : `/play/sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(b => { snd.raw[n] = b; if (snd.ctx) decode(n); }).catch(() => {}); }
function decode(n) { const b = snd.raw[n]; if (!b) return; delete snd.raw[n]; new Promise((ok, no) => snd.ctx.decodeAudioData(b, ok, no)).then(d => { snd.buf[n] = d; if (n === "music") music(); }).catch(() => {}); }
function wake() {
  if (snd.ctx) { if (snd.ctx.state !== "running" && !document.hidden) snd.ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  $("#mu").hidden = st === "land"; snd.ctx = new A; snd.bus = snd.ctx.createGain(); snd.bus.gain.value = snd.off ? 0 : 1; snd.bus.connect(snd.ctx.destination); Object.keys(snd.raw).forEach(decode);
}
function music() { if (st === "after") return; const c = snd.ctx, s = c.createBufferSource(), g = c.createGain(); snd.music = g; s.buffer = snd.buf.music; s.loop = true; s.loopStart = MUSIC.at; s.loopEnd = MUSIC.at + MUSIC.bars; g.gain.value = MUSIC.vol; s.connect(g).connect(snd.bus); s.start(0, MUSIC.at); }
function play(n, vol = .6, rate = 1, loop = false) { const b = snd.buf[n]; if (!b || !snd.ctx) return null; const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; s.loop = loop; g.gain.value = vol; s.connect(g).connect(snd.bus); s.start();
  return { stop(t = .08) { g.gain.setTargetAtTime(0, snd.ctx.currentTime, t / 3); s.stop(snd.ctx.currentTime + t); } }; }
function mute() { snd.off = !snd.off; wake(); if (snd.bus) snd.bus.gain.value = snd.off ? 0 : 1; $("#mu").setAttribute("aria-pressed", snd.off); }

// ---- the stores: phones get theirs first, a computer gets Steam ----
const storeName = { play: "Google Play", appstore: "the App Store", steam: "Steam" };
let saved = keep.get(TRY_KEY) || null; // {token, facts?, tally?, sent?, tries?, name?}
const tok = () => saved && saved.facts ? saved.token : "";
const storeUrl = k => D.storeUrl(k, S, code, tok());
function stores(big, small) {
  if (pc) return `<a class="cta pulse" data-s="steam" href="${storeUrl("steam")}">${big}<small>${small || "get it on Steam"}</small></a><a class="link" data-s="phone" href="/c?dare&amp;webdare">on your phone? it’s free there</a>`;
  return `<a class="cta pulse" data-s="${plan.main}" href="${storeUrl(plan.main)}">${big}<small>${small || "get the game, it’s free"}</small></a><a class="link" data-s="steam" href="${storeUrl("steam")}">on a computer? it’s on Steam</a>`;
}
const LATER = pc ? "Got it on your phone? Tap the dare link there once more. Your try and your friend will be there."
  : "After installing, tap the dare link once more. Your try and your friend will be there.";
const HAVE_LINE = "Open Sneaklings and tap DARES. A dare your friend sent in the game waits there.";
function haveGame(btn) {
  count("have", {}, true);
  if (device === "android") { location.href = D.intentUrl(code, tok()); return; }
  const n = btn.parentElement.querySelector(".have"); if (n) n.hidden = false; btn.hidden = true;
}

// ---- the world: the baked scene, 1200 px for 2400 world px, the map's middle at 0,0 ----
let dare = null, spot = [0, 0], size = T.BODY_PX, scene = null, sticker = null, balloonArt = null, pics = null;
let st = "", t0 = 0, now = 0, last = 0, cam = { x: 0, y: 0, k: 1 }, glide = null, look = [0, 0], walkTo = null, finger = null, keys = {};
let hunt = null, fx = [], splats = [], flying = [], flash = 0, peel = null, held = false;
const E = T.MAP_PX / 2;
const box = () => cv.getBoundingClientRect();
const k0 = () => { const b = box(); return Math.min(b.width, b.height) / T.VIEW_PX; };
function fit() { const d = Math.min(2, devicePixelRatio || 1), b = box(), w = Math.round(b.width * d), h = Math.round(b.height * d); if (w && h && (w !== cv.width || h !== cv.height)) { cv.width = w; cv.height = h; } }
const axis = (v, span) => span >= T.MAP_PX ? 0 : clamp(v, -E + span / 2, E - span / 2);
// where the camera wants to be for each part of the page
function aim() {
  const b = box(), W = b.width, H = b.height;
  if (st === "ex") return ex.wide ? { x: W >= H ? EX.WIDE[0] : EX.DEN[0] / 2, y: Math.max(EX.WIDE[1], Math.min(H / k0() / 2 - 150, 760)), k: k0() } : { x: EX.AT[0], y: EX.AT[1] + 38, k: k0() * EX.CLOSE_K };
  if (st === "hunt" || st === "caught") { const k = k0(); return { x: axis(look[0], W / k), y: axis(look[1], H / k), k }; }
  if (st === "after" || st === "reveal") { // the hider big, in the room the sheet leaves
    const k = k0() * 2, wide = W >= H, sx = wide ? Math.max(W * .28, (W - Math.min(W * .42, 440) - 40) / 2) : W / 2, sy = wide ? H * .58 : Math.max(H * .3, 170);
    return { x: spot[0] - (sx - W / 2) / k, y: spot[1] - (sy - H / 2) / k, k };
  }
  const k = k0(); return { x: 0, y: 0, k: Math.max(k, Math.max(W, H) / T.MAP_PX) }; // the landing: the whole map behind the sheet
}
const world = (cx, cy) => { const b = box(); return [cam.x + (cx - b.left - b.width / 2) / cam.k, cam.y + (cy - b.top - b.height / 2) / cam.k]; };
const screen = (X, Y) => { const b = box(); return [(X - cam.x) * cam.k + b.width / 2, (Y - cam.y) * cam.k + b.height / 2]; };

// ---- screens ----
const qm = '<span class="qm" aria-hidden="true">?</span>';
function oops(line, sub, why) {
  st = "oops"; count("failed", { why }); cv.classList.add("soft");
  ui.innerHTML = `<div class="oops"><img src="/play/art/logo.webp" alt="Sneaklings" width="170" height="94"><div class="sheet"><h2>${line}</h2><p>${sub}</p>${stores("GET THE GAME", pc ? "get it on Steam" : "hide from your friends, it’s free")}</div></div>`;
}
function landing() {
  st = "land"; t0 = now; cv.classList.add("soft");
  const name = esc(dare.owner.name), mine = esc(keep.get(NAME_KEY) || "");
  ui.innerHTML = `<div class="land"><div class="head"><h1 class="who">${name}<br>dares you!</h1><span class="chip">on the ${esc(dare.map_name || "map")}</span>${qm}</div>
    <div class="sheet"><h2>They’re painted to look like part of this room.</h2><p>Tap them when you spot them. One try. 1:30. Plays right here.</p>
    <div class="name"><label for="nm">you are</label><input id="nm" maxlength="${T.NAME_MAX}" autocomplete="nickname" autocapitalize="words" enterkeyhint="go" placeholder="your name" value="${mine}"></div>
    <button class="cta pulse" data-a="go" id="go">FIND THEM<small>1:30 · plays right here</small></button>
    <button class="link" data-a="have">I have the game, open it there</button><p class="note have" hidden>${HAVE_LINE}</p></div></div>`;
  $("#nm").addEventListener("input", e => { e.target.parentElement.classList.remove("bad"); keep.set(NAME_KEY, D.cleanName(e.target.value)); });
  $("#nm").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); start(); } });
}
let wantStart = false;
function start() {
  const f = $("#nm"), n = D.cleanName(f && f.value);
  if (!n) { f.parentElement.classList.remove("bad"); void f.offsetWidth; f.parentElement.classList.add("bad"); f.focus(); return; }
  keep.set(NAME_KEY, n); wake();
  if (!scene || (wantsExample() && !exArt)) { wantStart = true; const b = $("#go"); b.setAttribute("aria-disabled", "true"); b.querySelector("small").textContent = "loading the map…"; return; }
  if (!saved || !saved.token) { const r = new Uint8Array(16); crypto.getRandomValues(r); saved = { token: D.token(r) }; keep.set(TRY_KEY, saved); }
  saved.name = n; wantsExample() ? example() : begin();
}
// the try: a second to read who to find, then 1:30
function begin() {
  const from = st; if (from === "ex" || from === "ready") { keep.set(SEEN_KEY, 1); brushing?.stop(); brushing = null; lock = null; fx = []; if (from === "ex") flash = .3; }
  st = "hunt"; t0 = now; cv.classList.remove("soft"); count("start", { balloons: dare.balloons, clues: ladder().length, example: from === "ready" ? "done" : from === "ex" ? "skipped" : "no" });
  const rand = Math.random;
  look = D.startPoint(spot); walkTo = null; cam = aim();
  hunt = { t: -1.1, touched: false, tick: 0, run: D.newRun(), times: D.balloonTimes(dare.balloons, rand), thrown: 0, clues: ladder(), clue: 0, wrong: 0, lineN: 0 };
  ui.innerHTML = `<div class="hook" id="hook">Find ${esc(dare.owner.name)}!<small>drag to look around, tap to catch</small></div>
    <div class="plate dock">${qm}<span class="tx"><b>Find ${esc(dare.owner.name)}</b><small>drag to look around, tap to catch</small></span><span class="ck" id="ck">${D.clock(T.SEEK_S)}</span></div>`;
  $("#mu").hidden = !snd.ctx; play("pop", .5);
}
const ladder = () => D.clueLadder(dare.clues, dare.shape_name, T.SEEK_S);
function clue(c) {
  let e = $("#clue"); if (e) e.remove();
  e = document.createElement("div"); e.className = "clue"; e.id = "clue"; e.setAttribute("role", "status");
  e.innerHTML = c.lead ? `${esc(c.lead)}<b>${esc(c.word)}</b>` : esc(c.word); ui.append(e); play("pop", .55, 1.1);
}
function line(w, txt, cls = "") {
  const p = screen(...w), b = box(), e = document.createElement("div"); e.className = "miss " + cls; e.textContent = txt;
  e.style.top = clamp(p[1] - 30, 120, b.height - 60) + "px"; ui.append(e); const half = e.offsetWidth / 2 + 10; e.style.left = clamp(p[0], half, Math.max(half, b.width - half)) + "px"; setTimeout(() => e.remove(), 1400); // measured: never off the edge
}
function stamp(word, tag, cls, at) {
  const e = document.createElement("div"); e.className = `stamp ${cls}${tag ? " tagged" : ""}`; e.innerHTML = esc(word) + (tag ? `<span>${esc(tag)}</span>` : "");
  if (at) { const p = screen(...at), b = box(); e.style.left = clamp(p[0], 110, b.width - 110) + "px"; e.style.top = clamp(p[1], 150, b.height - 90) + "px"; }
  ui.append(e); return e;
}
const MISS = ["Nothing there.", "Not them.", "Just part of the map.", "Nope. Keep looking."];
function tap(w) {
  if (st === "ex") return exTap(w);
  if (st !== "hunt" || hunt.t < 0) return;
  const how = D.judgeTap(w, look, spot, size);
  if (how === "far" || how === "dark") { walkTo = w; return; } // the dark: the light walks there; no catch tried, nothing given away
  count("tap");
  D.note(hunt.run, D.KIND.TAP, hunt.t, w, how === "caught" ? 1 : 0);
  if (how === "caught") return caught();
  hunt.wrong++; line(w, MISS[hunt.lineN++ % MISS.length]); play("miss", .5); navigator.vibrate?.(12);
}
function caught() {
  const t = hunt.t; hunt.found = t; D.sampleTo(hunt.run, t, look); D.note(hunt.run, D.KIND.FOUND, t, look, 0);
  st = "caught"; count("found", { took: Math.round(t * 10) / 10, wrong: hunt.wrong });
  flash = .35; play("catch", .8); play("splat", .5); play("confetti", .5); navigator.vibrate?.(30);
  $("#clue")?.remove(); stamp("GOTCHA!", `you found ${dare.owner.name}`, "", null).style.setProperty("--y", "36%");
  burst(spot, PARTY); peel = { t: now, loop: false };
  setTimeout(() => finish(true), 1700);
}
function timeUp() {
  const t = T.SEEK_S; D.sampleTo(hunt.run, t, look); st = "reveal"; count("fooled", { wrong: hunt.wrong });
  $("#clue")?.remove(); stamp("TIME!", "", "red").style.setProperty("--y", "36%"); play("phew", .7);
  glide = { a: { ...cam }, t: 0, s: 1.3, wait: .6 };
  peel = { t: now + 1.9, loop: false };
  setTimeout(() => finish(false), 3000);
}
// ---- the balloons: from the hider's side, splashing where the looker is, with the band as the hint ----
function throwBalloon() {
  const t = hunt.t, d = D.dist(look, spot), b = D.band(d), dir = d > 1 ? [(spot[0] - look[0]) / d, (spot[1] - look[1]) / d] : [0, -1];
  const to = [look[0] + dir[0] * 70, look[1] + dir[1] * 70], bx = box(), reach = Math.max(bx.width, bx.height) / cam.k * .7;
  D.note(hunt.run, D.KIND.BALLOON, t, to, b); hunt.thrown++;
  flying.push({ from: [look[0] + dir[0] * reach, look[1] + dir[1] * reach], to, t: 0, s: .7, band: b, spin: Math.random() * TAU });
}
function landBalloon(f) {
  splats.push({ at: f.to, t: 0, drops: Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU + Math.random() * .5, r = 190 + Math.random() * 120; return { x: Math.cos(a) * r, y: Math.sin(a) * r * .8, r: 24 + Math.random() * 20, c: WATER[i % 3], s: i }; }) });
  play("splat", .8); navigator.vibrate?.(40); flash = Math.max(flash, .12);
  const e = stamp(D.BAND[f.band], `${dare.owner.name} splashed you`, ["red", "gold", "cyan"][f.band], f.to); setTimeout(() => e.remove(), 1900);
}
function blob(g, X, Y, r, seed, c, shine) { // the web round's splat: a round blob with a few long arms, its shadow and a gloss
  if (r <= 0) return; const P = [], n = shine ? 30 : 12; for (let i = 0; i < n; i++) { const a = i / n * TAU + seed, arm = shine && { 2: 1.5, 8: 1.25, 13: 1.6, 19: 1.3, 25: 1.45 }[i], k = r * (arm || (shine ? .84 + .06 * Math.sin(i * 2.1 + seed) : .95 + .1 * Math.sin(i * 1.7 + seed))); P.push([Math.cos(a) * k, Math.sin(a) * k]); }
  const path = (dx, dy) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = P[i % n], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy]; i ? g.quadraticCurveTo(a[0] + dx, a[1] + dy, ...m) : g.moveTo(...m); } };
  const al = g.globalAlpha; if (shine) { g.globalAlpha = al * .32; g.fillStyle = INK; path(X + r * .1, Y + r * .14); g.fill(); g.globalAlpha = al; } g.fillStyle = c; path(X, Y); g.fill();
  if (shine) { g.globalAlpha = al * .5; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(X - r * .62, Y - r * .5, r * .16, r * .07, -.7, 0, TAU); g.fill(); g.globalAlpha = al; }
}
function burst(at, cs, n = 46) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 260 + Math.random() * 700; fx.push({ x: at[0], y: at[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300, r: 8 + Math.random() * 12, c: cs[i % cs.length], t: 0, a: Math.random() * 6 }); } }

// ---- the peel (the game's RevealPeelRules): lift, grow, a paper edge in an ink ring, the dark copy left on the map, sparkles ----
const P = { LIFT_S: .3, LIFT_PX: 14, GROW: .1, SQUASH: [-.07, .09], LAND_S: .25, LAND: [.08, -.08], PAPER: 4.2, INK: 1.9, SHADOW_GROW: 4.2, SHADOW_OFF: [8, 10], SHADOW_A: .72,
  SPARKS: 6, SPARK_S: .55, SPARK_FIRST: -150, SPARK_STEP: 24, SPARK_JIT: 6, SPARK_GAP: 3.75, SPARK_TRAVEL: 46, SPARK_PX: 10, SPARK_SHRINK: .4,
  UP_S: .35, DOWN_S: 1.45, LOOP_S: 3.3 }; // the loop (the game's PeelLoopRules): two rings close in, up, held, then 1.6 s of the plain map, as whoever hunts there sees it
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; // the same clock with nothing moving: lifted or flat
const tints = {};
function flat(c) { if (!tints[c]) { const m = tints[c] = mk(sticker.width, sticker.height), q = m.getContext("2d"); q.drawImage(sticker, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, m.width, m.height); } return tints[c]; }
function pose() {
  if (!peel) return null; let s = now - peel.t; if (s < 0) return null;
  const first = !peel.loop || s < P.LOOP_S, down = P.DOWN_S - P.UP_S; let ring = -1;
  if (peel.loop) { ring = s % P.LOOP_S; s = ring - P.UP_S; }
  if (calm) return { lift: s >= 0 && !(peel.loop && s > down) ? 1 : 0, sq: [0, 0], s: 9, ring: -1 };
  let lift = s > 0 ? outBack(s / P.LIFT_S) : 0, sq = s > 0 && s < P.LIFT_S ? P.SQUASH.map(v => v * Math.sin(s / P.LIFT_S * Math.PI)) : [0, 0];
  if (peel.loop && s > down) { const k = clamp((s - down) / P.LAND_S); lift *= 1 - outCubic(k); sq = k < 1 ? P.LAND.map(v => v * Math.sin(k * Math.PI)) : [0, 0]; }
  return { lift, sq, s: first ? s : 9, ring }; // s: the sparkles' clock, the first turn only
}
function drawPeel(g) {
  const p = pose(); if (!p) return;
  if (p.ring >= 0) for (const n of [0, 1]) { const u = (p.ring - n * .1) / .3; if (u <= 0 || u >= 1) continue; g.globalAlpha = Math.sin(u * Math.PI); for (const [c, a, b] of [[INK, 12, 6], ["#35D0FF", 7, 3]]) { g.strokeStyle = c; g.lineWidth = lerp(a, b, u); g.beginPath(); g.arc(spot[0], spot[1], lerp(270, 64, outCubic(u)), 0, TAU); g.stroke(); } g.globalAlpha = 1; }
  if (p.lift < .005) return;
  if (!sticker) { const b = Math.abs(Math.sin(now * 4)) * 26, X = spot[0], Y = spot[1] - size * .6 - b; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - 34, Y - 46); g.lineTo(X + 34, Y - 46); g.closePath(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.fillStyle = GOLD; g.fill(); return; } // no cut-out: point at the spot
  const L = p.lift, w0 = sticker.width / T.STICKER_PX_PER_WORLD, h0 = sticker.height / T.STICKER_PX_PER_WORLD, grow = 1 + P.GROW * L;
  const w = w0 * grow * (1 + p.sq[0]), h = h0 * grow * (1 + p.sq[1]), X = spot[0] - w / 2, Y = spot[1] + h0 / 2 - h - P.LIFT_PX * L;
  g.globalAlpha = P.SHADOW_A * clamp(L); const sg = P.SHADOW_GROW; g.drawImage(flat(INK), spot[0] - w0 / 2 - sg + P.SHADOW_OFF[0], spot[1] - h0 / 2 - sg + P.SHADOW_OFF[1], w0 + sg * 2, h0 + sg * 2); g.globalAlpha = 1;
  for (const [c, r] of [[INK, P.PAPER + P.INK], [PAPER, P.PAPER]]) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.drawImage(flat(c), X + Math.cos(a) * r * clamp(L, 0, 1.2), Y + Math.sin(a) * r * clamp(L, 0, 1.2), w, h); }
  g.drawImage(sticker, X, Y, w, h);
  if (p.s < P.SPARK_S) { // six sparkles off the top edge
    const q = p.s / P.SPARK_S, top = [spot[0], Y + h * .35], R0 = Math.max(w, h) / 2 + P.SPARK_GAP;
    for (let i = 0; i < P.SPARKS; i++) { const a = (P.SPARK_FIRST + i * P.SPARK_STEP + (i % 2 ? P.SPARK_JIT : -P.SPARK_JIT)) * Math.PI / 180, d = R0 * .7 + P.SPARK_TRAVEL * outCubic(q), r = P.SPARK_PX * (1 - P.SPARK_SHRINK * q);
      g.globalAlpha = 1 - q * q; star(g, top[0] + Math.cos(a) * d, top[1] + Math.sin(a) * d, r); }
    g.globalAlpha = 1;
  }
}
function star(g, X, Y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, k = i % 2 ? r * .42 : r; g.lineTo(X + Math.cos(a) * k, Y + Math.sin(a) * k); } g.closePath(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.fillStyle = GOLD; g.fill(); }

// ---- the example before a first try. A white shape lands in another room, paints itself to blend in, and the
// visitor catches it: what a hider is, how big one is and what a catch looks like. It goes at the visitor's pace (a card
// a step, each with a GOT IT that is locked for a moment), it doesn't count and can't be failed, and no card of it names
// the friend (it must never read as a clue to their hide). A browser that has had it, or skipped it, goes straight to
// the try. The room, the shape and the painting are the web round's (/play), at the hunt's own scale once it is hidden. ----
const N = 256, EX = { AT: [575, 262], H: 190, DEN: [1080, 1920], WIDE: [575, 452], EDGE: 900, CLOSE_K: 1.75, CLOSE_LIGHT: [575, 330, 330],
  READ_S: .8, PAINT_S: 2.6, TAP_FROM_S: .35, WIGGLE_S: 3.2, NUDGE_S: 5, DONE_S: 1.5 }; // READ_S: the tutorial's lock (StickerMotion LockFill)
const EX_MISS = ["Part of the room.", "Not that one.", "Look in the bowl."];
let ex = null, exArt = null, brushing = null;
let noExample = false; const wantsExample = () => !noExample && !keep.get(SEEN_KEY);
const rng = v => { v = (v ^ (v << 13)) >>> 0; v = (v ^ (v >>> 17)) >>> 0; v = (v ^ (v << 5)) >>> 0; return v || 1; };
function dab(g, tool, px, py, r, col, al, i) { // the game's brush: hard, soft and spray
  g.globalAlpha = al; g.fillStyle = col;
  if (tool === 2) { const n = clamp(Math.ceil(r * r * .0385), 1, 96); let q = (Math.imul(i, 2654435761 | 0) + 1) >>> 0; g.beginPath(); for (let k = 0; k < n; k++) { q = rng(q); const a = q % 62832 / 1e4; q = rng(q); const d = Math.sqrt(q % 1e4 / 1e4) * r, ex1 = px + Math.cos(a) * d, ey = py + Math.sin(a) * d; g.moveTo(ex1 + 1.2, ey); g.arc(ex1, ey, 1.2, 0, TAU); } g.fill(); }
  else { if (tool === 1) { const z = g.createRadialGradient(px, py, 0, px, py, r); z.addColorStop(0, col); z.addColorStop(.25, col); z.addColorStop(1, col + "00"); g.fillStyle = z; } g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
class Body { // a painted body: a white paint-through shape, flat on the map or peeled up like a sticker
  constructor(mask, at, h) { Object.assign(this, { mask, at, h, k: 1, p: mk(N, N), o: mk(N, N), dirty: 1, sq: 0, hit: 9, lift: 0, tint: {} }); this.g = this.p.getContext("2d"); this.og = this.o.getContext("2d"); }
  clear() { this.g.clearRect(0, 0, N, N); this.dirty = 1; }
  flat(c) { if (!this.tint[c]) { const m = this.tint[c] = mk(N, N), q = m.getContext("2d"); q.drawImage(this.mask, 0, 0, N, N); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, N, N); } return this.tint[c]; }
  img() { if (!this.dirty) return this.o; const g = this.og; g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, N, N); g.drawImage(this.p, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(this.mask, 0, 0, N, N); this.dirty = 0; return this.o; }
  draw(g) {
    const L = Math.max(0, this.lift), H = this.h * this.k, grow = 1 + P.GROW * L, hit = this.hit < .16 ? 1 - outBack(this.hit / .16) : 0, q = this.sq;
    const w = H * grow * (1 + .14 * hit - .12 * q), h = H * grow * (1 - .16 * hit + .12 * q), X = this.at[0] - w / 2, Y = this.at[1] + H / 2 * grow - h - P.LIFT_PX * L;
    if (L > .01) {
      g.globalAlpha = P.SHADOW_A * clamp(L); const s = H + 8; g.drawImage(this.flat(INK), this.at[0] - s / 2 + P.SHADOW_OFF[0], this.at[1] - s / 2 + P.SHADOW_OFF[1], s, s); g.globalAlpha = 1;
      for (const [c, r] of [[INK, P.PAPER + P.INK], [PAPER, P.PAPER]]) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.drawImage(this.flat(c), X + Math.cos(a) * r * L, Y + Math.sin(a) * r * L, w, h); }
    }
    g.drawImage(this.img(), X, Y, w, h);
    if (this.hit < .18) { g.globalAlpha = .75 * (1 - this.hit / .18); g.drawImage(this.flat("#ffffff"), X, Y, w, h); g.globalAlpha = 1; }
  }
}
function loadExample() { // after the first screen is up; the try never waits for it longer than the map
  if (!wantsExample()) return Promise.resolve();
  return Promise.all([...["den.webp", "s_stone.png", "brush.png"].map(f => img("/play/art/" + f)), fetch("/play/art/slime.json").then(r => r.json())]).then(([den, stone, brush, slime]) => {
    let A = 0; const size = v => 2 + 46 * clamp(v);
    const ops = slime.ops.map(o => { const fill = o[0] === 1, r = size(o[2]), pts = fill ? [[128, 128]] : R.along(o[5].map(v => v / 4), Math.max(1, r * .35)), w = 2 + Math.sqrt(pts.length), z = { t: fill ? 0 : o[1], r: fill ? 400 : r, c: o[4].slice(0, 7), o: o[3], s: pts, w, a: A }; A += w; return z; }); ops.W = A;
    exArt = { den, brush, ops, body: new Body(stone, EX.AT, EX.H), tips: {} };
  }).catch(() => { exArt = null; noExample = true; }); // no example art: straight to the try, this time
}
// A card of the example: its words, and a button that takes no press until there was time to read them (the game's
// tutorial pause card: the lock shows as a fill sweeping across GOT IT, which then pulses). No button: a "do it" card.
let lock = null; // {el, t, s}: s = 0 means the caller sets the fill itself (setLock)
function card(big, small, btn, lockS) {
  $("#cap")?.remove(); lock = null;
  const e = document.createElement("div"); e.id = "cap"; e.className = "excard"; e.setAttribute("role", "status");
  e.innerHTML = `<b>${big}</b><small>${small}</small>` + (btn ? `<button class="cta got" data-a="got" disabled><i class="fill"></i><span>${btn}</span></button>` : "");
  ui.append(e); if (btn) lock = { el: e.querySelector(".got"), t: 0, s: lockS };
}
function setLock(p) { // 0..1; at 1 the button is live
  if (!lock) return; const b = lock.el; b.querySelector(".fill").style.transform = `scaleX(${clamp(p)})`;
  if (p >= 1) { b.disabled = false; b.classList.add("pulse"); lock = null; play("pop", .35, 1.3); }
}
function stepLock(dt) { if (lock && lock.s) { lock.t += dt; setLock(lock.t / lock.s); } }
function hopGot() { const b = $(".got"); if (!b) return; b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop"); } // a tap anywhere else: the button says "me"
function example() {
  st = "ex"; t0 = now; cv.classList.remove("soft"); count("example");
  const b = exArt.body; b.clear(); b.lift = 0; b.k = 0; b.sq = 0; b.hit = 9;
  ex = { t: 0, ph: "show", wide: false, i: 0, k: 0, pos: null, bp: null, wrong: 0, paint: 0, find: 0, found: 0, light: [...EX.CLOSE_LIGHT] };
  cam = aim();
  ui.innerHTML = `<div class="tag">EXAMPLE</div><button class="link skip" data-a="skip">skip the example</button>`;
  card("This is a hider.", "Every hider starts as a plain white shape.", "GOT IT", EX.READ_S);
  $("#mu").hidden = !snd.ctx; play("pop", .6);
}
function exGot() { // GOT IT: the next beat, at the visitor's own pace
  const e = ex, b = exArt.body;
  if (e.ph === "show") { e.ph = "paint"; e.paint = e.t; card("It paints itself to blend in.", "Painted well, it looks like part of the room.", "GOT IT", 0); brushing = play("brush", .35, 1.15, true); }
  else if (e.ph === "painted") { e.ph = "find"; e.wide = true; e.find = e.t; b.sq = .5; play("pop", .5, .9); card("Now it’s hidden. Tap it!", "Practice: this one doesn’t count."); }
}
function stepExample(dt) {
  const e = ex, b = exArt.body, was = e.t; e.t += dt; b.sq *= Math.exp(-dt * 5); b.hit += dt;
  b.k = outBack(clamp((e.t - .12) / .3), 2.4); if (was < .12 && e.t >= .12) b.hit = 0;
  if (e.ph === "paint") {
    const k = clamp((e.t - e.paint) / EX.PAINT_S), end = k * exArt.ops.W, ops = exArt.ops;
    while (e.i < ops.length && ops[e.i].a < end) { const o = ops[e.i], n = k >= 1 ? o.s.length : Math.min(o.s.length, Math.ceil((end - o.a) / o.w * o.s.length)); for (; e.k < n; e.k++) dab(b.g, o.t, o.s[e.k][0], o.s[e.k][1], o.r, o.c, o.o, e.k); b.dirty = 1; e.pos = [...o.s[Math.max(0, n - 1)], o.c]; if (n < o.s.length) break; e.i++; e.k = 0; }
    setLock(k); // the button fills as the painting goes: live once it is done
    if (k >= 1) { e.ph = "painted"; e.pos = null; brushing?.stop(); brushing = null; b.sq = .4; }
  }
  if (e.ph === "find") { const t = e.t - e.find; if (t > EX.WIGGLE_S && Math.floor(t / 1.1) !== Math.floor((t - dt) / 1.1)) b.sq = .5; } // nobody stays stuck: it wiggles, then the hand points at it
  if (e.ph === "caught") { const t = e.t - e.found; b.lift = outBack(t / P.LIFT_S); if (t < P.LIFT_S) b.sq = .6 * Math.sin(t / P.LIFT_S * Math.PI); if (t >= EX.DONE_S) ready(); }
  // the light: close on the shape while it paints, the hunt's own once it hides
  const want = e.wide ? [...EX.WIDE, T.LIGHT_PX] : EX.CLOSE_LIGHT, f = 1 - Math.exp(-dt * 5); e.light = e.light.map((v, i) => lerp(v, want[i], f));
}
function exTap(w) {
  if (ex.ph !== "find") return hopGot();
  if (ex.t - ex.find < EX.TAP_FROM_S) return;
  if (D.dist(w, EX.AT) > D.catchReach(EX.H)) { line(w, EX_MISS[ex.wrong++ % EX_MISS.length]); play("miss", .5); navigator.vibrate?.(12); return; }
  ex.ph = "caught"; ex.found = ex.t; count("example_found", { took: Math.round((ex.t - ex.find) * 10) / 10, wrong: ex.wrong });
  flash = .35; play("catch", .8); play("splat", .5); play("confetti", .5); navigator.vibrate?.(30);
  $("#cap")?.remove(); $(".skip")?.remove(); $(".tag")?.remove();
  stamp("GOTCHA!", "that’s a catch", "", null).style.setProperty("--y", "66%"); burst(EX.AT, PARTY, 34);
}
// The example is over: back to the dare, on the friend's own map, and the clock waits for START.
function ready() {
  keep.set(SEEN_KEY, 1); st = "ready"; t0 = now; fx = []; cv.classList.add("soft"); cam = aim(); count("ready");
  const name = esc(dare.owner.name);
  ui.innerHTML = `<div class="land"><div class="head"><h1 class="who">Now find<br>${name}!</h1><span class="chip">on the ${esc(dare.map_name || "map")}</span>${qm}</div>
    <div class="sheet"><h2>They’re painted to blend in, somewhere in this room.</h2><p>Drag to look around, tap to catch. One try, and this one counts.</p>
    <button class="cta got" data-a="go2" disabled><i class="fill"></i><span>START<small>1:30 on the clock</small></span></button></div></div>`;
  lock = { el: $(".got"), t: 0, s: EX.READ_S };
}
function tip(c) { // the brush with its bristles in this colour
  const tips = exArt.tips; if (tips[c]) return tips[c]; const i = exArt.brush, m = mk(i.width, i.height), g = m.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, m.width, m.height), p = d.data, rgb = [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
  for (let k = 0; k < p.length; k += 4) if (p[k + 3] > 40 && p[k] > 150 && p[k + 2] > p[k + 1] + 25 && p[k] > p[k + 1] + 60) { const l = clamp((p[k] + p[k + 1] + p[k + 2]) / 450, .6, 1.5); for (let j = 0; j < 3; j++) p[k + j] = clamp(rgb[j] * l, 0, 255); }
  g.putImageData(d, 0, 0); return tips[c] = m;
}
function drawExample(W, H, k) {
  const e = ex, b = exArt.body, [dw, dh] = EX.DEN;
  x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k); x.imageSmoothingQuality = "high";
  x.drawImage(exArt.den, 0, 0, dw, dh);
  const den = exArt.den, iw = den.width, ih = den.height, far = EX.EDGE; // past its edges the picture's last rows run on and sink into the dark: never a hard edge, never a blank band
  x.drawImage(den, 0, 0, iw, 3, 0, -far, dw, far); x.drawImage(den, 0, ih - 3, iw, 3, 0, dh, dw, far); x.drawImage(den, 0, 0, 3, ih, -far, 0, far, dh); x.drawImage(den, iw - 3, 0, 3, ih, dw, 0, far, dh);
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, -far, -far, -far, dw + 2 * far, far], [0, dh, 0, dh + far, -far, dh, dw + 2 * far, far], [0, 0, -far, 0, -far, 0, far, dh], [dw, 0, dw + far, 0, dw, 0, far, dh]]) {
    const z = x.createLinearGradient(x0, y0, x1, y1); z.addColorStop(0, "#1b163a00"); z.addColorStop(.16, "#1b163acc"); z.addColorStop(.34, "#1b163a"); z.addColorStop(1, "#1b163a"); x.fillStyle = z; x.fillRect(rx, ry, rw, rh); }
  if (b.k > 0) b.draw(x);
  if (e.ph === "paint" && e.pos) { const q = b.h / N, X = b.at[0] - b.h / 2 + e.pos[0] * q, Y = b.at[1] - b.h / 2 + e.pos[1] * q; e.bp = e.bp ? [lerp(e.bp[0], X, .35), lerp(e.bp[1], Y, .35)] : [X, Y]; const i = tip(e.pos[2]), h = 120, w = h * i.width / i.height; x.save(); x.translate(e.bp[0], e.bp[1]); x.rotate(.5); x.drawImage(i, -w / 2, -h * .985, w, h); x.restore(); }
  for (const f of fx) { x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.globalAlpha = clamp((1.2 - f.t) * 3); x.fillStyle = f.c; x.fillRect(-f.r, -f.r * .6, f.r * 2, f.r * 1.2); x.restore(); } x.globalAlpha = 1;
  const open = e.ph === "caught" ? ease((e.t - e.found) / .7) : 0;
  fog([e.light[0], e.light[1]], e.light[2] + 260 * open, .86 - .3 * open);
  const t = e.t - e.find;
  if (e.ph === "find" && t > EX.NUDGE_S) { // the hand taps it, a gold ring each time
    const u = (t - EX.NUDGE_S) % 1.15 / 1.15, first = t - EX.NUDGE_S < 1.15, kk = outCubic(u / .45), from = first ? [EX.AT[0] + 260, EX.AT[1] + 520] : [EX.AT[0] + 46, EX.AT[1] + 70], to = [EX.AT[0] + 8, EX.AT[1] + 20], X = lerp(from[0], to[0], kk), Y = lerp(from[1], to[1], kk);
    x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k);
    if (u > .45) { const q = (u - .45) / .55; x.lineWidth = 9; x.strokeStyle = GOLD; x.globalAlpha = 1 - q; x.beginPath(); x.arc(to[0], to[1], 26 + q * 80, 0, TAU); x.stroke(); x.globalAlpha = 1; }
    const w = 120 * (u > .42 && u < .66 ? .88 : 1); if (handArt) x.drawImage(handArt, X - w * .2, Y - 4, w, w * handArt.height / handArt.width);
  }
}
// ---- nobody has touched the hunt yet: a hand drags across, so it's clear the light moves ----
function dragHint(W, H, d) {
  const h = hunt, art = handArt; if (!h || h.touched || h.t < 2.2 || !art) return;
  const u = (h.t - 2.2) % 2.1 / 2.1, go = ease(clamp(u / .62)), fade = u < .1 ? u / .1 : u > .72 ? clamp(1 - (u - .72) / .2) : 1;
  const cx = W / 2, cy = H * .66, span = Math.min(W * .26, 190 * d), X = cx - span + 2 * span * go, Y = cy - Math.sin(go * Math.PI) * 26 * d, w = 62 * d;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = fade * .9; x.lineCap = "round"; x.lineWidth = 7 * d; x.strokeStyle = GOLD; x.setLineDash([2, 16 * d]);
  x.beginPath(); for (let i = 0; i <= 20; i++) { const g = go * i / 20; x.lineTo(cx - span + 2 * span * g, cy - Math.sin(g * Math.PI) * 26 * d); } x.stroke(); x.setLineDash([]);
  x.globalAlpha = fade; x.drawImage(art, X - w * .2, Y - 3 * d, w, w * art.height / art.width); x.globalAlpha = 1;
}
let handArt = null;

// ---- the frame ----
function fog(p, r, al) { // the light: clear inside, the dark closing round it (the web round's)
  const W = cv.width, H = cv.height, d = W / box().width, k = cam.k * d, X = (p[0] - cam.x) * k + W / 2, Y = (p[1] - cam.y) * k + H / 2, z = x.createRadialGradient(X, Y, r * k * .9, X, Y, r * k * 1.04);
  z.addColorStop(0, "rgba(16,12,38,0)"); z.addColorStop(1, `rgba(16,12,38,${al})`); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = z; x.fillRect(0, 0, W, H);
}
function draw() {
  const W = cv.width, H = cv.height, d = W / (box().width || 1), k = cam.k * d;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#2C2556"; x.fillRect(0, 0, W, H);
  if (st === "ex") { drawExample(W, H, k); if (flash) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .55 * flash / .35; x.fillStyle = "#7C4DFF"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; } return; }
  if (!scene) return;
  x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k); x.imageSmoothingQuality = "high";
  x.drawImage(scene, -E, -E, T.MAP_PX, T.MAP_PX);
  for (const s of splats) { x.globalAlpha = clamp(1 - (s.t - 1.4) / .5); blob(x, s.at[0], s.at[1], 190 * outBack(s.t / .18), 1, WATER[0], 1); blob(x, s.at[0] - 120, s.at[1] + 60, 70 * outBack((s.t - .05) / .16), 2, WATER[1], 1); for (const q of s.drops) { const u = outCubic(s.t / .24); blob(x, s.at[0] + q.x * u, s.at[1] + q.y * u, q.r, q.s, q.c); } x.globalAlpha = 1; }
  drawPeel(x);
  for (const f of flying) { const u = clamp(f.t / f.s), X = lerp(f.from[0], f.to[0], u), Y = lerp(f.from[1], f.to[1], u) - Math.sin(u * Math.PI) * 260, s = 120 * (1.25 - .25 * u); if (balloonArt) { x.save(); x.translate(X, Y); x.rotate(f.spin + u * 5); x.drawImage(balloonArt, -s / 2, -s * .6, s, s * 260 / 216); x.restore(); } }
  for (const f of fx) { x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.globalAlpha = clamp((1.2 - f.t) * 3); x.fillStyle = f.c; x.fillRect(-f.r, -f.r * .6, f.r * 2, f.r * 1.2); x.restore(); } x.globalAlpha = 1;
  if (st === "hunt") { fog(look, T.LIGHT_PX, .86); dragHint(W, H, d); }
  if (st === "caught") fog(look, lerp(T.LIGHT_PX, 900, ease((now - (peel?.t || now)) / .8)), .86 * (1 - clamp((now - (peel?.t || now)) / 1.2)));
  if (st === "reveal" || st === "after") { const u = st === "after" ? 1 : clamp((now - t0) / 1.4); fog(spot, lerp(T.LIGHT_PX, 420, u), .5 * u + .3 * (1 - u)); }
  if (flash) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .55 * flash / .35; x.fillStyle = "#7C4DFF"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
}
function step(dt) {
  flash = Math.max(0, flash - dt);
  for (const f of fx) { f.t += dt; f.vy += 1400 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 6; } fx = fx.filter(f => f.t < 1.2);
  for (const s of splats) s.t += dt; splats = splats.filter(s => s.t < 1.9);
  for (const f of flying) { f.t += dt; if (f.t >= f.s && !f.done) { f.done = 1; landBalloon(f); } } flying = flying.filter(f => !f.done);
  if (st === "ex") stepExample(dt);
  stepLock(dt);
  if (st === "hunt") {
    const h = hunt, was = h.t; h.t += dt;
    if (was < 0 && h.t >= 0) { $("#hook")?.classList.add("off"); $(".plate.dock")?.classList.add("in"); setTimeout(() => $("#hook")?.remove(), 400); }
    if (h.t >= 0) {
      // the light walks: towards a held finger, a tapped bit of dark, or the keys
      let to = null;
      if (finger && (finger.moved || now - finger.at > .18)) to = world(finger.x, finger.y);
      else if (walkTo) to = walkTo;
      const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
      if (kx || ky) { to = [look[0] + kx * 400, look[1] + ky * 400]; walkTo = null; h.touched = true; }
      if (to) { look = D.walk(look, to, dt); if (walkTo && D.dist(look, walkTo) < 2) walkTo = null; }
      D.sampleTo(h.run, h.t, look);
      while (h.thrown < h.times.length && h.t >= h.times[h.thrown]) throwBalloon();
      while (h.clue < h.clues.length && h.t >= h.clues[h.clue].at) clue(h.clues[h.clue++]);
      const left = T.SEEK_S - h.t, ck = $("#ck"); if (ck) { ck.textContent = D.clock(Math.ceil(left)); ck.classList.toggle("low", left <= 10); }
      const sec = Math.ceil(left); if (left <= T.TICK_S && left > 0 && sec !== h.tick) { h.tick = sec; play("tick", .6); } // the game's own last ten seconds: one tick a second
      if (left <= 0) timeUp();
    }
  }
  // the camera: follows the light, glides to the hider at the end
  const want = aim();
  if (glide) { glide.t += dt; const u = ease((glide.t - glide.wait) / glide.s); cam = { x: lerp(glide.a.x, want.x, u), y: lerp(glide.a.y, want.y, u), k: lerp(glide.a.k, want.k, u) }; if (glide.t >= glide.wait + glide.s) glide = null; }
  else { const f = st === "hunt" ? 1 - Math.exp(-dt * 9) : st === "ex" ? 1 - Math.exp(-dt * 5) : 1; cam = { x: lerp(cam.x, want.x, f), y: lerp(cam.y, want.y, f), k: lerp(cam.k, want.k, f) }; }
}
function loop(m) { if (held) return; fit(); const dt = Math.min(.05, m / 1e3 - last || 0); last = m / 1e3; now += dt; step(dt); draw(); requestAnimationFrame(loop); }

// ---- the try goes to the server; whatever happens, the result shows ----
async function finish(found) {
  const h = hunt, run = h.run, tl = D.tally(run, spot);
  const facts = { found, found_ms: found ? Math.round(h.found * 1000) : 0, wrong_taps: h.wrong, sight_ms: Math.round(tl.sight_s * 1000), closest_px: Math.round(tl.closest_px), thrown: h.thrown, run: D.base64(D.encodeRun(run)) };
  saved = { ...saved, facts, tally: { times: tl.times, wrong: tl.wrong, end_s: tl.end_s }, sent: false }; keep.set(TRY_KEY, saved);
  await send();
  after();
}
async function send() {
  if (!saved || !saved.facts || saved.sent) return;
  const body = JSON.stringify({ token: saved.token, name: saved.name, ...saved.facts });
  for (const wait of [0, 1200, 3000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try {
      const r = await fetch(`${API}/web/dares/${code}/try`, { method: "POST", headers: { "content-type": "application/json" }, body }), j = await r.json().catch(() => ({}));
      if (r.ok || (r.status === 409 && j.try)) { saved.sent = true; saved.tries = j.tries; if (j.try) saved.facts.found = !!j.try.found; keep.set(TRY_KEY, saved); return; }
      if (r.status === 410 || r.status === 404 || r.status === 400) { saved.sent = "refused"; saved.why = j.error || r.status; keep.set(TRY_KEY, saved); return; }
    } catch (e) { /* offline a moment: try again */ }
  }
}
function after() {
  st = "after"; t0 = now; glide = glide || { a: { ...cam }, t: 0, s: .8, wait: 0 }; peel = { t: peel ? now - P.UP_S - P.SPARK_S : now + .5, loop: true }; // already up: straight into the loop's hold
  const f = saved.facts, found = !!f.found, name = dare.owner.name, title = esc(D.resultTitle(found, name));
  const t = found ? title.replace(/^YOU FOUND /, "YOU FOUND<br>") : title.replace(/ FOOLED YOU!$/, "<br>FOOLED YOU!");
  const tries = saved.tries || dare.tries || { n: 1, found: found ? 1 : 0 };
  count("end", { found, wrong: f.wrong_taps });
  ui.innerHTML = `<div class="after"><div class="left"><h1 class="tape${found ? " gold" : ""}">${t}</h1></div>
    <div class="sheet"><h2>${esc(D.resultLine(found, saved.tally || { times: 0, wrong: 0, end_s: f.found_ms / 1000 }))}</h2><p class="tally">${esc(D.triesLine(tries))}</p>
    ${stores("HIDE FROM THEM")}<p class="later">${LATER}</p>
    <button class="link" data-a="have">I have the game, open it there</button><p class="note have" hidden>${HAVE_LINE}</p>
    ${saved.sent === true ? "" : saved.sent === "refused" ? `<p class="unsent">This dare closed before your try reached ${esc(name)}.</p>` : `<p class="unsent">Your try hasn’t reached ${esc(name)} yet. Open this link again to send it.</p>`}</div></div>`;
  $("#mu").hidden = true; if (snd.music) snd.music.gain.setTargetAtTime(0, snd.ctx.currentTime, .6); // the music bows out: the result is the end
  play(found ? "win" : "pop", .55);
}

// ---- touch: drag walks the light, a tap catches (or walks into the dark) ----
for (const t of ["pointerup", "touchend", "click"]) addEventListener(t, wake, { passive: true }); // iPhones start sound when a finger lifts
cv.addEventListener("pointerdown", e => {
  if ((st !== "hunt" && st !== "ex") || e.button > 0) return; wake(); count("touch"); if (hunt && st === "hunt") hunt.touched = true;
  try { cv.setPointerCapture(e.pointerId); } catch (q) { /* a scripted touch */ }
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: now, moved: false }; walkTo = null;
});
cv.addEventListener("pointermove", e => { if (!finger || e.pointerId !== finger.id) return; finger.x = e.clientX; finger.y = e.clientY; if (Math.hypot(finger.x - finger.x0, finger.y - finger.y0) > T.TAP_SLOP_PX) finger.moved = true; });
function lift(e, cancel) { if (!finger || e.pointerId !== finger.id) return; const f = finger; finger = null; if (!cancel && !f.moved && (now - f.at) * 1000 < T.TAP_MAX_MS) tap(world(f.x0, f.y0)); }
cv.addEventListener("pointerup", e => lift(e));
for (const n of ["pointercancel", "lostpointercapture"]) cv.addEventListener(n, e => lift(e, true));
cv.addEventListener("touchmove", e => e.preventDefault(), { passive: false }); // in-app browsers close on a pull down
cv.addEventListener("contextmenu", e => e.preventDefault());
addEventListener("keydown", e => { if (st === "hunt" && /^(Arrow|Key[WASD])/.test(e.code) && e.target.tagName !== "INPUT") { keys[e.code] = 1; e.preventDefault(); } });
addEventListener("keydown", e => { if ((st === "ex" || st === "ready") && (e.code === "Enter" || e.code === "Space") && e.target.tagName !== "BUTTON") { const b = $(".got"); if (b && !b.disabled) { e.preventDefault(); b.click(); } } });
addEventListener("keyup", e => { delete keys[e.code]; });
addEventListener("blur", () => { keys = {}; });
$("#g").addEventListener("click", e => {
  const a = e.target.closest("a[data-s]"); if (a) { count("store", { store: a.dataset.s, from: st }, true); return; }
  const b = e.target.closest("button"); if (!b) return; wake(); if (b.id === "mu") { mute(); return; } play("button", .5);
  if (b.dataset.a === "go") start();
  else if (b.dataset.a === "have") haveGame(b);
  else if (b.dataset.a === "skip") { count("example_skip", { at: ex.ph }); begin(); }
  else if (b.dataset.a === "got") exGot();
  else if (b.dataset.a === "go2") begin();
  else if (b.dataset.a === "retry") location.reload();
});
document.addEventListener("visibilitychange", () => { if (!snd.ctx) return; if (document.hidden) snd.ctx.suspend(); else snd.ctx.resume(); });

// ---- start: the dare first (small), the landing at once, the pictures while it shows ----
(async () => {
  fit(); requestAnimationFrame(loop);
  if (!code) return oops("That dare link looks broken", "Ask your friend to send it again. Or get the game and dare them first.", "bad_code");
  let r;
  try { r = await getJson(`/web/dares/${code}`); } catch (e) { r = { status: 0, body: {} }; }
  if (r.status === 404) return oops("We can’t find that dare", "It may have been taken down. Get the game and dare your friend back.", "unknown");
  if (r.status !== 200 || !r.body.owner) {
    oops("The dare wouldn’t load", "Check your connection and try again in a minute.", "down");
    const s = ui.querySelector(".sheet"); s.insertAdjacentHTML("beforeend", '<button class="link" data-a="retry">try again</button>'); return;
  }
  dare = r.body; spot = dare.spot || [0, 0]; size = dare.size || T.BODY_PX; pics = dare.pics | 0;
  count("open", { state: dare.state, balloons: dare.balloons });
  const done = saved && saved.facts;
  if (!done && dare.state !== "open") return oops("This dare has closed", `Dares close after 14 days. Get the game and dare ${esc(dare.owner.name)} back.`, "closed");
  if (!done) landing(); else ui.innerHTML = `<div class="wait"><img src="/play/art/logo.webp" alt="Sneaklings" width="170" height="94"><p>Your try at ${esc(dare.owner.name)}’s dare…</p></div>`;
  // the pictures, now that the first screen is up
  await new Promise(ok => setTimeout(ok, 40)); // after the first paint, not before it (no frame wait: a tab in the back gets none)
  const sceneP = img(`${API}/web/dares/${code}/scene`), stickP = pics & 2 ? img(`${API}/web/dares/${code}/sticker`).catch(() => null) : Promise.resolve(null);
  img("/d/art/balloon.webp").then(i => balloonArt = i).catch(() => {});
  const exP = done ? null : loadExample(); if (!done) img("/play/art/hand.png").then(i => handArt = i).catch(() => {}); // the example's room and the hints' hand, beside the map
  try { scene = await sceneP; } catch (e) { return oops("This dare’s map is missing", `Get the game and dare ${esc(dare.owner.name)} back.`, "no_scene"); }
  sticker = await stickP; fetchSounds(); await exP;
  if (done) { // a reload, or the link opened again: the result, never a second try (and a try that didn't reach the server goes now)
    count("again", {}, true); const was = saved.sent === true; await send(); if (was) saved.tries = dare.tries;
    st = "after"; cam = aim(); after(); return;
  }
  if (wantStart && st === "land") start();
})().catch(e => oops("The dare wouldn’t load", "Try again in a minute.", String(e && e.message || e).slice(0, 60)));

if (local) window.dare = { hold() { held = true; }, resume() { held = false; last = performance.now() / 1e3; requestAnimationFrame(loop); }, skip(s) { for (; s > 0; s -= 1 / 60) { now += 1 / 60; step(1 / 60); } draw(); }, tap: (X, Y) => tap([X, Y]), walk: (X, Y) => { walkTo = [X, Y]; },
  get state() { return { st, look, spot, size, cam, hunt: hunt && { t: hunt.t, thrown: hunt.thrown, times: hunt.times, wrong: hunt.wrong, clue: hunt.clue, samples: hunt.run.pts.length, events: hunt.run.events } }; }, get saved() { return saved; } };
})();
