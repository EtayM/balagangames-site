// The web round (balagangames.com/play?TAG): find the second painted headstone, see it get painted, paint yourself as a
// candy apple, the seeker walks past, hunters miss your WANTED poster, the stores. One route: nobody gets caught or stuck.
// An ad opens it, inside Instagram's own browser, so it's one canvas, no library, and the first screen is about 300 KB.
// Why it exists, its numbers and how to change it: docs/marketing/web-round.md in the game repo.
(() => {
"use strict";
const R = window.RoundRules, I = window.SneakInvite, C = window.SneakCreator, S = window.STORES;

const KEY = "phc_zcsp7VXNwaRugpgqRnZ9poZTUWijazx6KFurhRV9rNyT", HOST = "https://eu.i.posthog.com/i/v0/e/"; // public, write-only

const COUNTING = true; // privacy.html, "The round you can play on our website", says what it counts
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const opt = R.options(location.search), link = C.linkFromQuery(location.search.replace(/[?&](p|test)(=[^&]*)?(?=&|$)/g, "").replace(/^&/, "?"));
if (!link.tag) link.tag = "web";
if (link.campaign === "wave1") link.campaign = "webround";
const device = I.device(navigator.userAgent, navigator.maxTouchPoints), plan = I.plan(device, S), pc = device === "desktop";
const store = k => C.trackedUrl(k, S, link);

// ---- counting: one small event a step, no cookie, nothing about the person ----
const visit = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2), born = performance.now(), once = {};
function count(step, more, again) {
  if (once[step] && !again) return; once[step] = 1;
  const e = R.event(KEY, visit, { step, secs: Math.round((performance.now() - born) / 100) / 10, tag: link.tag, paint: opt.arm, device, app: R.inApp(navigator.userAgent), ...more }, new Date().toISOString());
  if (local || opt.test || !COUNTING) { if (local) console.info("count", step, e.properties); return; }
  const body = JSON.stringify(e);
  try { if (!navigator.sendBeacon(HOST, new Blob([body], { type: "text/plain" }))) fetch(HOST, { method: "POST", body, keepalive: true, mode: "no-cors" }); } catch (x) { /* a blocked count never stops the round */ }
}

// ---- small tools ----
const $ = s => document.querySelector(s), ui = $("#ui"), cv = $("#c"), x = cv.getContext("2d"), say = $("#say");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; };
const outCubic = t => 1 - (1 - clamp(t)) ** 3, outBack = (t, o = 1.9) => { t = clamp(t) - 1; return 1 + (o + 1) * t ** 3 + o * t * t; };
const mk = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), TAU = Math.PI * 2, N = R.N;
const INK = "#322A5E", PAPER = "#F8F6FF", GOLD = "#FFD23F", PARTY = ["#7C4DFF", GOLD, "#FF4D9D", "#35D0FF"];
const load = src => new Promise((ok, no) => { const i = new Image; i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = "/play/art/" + src; });

