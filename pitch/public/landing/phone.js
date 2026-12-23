/* A phone on a store's own page (public/landing/landing.js): one of Let's demos played on the store's products, again
   and again, as a shopper would see it on their phone. Nothing here is the visitor's to use (the page frames it).
   - ?id=spotlight: the chat itself (pitch.js, played: cfg.played), its bar and tags: a question tapped and typed, its
     answer, the products on the Dock's arc. The questions and their products: GET /api/landing/spotlight, made from
     10-20 of the store's products (lib/landing.js spotlightOf).
   - any other id: the chat's demo of that module (modules.js), from GET /api/landing/demo, played, then played again. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  var vid = q.get("vid") || "", id = q.get("id") || "", lang = q.get("lang") || "he";
  var RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var M = window.LetsPitchModules || {};
  var screen = document.getElementById("screen");
  var HOLD_MS = 3800, AGAIN_MS = 900, TYPE_MS = 70;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, RM ? 0 : ms); }); };
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";

  function get(path) {
    return fetch(path + (path.indexOf("?") === -1 ? "?" : "&") + "vid=" + encodeURIComponent(vid) + "&lang=" + encodeURIComponent(lang)).then(function (r) {
      return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || String(r.status)); return d; });
    });
  }
  // the demos call the server as the chat does (a sold-out product's like, a photo's search)
  function api(method, path, body) {
    var url = path + (method === "GET" ? (path.indexOf("?") === -1 ? "?" : "&") + "vid=" + encodeURIComponent(vid) : "");
    return fetch(url, { method: method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(Object.assign({ vid: vid }, body)) : undefined })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || String(r.status)); return d; }); });
  }
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  // the site's icons in this page, so <use> finds them
  fetch("/site/icons.svg").then(function (r) { return r.text(); }).then(function (svg) { var b = el("div"); b.innerHTML = svg; if (b.firstChild) document.body.appendChild(b.firstChild); }).catch(function () {});

  if (id === "spotlight") return spotlight();
  demo();

  // ---------------------------------------------------------------- a module's demo, played again and again
  function demo() {
    get("/api/landing/demo?id=" + encodeURIComponent(id)).then(function (out) {
      if (!out.module || !M[out.module.id]) return;
      var words = out.words || {};
      var kit = { el: el, api: api, reduced: RM, root: document, lens: null, scrollDown: function () {}, word: function (k) { return words[k] || ""; } };
      (function round() {
        screen.textContent = "";
        var box = el("div", "story__cards lp-demo lp-ph__demo");
        screen.appendChild(box);
        var shown = M[out.module.id](kit, out.module.data) || {};
        if (!shown.card) return;
        box.appendChild(shown.card);
        if (shown.start) requestAnimationFrame(function () { shown.start(); });
        Promise.resolve(shown.ready).then(function () { return wait(HOLD_MS); }).then(function () {
          if (shown.stop) shown.stop();
          box.classList.add("is-going");
          return wait(AGAIN_MS);
        }).then(round);
      })();
    }).catch(function () {});
  }

  // ---------------------------------------------------------------- Spotlight: the chat's bar, played
  function spotlight() {
    get("/api/landing/spotlight").then(function (out) {
      var sp = out.spotlight;
      if (!sp || !sp.scenes || !sp.scenes.length) return;
      // the page says under the phone how many of the store's products the demo holds
      if (window.parent !== window) window.parent.postMessage({ lp: "spot-count", n: sp.count }, location.origin);
      window.LetsPitch = { api: "", dir: out.dir, lang: out.lang, played: function (p) { play(p, sp); } };
      var s = document.createElement("script");
      s.src = "/pitch.js";
      document.body.appendChild(s);
    }).catch(function () {});
  }

  function play(p, sp) {
    var E = p.E;
    var tap = el("span", "lp-tap");
    tap.style.position = "fixed";
    E.box.appendChild(tap);
    var phw = E.ph.parentNode;
    // the pointer over a tag, a press, the press itself
    function press(node) {
      if (!node || RM) return Promise.resolve();
      // a tag off the row's edge comes into view first (the row scrolls sideways)
      node.scrollIntoView({ block: "nearest", inline: "center" });
      var r = node.getBoundingClientRect();
      tap.style.left = r.left + r.width / 2 + "px";
      tap.style.top = r.top + r.height / 2 + "px";
      tap.classList.add("is-on");
      return wait(650).then(function () { tap.classList.add("is-press"); return wait(180); }).then(function () { tap.classList.remove("is-press", "is-on"); });
    }
    function type(text) {
      var letters = Array.from(text), i = 0;
      E.q.value = "";
      phw.style.visibility = "hidden";
      return new Promise(function (done) {
        (function next() {
          if (i < letters.length) { E.q.value += letters[i++]; setTimeout(next, RM ? 0 : TYPE_MS); return; }
          setTimeout(done, RM ? 0 : 350);
        })();
      });
    }
    function scene(k, first) {
      var s = sp.scenes[k % sp.scenes.length];
      if (!first) p.hints(sp.chips);
      return wait(first ? 0 : 1600)
        .then(function () { return press(E.hints.children[k % sp.scenes.length]); })
        .then(function () { return type(s.q); })
        .then(function () { return p.clear(); })
        .then(function () { E.q.value = ""; phw.style.visibility = ""; p.thinking(true); return wait(700); })
        .then(function () {
          p.thinking(false);
          var lines = s.lines.slice();
          if (s.source && s.source.title) lines.push("· " + s.source.title);
          return p.write(lines);
        })
        .then(function () { return s.rail ? p.arc(s.rail) : null; })
        .then(function () { return wait(s.rail ? 4200 : 3600); })
        .then(function () { return p.clear(); })
        .then(function () { return scene(k + 1); });
    }
    // first the store's products on the arc, the questions over the bar; then each question in turn
    p.hints(sp.chips);
    p.arc(sp.opening);
    wait(2600).then(function () { return scene(0, true); });
  }
})();
