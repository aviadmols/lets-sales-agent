/* Let's pitch chat, in the shape and motion of Let's Dock (lets-search/dock on LETS main): the white
   launcher opens on a spring into a bar at the bottom of the screen, the page blurred behind it, the
   answer written word by word in the middle. A demo comes as steps under the gift's own head (its back
   button and thin progress line, gift solo.css): what it is, the demo, how it works, what's next; cards
   on the Dock's arc (arc.js), "Next" as the Dock's tag over the bar. The look is LETS's own CSS
   (dock.css, components.css, gift.css, solo.css) and the site's demo-card rules, loaded as they are;
   this file only drives them. */
(function () {
  "use strict";
  var cfg = (window.LetsPitch = window.LetsPitch || {});
  var API = cfg.api || "";
  var VID_KEY = "lp_vid";
  var MODULES = (window.LetsPitchModules = window.LetsPitchModules || {});

  // the Dock's own timings and sizes (dock/00-frame.js, 03-arc.js on main)
  var BAR = 62, BAR_WIDEST = 680, WORD_MS = 45, HINTS_MOST = 3, PH_EVERY_MS = 3200, ENTER_MS = 500;
  var RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // the Dock's launcher icon (00-frame.js DOCK_ICON with OPEN_SPARK)
  var SPARK = "M15.37 5.14s-1.02.32-1.45.75c-.43.43-.75 1.45-.75 1.45-.22.6-.62.6-.84 0 0 0-.32-1.02-.75-1.45-.43-.43-1.45-.75-1.45-.75-.6-.22-.6-.62 0-.84 0 0 1.02-.32 1.45-.75.43-.43.75-1.45.75-1.45.22-.6.62-.6.84 0 0 0 .32 1.02.75 1.45s1.45.75 1.45.75c.6.22.6.62 0 .84";
  var ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="ls-dock-handle" d="M8.8 2.29a6.51 6.51 0 1 0 6.51 6.51m2.37 8.86-4.13-4.13"/><path class="ls-dock-spark" fill="currentColor" d="' + SPARK + '"/></svg>';
  var THINK = '<svg viewBox="7.5 -0.6 10.6 10.6" aria-hidden="true"><path fill="currentColor" d="' + SPARK + '"/></svg>';
  var ENTER = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 3.5v4a2 2 0 0 1-2 2H3.5m0 0 3-3m-3 3 3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var X = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg>';
  // the chat's own words (pitch/content/chat/front.json), in the visitor's language: they come with /api/hello
  var W = { phrases: [] };
  var word = function (k, n) { return String(W[k] == null ? "" : W[k]).split(":n").join(n); };
  // the one line said before the server's words are here: that the server can't be reached, in the language asked
  var OFFLINE = { he: "הצ'אט לא מצליח להתחבר:", en: "The chat can't connect:" };

  var host = document.createElement("lets-pitch");
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: "open" });
  // hidden until its stylesheets are in: without them its icons draw as large as the screen
  root.innerHTML = "<style>.lsd:not(.is-styled){visibility:hidden}</style>" +
    ["/lets/tokens.css", "/lets/dock.css", "/lets/components.css", "/lets/gift.css", "/lets/gift-solo.css", "/site/demo.css", "/site/page.css", "/pitch.css", "/site-modules.css", "/tags.css"].map(function (h) { return '<link rel="stylesheet" href="' + API + h + '">'; }).join("") +
    '<div class="lsd" dir="rtl" lang="he" data-open="0" data-hints="0" data-note="0" tabindex="-1">' +
    '<div class="lsd-veil" data-k="veil"><div class="lsd-stage" data-k="stage">' +
    '<div class="lsd-ans" data-k="ans" hidden><div class="lsd-ans__in" data-k="scroll">' +
    '<div class="lsd-say" dir="auto" data-k="say"></div><div class="story__cards lp-demo" data-k="demo"></div></div></div>' +
    '<div class="lsd-wait" data-k="wait" hidden>' + THINK + "</div></div></div>" +
    '<div class="lsd-dock" data-k="dock"><div class="lsd-hints" data-k="hints"></div>' +
    '<div class="lsd-bar" data-k="bar"><button class="lsd-orb" data-k="orb" type="button" aria-expanded="false">' + ICON +
    '<span class="lsd-badge" data-k="badge" aria-hidden="true"></span></button>' +
    '<input class="lsd-q" data-k="q" type="search" autocomplete="off" enterkeyhint="send" tabindex="-1" dir="auto">' +
    '<span class="lsd-phw" aria-hidden="true"><span class="lsd-ph" data-k="ph" dir="auto"></span></span>' +
    '<button class="lsd-enter" data-k="enter" type="button" tabindex="-1">' + ENTER + "</button>" +
    '<button class="lsd-x" data-k="x" type="button" tabindex="-1">' + X + "</button></div>" +
    '<span class="lsd-credit" data-k="credit"><span dir="ltr">Powered by <a href="https://bylets.com/" target="_blank" rel="noopener">Let’s</a></span></span></div></div>';
  var E = {};
  root.querySelectorAll("[data-k]").forEach(function (n) { E[n.getAttribute("data-k")] = n; });
  E.box = root.querySelector(".lsd");
  Promise.all(Array.prototype.map.call(root.querySelectorAll("link[rel=stylesheet]"), function (k) {
    return k.sheet ? null : new Promise(function (done) { k.addEventListener("load", done); k.addEventListener("error", done); });
  })).then(function () { E.box.classList.add("is-styled"); });
  // the site's icons (its "doc" mark beside an answer's source), in this tree so <use> finds them
  fetch(API + "/site/icons.svg").then(function (r) { return r.text(); }).then(function (svg) {
    var box = document.createElement("div");
    box.innerHTML = svg;
    if (box.firstChild) root.appendChild(box.firstChild);
  }).catch(function () {});

  var state = { vid: localStorage.getItem(VID_KEY), open: false, busy: false, unread: 0, chips: [], turn: 0, spins: 0 };

  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, RM ? 0 : ms); }); };

  // ---------------------------------------------------------------- the server
  // A server that is restarting (a deploy) answers 502-504 or not at all for a few seconds: the request is tried
  // again then, quietly, before anything is shown. Only the server's own answer (data.error) is an error to show.
  var RETRY_MS = [1500, 3000, 5000, 8000];
  function api(method, path, body, attempt) {
    attempt = attempt || 0;
    var url = API + path + (method === "GET" ? (path.indexOf("?") === -1 ? "?" : "&") + "vid=" + encodeURIComponent(state.vid || "") : "");
    var again = function (e) {
      if (attempt >= RETRY_MS.length) throw e;
      return new Promise(function (r) { setTimeout(r, RETRY_MS[attempt]); }).then(function () { return api(method, path, body, attempt + 1); });
    };
    return fetch(url, {
      method: method,
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(Object.assign({ vid: state.vid }, body)) : undefined,
    }).then(function (r) {
      if (r.status >= 502 && r.status <= 504) return again(new Error(String(r.status)));
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || String(r.status));
        return data;
      });
    }, again);
  }

  // What the visitor did, for the admin panel (serve.js POST /api/event, lib/events.js). Never in the way: no answer
  // is awaited, and a failure is ignored. On leaving the page it goes by sendBeacon, which survives the unload.
  function track(type, data, leaving) {
    if (!state.vid) return;
    var body = JSON.stringify(Object.assign({ vid: state.vid, type: type }, data || {}));
    try {
      if (leaving && navigator.sendBeacon) navigator.sendBeacon(API + "/api/event", body);
      else fetch(API + "/api/event", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () { track(document.hidden ? "hide" : "show", null, document.hidden); });
  window.addEventListener("pagehide", function () { track("leave", null, true); });

  // ---------------------------------------------------------------- the bar's spring (01-bar.js dockTick)
  var SP = { x: 0, v: 0, to: 0, raf: 0, last: 0 };
  function fullW() { return Math.min(BAR_WIDEST, document.documentElement.clientWidth - 24); }
  function paint() {
    var x = SP.x, w = BAR + (fullW() - BAR) * x, o = Math.max(0, Math.min(1, (x - 0.4) / 0.45));
    E.bar.style.width = Math.max(BAR - 6, Math.min(w, document.documentElement.clientWidth - 12)) + "px";
    [E.q, E.x, E.ph.parentNode, E.credit].forEach(function (n) { n.style.opacity = o; });
    E.q.style.transform = o < 1 ? "translateX(" + (1 - o) * -14 + "px)" : "";
    E.q.style.filter = o < 1 ? "blur(" + (1 - o) * 6 + "px)" : "";
  }
  function tick(now) {
    var dt = Math.min(0.032, (now - SP.last) / 1000 || 0.016);
    SP.last = now;
    var resp = SP.to ? 0.38 : 0.3, zeta = SP.to ? 0.72 : 1, w0 = (2 * Math.PI) / resp;
    for (var i = 0; i < 2; i++) { var a = -w0 * w0 * (SP.x - SP.to) - 2 * zeta * w0 * SP.v; SP.v += (a * dt) / 2; SP.x += (SP.v * dt) / 2; }
    paint();
    if (Math.abs(SP.x - SP.to) < 0.0006 && Math.abs(SP.v) < 0.004) { SP.x = SP.to; SP.v = 0; SP.raf = 0; paint(); return; }
    SP.raf = requestAnimationFrame(tick);
  }
  function go(to) {
    SP.to = to;
    if (RM) { SP.x = to; paint(); return; }
    if (!SP.raf) { SP.last = performance.now(); SP.raf = requestAnimationFrame(tick); }
  }
  // the spark in the lens turns a quarter at each change (the design's)
  function spin() {
    state.spins++;
    var s = root.querySelector(".ls-dock-spark");
    if (s) s.style.transform = "rotate(" + state.spins * 90 + "deg)";
  }

  // ---------------------------------------------------------------- open / close
  var overflow = "";
  function open() {
    if (state.open) return;
    state.open = true;
    state.opened = true;
    track("open");
    E.box.setAttribute("data-open", "1");
    E.box.classList.add("is-open");
    E.orb.setAttribute("aria-expanded", "true");
    E.q.tabIndex = 0; E.x.tabIndex = 0;
    overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    if (state.chips[0] && state.chips[0].nudge) state.chips = state.baseChips || [];
    setUnread(0);
    go(1);
    hints(state.chips);
    phStart();
    scrollDown();
    if (cfg.landing) pageGreeting();
  }
  // on a store's own page (cfg.landing, lib/landing.js): opened, the chat says what the visitor went over and tapped on
  // the page and asks how to help; its tags take them back to those parts (cfg.goTo). Nothing new done on the page since
  // the last time: the conversation is left as it is.
  function pageGreeting() {
    // opened to say something (cfg.say: the page's "book a call"): that is the conversation, no greeting over it
    if (state.saying) { state.saying = false; return; }
    if (!state.vid || state.busy || S) return;
    api("GET", "/api/landing/hi" + (state.nudged ? "?nudged=1" : "")).then(function (out) {
      if (!out || !out.fresh || !state.open || state.busy || S) return;
      // (the words only: products come only when the visitor searches for some, pageSample)
      newTurn().then(function () { return speak(out.lines); }).then(function () {
        state.baseChips = out.chips;
        hints(out.chips, out.chips.length);
      });
    }).catch(function () {});
  }
  // what a search on a store's page found (serve.js /api/say, out.sample): the store's products on the Dock's arc across
  // the whole screen, a note over them that the search is partial, not all the store's products were read
  var sampleArc = null;
  function pageSample(s) {
    var r = MODULES.rail(kit, s.rail);
    var head = el("div", "lp-rail__head");
    var note = head.appendChild(el("div", "ls-note"));
    note.innerHTML = '<svg class="ls-icon" aria-hidden="true"><use href="#ls-i-info"/></svg>';
    note.appendChild(el("span", "", s.note));
    r.el.insertBefore(head, r.el.firstChild);
    E.box.setAttribute("data-wide", "1");
    E.demo.appendChild(r.el);
    sampleArc = r;
    requestAnimationFrame(function () { r.start(); });
    scrollDown();
  }
  function close() {
    if (!state.open) return;
    state.open = false;
    track("close");
    E.q.blur();
    E.box.setAttribute("data-open", "0");
    E.box.setAttribute("data-hints", "0");
    E.box.classList.remove("is-open");
    E.orb.setAttribute("aria-expanded", "false");
    E.q.tabIndex = -1; E.x.tabIndex = -1;
    document.documentElement.style.overflow = overflow || "";
    phStop();
    enterHide();
    go(0);
  }
  E.bar.addEventListener("click", function (e) {
    if (!state.open) { open(); return; }
    if (e.target.closest(".lsd-orb")) send();
  });
  E.x.addEventListener("click", function (e) { e.stopPropagation(); close(); });
  E.veil.addEventListener("click", function (e) {
    if (e.target === E.veil || e.target === E.stage || e.target === E.ans) close();
  });
  root.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  // ---------------------------------------------------------------- the field: its grey words take turns, Enter shows on rest
  var phAt = 0, phTimer = 0, enterT = 0;
  function phSet(text) {
    E.ph.classList.add("is-out");
    setTimeout(function () { E.ph.textContent = text; E.ph.classList.remove("is-out"); }, 220);
  }
  function phStart() {
    phStop();
    // once the store is known, the field stops asking for it
    var list = state.hasStore ? W.phrases.slice(1) : W.phrases;
    if (!list.length) return; // the words are not here yet (before /api/hello)
    E.ph.textContent = list[phAt % list.length];
    phTimer = setInterval(function () { if (document.activeElement !== host || root.activeElement !== E.q) phSet(list[++phAt % list.length]); }, PH_EVERY_MS);
  }
  function phStop() { clearInterval(phTimer); phTimer = 0; }
  function enterHide() { clearTimeout(enterT); E.enter.classList.remove("is-on"); }
  E.q.addEventListener("input", function () {
    enterHide();
    if (E.q.value.trim()) enterT = setTimeout(function () { E.enter.classList.add("is-on"); }, ENTER_MS);
  });
  E.q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); send(); } });
  E.enter.addEventListener("click", function (e) { e.stopPropagation(); send(); });

  // ---------------------------------------------------------------- tags over the bar
  // what a tag does: a module ({ id }), words sent as a message ({ say }), an address opened in a new tab ({ url })
  function act(c, kind) {
    track("tap", { label: c.label, kind: kind, id: c.id || c.page || null });
    if (c.url) { window.open(c.url, "_blank", "noopener"); return; }
    // a part of the page the chat floats on (a store's own page): the chat closes and the page shows it
    if (c.page && cfg.goTo) { close(); cfg.goTo(c.page); return; }
    if (c.say) send(c.say);
    else choose(c.id);
  }
  function hints(list, most) {
    state.chips = list || [];
    E.hints.textContent = "";
    // the return greeting that offers to go over a few things shows all of them (the row scrolls sideways)
    state.chips.slice(0, most || (list === state.baseChips && state.baseMost) || HINTS_MOST).forEach(function (c) {
      // the teaser over the closed chat is a short message, so it wraps; the tags stay on one line
      var b = el("button", c.nudge ? "lsd-hint lsd-hint--nudge" : "lsd-hint", c.label);
      b.type = "button";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (c.nudge) { track("tap", { label: c.label, kind: "nudge", id: null }); open(); return; }
        if (c.step) { if (S && S.next) S.next(); return; }
        act(c, c.offer ? "offer" : "chip");
      });
      E.hints.appendChild(b);
    });
    // a frame later, so the tags rise in (dock.css transitions)
    E.box.setAttribute("data-hints", "0");
    if (state.chips.length && (state.open || state.chips[0].nudge)) requestAnimationFrame(function () { requestAnimationFrame(function () { E.box.setAttribute("data-hints", "1"); }); });
  }
  function setUnread(n) {
    state.unread = n;
    E.badge.textContent = n || "";
    E.badge.classList.toggle("is-on", n > 0);
  }

  // ---------------------------------------------------------------- the answer: words, then its demo
  function scrollDown() { stick = true; requestAnimationFrame(function () { E.scroll.scrollTop = E.scroll.scrollHeight; }); }
  // the end stays in view while it grows (pictures load late), unless the visitor scrolled up to read
  var stick = true;
  E.scroll.addEventListener("scroll", function () { stick = E.scroll.scrollHeight - E.scroll.scrollTop - E.scroll.clientHeight < 40; }, { passive: true });
  if (window.ResizeObserver) {
    // (not the steps: they fill the screen from the top)
    var follow = new ResizeObserver(function () { if (stick && !S) E.scroll.scrollTop = E.scroll.scrollHeight; });
    [E.scroll, E.say, E.demo].forEach(function (n) { follow.observe(n); });
  }
  // a new turn: the words and the steps of the last turn clear (the Dock's)
  function newTurn() {
    state.turn++;
    hints([]);
    stepsEnd();
    if (sampleArc) { sampleArc.stop(); sampleArc = null; }
    E.box.removeAttribute("data-wide");
    E.ans.hidden = false;
    E.say.textContent = "";
    E.demo.textContent = "";
    return Promise.resolve();
  }
  // a line written word by word, as the Dock writes an answer (each word 45ms after the one before, a 220ms fade)
  function write(text, cls, into) {
    E.ans.hidden = false;
    var line = el("span", "lp-line" + (cls ? " " + cls : ""));
    (into || E.say).appendChild(line);
    var n = 0;
    // **words** (as Claude marks them) are written bold; a "**" left without its pair is dropped
    var parts = String(text).split("**");
    if (parts.length % 2 === 0) parts = [parts.join("")];
    parts.forEach(function (part, i) {
      var into = i % 2 ? line.appendChild(el("b", "")) : line;
      part.split(/(\s+)/).forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { into.appendChild(document.createTextNode(w)); return; }
        var s = wordEl(w, "lsd-aw");
        s.style.animationDelay = n++ * WORD_MS + "ms";
        into.appendChild(s);
      });
    });
    scrollDown();
    if (!state.open) setUnread(state.unread + 1);
    return wait(n * WORD_MS + 220);
  }
  function speak(lines, into) {
    return (lines || []).reduce(function (p, line) { return p.then(function () { return write(line, null, into); }).then(function () { return wait(180); }); }, Promise.resolve());
  }
  // waiting: the Dock's spark in the middle while nothing is written, a small one after the words
  var thinkLine = null;
  function thinking(on) {
    if (on) spin();
    var empty = !E.say.textContent && !E.demo.firstChild;
    E.wait.hidden = !(on && empty);
    if (on && !empty) {
      thinkLine = el("span", "lp-line lp-think");
      thinkLine.innerHTML = THINK;
      E.say.appendChild(thinkLine);
      scrollDown();
    } else if (!on && thinkLine) { thinkLine.remove(); thinkLine = null; }
  }

  // lens: the bar's circle, where the arc's cards come out of (dock/03-arc.js dockArrive); root: this chat's tree
  var kit = { el: el, wordEl: wordEl, api: api, scrollDown: scrollDown, reduced: RM, word: word, lens: E.orb, root: root };

  // ---------------------------------------------------------------- a module, as steps (Let's Gift's stage: gift.css)
  // What it is (its words), the demo (a dashboard screen: each of its areas a step), how it works (bank "how"), and
  // what comes next (the offer, its yes and the other ways on), each a step of its own. The segmented bar on top says
  // how many and which. A step moves on with "Next", a tap on a segment, a swipe; words move on by themselves after
  // their reading time (not with reduced motion, nor once the visitor moved a step). Typing in the bar leaves the steps.
  // out (server showDemo): { lines, module: { id, bank, name, data }, how, after, next, chips, labels }
  var READ_MS = 1800, READ_WORD_MS = 300, SWIPE = 48;
  var MARK = '<span class="ls-mark" aria-hidden="true"><i></i><i></i></span>';
  var BACK = '<svg class="ls-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'; // points back in Hebrew (right); solo.css turns it for English
  var S = null;
  function stepsEnd() {
    if (!S) return;
    clearTimeout(S.auto);
    if (S.stop) S.stop();
    S = null;
    kit.rated = null;
    E.box.removeAttribute("data-steps");
  }
  // one written word: an address (http...) is a link to it, shown without its "https://", in its own direction so
  // it stays whole in a Hebrew line; punctuation after it stays outside the link
  var URL_WORD = /^(https?:\/\/\S+?)([.,;:!?)\]"'״]*)$/;
  function wordEl(w, cls) {
    var m = URL_WORD.exec(w);
    if (!m) return el("span", cls, w);
    var s = el("span", cls);
    var a = el("a", "lp-link", m[1].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
    a.href = m[1];
    a.target = "_blank";
    a.rel = "noopener";
    a.dir = "ltr";
    s.appendChild(a);
    if (m[2]) s.appendChild(document.createTextNode(m[2]));
    return s;
  }
  // lines as the gift's step line: word by word (gift.css .g-line .ls-w)
  function wordsOf(lines) {
    var box = el("div", "g-q lp-steps__q");
    var n = 0;
    (lines || []).forEach(function (line) {
      var p = el("p", "g-line");
      String(line).split(/(\s+)/).forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { p.appendChild(document.createTextNode(w)); return; }
        var s = wordEl(w, "ls-w");
        s.style.setProperty("--i", n++);
        p.appendChild(s);
      });
      box.appendChild(p);
    });
    return box;
  }
  function steps(out) {
    stepsEnd();
    var m = out.module, L = out.labels || {};
    var me = { auto: 0, manual: false };
    S = me;
    var box = el("div", "ls lp-steps");
    box.dir = E.box.dir;
    box.lang = E.box.lang;
    // the head on top of the screen, as the gift on its own has it (gift solo.css: .gs-back, .gs-title, the thin line
    // .gs-dots along its bottom edge): back, the module's name, and how far along
    var head = el("div", "ls g-solo lp-steps__top");
    var bar = el("div", "ls-dhead");
    var back = el("button", "gs-back");
    back.type = "button";
    back.innerHTML = BACK;
    back.setAttribute("aria-label", L.back || "");
    var title = el("span", "gs-title");
    title.innerHTML = MARK;
    title.appendChild(el("span", "lp-steps__name", m.name || ""));
    var dots = el("span", "g-dots gs-dots lp-steps__dots");
    dots.setAttribute("role", "progressbar");
    dots.setAttribute("aria-valuemin", "1");
    bar.append(back, title, dots);
    head.appendChild(bar);
    var body = el("div", "lp-steps__body");
    box.append(head, body);
    // "Next": the Dock's tag over the bar (dock.css .lsd-hint), as the Dock offers its next search there
    me.next = function () { track("tap", { label: L.next || "", kind: "step", id: m.bank || m.id }); move(at + 1); };

    // the steps: { kind: text | demo | next, pane, part (a demo's area) }
    var pane = function (cls, child) { var p = el("div", "lp-steps__pane" + (cls ? " " + cls : "")); if (child) p.appendChild(child); p.hidden = true; body.appendChild(p); return p; };
    var rate = m.id === "rate";
    var demoPane = pane("lp-steps__demo", rate ? wordsOf(out.lines) : null);
    var list = [];
    if (out.first && out.first.length) list.push({ kind: "text", lines: out.first, pane: pane(null, wordsOf(out.first)) });
    if (!rate && out.lines && out.lines.length) list.push({ kind: "text", lines: out.lines, pane: pane(null, wordsOf(out.lines)) });
    if (out.more && out.more.length) list.push({ kind: "text", lines: out.more, pane: pane(null, wordsOf(out.more)) });
    list.push({ kind: "demo", part: 0, pane: demoPane });
    if (out.how && out.how.length) list.push({ kind: "text", lines: out.how, pane: pane(null, wordsOf(out.how)) });
    list.push({ kind: "next", pane: nextPane(out) });
    var at = 0, shown = null;

    // the last step: the offer in large words; its yes first, then the other ways on, as the Dock's tags over the bar
    var choices = (out.next ? [{ id: out.next.id, say: out.next.say, label: out.next.label, offer: true }] : [])
      .concat((out.chips || []).filter(function (c) { return !out.next || !out.next.id || c.id !== out.next.id; }));
    function nextPane(o) {
      return pane("lp-steps__next", wordsOf(o.after));
    }
    function drawDots() {
      dots.textContent = "";
      list.forEach(function (s, k) { var i = el("i"); if (k <= at) i.className = "is-on"; dots.appendChild(i); });
      dots.setAttribute("aria-valuemax", String(list.length));
      dots.setAttribute("aria-valuenow", String(at + 1));
      dots.setAttribute("aria-label", String(L.of || "").split(":n").join(at + 1).split(":m").join(list.length));
    }
    // the demo, drawn when its step first shows (its entry motion then); a screen's areas each a step (M.panel)
    function openDemo(part) {
      if (!shown) {
        var render = MODULES[m.id];
        try {
          shown = (render && render(kit, m.data)) || {};
        } catch (e) {
          track("error", { message: e.message, where: "demo:" + (m.bank || m.id) });
          demoPane.appendChild(el("p", "lp-line lp-err", word("demo_failed") + " " + e.message));
          shown = {};
        }
        if (shown.card) { shown.card.classList.add("lp-rise"); demoPane.appendChild(shown.card); }
        if (shown.onParts) shown.onParts(function (n) { if (S === me) parts(n); });
        if (shown.onSee) shown.onSee(function (n) {
          if (S !== me) return;
          var k = indexOfPart(n);
          if (k >= 0 && k !== at) { me.manual = true; at = k; drawDots(); back.hidden = false; }
        });
      }
      // a demo on the Dock's arc is drawn once it is on the screen (its cards measure themselves), and stops when it goes
      if (shown.start) requestAnimationFrame(function () { if (S === me && list[at].kind === "demo") { shown.start(); if (shown.go) shown.go(part); } });
      else if (shown.go) shown.go(part);
    }
    me.stop = function () { if (shown && shown.stop) shown.stop(); };
    var indexOfPart = function (n) { for (var k = 0; k < list.length; k++) if (list[k].kind === "demo" && list[k].part === n) return k; return -1; };
    // the screen said how many areas it has: one step each
    function parts(n) {
      var first = indexOfPart(0), was = list[at];
      list = list.filter(function (s) { return s.kind !== "demo"; });
      var areas = [];
      for (var i = 0; i < n; i++) areas.push({ kind: "demo", part: i, pane: demoPane });
      list.splice.apply(list, [first, 0].concat(areas));
      at = was.kind === "demo" ? indexOfPart(was.part) : list.indexOf(was);
      drawDots();
    }
    function show(k) {
      if (S !== me || k < 0 || k >= list.length) return;
      at = k;
      var s = list[at];
      Array.prototype.forEach.call(body.children, function (p) { p.hidden = p !== s.pane; });
      box.classList.toggle("is-demo", s.kind === "demo");
      if (s.kind === "demo") openDemo(s.part);
      else me.stop();
      drawDots();
      back.hidden = at === 0;
      // "Next" over the bar on every step but the last, which has its own choices
      if (s.kind === "next") hints(choices, choices.length);
      else hints([{ label: L.next || "", step: true }]);
      E.scroll.scrollTop = 0;
      plan();
    }
    // words move on after their reading time
    function plan() {
      clearTimeout(me.auto);
      var s = list[at];
      if (RM || me.manual || s.kind !== "text" || s.hold || at >= list.length - 1) return;
      var n = s.lines.join(" ").split(/\s+/).length;
      me.auto = setTimeout(function () { if (S === me && !me.manual) show(at + 1); }, READ_MS + n * READ_WORD_MS);
    }
    var move = function (k) { me.manual = true; clearTimeout(me.auto); show(k); };
    back.addEventListener("click", function (e) { e.stopPropagation(); move(at - 1); });
    // a tap on the bar: the segment under it
    dots.addEventListener("click", function (e) {
      e.stopPropagation();
      var best = -1, gap = Infinity;
      Array.prototype.forEach.call(dots.children, function (i, k) { var r = i.getBoundingClientRect(), g = Math.abs(r.left + r.width / 2 - e.clientX); if (g < gap) { gap = g; best = k; } });
      if (best >= 0 && best !== at) move(best);
    });
    // a swipe sideways (not on a row of cards, which scrolls itself): on to the next step, or back
    var sx = null, sy = 0;
    body.addEventListener("touchstart", function (e) {
      var t = e.target.closest ? e.target.closest(".lsd-arc, input, textarea") : null;
      sx = t || e.touches.length > 1 ? null : e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    body.addEventListener("touchend", function (e) {
      if (sx == null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      move(at + ((box.dir === "rtl" ? dx > 0 : dx < 0) ? 1 : -1));
    }, { passive: true });

    // stars picked (M.rate): its answer, then the last step from there
    kit.rated = function (o) {
      if (S !== me) return;
      list = list.slice(0, at + 1);
      list.push({ kind: "text", lines: o.lines, hold: !!o.ask, pane: pane(null, wordsOf(o.lines)) });
      list.push({ kind: "next", pane: nextPane(o) });
      me.manual = false;
      show(at + 1);
      // asked what they didn't like: the answer is written in the bar
      if (o.ask) E.q.focus({ preventScroll: true });
    };

    state.mod = m.bank || m.id;
    E.ans.hidden = false;
    // the steps take the whole screen over the bar: their head on top, the arc across it (pitch.css [data-steps])
    E.box.setAttribute("data-steps", "1");
    E.demo.appendChild(box);
    show(0);
  }

  // the visitor's own clicks inside a demo (not the demo's animation, which clicks by script), for the admin panel
  var DEMO_ACTS = [
    [".lp-replay", "replay"], [".lp-pf__open", "open_panel"], ['[data-share="link"]', "share_copy"], ['[data-share="whatsapp"]', "share_wa"],
    ["[data-heart]", "heart"], ["[data-add]", "add_cart"], ["[data-ss-go]", "notify"], ["[data-photo-product],[data-photo],[data-file]", "photo"],
    [".ls-inline", "pdp_row"], ["[data-tab]", "tab"], ["a[href]", "link"],
  ];
  function demoClick(e) {
    if (!e.isTrusted) return;
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length && path[i] !== E.demo; i++) {
      var n = path[i];
      if (!n.matches) continue;
      for (var k = 0; k < DEMO_ACTS.length; k++) if (n.matches(DEMO_ACTS[k][0])) return track("demo", { action: DEMO_ACTS[k][1], module: state.mod || null });
    }
  }
  E.demo.addEventListener("click", demoClick, true);

  // ---------------------------------------------------------------- the conversation
  function run(promise) {
    state.busy = true;
    thinking(true);
    return promise
      .catch(function (e) { thinking(false); track("error", { message: e.message, where: "answer" }); return write(e.message, "lp-err").then(function () { return null; }); })
      .finally(function () { state.busy = false; thinking(false); });
  }
  // a module: its steps, the last of them what comes next with its choices (nothing over the bar meanwhile)
  function present(out) {
    if (!out) return Promise.resolve();
    if (out.module) steps(out);
    else return speak(out.lines);
    state.baseChips = out.chips;
    if (!state.open) setUnread(state.unread + 1);
    return Promise.resolve();
  }
  // what was just written stays on screen its reading time (the same as a step's) before a module covers it; the
  // module is fetched meanwhile, once the words are in. said: the words just written, written: when they were all in
  function afterRead(said, written, fetch) {
    var n = said && !RM ? String(said).split(/\s+/).length : 0;
    return Promise.resolve(written).then(function () {
      return Promise.all([fetch(), n ? wait(READ_MS + n * READ_WORD_MS) : null]);
    }).then(function (r) { return r[0]; });
  }
  function loadStore(url, said, written) {
    return afterRead(said, written, function () { return run(api("POST", "/api/store", { url: url })); }).then(function (out) {
      if (out) { state.hasStore = true; if (state.open) phStart(); }
      return present(out);
    });
  }
  function openModule(id, query, said, written) {
    return afterRead(said, written, function () {
      return run(api("GET", "/api/module?id=" + id + (query ? "&query=" + encodeURIComponent(query) : "")));
    }).then(present);
  }
  function choose(id) {
    open();
    newTurn().then(function () { return openModule(id); });
  }
  function send(textIn) {
    var text = (textIn || E.q.value).trim();
    if (!text || state.busy) return;
    E.q.value = "";
    enterHide();
    newTurn().then(function () {
      // on a store's own page: answers, and the store's products when they search for some; no demo (serve.js /api/say)
      return run(api("POST", "/api/say", cfg.landing ? { text: text, landing: cfg.landing } : { text: text }));
    }).then(function (out) {
      if (!out) return;
      // the reply, then the store or the module it opens: fetched while the reply is read, shown once it was
      var written = out.reply ? write(out.reply) : Promise.resolve();
      if (out.storeUrl) return loadStore(out.storeUrl, out.reply, written);
      if (out.show) return openModule(out.show, out.searchQuery, out.reply, written);
      return written.then(function () {
        if (out.sample && state.open) pageSample(out.sample);
        state.baseChips = out.chips;
        hints(out.chips);
      });
    });
  }

  // ---------------------------------------------------------------- played (Spotlight in a phone on a store's page)
  // cfg.played(p): the chat, open, driven by a script (public/landing/phone.js), never by a visitor: its bar, its tags,
  // its words and the Dock's arc, as a shopper would see them. No conversation, nothing sent.
  if (cfg.played) {
    paint();
    state.vid = cfg.vid || null;
    E.box.dir = cfg.dir || "rtl";
    E.box.lang = cfg.lang || "he";
    var arcNow = null;
    open();
    cfg.played({
      E: E, root: root, kit: kit,
      // the tags over the bar (as words only: a tag's tap is played)
      hints: function (labels) { hints(labels.map(function (t) { return { label: t }; }), labels.length); },
      // a new turn: the words and the products before it go
      clear: function () { if (arcNow) { arcNow.stop(); arcNow = null; } return newTurn(); },
      write: function (lines) { return speak(lines); },
      // products on the Dock's arc, coming out of the bar's lens
      arc: function (rail) {
        if (arcNow) arcNow.stop();
        E.ans.hidden = false;
        var r = MODULES.rail(kit, rail);
        E.demo.appendChild(r.el);
        arcNow = r;
        requestAnimationFrame(function () { r.start(); });
        return r.ready;
      },
      thinking: thinking,
    });
    return;
  }

  // ---------------------------------------------------------------- start
  paint();
  var params = new URLSearchParams(location.search);
  var hello = "/api/hello?" + ["name", "store", "lang"].filter(function (k) { return params.get(k); }).map(function (k) { return k + "=" + encodeURIComponent(params.get(k)); }).join("&") +
    (cfg.landing ? "&landing=" + encodeURIComponent(cfg.landing) : "") +
    // the visitor's own hour and weekday, so the greeting is by their clock
    "&h=" + new Date().getHours() + "&d=" + new Date().getDay();
  // the chat is open as the page opens (cfg.openOnEntry: false keeps it closed, its first words over the launcher)
  var ON_ENTRY = cfg.openOnEntry !== false;
  if (ON_ENTRY) { open(); thinking(true); }
  api("GET", hello)
    .then(function (out) {
      state.vid = out.vid;
      inLanguage(out);
      state.hasStore = !!out.store;
      localStorage.setItem(VID_KEY, out.vid);
      if (window.LetsPitchStatus) window.LetsPitchStatus(out);
      E.ans.hidden = false;
      state.chips = state.baseChips = out.chips;
      state.baseMost = out.chipsMost || null;
      if (ON_ENTRY) {
        thinking(false);
        track("open");
        phStart();
        // came with a store not read yet: read it now, while the greeting is written and read (its products come as
        // the first demo, once the greeting had its reading time)
        var greeted = speak(out.lines);
        if (out.pendingStore) return loadStore(out.pendingStore, (out.lines || []).join(" "), greeted);
        return greeted.then(function () { hints(out.chips); });
      }
      out.lines.forEach(function (line) { E.say.appendChild(el("span", "lp-line", line)); });
      // the chat starts the conversation: a moment after the page settles, its first words rise over the launcher
      // (cfg.nudgeAfter: false, not by time: the page calls cfg.nudge when it is time)
      if (cfg.nudgeAfter !== false) setTimeout(function () {
        if (state.open) return;
        setUnread(out.lines.length);
        hints([{ label: out.lines.join(" "), nudge: true }]);
        setTimeout(function () { if (!state.open) { hints([]); state.chips = state.baseChips; } }, cfg.nudgeFor || 9000);
      }, cfg.nudgeAfter == null ? 2500 : cfg.nudgeAfter);
      // came with a store not read yet: read it now, so the demos are ready
      if (out.pendingStore) loadStore(out.pendingStore);
    })
    .catch(function (e) { track("error", { message: e.message, where: "hello" }); write((OFFLINE[params.get("lang")] || OFFLINE.he) + " " + e.message, "lp-err"); });

  // the chat in the visitor's language: its direction, its labels, its placeholders (content/chat/front.json)
  function inLanguage(out) {
    W = out.words || W;
    E.box.dir = out.dir || "rtl";
    E.box.lang = out.lang || "he";
    E.orb.setAttribute("aria-label", word("aria_open"));
    E.q.setAttribute("aria-label", word("aria_message"));
    E.enter.setAttribute("aria-label", word("aria_send"));
    E.x.setAttribute("aria-label", word("aria_close"));
    if (state.open) phStart();
  }

  cfg.open = open;
  cfg.close = close;
  // the chat reaching out by itself, at a moment the page chose (a store's page: deep in its scroll): a notification over
  // the launcher, and opened, the greeting says it came by itself (pageGreeting, nudged)
  cfg.nudge = function (text) {
    // (not once the visitor opened the chat themselves: they know it is here)
    if (state.open || state.nudged || state.opened) return;
    state.nudged = true;
    track("nudge");
    setUnread(1);
    hints([{ label: text, nudge: true }]);
    setTimeout(function () { if (!state.open && state.chips[0] && state.chips[0].nudge) { hints([]); state.chips = state.baseChips; } }, cfg.nudgeFor || 12000);
  };
  // words sent as the visitor's own (a store's page: its "book a call" button)
  cfg.say = function (text) { state.saying = !state.open; open(); send(text); };
  cfg.reset = function () {
    return api("POST", "/api/forget", {}).then(function () { localStorage.removeItem(VID_KEY); });
  };
})();
