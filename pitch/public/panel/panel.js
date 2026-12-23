/* The panel demo, alive: moving between screens without a reload (the next screen is fetched and comes into focus),
   and the presses a store owner would try, answered as the panel answers them, inside the demo only: approving a
   fix folds it away, a segmented control or a switch changes, a tab shows its part. Nothing is saved anywhere. */
(function () {
  "use strict";
  var busy = false;

  function screenUrl(id) {
    var u = new URL(location.href);
    u.searchParams.set("screen", id);
    return u.toString();
  }

  function go(id, push) {
    if (busy) return;
    busy = true;
    var page = document.querySelector(".fi-page");
    if (page) page.classList.add("is-leaving");
    fetch(screenUrl(id), { credentials: "same-origin" })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var next = doc.querySelector(".fi-page");
        var nav = doc.querySelector(".fi-sidebar-nav-groups");
        if (!next) throw new Error("no page");
        page.replaceWith(next);
        if (nav) document.querySelector(".fi-sidebar-nav-groups").replaceWith(nav);
        document.body.setAttribute("data-screen", id);
        document.querySelector(".fi-main-ctn").scrollTop = 0;
        window.scrollTo(0, 0);
        if (push) history.replaceState(null, "", screenUrl(id));
        if (window.parent !== window) window.parent.postMessage({ lp: "panel-screen", screen: id }, "*");
      })
      .catch(function () { location.href = screenUrl(id); })
      .finally(function () { busy = false; });
  }

  document.addEventListener("click", function (e) {
    // a link to a screen (the body carries the open screen's id too: that is no link)
    var to = e.target.closest("[data-screen]");
    if (to === document.body) to = null;
    if (to && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      go(to.getAttribute("data-screen"), true);
      return;
    }
    // a fix approved or put off: it folds away, as on the panel
    var done = e.target.closest("[data-approve], [data-later]");
    if (done) {
      var row = done.closest(".lp-d-task, [data-fix], li, article");
      if (row) {
        row.style.maxHeight = row.offsetHeight + "px";
        requestAnimationFrame(function () { row.classList.add("lp-gone"); });
        setTimeout(function () { row.remove(); }, 420);
      }
      return;
    }
    // one segmented control: the pressed one is on
    var seg = e.target.closest(".lp-tabs > button, .lp-tabs > a:not([data-screen])");
    if (seg) {
      e.preventDefault();
      Array.prototype.forEach.call(seg.parentNode.children, function (b) {
        b.classList.toggle("is-on", b === seg);
        if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", b === seg ? "true" : "false");
      });
      // a tab that shows its own part ([data-tab] → [data-tab-pane])
      var tab = seg.getAttribute("data-tab");
      if (tab) {
        var scope = seg.closest("[data-tabs]") || document;
        Array.prototype.forEach.call(scope.querySelectorAll("[data-tab-pane]"), function (p) { p.hidden = p.getAttribute("data-tab-pane") !== tab; });
      }
      return;
    }
    // a switch drawn as a button
    var sw = e.target.closest('[role="switch"]');
    if (sw) {
      var on = sw.getAttribute("aria-checked") !== "true";
      sw.setAttribute("aria-checked", on ? "true" : "false");
      sw.classList.toggle("is-on", on);
      return;
    }
    // a link that would leave the demo for the store's admin: stays put
    var away = e.target.closest('a[href="#"]');
    if (away) e.preventDefault();
  });

  // forms in the demo never send
  document.addEventListener("submit", function (e) {
    e.preventDefault();
    var b = e.target.querySelector("[type=submit]");
    if (b) { b.textContent = "✓"; b.disabled = true; }
  });

  if (window.parent !== window) window.parent.postMessage({ lp: "panel-screen", screen: document.body.getAttribute("data-screen") }, "*");

  // ---------------------------------------------------------------- one area of the screen (?area=N), for a card
  // The chat shows a screen as its areas side by side, each a card (pitch modules.js M.panel): this page, opened with
  // ?area=N, keeps only its Nth area, at a card's width, and tells the chat where it is and how many there are. An area:
  // a section or an article of the screen, or a block with no big part in it; any other block is its parts. The
  // screen's own head (its title, said in the chat) and the thin rows (tabs, a back button, a search line) are not areas.
  var asked = new URLSearchParams(location.search).get("area");
  var area = asked === null || asked === "" ? NaN : Number(asked);
  if (!Number.isInteger(area) || area < 0) return;
  // (an area laid out this wide: its big numbers and rows fit whole; the card scales it down)
  var AREAS_MOST = 8, THIN = 56, AREA_W = 560;
  var visible = function (el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  var big = function (el) { return visible(el) && el.getBoundingClientRect().height >= THIN; };
  var HEAD = /^(HEADER)$/;
  function areasIn(el, out) {
    Array.prototype.forEach.call(el.children, function (c) {
      if (out.length >= AREAS_MOST || !big(c) || HEAD.test(c.tagName) || c.matches(".lp-d-top, .lp-head, script, style, link")) return;
      var parts = Array.prototype.filter.call(c.children, big);
      // a wrapper of one block is that block
      if (/^(SECTION|ARTICLE)$/.test(c.tagName) || !parts.length) out.push(c);
      else areasIn(c, out);
    });
    return out;
  }
  function only(target) {
    // every block beside the way down to it is put away; the blocks on the way lose their own layout
    for (var el = target; el && el !== document.body; el = el.parentElement) {
      Array.prototype.forEach.call(el.parentElement.children, function (sib) { if (sib !== el && !/^(SCRIPT|STYLE|LINK)$/.test(sib.tagName)) sib.style.display = "none"; });
      if (el !== target) el.style.cssText += ";display:block;margin:0;padding:0;width:auto;max-width:none;min-height:0;height:auto;overflow:visible;position:static;transform:none;border:0;box-shadow:none;gap:0";
    }
    target.style.cssText += ";margin:0;width:" + Math.min(AREA_W, Math.ceil(target.getBoundingClientRect().width)) + "px;max-width:none;flex:none;max-height:none;position:relative";
    document.documentElement.style.background = document.body.style.background = "transparent";
  }
  function tell(target, count) {
    var r = target.getBoundingClientRect();
    window.parent.postMessage({ lp: "panel-area", area: area, count: count, x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }, "*");
  }
  function start() {
    var page = document.querySelector(".fi-page") || document.body;
    var all = areasIn(page, []);
    var target = all[area];
    if (!target) { window.parent.postMessage({ lp: "panel-area", area: area, count: all.length, none: true }, "*"); return; }
    only(target);
    requestAnimationFrame(function () {
      tell(target, all.length);
      if (window.ResizeObserver) new ResizeObserver(function () { tell(target, all.length); }).observe(target);
    });
  }
  // laid out with its fonts, so the areas are where they will stay
  var go = function () { (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { requestAnimationFrame(start); }); };
  if (document.readyState === "complete") go(); else window.addEventListener("load", go);
})();
