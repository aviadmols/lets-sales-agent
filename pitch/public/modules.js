/* The demos the chat shows, drawn with Let's own parts: the Dock's product card (lsd-pc, on the arc)
   and the search window's parts (ls-*, components.css) inside bylets.com's demo card (.story__cards
   .card, its search line .orb__q and result row .orb__pick). Each demo returns what to show:
   { card } a demo card under the words, { arc } cards for the arc, or both. */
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

  // ---------------------------------------------------------------- the Dock's card, for the arc
  // spec: { image | big+small, badge, name, value, url, panel: { label, text | words } }
  M.arcCard = function (kit, s) {
    var card = kit.el("article", "lsd-pc");
    card.setAttribute("role", "listitem");
    var inner = kit.el("div", "lsd-pc__in");
    var frame = kit.el("div", "lsd-pc__img");
    if (s.image) {
      var a = link(kit, null, s.url);
      a.tabIndex = -1;
      var img = kit.el("img");
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      img.setAttribute("data-src", sized(s.image, 480));
      var shown = function () { img.classList.add("is-ok"); frame.classList.add("is-in"); };
      img.addEventListener("load", shown);
      img.addEventListener("error", shown);
      a.appendChild(img);
      frame.appendChild(a);
    } else {
      frame.classList.add("is-in", "lp-face");
      var face = kit.el("div", "lp-big");
      face.append(kit.el("b", null, s.big || ""), kit.el("span", null, s.small || ""));
      frame.appendChild(face);
    }
    if (s.badge) frame.appendChild(kit.el("span", "lsd-pc__sale", s.badge));
    if (s.panel) {
      var panel = kit.el("div", "lsd-var lp-panel");
      panel.appendChild(kit.el("span", "lsd-var__l", s.panel.label || ""));
      if (s.panel.words) {
        var opts = kit.el("div", "lsd-var__opts");
        s.panel.words.forEach(function (w, i) {
          var o = kit.el("span", "lsd-opt", w);
          o.style.animationDelay = 200 + i * 60 + "ms";
          opts.appendChild(o);
        });
        panel.appendChild(opts);
      } else if (s.panel.text) panel.appendChild(kit.el("div", "lp-panel__t", s.panel.text));
      frame.appendChild(panel);
    }
    var meta = link(kit, "lsd-pc__meta", s.url);
    var t = kit.el("span", "lsd-pc__t");
    t.appendChild(kit.el("span", "lsd-pc__name", s.name || ""));
    meta.appendChild(t);
    var price = kit.el("span", "lsd-pc__price");
    if (s.value) price.appendChild(kit.el("b", null, s.value));
    meta.appendChild(price);
    inner.append(frame, meta);
    card.appendChild(inner);
    return card;
  };

  // bylets.com's demo card, in Let's own parts
  function demoCard(kit) {
    var card = kit.el("div", "card ls");
    card.dir = "rtl";
    return card;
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

  // ---------------------------------------------------------------- what was read in the store
  M.store = function (kit, d) {
    return { arc: d.cards, label: "הצגת " + d.cards.length + " כרטיסים" };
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
    function chip(text, pressed, key, count, kept) {
      return '<button class="ls-chip' + (kept ? " ls-chip--kept" : "") + '" type="button" aria-pressed="' + !!pressed + '" data-chip="' + esc(key) + '"><span class="ls-chip__check">' + icon("check", "ls-icon--sm") + "</span>" + esc(text) + (count != null ? ' <span class="ls-chip__count ls-num">(' + count + ")</span>" : "") + "</button>";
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
        (p.out ? '<button class="ls-btn ls-btn--secondary ls-btn--sm ls-btn--block" type="button" data-similar="' + esc(p.id) + '">' + esc(T("similarInStock")) + "</button>" : '<button class="ls-btn ls-btn--primary ls-btn--sm ls-btn--block" type="button">' + esc(T("add")) + "</button>") +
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
          '<div class="ls-saved-item__actions">' + (p.out ? "" : '<button class="ls-btn ls-btn--primary ls-btn--sm" type="button">' + esc(T("add")) + "</button>") + "</div></div>" +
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
      return html + (a.products.length ? '<div class="ls-grid">' + a.products.map(card).join("") + "</div>" : '<p class="ls-noanswer__text">' + esc(T("noSimilar")) + "</p>");
    }
    function showSimilar(id) {
      closeLayer();
      tabNow = "chat";
      photo = null;
      var mine = alike = { loading: true };
      draw();
      body.scrollTop = 0;
      kit.api("GET", "/api/similar?id=" + encodeURIComponent(id)).then(function (r) {
        if (alike !== mine) return;
        alike = r.error ? { failed: true } : r;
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
      kit.api("POST", "/api/photo", ask).then(function (r) {
        if (photo !== mine) return;
        if (r.error) { photo = { src: src, failed: true }; } else { photo = Object.assign({ src: src, tags: [], products: [] }, r); }
        draw();
      }, function () { if (photo === mine) { photo = { src: src, failed: true }; draw(); } });
    }

    var root = kit.el("div", "ls lp-lsw");
    root.dir = "rtl";
    root.innerHTML = '<div hidden>' + w.sprite + "</div>" +
      '<div class="ls-dhead"><div class="ls-tabs" role="tablist"><span class="ls-tabs__pill"></span>' +
      '<button class="ls-tab" type="button" role="tab" aria-selected="true" data-tab="chat"><span class="ls-mark" aria-hidden="true"><i></i><i></i></span><span class="ls-tab__name" dir="auto">' + esc(w.store || T("searchTab")) + "</span></button>" +
      '<button class="ls-tab" type="button" role="tab" aria-selected="false" data-tab="saved">' + esc(T("saved")) + '<span class="ls-tab__count ls-num" data-count>0</span></button></div></div>' +
      '<div class="ls-dfield"><label class="ls-field">' + icon("lets") + '<span class="ls-fin"><input type="search" readonly tabindex="-1" value="' + esc(w.query) + '" aria-label="' + esc(T("placeholder")) + '"></span>' +
      '<span class="ls-field__sep"></span><button class="ls-ibtn" type="button" aria-label="' + esc(T("photo")) + '" data-photo>' + icon("camera") + "</button></label></div>" +
      '<div class="ls-dbody ls-scroll" data-body></div><div class="ls-layer-scrim" hidden data-layer-close></div><div class="ls-layer" role="dialog" aria-modal="true" hidden></div>';
    var body = root.querySelector("[data-body]"), layer = root.querySelector(".ls-layer"), scrim = root.querySelector(".ls-layer-scrim");

    function draw() {
      root.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.tab === tabNow)); });
      placePill();
      if (tabNow === "saved") { body.innerHTML = '<div class="ls-flow">' + savedView() + "</div>"; return; }
      var o = offered(99), shown = list(), full = shown.filter(function (p) { return p.title; }), act = chosen().length;
      var chips = '<button class="ls-chip ls-chip--quiet' + (act ? " is-on" : "") + '" type="button" data-filters>' + icon("sliders") + esc(T("filter")) + (act ? '<span class="ls-filter-count">' + act + "</span>" : "") + "</button>";
      if (o.stock && !c.stock) chips += chip(T("inStock"), false, "stock");
      if (o.sale && !c.sale) chips += chip(T("onSale"), false, "sale");
      bar(o).forEach(function (code) { chips += chip(label(code), !!c.f[code], "f:" + code, null, !!c.f[code]); });
      var html = '<div class="ls-summary"><div class="ls-summary__count ls-num">' + esc(shown.length === 1 ? T("oneProduct") : T("productsCount", { n: shown.length })) + "</div>" +
        '<button class="ls-btn ls-btn--ghost ls-btn--sm" type="button" data-filters>' + esc(sortName(c.sort)) + icon("down", "ls-icon--sm") + "</button></div>" +
        '<div class="ls-chips ls-chips--bar">' + chips + "</div>" + activeRow();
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
      var fold = function (key, title, every, some) {
        var open = !!opened[key], shown = open ? every : some;
        return '<div class="ls-fgroup' + (open ? " is-open" : "") + '"><button type="button" class="ls-fgroup__t ls-fgroup__toggle" aria-expanded="' + open + '" data-fopen="' + esc(key) + '"><span>' + esc(title) + "</span>" + icon("down", "ls-icon--sm ls-fgroup__chev") + "</button>" + (shown ? '<div class="ls-chips">' + shown + "</div>" : "") + "</div>";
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
        html += fold("g" + g, F[g].l, every, some);
      });
      layer.innerHTML = '<div class="ls-sheet__handle" style="display:block"></div><div class="ls-layer__head"><div class="ls-layer__title">' + esc(T("filter")) + '</div><button class="ls-ibtn" type="button" aria-label="' + esc(T("close")) + '" data-layer-close>' + icon("x") + "</button></div>" +
        '<div class="ls-layer__body ls-scroll">' + html + "</div>" +
        '<div class="ls-layer__foot"><button class="ls-btn ls-btn--secondary" type="button" data-clear>' + esc(T("clearAll")) + '</button><button class="ls-btn ls-btn--primary" type="button" data-layer-close' + (n ? "" : " disabled") + ">" + esc(n ? T("showN", { n: n }) : T("noFilterMatch").split(".")[0]) + "</button></div>";
    }
    function openLayer() {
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
      setTimeout(function () { if (!layer.classList.contains("is-on")) { layer.hidden = true; scrim.hidden = true; } }, 380);
    }
    root.addEventListener("click", function (e) {
      var t = e.target.closest("button, [data-layer-close]");
      if (!t || !root.contains(t)) return;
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
    if (w.oos) {
      var row = kit.el("div", "lp-oos");
      row.innerHTML = '<p class="lp-oos__ask"><b>' + esc(L("oosAsk")) + "</b> " + esc(L(w.oos.example ? "oosExample" : "oosReal", { t: w.oos.title })) + "</p>" +
        '<div class="ls ls-inline" dir="rtl"><button type="button" class="ls-field ls-inline__field ls-oos"><span class="ls-oos__text">' + esc(T("oosProduct")) + "</span>" + icon("fwd", "ls-icon--sm") + "</button></div>";
      row.querySelector("button").addEventListener("click", function () { showSimilar(w.oos.id); root.scrollIntoView({ behavior: kit.reduced ? "auto" : "smooth", block: "nearest" }); });
      root.lpOosRow = row;
    }
    draw();
    root.lpPlacePill = placePill; // once the window is on the page and styled (withDrawerCss)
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
  function kitLink(href) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; return l; }

  // a module of the bank can open the window on one of its parts (pitch/bank search.*): the photo sheet, the sold-out
  // product with its similar ones, the "notify me" form, or the heart on the first product
  function focusOn(win, focus, kit) {
    if (!focus) return;
    var press = function (el) { if (el) setTimeout(function () { el.click(); el.scrollIntoView({ behavior: kit.reduced ? "auto" : "smooth", block: "nearest" }); }, kit.reduced ? 0 : 700); };
    if (focus === "photo") press(win.querySelector("[data-photo]"));
    else if (focus === "oos") press(win.lpOosRow && win.lpOosRow.querySelector("button"));
    else if (focus === "notify") press(win.querySelector('[data-ss="open"]'));
    else if (focus === "saved") press(win.querySelector(".ls-heart"));
  }

  // ---------------------------------------------------------------- the search: typed, then found
  M.search = function (kit, d) {
    var card = demoCard(kit);
    var q = kit.el("div", "orb__q");
    q.innerHTML = MARK;
    var typed = kit.el("span");
    typed.setAttribute("data-orb-q", "");
    q.append(typed, kit.el("span", "orb__caret"));
    card.appendChild(q);

    var theirs = kit.el("div", "lp-theirs");
    var count = d.theirs.count == null ? "לא הצלחתי לבדוק" : d.theirs.count === 0 ? "0 תוצאות" : d.theirs.count + " תוצאות";
    theirs.append(document.createTextNode("בחיפוש שלכם היום: "), kit.el("b", null, count));
    if (d.theirs.url) {
      theirs.appendChild(document.createTextNode(" · "));
      theirs.appendChild(link(kit, null, d.theirs.url)).textContent = "לבדוק בעצמכם";
    }
    var found = kit.el("div", "ls-sec__title", "עם Let's · " + d.total + " תוצאות");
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
    // ...then Let's search window on the same search, with its tags and filters, under the card. It stays: the search's
    // products are in it, so none go to the arc (the arc's button would take the words, the card and the window away).
    if (d.window) {
      var both = kit.el("div", "lp-search");
      both.appendChild(card);
      var withWindow = ready.then(function () {
        return new Promise(function (done) {
          var win = searchWindow(kit, d.window);
          both.appendChild(win);
          if (win.lpOosRow) both.appendChild(win.lpOosRow);
          withDrawerCss(win, function () { kit.scrollDown(); done(); focusOn(win, d.focus, kit); });
        });
      });
      return { card: both, ready: withWindow };
    }
    return { card: card, ready: ready, arc: d.cards.length > d.results.length ? d.cards : null, label: "הצגת " + d.cards.length + " מוצרים" };
  };

  // ---------------------------------------------------------------- a shopper's question about the store
  M.answers = function (kit, d) {
    var card = demoCard(kit);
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
      src.appendChild(document.createTextNode("מתוך: "));
      src.appendChild(link(kit, null, d.source.url)).textContent = d.source.title;
      card.appendChild(src);
    }
    return { card: card, ready: new Promise(function (r) { setTimeout(r, took + 200); }) };
  };

  // ---------------------------------------------------------------- one product photo, read
  M.scan = function (kit, d) {
    var card = demoCard(kit);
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
    seen.append(document.createTextNode("אנחנו רואים: "), kit.el("b", null, d.kind));
    var tags = kit.el("div", "tags");
    d.words.slice(1).forEach(function (w, i) {
      var t = kit.el("span", "ls-tag lp-in", w);
      t.style.animationDelay = 500 + i * 70 + "ms";
      tags.appendChild(t);
    });
    card.append(seen, tags);
    if (d.similar.length) {
      var title = kit.el("div", "ls-sec__title lp-in", "דומה לזה");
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
  // The merchant panel (/panel, Let's own panel markup and stylesheets) in a frame: on a wide chat the desktop panel
  // (1280 wide) scaled down to fit, as a screenshot that still works; on a phone the panel at the phone's width.
  // d: { name, src, screen }. Its words come from the server (the bank); the frame has none of its own.
  var PANEL_W = 1280;
  var PANEL_NARROW = 560;
  M.panel = function (kit, d) {
    var card = kit.el("div", "lp-pf");
    var bar = kit.el("div", "lp-pf__bar");
    var src = d.src + "&h=" + new Date().getHours();
    var open = link(kit, "lp-pf__open", src);
    open.setAttribute("aria-label", d.name);
    open.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
    bar.append(kit.el("span", "lp-pf__name", d.name), open);
    var stage = kit.el("div", "lp-pf__stage");
    var frame = document.createElement("iframe");
    frame.className = "lp-pf__frame";
    frame.title = d.name;
    frame.src = src;
    stage.appendChild(frame);
    card.append(bar, stage);
    function fit() {
      var w = stage.clientWidth;
      if (!w) return;
      var logical = w >= PANEL_NARROW ? PANEL_W : w;
      var scale = w / logical;
      frame.style.width = logical + "px";
      frame.style.height = stage.clientHeight / scale + "px";
      frame.style.transform = "scale(" + scale + ")";
      card.setAttribute("data-fit", logical === w ? "own" : "scaled");
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
    requestAnimationFrame(fit);
    var ready = new Promise(function (r) {
      frame.addEventListener("load", function () { card.classList.add("is-in"); r(); });
      setTimeout(r, 2500);
    });
    return { card: card, ready: ready };
  };
})();
