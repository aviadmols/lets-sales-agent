/* The demos the chat shows, drawn with Let's own parts: the search window's parts (ls-*, components.css) inside
   bylets.com's demo card (.story__cards .card, its search line .orb__q and result row .orb__pick), and the drawer's
   product card in a row (M.rail). Each demo returns { card, ready }: the example step of its module (pitch.js stepper). */
(function () {
  "use strict";
  var M = (window.LetsPitchModules = window.LetsPitchModules || {});
  var sized = function (src, w) { return src ? src + (src.indexOf("?") === -1 ? "?" : "&") + "width=" + w : ""; };
  var MARK = '<span class="ls-mark"><i></i><i></i></span>';

  function link(kit, cls, url) {
    var a = kit.el("a", cls);
    a.href = url || "#";
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  // bylets.com's demo card, in Let's own parts
  // a demo screen is drawn in the store's language (the server's d.lang, d.dir: language.js), Hebrew when it says none
  function screenOf(el, d) {
    el.dir = (d && d.dir) || "rtl";
    el.lang = (d && d.lang) || "he";
    return el;
  }
  M.screenOf = screenOf;
  function demoCard(kit, d) {
    return screenOf(kit.el("div", "card ls"), d);
  }
  function tab(kit, name) {
    var t = kit.el("span", "ls-tab is-sel");
    t.innerHTML = MARK;
    t.appendChild(document.createTextNode(name + " AI"));
    return t;
  }
  // the result row of the site's search card: picture, name, a short line, price
  function pickRow(kit, r, i) {
    var a = link(kit, "orb__pick is-out", r.url);
    var img = kit.el("img");
    img.alt = "";
    img.src = sized(r.image, 160);
    var text = kit.el("div");
    text.append(kit.el("b", null, r.title), kit.el("span", null, r.why || ""));
    a.append(img, text, kit.el("em", null, r.price || ""));
    setTimeout(function () { a.classList.remove("is-out"); }, 120 + i * 140);
    return a;
  }
  // the search window's product row
  function prow(kit, r) {
    var a = link(kit, "ls-prow", r.url);
    var img = kit.el("img", "ls-prow__img");
    img.alt = "";
    img.src = sized(r.image, 160);
    var body = kit.el("div", "ls-prow__body");
    var sub = kit.el("div", "ls-prow__sub");
    if (r.price) sub.appendChild(kit.el("span", "ls-price", r.price));
    body.append(kit.el("div", "ls-prow__title", r.title), sub);
    a.append(img, body);
    return a;
  }
  // words of a line that fade in one after the other, as the Dock writes
  function wordsIn(kit, node, text, startMs) {
    var n = 0;
    String(text).split(/(\s+)/).forEach(function (w) {
      if (!w) return;
      if (/^\s+$/.test(w)) { node.appendChild(document.createTextNode(w)); return; }
      var s = kit.el("span", "lsd-aw", w);
      s.style.animationDelay = (startMs || 0) + n++ * 45 + "ms";
      node.appendChild(s);
    });
    return (startMs || 0) + n * 45 + 220;
  }

  // ---------------------------------------------------------------- a row of cards, side by side
  // One row for every demo that shows things side by side: the store's products, a search's results, a sold-out
  // product's like in stock (the drawer's own product card, ls-card), and a dashboard screen's areas (M.panel). It
  // scrolls sideways (a swipe, snapping to a card), and its cards rise one after the other as the drawer's turns do.
  // r (server, search-window.js railOf): { items: [{ title, img, url, priceText, out, sale }], words, dir, lang }
  var RAIL_STEP_MS = 70;
  function railRoot(kit, d, cls) {
    var root = screenOf(kit.el("div", "ls lp-rail" + (cls ? " " + cls : "")), d);
    var track = kit.el("div", "lp-rail__track");
    root.appendChild(track);
    root.lpAdd = function (item) {
      item.classList.add("lp-rail__item");
      item.style.animationDelay = (kit.reduced ? 0 : track.children.length * RAIL_STEP_MS) + "ms";
      track.appendChild(item);
      return item;
    };
    return root;
  }
  function railCard(kit, p, w) {
    var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
    var href = p.url ? ' href="' + esc(p.url) + '" target="_blank" rel="noopener"' : "";
    var badge = p.out ? w.outBadge : p.sale ? w.onSaleBadge : "";
    var item = kit.el("div");
    item.innerHTML = '<article class="ls-card' + (p.out ? " is-out" : "") + '">' +
      '<div class="ls-card__media"><a class="ls-card__link"' + href + ' tabindex="-1" aria-hidden="true"><img src="' + esc(sized(p.img, 480)) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async"></a>' +
      (badge ? '<span class="ls-card__badge' + (!p.out && p.sale ? " ls-card__badge--sale" : "") + '">' + esc(badge) + "</span>" : "") + "</div>" +
      '<a class="ls-card__title" dir="auto"' + href + ">" + esc(p.title) + "</a>" +
      '<div class="ls-card__row">' + (p.priceText ? '<span class="ls-price">' + esc(p.priceText) + "</span>" : "") + "</div></article>";
    return item;
  }
  // their own search beside Let's, in a line: "בחיפוש שלכם: 0 תוצאות · לבדוק · Let's מצא 21" (the window's own words)
  function compareNote(theirs, total, L, esc, icon) {
    var tc = theirs.count, said = tc == null ? L("theirsUnknown") : tc === 0 ? L("theirsNone") : L("theirs", { n: tc });
    return '<div class="ls-note">' + icon("info") + "<span>" + esc(said) + (theirs.url ? ' · <a class="ls-btn ls-btn--link" href="' + esc(theirs.url) + '" target="_blank" rel="noopener">' + esc(L("theirsCheck")) + "</a>" : "") + " · " + esc(L("letsFound", { n: total })) + "</span></div>";
  }
  // products in a row: shown once the drawer's stylesheet (its card) is in
  function rail(kit, r, cls) {
    var root = railRoot(kit, r, cls);
    (r.items || []).forEach(function (p) { root.lpAdd(railCard(kit, p, r.words || {})); });
    var ready = new Promise(function (done) { withDrawerCss(root, function () { kit.scrollDown(); setTimeout(done, kit.reduced ? 0 : 300 + (r.items || []).length * RAIL_STEP_MS); }); });
    return { el: root, ready: ready };
  }
  M.rail = rail;

  // ---------------------------------------------------------------- what was read in the store: its products, priced
  M.store = function (kit, d) {
    var r = rail(kit, d.rail || {});
    return { card: r.el, ready: r.ready };
  };

  // ---------------------------------------------------------------- Let's search window: the drawer's results, its tags, its filters
  // The drawer's own parts and words (components.css, drawer.css, its WORDS and icons, all from the LETS source) drawn the
  // way drawer/12-search.js draws a search (count and sort, the row of tags over the results, the chosen filters with their
  // ×, the grid of cards) and drawer/17-layers-menu.js its filter sheet. Its rules, as the drawer's: a tag is offered
  // where it narrows these products and leaves some; several values of one filter go together (any of them), filters
  // together (all of them); a value chosen stays where it was in the row. All in this browser, on the products the
  // server sent once (w.products in full, w.rest only what filtering needs).
  var ROW_TAGS = 8, GRID_FIRST = 8, COVERS_SHARE = 0.2, COVERS_LEAST = 3, FEW_RESULTS = 5;
  function searchWindow(kit, w) {
    var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
    var fill = function (s, p) { s = s || ""; Object.keys(p || {}).forEach(function (n) { s = s.split(":" + n).join(p[n]); }); return s; };
    var T = function (k, p) { return fill(w.words[k], p); };   // the window's words, LETS's own
    var L = function (k, p) { return fill(w.lines[k], p); };   // the demo's own (content/search-window.json)
    var icon = function (n, cls) { return '<svg class="ls-icon ' + (cls || "") + '" aria-hidden="true"><use href="#ls-i-' + n + '"/></svg>'; };
    var F = w.facets, all = w.products.concat(w.rest || []);
    var c = { f: {}, stock: false, sale: false, sort: "" }, more = false, opened = {};
    var group = function (code) { return Math.floor(code / 1000); };
    var label = function (code) { return F[group(code)].v[code % 1000].l; };
    var on = function (x) { return Object.keys(x.f).map(Number); };
    function holds(x, p) {
      var by = {};
      on(x).forEach(function (code) { (by[group(code)] = by[group(code)] || []).push(code); });
      for (var g in by) { if (!by[g].some(function (code) { return p.f.indexOf(code) >= 0; })) return false; }
      return (!x.stock || !p.out) && (!x.sale || p.sale);
    }
    function list(x) {
      x = x || c;
      var out = all.filter(function (p) { return holds(x, p); });
      if (x.sort) {
        var at = function (p) { return p.price == null ? (x.sort === "asc" ? Infinity : -Infinity) : p.price; };
        out = out.slice().sort(function (a, b) { return x.sort === "asc" ? at(a) - at(b) : at(b) - at(a); });
      }
      return out;
    }
    var would = function (change) { var x = { f: Object.assign({}, c.f), stock: c.stock, sale: c.sale, sort: "" }; change(x); return list(x).length; };
    // how many of the typed words name a value ("קרם ידיים" names "קרם ידיים" first in the row)
    function named(q, l) {
      var qs = String(q).toLowerCase().split(/\s+/);
      return String(l).toLowerCase().split(/\s+/).filter(function (x) { return x && qs.some(function (y) { return y === x || y.replace(/^[והבלמשכ]/, "") === x; }); }).length;
    }
    // the values offered: in the row (max) what narrows; in the sheet (max 0) what shows something, a filter only where its
    // values hold a fair share of what is left (a brand by a few)
    function offered(max, inRow) {
      var left = list(), now = left.length, n = all.length, held = {}, counts = {}, chosenIn = {}, covered = {};
      on(c).forEach(function (code) { chosenIn[group(code)] = true; });
      all.forEach(function (p) { p.f.forEach(function (code) { held[code] = (held[code] || 0) + 1; }); });
      left.forEach(function (p) { var gs = {}; p.f.forEach(function (code) { gs[group(code)] = 1; }); Object.keys(gs).forEach(function (g) { covered[g] = (covered[g] || 0) + 1; }); });
      Object.keys(held).forEach(function (code) { code = +code; counts[code] = c.f[code] ? now : would(function (x) { x.f[code] = true; }); });
      var thin = function (g) { return now >= FEW_RESULTS && !chosenIn[g] && !(inRow && inRow[g]) && (covered[g] || 0) < (F[g].k === "brand" ? COVERS_LEAST : Math.max(COVERS_LEAST, Math.ceil(now * COVERS_SHARE))); };
      var codes = Object.keys(held).map(Number).filter(function (code) {
        if (/^(אחר|other)$/i.test(label(code))) return false;
        if (c.f[code]) return true;
        if (!max) return !thin(group(code)) && counts[code] > 0;
        return counts[code] > 0 && (chosenIn[group(code)] || counts[code] < now);
      });
      var typeAt = F.map(function (f) { return f.k; }).indexOf("type"), near = {};
      codes.forEach(function (code) { near[code] = named(w.query, label(code)); });
      var split = function (code) { var h = held[code] || 0; return max ? Math.min(h, n - h) : h; };
      codes.sort(function (a, b) { return near[b] - near[a] || (group(a) === typeAt) - (group(b) === typeAt) || split(b) - split(a) || (held[b] || 0) - (held[a] || 0) || a - b; });
      var seen = {};
      codes = codes.filter(function (code) { var l = label(code).toLowerCase(); if (seen[l] && !c.f[code]) return false; seen[l] = true; return true; });
      var stock = would(function (x) { x.stock = true; }), sale = would(function (x) { x.sale = true; });
      return { codes: codes, counts: counts, stock: stock > 0 && (c.stock || stock < now), sale: sale > 0 && (c.sale || sale < now) };
    }
    // the row's values, in the results' order, until it offers as many not chosen as the row holds; the chosen in place
    function bar(o) {
      var out = [], free = 0;
      for (var i = 0; i < o.codes.length && free < ROW_TAGS; i++) { out.push(o.codes[i]); if (!c.f[o.codes[i]]) free++; }
      return out;
    }
    // a colour's circle, as the drawer draws a colour value (11-filters.js swatch: its own colour, h); none for the rest
    function swatch(key) {
      var code = /^f:\d+$/.test(key || "") ? +key.slice(2) : -1, f = code >= 0 && F[group(code)], v = f && f.v[code % 1000];
      return v && v.h && /colou?r/.test(f.k) ? '<span class="ls-swatch" style="--sw:' + esc(v.h) + '" aria-hidden="true"></span>' : "";
    }
    function chip(text, pressed, key, count, kept) {
      return '<button class="ls-chip' + (kept ? " ls-chip--kept" : "") + '" type="button" aria-pressed="' + !!pressed + '" data-chip="' + esc(key) + '"><span class="ls-chip__check">' + icon("check", "ls-icon--sm") + "</span>" + swatch(key) + esc(text) + (count != null ? ' <span class="ls-chip__count ls-num">(' + count + ")</span>" : "") + "</button>";
    }
    function chosen() {
      var pills = on(c).map(function (code) { return { key: "f:" + code, label: label(code) }; });
      if (c.stock) pills.push({ key: "stock", label: T("inStock") });
      if (c.sale) pills.push({ key: "sale", label: T("onSale") });
      return pills;
    }
    function activeRow() {
      var pills = chosen();
      if (!pills.length) return "";
      return '<div class="ls-active" role="group" aria-label="' + esc(T("activeFilters")) + '">' + pills.map(function (p) {
        return '<button class="ls-pill" type="button" data-chip="' + esc(p.key) + '" aria-label="' + esc(T("removeFilter", { t: p.label })) + '"><span title="' + esc(p.label) + '">' + esc(p.label) + "</span>" + icon("x", "ls-icon--sm") + "</button>";
      }).join("") + (pills.length > 1 ? '<button class="ls-btn ls-btn--link ls-active__clear" type="button" data-clear>' + esc(T("clearFilters")) + "</button>" : "") + "</div>";
    }
    // the saved list (drawer/16-saved-cart.js): the heart on a card, the Saved tab with its count. Kept on this page only
    var saved = [], known = {}, tabNow = "chat";
    var isSaved = function (id) { return saved.indexOf(String(id)) >= 0; };
    function heartBtn(p, float) {
      return '<button class="ls-ibtn ls-ibtn--sm ls-heart' + (float ? " ls-ibtn--float" : "") + '" type="button" aria-pressed="' + isSaved(p.id) + '" aria-label="' + esc(T("saveThis", { t: p.title })) + '" data-heart="' + esc(p.id) + '">' + icon("heart", "ls-icon--sm") + "</button>";
    }
    var inCart = {};
    var check = '<svg class="ls-icon ls-icon--sm ls-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5 10 17l8.5-9.5"/></svg>';
    var ring = '<span class="ls-ring" aria-hidden="true"><svg viewBox="0 0 24 24"><circle class="t" cx="12" cy="12" r="9.5"/><circle class="a" cx="12" cy="12" r="9.5" pathLength="100"/></svg></span>';
    function addBtn(p, cls) {
      var added = !!inCart[p.id];
      return '<button class="ls-btn ls-btn--primary ' + cls + ' ls-add" type="button" data-add="' + esc(p.id) + '"' + (added ? ' data-state="done"' : "") + '><span class="ls-add__label"' + (added ? ' aria-hidden="true"' : "") + ">" + esc(T("add")) + '</span><span class="ls-add__busy" aria-hidden="true">' + ring + '</span><span class="ls-add__done"' + (added ? "" : ' aria-hidden="true"') + ">" + check + esc(T("added")) + "</span></button>";
    }
    function addState(btn, state) {
      btn.dataset.state = state || "";
      if (state === "busy") btn.setAttribute("aria-busy", "true"); else btn.removeAttribute("aria-busy");
      var lb = btn.querySelector(".ls-add__label"), dn = btn.querySelector(".ls-add__done");
      if (state === "done") { lb.setAttribute("aria-hidden", "true"); dn.removeAttribute("aria-hidden"); } else { lb.removeAttribute("aria-hidden"); dn.setAttribute("aria-hidden", "true"); }
    }
    // the drawer's demo (16-saved-cart.js, CFG.demo): nothing goes into the store's cart; added as a store would show it,
    // and its toast says it is a demo
    var toastTimer;
    function toast(text) {
      var el = root.querySelector(".ls-toast");
      el.hidden = false;
      el.innerHTML = "<span>" + esc(text) + "</span>";
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
    }
    function addToCart(btn) {
      addState(btn, "busy");
      setTimeout(function () {
        inCart[btn.dataset.add] = true;
        root.querySelectorAll('[data-add="' + btn.dataset.add.replace(/["\\]/g, "") + '"]').forEach(function (b) { addState(b, "done"); });
        toast(T("demoAdded"));
      }, kit.reduced ? 0 : 450);
    }
    function card(p) {
      known[p.id] = p;
      var badge = p.out ? T("outBadge") : p.sale ? T("onSaleBadge") : "";
      var href = ' href="' + esc(p.url) + '" target="_blank" rel="noopener"';
      return '<article class="ls-card' + (p.out ? " is-out" : "") + '">' +
        '<div class="ls-card__media"><a class="ls-card__link"' + href + ' tabindex="-1" aria-hidden="true"><img src="' + esc(sized(p.img, 480)) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async"></a>' +
        (badge ? '<span class="ls-card__badge' + (!p.out && p.sale ? " ls-card__badge--sale" : "") + '">' + esc(badge) + "</span>" : "") +
        '<span class="ls-card__heart">' + heartBtn(p, true) + "</span></div>" +
        '<a class="ls-card__title" dir="auto"' + href + ">" + esc(p.title) + "</a>" +
        '<div class="ls-card__row">' + (p.priceText ? '<span class="ls-price">' + esc(p.priceText) + "</span>" : "") + '<button class="ls-card__similar" type="button">' + esc(T("similar")) + "</button></div>" +
        (p.out ? '<button class="ls-btn ls-btn--secondary ls-btn--sm ls-btn--block" type="button" data-similar="' + esc(p.id) + '">' + esc(T("similarInStock")) + "</button>" : addBtn(p, "ls-btn--sm ls-btn--block")) +
        "</article>";
    }
    var sortName = function (s) { return T(s === "asc" ? "sortAsc" : s === "desc" ? "sortDesc" : "sortRel"); };

    // the Saved tab: each product saved, its price, the store's buy button and the × that takes it off; empty, the heart
    function savedView() {
      var list = saved.map(function (id) { return known[id]; }).filter(Boolean);
      if (!list.length) return '<div class="ls-saved-empty"><span class="ls-ibtn">' + icon("heart") + "</span><b>" + esc(T("savedEmptyT")) + "</b>" + esc(T("savedEmpty")) + "</div>";
      return '<p class="ls-saved__title">' + esc(T("savedProducts")) + "</p><div>" + list.map(function (p) {
        var href = ' href="' + esc(p.url) + '" target="_blank" rel="noopener"';
        return '<div class="ls-saved-item"><a class="ls-saved-item__media"' + href + ' tabindex="-1" aria-hidden="true"><img src="' + esc(sized(p.img, 240)) + '" alt="' + esc(p.title) + '"></a>' +
          '<div class="ls-saved-item__body"><a class="ls-saved-item__t" dir="auto"' + href + ">" + esc(p.title) + '</a><div class="ls-saved-item__price">' + (p.priceText ? '<span class="ls-price">' + esc(p.priceText) + "</span>" : "") + (p.out ? ' <span class="ls-stock">' + esc(T("outStock")) + "</span>" : "") + "</div>" +
          '<div class="ls-saved-item__actions">' + (p.out ? "" : addBtn(p, "ls-btn--sm")) + "</div></div>" +
          '<button class="ls-ibtn ls-ibtn--sm ls-saved-item__x" type="button" aria-label="' + esc(T("remove")) + '" data-heart="' + esc(p.id) + '">' + icon("x", "ls-icon--sm") + "</button></div>";
      }).join("") + "</div>";
    }
    function paintSaved(bump) {
      var n = root.querySelector("[data-count]");
      n.textContent = String(saved.length);
      if (bump) { n.classList.remove("is-bump"); void n.offsetWidth; n.classList.add("is-bump"); }
      root.querySelectorAll("[data-heart]").forEach(function (b) { if (b.classList.contains("ls-heart")) b.setAttribute("aria-pressed", String(isSaved(b.dataset.heart))); });
    }
    function placePill() {
      var pill = root.querySelector(".ls-tabs__pill"), sel = root.querySelector('.ls-tab[aria-selected="true"]');
      if (pill && sel && sel.offsetWidth) { pill.style.left = sel.offsetLeft + "px"; pill.style.width = sel.offsetWidth + "px"; }
    }

    // "Notify me" (drawer/24-subscribe.js): the fifth cell of the results; pressed, the form across the row, then "check
    // your email". The demo sends nothing and keeps no address: the line under the card says so.
    var sub = null;
    var mailOk = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(e || "").trim()); };
    var bdi = function (s) { return "<bdi>" + esc(s) + "</bdi>"; };
    var short = function (q) { q = String(q || "").replace(/[“”"״]/g, "").trim(); return q.length > 30 ? q.slice(0, 29).replace(/\s+\S*$/, "") + "…" : q; };
    var subSay = function (k) { return esc(T(k, { q: "@@q@@", store: "@@store@@" })).split("@@q@@").join(bdi(short(w.query))).split("@@store@@").join(bdi(w.store || "")); };
    var closeX = '<button type="button" class="ls-sub__close" data-ss="x" aria-label="' + esc(T("subClose")) + '">' + w.icons.close + "</button>";
    function subOffer() {
      if (!sub) {
        return '<button type="button" class="ls-sub-tile" data-ss="open"><span class="ls-sub__bell is-ring">' + w.icons.bell + '</span><span class="ls-sub-tile__text"><span class="ls-sub-tile__title">' + esc(T("subTitle")) + '</span><span class="ls-sub-tile__line">' + subSay("subLine") + "</span></span>" +
          '<span class="ls-sub-tile__btn">' + esc(T("subBtn")) + "</span></button>";
      }
      if (sub.mode === "sent") {
        return '<section class="ls-sub is-sent" aria-live="polite">' + closeX + '<div class="ls-sub__head"><span class="ls-sub__bell">' + w.icons.mail + "</span><div><h3>" + esc(T("subSentTitle")) + '</h3><p class="ls-sub__line">' + esc(T("subSentTo")) + '<br><bdi class="ls-sub__addr">' + esc(sub.email) + "</bdi></p>" +
          '<p class="ls-sub__line" style="margin-top:6px">' + subSay("subSentThen") + "</p></div></div>" +
          '<div class="ls-sub__links"><span>' + esc(T("subNotGot")) + '</span><button type="button" data-ss="change">' + esc(T("subChange")) + "</button></div>" +
          '<p class="ls-sub__fine lp-lsw__demo">' + esc(L("subDemoNote")) + "</p></section>";
      }
      var ready = mailOk(sub.email) && sub.ok;
      return '<section class="ls-sub">' + closeX + '<div class="ls-sub__head"><span class="ls-sub__bell is-ring">' + w.icons.bell + "</span><div><h3>" + subSay("subFormTitle") + '</h3><p class="ls-sub__line">' + esc(T("subFormLine")) + "</p></div></div>" +
        '<form data-ss-form novalidate><input class="ls-sub__email" name="email" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="' + esc(T("subEmail")) + '" aria-label="' + esc(T("subEmail")) + '" value="' + esc(sub.email) + '"' +
        (sub.err ? ' aria-invalid="true"><p class="ls-sub__err" role="alert">' + esc(sub.err) + "</p>" : ">") +
        '<label class="ls-sub__consent"><input name="consent" type="checkbox"' + (sub.ok ? " checked" : "") + "><span>" + subSay("subConsent") + "</span></label>" +
        '<button class="ls-sub__submit" type="submit" data-ss-go' + (ready ? "" : " disabled") + ">" + esc(T("subSubmit")) + "</button>" +
        '<p class="ls-sub__fine">' + esc(T("subFine")) + '</p><p class="ls-privacy">' + esc(T("agreeA")) + '<a href="' + esc(L("privacyUrl")) + '" target="_blank" rel="noopener">' + esc(T("agreeLink")) + "</a>" + esc(T("agreeB")) + "</p></form></section>";
    }

    // search by photo (drawer/14-similar-photo-order.js): the camera opens the sheet to choose or take a photo; here also
    // one of the store's own product photos, to try it in one tap. The photo is read on the server (LETS's caption prompt)
    // and never kept; the turn shows the photo, what was seen, its words, and the products.
    var photo = null, layerKind = "", PHOTO_TYPES = /^image\/(jpeg|png|webp)$/;
    var thinking = function () { return '<div class="ls-think"><span class="ls-mark ls-mark--think" aria-hidden="true"><i></i><i></i></span><span class="ls-think__text">' + esc(T("thinking")) + "</span></div>"; };
    function photoTurn() {
      var p = photo, html = '<div class="ls-you"><img class="ls-you__photo" src="' + esc(p.src) + '" alt="' + esc(T("yourPhoto")) + '"></div>';
      var again = '<div class="ls-form__actions"><button class="ls-btn ls-btn--secondary ls-btn--sm" type="button" data-photo>' + icon("image", "ls-icon--sm") + esc(T("photoAgain")) + "</button></div>";
      if (p.loading) return html + thinking();
      if (p.off) return html + '<p class="ls-noanswer__text">' + esc(L("photoOff")) + "</p>";
      if (p.failed) return html + '<p class="ls-noanswer__text">' + esc(T("photoFailed")) + "</p>" + again;
      if (p.unclear) return html + '<p class="ls-noanswer__text">' + esc(T("photoUnclear")) + "</p>" + again;
      if (!p.products.length) return html + '<p class="ls-noanswer__text">' + esc(p.seen ? T("photoNothing", { seen: p.seen }) : T("photoNothingPlain")) + "</p>" + again;
      html += '<div class="ls-seen"><span class="ls-seen__label">' + esc(T("photoSeen")) + " <b>" + esc(p.seen) + "</b></span></div>" +
        '<div class="ls-seen">' + p.tags.map(function (t) { return '<span class="ls-tag">' + esc(t) + "</span>"; }).join("") + "</div>";
      return html + '<div class="ls-grid" style="margin-top:12px">' + p.products.map(function (r) {
        var c2 = card(r);
        return String(r.id) === String(p.best) ? c2.replace('<span class="ls-card__heart">', '<span class="ls-best">' + esc(T("photoBest")) + '</span><span class="ls-card__heart">') : c2;
      }).join("") + "</div>";
    }
    // a product sold out (drawer/12-search.js's similar turn): the product over its like, "in stock, like" and its "sold
    // out" mark, then the products like it that are in stock. Opened from a sold-out card's "similar in stock", or from the
    // product page's row under the window (oosRow)
    var alike = null;
    function similarTurn() {
      var a = alike;
      if (a.loading) return thinking();
      if (a.failed) return '<p class="ls-noanswer__text">' + esc(T("noSimilar")) + "</p>";
      var p = a.of;
      known[p.id] = p;
      var href = ' href="' + esc(p.url) + '" target="_blank" rel="noopener"';
      var html = (a.example ? '<div class="ls-seen"><span class="ls-tag">' + esc(L("oosExampleTag")) + "</span></div>" : "") +
        '<div class="ls-you ls-you--of"><div class="ls-of"><a class="ls-of__media"' + href + ' tabindex="-1" aria-hidden="true"><img src="' + esc(sized(p.img, 240)) + '" alt="' + esc(p.title) + '"></a>' +
        '<div class="ls-of__body"><div class="ls-of__label">' + esc(T("oosHead")) + '</div><a class="ls-of__title" dir="auto"' + href + ">" + esc(p.title) + "</a>" +
        '<div class="ls-of__price">' + (p.priceText ? '<span class="ls-price">' + esc(p.priceText) + "</span>" : "") + '<span class="ls-stock">' + esc(T("outStock")) + "</span></div>" +
        '<div class="ls-of__actions">' + heartBtn(p) + "</div></div></div></div>";
      if (a.hold) return html;
      return html + (a.products.length ? '<div class="ls-grid">' + a.products.map(card).join("") + "</div>" : '<p class="ls-noanswer__text">' + esc(T("noSimilar")) + "</p>");
    }
    function showSimilar(id, hold) {
      closeLayer();
      tabNow = "chat";
      photo = null;
      var mine = alike = { loading: true };
      draw();
      body.scrollTop = 0;
      return kit.api("GET", "/api/similar?id=" + encodeURIComponent(id)).then(function (r) {
        if (alike !== mine) return;
        alike = r.error ? { failed: true } : Object.assign(r, { hold: !!hold });
        draw();
      }, function () { if (alike === mine) { alike = { failed: true }; draw(); } });
    }

    function photoLayer() {
      layerKind = "photo";
      var phone = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      var tries = (w.photos || []).map(function (p) {
        return '<button type="button" class="lp-lsw__try" data-photo-product="' + esc(p.id) + '" aria-label="' + esc(p.title) + '"><img src="' + esc(sized(p.img, 200)) + '" alt=""></button>';
      }).join("");
      layer.innerHTML = '<div class="ls-sheet__handle" style="display:block"></div><div class="ls-layer__head"><div class="ls-layer__title">' + esc(T("photoTitle")) + '</div><button class="ls-ibtn" type="button" aria-label="' + esc(T("close")) + '" data-layer-close>' + icon("x") + "</button></div>" +
        '<div class="ls-layer__body ls-scroll"><div class="ls-upload" data-drop><span class="ls-ibtn ls-ibtn--solid">' + icon("camera") + '</span><div class="ls-upload__title">' + esc(T("photoTitle")) + '</div><div style="font-size:14px;color:var(--ls-fg-muted)">' + esc(phone ? T("photoDropMobile") : T("photoDrop")) + "</div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><label class="ls-btn ls-btn--primary ls-btn--sm">' + icon("image", "ls-icon--sm") + esc(T("photoChoose")) + '<input type="file" accept="image/*" class="ls-vh" tabindex="-1" data-file></label>' +
        '<label class="ls-btn ls-btn--secondary ls-btn--sm">' + icon("camera", "ls-icon--sm") + esc(T("photoTake")) + '<input type="file" accept="image/*" capture="environment" class="ls-vh" tabindex="-1" data-file></label></div>' +
        '<div class="ls-upload__note" data-photo-msg>' + esc(T("photoPrivate", { mb: w.photoMaxMb + "MB" })) + "</div></div>" +
        (tries ? '<p class="lp-lsw__tryt">' + esc(L("photoTry")) + '</p><div class="lp-lsw__tries">' + tries + "</div>" : "") + "</div>";
      openLayer();
    }
    // a photo from the visitor's device: made smaller here (1600px, JPEG, as the drawer does), then sent
    function photoFile(file) {
      var msg = layer.querySelector("[data-photo-msg]");
      var say = function (text) { if (msg) { msg.textContent = text; msg.style.color = "var(--ls-danger)"; } };
      if (!file || !/^image\//.test(file.type || "image/")) { say(T("photoType")); return; }
      var send = function (blob) {
        if (!PHOTO_TYPES.test(blob.type)) { say(T("photoType")); return; }
        if (blob.size > w.photoMaxMb * 1024 * 1024) { say(T("photoBig", { mb: w.photoMaxMb + "MB" })); return; }
        var read = new FileReader();
        read.onload = function () { photoSend(String(read.result), { image: String(read.result).split(",")[1], type: blob.type }); };
        read.onerror = function () { say(T("photoType")); };
        read.readAsDataURL(blob);
      };
      if (!window.createImageBitmap) { send(file); return; }
      createImageBitmap(file).then(function (bitmap) {
        var scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)), cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(bitmap.width * scale));
        cv.height = Math.max(1, Math.round(bitmap.height * scale));
        cv.getContext("2d").drawImage(bitmap, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) { send(b || file); }, "image/jpeg", 0.9);
      }).catch(function () { send(file); });
    }
    function photoSend(src, ask) {
      closeLayer();
      tabNow = "chat";
      alike = null;
      var mine = photo = { src: src, loading: true };
      draw();
      body.scrollTop = 0;
      return kit.api("POST", "/api/photo", ask).then(function (r) {
        if (photo !== mine) return;
        if (r.error) { photo = { src: src, failed: true }; } else { photo = Object.assign({ src: src, tags: [], products: [] }, r); }
        draw();
      }, function () { if (photo === mine) { photo = { src: src, failed: true }; draw(); } });
    }

    var root = screenOf(kit.el("div", "ls lp-lsw"), w);
    // the drawer as drawer/08-shadow-root.js builds it: its handle, head (tabs, more, close), field, body, layer, and
    // "Powered by" at its foot. Open and in place (lp-lsw), its height its content's up to the drawer's own
    var mark = '<span class="ls-mark" aria-hidden="true"><i></i><i></i></span>';
    root.innerHTML = '<div hidden>' + w.sprite + "</div>" +
      '<div class="ls-drawer is-open" role="dialog" aria-label="' + esc(T("placeholder")) + '"><div class="ls-sheet__handle"></div>' +
      '<div class="ls-dhead"><div class="ls-tabs" role="tablist"><span class="ls-tabs__pill"></span>' +
      '<button class="ls-tab" type="button" role="tab" aria-selected="true" data-tab="chat"><span class="ls-mark" aria-hidden="true"><i></i><i></i></span><span class="ls-tab__name" dir="auto">' + esc(w.store || T("searchTab")) + "</span></button>" +
      '<button class="ls-tab" type="button" role="tab" aria-selected="false" data-tab="saved">' + esc(T("saved")) + '<span class="ls-tab__count ls-num" data-count>0</span></button></div>' +
      '<div class="ls-dhead__end"><button class="ls-ibtn" type="button" aria-label="' + esc(T("more")) + '" aria-haspopup="menu" aria-expanded="false" data-menu>' + icon("more") + '</button><span class="ls-ibtn" aria-hidden="true">' + icon("x") + "</span></div></div>" +
      '<div class="ls-menu" role="menu" hidden></div>' +
      '<div class="ls-dmain"><div class="ls-dfield"><label class="ls-field">' + icon("lets") + '<span class="ls-fin"><input type="search" readonly tabindex="-1" value="" placeholder="' + esc(T("placeholder")) + '" aria-label="' + esc(T("placeholder")) + '"></span>' +
      '<span class="ls-field__sep"></span><button class="ls-ibtn" type="button" aria-label="' + esc(T("photo")) + '" data-photo>' + icon("camera") + "</button></label></div>" +
      '<div class="ls-dbody ls-scroll" data-body></div><div class="ls-layer-scrim" hidden data-layer-close></div><div class="ls-layer" role="dialog" aria-modal="true" hidden></div><div class="ls-toast" role="status" hidden></div></div>' +
      '<div class="ls-credit">' + mark + '<a href="' + esc(L("creditUrl")) + '" target="_blank" rel="noopener">' + esc(T("powered")) + '</a><span aria-hidden="true">·</span><a class="ls-credit__privacy" href="' + esc(L("privacyUrl")) + '" target="_blank" rel="noopener">' + esc(T("privacyFoot")) + "</a></div></div>";
    var drawer = root.querySelector(".ls-drawer"), body = root.querySelector("[data-body]"), layer = root.querySelector(".ls-layer"), scrim = root.querySelector(".ls-layer-scrim");
    var input = root.querySelector(".ls-fin input"), typedIn = false;

    function draw() {
      root.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.tab === tabNow)); });
      placePill();
      drawer.classList.toggle("is-saved", tabNow === "saved");
      if (!typedIn) { body.innerHTML = ""; return; }
      if (tabNow === "saved") { body.innerHTML = '<div class="ls-flow">' + savedView() + "</div>"; return; }
      var o = offered(99), shown = list(), full = shown.filter(function (p) { return p.title; }), act = chosen().length;
      var chips = '<button class="ls-chip ls-chip--quiet' + (act ? " is-on" : "") + '" type="button" data-filters>' + icon("sliders") + esc(T("filter")) + (act ? '<span class="ls-filter-count">' + act + "</span>" : "") + "</button>";
      if (o.stock && !c.stock) chips += chip(T("inStock"), false, "stock");
      if (o.sale && !c.sale) chips += chip(T("onSale"), false, "sale");
      bar(o).forEach(function (code) { chips += chip(label(code), !!c.f[code], "f:" + code, null, !!c.f[code]); });
      var html = '<div class="ls-summary"><div class="ls-summary__count ls-num">' + esc(shown.length === 1 ? T("oneProduct") : T("productsCount", { n: shown.length })) + "</div>" +
        '<button class="ls-btn ls-btn--ghost ls-btn--sm" type="button" data-filters>' + esc(sortName(c.sort)) + icon("down", "ls-icon--sm") + "</button></div>" +
        '<div class="ls-chips ls-chips--bar">' + chips + "</div>" + activeRow();
      if (w.theirs && !w.quiet) {
        html = compareNote(w.theirs, w.total, L, esc, icon) + html;
      }
      if (!shown.length) {
        html += '<div class="ls-empty-filter">' + esc(T("noFilterMatch")) + '<div style="margin-top:10px"><button class="ls-btn ls-btn--secondary ls-btn--sm" type="button" data-clear>' + esc(T("clearAll")) + "</button></div></div>";
      } else {
        // "Notify me" is the fifth cell; as a tile it takes a product's place while more follow, opened it is a row of its own
        var n = more ? full.length : Math.min(GRID_FIRST, full.length), tile = subOffer(), wide = !!sub;
        var cells = full.slice(0, !wide && full.length > n ? n - 1 : n).map(card);
        cells.splice(Math.min(4, cells.length), 0, tile);
        html += '<div class="ls-grid">' + cells.join("") + "</div>";
        if (full.length > n) html += '<button class="ls-btn ls-btn--secondary ls-btn--block" style="margin-top:20px" type="button" data-all>' + esc(T("showAll", { n: full.length })) + "</button>";
      }
      html = '<div class="ls-you"><div class="ls-you__bubble" dir="auto">' + esc(w.query) + "</div></div>" + html;
      // a photo search stands first, the typed search's results under it
      body.innerHTML = '<div class="ls-flow"><div class="ls-turns">' + (alike ? '<section class="ls-turn">' + similarTurn() + "</section>" : photo ? '<section class="ls-turn">' + photoTurn() + "</section>" : "") + '<section class="ls-turn">' + html + "</section></div></div>";
      if (!layer.hidden && layerKind === "filters") sheet();
    }
    // the filter sheet: what is chosen, the order, availability, then each filter (closed, its chosen values showing;
    // its title opens it to every value, with how many each would show)
    function sheet() {
      var inRow = {};
      bar(offered(99)).forEach(function (code) { inRow[group(code)] = 1; });
      var o = offered(0, inRow), groups = {}, n = list().length;
      var fold = function (key, title, every, some, cls) {
        var open = !!opened[key], shown = open ? every : some;
        return '<div class="ls-fgroup' + (cls || "") + (open ? " is-open" : "") + '"><button type="button" class="ls-fgroup__t ls-fgroup__toggle" aria-expanded="' + open + '" data-fopen="' + esc(key) + '"><span>' + esc(title) + "</span>" + icon("down", "ls-icon--sm ls-fgroup__chev") + "</button>" + (shown ? '<div class="ls-chips">' + shown + "</div>" : "") + "</div>";
      };
      var act = activeRow();
      var html = act ? '<div class="ls-fgroup ls-fgroup--active"><div class="ls-fgroup__t">' + esc(T("activeFilters")) + "</div>" + act + "</div>" : "";
      html += '<div class="ls-fgroup"><div class="ls-fgroup__t">' + esc(T("sort")) + '</div><div class="ls-chips">' + ["", "asc", "desc"].map(function (s) {
        return '<button class="ls-chip" type="button" aria-pressed="' + (c.sort === s) + '" data-fsort="' + s + '"><span class="ls-chip__check">' + icon("check", "ls-icon--sm") + "</span>" + esc(sortName(s)) + "</button>";
      }).join("") + "</div></div>";
      if (o.stock || o.sale || c.stock || c.sale) {
        var stock = o.stock || c.stock ? chip(T("inStock"), c.stock, "stock") : "", sale = o.sale || c.sale ? chip(T("onSale"), c.sale, "sale") : "";
        html += fold("avail", L("availability"), stock + sale, (c.stock ? stock : "") + (c.sale ? sale : ""));
      }
      o.codes.forEach(function (code) { (groups[group(code)] = groups[group(code)] || []).push(code); });
      Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (g) {
        var every = "", some = "";
        groups[g].forEach(function (code) { var one = chip(label(code), !!c.f[code], "f:" + code, o.counts[code]); every += one; if (c.f[code]) some += one; });
        html += fold("g" + g, F[g].l, every, some, /colou?r/.test(F[g].k) ? " ls-fgroup--colour" : "");
      });
      layer.innerHTML = '<div class="ls-sheet__handle" style="display:block"></div><div class="ls-layer__head"><div class="ls-layer__title">' + esc(T("filter")) + '</div><button class="ls-ibtn" type="button" aria-label="' + esc(T("close")) + '" data-layer-close>' + icon("x") + "</button></div>" +
        '<div class="ls-layer__body ls-scroll">' + html + "</div>" +
        '<div class="ls-layer__foot"><button class="ls-btn ls-btn--secondary" type="button" data-clear>' + esc(T("clearAll")) + '</button><button class="ls-btn ls-btn--primary" type="button" data-layer-close' + (n ? "" : " disabled") + ">" + esc(n ? T("showN", { n: n }) : T("noFilterMatch").split(".")[0]) + "</button></div>";
    }
    function openLayer() {
      drawer.classList.add("lp-has-layer");
      layer.hidden = false;
      scrim.hidden = false;
      requestAnimationFrame(function () { layer.classList.add("is-on"); scrim.classList.add("is-on"); });
    }
    function openSheet() {
      layerKind = "filters";
      sheet();
      openLayer();
    }
    function closeLayer() {
      layer.classList.remove("is-on");
      scrim.classList.remove("is-on");
      setTimeout(function () { if (!layer.classList.contains("is-on")) { layer.hidden = true; scrim.hidden = true; drawer.classList.remove("lp-has-layer"); } }, 380);
    }
    root.addEventListener("click", function (e) {
      var t = e.target.closest("button, [data-layer-close]");
      if (menu !== null && !(e.target.closest && e.target.closest(".ls-menu, [data-menu]"))) hideMenu();
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute("data-menu")) { if (menu === null) showMenu(""); else hideMenu(); return; }
      if (t.hasAttribute("data-menu-view")) { showMenu(t.dataset.menuView); return; }
      if (t.dataset.share) { share(t.dataset.share); return; }
      if (t.dataset.add) { if (t.dataset.state !== "busy") addToCart(t); return; }
      if (t.hasAttribute("data-layer-close")) { closeLayer(); return; }
      if (t.hasAttribute("data-filters")) { openSheet(); return; }
      if (t.hasAttribute("data-fopen")) { opened[t.dataset.fopen] = !opened[t.dataset.fopen]; sheet(); return; }
      if (t.hasAttribute("data-fsort")) { c.sort = t.dataset.fsort; draw(); return; }
      if (t.hasAttribute("data-all")) { more = true; draw(); return; }
      if (t.dataset.tab) { tabNow = t.dataset.tab; draw(); body.scrollTop = 0; return; }
      if (t.hasAttribute("data-heart")) {
        var id = t.dataset.heart, at = saved.indexOf(id);
        if (at >= 0) saved.splice(at, 1); else saved.unshift(id);
        paintSaved(at < 0);
        if (tabNow === "saved") draw();
        return;
      }
      if (t.hasAttribute("data-photo")) { photoLayer(); return; }
      if (t.dataset.similar) { showSimilar(t.dataset.similar); return; }
      if (t.dataset.photoProduct) {
        var pick = (w.photos || []).filter(function (p) { return String(p.id) === t.dataset.photoProduct; })[0];
        if (pick) photoSend(sized(pick.img, 480), { productId: pick.id });
        return;
      }
      if (t.dataset.ss) {
        var act = t.dataset.ss;
        if (act === "open") sub = { mode: "form", email: "", ok: false, err: "" };
        else if (act === "x") sub = null;
        else if (act === "change" && sub) { sub.mode = "form"; sub.err = ""; }
        draw();
        var field = root.querySelector("[data-ss-form] [name=email]");
        if (field && act !== "x") field.focus({ preventScroll: true });
        return;
      }
      if (t.hasAttribute("data-clear")) { c.f = {}; c.stock = false; c.sale = false; draw(); return; }
      var key = t.dataset.chip;
      if (!key) return;
      if (key === "stock") c.stock = !c.stock;
      else if (key === "sale") c.sale = !c.sale;
      else { var code = key.slice(2); if (c.f[code]) delete c.f[code]; else c.f[code] = true; }
      more = false;
      draw();
    });
    // the sign-up's fields as they are typed (only its button changes, never the focus); a photo chosen or dropped
    function typed(e) {
      if (e.target.matches && e.target.matches("[data-file]")) { if (e.type === "change" && e.target.files && e.target.files[0]) photoFile(e.target.files[0]); return; }
      var f = e.target.closest && e.target.closest("[data-ss-form]");
      if (!f || !sub) return;
      sub.email = f.email.value;
      sub.ok = f.consent.checked;
      f.querySelector("[data-ss-go]").disabled = !(mailOk(sub.email) && sub.ok);
    }
    root.addEventListener("input", typed);
    root.addEventListener("change", typed);
    root.addEventListener("submit", function (e) {
      var f = e.target.closest("[data-ss-form]");
      if (!f || !sub) return;
      e.preventDefault();
      sub.email = String(f.email.value || "").trim();
      sub.ok = f.consent.checked;
      if (!mailOk(sub.email)) { sub.err = T("subErrEmail"); draw(); return; }
      if (!sub.ok) return;
      sub.err = "";
      sub.mode = "sent";
      draw();
    });
    root.addEventListener("dragover", function (e) { if (e.target.closest && e.target.closest("[data-drop]")) e.preventDefault(); });
    root.addEventListener("drop", function (e) {
      if (!(e.target.closest && e.target.closest("[data-drop]"))) return;
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files[0]) photoFile(e.dataTransfer.files[0]);
    });
    // the sold-out product's page (drawer/22-size-oos.js puts Let's row right under the store's add-to-cart): the product
    // as the page shows it, sold out, and the row that opens its like in stock in the drawer above
    if (w.oos) {
      var o2 = w.oos, row = screenOf(kit.el("div", "ls lp-oos"), w);
      row.innerHTML = '<div hidden>' + w.sprite + "</div>" +
        '<div class="lp-oos__head"><b>' + esc(L("oosAsk")) + "</b><span>" + esc(L(o2.example ? "oosPageExample" : "oosPageReal")) + "</span></div>" +
        '<div class="lp-oos__page"><img src="' + esc(sized(o2.img, 240)) + '" alt=""><div class="lp-oos__info"><div class="lp-oos__t" dir="auto">' + esc(o2.title) + "</div>" +
        '<div class="ls-of__price">' + (o2.priceText ? '<span class="ls-price">' + esc(o2.priceText) + "</span>" : "") + '<span class="ls-stock">' + esc(T("outStock")) + "</span></div></div></div>" +
        '<div class="ls-inline"><button type="button" class="ls-field ls-inline__field ls-oos"><span class="ls-oos__text">' + esc(T("oosProduct")) + "</span>" + icon("fwd", "ls-icon--sm") + "</button></div>";
      row.querySelector("button").addEventListener("click", function () { showSimilar(o2.id); root.scrollIntoView({ behavior: kit.reduced ? "auto" : "smooth", block: "nearest" }); });
      root.lpOosRow = row;
    }
    // the search typed into the field as a shopper types it, then its results come (a turn, as the drawer brings one)
    // sharing the search: the link opens the store's own search for these words (the search the comparison above ran);
    // WhatsApp with the drawer's own sentence
    var menu = null;
    var shareUrl = function () { return (w.theirs && w.theirs.url) || w.home || ""; };
    function menuRow(attrs, ic, text, end) { return '<button class="ls-row" type="button" role="menuitem" ' + attrs + ">" + ic + '<span class="ls-row__text">' + esc(text) + "</span>" + (end || "") + "</button>"; }
    function showMenu(view) {
      var el = root.querySelector(".ls-menu"), chev = icon("fwd", "ls-icon--sm ls-menu__chev");
      menu = view;
      el.innerHTML = view === "share"
        ? '<button class="ls-menu__back" type="button" data-menu-view="">' + icon("back", "ls-icon--sm") + "<span>" + esc(T("shareSearch")) + '</span></button><p class="ls-menu__help">' + esc(T("shareHelp")) + '<span class="ls-menu__for" dir="auto">"' + esc(w.query) + '"</span></p>' +
          menuRow('data-share="whatsapp"', '<span class="ls-menu__logo ls-menu__logo--wa">' + icon("whatsapp", "ls-icon--sm") + "</span>", T("shareWa")) +
          menuRow('data-share="link"', '<span class="ls-menu__logo">' + icon("link", "ls-icon--sm") + "</span>", T("aiCopy")) + '<div class="ls-menu__note" role="status" data-menu-note></div>'
        : menuRow('data-menu-view="share"', icon("share"), T("shareSearch"), chev);
      el.hidden = false;
      el.classList.toggle("is-sub", !!view);
      root.querySelector("[data-menu]").setAttribute("aria-expanded", "true");
    }
    function hideMenu() {
      var el = root.querySelector(".ls-menu");
      if (el.hidden) return;
      el.hidden = true;
      menu = null;
      root.querySelector("[data-menu]").setAttribute("aria-expanded", "false");
    }
    function share(choice) {
      var link = shareUrl(), said = T("shareText", { store: w.store || "", q: w.query });
      if (choice === "whatsapp") { window.open(L("waUrl") + encodeURIComponent(said + " " + link), "_blank", "noopener"); return; }
      var note = function () { var n = root.querySelector("[data-menu-note]"); if (n) n.textContent = T("shareCopied"); };
      var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(link) : Promise.reject();
      // played (lpPlay), a copy the browser refuses is not asked for in a prompt: the visitor can press it themselves
      p.then(note, function () { if (!playing) window.prompt(T("aiCopy"), link); });
    }

    var playing = false;
    root.lpPlay = function (focus, done) {
      var R = kit.reduced, cursor = kit.el("span", "lp-tap");
      cursor.setAttribute("aria-hidden", "true");
      drawer.appendChild(cursor);
      playing = true;
      var wait = function (ms, f) { setTimeout(f, R ? 0 : ms); };
      var end = function () { cursor.classList.remove("is-on"); playing = false; if (done) done(); };
      var rise = function (els, step) { Array.prototype.forEach.call(els, function (el, i) { el.classList.add("lp-rise"); el.style.animationDelay = i * (step || 90) + "ms"; }); };
      // the target in the body's view, then the pointer over it, a press, and the press itself
      function inView(el) {
        if (!body.contains(el)) return;
        var b = body.getBoundingClientRect(), r = el.getBoundingClientRect();
        if (r.top < b.top + 8 || r.bottom > b.bottom - 8) body.scrollTop += r.top - b.top - Math.max(8, (b.height - r.height) / 3);
      }
      function tap(el, then) {
        if (!el) { end(); return; }
        if (R) { el.click(); if (then) then(); return; }
        inView(el);
        var d = drawer.getBoundingClientRect(), r = el.getBoundingClientRect();
        cursor.style.left = r.left + r.width / 2 - d.left + "px";
        cursor.style.top = r.top + r.height / 2 - d.top + "px";
        cursor.classList.add("is-on");
        wait(620, function () {
          cursor.classList.add("is-press");
          wait(170, function () { cursor.classList.remove("is-press"); el.click(); wait(280, function () { if (then) then(); }); });
        });
      }
      var start = drawer.getBoundingClientRect();
      cursor.style.left = start.width / 2 + "px";
      cursor.style.top = start.height - 60 + "px";
      void cursor.offsetWidth;
      if (focus === "saved") {
        tap(body.querySelector(".ls-card .ls-heart"), function () {
          wait(650, function () {
            tap(root.querySelector('[data-tab="saved"]'), function () { rise(body.querySelectorAll(".ls-saved__title, .ls-saved-item")); end(); });
          });
        });
      } else if (focus === "oos" && w.oos) {
        showSimilar(w.oos.id, true).then(function () {
          rise(body.querySelectorAll(".ls-turn:first-child .ls-you--of, .ls-turn:first-child .ls-seen"));
          wait(1100, function () {
            if (alike) alike.hold = false;
            draw();
            rise(body.querySelectorAll(".ls-turn:first-child .ls-grid > *"), 110);
            end();
          });
        });
      } else if (focus === "cart") {
        var add = body.querySelector(".ls-card [data-add]");
        // its card up in the body, so the toast at the foot does not cover the button it speaks of
        if (add) body.scrollTop += add.closest(".ls-card").getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
        tap(add, function () { wait(700, end); });
      } else if (focus === "notify") {
        tap(body.querySelector('[data-ss="open"]'), function () {
          var f = body.querySelector("[data-ss-form]");
          if (!f) { end(); return; }
          var mail = L("demoEmail"), i = 0;
          inView(f);
          (function letter() {
            if (i < mail.length) { f.email.value += mail[i++]; f.email.dispatchEvent(new Event("input", { bubbles: true })); wait(45, letter); return; }
            if (R) { f.email.value = mail; f.email.dispatchEvent(new Event("input", { bubbles: true })); }
            tap(f.consent, function () { tap(f.querySelector("[data-ss-go]"), function () { inView(body.querySelector(".ls-sub")); end(); }); });
          })();
        });
      } else if (focus === "share") {
        tap(root.querySelector("[data-menu]"), function () {
          tap(root.querySelector('.ls-menu [data-menu-view="share"]'), function () {
            wait(450, function () { tap(root.querySelector('.ls-menu [data-share="link"]'), function () { wait(400, end); }); });
          });
        });
      } else if (focus === "colors" && w.focusCode != null) {
        // the colour filter (lib/tags.js colourWindow): the sheet opens on the colours, one is picked by its swatch, and
        // the results are that colour's
        opened["g" + group(w.focusCode)] = true;
        tap(root.querySelector(".ls-chips--bar [data-filters]"), function () {
          wait(450, function () {
            var sw = layer.querySelector('[data-chip="f:' + w.focusCode + '"]');
            var lb = layer.querySelector(".ls-layer__body");
            if (sw && lb) lb.scrollTop += sw.getBoundingClientRect().top - lb.getBoundingClientRect().top - 48;
            tap(sw, function () {
              wait(550, function () {
                tap(layer.querySelector(".ls-layer__foot .ls-btn--primary"), function () {
                  body.scrollTop = 0;
                  rise(body.querySelectorAll(".ls-active, .ls-grid > *"), 90);
                  end();
                });
              });
            });
          });
        });
      } else if (focus === "photo") {
        tap(root.querySelector(".ls-dfield [data-photo]"), function () {
          wait(500, function () {
            var pick = layer.querySelector(".lp-lsw__try");
            if (!pick) { end(); return; }
            tap(pick, function () { var p = photo; (p && p.loading ? new Promise(function (ok) { var t0 = setInterval(function () { if (photo !== p) { clearInterval(t0); ok(); } }, 150); }) : Promise.resolve()).then(end); });
          });
        });
      } else end();
    };

    root.lpType = function (done) {
      var letters = Array.from(w.query || ""), i = 0;
      (function next() {
        if (i < letters.length) { input.value += letters[i++]; setTimeout(next, kit.reduced ? 0 : 70); return; }
        setTimeout(function () {
          typedIn = true;
          draw();
          var turn = body.querySelector(".ls-turn");
          if (turn) turn.classList.add("is-new");
          done();
        }, kit.reduced ? 0 : 320);
      })();
    };
    draw();
    root.lpPlacePill = placePill;
    return root;
  }
  // the window's own stylesheet (drawer.css), beside the ones the chat loaded, from where they came; shown once it is in
  function withDrawerCss(win, done) {
    var rootNode = win.getRootNode ? win.getRootNode() : document;
    var sheetLink = rootNode.querySelector && rootNode.querySelector('link[href*="/lets/components.css"]');
    var css = kitLink(sheetLink ? sheetLink.href.replace("/lets/components.css", "/lets/drawer.css") : "/lets/drawer.css");
    var shown = false;
    var show = function () { if (shown) return; shown = true; win.classList.add("is-ready"); if (win.lpPlacePill) win.lpPlacePill(); done(); };
    css.addEventListener("load", show);
    css.addEventListener("error", show);
    setTimeout(show, 2500);
    win.insertBefore(css, win.firstChild);
  }
  // for the other demos that use the window's parts (modules-tags.js)
  M.drawerCss = withDrawerCss;
  function kitLink(href) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; return l; }

  // ---------------------------------------------------------------- the search: typed, then found
  // Let's window alone, as a shopper sees it: the search typed into its field, then its results; the store's own search
  // said in the note over them. Under it, a sold-out product's page with Let's row.
  function searchShown(kit, d) {
    var both = kit.el("div", "lp-search" + (d.focus ? " lp-search--play" : ""));
    var replay = null;
    function build() {
      // (a module of one part says nothing of their own search; its link is still the one sharing copies)
      var win = searchWindow(kit, Object.assign({ theirs: d.theirs, quiet: !!d.focus }, d.window));
      if (d.focus) win.classList.add("lp-lsw--clip");
      return win;
    }
    // a module of one part (pitch/bank search.*): the window plays that part, then stops on its end; ↻ plays it again
    function play(win, done) {
      win.lpType(function () {
        if (!d.focus) {
          if (win.lpOosRow) both.appendChild(win.lpOosRow);
          kit.scrollDown();
          done();
          return;
        }
        win.lpPlay(d.focus, function () {
          if (!replay) {
            replay = kit.el("button", "lp-replay");
            replay.type = "button";
            replay.innerHTML = '<svg class="ls-icon ls-icon--sm" aria-hidden="true"><use href="#ls-i-history"/></svg>';
            replay.appendChild(document.createTextNode(kit.word("replay")));
            replay.addEventListener("click", function () {
              var next = build();
              both.replaceChild(next, both.querySelector(".lp-lsw"));
              replay.hidden = true;
              withDrawerCss(next, function () { play(next, function () {}); });
            });
            both.appendChild(replay);
          }
          replay.hidden = false;
          done();
        });
      });
    }
    var win = build();
    both.appendChild(win);
    var ready = new Promise(function (done) {
      withDrawerCss(win, function () { kit.scrollDown(); play(win, function () { kit.scrollDown(); done(); }); });
    });
    return { card: both, ready: ready };
  }

  // the search's results as cards side by side (it waits behind the button with their pictures: pitch.js opener), how
  // their own search did over them
  function searchRail(kit, d) {
    var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
    var L = function (k, p) { var t = (d.compare && d.compare[k]) || ""; Object.keys(p || {}).forEach(function (n) { t = t.split(":" + n).join(p[n]); }); return t; };
    var icon = function (n) { return '<svg class="ls-icon ls-icon--sm" aria-hidden="true"><use href="#ls-i-' + n + '"/></svg>'; };
    var r = rail(kit, d.rail || {}, "lp-rail--search");
    var head = kit.el("div", "lp-rail__head");
    head.innerHTML = '<div hidden>' + ((d.rail && d.rail.sprite) || "") + "</div>" + compareNote(d.theirs || {}, d.total, L, esc, icon);
    r.el.insertBefore(head, r.el.firstChild);
    return { card: r.el, ready: r.ready };
  }

  M.search = function (kit, d) {
    if (d.window) return searchShown(kit, d);
    if (d.rail) return searchRail(kit, d);
    var card = demoCard(kit, d), W = d.labels || {};
    var n = function (s, k) { return String(s || "").split(":n").join(k); };
    var q = kit.el("div", "orb__q");
    q.innerHTML = MARK;
    var typed = kit.el("span");
    typed.setAttribute("data-orb-q", "");
    q.append(typed, kit.el("span", "orb__caret"));
    card.appendChild(q);

    var theirs = kit.el("div", "lp-theirs");
    var count = d.theirs.count == null ? W.unknown : d.theirs.count === 0 ? W.none : n(W.results, d.theirs.count);
    theirs.append(document.createTextNode(W.theirs + " "), kit.el("b", null, count));
    if (d.theirs.url) {
      theirs.appendChild(document.createTextNode(" · "));
      theirs.appendChild(link(kit, null, d.theirs.url)).textContent = W.check;
    }
    var found = kit.el("div", "ls-sec__title", n(W.lets, d.total));
    var rows = kit.el("div", "lp-rows");

    // the query typed letter by letter, then the rows come
    var letters = Array.from(d.query || "");
    var i = 0;
    var ready = new Promise(function (done) {
      (function type() {
        if (i < letters.length) { typed.textContent += letters[i++]; setTimeout(type, kit.reduced ? 0 : 70); return; }
        setTimeout(function () {
          card.append(theirs, found, rows);
          theirs.classList.add("lp-in");
          found.classList.add("lp-in");
          d.results.forEach(function (r, n) { rows.appendChild(pickRow(kit, r, n)); });
          kit.scrollDown();
          setTimeout(done, 200 + d.results.length * 140);
        }, 350);
      })();
    });
    return { card: card, ready: ready };
  };

  // ---------------------------------------------------------------- a shopper's question about the store
  M.answers = function (kit, d) {
    var card = demoCard(kit, d);
    card.appendChild(tab(kit, d.store));
    var you = kit.el("div", "ls-you");
    you.appendChild(kit.el("div", "ls-you__bubble", d.question));
    card.appendChild(you);
    var ans = kit.el("div", "ls-answer");
    var p = kit.el("p");
    var took = wordsIn(kit, p, d.answer || "", 500);
    ans.appendChild(p);
    card.appendChild(ans);
    if (d.source) {
      var src = kit.el("div", "ls-source lp-in");
      src.style.animationDelay = took + "ms";
      src.innerHTML = '<svg class="ls-icon ls-icon--sm"><use href="#i-doc"/></svg>';
      src.appendChild(document.createTextNode((d.labels || {}).from + " "));
      src.appendChild(link(kit, null, d.source.url)).textContent = d.source.title;
      card.appendChild(src);
    }
    return { card: card, ready: new Promise(function (r) { setTimeout(r, took + 200); }) };
  };

  // ---------------------------------------------------------------- one product photo, read
  M.scan = function (kit, d) {
    var card = demoCard(kit, d);
    var you = kit.el("div", "ls-you");
    var photo = kit.el("img", "ls-you__photo");
    photo.alt = d.product.title;
    photo.src = sized(d.product.image, 320);
    you.appendChild(photo);
    card.appendChild(you);
    if (!d.words.length) {
      card.appendChild(kit.el("p", "seen", d.product.title));
      return { card: card };
    }
    var seen = kit.el("p", "seen lp-in");
    seen.style.animationDelay = "300ms";
    seen.append(document.createTextNode((d.labels || {}).seen + " "), kit.el("b", null, d.kind));
    var tags = kit.el("div", "tags");
    d.words.slice(1).forEach(function (w, i) {
      var t = kit.el("span", "ls-tag lp-in", w);
      t.style.animationDelay = 500 + i * 70 + "ms";
      tags.appendChild(t);
    });
    card.append(seen, tags);
    if (d.similar.length) {
      var title = kit.el("div", "ls-sec__title lp-in", (d.labels || {}).similar);
      title.style.animationDelay = 600 + d.words.length * 70 + "ms";
      card.appendChild(title);
      d.similar.forEach(function (r, i) {
        var row = prow(kit, r);
        row.classList.add("lp-in");
        row.style.animationDelay = 700 + d.words.length * 70 + i * 120 + "ms";
        card.appendChild(row);
      });
    }
    return { card: card, ready: new Promise(function (r) { setTimeout(r, 900 + d.words.length * 70); }) };
  };

  // ---------------------------------------------------------------- a screen of the owner's dashboard
  // The merchant panel (/panel, Let's own panel markup and stylesheets) as its areas, each a card in a row (M.rail): the
  // screen opened once per area with ?area=N (public/panel/panel.js keeps only that area, at a card's width, and says
  // where it is and how many there are). The first card says how many; the others follow. Each card is a picture of
  // its area scaled to the card; a press opens the screen full size. d: { name, src, screen, dir, lang }.
  // Each area is a step of the module (pitch.js stepper): parts() how many, go(n) brings area n into view, onParts(fn)
  // says when the count is known, onSee(fn) which area a swipe of the row brought into view.
  var PANEL_W = 1280, PANEL_H = 2400, AREA_TALL = 1.3, SEE_MS = 140;
  M.panel = function (kit, d) {
    var src = d.src + "&h=" + new Date().getHours();
    var root = railRoot(kit, d, "lp-rail--panel");
    var frames = [];
    function card(n) {
      var item = kit.el("div", "lp-area");
      var frame = document.createElement("iframe");
      frame.className = "lp-area__frame";
      frame.title = d.name;
      frame.tabIndex = -1;
      frame.setAttribute("aria-hidden", "true");
      frame.style.width = PANEL_W + "px";
      frame.style.height = PANEL_H + "px";
      frame.src = src + "&area=" + n;
      // a swipe over the picture moves the row; a press opens the screen
      var hit = link(kit, "lp-area__hit", src);
      hit.setAttribute("aria-label", d.name);
      item.append(frame, hit);
      frames[n] = { item: item, frame: frame };
      root.lpAdd(item);
      return item;
    }
    // the area where it is in its page, scaled to the card: the card as tall as the area, up to AREA_TALL its width
    function place(f, m) {
      var w = f.item.clientWidth;
      if (!w || !m.w) return;
      var s = w / m.w;
      f.item.style.height = Math.min(m.h * s, w * AREA_TALL) + "px";
      f.item.classList.toggle("is-cut", m.h * s > w * AREA_TALL);
      f.frame.style.height = Math.ceil(m.y + m.h + 8) + "px";
      f.frame.style.transform = "translate(" + -m.x * s + "px," + -m.y * s + "px) scale(" + s + ")";
      f.m = m;
      f.item.classList.add("is-in");
    }
    var first, count = 1, told = [], seeing = [];
    var ready = new Promise(function (r) { first = r; setTimeout(r, 4000); });
    function heard(e) {
      var m = e.data;
      if (!m || m.lp !== "panel-area") return;
      var f = frames[m.area];
      if (!f || e.source !== f.frame.contentWindow) return;
      if (m.none) { f.item.remove(); first(); return; }
      place(f, m);
      if (m.area === 0) {
        count = Math.max(1, m.count);
        for (var n = 1; n < count; n++) if (!frames[n]) card(n);
        told.forEach(function (fn) { fn(count); });
        first();
      }
    }
    window.addEventListener("message", heard);
    if (window.ResizeObserver) new ResizeObserver(function () { frames.forEach(function (f) { if (f && f.m) place(f, f.m); }); }).observe(root);
    card(0);
    // the area at the row's start edge (the right one in Hebrew)
    var track = root.firstChild, rtl = function () { return getComputedStyle(track).direction === "rtl"; };
    function edge(n) { var r = n.getBoundingClientRect(), t = track.getBoundingClientRect(); return rtl() ? r.right - t.right : r.left - t.left; }
    function go(n) {
      var f = frames[n];
      if (!f) return;
      track.scrollBy({ left: edge(f.item), behavior: kit.reduced ? "auto" : "smooth" });
    }
    var seeT = 0;
    track.addEventListener("scroll", function () {
      clearTimeout(seeT);
      seeT = setTimeout(function () {
        var best = 0, gap = Infinity;
        frames.forEach(function (f, n) { var g = f && Math.abs(edge(f.item)); if (f && g < gap) { gap = g; best = n; } });
        seeing.forEach(function (fn) { fn(best); });
      }, SEE_MS);
    }, { passive: true });
    return {
      card: root, ready: ready, go: go,
      parts: function () { return count; },
      onParts: function (fn) { told.push(fn); },
      onSee: function (fn) { seeing.push(fn); },
    };
  };

  // ---------------------------------------------------------------- Let's row on a product page of the store
  // A picture of the store's product page in the dashboard frame's look (a phone page PDP_W wide in a narrow card, the
  // desktop page PDP_WIDE wide in a wide one, scaled to the card):
  // the product, its price, "add to cart", and under it Let's row as LETS draws it (drawer/21-nudge.js inlineRow).
  // Pressing the row opens the product's own view as LETS does (drawer/15-about.js): the product, its facts as the store
  // gives them, the questions Let's offers to ask. Nothing is answered here: a question asked says where the answer
  // comes. d: { store, product, facts, words (LETS), sprite, lines (content/search-pdp.json) }
  var PDP_W = 400, PDP_WIDE = 1120, PDP_WIDE_AT = 600;
  M.pdp = function (kit, d) {
    var p = d.product, T = function (k) { return (d.words && d.words[k]) || ""; }, L = function (k) { return (d.lines && d.lines[k]) || ""; };
    var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
    var icon = function (n, cls) { return '<svg class="ls-icon' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#ls-i-' + n + '"/></svg>'; };
    var fill = function (k) { return T(k).replace(":t", p.title); };

    var card = kit.el("div", "lp-pf lp-pdp");
    var bar = kit.el("div", "lp-pf__bar");
    var addr = kit.el("span", "lp-pdp__addr", d.store.domain + p.path);
    addr.dir = "ltr";
    var open = link(kit, "lp-pf__open", p.url);
    open.setAttribute("aria-label", p.title);
    open.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
    // sold out only as an example (the store has it in stock): the page says so, in the dashed tag
    var tag = kit.el("span", "lp-pdp__tag" + (d.oos && d.oos.example ? " lp-pdp__tag--ex" : ""), d.oos && d.oos.example ? d.oos.tag : L("example"));
    var ends = kit.el("span", "lp-pdp__ends");
    ends.append(tag, open);
    bar.append(addr, ends);

    // the page: the store's product, and Let's row in its place
    var stage = kit.el("div", "lp-pf__stage lp-pdp__stage");
    var page = kit.el("div", "ls lp-pdp__page");
    screenOf(page, d);
    page.innerHTML = '<div hidden>' + (d.sprite || "") + "</div>" +
      '<div class="lp-pdp__top"><span class="lp-pdp__burger"><i></i><i></i><i></i></span><b>' + esc(d.store.name) + "</b>" + icon("cart") + "</div>" +
      '<div class="lp-pdp__main"><div class="lp-pdp__gal"><img alt="" src="' + esc(sized(p.image, 800)) + '"><span class="lp-pdp__dots"><i class="is-on"></i><i></i><i></i></span></div>' +
      '<div class="lp-pdp__info">' +
      (p.vendor || p.type ? '<div class="lp-pdp__kind">' + esc(p.vendor && p.vendor !== d.store.name ? p.vendor : p.type) + "</div>" : "") +
      '<h3 class="lp-pdp__title" dir="auto">' + esc(p.title) + "</h3>" +
      '<div class="lp-pdp__price">' + esc(p.priceText) + (d.oos ? '<span class="ls-stock">' + esc(T("outStock")) + "</span>" : p.onSale && T("onSaleBadge") ? '<span class="lp-pdp__sale">' + esc(T("onSaleBadge")) + "</span>" : "") + "</div>" +
      '<button type="button" class="lp-pdp__buy' + (d.oos ? " is-off" : "") + '" tabindex="-1">' + esc(T(d.oos ? "outStock" : "add")) + "</button>" +
      (d.oos
        // sold out: the drawer's own row under add-to-cart (drawer/22-size-oos.js), that opens its like in stock
        ? '<div class="ls ls-inline" dir="' + page.dir + '" lang="' + page.lang + '" style="display:block;margin:18px 0 4px"><button type="button" class="ls-field ls-inline__field ls-oos" data-oos><span class="ls-oos__text">' + esc(T("oosProduct")) + "</span>" + icon("fwd", "ls-icon--sm") + "</button></div>"
        // LETS inlineRow(), as it is drawn under the add-to-cart form
        : '<div class="ls ls-inline" dir="' + page.dir + '" lang="' + page.lang + '" style="display:block;margin:18px 0 4px"><label class="ls-field ls-inline__field"><span class="ls-ask__mark ls-inline__mark">' + MARK +
      '</span><input type="text" enterkeyhint="search" placeholder="' + esc(T("placeholderProduct")) + '" aria-label="' + esc(T("placeholderProduct")) + '" aria-haspopup="dialog"><span class="ls-field__sep"></span><button class="ls-ibtn" type="button" aria-label="' + esc(T("photo")) + '" data-photo>' + icon("camera") + "</button></label></div>") +
      "</div></div>" +
      '<div class="lp-pdp__scrim" data-close></div><div class="lp-pdp__sheet" role="dialog" aria-label="' + esc(T("about")) + '"></div>';
    stage.appendChild(page);
    card.append(bar, stage);

    var sheet = page.querySelector(".lp-pdp__sheet");
    var row = page.querySelector(".ls-inline input");

    // the product's own view (drawer/15-about.js aboutHtml), with the store's facts and Let's questions about it
    function aboutView(asked) {
      var specs = (d.facts || []).length ? '<details class="ls-block ls-faq ls-specs-box" style="border:0" open><summary style="padding:0;min-height:36px"><span class="ls-block__title" style="margin:0">' + esc(T("specs")) + "</span>" + icon("down", "ls-icon--sm") + '</summary><table class="ls-specs">' + d.facts.map(function (x) { return "<tr><th>" + esc(x.l) + "</th><td>" + esc(x.v) + "</td></tr>"; }).join("") + "</table></details>" : "";
      var qs = ["askOneBrief", "askOneWho", "askOneKnow"].map(fill).filter(Boolean);
      return '<div class="lp-pdp__sheethead"><label class="ls-field lp-pdp__ask"><span class="ls-ask__mark">' + MARK + '</span><input type="text" enterkeyhint="send" placeholder="' + esc(T("placeholderProduct")) + '" aria-label="' + esc(T("placeholderProduct")) + '"></label><button class="ls-ibtn" type="button" data-close aria-label="' + esc(T("close")) + '">' + icon("x") + "</button></div>" +
        '<div class="lp-pdp__sheetbody">' +
        '<div class="ls-about__head"><img class="ls-about__img" src="' + esc(sized(p.image, 200)) + '" alt=""><div><div style="font-size:12px;color:var(--ls-fg-muted);font-weight:500">' + esc(T("about")) + '</div><div class="ls-about__title" dir="auto">' + esc(p.title) + "</div></div></div>" +
        specs +
        (asked ? '<div class="ls-block lp-pdp__asked"><div class="ls-block__title">' + esc(asked) + '</div><div class="ls-note">' + icon("info") + "<span>" + esc(L("askNote")) + "</span></div></div>" : "") +
        '<div class="ls-stack">' + qs.map(function (q) { return '<button class="ls-row" type="button" data-ask="' + esc(q) + '" style="background:var(--ls-bg-sunken);min-height:48px"><span class="ls-markdot" aria-hidden="true">' + MARK + '</span><span class="ls-row__text">' + esc(q) + '</span><span class="ls-row__end" style="opacity:1">' + icon("fwd", "ls-icon--sm") + "</span></button>"; }).join("") + "</div>" +
        '<div class="ls-note">' + icon("info") + "<span>" + esc(T("aboutNote")) + "</span></div>" +
        "</div>";
    }
    function openAbout(asked) {
      sheet.innerHTML = aboutView(asked);
      page.classList.add("is-open");
      var body = sheet.querySelector(".lp-pdp__sheetbody");
      if (asked && body) body.scrollTop = 0;
    }
    function closeAbout() { page.classList.remove("is-open"); }

    // the row: a press opens the product's view, where words are asked (as drawer/21-nudge.js)
    if (row) row.addEventListener("focus", function () {
      row.blur();
      openAbout();
      var ask = sheet.querySelector(".lp-pdp__ask input");
      if (ask && window.matchMedia("(hover: hover)").matches) setTimeout(function () { ask.focus({ preventScroll: true }); }, 420);
    });
    var photoBtn = page.querySelector("[data-photo]");
    if (photoBtn) photoBtn.addEventListener("click", function () { openAbout(); });
    page.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-close],[data-ask]") : null;
      if (!t) return;
      if (t.hasAttribute("data-close")) closeAbout();
      else openAbout(t.getAttribute("data-ask"));
    });
    sheet.addEventListener("keydown", function (e) {
      var inp = e.target.closest && e.target.closest(".lp-pdp__ask input");
      if (inp && e.key === "Enter" && inp.value.trim()) { e.preventDefault(); openAbout(inp.value.trim()); }
      if (e.key === "Escape") closeAbout();
    });

    // the page at its own width, scaled to the card, as a picture that still works
    function fit() {
      var w = stage.clientWidth;
      if (!w) return;
      var wide = w >= PDP_WIDE_AT, pw = wide ? PDP_WIDE : PDP_W, scale = w / pw;
      page.classList.toggle("is-wide", wide);
      page.style.width = pw + "px";
      page.style.transform = "scale(" + scale + ")";
      stage.style.height = page.offsetHeight * scale + "px";
    }
    if (window.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe(stage); ro.observe(page); }
    requestAnimationFrame(fit);

    var img = page.querySelector(".lp-pdp__gal img");
    var ready = new Promise(function (r) {
      var shown = false;
      var show = function () { if (shown) return; shown = true; fit(); card.classList.add("is-in"); r(); };
      withDrawerCss(page, function () {
        fit();
        if (img.complete) show();
        else { img.addEventListener("load", show); img.addEventListener("error", show); }
      });
      setTimeout(show, 3000);
    });
    if (d.oos) return soldOut(kit, d, card, page, ready);
    return { card: card, ready: ready };
  };

  // ---------------------------------------------------------------- a sold-out product's page, and its like in stock
  // The page (M.pdp, sold out) with the drawer's row under add-to-cart; a pointer taps the row, and its like in stock
  // come under the page as cards side by side (M.rail). A press on the row does the same.
  M.oos = function (kit, d) {
    return M.pdp(kit, Object.assign({}, d, { oos: d.oos || {} }));
  };
  function soldOut(kit, d, card, page, pageReady) {
    var box = kit.el("div", "lp-oosp");
    box.appendChild(card);
    var btn = page.querySelector("[data-oos]");
    var opened = null;
    function openAlike() {
      if (opened) return opened;
      btn.classList.add("is-on");
      // the page keeps its name, price and row; its photo folds away, so the page and its like fit one screen
      box.classList.add("is-alike");
      var r = d.oos.similar && d.oos.similar.items && d.oos.similar.items.length ? rail(kit, d.oos.similar, "lp-rail--alike") : null;
      if (!r) {
        var none = kit.el("p", "lp-rail__none", (d.words && d.words.noSimilar) || "");
        box.appendChild(none);
        opened = Promise.resolve();
        return opened;
      }
      var head = kit.el("div", "lp-rail__head lp-rail__head--t", (d.words && d.words.similarInStock) || "");
      r.el.insertBefore(head, r.el.firstChild);
      box.appendChild(r.el);
      kit.scrollDown();
      opened = r.ready;
      return opened;
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); openAlike(); });
    // the pointer: over the row, a press, and the row opens
    var ready = pageReady.then(function () {
      if (kit.reduced) return openAlike();
      var cursor = kit.el("span", "lp-tap");
      cursor.setAttribute("aria-hidden", "true");
      box.appendChild(cursor);
      return new Promise(function (done) {
        setTimeout(function () {
          var b = box.getBoundingClientRect(), r = btn.getBoundingClientRect();
          cursor.style.left = b.width / 2 + "px";
          cursor.style.top = b.height + "px";
          void cursor.offsetWidth;
          cursor.classList.add("is-on");
          cursor.style.left = r.left + r.width / 2 - b.left + "px";
          cursor.style.top = r.top + r.height / 2 - b.top + "px";
          setTimeout(function () {
            cursor.classList.add("is-press");
            setTimeout(function () {
              cursor.classList.remove("is-press", "is-on");
              openAlike().then(done, done);
            }, 180);
          }, 700);
        }, 500);
      });
    });
    return { card: box, ready: ready };
  }

  // ---------------------------------------------------------------- how was it: five stars
  // A row of five stars (a radio group: arrows move, Enter or a tap picks). The pick goes to the server (POST /api/rate)
  // and its answer to kit.rated (pitch.js: the steps after it). d: { stars, label }
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
  M.rate = function (kit, d) {
    var box = kit.el("div", "lp-rate");
    box.setAttribute("role", "radiogroup");
    box.setAttribute("aria-label", d.label || "");
    var stars = [], picked = 0;
    function lit(n) { stars.forEach(function (s, i) { s.classList.toggle("is-on", i < n); }); }
    function pick(n) {
      if (picked) return;
      picked = n;
      lit(n);
      stars.forEach(function (s, i) { s.setAttribute("aria-checked", String(i + 1 === n)); s.disabled = true; });
      box.classList.add("is-picked");
      kit.api("POST", "/api/rate", { stars: n }).then(function (out) { if (kit.rated) kit.rated(out); }).catch(function () { picked = 0; stars.forEach(function (s) { s.disabled = false; }); });
    }
    for (var i = 1; i <= (d.stars || 5); i++) {
      (function (n) {
        var s = kit.el("button", "lp-rate__star");
        s.type = "button";
        s.setAttribute("role", "radio");
        s.setAttribute("aria-checked", "false");
        s.setAttribute("aria-label", n + " / " + (d.stars || 5));
        s.tabIndex = n === 1 ? 0 : -1;
        s.style.animationDelay = (kit.reduced ? 0 : n * 60) + "ms";
        s.innerHTML = STAR;
        s.addEventListener("click", function (e) { e.stopPropagation(); pick(n); });
        s.addEventListener("pointerenter", function () { if (!picked) lit(n); });
        s.addEventListener("focus", function () { if (!picked) lit(n); });
        s.addEventListener("keydown", function (e) {
          var back = getComputedStyle(box).direction === "rtl" ? "ArrowRight" : "ArrowLeft";
          var to = e.key === back || e.key === "ArrowUp" ? n - 1 : /^Arrow/.test(e.key) ? n + 1 : 0;
          if (to >= 1 && to <= stars.length) { e.preventDefault(); stars[n - 1].tabIndex = -1; stars[to - 1].tabIndex = 0; stars[to - 1].focus(); }
        });
        stars.push(s);
        box.appendChild(s);
      })(i);
    }
    box.addEventListener("pointerleave", function () { if (!picked) lit(0); });
    return { card: box, ready: Promise.resolve() };
  };
})();