// ---- sound: the game's own, fetched once the scene is up, heard from the first touch (browsers allow none before it) ----
const MUSIC = { at: .1, bars: 20.208, vol: .26 }; // sfx/music.mp3: 8 bars of Sneaking.wav at 95 BPM with a little either side
const snd = { ctx: null, raw: {}, buf: {}, loop: null, off: false, bus: null, wall: null };
function fetchSounds() { for (const n of ["music", "pop", "miss", "catch", "splat", "button", "brush", "confetti", "tension", "phew", "win"]) fetch(`/play/sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(b => { snd.raw[n] = b; if (snd.ctx) decode(n); }).catch(() => {}); }
function decode(n) { const b = snd.raw[n]; if (!b) return; delete snd.raw[n]; new Promise((ok, no) => snd.ctx.decodeAudioData(b, ok, no)).then(d => { snd.buf[n] = d; if (n === "music") music(); }).catch(() => {}); }
function wake() {
  if (snd.ctx) { if (snd.ctx.state !== "running" && !document.hidden) snd.ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  $("#mu").hidden = false; snd.ctx = new A; snd.bus = snd.ctx.createGain(); snd.bus.gain.value = snd.off ? 0 : 1; snd.bus.connect(snd.ctx.destination); Object.keys(snd.raw).forEach(decode);
}
function music() {
  const c = snd.ctx, s = c.createBufferSource(), g = c.createGain(); snd.wall = c.createBiquadFilter(); snd.wall.type = "lowpass"; snd.wall.frequency.value = 18000;
  s.buffer = snd.buf.music; s.loop = true; s.loopStart = MUSIC.at; s.loopEnd = MUSIC.at + MUSIC.bars; g.gain.value = MUSIC.vol; s.connect(snd.wall).connect(g).connect(snd.bus); s.start(0, MUSIC.at); danger(st === "seek");
}
// the game's word for danger: the music goes behind a wall while the seeker looks
const danger = on => snd.wall && snd.wall.frequency.setTargetAtTime(on ? 700 : 18000, snd.ctx.currentTime, on ? .12 : .3);
function play(n, vol = .6, rate = 1, loop = false) {
  const b = snd.buf[n]; if (!b) return null;
  const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; s.loop = loop; g.gain.value = vol; s.connect(g).connect(snd.bus); s.start();
  return { stop(t = .08) { g.gain.setTargetAtTime(0, snd.ctx.currentTime, t / 3); s.stop(snd.ctx.currentTime + t); } };
}
function mute() { snd.off = !snd.off; wake(); if (snd.bus) snd.bus.gain.value = snd.off ? 0 : 1; $("#mu").setAttribute("aria-pressed", snd.off); }

// ---- the game's brush: hard, soft and spray, stamped along each stroke ----
const size = s => 2 + 46 * clamp(s);
const rng = v => { v = (v ^ (v << 13)) >>> 0; v = (v ^ (v >>> 17)) >>> 0; v = (v ^ (v << 5)) >>> 0; return v || 1; };
const dabs = (p, r) => R.along(p, Math.max(1, r * .35));
function dab(g, tool, px, py, r, col, al, i) {
  g.globalAlpha = al; g.fillStyle = col;
  if (tool === 2) { const n = clamp(Math.ceil(r * r * .0385), 1, 96); let s = (Math.imul(i, 2654435761 | 0) + 1) >>> 0; g.beginPath(); for (let k = 0; k < n; k++) { s = rng(s); const a = s % 62832 / 1e4; s = rng(s); const d = Math.sqrt(s % 1e4 / 1e4) * r, ex = px + Math.cos(a) * d, ey = py + Math.sin(a) * d; g.moveTo(ex + 1.2, ey); g.arc(ex, ey, 1.2, 0, TAU); } g.fill(); }
  else { if (tool === 1) { const z = g.createRadialGradient(px, py, 0, px, py, r); z.addColorStop(0, col); z.addColorStop(.25, col); z.addColorStop(1, col + "00"); g.fillStyle = z; } g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}

// ---- a painted body: white paint-through shape, drawn flat or peeled up like a sticker ----
class Body {
  constructor(mask, at, h) { Object.assign(this, { mask, at, h, p: mk(N, N), o: mk(N, N), dirty: 1, sq: 0, hit: 9, lift: 0, up: null, run: 0, tint: {} }); this.g = this.p.getContext("2d", { willReadFrequently: true }); this.og = this.o.getContext("2d"); }
  clear() { this.g.clearRect(0, 0, N, N); this.dirty = 1; }
  flat(c) { if (!this.tint[c]) { const m = this.tint[c] = mk(N, N), q = m.getContext("2d"); q.drawImage(this.mask, 0, 0, N, N); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, N, N); } return this.tint[c]; }
  img() {
    if (!this.dirty) return this.o;
    const g = this.og; g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, N, N);
    if (!this.run) g.drawImage(this.p, 0, 0);
    else for (let X = 0; X < N; X++) { // the paint runs off: each column lets go at its own moment, a few fingers first
      const finger = [58, 112, 151, 204].reduce((m, c, i) => Math.max(m, Math.exp(-(((X - c) / (7 + i * 2)) ** 2))), 0), wait = .2 + .06 * Math.sin(X * .05 + 1) + .04 * Math.sin(X * .017 + 4) - .2 * finger, k = clamp((this.run - wait) / .7);
      g.drawImage(this.p, X, 0, 1, N, X, k * k * N * 1.05, 1.5, N); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(this.mask, 0, 0, N, N); this.dirty = 0; return this.o;
  }
  draw(g) {
    const L = Math.max(0, this.lift), grow = 1 + .1 * L, hit = this.hit < .16 ? 1 - outBack(this.hit / .16) : 0, q = this.sq;
    const w = this.h * grow * (1 + .14 * hit - .12 * q), h = this.h * grow * (1 - .16 * hit + .12 * q), X = this.at[0] - w / 2, Y = this.at[1] + this.h / 2 * grow - h - 14 * L;
    if (L > .01) {
      g.globalAlpha = .72 * clamp(L); const s = this.h + 8; g.drawImage(this.flat(INK), this.at[0] - s / 2 + 8, this.at[1] - s / 2 + 10, s, s); g.globalAlpha = 1;
      for (const [c, r] of [[INK, 6.6], [PAPER, 4.4]]) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.drawImage(this.flat(c), X + Math.cos(a) * r * L, Y + Math.sin(a) * r * L, w, h); }
    }
    g.drawImage(this.img(), X, Y, w, h);
    if (this.hit < .18) { g.globalAlpha = .75 * (1 - this.hit / .18); g.drawImage(this.flat("#ffffff"), X, Y, w, h); g.globalAlpha = 1; }
  }
  local(wx, wy) { return [(wx - this.at[0] + this.h / 2) / this.h * N, (wy - this.at[1] + this.h / 2) / this.h * N]; }
}

// ---- the candy apple, one colour a step: what to do, the brush and the line to trace ----
const STEPS = [
  { c: "#c92c20", n: "Red", r: 400, t: "Pour on the red", d: "Tap the white apple." },
  { c: "#d2bd84", n: "Stick", r: 14.5, t: "Paint the stick", d: "Trace the glow.", p: [116, 14, 117, 40, 120, 70, 123, 98] },
  { c: "#f7907a", n: "Toffee", r: 14, t: "Add the toffee", d: "Trace the glow.", p: [72, 150, 80, 131, 96, 137, 109, 122, 127, 135, 146, 122, 162, 136, 176, 130, 185, 150] },
  { c: "#8d1811", n: "Dark red", r: 9, t: "Shade the bottom", d: "Trace the glow.", p: [72, 176, 82, 200, 100, 218, 128, 226, 156, 218, 174, 200, 184, 178] },
  { c: "#15100f", n: "Outline", r: 5.2, t: "Draw the outline", d: "All the way around.", p: [134, 106, 158, 108, 180, 122, 193, 145, 195, 165, 187, 190, 183, 203, 189, 215, 183, 228, 160, 234, 135, 239, 112, 243, 92, 237, 76, 226, 73, 212, 76, 203, 64, 185, 60, 160, 66, 138, 82, 119, 104, 109, 112, 100, 109, 66, 106, 24, 111, 14, 121, 14, 127, 24, 131, 66, 134, 104] }];
for (const s of STEPS) if (s.p) s.s = R.along(R.curve(s.p), 3.85);
const LAST = STEPS.length - 1;
// wrong taps: [x, y, reach, the line]
const SPOTS = [[315, 220, 110, "That's cake. Real cake."], [690, 290, 62, "Soup. Not a hider."], [640, 480, 85, "Just jelly."], [65, 345, 60, "Candy apple. Good guess, though."], [783, 440, 60, "Candy apple. Good guess, though."], [1065, 1090, 60, "Candy apple. Good guess, though."], [762, 1460, 80, "Candy apple. Good guess, though."], [318, 1145, 90, "He always looks like that."], [200, 1470, 150, "Nobody hides in pizza."], [645, 1230, 95, "That's a stool."], [665, 985, 60, "A real mushroom."], [215, 980, 55, "A real mushroom."], [137, 268, 70, "A present. Not for you."], [790, 335, 60, "A present. Not for you."], [1060, 1620, 70, "A present. Not for you."], [815, 680, 95, "First prize for wrong guesses."], [608, 1630, 75, "An empty party hat."], [625, 1790, 120, "Just a bone."], [150, 460, 75, "Spaghetti. Probably."], [270, 420, 50, "Just a mug."]];

let art = {}, rest, monster, moss, apple, ops, st = "", t0 = 0, now = 0, last = 0, cam = { x: 540, y: 960, w: 1080 }, to = null;
let soon = null, flash = 0, found = 0, misses = 0, touched = false, docked = false, look = [540, 985], hint = 0, replay = null, rush = null, walkers = [], bounty = 0, fx = [], rings = [], splat = null, sayT = 0;
let col = 0, step0 = 0, done = [], hits = [], pour = null, drag = null, undo = [], noise = null;

// ---- camera ----
const box = () => cv.getBoundingClientRect();
// phone browsers slide their bars in and out, so the page changes size at any moment: a camera move under way keeps going, to its new place
function fit() {
  const d = Math.min(2, devicePixelRatio || 1), b = box(), w = Math.round(b.width * d), h = Math.round(b.height * d); if (!w || !h || (w === cv.width && h === cv.height)) return;
  cv.width = w; cv.height = h; if (!st) return;
  const way = to, from = { ...cam }; aim(st, true); if (way) { way.b = { ...cam }; cam = from; to = way; }
  draw();
}
function aim(s, snap, secs) {
  const b = box(), W = b.width, H = b.height, wide = Math.min(1080, 1920 * W / H);
  const at = (X, Y, w) => { const h = w * H / W; return { x: clamp(X, w / 2, 1080 - w / 2), y: h >= 1920 ? 960 : clamp(Y, h / 2, 1920 - h / 2), w }; };
  const under = hd => { const w = Math.min(1080, 1920 * W / (H - hd)), k = W / w, y0 = clamp(1920 - (H - hd) / k, 0, 64); return { x: 540, y: y0 + (H / 2 - hd) / k, w }; };
  const c = { find: () => under(78), catch: () => at(575, 400, 470), paint: () => at(575, 262 - ((H - 101) / 2 - H / 2) * 400 / W + (H > 640 ? 60 : 0), 400), hide: () => ({ x: 858, y: 1238 + (H / 2 - 86) / (W / 350), w: 350 }), seek: () => at(690, 1450, Math.min(wide, 820)), past: () => at(880, 1470, 600), wanted: () => ({ x: 800, y: 1352 - H * .25 * 560 / W, w: 560 }), end: () => ({ x: 800, y: 1352 - H * .25 * 560 / W, w: 560 }), open: () => at(moss.at[0], moss.at[1] - 20, 430) }[s]();
  if (snap) { cam = c; to = null; } else to = { a: { ...cam }, b: c, t: 0, s: secs || (s === "seek" ? .8 : .6), out: !!secs };
}
const world = e => { const b = box(), k = cam.w / b.width; return [cam.x + (e.clientX - b.left - b.width / 2) * k, cam.y + (e.clientY - b.top - b.height / 2) * k]; };
const screen = (X, Y) => { const b = box(), k = b.width / cam.w; return [(X - cam.x) * k + b.width / 2, (Y - cam.y) * k + b.height / 2]; };
function tell(w, txt) { const b = box(), p = screen(...w); say.textContent = txt; const hw = say.offsetWidth / 2 + 6; say.style.transform = `translate(${clamp(p[0], hw, b.width - hw) - hw + 6}px,${Math.max(86, p[1] - 62)}px) rotate(-2deg)`; say.classList.add("on"); clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove("on"), 1500); }

// ---- screens ----
const icon = (m, cls = "") => `<span class="ic ${cls}" style="--m:url(/play/art/${m})"><i></i></span>`;
const plate = (lead, b, s, n = "") => `<div class="plate">${lead}<span><b>${b}</b><small>${s}</small></span>${n}</div>`;
const stamp = (word, tag, cls = "", y = "") => `<div class="stamp ${cls}${tag ? " tagged" : ""}"${y ? ` style="--y:${y}"` : ""}>${word}${tag ? `<span>${tag}</span>` : ""}</div>`;
const storeName = { play: "Google Play", appstore: "App Store", steam: "Windows and Mac" };
const poster = () => `<div class="poster" id="po"><div class="big">WANTED</div><canvas id="pic" width="300" height="270"></canvas><b>Candy Apple</b><div class="pay"><small>BOUNTY</small><div class="big" id="bo">${bounty}</div></div><div class="stars" id="sr">${"<i></i>".repeat(3)}</div></div>`;
const UI = {
  find: () => `<div class="hook" id="hook"><b>One more is<br>still hiding</b><i>Find it. Tap it!</i></div><div class="hd"></div><div class="dock">${plate(`<span class="pips">${icon("s_stone.png", "ok")}${icon("s_stone.png", "open")}</span>`, "Find the other headstone", "Tap it when you see it", '<span class="n" id="ck">0.0</span>')}</div><div class="foot"><img src="/play/art/logo.webp" alt="Sneaklings" width="88" height="44"><button class="ghost" data-a="early">Get the game</button></div>${stamp("FOUND!", "", "small still", "0")}`,
  catch: () => stamp("GOTCHA!", "caught <em>the headstone</em>", "", "60%"),
  paint: () => plate(`<span class="pips">${icon("s_stone.png", "ok")}${icon("s_stone.png", "ok")}</span>`, found ? `Found in ${found.toFixed(1)} s` : "Found it!", "It was the jelly monster.") + `<div class="sheet"><h2>Now you hide</h2><p>You're a candy apple. Paint yourself like one before the seeker comes.</p><button class="cta pink pulse" data-a="hide">Paint me</button></div>`,
  hide: () => plate(icon("s_apple.png"), '<span id="gt"></span>', '<span id="gd"></span>', '<span class="n" id="gn"></span>') + `<canvas id="lp" width="264" height="264" aria-hidden="true"></canvas><div class="sheet"><div class="sw" role="group" aria-label="Paint colours">${STEPS.map((c, i) => `<button data-c="${i}" aria-label="${c.n}" style="background:${c.c}"></button>`).join("")}</div><div class="row"><button class="ghost" data-a="undo" id="un" disabled>Undo</button><button class="ghost wide" id="dn" data-a="rush" disabled>Finish it for me</button></div></div>`,
  seek: () => plate(icon("s_apple.png"), "Stay still", "The seeker is here."),
  past: () => stamp("Walked right past!", "", "gold long", "27%"),
  wanted: () => `<div class="away"><h2>Hunters miss you?<br>Your bounty grows!</h2><p>In WANTED, your hide stays up while you're away.</p></div>${poster()}`,
  end: () => {
    const h = "<h1>Put a bounty on your head</h1>", p = "<p>Hide alone in WANTED and collect your bounty, or play live with friends.</p>";
    const steam = `<a class="steam" data-s="steam" href="${store("steam")}">Got a PC? Get it on Steam<small>Friends join free from their phones</small></a>`;
    if (pc) return `<div id="end" class="pc">${poster()}<div class="side">${h}${p}<a class="cta pulse" data-s="steam" href="${store("steam")}">Get it on Steam<small>Windows and Mac</small></a><div class="qr"><img src="/play/art/qr.png" alt="QR code for the phone game" width="112" height="112"><span><b>Or play free on your phone</b>Scan this. Phones and PCs play together.</span></div></div></div>`;
    return `<div id="end">${poster()}${h}${p}<a class="cta pulse" data-s="${plan.main}" href="${store(plan.main)}">Get it free<small>${storeName[plan.main]}</small></a>${steam}<button class="link" data-a="again">Hide again</button></div>`;
  } };

function go(s) {
  const was = st, old = s === "end" && $("#po")?.getBoundingClientRect(); st = s; t0 = now; soon = null; say.classList.remove("on"); drag = null; hush();
  if (s === "end") bounty = BOUNTY[BOUNTY.length - 1];
  ui.innerHTML = UI[s](); if (s === "find") { aim("open", true); aim("find", false, .9); } else aim(s);
  danger(s === "seek"); $("#mu").hidden = !snd.ctx;
  if (s === "find") { docked = false; moss.lift = 1; }
  if (s === "catch") { $("#hook")?.remove(); monster.hit = 0; splash(monster, ["#b1e445", "#caef5c", "#83c034"]); flash = .35; play("catch", .8); play("splat", .5); navigator.vibrate?.(25); later(1.3, "paint"); }
  if (s === "paint") { monster.run = 0; monster.clear(); replay = { i: 0, k: 0, pos: null }; }
  if (s === "hide") { settle(monster); apple.sq = apple.seen ? 0 : 1; apple.seen = 1; count("hide"); pick(next()); play("pop", .5); }
  if (s === "seek") { count("hid"); noise = play("tension", .45); }
  if (s === "past") { burst(apple.at, PARTY); play("phew", .7); play("confetti", .6); count("fooled"); later(1.5, "wanted"); }
  if (s === "wanted") { bounty = 0; walkers = HUNTERS.map((n, i) => ({ n, t: -.55 - i * .42, y: [1545, 1500, 1570, 1515, 1555][i], dir: i % 2 ? -1 : 1 })); picture(); play("splat", .45); count("wanted"); }
  if (s === "end") { walkers = []; picture(); stars(); play("win", .5); count("end"); const b = $("#po"), r = b.getBoundingClientRect(); if (old && b.animate) b.animate([{ transform: `translate(${old.x + old.width / 2 - r.x - r.width / 2}px,${old.y + old.height / 2 - r.y - r.height / 2}px) scale(${old.width / r.width}) rotate(-2.5deg)` }, {}], { duration: 380, easing: "cubic-bezier(.2,1.1,.4,1)" }); }
}
// your hide, as the poster shows it: the scene round the apple, with nothing lifted
function picture() { const p = $("#pic").getContext("2d"), l = moss.lift; p.translate(-775, -apple.at[1] + 150); moss.lift = 0; scene(p, true); moss.lift = l; }
// WANTED's real sums (the game's WantedRules): the n-th miss adds 10 n, a star at 3, 6 and 10 misses. Five hunters walk by, five more are counted in.
const HUNTERS = [0, 1, 2, 3, 4], BOUNTY = Array.from({ length: 11 }, (_, n) => 5 * n * (n + 1));
function stars() { const n = BOUNTY.indexOf(bounty); document.querySelectorAll("#sr i").forEach((e, i) => e.classList.toggle("on", n >= [3, 6, 10][i])); }
function miss(n, at) {
  bounty = BOUNTY[n]; $("#bo").textContent = bounty; stars(); $("#bo").animate?.([{ transform: "scale(1.5)" }, { transform: "scale(1)" }], 220); play("pop", .5, .9 + n * .06);
  const p = n > 5 ? [box().width / 2, $("#po").getBoundingClientRect().bottom - box().top + 22] : screen(at[0] + (n % 2 ? -45 : 55), at[1]), e = document.createElement("div"); e.className = "miss"; e.textContent = n > 5 ? `5 MORE MISSED · +${bounty - BOUNTY[5]}` : `MISS · +${n * 10}`; e.style.left = clamp(p[0], 70, box().width - 70) + "px"; e.style.top = p[1] + "px"; if (n > 5) e.classList.add("more"); ui.append(e); setTimeout(() => e.remove(), 1100);
}
const later = (s, to) => { soon = { at: now + s, to }; };
function hush() { noise?.stop(.25); noise = null; snd.loop?.stop(); snd.loop = null; }
// FOUND! stays glued to the headstone, whatever the camera or the page does: placed with every frame
function pin() { const e = $(".stamp.small"); if (!e) return; const p = screen(moss.at[0], moss.at[1] - moss.h * .6 - 14); e.style.left = p[0] + "px"; e.style.top = p[1] - 20 + "px"; }

// ---- the game's reveal: two rings close in, then the body peels up off the map ----
function peel(b, wait, then, loop) { if (!calm) for (const n of [0, 1]) rings.push({ b, t: -wait - n * .1 }); b.up = { t: -wait - .35, then, loop }; }
// It loops where the visitor stays and looks (the game's PeelLoopRules, 3.3 s a turn): up, then 1.6 s flat, so they see it as a hunter would.
const DOWN_S = 1.1, SETTLE_S = .25, FLAT_S = 1.6, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
function loopPeel(b) {
  const u = b.up, k = clamp((u.t - DOWN_S) / SETTLE_S); if (!k) return;
  b.lift = calm ? 0 : 1 - outCubic(k); if (!calm && k < 1) b.sq = -.6 * Math.sin(k * Math.PI);
  if (k === 1 && u.last) b.up = null; else if (u.t >= DOWN_S + SETTLE_S + FLAT_S) peel(b, 0, null, true);
}
function settle(b) { if (!b.up?.loop) return; if (b.up.t <= 0 || b.lift < .01) { b.up = null; b.lift = 0; rings = rings.filter(r => r.b !== b); } else b.up.last = true; } // the page moves on: this turn is the last
function splash(b, cs) { const h = b.h; splat = { b, cs, t: 0, drops: Array.from({ length: 6 }, (_, i) => { const a = -2.7 + i * .95 + Math.random() * .4, d = h * (.75 + Math.random() * .4); return { x: Math.cos(a) * d, y: Math.sin(a) * d * .8, r: h * (.05 + Math.random() * .04), c: cs[i % cs.length], s: i } }) }; }
function blob(g, X, Y, r, seed, c, shine) { // a round splat with a few long arms, its shadow and a gloss
  if (r <= 0) return; const P = [], n = shine ? 30 : 12; for (let i = 0; i < n; i++) { const a = i / n * TAU + seed, arm = shine && { 2: 1.5, 8: 1.25, 13: 1.6, 19: 1.3, 25: 1.45 }[i], k = r * (arm || (shine ? .84 + .06 * Math.sin(i * 2.1 + seed) : .95 + .1 * Math.sin(i * 1.7 + seed))); P.push([Math.cos(a) * k, Math.sin(a) * k]); }
  const path = (dx, dy) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = P[i % n], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy]; i ? g.quadraticCurveTo(a[0] + dx, a[1] + dy, ...m) : g.moveTo(...m); } };
  const al = g.globalAlpha; if (shine) { g.globalAlpha = al * .32; g.fillStyle = INK; path(X + r * .1, Y + r * .14); g.fill(); g.globalAlpha = al; } g.fillStyle = c; path(X, Y); g.fill();
  if (shine) { g.globalAlpha = al * .45; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(X - r * .62, Y - r * .5, r * .16, r * .07, -.7, 0, TAU); g.fill(); g.globalAlpha = al; } }
