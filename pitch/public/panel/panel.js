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
})();
