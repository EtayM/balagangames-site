// The friend link page's rules (balagangames.com/f?CODE): pure functions, no page. A friend sends the link from
// FRIENDS in the game; opened without the game it says whose it is and leads to the stores, and the same link makes the
// two friends once the game is there (game repo: docs/superpowers/specs/2026-12-18-friends-build-spec.md; the server's
// contract: server/album/README.md "The friend link"). `node f/rules.test.js` checks them.
(function (root) {
  "use strict";
  var D = typeof module !== "undefined" && module.exports ? require("../d/rules.js") : root.DareRules;
  var CODE_LEN = 8; // FriendConfig.CODE_LEN; a dare's has 6 and lives at /d

  // The code in "?K7QX2MAB", "?k7qx2mab&utm_source=x", or "".
  function codeFromQuery(search) { return D.codeFromQuery(search, CODE_LEN); }

  function link(code) { return "https://balagangames.com/f?" + code; }

  // The stores: Play carries the code through the install (the game reads `utm_term` on its first launch).
  function storeUrl(key, stores, code) {
    var tags = "utm_source=friend&utm_medium=web&utm_campaign=friend";
    if (key === "play") return stores.play.url + "&referrer=" + encodeURIComponent(tags + (code ? "&utm_term=" + code : ""));
    if (key === "steam") return stores.steam.url + "/?" + tags;
    if (key === "appstore" && stores.appstore.pt)
      return stores.appstore.url.replace("/app/", "/app/apple-store/") + "?pt=" + stores.appstore.pt + "&ct=friend&mt=8";
    return stores[key].url;
  }

  // Android: open the installed game on this link (its link filter takes /f).
  function intentUrl(code) {
    return "intent://balagangames.com/f?" + code + "#Intent;scheme=https;package=com.balagangames.sneaklings.game;end";
  }

  // What the page shows for the code in the address and the server's answer ({status, body}): "broken" (no friend link),
  // "gone" (ran out, replaced, or its owner closed it) or "open". A server that can't say (away, busy) is "open" without
  // a name: the link itself still works once the game is there.
  function view(code, res) {
    if (!code) return { kind: "broken", name: "" };
    var b = res && res.status === 200 && res.body || {};
    if (b.state === "gone") return { kind: "gone", name: "" };
    return { kind: "open", name: b.owner ? D.cleanName(b.owner.name) : "" };
  }

  // One step of one visit, as the dare page counts it: no name, no cookie, no code.
  function event(key, visit, props, when) {
    var e = D.event(key, visit, props, when);
    e.event = "web_friend"; e.properties.$lib = "web-friend";
    return e;
  }

  var api = { CODE_LEN: CODE_LEN, codeFromQuery: codeFromQuery, link: link, storeUrl: storeUrl, intentUrl: intentUrl, view: view, event: event };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FriendRules = api;
})(this);