function drawSplat(g, over) {
  if (!splat) return; const { b, cs, t, drops } = splat, gone = clamp(1 - (t - 1.3) / .5), X = b.at[0], Y = b.at[1] + b.h * .08; g.globalAlpha = gone;
  if (!over) { blob(g, X, Y, b.h * .5 * outBack(t / .18), 1, cs[0], 1); blob(g, X - b.h * .42, Y + b.h * .2, b.h * .2 * outBack((t - .05) / .16), 2, cs[1], 1); }
  else for (const d of drops) { const k = outCubic(t / .24), f = t < .24; blob(g, X + d.x * k, Y + d.y * k - (f ? Math.sin(k * Math.PI) * b.h * .25 : 0), d.r * (f ? .8 : 1.15), d.s, d.c); }
  g.globalAlpha = 1;
}
function burst(at, cs, n = 46) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 120 + Math.random() * 420; fx.push({ x: at[0], y: at[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: 4 + Math.random() * 7, c: cs[i % cs.length], t: 0, a: Math.random() * 6 }); } }

// ---- painting yourself ----
function ink(g, i) { const s = STEPS[i]; if (!i) { g.fillStyle = s.c; g.fillRect(0, 0, N, N); } else for (const p of s.s) dab(g, 0, p[0], p[1], s.r, s.c, 1, 0); }
const next = () => { for (let i = 0; i <= LAST; i++) if (!done[i]) return i; return LAST; }, all = () => STEPS.every((s, i) => done[i]);
function pick(i) { col = i; step0 = now; if (STEPS[i].s && !hits[i]) hits[i] = new Uint8Array(STEPS[i].s.length); hud(); }
function hud() {
  const a = all(), s = STEPS[col]; if (!$("#gt")) return;
  $("#gt").textContent = a ? "You look delicious" : s.t; $("#gd").textContent = a ? "Here comes the seeker." : done[col] ? "Paint anywhere you like." : s.d; $("#gn").textContent = a ? "" : `${done.filter(Boolean).length + 1}/5`;
  ui.querySelectorAll("[data-c]").forEach((n, i) => { n.setAttribute("aria-pressed", i === col && !a); n.classList.toggle("ok", !!done[i]); });
  $("#dn").disabled = !done[0] || a || !!rush; $("#un").disabled = !undo.length || a || !!rush;
}
function keep() { const c = mk(N, N); c.getContext("2d").drawImage(apple.p, 0, 0); undo.push({ c, done: [...done], hits: hits.map(h => h && h.slice()), col }); if (undo.length > 24) undo.shift(); }
function back() { const u = undo.pop(); if (!u) return; apple.clear(); apple.g.drawImage(u.c, 0, 0); done = u.done; hits = u.hits; apple.sq = .4; pick(u.col); }
// "Finish it for me": the rest of the steps painted in a flurry, so nobody is stuck and the next part always comes
function hurry() { if (rush || pour || all()) return; keep(); count("helped", { steps: done.filter(Boolean).length }); rush = { i: next(), k: 0, pos: null }; snd.loop = play("brush", .4, 1.5, true); hud(); }
function wipe() { apple.clear(); done = []; hits = []; undo = []; pour = null; rush = null; pick(0); }
function finish(i) {
  done[i] = 1; if (opt.arm === "assist") { if (i) ink(apple.g, i); if (done[LAST] && i !== LAST) ink(apple.g, LAST); }
  apple.dirty = 1; apple.sq = .55; drag = null; snd.loop?.stop(); snd.loop = null;
  const a = all(), n = done.filter(Boolean).length; burst(apple.at, a ? PARTY : [STEPS[i].c, GOLD], a ? 46 : 12); play(a ? "confetti" : "pop", .6, 1 + n * .08);
  count("step" + n); if (a) { count("painted"); later(1.2, "seek"); } pick(next());
}
// "exact": the paint goes where the finger goes, and the guide only judges, by the game's rule, when it lifts.
// "assist": the paint leans onto the guide line and the step tidies itself when it's nearly traced.
function strokeTo(w) {
  const s = STEPS[col], guide = !done[col] && s.s, h = hits[col], from = drag.l; let l = apple.local(...w);
  if (guide) {
    let b = 0, bd = 1e9; s.s.forEach((p, i) => { const d = Math.hypot(p[0] - l[0], p[1] - l[1]) + (drag.at != null ? Math.abs(i - drag.at) * .35 : h[i] ? 12 : 0); if (d < bd) { bd = d; b = i; } });
    if (opt.arm === "assist") { if (bd < 34) { l = [lerp(l[0], s.s[b][0], .8), lerp(l[1], s.s[b][1], .8)]; const near = drag.at != null && Math.abs(b - drag.at) < 14; for (let i = Math.max(0, (near ? Math.min(b, drag.at) : b) - 2); i <= Math.min(s.s.length - 1, (near ? Math.max(b, drag.at) : b) + 2); i++) h[i] = 1; drag.at = b; } }
    else { R.cover(s.s, h, from || l, l); if (bd < 34) drag.at = b; }
  }
  const p = from || l, r = s.r > 100 ? 20 : s.r; for (const d of dabs([...p, ...l], r)) dab(apple.g, 0, d[0], d[1], r, s.c, 1, 0); dab(apple.g, 0, l[0], l[1], r, s.c, 1, 0);
  drag.l = l; drag.x = w[0]; drag.y = w[1]; apple.dirty = 1;
  if (guide && opt.arm === "assist") { let n = 0; for (const v of h) n += v; if (n / h.length > .9) finish(col); }
}
function lift() { if (!drag) return; drag = null; step0 = now; snd.loop?.stop(); snd.loop = null; if (st === "hide") { if (!done[col] && STEPS[col].s && opt.arm === "exact" && R.traced(hits[col])) finish(col); else hud(); } }

