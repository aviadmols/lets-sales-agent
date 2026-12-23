/* A store's own page (lib/landing.js, /for/<slug>): bylets.com's personal page, with the site's own stylesheet.
   This file only drives it:
   - the sections drawn from the store (the searches checked on it, how we work, who we are): the chat's own modules
     (modules-site.js), on the page;
   - the tabs (the features, the panel's screens) and the Search / Spotlight switch, as the site's are;
   - the phones: Let's demos played on the store's products (phone.html), loaded when they come into view;
   - the panel: its screen drawn for the store (/panel), as a desktop window, one per tab;
   - what the visitor saw and tapped, told to the server (POST /api/landing/seen) for the chat's greeting, and the
     chat's tags that lead back to a part (LetsPitch.goTo). */
(function () {
  "use strict";
  var D = window.LetsLanding || {};
  var M = window.LetsPitchModules || {};
  var cfg = (window.LetsPitch = window.LetsPitch || {});
  var vid = null, waiting = [];
  var RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var PHONE_W = 390, PHONE_H = 844, DESK_W = 1280, SEEN_MS = 1500;

  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var kit = { el: el, reduced: RM, scrollDown: function () {}, word: function () { return ""; } };
  // the visitor is known once the chat said hello (pitch.js calls LetsPitchStatus)
  var status = window.LetsPitchStatus;
  window.LetsPitchStatus = function (out) {
    vid = out.vid;
    waiting.splice(0).forEach(function (f) { f(); });
    if (status) status(out);
  };
  var withVid = function (f) { if (vid) f(); else waiting.push(f); };

  // ---------------------------------------------------------------- the sections drawn from the store
  Array.prototype.forEach.call(document.querySelectorAll("[data-mount]"), function (box) {
    var k = box.getAttribute("data-mount"), d = (D.sections || {})[k];
    var shown = d && (k === "found" ? M.found : M.page) ? (k === "found" ? M.found(kit, d) : M.page(kit, d)) : null;
    if (!shown || !shown.card) { box.remove(); return; }
    if (k === "found") shown.card.classList.add("chapter--wide");
    box.appendChild(shown.card);
  });

  // ---------------------------------------------------------------- what the visitor did
  var told = {};
  function tell(id, kind) {
    if (!id) return;
    if (kind !== "tap" && told[id]) return;
    told[id] = true;
    withVid(function () {
      fetch("/api/landing/seen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ vid: vid, id: id, kind: kind }), keepalive: true }).catch(function () {});
    });
  }
  // a part in view for a moment is seen: a section, the shown phone of the switch, the chosen tab of a group in view
  function current() {
    var ids = [], H = window.innerHeight;
    Array.prototype.forEach.call(document.querySelectorAll("section[data-part], .lp-mount[data-part]"), function (s) {
      var r = s.getBoundingClientRect();
      if (r.top < H * 0.6 && r.bottom > H * 0.4) ids.push(s.getAttribute("data-part"));
    });
    var show = document.querySelector("[data-show]");
    if (show && inView(show)) ids.push("show." + show.getAttribute("data-on"));
    Array.prototype.forEach.call(document.querySelectorAll("[data-tabs]"), function (g) {
      if (!inView(g)) return;
      var t = g.querySelector('[aria-selected="true"]');
      if (t) ids.push(t.getAttribute("data-part"));
    });
    return ids;
  }
  function inView(n) { var r = n.getBoundingClientRect(), H = window.innerHeight; return r.top < H * 0.7 && r.bottom > H * 0.3; }
  var since = {};
  setInterval(function () {
    var now = Date.now(), ids = current(), keep = {};
    ids.forEach(function (id) { keep[id] = since[id] || now; if (now - keep[id] >= SEEN_MS) tell(id, "saw"); });
    since = keep;
  }, 500);

  // ---------------------------------------------------------------- the phones
  // a phone holds a demo page (phone.html) drawn at a phone's size and scaled to the frame
  function fitPhone(box) {
    var f = box.querySelector("iframe");
    if (!f) return;
    var s = box.clientWidth / PHONE_W;
    f.style.transform = "scale(" + s + ")";
    box.style.height = Math.round(PHONE_H * s) + "px";
  }
  function playPhone(box, id) {
    if (id) box.setAttribute("data-phone", id);
    id = box.getAttribute("data-phone");
    if (!id) return;
    withVid(function () {
      var f = box.querySelector("iframe") || box.appendChild(el("iframe", "lp-phone__frame"));
      f.title = id;
      f.setAttribute("tabindex", "-1");
      f.width = PHONE_W;
      f.height = PHONE_H;
      f.src = "/landing/phone.html?vid=" + encodeURIComponent(vid) + "&id=" + encodeURIComponent(id) + "&lang=" + encodeURIComponent(D.lang || "he") + "&t=" + Date.now();
      fitPhone(box);
    });
  }
  // a phone starts once it is near the screen, and only the one shown (the switch's other phone waits)
  var phones = Array.prototype.slice.call(document.querySelectorAll(".lp-phone"));
  var near = window.IntersectionObserver ? new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      if (!e.isIntersecting || e.target.querySelector("iframe") || e.target.closest("[hidden]")) return;
      var v = e.target.closest("[data-show-v]");
      if (v && v.getAttribute("data-show-v") !== document.querySelector("[data-show]").getAttribute("data-on")) return;
      playPhone(e.target);
    });
  }, { rootMargin: "200px 0px" }) : null;
  phones.forEach(function (p) { if (near) near.observe(p); else playPhone(p); });
  window.addEventListener("resize", function () { phones.forEach(fitPhone); deskFit(); });

  // Spotlight's note under the phones: how many of the store's products the demo holds (phone.html tells it)
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.lp !== "spot-count") return;
    var note = document.querySelector("[data-spot-note]");
    if (note && e.data.n) { note.textContent = String(D.spotNote || "").replace("{n}", e.data.n); note.hidden = document.querySelector("[data-show]").getAttribute("data-on") !== "spotlight"; }
  });

  // ---------------------------------------------------------------- Search / Spotlight
  var show = document.querySelector("[data-show]");
  function showTo(to) {
    if (!show) return;
    show.setAttribute("data-on", to);
    Array.prototype.forEach.call(show.querySelectorAll("[data-show-to]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-show-to") === to)); });
    var phone = show.querySelector('[data-show-v="' + to + '"] .lp-phone');
    if (phone) playPhone(phone);
    var note = document.querySelector("[data-spot-note]");
    if (note) note.hidden = to !== "spotlight" || !note.textContent;
  }
  if (show) show.addEventListener("click", function (e) {
    var b = e.target.closest("[data-show-to]");
    if (!b) return;
    tell(b.getAttribute("data-part"), "tap");
    showTo(b.getAttribute("data-show-to"));
  });

  // ---------------------------------------------------------------- the tabs: the features and the panel's screens
  function select(group, tab) {
    Array.prototype.forEach.call(group.querySelectorAll("[data-tab]"), function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    var id = tab.getAttribute("data-tab");
    if (group.getAttribute("data-tabs") === "features") {
      Array.prototype.forEach.call(group.querySelectorAll("[data-for]"), function (p) { p.hidden = p.getAttribute("data-for") !== id; });
      playPhone(group.querySelector(".lp-phone"), id.replace(/^feature\./, ""));
    } else deskShow(tab.getAttribute("data-screen"));
    tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: RM ? "auto" : "smooth" });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-tabs]"), function (group) {
    group.addEventListener("click", function (e) {
      var tab = e.target.closest("[data-tab]");
      if (!tab) return;
      tell(tab.getAttribute("data-part"), "tap");
      select(group, tab);
    });
    // the keys of a tab list: the arrows move along it
    group.addEventListener("keydown", function (e) {
      var tab = e.target.closest("[data-tab]");
      if (!tab || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      var all = Array.prototype.slice.call(group.querySelectorAll("[data-tab]")), i = all.indexOf(tab);
      var fwd = (e.key === "ArrowLeft") === (document.dir === "rtl");
      var to = all[(i + (fwd ? 1 : -1) + all.length) % all.length];
      to.focus();
      select(group, to);
    });
  });

  // ---------------------------------------------------------------- the panel: a desktop window, a screen per tab
  var desk = document.querySelector("[data-panel-box]");
  // on a phone the panel as a phone shows it (its own narrow layout), else a desktop's
  var PHONE_PANEL_W = 430, NARROW = 700;
  var deskW = function () { return desk.clientWidth < NARROW ? PHONE_PANEL_W : DESK_W; };
  function deskFit() {
    if (!desk) return;
    var w = deskW(), s = desk.clientWidth / w;
    Array.prototype.forEach.call(desk.querySelectorAll("iframe"), function (f) {
      f.style.width = w + "px";
      f.style.transform = "scale(" + s + ")";
      f.style.height = Math.ceil(desk.clientHeight / s) + "px";
    });
  }
  function deskShow(screen) {
    if (!desk) return;
    withVid(function () {
      var f = desk.querySelector('iframe[data-screen="' + screen + '"]');
      if (!f) {
        f = desk.appendChild(el("iframe", "lp-win__frame"));
        f.setAttribute("data-screen", screen);
        f.title = screen;
        f.width = DESK_W;
        f.src = "/panel?vid=" + encodeURIComponent(vid) + "&screen=" + encodeURIComponent(screen) + "&lang=" + encodeURIComponent(D.lang || "he") + "&h=" + new Date().getHours();
      }
      Array.prototype.forEach.call(desk.querySelectorAll("iframe"), function (x) { x.classList.toggle("is-on", x === f); });
      deskFit();
    });
  }
  if (desk && window.IntersectionObserver) {
    var deskNear = new IntersectionObserver(function (list) {
      if (!list.some(function (e) { return e.isIntersecting; })) return;
      deskNear.disconnect();
      var t = document.querySelector('[data-tabs="panel"] [aria-selected="true"]');
      if (t) deskShow(t.getAttribute("data-screen"));
    }, { rootMargin: "300px 0px" });
    deskNear.observe(desk);
  }

  // ---------------------------------------------------------------- the chat's way back to a part of the page
  cfg.goTo = function (id) {
    var tab = document.querySelector('[data-tab="' + id + '"]');
    var seg = document.querySelector('[data-show-to][data-part="' + id + '"]');
    var target = tab ? tab.closest("[data-tabs]") : seg ? show : document.querySelector('[data-part="' + id + '"]');
    if (!target) return;
    target.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" });
    // shown again from the start: the tab chosen, the phone played again
    if (tab) select(tab.closest("[data-tabs]"), tab);
    if (seg) showTo(seg.getAttribute("data-show-to"));
  };

  // ---------------------------------------------------------------- "book a call": the chat, with the visitor's own words
  Array.prototype.forEach.call(document.querySelectorAll("[data-talk]"), function (b) {
    b.addEventListener("click", function () {
      tell("talk", "tap");
      if (cfg.say) cfg.say(D.talkSay || "");
    });
  });

  // ---------------------------------------------------------------- the chat reaching out, deep in the page
  // Let's on the store helps by itself at the right moment: so does the chat here. Once the visitor went well down the
  // page (NUDGE_AT of it), a moment later, once a visit: a notification over the launcher (pitch.js cfg.nudge); opened,
  // it says so and offers a part they may have missed (lib/landing.js greeting, nudged).
  var NUDGE_AT = 0.6, NUDGE_WAIT_MS = 1500, nudgeT = 0;
  function deep() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    return h > 0 && window.scrollY / h >= NUDGE_AT;
  }
  function watch() {
    if (nudgeT || !deep()) return;
    nudgeT = setTimeout(function () {
      window.removeEventListener("scroll", watch);
      if (cfg.nudge && D.nudge) cfg.nudge(D.nudge);
    }, NUDGE_WAIT_MS);
  }
  window.addEventListener("scroll", watch, { passive: true });
})();
