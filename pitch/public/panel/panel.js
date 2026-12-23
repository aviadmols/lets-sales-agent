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
        if (window.lpScreenShown) window.lpScreenShown();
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

  // ---------------------------------------------------------------- the screen in the chat (?view=chat)
  // The chat shows each screen as the store sees it on a desktop, without the panel's side menu (pitch modules.js
  // M.panel): this page says how many areas the screen has, and brings area N to the top when the chat asks for it (each
  // area a step of the chat), and says which area a scroll of the visitor's brought up. An area: a section or an
  // article of the screen, or a block with no big part in it; any other block is its parts. The screen's own head and
  // the thin rows (tabs, a back button, a search line) are not areas.
  if (window.parent === window || new URLSearchParams(location.search).get("view") !== "chat") return;
  document.documentElement.classList.add("lp-chatview");
  var AREAS_MOST = 8, THIN = 56, GAP = 16;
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
  var all = [], seen = -1;
  var tell = function (m) { window.parent.postMessage(Object.assign({ lp: "panel-areas" }, m), "*"); };
  function count() {
    all = areasIn(document.querySelector(".fi-page") || document.body, []);
    seen = -1;
    tell({ count: Math.max(1, all.length) });
  }
  var topOf = function (el) { return Math.max(0, el.getBoundingClientRect().top + window.scrollY - GAP); };
  window.addEventListener("message", function (e) {
    var m = e.data;
    if (e.source !== window.parent || !m || m.lp !== "panel-go") return;
    var target = all[m.area];
    if (!target) return;
    seen = m.area;
    // (the first from the screen's top: its bar, with the sample-data mark, in view)
    window.scrollTo({ top: m.area === 0 ? 0 : topOf(target), behavior: m.now ? "auto" : "smooth" });
  });
  // the area at the top after a scroll of the visitor's own
  var quiet = 0;
  window.addEventListener("scroll", function () {
    clearTimeout(quiet);
    quiet = setTimeout(function () {
      var at = 0;
      all.forEach(function (el, i) { if (el.getBoundingClientRect().top <= window.innerHeight / 3) at = i; });
      if (at !== seen) { seen = at; tell({ see: at }); }
    }, 160);
  }, { passive: true });
  // another screen opened from inside this one (a link to a screen): its own areas
  window.lpScreenShown = count;
  var go = function () { (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { requestAnimationFrame(count); }); };
  if (document.readyState === "complete") go(); else window.addEventListener("load", go);
})();