// ---- the guide, as in the game: a see-through ghost of the stroke, a circle that travels it, a gold cap where it ends ----
const gh = mk(N, N), gg = gh.getContext("2d");
function guide() {
  const s = STEPS[col], A = apple.h / N, ox = apple.at[0] - apple.h / 2, oy = apple.at[1] - apple.h / 2, P = p => [ox + p[0] * A, oy + p[1] * A];
  const hand = (X, Y, press = 0) => { const w = 64 * (1 - .12 * press); x.drawImage(art.hand, X - w * .2, Y - 2, w, w * art.hand.height / art.hand.width); };
  if (drag) brush(drag.x, drag.y, s.c, 120);
  if (rush?.pos) { const [u, v] = P(rush.pos); brush(u, v, STEPS[rush.i].c, 120); } if (pour || rush || all()) return;
  if (!col && !done[0]) { const u = (now - step0) % 1.2 / 1.2, X = apple.at[0], Y = apple.at[1] + 34; x.lineWidth = 5; x.strokeStyle = GOLD; x.globalAlpha = 1 - u; x.beginPath(); x.arc(X, Y, 16 + u * 44, 0, TAU); x.stroke(); x.globalAlpha = 1; hand(X, Y, Math.max(0, Math.cos(u * TAU))); return; }
  if (done[col] || !s.s) return;
  const q = s.s, h = hits[col], first = h.indexOf(0); if (first < 0) return;
  gg.globalCompositeOperation = "source-over"; gg.clearRect(0, 0, N, N); q.forEach((p, i) => h[i] || dab(gg, 0, p[0], p[1], s.r, s.c, 1, 0)); gg.globalCompositeOperation = "destination-in"; gg.drawImage(apple.mask, 0, 0, N, N);
  x.globalAlpha = .62 + .2 * Math.sin(now * 4); x.drawImage(gh, ox, oy, apple.h, apple.h); x.globalAlpha = 1;
  x.save(); x.lineCap = x.lineJoin = "round"; x.setLineDash([1, 9]); x.lineWidth = 3.4; x.strokeStyle = PAPER; x.beginPath(); let pen = 0; q.forEach((p, i) => { if (h[i]) { pen = 0; return; } pen ? x.lineTo(...P(p)) : x.moveTo(...P(p)); pen = 1; }); x.stroke(); x.restore();
  const cap = P(q[q.length - 1]); x.fillStyle = GOLD; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.arc(...cap, 7, 0, TAU); x.fill(); x.stroke();
  const run = q.length - 1 - first, T = Math.max(.6, run * 3.85 / 128), u = (now - step0) % (T + .5), live = drag && drag.at != null;
  const c = P(q[live ? Math.min(q.length - 1, drag.at + Math.round(q.length * .12)) : first + Math.round(run * clamp((u - .15) / T))]), al = live ? 1 : clamp(Math.min(u * 8, (T + .5 - u) * 6)), r = Math.max(11, s.r * A) * (live ? .6 : 1);
  x.globalAlpha = al * .6; x.fillStyle = s.c; x.beginPath(); x.arc(...c, r, 0, TAU); x.fill(); x.globalAlpha = al; x.lineWidth = 7; x.strokeStyle = INK; x.beginPath(); x.arc(...c, r, 0, TAU); x.stroke(); x.lineWidth = 3.5; x.strokeStyle = PAPER; x.stroke();
  if (!drag && (col === 1 || now - step0 > 5)) hand(...c); x.globalAlpha = 1;
}

