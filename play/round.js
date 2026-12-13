// The web round (balagangames.com/play?TAG): find the second painted headstone, see it get painted,
// paint yourself as a candy apple, fool the seeker, then the stores. An ad opens it, inside Instagram's
// own browser, so it's one canvas, no library, and about half a megabyte in all.
// Why it exists, its numbers and how to change it: docs/marketing/web-round.md in the game repo.
(() => {
"use strict";
const R = window.RoundRules, I = window.SneakInvite, C = window.SneakCreator, S = window.STORES;

// The streamer whose trick this hide follows, for a small line on the last card. Empty until she says yes to her name on an
// ad's page (her yes so far covers a clip on our social posts). Never on the GOTCHA! tag: the painting is ours, she didn't hide here.
const CREDIT = "";
const KEY = "phc_zcsp7VXNwaRugpgqRnZ9poZTUWijazx6KFurhRV9rNyT", HOST = "https://eu.i.posthog.com/i/v0/e/"; // public, write-only

const COUNTING = true; // privacy.html, "The round you can play on our website", says what it counts
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const opt = R.options(location.search, Math.random()), link = C.linkFromQuery(location.search.replace(/[?&](p|test)(=[^&]*)?(?=&|$)/g, "").replace(/^&/, "?"));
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

// ---- sound: the game's own, fetched after the first touch, so nothing plays or loads before it ----
const snd = { ctx: null, buf: {}, loop: null };
function wake() {
  if (snd.ctx) { if (snd.ctx.state === "suspended") snd.ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  snd.ctx = new A;
  for (const n of ["catch", "splat", "pop", "miss", "confetti", "button", "brush", "tension", "phew", "win"])
    fetch(`/play/sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => snd.ctx.decodeAudioData(b, ok, no))).then(b => { snd.buf[n] = b; if (snd.want === n) play(n, .6); }).catch(() => {});
}
function play(n, vol = .6, rate = 1, loop = false) {
  const b = snd.buf[n]; if (!b) { snd.want = n; return null; } snd.want = null;
  const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; s.loop = loop; g.gain.value = vol; s.connect(g).connect(snd.ctx.destination); s.start();
  return { stop(t = .08) { g.gain.setTargetAtTime(0, snd.ctx.currentTime, t / 3); s.stop(snd.ctx.currentTime + t); } };
}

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

let art, monster, moss, apple, ideal, ops, st = "", t0 = 0, now = 0, last = 0, cam = { x: 540, y: 960, w: 1080 }, to = null;
let soon = null, flash = 0, found = 0, misses = 0, tries = 0, hint = 0, replay = null, seek = null, score = 0, fx = [], rings = [], splat = null, sayT = 0;
let col = 0, step0 = 0, done = [], hits = [], pour = null, drag = null, undo = [], noise = null;

// ---- camera ----
const box = () => cv.getBoundingClientRect();
function fit() { const d = Math.min(2, devicePixelRatio || 1), b = box(); cv.width = Math.round(b.width * d); cv.height = Math.round(b.height * d); if (st) aim(st, true); if (art) draw(); }
function aim(s, snap) {
  const b = box(), W = b.width, H = b.height, wide = Math.min(1080, 1920 * W / H);
  const at = (X, Y, w) => { const h = w * H / W; return { x: clamp(X, w / 2, 1080 - w / 2), y: h >= 1920 ? 960 : clamp(Y, h / 2, 1920 - h / 2), w }; };
  const under = hd => { const w = Math.min(1080, 1920 * W / (H - hd)), k = W / w, y0 = clamp(1920 - (H - hd) / k, 0, 64); return { x: 540, y: y0 + (H / 2 - hd) / k, w }; };
  const c = { find: () => under(78), catch: () => at(575, 400, 470), paint: () => at(575, 262 - ((H - 101) / 2 - H / 2) * 400 / W + (H > 640 ? 60 : 0), 400), hide: () => ({ x: 858, y: 1238 + (H / 2 - 86) / (W / 350), w: 350 }), seek: () => at(690, 1450, Math.min(wide, 820)), past: () => at(880, 1470, 600), caught: () => at(900, 1470, 560), end: () => at(880, 1470, 600) }[s]();
  if (snap) { cam = c; to = null; } else to = { a: { ...cam }, b: c, t: 0, s: s === "seek" ? .9 : .65 };
}
const world = e => { const b = box(), k = cam.w / b.width; return [cam.x + (e.clientX - b.left - b.width / 2) * k, cam.y + (e.clientY - b.top - b.height / 2) * k]; };
const screen = (X, Y) => { const b = box(), k = b.width / cam.w; return [(X - cam.x) * k + b.width / 2, (Y - cam.y) * k + b.height / 2]; };
function tell(w, txt) { const b = box(), p = screen(...w); say.textContent = txt; const hw = say.offsetWidth / 2 + 6; say.style.transform = `translate(${clamp(p[0], hw, b.width - hw) - hw + 6}px,${Math.max(86, p[1] - 62)}px) rotate(-2deg)`; say.classList.add("on"); clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove("on"), 1500); }

// ---- screens ----
const icon = (m, cls = "") => `<span class="ic ${cls}" style="--m:url(/play/art/${m})"><i></i></span>`;
const plate = (lead, b, s, n = "") => `<div class="plate">${lead}<span><b>${b}</b><small>${s}</small></span>${n}</div>`;
const stamp = (word, tag, cls = "", y = "") => `<div class="stamp ${cls}${tag ? " tagged" : ""}"${y ? ` style="--y:${y}"` : ""}>${word}${tag ? `<span>${tag}</span>` : ""}</div>`;
const storeName = { play: "Google Play", appstore: "App Store", steam: "Windows and Mac" };
const thanks = CREDIT ? `<p class="thanks">The jelly monster trick is ${CREDIT}'s, from a real round on Twitch.</p>` : "";
const UI = {
  find: () => `<div class="hd"></div>${plate(`<span class="pips">${icon("s_stone.png", "one")}${icon("s_stone.png", "open")}</span>`, "Find the other headstone", '1 of 2 found.<span class="more"> Tap it when you see it.</span>')}<div class="foot"><img src="/play/art/logo.webp" alt="Sneaklings" width="88" height="44"><button class="ghost" data-a="early">Get the game</button></div>`,
  catch: () => stamp("GOTCHA!", "caught <em>the headstone</em>", "", "60%"),
  paint: () => plate(`<span class="pips">${icon("s_stone.png", "ok")}${icon("s_stone.png", "ok")}</span>`, found ? `Found in ${found.toFixed(1)} s` : "Found it!", "It was the jelly monster.") + `<div class="sheet" id="nx" hidden><h2>Now you hide</h2><p>You're a candy apple. Paint yourself like one before the seeker comes.</p><button class="cta pink pulse" data-a="hide">Paint me</button></div>`,
  hide: () => plate(icon("s_apple.png"), '<span id="gt"></span>', '<span id="gd"></span>', '<span class="n" id="gn"></span>') + `<div class="sheet"><div class="sw" role="group" aria-label="Paint colours">${STEPS.map((c, i) => `<button data-c="${i}" aria-label="${c.n}" style="background:${c.c}"></button>`).join("")}</div><div class="row"><button class="ghost" data-a="undo" id="un" disabled>Undo</button><button class="cta pink" id="dn" data-a="seek" disabled>I'm hidden</button></div></div>`,
  seek: () => plate(icon("s_apple.png"), "Stay still", "The seeker is here."),
  past: () => stamp("Walked right past!", "", "gold long", "27%"),
  caught: () => stamp("BUSTED!", "by <em>the seeker</em>", "red", "24%") + `<div class="sheet"><h2>So close</h2><p>${!done[1] ? "Your stick is still red. The real one is wood." : done.length < 5 || done.includes(undefined) ? "A bit more paint and you'd have been invisible." : "The colours were off. Copy the apple beside you."}</p><button class="cta pink pulse" data-a="hide">Fix my paint</button>${tries > 1 ? '<button class="link" data-a="end">Skip this part</button>' : ""}</div>`,
  end: () => {
    const post = `<div class="poster"><div class="big">WANTED</div><canvas id="pic" width="300" height="270"></canvas><b>Candy Apple</b><small>${score >= R.FOOLED ? "FOOLED THE SEEKER" : "STILL AT LARGE"}</small></div>`, h = "<h1>Now fool real players</h1>", p = "<p>In the game you pick the disguise and the spot, and real people hunt you while you're away.</p>";
    const steam = `<a class="steam" data-s="steam" href="${store("steam")}">Got a PC? Get it on Steam<small>Friends join free from their phones</small></a>`;
    if (pc) return `<div id="end" class="pc">${post}<div class="side">${h}${p}<a class="cta pulse" data-s="steam" href="${store("steam")}">Get it on Steam<small>Windows and Mac</small></a><div class="qr"><img src="/play/art/qr.png" alt="QR code for the phone game" width="112" height="112"><span><b>Or play free on your phone</b>Scan this. Phones and PCs play together.</span></div>${thanks}</div></div>`;
    return `<div id="end">${post}${h}${p}<a class="cta pulse" data-s="${plan.main}" href="${store(plan.main)}">Get it free<small>${storeName[plan.main]}</small></a>${steam}<button class="link" data-a="again">Hide again</button>${thanks}</div>`;
  } };

function go(s, snap) {
  const was = st; st = s; t0 = now; soon = null; say.classList.remove("on"); drag = null; hush();
  if (s === "seek") { score = judge(); seek = { t: 0 }; count("hid", { steps: done.filter(Boolean).length, match: Math.round(score * 100) / 100 }, true); }
  if (s === "caught") tries++;
  ui.innerHTML = UI[s](); aim(s, snap);
  if (s === "find") peel(moss, .55, () => { if (st !== "find") return; $(".pips .one")?.classList.add("ok"); ui.insertAdjacentHTML("beforeend", stamp("FOUND!", "", "small", "0")); pin(); play("pop", .5); });
  if (s === "catch") { monster.hit = 0; splash(monster, ["#b1e445", "#caef5c", "#83c034"]); flash = .35; play("catch", .8); play("splat", .5); navigator.vibrate?.(25); later(1.5, "paint"); }
  if (s === "paint") { monster.run = 0; monster.clear(); replay = { i: 0, k: 0, pos: null }; }
  if (s === "hide") { if (!apple.seen) { apple.sq = 1; apple.seen = 1; } count("hide"); pick(next()); if (was === "paint") play("pop", .5); }
  if (s === "seek") noise = play("tension", .5);
  if (s === "past") { burst(apple.at, PARTY); play("phew", .7); play("confetti", .6); count("fooled"); later(1.9, "end"); }
  if (s === "caught") { apple.hit = 0; splash(apple, [STEPS[0].c, "#f7907a", "#8d1811"]); play("catch", .7); count("busted", {}, true); }
  if (s === "end") { const p = $("#pic").getContext("2d"); p.translate(-775, -apple.at[1] + 150); const l = moss.lift; moss.lift = 0; scene(p); moss.lift = l; play("win", .5); count("end"); }
}
const later = (s, to) => { soon = { at: now + s, to }; };
function hush() { noise?.stop(.25); noise = null; snd.loop?.stop(); snd.loop = null; }
function pin() { const e = $(".stamp.small"); if (!e) return; const p = screen(moss.at[0], moss.at[1] - moss.h * .6 - 14); e.style.left = p[0] + "px"; e.style.top = p[1] - 20 + "px"; }

// ---- the game's reveal: two rings close in, then the body peels up off the map ----
function peel(b, wait, then) { for (const n of [0, 1]) rings.push({ b, t: -wait - n * .1 }); b.up = { t: -wait - .35, then }; }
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
const judge = () => R.match(apple.g.getImageData(0, 0, N, N).data, ideal.data, ideal.mask);
const next = () => { for (let i = 0; i <= LAST; i++) if (!done[i]) return i; return LAST; }, all = () => STEPS.every((s, i) => done[i]);
function pick(i) { col = i; step0 = now; if (STEPS[i].s && !hits[i]) hits[i] = new Uint8Array(STEPS[i].s.length); hud(); }
function hud() {
  const a = all(), s = STEPS[col]; if (!$("#gt")) return;
  $("#gt").textContent = a ? "You look delicious" : s.t; $("#gd").textContent = a ? "Tap I'm hidden." : done[col] ? "Paint anywhere you like." : s.d; $("#gn").textContent = a ? "" : `${done.filter(Boolean).length + 1}/5`;
  ui.querySelectorAll("[data-c]").forEach((n, i) => { n.setAttribute("aria-pressed", i === col && !a); n.classList.toggle("ok", !!done[i]); });
  const b = $("#dn"); b.disabled = !done[0]; b.classList.toggle("pulse", a); $("#un").disabled = !undo.length;
}
function keep() { const c = mk(N, N); c.getContext("2d").drawImage(apple.p, 0, 0); undo.push({ c, done: [...done], hits: hits.map(h => h && h.slice()), col }); if (undo.length > 24) undo.shift(); }
function back() { const u = undo.pop(); if (!u) return; apple.clear(); apple.g.drawImage(u.c, 0, 0); done = u.done; hits = u.hits; apple.sq = .4; pick(u.col); }
function wipe() { apple.clear(); done = []; hits = []; undo = []; pour = null; pick(0); }
function finish(i) {
  done[i] = 1; if (opt.arm === "assist") { if (i) ink(apple.g, i); if (done[LAST] && i !== LAST) ink(apple.g, LAST); }
  apple.dirty = 1; apple.sq = .55; drag = null; snd.loop?.stop(); snd.loop = null;
  const a = all(), n = done.filter(Boolean).length; burst(apple.at, a ? PARTY : [STEPS[i].c, GOLD], a ? 46 : 12); play(a ? "confetti" : "pop", .6, 1 + n * .08);
  count("step" + n); if (a) count("painted"); pick(next());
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
  if (pour || all()) return;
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
function brush(X, Y, c, h) { const i = tip(c), w = h * i.width / i.height; x.save(); x.translate(X, Y); x.rotate(.5); x.drawImage(i, -w / 2, -h * .985, w, h); x.restore(); }
function scene(g) { g.drawImage(art.den, 0, 0, 1080, 1920); moss.draw(g); drawSplat(g, 0); monster.draw(g); if (apple.seen) apple.draw(g); drawSplat(g, 1); }
const PATH = [[0, 60, 1270], [1.1, 330, 1340], [1.5, 330, 1340], [2.4, 640, 1520], [3.1, 640, 1520], [3.9, 838, 1610], [5.6, 838, 1610]];
const walk = t => { let i = 0; while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++; const a = PATH[i], b = PATH[i + 1], k = ease((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[1] !== b[1] && t < b[0]]; };
function agent(p, t) { const h = 250, b = p[2] ? Math.abs(Math.sin(t * 11)) * 12 : 0; x.save(); x.translate(p[0], p[1]); x.fillStyle = "#2c255655"; x.beginPath(); x.ellipse(0, 0, 52, 13, 0, 0, TAU); x.fill(); x.translate(0, -b); x.rotate(p[2] ? Math.sin(t * 11) * .05 : 0); x.drawImage(art.agent, -h / 2, -h * .95, h, h); x.restore(); }
function fog(p, r, al) { const W = cv.width, H = cv.height, k = W / cam.w, X = (p[0] - cam.x) * k + W / 2, Y = (p[1] - cam.y) * k + H / 2, z = x.createRadialGradient(X, Y, r * k * .8, X, Y, r * k); z.addColorStop(0, "rgba(16,12,38,0)"); z.addColorStop(1, `rgba(16,12,38,${al})`); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = z; x.fillRect(0, 0, W, H); }

function step(dt) {
  const t = now - t0;
  if (to) { to.t += dt / to.s; const k = ease(to.t); for (const n of ["x", "y", "w"]) cam[n] = lerp(to.a[n], to.b[n], k); if (to.t >= 1) { cam = { ...to.b }; to = null; } pin(); }
  for (const b of [monster, moss, apple]) {
    b.sq *= Math.exp(-dt * 5); b.hit += dt;
    if (b.up) { const was = b.up.t; b.up.t += dt; if (b.up.t > 0) { if (was <= 0) b.up.then?.(); b.lift = outBack(b.up.t / .3); if (b.up.t < .3) b.sq = .6 * Math.sin(b.up.t / .3 * Math.PI); else b.up = null; } }
  }
  flash = Math.max(0, flash - dt); rings = rings.filter(r => (r.t += dt) < .3); if (splat && (splat.t += dt) > 1.8) splat = null;
  for (const f of fx) { f.t += dt; f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 6; } fx = fx.filter(f => f.t < 1.1);
  if (st === "find") { hint = clamp((t - 10) / 9); if (t > 18 && Math.floor(t * 1.2) !== Math.floor((t - dt) * 1.2)) monster.sq = .5; }
  if (st === "catch") { monster.run = clamp((t - .35) / .9); monster.dirty = 1; }
  if (st === "paint" && replay) {
    const k = clamp((t - .35) / 4.4), end = k * ops.W;
    while (replay.i < ops.length && ops[replay.i].a < end) { const o = ops[replay.i], n = k >= 1 ? o.s.length : Math.min(o.s.length, Math.ceil((end - o.a) / o.w * o.s.length)); for (; replay.k < n; replay.k++) dab(monster.g, o.t, o.s[replay.k][0], o.s[replay.k][1], o.r, o.c, o.o, replay.k); monster.dirty = 1; replay.pos = [...o.s[Math.max(0, n - 1)], o.c]; if (n < o.s.length) break; replay.i++; replay.k = 0; }
    if (!snd.loop && k > 0 && k < 1) snd.loop = play("brush", .35, 1.15, true);
    if (k >= 1) { replay = null; hush(); peel(monster, 0, () => { play("pop", .5); $("#nx")?.removeAttribute("hidden"); count("watched"); }); }
  }
  if (pour) { pour.t += dt; const g = apple.g; g.globalCompositeOperation = "destination-over"; g.fillStyle = STEPS[0].c; g.beginPath(); g.arc(pour.x, pour.y, ease(pour.t / .5) * 300, 0, TAU); g.fill(); g.globalCompositeOperation = "source-over"; apple.dirty = 1; if (pour.t >= .5) { pour = null; finish(0); } }
  if (soon && now >= soon.at) go(soon.to);
  else if (st === "seek" && t > 5.4) go(score >= R.FOOLED ? "past" : "caught");
}
let bp = null;
function draw() {
  const W = cv.width, H = cv.height, k = W / cam.w, t = now - t0;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#2C2556"; x.fillRect(0, 0, W, H); x.setTransform(k, 0, 0, k, W / 2 - cam.x * k, H / 2 - cam.y * k); x.imageSmoothingQuality = "high"; scene(x);
  for (const r of rings) if (r.t > 0) { const p = r.t / .3, R0 = lerp(270, 64, outCubic(p)); x.globalAlpha = Math.sin(p * Math.PI); for (const [c, a, b] of [[INK, 12, 6], ["#35D0FF", 7, 3]]) { x.strokeStyle = c; x.lineWidth = lerp(a, b, p); x.beginPath(); x.arc(r.b.at[0], r.b.at[1], R0, 0, TAU); x.stroke(); } x.globalAlpha = 1; }
  if (st === "paint" && replay && replay.pos) { const s = monster.h / N, X = monster.at[0] - monster.h / 2 + replay.pos[0] * s, Y = monster.at[1] - monster.h / 2 + replay.pos[1] * s; bp = bp ? [lerp(bp[0], X, .35), lerp(bp[1], Y, .35)] : [X, Y]; brush(bp[0], bp[1], replay.pos[2], 120); } else bp = null;
  if (st === "hide") guide();
  if (st === "past" || st === "caught") agent(st === "past" ? [838 - Math.min(t, 1.2) * 260, 1610 + t * 30, t < 1.2] : [838, 1610, 0], t);
  if (st === "seek") { const p = walk(t); agent(p, t); if (!p[2] && t > 2.4) { x.save(); x.translate(p[0] + 62, p[1] - 236); x.rotate(.12); x.fillStyle = GOLD; x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 27, 0, TAU); x.fill(); x.stroke(); x.fillStyle = INK; x.font = '800 40px "Baloo 2",sans-serif'; x.textAlign = "center"; x.fillText("?", 0, 14); x.restore(); } }
  for (const f of fx) { x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.globalAlpha = clamp((1.1 - f.t) * 3); x.fillStyle = f.c; x.fillRect(-f.r, -f.r * .6, f.r * 2, f.r * 1.2); x.restore(); } x.globalAlpha = 1;
  if (st === "find" && hint > 0) fog([monster.at[0] + 40 * (1 - hint), monster.at[1] + 50], lerp(1000, 230, ease(hint)), .62 * Math.min(1, hint * 3));
  if (flash) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .55 * flash / .35; x.fillStyle = "#7C4DFF"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
  if (st === "seek") { const p = walk(t); fog([p[0] + 30, p[1] - 130], lerp(900, 270, ease(t / .8)), .86); }
}
let held = false;
function loop(m) { if (held) return; const dt = Math.min(.05, m / 1e3 - last || 0); last = m / 1e3; now += dt; step(dt); draw(); requestAnimationFrame(loop); }

// ---- touch ----
const on = (b, w, rx, ry) => Math.abs(w[0] - b.at[0]) < rx && Math.abs(w[1] - b.at[1]) < ry;
cv.addEventListener("pointerdown", e => {
  if (e.button > 0) return; wake(); const w = world(e);
  if (st === "find") {
    count("touch");
    if (on(monster, w, 82, 104)) { found = now - t0; count("found", { misses, took: Math.round(found * 10) / 10 }); go("catch"); }
    else { misses++; if (on(moss, w, 70, 100)) { if (!moss.up) moss.up = { t: 0 }; tell([moss.at[0], moss.at[1] - 60], "That was last round. One more to find."); play("pop", .4); } else { const s = SPOTS.find(s => Math.hypot(w[0] - s[0], w[1] - s[1]) < s[2]); tell(w, s ? s[3] : "Nothing there."); play("miss", .5); } }
  }
  if (st === "hide" && !pour && !drag) {
    if (!col && !done[0]) { const l = apple.local(...w); if (l[0] > -30 && l[0] < 286 && l[1] > -30 && l[1] < 286) { keep(); pour = { x: l[0], y: l[1], t: 0 }; burst(w, [STEPS[0].c], 16); play("splat", .7); } return; }
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a scripted touch */ }
    keep(); drag = { id: e.pointerId, l: null, at: null, x: w[0], y: w[1] }; snd.loop = play("brush", .4, 1, true); strokeTo(w); hud();
  }
});
cv.addEventListener("pointermove", e => { if (drag && e.pointerId === drag.id) { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of l.length ? l : [e]) { if (!drag) break; strokeTo(world(c)); } } });
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) cv.addEventListener(n, e => { if (drag && e.pointerId === drag.id) lift(); });
cv.addEventListener("touchmove", e => e.preventDefault(), { passive: false }); // Instagram's browser closes on a pull down
cv.addEventListener("contextmenu", e => e.preventDefault());
ui.addEventListener("click", e => {
  const a = e.target.closest("a[data-s]"); if (a) { count("store", { store: a.dataset.s, from: "end" }, true); return; }
  const b = e.target.closest("button"); if (!b) return; wake(); if (b.dataset.a !== "seek") play("button", .5);
  if (b.dataset.c) { if (!pour) pick(+b.dataset.c); return; }
  const d = b.dataset.a;
  if (d === "early") { count("store", { store: plan.main, from: "early" }, true); location.href = store(plan.main); }
  else if (d === "undo") back();
  else if (d === "again") { wipe(); tries = 0; count("again", {}, true); go("hide"); }
  else if (d) go(d);
});

// ---- start ----
// If the round can't start, the visit still ends at the game.
function giveUp(why) { count("failed", { why: String(why).slice(0, 60) }); ui.innerHTML = `<div class="wait"><img src="/play/art/logo.webp" alt="Sneaklings" width="170"><p>The party wouldn't load.</p><a class="cta" data-s="${plan.main}" href="${store(plan.main)}">Get the game<small>${storeName[plan.main]}</small></a></div>`; }
(async () => {
  const slow = setTimeout(() => { if (!st) giveUp("slow"); }, 15000);
  const [den, agentArt, brushArt, hand, stone, appleMask, mossArt, slime] = await Promise.all([load("den.webp"), load("agent.png"), load("brush.png"), load("hand.png"), load("s_stone.png"), load("s_apple.png"), load("moss.webp"), fetch("/play/art/slime.json").then(r => r.json())]);
  clearTimeout(slow); art = { den, agent: agentArt, brush: brushArt, hand };
  monster = new Body(stone, [575, 262], 190); moss = new Body(stone, [541, 985.3], 168); apple = new Body(appleMask, [955, 1352], 205);
  moss.g.drawImage(mossArt, 0, 0, N, N);
  let A = 0; ops = slime.ops.map(o => { const fill = o[0] === 1, r = size(o[2]), s = fill ? [[128, 128]] : dabs(o[5].map(v => v / 4), r), w = 2 + Math.sqrt(s.length), z = { t: fill ? 0 : o[1], r: fill ? 400 : r, c: o[4].slice(0, 7), o: o[3], s, w, a: A }; A += w; return z; }); ops.W = A;
  for (const o of ops) o.s.forEach((s, i) => dab(monster.g, o.t, s[0], s[1], o.r, o.c, o.o, i));
  { const i = mk(N, N), g = i.getContext("2d"), m = mk(N, N), q = m.getContext("2d"); STEPS.forEach((s, k) => ink(g, k)); q.drawImage(appleMask, 0, 0, N, N); ideal = { data: g.getImageData(0, 0, N, N).data, mask: q.getImageData(0, 0, N, N).data }; }
  fit(); addEventListener("resize", fit); document.addEventListener("visibilitychange", () => document.hidden && hush());
  go("find", true); count("open"); requestAnimationFrame(loop);
  if (local) window.round = { hold() { held = true; }, skip(s) { for (; s > 0; s -= 1 / 60) { now += 1 / 60; step(1 / 60); } draw(); }, go, opt, body: { monster, moss, apple }, judge, ink: n => { for (let i = 0; i < n; i++) { ink(apple.g, i); done[i] = 1; } apple.dirty = 1; apple.seen = 1; }, get state() { return { st, col, done: [...done], score, cam }; } };
})().catch(e => giveUp(e.message));
})();
