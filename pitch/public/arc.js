/* Cards on Let's Dock's arc, for every row of cards in the chat: the store's products, a search's results, a sold-out
   product's like in stock, a dashboard screen's areas. The arc is the Dock's own (dock/03-arc.js on LETS main, served
   whole at /lets/dock-arc.js: lib/lets.js dockArcScript) and its look is dock.css's (.lsd-arc, .lsd-pc, .lsd-add): big
   cards on a gentle curve that turns slowly, a drag or a swipe turns it, the cards come out of the bar's lens. This file
   only hands it what the Dock's other parts would: its state (DK), the products by id, their prices as written, and a
   plus that marks a card (no store cart here). */
(function () {
  "use strict";
  var M = (window.LetsPitchModules = window.LetsPitchModules || {});
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var sized = function (src, w) { return src ? src + (src.indexOf("?") === -1 ? "?" : "&") + "width=" + w : ""; };

  // items: [{ title, img, url, priceText, sale }]. o: { words (onSaleBadge, add, added), dir, lens (the element the cards
  // come out of), root (the shadow root, for the focus), plus (show the plus), content(i) (in place of the picture: an
  // element, a dashboard area) }. Returns { el, start(), resume(), stop(), center(i), nearest(), onNear(fn) }.
  M.arc = function (kit, items, o) {
    o = o || {};
    var el = kit.el("div", "lsd-arc lp-arc" + (o.cls ? " " + o.cls : ""));
    el.setAttribute("role", "list");
    el.dir = o.dir || "rtl";
    var recs = {}, ids = [];
    (items || []).forEach(function (p, i) {
      var id = "p:" + i;
      ids.push(id);
      recs[id] = { id: id, title: p.title || "", url: p.url || "", img: p.img || "", priceText: p.priceText || "", sl: p.sale ? 1 : 0 };
    });
    var words = o.words || {};
    var DK = { el: { arc: el, all: document.createElement("button"), orb: o.lens || el, stage: document.createElement("div") },
      open: false, sig: null, leaving: 0, ids: [], tid: 0, colours: null, picker: null, root: o.root || document, all: [], moved: false, q: "" };
    var A = null;
    var env = {
      DK: DK, DIR: el.dir, win: window, doc: document,
      rec: function (id) { return recs[id]; },
      pid: function (id) { return String(id).replace(/^p:/, ""); },
      decode: function (s) { return String(s == null ? "" : s); },
      safeUrl: function (u) { return /^https?:\/\//i.test(u || "") ? u : null; },
      esc: esc,
      t: function (k) { return words[k] || ""; },
      off: function (k) { return k === "cart" ? !o.plus : false; },
      sized: sized,
      // the price as the server wrote it, in the store's currency
      money: function (x) { return x; },
      cardPrice: function (r) { return { now: r.priceText || null, was: null }; },
      shopPrice: function (x) { return x; },
      dockHas: function () { return false; },
      dockCardWant: function () { return null; },
      dockPickerClose: function () {},
      dockColourAt: function () { return -1; },
      // the plus: marks the card (a tick), as it does once added; nothing is added to a cart here
      dockCartClick: function (e) {
        e.preventDefault();
        var b = e.target.closest(".lsd-add");
        if (!b) return;
        var on = !b.classList.contains("is-in");
        b.classList.toggle("is-in", on);
        b.innerHTML = on ? A.DOCK_CHECK : A.DOCK_PLUS;
      },
      dockPlusShow: function () { return null; },
      countClick: function () {},
      itemOf: function () { return null; },
      variantsOf: function () { return Promise.reject(new Error("none")); },
      S: { facets: [] }, SWATCH: {}, CFG: {}, SHOPIFY: true, DOCK_WOO_ATTRIBUTE: "", DOCK_VARIANT_PARAM: "variant",
    };
    if (!window.LetsDockArc) throw new Error("dock-arc.js not loaded");
    A = window.LetsDockArc(env);
    A.dockWireArc();

    var started = false, near = [], lastNear = -1, nearT = 0;
    function frame() {
      if (!A.ARC.raf) { A.ARC.last = performance.now(); A.ARC.raf = requestAnimationFrame(A.dockFrame); }
    }
    // the card nearest the middle, told as it changes (a dashboard's area is a step)
    function watch() {
      clearInterval(nearT);
      nearT = setInterval(function () {
        if (!DK.open || !A.ARC.order.length) return;
        var n = A.dockNearest();
        if (n !== lastNear) { lastNear = n; near.forEach(function (fn) { fn(n); }); }
      }, 200);
    }
    function start() {
      if (started) return resume();
      started = true;
      DK.open = true;
      A.dockArc(ids, "");
      // a product opens in a new tab: the chat stays
      Array.prototype.forEach.call(el.querySelectorAll("a"), function (a) { a.target = "_blank"; a.rel = "noopener"; });
      if (o.content) {
        Array.prototype.forEach.call(el.querySelectorAll(".lsd-pc"), function (card, i) {
          var box = card.querySelector(".lsd-pc__img"), a = box && box.querySelector("a");
          if (!a) return;
          a.textContent = "";
          a.removeAttribute("aria-hidden");
          var c = o.content(i, a);
          if (c) a.appendChild(c);
          box.classList.add("is-in", "lp-arc__box");
        });
      }
      watch();
    }
    function resume() {
      DK.open = true;
      A.dockMeasure();
      A.dockPose();
      frame();
      watch();
    }
    function stop() { DK.open = false; A.dockArcStop(); clearInterval(nearT); }
    window.addEventListener("resize", function () { if (DK.open) { A.dockMeasure(); A.dockPose(); } });
    return {
      el: el, start: start, resume: resume, stop: stop,
      center: function (i) { if (!DK.open) return; A.dockCenter(i); frame(); },
      nearest: function () { return A.dockNearest(); },
      onNear: function (fn) { near.push(fn); },
      measure: function () { if (DK.open) { A.dockMeasure(); A.dockPose(); } },
    };
  };
})();