// ---- drawing ----
const tips = {};
function tip(c) { // the brush with its bristles in this colour
  if (tips[c]) return tips[c]; const i = art.brush, m = mk(i.width, i.height), g = m.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, m.width, m.height), p = d.data, rgb = [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
  for (let k = 0; k < p.length; k += 4) if (p[k + 3] > 40 && p[k] > 150 && p[k + 2] > p[k + 1] + 25 && p[k] > p[k + 1] + 60) { const l = clamp((p[k] + p[k + 1] + p[k + 2]) / 450, .6, 1.5); for (let j = 0; j < 3; j++) p[k + j] = clamp(rgb[j] * l, 0, 255); }
  g.putImageData(d, 0, 0); return tips[c] = m;
}
function brush(X, Y, c, h) { if (!art.brush) return; const i = tip(c), w = h * i.width / i.height; x.save(); x.translate(X, Y); x.rotate(.5); x.drawImage(i, -w / 2, -h * .985, w, h); x.restore(); }
// ---- the party, alive: lights that take turns, candles, punch bubbles, and a rock that watches ----
const BULBS = [[13, 601], [70, 621], [335, 649], [387, 635], [438, 677], [517, 695], [600, 683], [666, 648], [716, 597], [953, 459], [987, 505], [1033, 543]], FLAMES = [[266, 101], [293, 98], [316, 90], [340, 91], [370, 99]], EYES = [[294.8, 1140.3], [351.8, 1136.5]], BUBBLES = [[590, 175, 7, 0], [632, 190, 5, .9], [560, 168, 4.5, 1.7], [950, 1700, 11, .4], [1010, 1640, 8, 1.5]];
const glow = mk(64, 64); { const g = glow.getContext("2d"), z = g.createRadialGradient(32, 32, 0, 32, 32, 32); z.addColorStop(0, "#ffd08a"); z.addColorStop(.35, "#ff9d4a88"); z.addColorStop(1, "#ff8a3d00"); g.fillStyle = z; g.fillRect(0, 0, 64, 64); }
function life(g) {
  g.globalCompositeOperation = "lighter";
  BULBS.forEach(([X, Y], i) => { const a = Math.max(0, Math.sin(now * 5 - i * 1.1)); if (a > .02) { g.globalAlpha = a * .75; g.drawImage(glow, X - 38, Y - 38, 76, 76); } });
  FLAMES.forEach(([X, Y], i) => { const r = 17 + 5 * Math.sin(now * 13 + i * 2.1) + 3 * Math.sin(now * 23 + i); g.globalAlpha = .7; g.drawImage(glow, X - r, Y - r, r * 2, r * 2); });
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.lineWidth = 2.6; g.strokeStyle = "#1c1726"; g.fillStyle = "#c9ef5b";
  for (const [X, Y, r, d] of BUBBLES) { const u = ((now + d) % 2.4) / 2.4, k = Math.min(1, u * 5) * (u > .94 ? 1.4 : 1); g.globalAlpha = u > .94 ? .5 : 1; g.beginPath(); g.arc(X + Math.sin(u * 9 + d) * 7, Y - u * 95, r * k, 0, TAU); g.fill(); g.stroke(); }
  g.globalAlpha = 1;
  const shut = now % 3.7 < .13;
  for (const [X, Y] of EYES) { if (shut) { g.fillStyle = "#8b8c93"; g.beginPath(); g.arc(X, Y, 17, 0, TAU); g.fill(); g.strokeStyle = "#0d0b09"; g.lineWidth = 4; g.beginPath(); g.arc(X, Y - 5, 13, .5, Math.PI - .5); g.stroke(); continue; } const a = Math.atan2(look[1] - Y, look[0] - X); g.fillStyle = "#fff"; g.beginPath(); g.arc(X, Y, 16.6, 0, TAU); g.fill(); g.fillStyle = "#0d0b09"; g.beginPath(); g.arc(X + Math.cos(a) * 6.6, Y + Math.sin(a) * 6.6, 9.8, 0, TAU); g.fill(); }
}
function scene(g, still) { g.drawImage(art.den, 0, 0, 1080, 1920); if (!still) life(g); moss.draw(g); drawSplat(g, 0); monster.draw(g); if (apple?.seen) apple.draw(g); drawSplat(g, 1); }
// nobody has touched it yet: a hand goes round tapping things (never the hider), so it's clear this is a game and not a picture
const POKES = [[318, 250], [640, 480], [645, 1235], [318, 1150], [200, 1460]];
function poke() {
  const gave = now - t0 > 16, t = now - t0 - (gave ? 16 : 1.5); if (st !== "find" || (touched && !gave) || t < 0 || !art.hand) return; // after 16 s it points at the hider: nobody stays stuck
  const i = Math.floor(t / .95), u = (t % .95) / .95, b = gave ? [585, 285] : POKES[i % POKES.length], a = gave ? (i ? [640, 400] : [700, 700]) : i ? POKES[(i - 1) % POKES.length] : [900, 1500], k = outCubic(u / .5), X = lerp(a[0], b[0], k), Y = lerp(a[1], b[1], k), z = cam.w / box().width;
  look = [X, Y]; if (u > .5) { const q = (u - .5) / .5; x.lineWidth = 4 * z; x.strokeStyle = GOLD; x.globalAlpha = 1 - q; x.beginPath(); x.arc(b[0], b[1], (8 + q * 26) * z, 0, TAU); x.stroke(); x.globalAlpha = 1; }
  const w = 46 * z * (u > .45 && u < .7 ? .86 : 1); x.drawImage(art.hand, X - w * .2, Y - 2, w, w * art.hand.height / art.hand.width);
}
const PATH = [[0, 60, 1270], [.8, 330, 1340], [1.1, 330, 1340], [1.8, 640, 1520], [2.1, 640, 1520], [2.7, 838, 1610], [4.0, 838, 1610]];
const walk = t => { let i = 0; while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++; const a = PATH[i], b = PATH[i + 1], k = ease((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[1] !== b[1] && t < b[0]]; };
function agent(p, t) { const h = 250, b = p[2] ? Math.abs(Math.sin(t * 11)) * 12 : 0; x.save(); x.translate(p[0], p[1]); x.fillStyle = "#2c255655"; x.beginPath(); x.ellipse(0, 0, 52, 13, 0, 0, TAU); x.fill(); x.translate(0, -b); x.rotate(p[2] ? Math.sin(t * 11) * .05 : 0); x.drawImage(art.agent, -h / 2, -h * .95, h, h); x.restore(); }
function hunters() {
  for (const w of walkers) if (w.t > 0 && w.t < 1.7) { const u = w.t / 1.7, X = w.dir > 0 ? lerp(430, 1180, u) : lerp(1180, 430, u), h = 225, b = Math.abs(Math.sin(now * 11 + w.n)) * 11; x.save(); x.translate(X, w.y); x.fillStyle = "#2c255655"; x.beginPath(); x.ellipse(0, 0, 46, 11, 0, 0, TAU); x.fill(); x.translate(0, -b); x.rotate(Math.sin(now * 11 + w.n) * .05); x.scale(w.dir, 1); x.drawImage(art.hunters, w.n * 220, 0, 220, 220, -h / 2, -h * .93, h, h); x.restore(); }
}
function fog(p, r, al) { const W = cv.width, H = cv.height, k = W / cam.w, X = (p[0] - cam.x) * k + W / 2, Y = (p[1] - cam.y) * k + H / 2, z = x.createRadialGradient(X, Y, r * k * .8, X, Y, r * k); z.addColorStop(0, "rgba(16,12,38,0)"); z.addColorStop(1, `rgba(16,12,38,${al})`); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = z; x.fillRect(0, 0, W, H); }

function step(dt) {
  const t = now - t0;
  if (to) { to.t += dt / to.s; const k = (to.out ? outCubic : ease)(to.t); for (const n of ["x", "y", "w"]) cam[n] = lerp(to.a[n], to.b[n], k); if (to.t >= 1) { cam = { ...to.b }; to = null; } }
  for (const b of apple ? [monster, moss, apple] : [monster, moss]) {
    b.sq *= Math.exp(-dt * 5); b.hit += dt;
    if (b.up) { const was = b.up.t; b.up.t += dt; if (b.up.t > 0) { if (was <= 0) b.up.then?.(); b.lift = calm ? 1 : outBack(b.up.t / .3); if (b.up.t < .3) b.sq = calm ? 0 : .6 * Math.sin(b.up.t / .3 * Math.PI); else if (b.up.loop) loopPeel(b); else b.up = null; } }
  }
  flash = Math.max(0, flash - dt); rings = rings.filter(r => (r.t += dt) < .3); if (splat && (splat.t += dt) > 1.8) splat = null;
  for (const f of fx) { f.t += dt; f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 6; } fx = fx.filter(f => f.t < 1.1);
  if (st === "find") {
    if (!docked && t > (touched ? .3 : 1.35)) { docked = true; $("#hook")?.classList.add("off"); $(".dock").classList.add("in"); }
    $("#ck").textContent = t.toFixed(1); hint = clamp((t - 6) / 6); if (t > 10 && Math.floor(t * 1.2) !== Math.floor((t - dt) * 1.2)) monster.sq = .5;
  }
  if (st === "catch") { monster.run = clamp((t - .35) / .9); monster.dirty = 1; }
  if (st === "paint" && replay) {
    const k = clamp((t - .2) / 2.8), end = k * ops.W;
    while (replay.i < ops.length && ops[replay.i].a < end) { const o = ops[replay.i], n = k >= 1 ? o.s.length : Math.min(o.s.length, Math.ceil((end - o.a) / o.w * o.s.length)); for (; replay.k < n; replay.k++) dab(monster.g, o.t, o.s[replay.k][0], o.s[replay.k][1], o.r, o.c, o.o, replay.k); monster.dirty = 1; replay.pos = [...o.s[Math.max(0, n - 1)], o.c]; if (n < o.s.length) break; replay.i++; replay.k = 0; }
    if (!snd.loop && k > 0 && k < 1) snd.loop = play("brush", .35, 1.15, true);
    if (k >= 1) { replay = null; hush(); peel(monster, 0, () => { play("pop", .5); count("watched"); }, true); }
  }
  if (pour) { pour.t += dt; const g = apple.g; g.globalCompositeOperation = "destination-over"; g.fillStyle = STEPS[0].c; g.beginPath(); g.arc(pour.x, pour.y, ease(pour.t / .5) * 300, 0, TAU); g.fill(); g.globalCompositeOperation = "source-over"; apple.dirty = 1; if (pour.t >= .5) { pour = null; finish(0); } }
  if (rush) { // about a third of a second a step
    const s = STEPS[rush.i], q = s.s, n = Math.min(q.length, Math.ceil(rush.k + dt * q.length / .34)); for (let i = Math.floor(rush.k); i < n; i++) dab(apple.g, 0, q[i][0], q[i][1], s.r, s.c, 1, 0); rush.k = n; rush.pos = q[n - 1]; apple.dirty = 1;
    if (n >= q.length) { const i = rush.i, sound = snd.loop; snd.loop = null; finish(i); snd.loop = sound; if (all()) { rush = null; hush(); hud(); } else rush = { i: next(), k: 0, pos: null }; }
  }
  if (st === "wanted") { for (const w of walkers) { const was = w.t; w.t += dt; const half = w.dir > 0 ? .74 : .46; if (was < half * 1.2 && w.t >= half * 1.2) miss(w.n + 1, [apple.at[0] - 40, 1215 - w.n * 14]); } if (t > 4.1 && bounty === BOUNTY[5]) miss(10); if (t > 5.6) go("end"); }
  if (soon && now >= soon.at) go(soon.to);
  else if (st === "seek" && t > 3.9) go("past");
}
let bp = null;
function draw() {
  const W = cv.width, H = cv.height, k = W / cam.w, t = now - t0; pin();
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#2C2556"; x.fillRect(0, 0, W, H); x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k); x.imageSmoothingQuality = "high"; scene(x);
  for (const r of rings) if (r.t > 0) { const p = r.t / .3, R0 = lerp(270, 64, outCubic(p)); x.globalAlpha = Math.sin(p * Math.PI); for (const [c, a, b] of [[INK, 12, 6], ["#35D0FF", 7, 3]]) { x.strokeStyle = c; x.lineWidth = lerp(a, b, p); x.beginPath(); x.arc(r.b.at[0], r.b.at[1], R0, 0, TAU); x.stroke(); } x.globalAlpha = 1; }
  if (st === "paint" && replay && replay.pos) { const s = monster.h / N, X = monster.at[0] - monster.h / 2 + replay.pos[0] * s, Y = monster.at[1] - monster.h / 2 + replay.pos[1] * s; bp = bp ? [lerp(bp[0], X, .35), lerp(bp[1], Y, .35)] : [X, Y]; brush(bp[0], bp[1], replay.pos[2], 120); } else bp = null;
  if (st === "hide") guide();
  if (st === "past") agent([838 - t * 300, 1610 + t * 30, true], t);
  if (st === "wanted") hunters();
  poke();
  if (st === "seek") { const p = walk(t); agent(p, t); if (!p[2] && t > 1.9 && t < 3.6) { x.save(); x.translate(p[0] + 62, p[1] - 236); x.rotate(.12); x.fillStyle = GOLD; x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 27, 0, TAU); x.fill(); x.stroke(); x.fillStyle = INK; x.font = '800 40px "Baloo 2",sans-serif'; x.textAlign = "center"; x.fillText("?", 0, 14); x.restore(); } }
  for (const f of fx) { x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.globalAlpha = clamp((1.1 - f.t) * 3); x.fillStyle = f.c; x.fillRect(-f.r, -f.r * .6, f.r * 2, f.r * 1.2); x.restore(); } x.globalAlpha = 1;
  if (st === "find" && hint > 0) fog([monster.at[0] + 40 * (1 - hint), monster.at[1] + 50], lerp(1000, 230, ease(hint)), .62 * Math.min(1, hint * 3));
  if (flash) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .55 * flash / .35; x.fillStyle = "#7C4DFF"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
  if (st === "seek") { const p = walk(t); fog([p[0] + 30, p[1] - 130], lerp(900, 270, ease(t / .6)), .86); }
}
// the game's paint loupe: a finger covers what it paints, so a window in the corner shows it, only while a finger draws
function loupe() { const l = $("#lp"); if (!l) return; const on = drag && drag.touch && !rush; l.classList.toggle("on", !!on); if (!on) return; const g = l.getContext("2d"), [X, Y] = screen(drag.x, drag.y), d = cv.width / box().width, w = 88 * d; g.imageSmoothingQuality = "high"; g.fillStyle = "#2C2556"; g.fillRect(0, 0, 264, 264); g.drawImage(cv, X * d - w / 2, Y * d - w / 2, w, w, 0, 0, 264, 264); }
let held = false;
// how long people look before they leave: a page that closes can't be trusted to say so, so it counts the marks it passes
const STAY = [3, 10, 20];
function stay() { while (STAY.length && performance.now() - born >= STAY[0] * 1000) count("stay" + STAY.shift()); }
function loop(m) { if (held) return; stay(); const dt = Math.min(.05, m / 1e3 - last || 0); last = m / 1e3; now += dt; step(dt); draw(); loupe(); requestAnimationFrame(loop); }

