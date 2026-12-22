/* The tagging demos (pitch/bank tags, colors, semantic), built live on the visitor's store by lib/tags.js with LETS's own
   reading (its caption prompt, its colour names, shades and families). Drawn with the search window's parts (ls-tag,
   ls-swatch, ls-you: components.css and drawer.css, loaded as the search demo loads them) and tags.css:
   - tags: each product's photo is scanned, then the tags Let's gave it appear one after another;
   - colors: Let's search window, whose filter sheet picks a colour (modules.js searchWindow, focus "colors");
   - semantic: a search by meaning measured on the store, the product it found and the tags that found it.
   The words come from the server (content/tags.json, the bank); nothing is written here. Each returns { card, ready }. */
(function () {
  "use strict";
  var M = (window.LetsPitchModules = window.LetsPitchModules || {});
  var sized = function (src, w) { return src ? src + (src.indexOf("?") === -1 ? "?" : "&") + "width=" + w : ""; };
  // the scan over a photo, then each tag this long after the one before (tags.css draws them)
  var SCAN_MS = 900, TAG_MS = 140, NEXT_MS = 240;

  function photo(kit, src, url, cls) {
    var a = kit.el("a", cls);
    a.href = url || "#";
    a.target = "_blank";
    a.rel = "noopener";
    a.tabIndex = -1;
    var img = kit.el("img");
    img.alt = "";
    img.decoding = "async";
    img.src = sized(src, 240);
    a.appendChild(img);
    return a;
  }
  // a tag as the window shows one (ls-tag); a colour with its swatch (ls-swatch, LETS's own colour for the shade)
  function tag(kit, t, cls, at, title) {
    var s = kit.el("span", "ls-tag lp-tg" + (cls ? " " + cls : "") + (t.fresh ? " is-fresh" : "") + (t.hit ? " is-hit" : ""));
    if (t.hex) {
      var sw = kit.el("span", "ls-swatch");
      sw.style.setProperty("--sw", t.hex);
      sw.setAttribute("aria-hidden", "true");
      s.appendChild(sw);
    }
    s.appendChild(kit.el("span", null, t.text)).setAttribute("dir", "auto");
    if (title) s.title = title;
    s.style.setProperty("--d", (kit.reduced ? 0 : at) + "ms");
    return s;
  }
  // shown once the window's stylesheet is in (the swatches are drawn by it), as the search demo is
  function withKit(kit, card, total) {
    return new Promise(function (done) {
      var go = function () { setTimeout(done, kit.reduced ? 0 : total); };
      if (M.drawerCss) M.drawerCss(card, go); else { card.classList.add("is-ready"); go(); }
    });
  }

  // ---------------------------------------------------------------- tags: what Let's gives each product, by itself
  M.tags = function (kit, d) {
    if (!d || !d.items || !d.items.length) return {};
    var card = M.screenOf(kit.el("div", "ls lp-tags"), d);
    var list = kit.el("ol", "lp-tags__list");
    var t = 0;
    d.items.forEach(function (it) {
      var li = kit.el("li", "lp-tags__item");
      li.style.setProperty("--d", (kit.reduced ? 0 : t) + "ms");
      var ph = photo(kit, it.image, it.url, "lp-tags__photo");
      ph.appendChild(kit.el("span", "lp-tags__scan")).setAttribute("aria-hidden", "true");
      var body = kit.el("div", "lp-tags__body");
      var name = kit.el("div", "lp-tags__name", it.title);
      name.setAttribute("dir", "auto");
      var chips = kit.el("div", "lp-tags__chips");
      var all = [];
      if (it.kind) all.push([it.kind, "lp-tg--kind"]);
      (it.colours || []).forEach(function (c) { all.push([c, "lp-tg--colour", c.from === "photo" ? d.words.fromPhoto : d.words.fromName]); });
      if (it.pattern) all.push([it.pattern, ""]);
      (it.attrs || []).forEach(function (a) { all.push([a, ""]); });
      all.forEach(function (x, i) { chips.appendChild(tag(kit, x[0], x[1], t + SCAN_MS + i * TAG_MS, x[2])); });
      body.append(name, chips);
      li.append(ph, body);
      list.appendChild(li);
      t += SCAN_MS + all.length * TAG_MS + NEXT_MS;
    });
    card.appendChild(list);
    var foot = kit.el("p", "lp-tags__foot");
    foot.style.setProperty("--d", (kit.reduced ? 0 : t) + "ms");
    foot.appendChild(kit.el("b", null, d.words.line));
    if (d.fresh) {
      var fresh = kit.el("span", "lp-tags__fresh");
      fresh.appendChild(kit.el("i")).setAttribute("aria-hidden", "true");
      fresh.appendChild(document.createTextNode(d.words.fresh));
      foot.appendChild(fresh);
    }
    card.appendChild(foot);
    return { card: card, ready: withKit(kit, card, t + 300) };
  };

  // ---------------------------------------------------------------- colors: the window's colour filter (modules.js)
  M.colors = function (kit, d) {
    return d && d.window ? M.search(kit, d) : {};
  };

  // ---------------------------------------------------------------- semantic: found by what it is, not by its name
  M.semantic = function (kit, d) {
    if (!d || !d.items || !d.items.length) return {};
    var card = M.screenOf(kit.el("div", "ls lp-sem"), d);
    var W = d.words, t = 0;
    d.items.forEach(function (it) {
      var sec = kit.el("section", "lp-sem__item");
      sec.style.setProperty("--d", (kit.reduced ? 0 : t) + "ms");
      var you = kit.el("div", "ls-you");
      you.appendChild(kit.el("div", "ls-you__bubble", it.query)).setAttribute("dir", "auto");
      // their search and Let's, on the same words
      var vs = kit.el("p", "lp-sem__vs");
      var theirs = kit.el("span", "is-off");
      theirs.append(kit.el("span", null, W.theirs), kit.el("b", null, String(it.theirs)));
      var lets = kit.el("span", "is-hit");
      lets.append(kit.el("span", null, W.lets), kit.el("b", null, String(it.lets)));
      vs.append(theirs, lets);
      var hit = kit.el("div", "lp-sem__hit");
      var body = kit.el("div", "lp-sem__body");
      var name = kit.el("div", "lp-sem__name", it.product.title);
      name.setAttribute("dir", "auto");
      body.appendChild(name);
      if (it.notInName) body.appendChild(kit.el("span", "lp-sem__none", W.notInName));
      hit.append(photo(kit, it.product.image, it.product.url, "lp-sem__photo"), body);
      var by = kit.el("div", "lp-sem__by");
      by.appendChild(kit.el("span", "lp-sem__byt", W.found));
      it.tags.forEach(function (x, i) { by.appendChild(tag(kit, x, "", t + 500 + i * TAG_MS)); });
      sec.append(you, vs, hit, by);
      card.appendChild(sec);
      t += 500 + it.tags.length * TAG_MS + NEXT_MS;
    });
    return { card: card, ready: withKit(kit, card, t) };
  };
})();
