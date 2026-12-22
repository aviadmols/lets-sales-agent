/* Let's pitch chat, in the shape and motion of Let's Dock (lets-search/dock on LETS main): the white
   launcher opens on a spring into a bar at the bottom of the screen, the page blurred behind it, the
   answer written word by word in the middle; a demo comes under the words as bylets.com's demo card,
   and cards come out of the bar's lens onto the arc. The look is LETS's own CSS (dock.css,
   components.css) and the site's demo-card rules, loaded as they are; this file only drives them. */
(function () {
  "use strict";
  var cfg = (window.LetsPitch = window.LetsPitch || {});
  var API = cfg.api || "";
  var VID_KEY = "lp_vid";
  var MODULES = (window.LetsPitchModules = window.LetsPitchModules || {});

  // the Dock's own timings and sizes (dock/00-frame.js, 03-arc.js on main)
  var BAR = 62, BAR_WIDEST = 680, WORD_MS = 45, HINTS_MOST = 3, PH_EVERY_MS = 3200, ENTER_MS = 500;
  var SHOW_AFTER_MS = 150, TEXT_OUT_MS = 220, DRIFT = 0.028, ARRIVE_MS = 820, ARRIVE_STEP_MS = 70, PIC_AHEAD = 2;
  var AUTO_SHOW_MS = 1600; // the chat leads: the cards come by themselves this long after their button
  var RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // the Dock's launcher icon (00-frame.js DOCK_ICON with OPEN_SPARK)
  var SPARK = "M15.37 5.14s-1.02.32-1.45.75c-.43.43-.75 1.45-.75 1.45-.22.6-.62.6-.84 0 0 0-.32-1.02-.75-1.45-.43-.43-1.45-.75-1.45-.75-.6-.22-.6-.62 0-.84 0 0 1.02-.32 1.45-.75.43-.43.75-1.45.75-1.45.22-.6.62-.6.84 0 0 0 .32 1.02.75 1.45s1.45.75 1.45.75c.6.22.6.62 0 .84";
  var ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="ls-dock-handle" d="M8.8 2.29a6.51 6.51 0 1 0 6.51 6.51m2.37 8.86-4.13-4.13"/><path class="ls-dock-spark" fill="currentColor" d="' + SPARK + '"/></svg>';
  var THINK = '<svg viewBox="7.5 -0.6 10.6 10.6" aria-hidden="true"><path fill="currentColor" d="' + SPARK + '"/></svg>';
  var ENTER = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 3.5v4a2 2 0 0 1-2 2H3.5m0 0 3-3m-3 3 3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var X = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg>';
  var PHRASES = ["תדביקו כתובת של חנות", "מה Let's היה עושה בחנות שלי?", "איך זה מתמודד עם שגיאות כתיב?", "כמה זה עולה?"];

  var host = document.createElement("lets-pitch");
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    ["/lets/tokens.css", "/lets/dock.css", "/lets/components.css", "/site/demo.css", "/pitch.css"].map(function (h) { return '<link rel="stylesheet" href="' + API + h + '">'; }).join("") +
    '<div class="lsd" dir="rtl" lang="he" data-open="0" data-hints="0" data-note="0" tabindex="-1">' +
    '<div class="lsd-veil" data-k="veil"><div class="lsd-stage" data-k="stage">' +
    '<div class="lsd-ans" data-k="ans" hidden><div class="lsd-ans__in" data-k="scroll">' +
    '<div class="lsd-say" dir="auto" data-k="say"></div><div class="story__cards lp-demo" data-k="demo"></div><div class="lsd-more" data-k="more"></div></div></div>' +
    '<div class="lsd-wait" data-k="wait" hidden>' + THINK + "</div>" +
    '<div class="lsd-arc" data-k="arc" role="list" aria-label="כרטיסים" hidden></div></div></div>' +
    '<div class="lsd-dock" data-k="dock"><div class="lsd-note" data-k="note"></div><div class="lsd-hints" data-k="hints"></div>' +
    '<div class="lsd-bar" data-k="bar"><button class="lsd-orb" data-k="orb" type="button" aria-label="פתיחה" aria-expanded="false">' + ICON +
    '<span class="lsd-badge" data-k="badge" aria-hidden="true"></span></button>' +
    '<input class="lsd-q" data-k="q" type="search" autocomplete="off" enterkeyhint="send" tabindex="-1" dir="auto" aria-label="הודעה">' +
    '<span class="lsd-phw" aria-hidden="true"><span class="lsd-ph" data-k="ph" dir="auto"></span></span>' +
    '<button class="lsd-enter" data-k="enter" type="button" tabindex="-1" aria-label="שליחה">' + ENTER + "</button>" +
    '<button class="lsd-x" data-k="x" type="button" tabindex="-1" aria-label="סגירה">' + X + "</button></div>" +
    '<span class="lsd-credit" data-k="credit"><span dir="ltr">Powered by <a href="https://bylets.com/" target="_blank" rel="noopener">Let’s</a></span></span></div></div>';
  var E = {};
  root.querySelectorAll("[data-k]").forEach(function (n) { E[n.getAttribute("data-k")] = n; });
  E.box = root.querySelector(".lsd");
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
  function api(method, path, body) {
    var url = API + path + (method === "GET" ? (path.indexOf("?") === -1 ? "?" : "&") + "vid=" + encodeURIComponent(state.vid || "") : "");
    return fetch(url, {
      method: method,
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(Object.assign({ vid: state.vid }, body)) : undefined,
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || "שגיאה");
        return data;
      });
    });
  }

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
    if (state.note) E.box.setAttribute("data-note", "1");
    phStart();
    if (ARC.order.length) { arcMeasure(); arcPose(); arcRun(); }
    scrollDown();
  }
  function close() {
    if (!state.open) return;
    state.open = false;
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
    if (ARC.moved) return;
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
    var list = state.hasStore ? PHRASES.slice(1) : PHRASES;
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

  // ---------------------------------------------------------------- tags over the bar, and the line that offers the next step
  function hints(list) {
    state.chips = list || [];
    E.hints.textContent = "";
    state.chips.slice(0, HINTS_MOST).forEach(function (c) {
      var b = el("button", "lsd-hint", c.label);
      b.type = "button";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (c.nudge) { open(); return; }
        if (c.say) send(c.say);
        else choose(c.id);
      });
      E.hints.appendChild(b);
    });
    // a frame later, so the tags rise in (dock.css transitions)
    E.box.setAttribute("data-hints", "0");
    if (state.chips.length && (state.open || state.chips[0].nudge)) requestAnimationFrame(function () { requestAnimationFrame(function () { E.box.setAttribute("data-hints", "1"); }); });
  }
  // the Dock's note in the tags' place: what the chat offers next, and the yes to it
  function note(text, next) {
    state.note = text ? { text: text, next: next } : null;
    E.note.textContent = "";
    if (!text) { E.box.setAttribute("data-note", "0"); return; }
    var t = el("span", "lsd-note__t", text);
    E.note.appendChild(t);
    if (next) {
      var b = el("button", "lsd-note__go", next.label);
      b.type = "button";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (next.id) choose(next.id);
        else send(next.say);
      });
      E.note.appendChild(b);
    }
    E.box.setAttribute("data-note", state.open ? "1" : "0");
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
    var follow = new ResizeObserver(function () { if (stick) E.scroll.scrollTop = E.scroll.scrollHeight; });
    [E.scroll, E.say, E.demo].forEach(function (n) { follow.observe(n); });
  }
  // a new turn: the cards go back into the lens, the words of the last turn clear (the Dock's)
  function newTurn() {
    state.turn++;
    note(null);
    hints([]);
    var gone = ARC.order.length ? arcLeave() : Promise.resolve();
    return gone.then(function () {
      E.ans.hidden = false;
      E.ans.classList.remove("is-out");
      E.say.textContent = "";
      E.demo.textContent = "";
      E.more.textContent = "";
    });
  }
  // a line written word by word, as the Dock writes an answer (each word 45ms after the one before, a 220ms fade)
  function write(text, cls) {
    E.ans.hidden = false;
    var line = el("span", "lp-line" + (cls ? " " + cls : ""));
    E.say.appendChild(line);
    var n = 0;
    String(text).split(/(\s+)/).forEach(function (w) {
      if (!w) return;
      if (/^\s+$/.test(w)) { line.appendChild(document.createTextNode(w)); return; }
      var s = el("span", "lsd-aw", w);
      s.style.animationDelay = n++ * WORD_MS + "ms";
      line.appendChild(s);
    });
    scrollDown();
    if (!state.open) setUnread(state.unread + 1);
    return wait(n * WORD_MS + 220);
  }
  function speak(lines) {
    return (lines || []).reduce(function (p, line) { return p.then(function () { return write(line); }).then(function () { return wait(180); }); }, Promise.resolve());
  }
  // waiting: the Dock's spark in the middle while nothing is written, a small one after the words
  var thinkLine = null;
  function thinking(on) {
    if (on) spin();
    var empty = !E.say.textContent && !E.demo.firstChild;
    E.wait.hidden = !(on && empty && !ARC.order.length);
    if (on && !empty) {
      thinkLine = el("span", "lp-line lp-think");
      thinkLine.innerHTML = THINK;
      E.say.appendChild(thinkLine);
      scrollDown();
    } else if (!on && thinkLine) { thinkLine.remove(); thinkLine = null; }
  }

  var kit = { el: el, api: api, scrollDown: scrollDown, reduced: RM };

  // a demo: its card under the words; its cards on the arc behind the button that shows them
  function showModule(m) {
    var render = MODULES[m.id];
    if (!render) return Promise.resolve();
    var shown;
    try {
      shown = render(kit, m.data) || {};
    } catch (e) {
      return write("לא הצלחתי להציג את ההדגמה: " + e.message, "lp-err");
    }
    var done = Promise.resolve();
    if (shown.card) {
      shown.card.classList.add("lp-rise");
      E.demo.appendChild(shown.card);
      scrollDown();
      done = shown.ready || wait(600);
    }
    if (!shown.arc || !shown.arc.length) return done;
    return done.then(function () { return wait(SHOW_AFTER_MS); }).then(function () { return showButton(shown.arc, shown.label); });
  }
  // The Dock's white button with the first three pictures and how many (04-answer dockMoreButton); pressed,
  // the words fade and the cards rise on the arc. The chat leads: it presses itself after a moment.
  function showButton(cards, label) {
    var turn = state.turn;
    var b = el("button", "lsd-showp");
    b.type = "button";
    var th = el("span", "lsd-showp__th");
    cards.filter(function (c) { return c.image; }).slice(0, 3).forEach(function (c) {
      var img = el("img");
      img.alt = "";
      img.src = c.image + (c.image.indexOf("?") === -1 ? "?" : "&") + "width=96";
      th.appendChild(img);
    });
    b.append(th, el("span", null, label));
    E.more.textContent = "";
    E.more.appendChild(b);
    scrollDown();
    return new Promise(function (resolve) {
      var pressed = false;
      var press = function () {
        if (pressed || turn !== state.turn) return resolve();
        pressed = true;
        E.ans.classList.add("is-out");
        setTimeout(function () {
          if (turn !== state.turn) return resolve();
          E.ans.hidden = true;
          arcShow(cards);
          resolve();
        }, RM ? 0 : TEXT_OUT_MS);
      };
      b.addEventListener("click", function (e) { e.stopPropagation(); press(); });
      setTimeout(press, AUTO_SHOW_MS);
    });
  }

  // ---------------------------------------------------------------- the arc (03-arc.js): cards on a gentle curve
  var ARC = { order: [], pos: 0, vel: 0, raf: 0, last: 0, drag: null, moved: false, loop: false, still: false, hover: false, w: 300, step: 330, R: 3000, vw: 1200 };
  function side() { return -1; } // Hebrew: the arc runs to the left
  function arcShow(cards) {
    E.arc.textContent = "";
    ARC.order = cards.map(function (c) { var n = MODULES.arcCard(kit, c); E.arc.appendChild(n); return n; });
    E.arc.hidden = false;
    E.wait.hidden = true;
    arcMeasure();
    ARC.pos = ARC.still ? ((ARC.order.length - 1) * ARC.step) / 2 : 0;
    ARC.vel = 0;
    arcPose();
    arcRun();
    arcArrive();
  }
  function arcRun() { if (!ARC.raf) { ARC.last = performance.now(); ARC.raf = requestAnimationFrame(arcFrame); } }
  function arcMeasure() {
    var any = ARC.order[0];
    if (!any) return;
    ARC.w = any.offsetWidth || ARC.w;
    ARC.vw = E.arc.clientWidth || ARC.vw;
    ARC.step = ARC.w + Math.max(36, ARC.w * (ARC.vw < 700 ? 0.24 : 0.17));
    ARC.R = Math.max(1700, ARC.vw * 2.6);
    ARC.loop = ARC.order.length * ARC.step > ARC.vw + ARC.w + 2 * ARC.step;
    ARC.still = !ARC.loop && (ARC.order.length - 1) * ARC.step + (ARC.vw < 700 ? ARC.w : 0) <= ARC.vw;
    if (ARC.still) { ARC.pos = ((ARC.order.length - 1) * ARC.step) / 2; ARC.vel = 0; }
    ARC.order.forEach(function (c) { c.style.transformOrigin = "50% " + (ARC.w * 0.62 + ARC.R) + "px"; c._far = null; });
  }
  function slot(i) {
    var x = i * ARC.step - ARC.pos;
    if (!ARC.loop) return x;
    var L = ARC.order.length * ARC.step;
    return ((((x % L) + L + L / 2) % L) - L / 2);
  }
  function near() { return ARC.vw / 2 + ARC.w; }
  function picIn(card) {
    if (card._pic) return;
    card._pic = true;
    var img = card.querySelector("img[data-src]");
    if (img) { img.src = img.getAttribute("data-src"); img.removeAttribute("data-src"); }
  }
  function arcPose() {
    var n = near(), pics = n + PIC_AHEAD * ARC.step;
    for (var i = 0; i < ARC.order.length; i++) {
      var c = ARC.order[i], x = slot(i) * side(), far = Math.abs(x) > n;
      if (Math.abs(x) < pics) picIn(c);
      if (far && c._far) continue;
      c._far = far;
      c.toggleAttribute("data-far", far);
      c.style.transform = "rotate(" + (x / ARC.R).toFixed(5) + "rad)";
    }
  }
  function arcBound() {
    if (ARC.loop) return;
    var most = (ARC.order.length - 1) * ARC.step;
    if (ARC.pos < 0) { ARC.pos = 0; ARC.vel = 0; }
    if (ARC.pos > most) { ARC.pos = most; ARC.vel = 0; }
  }
  function arcFrame(now) {
    ARC.raf = 0;
    if (!state.open || !ARC.order.length) return;
    var dt = Math.min(40, now - ARC.last || 16);
    ARC.last = now;
    if (!ARC.drag && !ARC.still) {
      // a loop's slow turn, resting under the mouse; a swipe slows into it as a wheel does
      var base = ARC.loop && !ARC.hover && !RM ? DRIFT : 0;
      ARC.vel = base + (ARC.vel - base) * Math.pow(0.965, dt / 16);
      if (Math.abs(ARC.vel - base) < 0.0005) ARC.vel = base;
      ARC.pos += ARC.vel * dt;
    }
    arcBound();
    arcPose();
    ARC.raf = requestAnimationFrame(arcFrame);
  }
  function onScreen() {
    var seen = [];
    for (var i = 0; i < ARC.order.length; i++) { var x = slot(i); if (Math.abs(x) < near()) seen.push({ el: ARC.order[i], x: x * side() }); }
    return seen.sort(function (a, b) { return Math.abs(a.x) - Math.abs(b.x); });
  }
  // one card's way out of the lens to its place (played the other way, back into it)
  function flight(v, lens, timing) {
    var inner = v.el.firstElementChild;
    if (!inner.animate) return;
    inner.getAnimations().forEach(function (a) { a.cancel(); });
    var b = v.el.getBoundingClientRect(), dx = lens.left + lens.width / 2 - (b.left + b.width / 2), dy = lens.top + lens.height / 2 - (b.top + b.height / 2);
    inner.animate([
      { transform: "translate(" + dx + "px," + dy + "px) scale(.14) rotate(" + (v.x > 0 ? 16 : -16) + "deg)", opacity: 0 },
      { opacity: 1, offset: 0.6 },
      { transform: "none", opacity: 1 },
    ], Object.assign({ duration: ARRIVE_MS, easing: "cubic-bezier(.16,1,.3,1)" }, timing));
  }
  // the cards come out of the bar's lens, nearest the middle first
  function arcArrive() {
    if (RM) return;
    var lens = E.orb.getBoundingClientRect();
    onScreen().forEach(function (v, n) { flight(v, lens, { delay: n * ARRIVE_STEP_MS, fill: "backwards" }); });
  }
  // ...and go down the way they came: into the lens, the last to come the first to go
  function arcLeave() {
    var seen = onScreen(), lens = E.orb.getBoundingClientRect();
    var done = function () { E.arc.textContent = ""; E.arc.hidden = true; ARC.order = []; };
    if (RM || !state.open) { done(); return Promise.resolve(); }
    seen.forEach(function (v, n) { flight(v, lens, { delay: (seen.length - 1 - n) * ARRIVE_STEP_MS, direction: "reverse", fill: "forwards" }); });
    return wait(ARRIVE_MS * 0.7 + Math.max(0, seen.length - 1) * ARRIVE_STEP_MS).then(done);
  }
  // a drag or a swipe turns it; a tap opens the card's link only where the pointer did not move
  E.arc.addEventListener("pointerdown", function (e) {
    if (e.button || ARC.still) return;
    ARC.drag = { lx: e.clientX, lt: e.timeStamp, v: 0, id: e.pointerId };
    ARC.moved = false;
    ARC.vel = 0;
  });
  window.addEventListener("pointermove", function (e) {
    var dr = ARC.drag;
    if (!dr || e.pointerId !== dr.id) return;
    var dx = e.clientX - dr.lx;
    if (!ARC.moved && Math.abs(dx) < 6) return;
    if (!ARC.moved) { ARC.moved = true; E.arc.classList.add("is-drag"); try { E.arc.setPointerCapture(dr.id); } catch (err) { /* none */ } }
    ARC.pos -= dx * side();
    dr.v = 0.7 * dr.v + 0.3 * ((-dx * side()) / Math.max(1, e.timeStamp - dr.lt));
    dr.lx = e.clientX;
    dr.lt = e.timeStamp;
  });
  var dragEnd = function (e) {
    var dr = ARC.drag;
    if (!dr) return;
    if (ARC.moved && e.timeStamp - dr.lt < 80) ARC.vel = Math.max(-3.2, Math.min(3.2, dr.v));
    ARC.drag = null;
    E.arc.classList.remove("is-drag");
    setTimeout(function () { ARC.moved = false; }, 60);
  };
  window.addEventListener("pointerup", dragEnd);
  window.addEventListener("pointercancel", dragEnd);
  E.arc.addEventListener("click", function (e) { if (ARC.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  E.arc.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") ARC.hover = true; });
  E.arc.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") ARC.hover = false; });
  window.addEventListener("resize", function () { if (ARC.order.length) { arcMeasure(); arcPose(); } });

  // ---------------------------------------------------------------- the conversation
  function run(promise) {
    state.busy = true;
    thinking(true);
    return promise
      .catch(function (e) { thinking(false); return write(e.message, "lp-err").then(function () { return null; }); })
      .finally(function () { state.busy = false; thinking(false); });
  }
  function present(out) {
    if (!out) return Promise.resolve();
    var turn = state.turn;
    return speak(out.lines)
      .then(function () { return out.module ? showModule(out.module) : null; })
      .then(function () {
        if (turn !== state.turn) return;
        state.baseChips = out.chips;
        // what comes next, offered in the tags' place with its yes; the other demos stay a tap away
        // what comes next with its yes, and under it the other ways on: there is always something to tap
        if (out.after && out.after[0]) note(out.after[0], out.next);
        hints((out.chips || []).filter(function (c) { return !out.next || !out.next.id || c.id !== out.next.id; }));
        if (!state.open) setUnread(state.unread + 1);
      });
  }
  function loadStore(url) {
    return run(api("POST", "/api/store", { url: url })).then(function (out) {
      if (out) { state.hasStore = true; if (state.open) phStart(); }
      return present(out);
    });
  }
  function openModule(id, query) {
    return run(api("GET", "/api/module?id=" + id + (query ? "&query=" + encodeURIComponent(query) : ""))).then(present);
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
      return run(api("POST", "/api/say", { text: text }));
    }).then(function (out) {
      if (!out) return;
      return (out.reply ? write(out.reply) : Promise.resolve()).then(function () {
        if (out.storeUrl) return loadStore(out.storeUrl);
        if (out.show) return openModule(out.show, out.searchQuery);
        state.baseChips = out.chips;
        hints(out.chips);
      });
    });
  }

  // ---------------------------------------------------------------- start
  paint();
  var params = new URLSearchParams(location.search);
  var hello = "/api/hello?" + ["name", "store"].filter(function (k) { return params.get(k); }).map(function (k) { return k + "=" + encodeURIComponent(params.get(k)); }).join("&") +
    // the visitor's own hour and weekday, so the greeting is by their clock
    "&h=" + new Date().getHours() + "&d=" + new Date().getDay();
  api("GET", hello)
    .then(function (out) {
      state.vid = out.vid;
      state.hasStore = !!out.store;
      localStorage.setItem(VID_KEY, out.vid);
      if (window.LetsPitchStatus) window.LetsPitchStatus(out);
      E.ans.hidden = false;
      out.lines.forEach(function (line) { E.say.appendChild(el("span", "lp-line", line)); });
      state.chips = state.baseChips = out.chips;
      // the chat starts the conversation: a moment after the page settles, its first words rise over the launcher
      setTimeout(function () {
        if (state.open) return;
        setUnread(out.lines.length);
        hints([{ label: out.lines.join(" "), nudge: true }]);
        setTimeout(function () { if (!state.open) { hints([]); state.chips = state.baseChips; } }, cfg.nudgeFor || 9000);
      }, cfg.nudgeAfter == null ? 2500 : cfg.nudgeAfter);
      // came with a store not read yet: read it now, so the demos are ready
      if (out.pendingStore) loadStore(out.pendingStore);
    })
    .catch(function (e) { write("הצ'אט לא מצליח להתחבר: " + e.message, "lp-err"); });

  cfg.open = open;
  cfg.close = close;
  cfg.reset = function () {
    return api("POST", "/api/forget", {}).then(function () { localStorage.removeItem(VID_KEY); });
  };
})();