// ---- touch ----
const on = (b, w, rx, ry) => Math.abs(w[0] - b.at[0]) < rx && Math.abs(w[1] - b.at[1]) < ry;
for (const t of ["pointerup", "touchend", "click"]) addEventListener(t, wake, { passive: true }); // iPhones let sound start when a finger lifts, not when it lands
cv.addEventListener("pointerdown", e => {
  if (e.button > 0) return; wake(); const w = world(e); look = w;
  if (st === "find") {
    count("touch"); touched = true;
    if (on(monster, w, 82, 104)) { found = now - t0; count("found", { misses, took: Math.round(found * 10) / 10 }); go("catch"); }
    else { misses++; if (on(moss, w, 70, 100)) { if (!moss.up) moss.up = { t: 0 }; tell([moss.at[0], moss.at[1] - 60], "That was last round. One more to find."); play("pop", .4); } else { const s = SPOTS.find(s => Math.hypot(w[0] - s[0], w[1] - s[1]) < s[2]); tell(w, s ? s[3] : "Nothing there."); play("miss", .5); } }
  }
  if (st === "hide" && !pour && !drag && !rush && !all()) {
    if (!col && !done[0]) { const l = apple.local(...w); if (l[0] > -30 && l[0] < 286 && l[1] > -30 && l[1] < 286) { keep(); pour = { x: l[0], y: l[1], t: 0 }; burst(w, [STEPS[0].c], 16); play("splat", .7); } return; }
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a scripted touch */ }
    keep(); drag = { id: e.pointerId, l: null, at: null, x: w[0], y: w[1], touch: e.pointerType === "touch" }; snd.loop = play("brush", .4, 1, true); strokeTo(w); hud();
  }
});
cv.addEventListener("pointermove", e => { if (drag && e.pointerId === drag.id) { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of l.length ? l : [e]) { if (!drag) break; strokeTo(world(c)); } } });
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) cv.addEventListener(n, e => { if (drag && e.pointerId === drag.id) lift(); });
cv.addEventListener("touchmove", e => e.preventDefault(), { passive: false }); // Instagram's browser closes on a pull down
cv.addEventListener("contextmenu", e => e.preventDefault());
$("#g").addEventListener("click", e => {
  const a = e.target.closest("a[data-s]"); if (a) { count("store", { store: a.dataset.s, from: "end" }, true); return; }
  const b = e.target.closest("button"); if (!b) return; wake(); if (b.id === "mu") { mute(); return; } play("button", .5);
  if (b.dataset.c) { if (!pour && !rush && !all()) pick(+b.dataset.c); return; }
  const d = b.dataset.a;
  if (d === "early") { count("store", { store: plan.main, from: "early" }, true); location.href = store(plan.main); }
  else if (d === "undo") back();
  else if (d === "rush") hurry();
  else if (d === "hide") { b.disabled = true; rest.then(() => st === "paint" && go("hide")); }
  else if (d === "again") { wipe(); count("again", {}, true); go("hide"); }
  else if (d) go(d);
});

