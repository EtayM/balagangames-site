// The friend link's page (balagangames.com/f?CODE): whose link it is, the stores, and the way into an installed game.
// Opening the link IN the game is what makes two players friends; this page never does (it doesn't know who looks).
(() => {
"use strict";
const F = window.FriendRules, D = window.DareRules, R = window.RoundRules, I = window.SneakInvite, S = window.STORES;
const KEY = "phc_zcsp7VXNwaRugpgqRnZ9poZTUWijazx6KFurhRV9rNyT", HOST = "https://eu.i.posthog.com/i/v0/e/"; // public, write-only
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), test = new URLSearchParams(location.search).has("test");
const code = F.codeFromQuery(location.search), API = D.apiBase(location.search, location.hostname);
const device = I.device(navigator.userAgent, navigator.maxTouchPoints), plan = I.plan(device, S), pc = device === "desktop";
const ui = document.querySelector("#ui");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- counting: one small event a step, no cookie, nothing about the person (privacy.html) ----
const visit = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2), born = performance.now(), once = {};
function count(step, more, again) {
  if (once[step] && !again) return; once[step] = 1;
  const e = F.event(KEY, visit, { step, secs: Math.round((performance.now() - born) / 100) / 10, device, app: R.inApp(navigator.userAgent), ...more }, new Date().toISOString());
  if (local || test) { if (local) console.info("count", step, e.properties); return; }
  const body = JSON.stringify(e);
  try { if (!navigator.sendBeacon(HOST, new Blob([body], { type: "text/plain" }))) fetch(HOST, { method: "POST", body, keepalive: true, mode: "no-cors" }); } catch (x) { /* a blocked count never stops the page */ }
}

function stores(sub) {
  const url = k => esc(F.storeUrl(k, S, code));
  const main = pc ? "steam" : plan.main;
  return `<a class="cta pulse" data-s="${main}" href="${url(main)}">GET THE GAME<small>${pc ? "on Steam" : sub || "it’s free"}</small></a>` +
    (pc ? "" : `<a class="link" data-s="steam" href="${url("steam")}">on a computer? it’s on Steam</a>`);
}

function landing(name) {
  const who = name ? `${esc(name)}<br>wants to be friends!` : "Let’s be<br>friends!", you = name ? `You and ${esc(name)}` : "Friends";
  ui.innerHTML = `<div class="land"><div class="head"><h1 class="who">${who}</h1><div class="bump" aria-hidden="true"><img src="/f/fist.webp" alt="" width="420" height="371"><img src="/f/fist.webp" alt="" width="420" height="371"></div></div>
    <div class="sheet"><h2>Hide and seek where you paint yourself into the room.</h2><p>${you} can invite each other into a game with one tap.</p>
    ${stores()}
    ${pc ? '<div class="scan" id="scan" hidden></div>' : `<p class="later">Once it’s installed, tap this link again and you’re friends.</p>`}
    <button class="link" data-a="have">I have the game</button><p class="note have" hidden></p></div></div>`;
  if (pc) scan();
}
function oops(line, sub, why) {
  count("failed", { why });
  ui.innerHTML = `<div class="oops"><img src="/play/art/logo.webp" alt="Sneaklings" width="170" height="94"><div class="sheet"><h2>${line}</h2><p>${sub}</p>${stores("hide from your friends, it’s free")}</div></div>`;
}

// A computer: the same link as a code for the phone's camera (the room invite's library; without it, no code).
function scan() {
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
  s.onload = () => {
    const at = document.querySelector("#scan"); if (!at || typeof qrcode !== "function") return;
    const qr = qrcode(0, "M"); qr.addData(F.link(code)); qr.make();
    at.innerHTML = `<img alt="QR code for this link" src="${qr.createDataURL(4, 0)}"><p>On your phone instead? Scan this. It’s free there.</p>`; at.hidden = false;
  };
  document.head.append(s);
}

// "I have the game": Android opens it on the link. Nothing else can be opened from a page, so the link is copied for
// FRIENDS' PASTE A LINK.
async function haveGame(btn) {
  count("have", {}, true);
  if (device === "android") location.href = F.intentUrl(code);
  let copied = true;
  try { await navigator.clipboard.writeText(F.link(code)); } catch (e) { copied = false; }
  const n = btn.parentElement.querySelector(".have"), way = "Open Sneaklings, go to Settings, then FRIENDS, and press PASTE A LINK.";
  n.innerHTML = copied ? `<b>Link copied.</b> ${way}` : `Copy this: <b class="copied">${esc(F.link(code))}</b><br>${way}`;
  n.hidden = false; btn.hidden = true;
}

ui.addEventListener("click", e => {
  const a = e.target.closest("a[data-s]"); if (a) { count("store", { store: a.dataset.s }, true); return; }
  const b = e.target.closest("button"); if (b && b.dataset.a === "have") haveGame(b);
});

(async () => {
  let res = null;
  if (code) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
    try { const r = await fetch(`${API}/web/friends/${code}`, { signal: c.signal }); res = { status: r.status, body: await r.json().catch(() => ({})) }; } catch (e) { /* away: the page goes on without the name */ }
    clearTimeout(t);
  }
  const v = F.view(code, res);
  if (v.kind === "broken") return oops("That link looks broken", "Ask your friend to send it again.", "bad_code");
  if (v.kind === "gone") return oops("This link has run out", "Ask your friend for a new one.", "gone");
  count("open", { named: !!v.name });
  landing(v.name);
})();
})();