// ---- start ----
// If the round can't start, the visit still ends at the game.
function giveUp(why) { count("failed", { why: String(why).slice(0, 60) }); ui.innerHTML = `<div class="wait"><img src="/play/art/logo.webp" alt="Sneaklings" width="170"><p>The party wouldn't load.</p><a class="cta" data-s="${plan.main}" href="${store(plan.main)}">Get the game<small>${storeName[plan.main]}</small></a></div>`; }
(async () => {
  const slow = setTimeout(() => { if (!st) giveUp("slow"); }, 15000);
  // first what the search needs, so it starts as soon as it can; the rest while you look
  const [den, stone, mossArt, slime] = await Promise.all([load("den.webp"), load("s_stone.png"), load("moss.webp"), fetch("/play/art/slime.json").then(r => r.json())]);
  clearTimeout(slow); art.den = den;
  monster = new Body(stone, [575, 262], 190); moss = new Body(stone, [541, 985.3], 168); moss.g.drawImage(mossArt, 0, 0, N, N);
  let A = 0; ops = slime.ops.map(o => { const fill = o[0] === 1, r = size(o[2]), s = fill ? [[128, 128]] : dabs(o[5].map(v => v / 4), r), w = 2 + Math.sqrt(s.length), z = { t: fill ? 0 : o[1], r: fill ? 400 : r, c: o[4].slice(0, 7), o: o[3], s, w, a: A }; A += w; return z; }); ops.W = A;
  for (const o of ops) o.s.forEach((s, i) => dab(monster.g, o.t, s[0], s[1], o.r, o.c, o.o, i));
  rest = Promise.all([load("hand.png").then(i => art.hand = i), load("brush.png").then(i => art.brush = i), load("s_apple.png"), load("agent.png").then(i => art.agent = i), load("hunters.webp").then(i => art.hunters = i), load("poster.webp").then(i => art.poster = i), load("pin.png")]).then(a => { apple = new Body(a[2], [955, 1352], 205); });
  rest.catch(e => giveUp(e.message));
  fit(); addEventListener("resize", fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(cv); document.addEventListener("visibilitychange", () => { if (!snd.ctx) return; if (document.hidden) { hush(); snd.ctx.suspend(); } else snd.ctx.resume(); });
  go("find"); count("open"); requestAnimationFrame(loop); fetchSounds();
  if (local) window.round = { hold() { held = true; }, skip(s) { for (; s > 0; s -= 1 / 60) { now += 1 / 60; step(1 / 60); } draw(); loupe(); }, go, opt, snd, get rest() { return rest; }, get body() { return { monster, moss, apple }; }, ink: n => { for (let i = 0; i < n; i++) { ink(apple.g, i); done[i] = 1; } apple.dirty = 1; apple.seen = 1; }, get state() { return { st, col, done: [...done], cam, bounty }; } };
})().catch(e => giveUp(e.message));
})();
